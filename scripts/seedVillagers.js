import 'dotenv/config';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import Villager from '../models/Villager.js';
import { SVE_SOCIAL_NPC_KEYS, loadSveContext, parseJsonc, resolveSveI18n } from './sveParser.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');

// DisplayName viene como "[LocalizedText Strings\Objects:Parsnip_Name]" o "...\NPCNames:Wizard"
const OBJECT_NAME_TOKEN = /^\[LocalizedText Strings\\Objects:(.+)\]$/;
const NPC_NAME_TOKEN = /^\[LocalizedText Strings\\NPCNames:(.+)\]$/;

async function readJson(fileName) {
  const raw = await fsp.readFile(path.join(DATA_DIR, fileName), 'utf8');
  return JSON.parse(raw.replace(/^\uFEFF/, '')); // por si el json trae BOM al inicio
}

function localizedObjectName(obj, esStrings) {
  const key = OBJECT_NAME_TOKEN.exec(obj.DisplayName ?? '')?.[1];
  return { en: obj.Name, es: (key && esStrings[key]) || obj.Name };
}

function localizedSveObjectName(obj, i18nEs, i18nEn) {
  const resolved = resolveSveI18n(obj.DisplayName ?? obj.Name, i18nEs, i18nEn);
  return {
    en: resolved.en || obj.Name,
    es: resolved.es || resolved.en || obj.Name,
  };
}

function cleanItemId(token) {
  return String(token ?? '').replace(/^\(O\)/, '').trim();
}

const TASTE_FIELD_MAP = {
  1: 'love',
  3: 'like',
  5: 'dislike',
  7: 'hate',
  9: 'neutral',
};

function loadSveNpcDocs(cpDir) {
  const npcDir = path.join(cpDir, 'code', 'NPCs');
  if (!fs.existsSync(npcDir)) return [];
  const files = fs.readdirSync(npcDir).filter((f) => f.endsWith('.json')).sort();
  return files.map((file) => ({
    file,
    doc: parseJsonc(fs.readFileSync(path.join(npcDir, file), 'utf8')),
  }));
}

function collectSveNpcData(npcDocs) {
  const characters = {};
  const tastes = {};
  const textOpsByNpc = new Map();
  const romancedOverrides = new Map();

  const ensureBucket = (npcKey) => {
    if (!textOpsByNpc.has(npcKey)) {
      textOpsByNpc.set(npcKey, { love: [], like: [], dislike: [], hate: [], neutral: [] });
    }
    return textOpsByNpc.get(npcKey);
  };

  for (const entry of npcDocs || []) {
    const doc = entry?.doc ?? entry;
    for (const ch of doc?.Changes || []) {
      if (ch?.Action !== 'EditData') continue;
      const target = String(ch.Target || '').toLowerCase();

      if (target === 'data/characters') {
        if (Array.isArray(ch.TargetField) && ch.TargetField.length === 1 && ch.Entries && !ch.When) {
          const npcKey = ch.TargetField[0];
          if (typeof ch.Entries.CanBeRomanced === 'boolean') {
            romancedOverrides.set(npcKey, ch.Entries.CanBeRomanced);
          }
        } else if (ch.Entries && typeof ch.Entries === 'object') {
          for (const [npcKey, charData] of Object.entries(ch.Entries)) {
            characters[npcKey] = charData;
          }
        }
      }

      if (target === 'data/npcgifttastes') {
        if (ch.Entries && typeof ch.Entries === 'object') {
          for (const [npcKey, tasteString] of Object.entries(ch.Entries)) {
            // conserva entradas condicionales unicas de NPCs SVE (ej. Lance tras evento 6951319), sin pisar vanilla (ej. Shane)
            if (ch.When?.HasSeenEvent && (!SVE_SOCIAL_NPC_KEYS.includes(npcKey) || Object.hasOwn(tastes, npcKey))) continue;
            tastes[npcKey] = tasteString;
          }
        }
        for (const op of ch.TextOperations || []) {
          if (op?.Operation !== 'Append' || !Array.isArray(op.Target) || op.Target[0] !== 'Fields') continue;
          const npcKey = op.Target[1];
          const level = TASTE_FIELD_MAP[String(op.Target[2])];
          if (!npcKey || !level) continue;
          const delimiter = op.Delimiter || ' ';
          const ids = String(op.Value || '')
            .split(delimiter)
            .map((id) => id.trim())
            .filter(Boolean);
          ensureBucket(npcKey)[level].push(...ids);
        }
      }
    }
  }

  return { characters, tastes, textOpsByNpc, romancedOverrides };
}

