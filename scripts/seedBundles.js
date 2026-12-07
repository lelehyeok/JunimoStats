import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import Bundle, { ROOMS } from '../models/Bundle.js';
import { ROOM_EDITORIAL, GOLD_BUNDLE_EDITORIAL, ITEM_EDITORIAL } from './bundleEditorial.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');

// Los nombres vienen como referencia: "[LocalizedText Strings\Objects:Parsnip_Name]"
const OBJECT_NAME_TOKEN = /^\[LocalizedText Strings\\Objects:(.+)\]$/;
const BIG_CRAFTABLE_NAME_TOKEN = /^\[LocalizedText Strings\\BigCraftables:(.+)\]$/;

// Los cuatro lotes de recoleccion de la Sala de Manualidades dependen de la estacion.
const FORAGING_SEASON = {
  'Spring Foraging': 'spring',
  'Summer Foraging': 'summer',
  'Fall Foraging': 'fall',
  'Winter Foraging': 'winter',
};

async function readJson(fileName) {
  const raw = await fs.readFile(path.join(DATA_DIR, fileName), 'utf8');
  return JSON.parse(raw.replace(/^\uFEFF/, '')); // quita el BOM si lo trae
}

function localizedName(obj, token, esStrings) {
  const key = token.exec(obj.DisplayName ?? '')?.[1];
  return { en: obj.Name, es: (key && esStrings[key]) || obj.Name };
}

// Estaciones de cada pez (campo 6 de Fish.json). Las entradas "trap" (cangrejeras) no tienen.
function buildFishSeasons(fishJson) {
  const map = new Map();
  for (const [id, row] of Object.entries(fishJson)) {
    const fields = String(row).split('/');
    if (fields[1] === 'trap') continue;
    map.set(id, fields[6].split(' ').filter(Boolean));
  }
  return map;
}

// Estaciones de cada producto de cultivo (une las de todos los cultivos que lo dan).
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

/**
 * Cruza los archivos y devuelve los documentos listos para insertar.
 * Es una funcion pura: no toca la base de datos.
 */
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

  // Busca el nombre de un objeto o de una maquina segun el tipo de recompensa.
  const resolveReward = (type, itemId) => {
    if (type === 'BO') {
      const obj = bigCraftablesJson[itemId];
      return obj ? localizedName(obj, BIG_CRAFTABLE_NAME_TOKEN, bigCraftablesEs) : null;
    }
    const obj = objectsJson[itemId]; // O y R viven en Objects.json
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

    // [6] = nombre mostrado; si faltara, se cae al nombre interno [0]
    const name = {
      en: fields[6] || fields[0],
      es: esFields[6] || fields[6] || fields[0],
    };
    if (!esFields[6]) problems.push(`Bundle ${key}: sin nombre en espanol en Bundles.es-ES.json`);

    // Recompensa "TIPO id cantidad"; vacia en "The Missing"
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

    // Ingredientes: tripletas "id cantidad calidadMinima". En la Boveda el id -1 es oro.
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

      // Estaciones: pez -> Fish.json, cultivo -> Crops.json, lote de recoleccion -> su estacion
      let seasons = [];
      if (FORAGING_SEASON[fields[0]]) seasons = [FORAGING_SEASON[fields[0]]];
      else if (fishSeasons.has(itemId)) seasons = fishSeasons.get(itemId);
      else if (cropSeasons.has(itemId)) seasons = cropSeasons.get(itemId);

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
      });
    }

    // Campo 4 vacio = hay que entregar todos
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
      items,
    });
  }

  // Avisa si alguna clave escrita a mano en bundleEditorial.js no coincide con ningun lote o item real.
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

  // Valida cada documento contra el esquema (no necesita conexion)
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

  // Resumen para revisar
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

  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Falta MONGODB_URI en el archivo .env');

  await mongoose.connect(uri, { dbName: 'junimostats' }); // mismo dbName que server.js
  try {
    await Bundle.deleteMany({}); // el seed es la fuente de verdad: se recarga completo
    const inserted = await Bundle.insertMany(docs);
    console.log(`Insertados ${inserted.length} bundles en "${Bundle.collection.name}".`);
  } finally {
    await mongoose.disconnect();
  }
}

// Ejecuta main() solo cuando corres `node scripts/seedBundles.js`, no al importarlo.
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
