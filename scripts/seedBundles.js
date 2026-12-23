import 'dotenv/config';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import Bundle, { ROOMS } from '../models/Bundle.js';
import { ROOM_EDITORIAL, GOLD_BUNDLE_EDITORIAL, ITEM_EDITORIAL } from './bundleEditorial.js';
import { SVE_ITEM_EDITORIAL, SVE_EXTRA_EDITORIAL, SVE_GOLD_EDITORIAL } from './bundleEditorialSve.js';
import { SVE_ITEM_PREFIX, loadSveContext, parseJsonc, resolveSveI18n } from './sveParser.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');

// DisplayName viene como "[LocalizedText Strings\Objects:Parsnip_Name]" o "...\BigCraftables:LightningRod_Name]"
const OBJECT_NAME_TOKEN = /^\[LocalizedText Strings\\Objects:(.+)\]$/;
const BIG_CRAFTABLE_NAME_TOKEN = /^\[LocalizedText Strings\\BigCraftables:(.+)\]$/;

// los recolectables no traen estacion en Objects.json, se asigna segun el lote
const FORAGING_SEASON = {
  'Spring Foraging': 'spring',
  'Summer Foraging': 'summer',
  'Fall Foraging': 'fall',
  'Winter Foraging': 'winter',
};

async function readJson(fileName) {
  const raw = await fsp.readFile(path.join(DATA_DIR, fileName), 'utf8');
  return JSON.parse(raw.replace(/^\uFEFF/, '')); // por si el json trae BOM al inicio
}

function readJsonSync(fileName) {
  const raw = fs.readFileSync(path.join(DATA_DIR, fileName), 'utf8');
  return JSON.parse(raw.replace(/^\uFEFF/, ''));
}

function localizedName(obj, token, esStrings) {
  const key = token.exec(obj.DisplayName ?? '')?.[1];
  return { en: obj.Name, es: (key && esStrings[key]) || obj.Name };
}

function localizedSveName(obj, i18nEs, i18nEn) {
  const resolved = resolveSveI18n(obj.DisplayName ?? obj.Name, i18nEs, i18nEn);
  return {
    en: resolved.en || obj.Name,
    es: resolved.es || resolved.en || obj.Name,
  };
}

function stripItemPrefix(id) {
  return String(id ?? '').replace(/^\((?:O|BC|R)\)/, '').trim();
}

function loadSveMachinesAsBigCraftables(cpDir) {
  if (!cpDir) return {};
  const machinesPath = path.join(cpDir, 'code', 'Items', 'Machines.json');
  if (!fs.existsSync(machinesPath)) return {};
  const doc = parseJsonc(fs.readFileSync(machinesPath, 'utf8'));
  const merged = {};
  for (const ch of doc?.Changes || []) {
    if (ch?.Action !== 'EditData') continue;
    if (String(ch.Target || '').toLowerCase() !== 'data/bigcraftables') continue;
    if (ch.Entries && typeof ch.Entries === 'object') {
      Object.assign(merged, ch.Entries);
    }
  }
  return merged;
}

export async function ensureBundleCompoundIndex(collection) {
  let indexes = [];
  try {
    indexes = await collection.indexes();
  } catch (err) {
    if (err?.code !== 26 && err?.codeName !== 'NamespaceNotFound') throw err;
  }
  const legacyUnique = indexes.find(
    (idx) =>
      idx.unique === true &&
      idx.key &&
      Object.keys(idx.key).length === 1 &&
      idx.key.bundleId === 1
  );
  if (legacyUnique) {
    await collection.dropIndex(legacyUnique.name);
  }
  const hasCompound = indexes.some(
    (idx) =>
      idx.unique === true &&
      idx.key &&
      Object.keys(idx.key).length === 2 &&
      idx.key.edition === 1 &&
      idx.key.bundleId === 1
  );
  if (!hasCompound) {
    await collection.createIndex({ edition: 1, bundleId: 1 }, { unique: true });
  }
}

// campo 6 de Fish.json trae estaciones; en las 10 filas "trap" el campo 6 es tamano maximo
function buildFishSeasons(fishJson) {
  const map = new Map();
  for (const [id, row] of Object.entries(fishJson)) {
    const fields = String(row).split('/');
    if (fields[1] === 'trap') continue;
    map.set(id, fields[6].split(' ').filter(Boolean));
  }
  return map;
}