function resolveGiftObject(token, sveCtx, vanillaData) {
  const cleaned = cleanItemId(token);
  if (sveCtx?.objects && Object.hasOwn(sveCtx.objects, cleaned)) {
    return {
      itemId: cleaned,
      name: localizedSveObjectName(sveCtx.objects[cleaned], sveCtx.i18nEs, sveCtx.i18nEn),
    };
  }
  if (vanillaData?.objects && Object.hasOwn(vanillaData.objects, cleaned)) {
    return {
      itemId: cleaned,
      name: localizedObjectName(vanillaData.objects[cleaned], vanillaData.objectsEs),
    };
  }
  return null;
}

// NPCGiftTastes.json trae 5 pares dialogo/IDs separados por "/": indices 1, 3, 5, 7 y 9 son las listas
function parseTastes(tasteString) {
  const parts = tasteString.split('/');
  const ids = (index) => (parts[index] ?? '').split(' ').filter(Boolean);
  return { love: ids(1), like: ids(3), dislike: ids(5), hate: ids(7), neutral: ids(9) };
}

export function buildVillagers({ characters, tastes, objects, objectsEs, namesEn, namesEs }) {
  const docs = [];
  const warnings = [];
  const errors = [];
  const universalLoves = (tastes.Universal_Love ?? '').split(' ').filter(Boolean);

  for (const [key, tasteString] of Object.entries(tastes)) {
    if (key.startsWith('Universal_')) continue; // las 5 filas Universal_Love/Like/Neutral/Dislike/Hate no son aldeanos

    const character = characters[key];
    if (!character) {
      errors.push(`Aldeano ${key}: no aparece en Characters.json`);
      continue;
    }

    const { love, like, dislike, hate, neutral } = parseTastes(tasteString);

    // amores universales (74, 446, 797, 373, 279) no se copian si estan en otro nivel (Penny odia 446, Haley 74)
    const otherLevels = new Set([...like, ...neutral, ...dislike, ...hate]);
    const universalForThisVillager = universalLoves.filter((id) => !otherLevels.has(id));
    const skipped = universalLoves.filter((id) => otherLevels.has(id));
    if (skipped.length > 0) {
      warnings.push(`${key}: no se copian los amores universales ${skipped.join(', ')} (los tiene en otro nivel)`);
    }

    const loves = [];
    const loveTags = [];
    for (const token of new Set([...love, ...universalForThisVillager])) {
      const obj = objects[token];
      if (obj) {
        loves.push({ itemId: token, name: localizedObjectName(obj, objectsEs) });
      } else {
        loveTags.push(token); // tokens fuera de Objects.json (book_item, doll_item, toy_item, FrogEgg, ParrotEgg, FairyBox)
      }
    }

    const nameKey = NPC_NAME_TOKEN.exec(character.DisplayName ?? '')?.[1] ?? key;

    docs.push({
      key,
      source: 'vanilla',
      name: { en: namesEn[nameKey] ?? key, es: namesEs[nameKey] ?? namesEn[nameKey] ?? key },
      // Characters.json trae BirthSeason capitalizado ("Fall", "Spring") y SEASONS va en minusculas
      birthday: { season: String(character.BirthSeason).toLowerCase(), day: character.BirthDay },
      socialTab: character.SocialTab,
      canBeRomanced: Boolean(character.CanBeRomanced),
      homeRegion: character.HomeRegion ?? null,
      loves,
      loveTags,
    });
  }

  return { docs, warnings, errors, problems: [...warnings, ...errors] };
}

