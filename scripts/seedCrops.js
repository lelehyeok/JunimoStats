import 'dotenv/config';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import Crop from '../models/Crop.js';
import { loadSveContext, parseJsonc, resolveSveI18n } from './sveParser.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');

// orden de prioridad de tiendas con oro; fuera Joja, Mercado Nocturno y Festival del Desierto
const GOLD_SHOPS = ['SeedShop', 'Sandy', 'Festival_EggFestival_Pierre', 'Traveler'];

// en Objects.json DisplayName viene como "[LocalizedText Strings\Objects:Parsnip_Name]"
const OBJECT_NAME_TOKEN = /^\[LocalizedText Strings\\Objects:(.+)\]$/;

async function readJson(fileName) {
  const raw = await fsp.readFile(path.join(DATA_DIR, fileName), 'utf8');
  return JSON.parse(raw.replace(/^\uFEFF/, '')); // por si el json trae BOM al inicio
}

function localizedName(obj, esStrings) {
  const key = OBJECT_NAME_TOKEN.exec(obj.DisplayName ?? '')?.[1];
  return { en: obj.Name, es: (key && esStrings[key]) || obj.Name };
}

function localizedSveName(obj, i18nEs, i18nEn) {
  const resolved = resolveSveI18n(obj.DisplayName ?? obj.Name, i18nEs, i18nEn);
  return {
    en: resolved.en || obj.Name,
    es: resolved.es || resolved.en || obj.Name,
  };
}

function cleanItemId(itemId) {
  return String(itemId ?? '').replace(/^\(O\)/, '').trim();
}

export function loadSveShopFiles(cpDir) {
  const shopFiles = [];
  for (const sub of ['vanilla', 'SVE']) {
    const dir = path.join(cpDir, 'code', 'Shops', sub);
    if (!fs.existsSync(dir)) continue;
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
    for (const file of files) {
      const raw = fs.readFileSync(path.join(dir, file), 'utf8');
      shopFiles.push({ relPath: `${sub}/${file}`, doc: parseJsonc(raw) });
    }
  }
  return shopFiles;
}

function collectSveGoldShopItems(shopFilesData) {
  const shopItems = new Map();
  const pushItem = (shopId, shopCurrency, item) => {
    if (!item || typeof item !== 'object') return;
    if (shopCurrency !== undefined && shopCurrency !== null && Number(shopCurrency) !== 0) return;
    if (item.TradeItemId) return; // trueque (ej. DesertTrade), no venta por oro
    const itemId = cleanItemId(item.ItemId ?? item.ItemID);
    if (!itemId) return;
    if (!shopItems.has(shopId)) shopItems.set(shopId, []);
    shopItems.get(shopId).push({ itemId, price: item.Price });
  };

  for (const entry of shopFilesData || []) {
    const doc = entry?.doc ?? entry;
    for (const ch of doc?.Changes || []) {
      if (ch?.Action !== 'EditData') continue;
      if (String(ch.Target || '').toLowerCase() !== 'data/shops') continue;
      if (!ch.Entries || typeof ch.Entries !== 'object') continue;

      if (Array.isArray(ch.TargetField) && ch.TargetField.length === 2 && ch.TargetField[1] === 'Items') {
        const shopId = ch.TargetField[0];
        for (const item of Object.values(ch.Entries)) {
          pushItem(shopId, 0, item);
        }
      } else if (Array.isArray(ch.TargetField) && ch.TargetField.length === 1) {
        const shopId = ch.TargetField[0];
        const items = Array.isArray(ch.Entries.Items) ? ch.Entries.Items : [];
        for (const item of items) {
          pushItem(shopId, ch.Entries.Currency, item);
        }
      } else {
        for (const [shopId, shop] of Object.entries(ch.Entries)) {
          const items = Array.isArray(shop?.Items) ? shop.Items : [];
          for (const item of items) {
            pushItem(shopId, shop?.Currency, item);
          }
        }
      }
    }
  }
  return shopItems;
}

function findSveSeedPrice(seedId, seedObj, shopItemsMap) {
  const orderedShops = [
    ...GOLD_SHOPS,
    ...[...shopItemsMap.keys()].filter((id) => !GOLD_SHOPS.includes(id)).sort(),
  ];
  for (const shopId of orderedShops) {
    const items = shopItemsMap.get(shopId);
    if (!items) continue;
    const entry = items.find((item) => item.itemId === seedId);
    if (!entry) continue;

    const rawPrice = Number(entry.price);
    if (!Number.isFinite(rawPrice)) continue;
    const price = rawPrice >= 0 ? rawPrice : rawPrice === -1 ? (seedObj.Price ?? 0) * 2 : 0;
    if (price > 0) return { seedPrice: price, seedSource: shopId };
  }
  return { seedPrice: null, seedSource: null };
}

