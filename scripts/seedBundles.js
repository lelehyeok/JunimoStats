import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import Bundle, { ROOMS } from '../models/Bundle.js';
import { ROOM_EDITORIAL, GOLD_BUNDLE_EDITORIAL, ITEM_EDITORIAL } from './bundleEditorial.js';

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
  const raw = await fs.readFile(path.join(DATA_DIR, fileName), 'utf8');
  return JSON.parse(raw.replace(/^\uFEFF/, '')); // por si el json trae BOM al inicio
}

function localizedName(obj, token, esStrings) {
  const key = token.exec(obj.DisplayName ?? '')?.[1];
  return { en: obj.Name, es: (key && esStrings[key]) || obj.Name };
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

async function main() {
  const dryRun = process.argv.includes('--dry-run');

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

  const { docs, problems } = buildBundles({
    bundlesJson,
    bundlesEs,
    objectsJson,
    objectsEs,
    bigCraftablesJson,
    bigCraftablesEs,
    fishJson,
    cropsJson,
  });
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
      filter: { bundleId: doc.bundleId },
      replacement: doc,
      upsert: true,
    },
  }));

  await mongoose.connect(uri, { dbName: 'junimostats' });
  try {
    // actualizacion atomica por lote para evitar dejar la coleccion vacia en produccion
    const bulkResult = await Bundle.bulkWrite(ops, { ordered: false });
    const deleteResult = await Bundle.deleteMany({ bundleId: { $nin: validIds } });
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
