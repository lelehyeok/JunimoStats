import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const CP_FOLDER_NAME = '[CP] Stardew Valley Expanded';
const STEAM_SVE_CP_DIR = 'C:\\Program Files (x86)\\Steam\\steamapps\\common\\Stardew Valley\\Mods\\Stardew Valley Expanded\\[CP] Stardew Valley Expanded';

export const SVE_ITEM_PREFIX = 'FlashShifter.StardewValleyExpandedCP_';
export const SVE_SOCIAL_NPC_KEYS = [
  'Andy',
  'Apples',
  'Claire',
  'GuntherSilvian',
  'SVE_Henchman',
  'Lance',
  'MarlonFay',
  'Martin',
  'Morgan',
  'MorrisTod',
  'Olivia',
  'Scarlett',
  'Sophia',
  'Susan',
  'Victor',
];

const UNIVERSAL_TASTE_KEYS = [
  'Universal_Love',
  'Universal_Like',
  'Universal_Dislike',
  'Universal_Hate',
  'Universal_Neutral',
];

function resolveCpSubdir(dir) {
  if (!dir) return null;
  if (fs.existsSync(path.join(dir, 'i18n', 'default.json'))) return path.resolve(dir);
  const nested = path.join(dir, CP_FOLDER_NAME);
  if (fs.existsSync(path.join(nested, 'i18n', 'default.json'))) return path.resolve(nested);
  return null;
}

function stripJsoncComments(source) {
  let out = '';
  let inString = false;
  let escaped = false;

  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    const next = source[i + 1];

    if (inString) {
      out += ch;
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      out += ch;
    } else if (ch === '/' && next === '/') {
      while (i < source.length && source[i] !== '\n') i += 1;
      if (i < source.length) out += '\n';
    } else if (ch === '/' && next === '*') {
      i += 2;
      while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) {
        if (source[i] === '\n') out += '\n';
        i += 1;
      }
      i += 1;
    } else {
      out += ch;
    }
  }

  return out;
}

function normalizeJsoncTokens(source) {
  let out = '';
  let inString = false;
  let escaped = false;

  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];

    if (inString) {
      out += ch;
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }

    // Quita comas colgantes antes de } o ]
    if (ch === ',') {
      let j = i + 1;
      while (j < source.length && /\s/.test(source[j])) j += 1;
      if (source[j] === '}' || source[j] === ']') continue;
      out += ch;
      continue;
    }

    // Normaliza decimales sin cero inicial (.03 -> 0.03, -.05 -> -0.05)
    if (ch === '.' && /\d/.test(source[i + 1] || '') && !/[\w.]/.test(source[i - 1] || '')) {
      out += '0.';
      continue;
    }

    // Cita claves numericas sin comillas en objetos (quirk de Content Patcher en Susan.json/Krobus.json)
    if (ch >= '0' && ch <= '9') {
      let prev = out.length - 1;
      while (prev >= 0 && /\s/.test(out[prev])) prev -= 1;
      if (prev >= 0 && (out[prev] === '{' || out[prev] === ',')) {
        let j = i;
        while (j < source.length && source[j] >= '0' && source[j] <= '9') j += 1;
        let k = j;
        while (k < source.length && /\s/.test(source[k])) k += 1;
        if (source[k] === ':') {
          out += `"${source.slice(i, j)}"`;
          i = j - 1;
          continue;
        }
      }
    }

    out += ch;
  }

  return out;
}

export function parseJsonc(raw) {
  const withoutBom = String(raw).replace(/^\uFEFF/, '');
  const withoutComments = stripJsoncComments(withoutBom);
  return JSON.parse(normalizeJsoncTokens(withoutComments));
}

export function resolveSveI18n(text, esDict = {}, enDict = {}) {
  const raw = String(text ?? '');
  const tokenRe = /\{\{i18n:([^}]+)\}\}/g;

  const en = raw.replace(tokenRe, (full, rawKey) => {
    const key = rawKey.trim();
    return Object.hasOwn(enDict, key) ? String(enDict[key]) : full;
  });

  const es = raw.replace(tokenRe, (full, rawKey) => {
    const key = rawKey.trim();
    if (Object.hasOwn(esDict, key)) return String(esDict[key]);
    if (Object.hasOwn(enDict, key)) return String(enDict[key]);
    return full;
  });

  return { en, es };
}