export function buildSveVillagers(sveCtx, vanillaData, npcDocs) {
  const docs = [];
  const warnings = [];
  const errors = [];
  const resolvedNpcDocs = npcDocs ?? (sveCtx?.cpDir ? loadSveNpcDocs(sveCtx.cpDir) : []);
  const { characters, tastes, textOpsByNpc } = collectSveNpcData(resolvedNpcDocs);

  const vanillaUniversalLoves = (vanillaData?.tastes?.Universal_Love ?? '').split(' ').filter(Boolean);
  const sveUniversalLoves = sveCtx?.universalGiftTastes?.Universal_Love ?? [];
  const combinedUniversalLoves = [...new Set([...vanillaUniversalLoves, ...sveUniversalLoves])];

  for (const key of SVE_SOCIAL_NPC_KEYS) {
    const character = characters[key];
    const tasteString = tastes[key];
    if (!character || !tasteString) {
      errors.push(`Aldeano SVE ${key}: falta en Data/Characters o Data/NPCGiftTastes de code/NPCs/`);
      continue;
    }

    const base = parseTastes(String(tasteString));
    const ops = textOpsByNpc.get(key) ?? { love: [], like: [], dislike: [], hate: [], neutral: [] };
    const love = [...base.love, ...ops.love];
    const otherLevels = new Set(
      [
        ...base.like, ...base.neutral, ...base.dislike, ...base.hate,
        ...ops.like, ...ops.neutral, ...ops.dislike, ...ops.hate,
      ].map(cleanItemId)
    );

    const universalForThisVillager = combinedUniversalLoves.filter((id) => !otherLevels.has(cleanItemId(id)));
    const skipped = combinedUniversalLoves.filter((id) => otherLevels.has(cleanItemId(id)));
    if (skipped.length > 0) {
      warnings.push(`${key}: no se copian los amores universales ${skipped.join(', ')} (los tiene en otro nivel)`);
    }

    const loves = [];
    const seenLoveIds = new Set();
    const loveTags = [];
    const seenTags = new Set();
    for (const token of [...love, ...universalForThisVillager]) {
      const resolved = resolveGiftObject(token, sveCtx, vanillaData);
      if (resolved) {
        if (!seenLoveIds.has(resolved.itemId)) {
          seenLoveIds.add(resolved.itemId);
          loves.push(resolved);
        }
      } else {
        const cleaned = cleanItemId(token);
        if (cleaned && !seenTags.has(cleaned)) {
          seenTags.add(cleaned);
          loveTags.push(cleaned);
        }
      }
    }

    const name = resolveSveI18n(character.DisplayName ?? key, sveCtx.i18nEs, sveCtx.i18nEn);
    const hasBirthday = Boolean(character.BirthSeason) && Number.isInteger(character.BirthDay);

    docs.push({
      key,
      source: 'sve',
      name: { en: name.en || key, es: name.es || name.en || key },
      birthday: hasBirthday ? { season: String(character.BirthSeason).toLowerCase(), day: character.BirthDay } : null,
      socialTab: character.SocialTab,
      canBeRomanced: Boolean(character.CanBeRomanced),
      homeRegion: character.HomeRegion ?? null,
      loves,
      loveTags,
    });
  }

  return { docs, warnings, errors, problems: [...warnings, ...errors] };
}

export function buildSveVanillaOverrides(sveCtx, vanillaData, npcDocs) {
  const overrides = {};
  const resolvedNpcDocs = npcDocs ?? (sveCtx?.cpDir ? loadSveNpcDocs(sveCtx.cpDir) : []);
  const { textOpsByNpc, romancedOverrides } = collectSveNpcData(resolvedNpcDocs);
  const sveUniversalLoves = sveCtx?.universalGiftTastes?.Universal_Love ?? [];

  for (const [key, tasteString] of Object.entries(vanillaData?.tastes || {})) {
    if (key.startsWith('Universal_')) continue;

    const base = parseTastes(String(tasteString));
    const ops = textOpsByNpc.get(key) ?? { love: [], like: [], dislike: [], hate: [], neutral: [] };
    const vanillaLoveIds = new Set(base.love.map(cleanItemId));
    const otherLevels = new Set(
      [
        ...base.like, ...base.neutral, ...base.dislike, ...base.hate,
        ...ops.like, ...ops.neutral, ...ops.dislike, ...ops.hate,
      ].map(cleanItemId)
    );

    const universalForThisVillager = sveUniversalLoves.filter((id) => !otherLevels.has(cleanItemId(id)));
    const extraLoves = [];
    const seenExtraIds = new Set();

    for (const token of [...ops.love, ...universalForThisVillager]) {
      const resolved = resolveGiftObject(token, sveCtx, vanillaData);
      if (!resolved) continue;
      if (vanillaLoveIds.has(resolved.itemId) || seenExtraIds.has(resolved.itemId)) continue;
      seenExtraIds.add(resolved.itemId);
      extraLoves.push(resolved);
    }

    overrides[key] = {
      canBeRomanced: romancedOverrides.has(key) ? romancedOverrides.get(key) : null,
      extraLoves,
    };
  }

  return overrides;
}