function buildCropSeasons(cropsJson) {
  const map = new Map();
  for (const crop of Object.values(cropsJson)) {
    const id = String(crop.HarvestItemId);
    const seasons = new Set(map.get(id) ?? []);
    crop.Seasons.forEach((s) => seasons.add(s.toLowerCase()));
    map.set(id, [...seasons]);
  }
  return map;
}

export function buildBundles({
  bundlesJson,
  bundlesEs,
  objectsJson,
  objectsEs,
  bigCraftablesJson,
  bigCraftablesEs,
  fishJson,
  cropsJson,
  roomEditorial = ROOM_EDITORIAL,
  goldEditorial = GOLD_BUNDLE_EDITORIAL,
  itemEditorial = ITEM_EDITORIAL,
}) {
  const docs = [];
  const problems = [];
  const fishSeasons = buildFishSeasons(fishJson);
  const cropSeasons = buildCropSeasons(cropsJson);
  const matchedEditorialKeys = new Set();
  const matchedGoldKeys = new Set();

  const resolveReward = (type, itemId) => {
    if (type === 'BO') {
      const obj = bigCraftablesJson[itemId];
      return obj ? localizedName(obj, BIG_CRAFTABLE_NAME_TOKEN, bigCraftablesEs) : null;
    }
    const obj = objectsJson[itemId]; // O (objeto) y R (anillo) viven en Objects.json; BO en BigCraftables.json
    return obj ? localizedName(obj, OBJECT_NAME_TOKEN, objectsEs) : null;
  };

  for (const [key, row] of Object.entries(bundlesJson)) {
    const [room, idText] = key.split('/');
    const bundleId = Number(idText);
    const fields = String(row).split('/');
    const esFields = String(bundlesEs[key] ?? '').split('/');

    if (!ROOMS.includes(room) || !Number.isInteger(bundleId)) {
      problems.push(`Bundle ${key}: sala o numero no reconocidos`);
      continue;
    }

    const roomMeta = roomEditorial[room];
    if (!roomMeta) {
      problems.push(`Bundle ${key}: falta la sala "${room}" en bundleEditorial.js`);
      continue;
    }

    // en Bundles.json [6] es el nombre mostrado y [0] el interno
    const name = {
      en: fields[6] || fields[0],
      es: esFields[6] || fields[6] || fields[0],
    };
    if (!esFields[6]) problems.push(`Bundle ${key}: sin nombre en espanol en Bundles.es-ES.json`);

    // fields[1] = "TIPO id cantidad"; vacio solo en Abandoned Joja Mart/36
    let reward = null;
    if (fields[1]) {
      const [type, itemId, quantity] = fields[1].split(' ');
      const rewardName = resolveReward(type, itemId);
      if (!rewardName) {
        problems.push(`Bundle ${key}: la recompensa ${fields[1]} no se resuelve`);
      } else {
        reward = { type, itemId, quantity: Number(quantity), name: rewardName };
      }
    }

    // fields[2] son tripletas "id cantidad calidadMinima"; en Vault/23..26 el id -1 es oro
    const tokens = fields[2].split(' ').filter(Boolean);
    let goldCost = null;
    const items = [];
    for (let i = 0; i < tokens.length; i += 3) {
      const [itemId, quantity, minQuality] = tokens.slice(i, i + 3);

      if (itemId === '-1') {
        goldCost = Number(quantity);
        continue;
      }

      const obj = objectsJson[itemId];
      if (!obj) {
        problems.push(`Bundle ${key}: el ingrediente ${itemId} no esta en Objects.json`);
        continue;
      }

      // prioridad: lote de recoleccion > pez > cultivo (uva 398 es cultivo de otono pero se recolecta en verano)
      let seasons = [];
      if (FORAGING_SEASON[fields[0]]) seasons = [FORAGING_SEASON[fields[0]]];
      else if (fishSeasons.has(itemId)) seasons = fishSeasons.get(itemId);
      else if (cropSeasons.has(itemId)) seasons = cropSeasons.get(itemId);

      // clave bundleId:posicion porque Crafts Room/17 repite el itemId 388 dos veces
      const itemKey = `${bundleId}:${items.length}`;
      const editorial = itemEditorial[itemKey];
      if (editorial) matchedEditorialKeys.add(itemKey);

      items.push({
        itemId,
        quantity: Number(quantity),
        minQuality: Number(minQuality),
        name: localizedName(obj, OBJECT_NAME_TOKEN, objectsEs),
        seasons,
        note: editorial?.note ?? null,
        deps: editorial?.deps ?? [],
        noteEn: editorial?.noteEn ?? null,
        depsEn: editorial?.depsEn ?? [],
      });
    }

    // fields[4] vacio (24 de 31 lotes) = hay que entregar todos
    const minRequired = fields[4] ? Number(fields[4]) : null;
    const goldMeta = goldCost !== null ? goldEditorial[String(bundleId)] : null;
    if (goldMeta) matchedGoldKeys.add(String(bundleId));

    docs.push({
      bundleId,
      edition: 'vanilla',
      key,
      room,
      roomName: roomMeta.name,
      roomReward: roomMeta.reward,
      name,
      reward,
      minRequired,
      goldCost,
      note: goldMeta?.note ?? null,
      deps: goldMeta?.deps ?? [],
      noteEn: goldMeta?.noteEn ?? null,
      depsEn: goldMeta?.depsEn ?? [],
      items,
    });
  }

  for (const key of Object.keys(goldEditorial)) {
    if (!matchedGoldKeys.has(key)) {
      problems.push(`bundleEditorial.js: la clave de oro "${key}" no coincide con ningun lote de la Caja fuerte`);
    }
  }
  for (const key of Object.keys(itemEditorial)) {
    if (!matchedEditorialKeys.has(key)) {
      problems.push(`bundleEditorial.js: la clave "${key}" no coincide con ningun ingrediente`);
    }
  }

  return { docs, problems };
}

