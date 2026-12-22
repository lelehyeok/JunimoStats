import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import Villager from '../models/Villager.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');

// DisplayName viene como "[LocalizedText Strings\Objects:Parsnip_Name]" o "...\NPCNames:Wizard"
const OBJECT_NAME_TOKEN = /^\[LocalizedText Strings\\Objects:(.+)\]$/;
const NPC_NAME_TOKEN = /^\[LocalizedText Strings\\NPCNames:(.+)\]$/;

async function readJson(fileName) {
  const raw = await fs.readFile(path.join(DATA_DIR, fileName), 'utf8');
  return JSON.parse(raw.replace(/^\uFEFF/, '')); // por si el json trae BOM al inicio
}

function localizedObjectName(obj, esStrings) {
  const key = OBJECT_NAME_TOKEN.exec(obj.DisplayName ?? '')?.[1];
  return { en: obj.Name, es: (key && esStrings[key]) || obj.Name };
}

// NPCGiftTastes.json trae 5 pares dialogo/IDs separados por "/": indices 1, 3, 5, 7 y 9 son las listas
function parseTastes(tasteString) {
  const parts = tasteString.split('/');
  const ids = (index) => (parts[index] ?? '').split(' ').filter(Boolean);
  return { love: ids(1), like: ids(3), dislike: ids(5), hate: ids(7), neutral: ids(9) };
}

export function buildVillagers({ characters, tastes, objects, objectsEs, namesEn, namesEs }) {
  const docs = [];
  const problems = [];
  const universalLoves = (tastes.Universal_Love ?? '').split(' ').filter(Boolean);

  for (const [key, tasteString] of Object.entries(tastes)) {
    if (key.startsWith('Universal_')) continue; // las 5 filas Universal_Love/Like/Neutral/Dislike/Hate no son aldeanos

    const character = characters[key];
    if (!character) {
      problems.push(`Aldeano ${key}: no aparece en Characters.json`);
      continue;
    }

    const { love, like, dislike, hate, neutral } = parseTastes(tasteString);

    // amores universales (74, 446, 797, 373, 279) no se copian si estan en otro nivel (Penny odia 446, Haley 74)
    const otherLevels = new Set([...like, ...neutral, ...dislike, ...hate]);
    const universalForThisVillager = universalLoves.filter((id) => !otherLevels.has(id));
    const skipped = universalLoves.filter((id) => otherLevels.has(id));
    if (skipped.length > 0) {
      problems.push(`${key}: no se copian los amores universales ${skipped.join(', ')} (los tiene en otro nivel)`);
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

  return { docs, problems };
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');

  const [characters, tastes, objects, objectsEs, namesEn, namesEs] = await Promise.all([
    readJson('Characters.json'),
    readJson('NPCGiftTastes.json'),
    readJson('Objects.json'),
    readJson('Objects.es-ES.json'),
    readJson('NPCNames.json'),
    readJson('NPCNames.es-ES.json'),
  ]);

  const { docs, problems } = buildVillagers({ characters, tastes, objects, objectsEs, namesEn, namesEs });
  problems.forEach((p) => console.warn(`Aviso: ${p}`));
  console.log(`Aldeanos construidos: ${docs.length}`);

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

  const distinctItems = new Set(docs.flatMap((d) => d.loves.map((l) => l.itemId)));
  console.log(`Regalos distintos entre todos los aldeanos: ${distinctItems.size}`);
  const withTags = docs.filter((d) => d.loveTags.length > 0).map((d) => `${d.key} (${d.loveTags.join(', ')})`);
  console.log(`Aldeanos con etiquetas aparte: ${withTags.join('; ')}`);

  if (dryRun) {
    console.log('Dry run: no se escribio nada en la base de datos.');
    return;
  }

  if (docs.length === 0) throw new Error('No se construyeron aldeanos validos; se aborta escritura en Atlas');

  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Falta MONGODB_URI en el archivo .env');

  const validKeys = docs.map((d) => d.key);
  const ops = docs.map((doc) => ({
    replaceOne: {
      filter: { key: doc.key },
      replacement: doc,
      upsert: true,
    },
  }));

  await mongoose.connect(uri, { dbName: 'junimostats' });
  try {
    // actualizacion atomica por lote para evitar dejar la coleccion vacia en produccion
    const bulkResult = await Villager.bulkWrite(ops, { ordered: false });
    const deleteResult = await Villager.deleteMany({ key: { $nin: validKeys } });
    console.log(
      `Sincronizados ${docs.length} aldeanos en "${Villager.collection.name}" ` +
        `(insertados: ${bulkResult.upsertedCount ?? 0}, actualizados: ${bulkResult.modifiedCount ?? 0}, eliminados: ${deleteResult.deletedCount ?? 0}).`
    );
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