export function resolveSveModDir() {
  const candidates = [
    process.env.SVE_MOD_DIR,
    path.join(REPO_ROOT, 'data', 'sve', CP_FOLDER_NAME),
    path.join(REPO_ROOT, 'data', 'sve'),
    STEAM_SVE_CP_DIR,
  ];

  for (const candidate of candidates) {
    const resolved = resolveCpSubdir(candidate);
    if (resolved) return resolved;
  }
  return null;
}

async function readJsoncFile(cpDir, relPath) {
  const raw = await fsp.readFile(path.join(cpDir, relPath), 'utf8');
  return parseJsonc(raw);
}

function mergeEditDataEntries(changes, targetName) {
  const merged = {};
  const expected = targetName.toLowerCase();
  for (const change of changes || []) {
    if (change?.Action !== 'EditData') continue;
    if (String(change.Target || '').toLowerCase() !== expected) continue;
    if (change.Entries && typeof change.Entries === 'object') {
      Object.assign(merged, change.Entries);
    }
  }
  return merged;
}

function extractFishSeasons(fishChanges) {
  const map = new Map();
  const fishEntries = mergeEditDataEntries(fishChanges, 'Data/Fish');
  for (const [itemId, row] of Object.entries(fishEntries)) {
    const fields = String(row).split('/');
    if (fields[1] === 'trap' || !fields[6]) continue;
    map.set(
      itemId,
      fields[6]
        .split(' ')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
    );
  }
  return map;
}

function extractUniversalGiftTastes(changes) {
  const tastes = {
    Universal_Love: [],
    Universal_Like: [],
    Universal_Dislike: [],
    Universal_Hate: [],
    Universal_Neutral: [],
  };

  for (const change of changes || []) {
    if (change?.Action !== 'EditData') continue;
    if (String(change.Target || '').toLowerCase() !== 'data/npcgifttastes') continue;
    for (const op of change.TextOperations || []) {
      if (op?.Operation !== 'Append') continue;
      if (!Array.isArray(op.Target) || op.Target[0] !== 'Entries') continue;
      const tasteKey = op.Target[1];
      if (!UNIVERSAL_TASTE_KEYS.includes(tasteKey)) continue;
      const delimiter = op.Delimiter || ' ';
      const ids = String(op.Value || '')
        .split(delimiter)
        .map((id) => id.trim())
        .filter(Boolean);
      tastes[tasteKey].push(...ids);
    }
  }

  return tastes;
}

function extractBundlesRaw(changes) {
  const normal = {};
  const hard = {};

  for (const change of changes || []) {
    if (change?.Action !== 'EditData') continue;
    if (String(change.Target || '').toLowerCase() !== 'data/bundles') continue;
    if (!change.Entries || typeof change.Entries !== 'object') continue;
    if (change.When?.HardSVECommunityBundles === true) {
      Object.assign(hard, change.Entries);
    } else if (change.When?.SVECommunityBundles === true && change.When?.HardSVECommunityBundles === false) {
      Object.assign(normal, change.Entries);
    }
  }

  return { normal, hard };
}

export async function loadSveContext(modDir = resolveSveModDir()) {
  const cpDir = resolveCpSubdir(modDir);
  if (!cpDir) {
    throw new Error('No se encontró la carpeta [CP] Stardew Valley Expanded (define SVE_MOD_DIR o data/sve).');
  }

  const [i18nEn, i18nEs, objectsDoc, bigCraftablesDoc, fishDoc, bundlesDoc, cropsDoc, universalDoc] =
    await Promise.all([
      readJsoncFile(cpDir, 'i18n/default.json'),
      readJsoncFile(cpDir, 'i18n/es.json'),
      readJsoncFile(cpDir, 'code/Items/Objects.json'),
      readJsoncFile(cpDir, 'code/Items/BigCraftables.json'),
      readJsoncFile(cpDir, 'code/Other/Fish.json'),
      readJsoncFile(cpDir, 'code/Other/Bundles.json'),
      readJsoncFile(cpDir, 'code/Items/Crops.json'),
      readJsoncFile(cpDir, 'code/Items/UniversalGiftTaste.json'),
    ]);

  return {
    cpDir,
    i18nEn,
    i18nEs,
    objects: mergeEditDataEntries(objectsDoc.Changes, 'Data/Objects'),
    bigCraftables: mergeEditDataEntries(bigCraftablesDoc.Changes, 'Data/BigCraftables'),
    fishSeasons: extractFishSeasons(fishDoc.Changes),
    cropsEntries: mergeEditDataEntries(cropsDoc.Changes, 'Data/Crops'),
    universalGiftTastes: extractUniversalGiftTastes(universalDoc.Changes),
    bundlesRaw: extractBundlesRaw(bundlesDoc.Changes),
  };
}