export function buildSveBundles(
  vanillaBundles,
  sveCtx,
  editorialSve = SVE_ITEM_EDITORIAL,
  vanillaLookups = null,
  extraEditorial = SVE_EXTRA_EDITORIAL,
  goldEditorial = SVE_GOLD_EDITORIAL
) {
  const problems = [];
  const lookups = vanillaLookups ?? {
    objectsJson: readJsonSync('Objects.json'),
    objectsEs: readJsonSync('Objects.es-ES.json'),
    bigCraftablesJson: readJsonSync('BigCraftables.json'),
    bigCraftablesEs: readJsonSync('BigCraftables.es-ES.json'),
    fishJson: readJsonSync('Fish.json'),
    cropsJson: readJsonSync('Crops.json'),
  };

  const sveBigCraftables = {
    ...(sveCtx?.bigCraftables || {}),
    ...loadSveMachinesAsBigCraftables(sveCtx?.cpDir),
  };
  const vanillaFishSeasons = buildFishSeasons(lookups.fishJson);
  const vanillaCropSeasons = buildCropSeasons(lookups.cropsJson);
  const sveCropSeasons = buildCropSeasons(sveCtx?.cropsEntries || {});

  const resolveItemName = (rawId) => {
    const cleanId = stripItemPrefix(rawId);
    if (sveCtx?.objects && Object.hasOwn(sveCtx.objects, cleanId)) {
      return localizedSveName(sveCtx.objects[cleanId], sveCtx.i18nEs, sveCtx.i18nEn);
    }
    if (lookups.objectsJson && Object.hasOwn(lookups.objectsJson, cleanId)) {
      return localizedName(lookups.objectsJson[cleanId], OBJECT_NAME_TOKEN, lookups.objectsEs);
    }
    return null;
  };

  const resolveReward = (type, rawItemId) => {
    const cleanId = stripItemPrefix(rawItemId);
    if (type === 'BO') {
      if (Object.hasOwn(sveBigCraftables, cleanId)) {
        return localizedSveName(sveBigCraftables[cleanId], sveCtx.i18nEs, sveCtx.i18nEn);
      }
      if (lookups.bigCraftablesJson && Object.hasOwn(lookups.bigCraftablesJson, cleanId)) {
        return localizedName(lookups.bigCraftablesJson[cleanId], BIG_CRAFTABLE_NAME_TOKEN, lookups.bigCraftablesEs);
      }
      return null;
    }
    return resolveItemName(cleanId);
  };

  const matchedExtraKeys = new Set();
  const matchedGoldKeys = new Set();
  const matchedSveItemKeys = new Set();

  const buildVariant = (edition, overridesMap = {}) => {
    const docs = [];
    const vanillaKeys = new Set(vanillaBundles.map((b) => b.key));
    for (const key of Object.keys(overridesMap)) {
      if (!vanillaKeys.has(key)) {
        problems.push(`Bundle ${edition} ${key}: no coincide con ningun lote vanilla base`);
      }
    }

    for (const vBundle of vanillaBundles) {
      const overrideRow = overridesMap[vBundle.key];
      if (!overrideRow) {
        const cloned = structuredClone(vBundle);
        cloned.edition = edition;
        docs.push(cloned);
        continue;
      }

      const [room, idText] = vBundle.key.split('/');
      const bundleId = Number(idText);
      const fields = String(overrideRow).split('/');
      const roomMeta = ROOM_EDITORIAL[room];
      if (!ROOMS.includes(room) || !Number.isInteger(bundleId) || !roomMeta) {
        problems.push(`Bundle ${edition} ${vBundle.key}: sala o numero no reconocidos`);
        continue;
      }

      const name = resolveSveI18n(fields[6] || fields[0], sveCtx.i18nEs, sveCtx.i18nEn);

      let reward = null;
      if (fields[1]) {
        const [type, rawRewardId, quantity] = fields[1].split(' ');
        const cleanRewardId = stripItemPrefix(rawRewardId);
        const rewardName = resolveReward(type, cleanRewardId);
        if (!rewardName) {
          problems.push(`Bundle ${edition} ${vBundle.key}: la recompensa ${fields[1]} no se resuelve`);
        } else {
          reward = { type, itemId: cleanRewardId, quantity: Number(quantity), name: rewardName };
        }
      }

      const tokens = String(fields[2] ?? '').split(' ').filter(Boolean);
      let goldCost = null;
      const items = [];
      for (let i = 0; i < tokens.length; i += 3) {
        const [rawItemId, quantity, minQuality] = tokens.slice(i, i + 3);
        if (rawItemId === '-1') {
          goldCost = Number(quantity);
          continue;
        }

        const cleanId = stripItemPrefix(rawItemId);
        const itemName = resolveItemName(cleanId);
        if (!itemName) {
          problems.push(`Bundle ${edition} ${vBundle.key}: el ingrediente ${rawItemId} no se resuelve`);
          continue;
        }

        let seasons = [];
        if (FORAGING_SEASON[fields[0]]) seasons = [FORAGING_SEASON[fields[0]]];
        else if (sveCtx.fishSeasons?.has(cleanId)) seasons = sveCtx.fishSeasons.get(cleanId);
        else if (vanillaFishSeasons.has(cleanId)) seasons = vanillaFishSeasons.get(cleanId);
        else if (sveCropSeasons.has(cleanId)) seasons = sveCropSeasons.get(cleanId);
        else if (vanillaCropSeasons.has(cleanId)) seasons = vanillaCropSeasons.get(cleanId);

        const edScopedKey = `${edition}:${bundleId}:${cleanId}`;
        const edSharedKey = `${bundleId}:${cleanId}`;
        let editorial = null;
        if (extraEditorial && Object.hasOwn(extraEditorial, edScopedKey)) {
          editorial = extraEditorial[edScopedKey];
          matchedExtraKeys.add(edScopedKey);
        } else if (extraEditorial && Object.hasOwn(extraEditorial, edSharedKey)) {
          editorial = extraEditorial[edSharedKey];
          matchedExtraKeys.add(edSharedKey);
        } else if (cleanId.startsWith(SVE_ITEM_PREFIX)) {
          if (editorialSve && Object.hasOwn(editorialSve, cleanId)) {
            editorial = editorialSve[cleanId];
            matchedSveItemKeys.add(cleanId);
          }
        } else {
          const posMatch = vBundle.items[items.length];
          if (posMatch && posMatch.itemId === cleanId) {
            editorial = posMatch;
          } else {
            editorial = vBundle.items.find((it) => it.itemId === cleanId) ?? null;
          }
        }
        if (
          !editorial ||
          !editorial.note ||
          !editorial.noteEn ||
          !Array.isArray(editorial.deps) ||
          editorial.deps.length === 0 ||
          !Array.isArray(editorial.depsEn) ||
          editorial.depsEn.length === 0
        ) {
          problems.push(`bundleEditorialSve.js: falta editorial ES/EN para ${cleanId} (${edition} ${vBundle.key})`);
        }

        items.push({
          itemId: cleanId,
          quantity: Number(quantity),
          minQuality: Number(minQuality),
          name: itemName,
          seasons: [...new Set(seasons.map((s) => String(s).toLowerCase()))],
          note: editorial?.note ?? null,
          deps: editorial?.deps ? [...editorial.deps] : [],
          noteEn: editorial?.noteEn ?? null,
          depsEn: editorial?.depsEn ? [...editorial.depsEn] : [],
        });
      }

      const minRequired = fields[4] ? Number(fields[4]) : null;
      const goldKey = `${edition}:${bundleId}`;
      let resolvedGoldEd = null;
      if (goldCost !== null) {
        if (goldEditorial && Object.hasOwn(goldEditorial, goldKey)) {
          resolvedGoldEd = goldEditorial[goldKey];
          matchedGoldKeys.add(goldKey);
        } else if (goldCost === vBundle.goldCost) {
          resolvedGoldEd = vBundle;
        }
      }
      if (
        goldCost !== null &&
        (!resolvedGoldEd ||
          !resolvedGoldEd.note ||
          !resolvedGoldEd.noteEn ||
          !Array.isArray(resolvedGoldEd.deps) ||
          resolvedGoldEd.deps.length === 0 ||
          !Array.isArray(resolvedGoldEd.depsEn) ||
          resolvedGoldEd.depsEn.length === 0)
      ) {
        problems.push(`bundleEditorialSve.js: falta editorial ES/EN para lote de oro ${edition} ${vBundle.key} (${goldCost}g)`);
      }

      docs.push({
        bundleId,
        edition,
        key: vBundle.key,
        room,
        roomName: roomMeta.name,
        roomReward: roomMeta.reward,
        name: { en: name.en || fields[0], es: name.es || name.en || fields[0] },
        reward,
        minRequired,
        goldCost,
        note: resolvedGoldEd?.note ?? null,
        deps: resolvedGoldEd?.deps ? [...resolvedGoldEd.deps] : [],
        noteEn: resolvedGoldEd?.noteEn ?? null,
        depsEn: resolvedGoldEd?.depsEn ? [...resolvedGoldEd.depsEn] : [],
        items,
      });
    }

    return docs;
  };

  const sveNormal = buildVariant('sve', sveCtx?.bundlesRaw?.normal || {});
  const sveHard = buildVariant('sve-hard', sveCtx?.bundlesRaw?.hard || {});

  for (const key of Object.keys(editorialSve || {})) {
    if (!matchedSveItemKeys.has(key)) {
      problems.push(`bundleEditorialSve.js: la clave SVE "${key}" no coincide con ningun ingrediente`);
    }
  }
  for (const key of Object.keys(extraEditorial || {})) {
    if (!matchedExtraKeys.has(key)) {
      problems.push(`bundleEditorialSve.js: la clave extra "${key}" no coincide con ningun ingrediente`);
    }
  }
  for (const key of Object.keys(goldEditorial || {})) {
    if (!matchedGoldKeys.has(key)) {
      problems.push(`bundleEditorialSve.js: la clave de oro "${key}" no coincide con ningun lote de la Caja fuerte`);
    }
  }

  return { sveNormal, sveHard, problems };
}