async function main() {
  const cliArgs = process.argv.slice(2);
  const unknownFlags = cliArgs.filter((arg) => arg !== '--dry-run' && arg !== '--sve');
  if (unknownFlags.length > 0) {
    throw new Error(`Bandera no reconocida: ${unknownFlags.join(', ')}. Opciones válidas: --dry-run, --sve`);
  }
  const dryRun = cliArgs.includes('--dry-run');
  const sveMode = cliArgs.includes('--sve');

  const [characters, tastes, objects, objectsEs, namesEn, namesEs] = await Promise.all([
    readJson('Characters.json'),
    readJson('NPCGiftTastes.json'),
    readJson('Objects.json'),
    readJson('Objects.es-ES.json'),
    readJson('NPCNames.json'),
    readJson('NPCNames.es-ES.json'),
  ]);
  const vanillaData = { characters, tastes, objects, objectsEs, namesEn, namesEs };

  let docs;
  let warnings;
  let errors;
  let overrides = null;

  if (sveMode) {
    const sveCtx = await loadSveContext();
    const npcDocs = loadSveNpcDocs(sveCtx.cpDir);
    ({ docs, warnings, errors } = buildSveVillagers(sveCtx, vanillaData, npcDocs));
    overrides = buildSveVanillaOverrides(sveCtx, vanillaData, npcDocs);
  } else {
    ({ docs, warnings, errors } = buildVillagers(vanillaData));
  }

  warnings.forEach((w) => console.warn(`Aviso: ${w}`));
  errors.forEach((e) => console.error(`Error: ${e}`));
  console.log(`Aldeanos ${sveMode ? 'SVE ' : ''}construidos: ${docs.length}`);

  let invalidCount = 0;
  for (const doc of docs) {
    try {
      await new Villager(doc).validate();
    } catch (error) {
      invalidCount += 1;
      console.error(`Invalido ${doc.key}: ${error.message}`);
    }
  }
  if (invalidCount > 0) throw new Error('Hay documentos que no cumplen el esquema');
  if (errors.length > 0) throw new Error('Hay aldeanos sin resolver; se aborta escritura en Atlas');

  const distinctItems = new Set(docs.flatMap((d) => d.loves.map((l) => l.itemId)));
  console.log(`Regalos distintos entre todos los aldeanos: ${distinctItems.size}`);
  const withTags = docs.filter((d) => d.loveTags.length > 0).map((d) => `${d.key} (${d.loveTags.join(', ')})`);
  console.log(`Aldeanos con etiquetas aparte: ${withTags.join('; ')}`);
  if (sveMode && overrides) {
    const overrideKeys = Object.keys(overrides);
    const totalExtra = overrideKeys.reduce((n, k) => n + overrides[k].extraLoves.length, 0);
    const romanced = overrideKeys.filter((k) => overrides[k].canBeRomanced === true);
    console.log(`Overrides vanilla: ${overrideKeys.length} aldeanos, ${totalExtra} regalos extra, casables nuevos: ${romanced.join(', ') || 'ninguno'}`);
  }

  if (dryRun) {
    console.log('Dry run: no se escribio nada en la base de datos.');
    return;
  }

  if (docs.length === 0) throw new Error('No se construyeron aldeanos validos; se aborta escritura en Atlas');

  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Falta MONGODB_URI en el archivo .env');

  const validKeys = docs.map((d) => d.key);

  await mongoose.connect(uri, { dbName: 'junimostats' });
  try {
    // actualizacion atomica por lote para evitar dejar la coleccion vacia en produccion
    if (sveMode) {
      const ops = [
        ...docs.map((doc) => ({
          replaceOne: {
            filter: { key: doc.key },
            replacement: doc,
            upsert: true,
          },
        })),
        ...Object.entries(overrides || {}).map(([key, sveOverrides]) => ({
          updateOne: {
            filter: { key, source: { $ne: 'sve' } },
            update: { $set: { sveOverrides } },
          },
        })),
      ];
      const bulkResult = await Villager.bulkWrite(ops, { ordered: false });
      const deleteResult = await Villager.deleteMany({ source: 'sve', key: { $nin: validKeys } });
      const expectedOverrides = Object.keys(overrides || {}).length;
      const existingSveCount = docs.length - (bulkResult.upsertedCount ?? 0);
      const matchedOverrides = Math.max(0, (bulkResult.matchedCount ?? 0) - existingSveCount);
      if (expectedOverrides > 0 && matchedOverrides < expectedOverrides) {
        console.warn(
          `Aviso: solo coincidieron ${matchedOverrides} de ${expectedOverrides} aldeanos vanilla para sveOverrides (ejecuta primero seedVillagers.js sin --sve si faltan en Atlas).`
        );
      }
      console.log(
        `Sincronizados ${docs.length} aldeanos SVE y ${matchedOverrides}/${expectedOverrides} overrides vanilla en "${Villager.collection.name}" ` +
          `(insertados: ${bulkResult.upsertedCount ?? 0}, actualizados: ${bulkResult.modifiedCount ?? 0}, eliminados: ${deleteResult.deletedCount ?? 0}).`
      );
    } else {
      // $set sin sveOverrides preserva los overrides SVE ya guardados en Atlas
      const ops = docs.map((doc) => ({
        updateOne: {
          filter: { key: doc.key },
          update: { $set: doc },
          upsert: true,
        },
      }));
      const bulkResult = await Villager.bulkWrite(ops, { ordered: false });
      const deleteResult = await Villager.deleteMany({ source: { $ne: 'sve' }, key: { $nin: validKeys } });
      console.log(
        `Sincronizados ${docs.length} aldeanos en "${Villager.collection.name}" ` +
          `(insertados: ${bulkResult.upsertedCount ?? 0}, actualizados: ${bulkResult.modifiedCount ?? 0}, eliminados: ${deleteResult.deletedCount ?? 0}).`
      );
    }
  } finally {
    await mongoose.disconnect();
  }
}

// corre main() solo si se ejecuta directo, no al importar buildVillagers
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}