// Price -1 en Shops.json = el doble del Price de Objects.json; TradeItemId es trueque
function findSeedPrice(seedId, seedObj, shopsJson) {
  for (const shopId of GOLD_SHOPS) {
    const items = shopsJson[shopId]?.Items ?? [];
    const entry = items.find(
      (item) => String(item.ItemId).replace(/^\(O\)/, '') === seedId && !item.TradeItemId
    );
    if (!entry) continue;

    const price = entry.Price >= 0 ? entry.Price : seedObj.Price * 2;
    if (price > 0) return { seedPrice: price, seedSource: shopId }; // fresa y cactus traen Price 0 en Objects.json
  }
  return { seedPrice: null, seedSource: null };
}

export function buildCrops(cropsJson, objectsJson, esStrings, shopsJson) {
  const docs = [];
  const problems = [];

  for (const [seedId, crop] of Object.entries(cropsJson)) {
    const seedObj = objectsJson[seedId];
    const harvestObj = objectsJson[crop.HarvestItemId];

    if (!seedObj || !harvestObj) {
      problems.push(`Cultivo ${seedId}: falta en Objects.json la semilla o el producto ${crop.HarvestItemId}`);
      continue;
    }

    // cafe (433, 4/1) y grosella (493, 2/1) tienen Max < Min, el juego usa el minimo
    const harvestMinStack = crop.HarvestMinStack;
    const harvestMaxStack = Math.max(crop.HarvestMinStack, crop.HarvestMaxStack);

    docs.push({
      seedId,
      source: 'vanilla',
      seedName: localizedName(seedObj, esStrings),
      name: localizedName(harvestObj, esStrings),
      harvestItemId: String(crop.HarvestItemId),
      harvestCategory: harvestObj.Category,
      basePrice: harvestObj.Price,
      ...findSeedPrice(seedId, seedObj, shopsJson),
      seasons: crop.Seasons.map((s) => s.toLowerCase()),
      growthDays: crop.DaysInPhase.reduce((total, days) => total + days, 0),
      regrowDays: crop.RegrowDays,
      harvestMinStack,
      harvestMaxStack,
      extraHarvestChance: crop.ExtraHarvestChance,
      isRaised: crop.IsRaised,
      isPaddyCrop: crop.IsPaddyCrop,
      harvestMethod: crop.HarvestMethod,
    });
  }

  return { docs, problems };
}

export function buildSveCrops(sveCtx, shopFilesData) {
  const docs = [];
  const problems = [];
  const resolvedShops = shopFilesData ?? (sveCtx?.cpDir ? loadSveShopFiles(sveCtx.cpDir) : []);
  const shopItemsMap = collectSveGoldShopItems(resolvedShops);

  for (const [seedId, crop] of Object.entries(sveCtx.cropsEntries || {})) {
    const seedObj = sveCtx.objects?.[seedId];
    const harvestObj = sveCtx.objects?.[crop.HarvestItemId];

    if (!seedObj || !harvestObj) {
      problems.push(`Cultivo SVE ${seedId}: falta en Objects.json la semilla o el producto ${crop.HarvestItemId}`);
      continue;
    }

    // 6 cultivos SVE traen HarvestMinStack: 0 / HarvestMaxStack: 0; en Stardew C# equivale a 1
    const harvestMinStack = Math.max(1, crop.HarvestMinStack || 1);
    const harvestMaxStack = Math.max(harvestMinStack, crop.HarvestMaxStack || 1);

    docs.push({
      seedId,
      source: 'sve',
      seedName: localizedSveName(seedObj, sveCtx.i18nEs, sveCtx.i18nEn),
      name: localizedSveName(harvestObj, sveCtx.i18nEs, sveCtx.i18nEn),
      harvestItemId: String(crop.HarvestItemId),
      harvestCategory: harvestObj.Category,
      basePrice: harvestObj.Price,
      ...findSveSeedPrice(seedId, seedObj, shopItemsMap),
      seasons: (crop.Seasons || []).map((s) => s.toLowerCase()),
      growthDays: (crop.DaysInPhase || []).reduce((total, days) => total + days, 0),
      regrowDays: crop.RegrowDays,
      harvestMinStack,
      harvestMaxStack,
      extraHarvestChance: crop.ExtraHarvestChance ?? 0,
      isRaised: Boolean(crop.IsRaised),
      isPaddyCrop: Boolean(crop.IsPaddyCrop),
      harvestMethod: crop.HarvestMethod || 'Grab',
    });
  }

  return { docs, problems };
}