async function main() {
  const cliArgs = process.argv.slice(2);
  const unknownFlags = cliArgs.filter((arg) => arg !== '--dry-run' && arg !== '--sve');
  if (unknownFlags.length > 0) {
    throw new Error(`Bandera no reconocida: ${unknownFlags.join(', ')}. Opciones válidas: --dry-run, --sve`);
  }
  const dryRun = cliArgs.includes('--dry-run');
  const sveMode = cliArgs.includes('--sve');

  const [
    bundlesJson,
    bundlesEs,
    objectsJson,
    objectsEs,
    bigCraftablesJson,
    bigCraftablesEs,
    fishJson,
    cropsJson,
  ] = await Promise.all([
    readJson('Bundles.json'),
    readJson('Bundles.es-ES.json'),
    readJson('Objects.json'),
    readJson('Objects.es-ES.json'),
    readJson('BigCraftables.json'),
    readJson('BigCraftables.es-ES.json'),
    readJson('Fish.json'),
    readJson('Crops.json'),
  ]);

  const vanillaResult = buildBundles({
    bundlesJson,
    bundlesEs,
    objectsJson,
    objectsEs,
    bigCraftablesJson,
    bigCraftablesEs,
    fishJson,
    cropsJson,
  });

  if (sveMode) {
    const sveCtx = await loadSveContext();
    const { sveNormal, sveHard, problems } = buildSveBundles(
      vanillaResult.docs,
      sveCtx,
      SVE_ITEM_EDITORIAL,
      { objectsJson, objectsEs, bigCraftablesJson, bigCraftablesEs, fishJson, cropsJson }
    );
    const allProblems = [...vanillaResult.problems, ...problems];
    allProblems.forEach((p) => console.warn(`Aviso: ${p}`));

    const allDocs = [...sveNormal, ...sveHard];
    console.log(`Bundles SVE construidos: ${sveNormal.length} normal (sve) + ${sveHard.length} dificil (sve-hard) = ${allDocs.length}`);

    let invalidCount = 0;
    for (const doc of allDocs) {
      try {
        await new Bundle(doc).validate();
      } catch (error) {
        invalidCount += 1;
        console.error(`Invalido [${doc.edition}] ${doc.key} (${doc.name.en}): ${error.message}`);
      }
    }
    if (invalidCount > 0) throw new Error('Hay documentos SVE que no cumplen el esquema');
    if (allProblems.length > 0) throw new Error('Hay datos SVE sin resolver; revisa los avisos');

    for (const [label, list] of [['sve', sveNormal], ['sve-hard', sveHard]]) {
      const totalItems = list.reduce((n, d) => n + d.items.length, 0);
      const sveItems = list.reduce((n, d) => n + d.items.filter((i) => i.itemId.startsWith(SVE_ITEM_PREFIX)).length, 0);
      const sveWithEd = list.reduce(
        (n, d) => n + d.items.filter((i) => i.itemId.startsWith(SVE_ITEM_PREFIX) && i.note && i.noteEn && i.deps.length > 0 && i.depsEn.length > 0).length,
        0
      );
      console.log(`[${label}] Lotes: ${list.length}, ingredientes: ${totalItems}, exclusivos SVE: ${sveItems} (con editorial ES/EN: ${sveWithEd})`);
    }

    if (dryRun) {
      console.log('Dry run: no se escribio nada en la base de datos.');
      return;
    }

    if (sveNormal.length === 0 || sveHard.length === 0) {
      throw new Error('No se construyeron bundles SVE validos; se aborta escritura en Atlas');
    }

    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error('Falta MONGODB_URI en el archivo .env');

    const validSveIds = sveNormal.map((d) => d.bundleId);
    const validHardIds = sveHard.map((d) => d.bundleId);
    const ops = allDocs.map((doc) => ({
      replaceOne: {
        filter: { edition: doc.edition, bundleId: doc.bundleId },
        replacement: doc,
        upsert: true,
      },
    }));

    await mongoose.connect(uri, { dbName: 'junimostats' });
    try {
      await Bundle.updateMany({ edition: { $exists: false } }, { $set: { edition: 'vanilla' } });
      await ensureBundleCompoundIndex(Bundle.collection);
      // actualizacion atomica por lote para evitar dejar la coleccion vacia en produccion
      const bulkResult = await Bundle.bulkWrite(ops, { ordered: false });
      const delNormal = await Bundle.deleteMany({ edition: 'sve', bundleId: { $nin: validSveIds } });
      const delHard = await Bundle.deleteMany({ edition: 'sve-hard', bundleId: { $nin: validHardIds } });
      console.log(
        `Sincronizados ${allDocs.length} bundles SVE en "${Bundle.collection.name}" ` +
          `(insertados: ${bulkResult.upsertedCount ?? 0}, actualizados: ${bulkResult.modifiedCount ?? 0}, ` +
          `eliminados sve: ${delNormal.deletedCount ?? 0}, eliminados sve-hard: ${delHard.deletedCount ?? 0}).`
      );
    } finally {
      await mongoose.disconnect();
    }
    return;
  }

  const { docs, problems } = vanillaResult;
  problems.forEach((p) => console.warn(`Aviso: ${p}`));
  console.log(`Bundles construidos: ${docs.length} de ${Object.keys(bundlesJson).length}`);

  let invalidCount = 0;
  for (const doc of docs) {
    try {
      await new Bundle(doc).validate();
    } catch (error) {
      invalidCount += 1;
      console.error(`Invalido ${doc.key} (${doc.name.en}): ${error.message}`);
    }
  }
  if (invalidCount > 0) throw new Error('Hay documentos que no cumplen el esquema');
  if (problems.length > 0) throw new Error('Hay datos sin resolver; revisa los avisos');

  const rewardCounts = {};
  for (const d of docs) {
    const t = d.reward ? d.reward.type : 'ninguna';
    rewardCounts[t] = (rewardCounts[t] ?? 0) + 1;
  }
  console.log(`Recompensas por tipo: ${JSON.stringify(rewardCounts)}`);
  const perRoom = {};
  for (const d of docs) perRoom[d.room] = (perRoom[d.room] ?? 0) + 1;
  console.log(`Bundles por sala: ${JSON.stringify(perRoom)}`);
  console.log(`Bundles con oro (Boveda): ${docs.filter((d) => d.goldCost !== null).length}`);
  console.log(`Bundles con minRequired: ${docs.filter((d) => d.minRequired !== null).length}`);
  console.log(`Ingredientes en total: ${docs.reduce((n, d) => n + d.items.length, 0)}`);
  const withEditorial = docs.reduce(
    (n, d) => n + d.items.filter((i) => i.note !== null || i.deps.length > 0).length,
    0
  );
  const goldWithEditorial = docs.filter((d) => d.goldCost !== null && (d.note !== null || d.deps.length > 0)).length;
  console.log(`Ingredientes con capa editorial (nota/ruta): ${withEditorial} de ${docs.reduce((n, d) => n + d.items.length, 0)}`);
  console.log(`Lotes de oro con capa editorial (nota/ruta): ${goldWithEditorial} de ${docs.filter((d) => d.goldCost !== null).length}`);

  if (dryRun) {
    console.log('Dry run: no se escribio nada en la base de datos.');
    return;
  }

  if (docs.length === 0) throw new Error('No se construyeron bundles validos; se aborta escritura en Atlas');

  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Falta MONGODB_URI en el archivo .env');

  const validIds = docs.map((d) => d.bundleId);
  const ops = docs.map((doc) => ({
    replaceOne: {
      filter: { edition: 'vanilla', bundleId: doc.bundleId },
      replacement: doc,
      upsert: true,
    },
  }));

  await mongoose.connect(uri, { dbName: 'junimostats' });
  try {
    // etiqueta docs heredados y asegura indice compuesto { edition, bundleId } antes de replaceOne
    await Bundle.updateMany({ edition: { $exists: false } }, { $set: { edition: 'vanilla' } });
    await ensureBundleCompoundIndex(Bundle.collection);
    // actualizacion atomica por lote para evitar dejar la coleccion vacia en produccion
    const bulkResult = await Bundle.bulkWrite(ops, { ordered: false });
    const deleteResult = await Bundle.deleteMany({ edition: 'vanilla', bundleId: { $nin: validIds } });
    console.log(
      `Sincronizados ${docs.length} bundles en "${Bundle.collection.name}" ` +
        `(insertados: ${bulkResult.upsertedCount ?? 0}, actualizados: ${bulkResult.modifiedCount ?? 0}, eliminados: ${deleteResult.deletedCount ?? 0}).`
    );
  } finally {
    await mongoose.disconnect();
  }
}

// corre main() solo si se ejecuta directo, no al importar buildBundles
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