async function main() {
  const cliArgs = process.argv.slice(2);
  const unknownFlags = cliArgs.filter((arg) => arg !== '--dry-run' && arg !== '--sve');
  if (unknownFlags.length > 0) {
    throw new Error(`Bandera no reconocida: ${unknownFlags.join(', ')}. Opciones válidas: --dry-run, --sve`);
  }
  const dryRun = cliArgs.includes('--dry-run');
  const sveMode = cliArgs.includes('--sve');

  let docs;
  let problems;
  let totalEntries;

  if (sveMode) {
    const sveCtx = await loadSveContext();
    const shopFiles = loadSveShopFiles(sveCtx.cpDir);
    totalEntries = Object.keys(sveCtx.cropsEntries || {}).length;
    ({ docs, problems } = buildSveCrops(sveCtx, shopFiles));
  } else {
    const [cropsJson, objectsJson, esStrings, shopsJson] = await Promise.all([
      readJson('Crops.json'),
      readJson('Objects.json'),
      readJson('Objects.es-ES.json'),
      readJson('Shops.json'),
    ]);
    totalEntries = Object.keys(cropsJson).length;
    ({ docs, problems } = buildCrops(cropsJson, objectsJson, esStrings, shopsJson));
  }

  problems.forEach((p) => console.warn(`Aviso: ${p}`));
  console.log(`Cultivos ${sveMode ? 'SVE ' : ''}construidos: ${docs.length} de ${totalEntries}`);

  let invalidCount = 0;
  for (const doc of docs) {
    try {
      await new Crop(doc).validate();
    } catch (error) {
      invalidCount += 1;
      console.error(`Invalido ${doc.seedId} (${doc.name.en}): ${error.message}`);
    }
  }
  if (invalidCount > 0) throw new Error('Hay documentos que no cumplen el esquema');
  if (sveMode && problems.length > 0) throw new Error('Hay cultivos SVE sin resolver; revisa los avisos');

  const withGold = docs.filter((d) => d.seedPrice !== null);
  const noGold = docs.filter((d) => d.seedPrice === null).map((d) => d.seedName.en);
  if (sveMode) {
    console.log(
      `Con compra por oro: ${withGold.length} -> ${withGold.map((d) => `${d.name.en} (${d.seedPrice}g @ ${d.seedSource})`).join(', ')}`
    );
  }
  console.log(`Sin compra por oro (seedPrice: null): ${noGold.length} -> ${noGold.join(', ')}`);

  if (dryRun) {
    console.log('Dry run: no se escribio nada en la base de datos.');
    return;
  }

  if (docs.length === 0) throw new Error('No se construyeron cultivos validos; se aborta escritura en Atlas');

  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Falta MONGODB_URI en el archivo .env');

  const validIds = docs.map((d) => d.seedId);
  const ops = docs.map((doc) => ({
    replaceOne: {
      filter: { seedId: doc.seedId },
      replacement: doc,
      upsert: true,
    },
  }));
  const deleteFilter = sveMode
    ? { source: 'sve', seedId: { $nin: validIds } }
    : { source: { $ne: 'sve' }, seedId: { $nin: validIds } };

  await mongoose.connect(uri, { dbName: 'junimostats' });
  try {
    // actualizacion atomica por lote para evitar dejar la coleccion vacia en produccion
    const bulkResult = await Crop.bulkWrite(ops, { ordered: false });
    const deleteResult = await Crop.deleteMany(deleteFilter);
    console.log(
      `Sincronizados ${docs.length} cultivos ${sveMode ? 'SVE ' : ''}en "${Crop.collection.name}" ` +
        `(insertados: ${bulkResult.upsertedCount ?? 0}, actualizados: ${bulkResult.modifiedCount ?? 0}, eliminados: ${deleteResult.deletedCount ?? 0}).`
    );
  } finally {
    await mongoose.disconnect();
  }
}

// corre main() solo si se ejecuta directo, no al importar buildCrops
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
