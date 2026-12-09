// =========================================
// DATOS BASE DE STARDEW VALLEY (PROVISIONALES FRONTEND)
// =========================================
const SEASON_NAMES = {
  spring: 'Primavera',
  summer: 'Verano',
  fall: 'Otoño',
  winter: 'Invierno'
};

// =========================================
// CATÁLOGO DE CULTIVOS
// Los cultivos vienen de la API (/api/crops) en vez de estar escritos a mano.
// =========================================
// Lista donde se guardan los cultivos que llegan de la API.
let cropsCatalog = [];

// Traduce un cultivo de la API a la forma que usa el resto del código (el -1 de rebrote pasa a 0).
function adaptCrop(apiCrop) {
  const typeByCategory = { '-75': 'veg', '-79': 'fruit', '-80': 'flower' };
  return {
    id: apiCrop.seedId,
    harvestItemId: apiCrop.harvestItemId,
    name: apiCrop.name.es,
    seedCost: apiCrop.seedPrice,
    sellPrice: apiCrop.basePrice,
    growDays: apiCrop.growthDays,
    regrow: apiCrop.regrowDays > 0 ? apiCrop.regrowDays : 0, // la API usa -1 para una sola cosecha
    yieldPerHarvest: apiCrop.harvestMinStack,
    type: typeByCategory[apiCrop.harvestCategory] || 'other',
    seasons: apiCrop.seasons
  };
}

// Pide los cultivos a la API una sola vez y se queda con los que se compran con oro.
async function loadCrops() {
  const response = await fetch('/api/crops');
  if (!response.ok) throw new Error(`La API respondió ${response.status}`);
  const apiCrops = await response.json();
  // Solo los que se compran con oro: la simulación trata de invertir oro en semillas.
  // Ordena los cultivos alfabéticamente por su nombre en español.
  cropsCatalog = apiCrops
    .filter((c) => c.seedPrice !== null)
    .map(adaptCrop)
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

// Devuelve los cultivos de una estación.
function getSeasonCrops(season) {
  return cropsCatalog.filter((c) => c.seasons.includes(season));
}

// Lista de aldeanos que llega de la API (/api/villagers). Cada regalo trae su ID
// y su nombre en español.
let villagers = [];

// Los 5 regalos que casi todos aman; se excluyen de la red de gustos compartidos
// porque conectarían a todos con todos.
const UNIVERSAL_LOVE_IDS = new Set(['74', '446', '797', '373', '279']);

// Traduce un aldeano de la API a la forma que usa el resto del código.
function adaptVillager(apiVillager) {
  return {
    key: apiVillager.key,
    name: apiVillager.name.es,
    birthday: apiVillager.birthday,
    socialTab: apiVillager.socialTab,
    canBeRomanced: apiVillager.canBeRomanced, // Se usa para el máximo de corazones
    loves: apiVillager.loves.map((gift) => ({ itemId: gift.itemId, name: gift.name.es }))
  };
}

// Pide los aldeanos a la API (ya vienen ordenados por nombre).
async function loadVillagers() {
  const response = await fetch('/api/villagers'); // la API ya los manda ordenados por nombre
  if (!response.ok) throw new Error(`La API respondió ${response.status}`);
  const apiVillagers = await response.json();
  villagers = apiVillagers.map(adaptVillager);
  if (state.availableItems !== null) syncChestGiftTagsFromSave();
}

// Devuelve los aldeanos que se muestran: los que el juego muestra siempre y los que
// ya conoces según la partida cargada. Sin partida cargada se muestran todos.
function getVisibleVillagers() {
  return villagers.filter(
    (v) => state.metVillagers === null || v.socialTab === 'AlwaysShown' || state.metVillagers.has(v.key)
  );
}

// Pasa el texto a minúsculas y sin acentos, para que "cafe" encuentre "Café".
function normalizeText(text) {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

// Llena con los aldeanos visibles el selector de la calculadora de corazones y el
// de la red de gustos compartidos.
function populateVillagerSelect() {
  ['calc-villager', 'shared-villager-select'].forEach((id) => {
    const select = document.getElementById(id);
    if (!select) return;
    const previous = select.value;
    select.innerHTML = getVisibleVillagers().map((v) => `
      <option value="${v.key}">${v.name} (Cumple: ${SEASON_NAMES[v.birthday.season]} ${v.birthday.day})</option>
    `).join('');
    if ([...select.options].some((option) => option.value === previous)) {
      select.value = previous; // conserva la elección si el aldeano sigue en la lista
    }
  });
}

// Llena la lista de sugerencias del buscador de regalos con los nombres oficiales.
function populateGiftOptions() {
  const names = [...new Set(villagers.flatMap((v) => v.loves.map((gift) => gift.name)))]
    .sort((a, b) => a.localeCompare(b, 'es'));
  document.getElementById('gift-options').innerHTML =
    names.map((name) => `<option value="${name}"></option>`).join('');
}

// El Centro Cívico se llena con los lotes de la API (/api/bundles) en vez de la lista escrita a mano.
// Lista de lotes tal como llegan de la API, y su versión aplanada (una fila por ítem) para los renders.
let bundlesCatalog = [];
let ccItems = [];
let bundlesLoadFailed = false;

// La sala del Mercado Joja abandonado ("El extraviado") solo existe en la ruta Joja:
// se deja fuera para que el progreso del Centro Cívico pueda llegar al 100%.
const CC_EXCLUDED_ROOMS = ['Abandoned Joja Mart'];

// Orden de los 6 booleanos de areasComplete en el XML de la partida.
const CC_AREA_ROOMS = ['Pantry', 'Crafts Room', 'Fish Tank', 'Boiler Room', 'Vault', 'Bulletin Board'];

// Calidad mínima que pide el lote (mismos códigos que el XML: 1 plata, 2 oro, 4 iridio).
const QUALITY_LABELS = { 1: 'plata', 2: 'oro', 4: 'iridio' };

// El nombre de sala, la recompensa desbloqueable, las notas y las rutas ya llegan
// desde /api/bundles (mezcladas en el seed desde scripts/bundleEditorial.js).
// Aplana los lotes de la API a una fila por ítem, con la forma que ya usan los renders.
// La clave de cada fila es "bundleId:posición" (no el itemId, porque hay ids repetidos,
// como la madera en Construcción). Cada lote de la Bóveda es una sola fila marcada de oro.
function adaptBundles(apiBundles) {
  const rows = [];
  apiBundles
    .filter((bundle) => !CC_EXCLUDED_ROOMS.includes(bundle.room))
    .forEach((bundle) => {
      const rewardName = bundle.reward
        ? (bundle.reward.quantity > 1 ? `${bundle.reward.name.es} (x${bundle.reward.quantity})` : bundle.reward.name.es)
        : 'Sin recompensa';
      const common = {
        bundleId: bundle.bundleId,
        bundle: bundle.name.es,
        room: bundle.room,
        roomName: bundle.roomName?.es || bundle.room,
        roomReward: bundle.roomReward?.es || bundle.room,
        reward: rewardName,
        minRequired: bundle.minRequired, // null = hay que entregar todos
        done: false // empieza sin marcar; al cargar una partida se rellena con su progreso
      };

      if (bundle.goldCost !== null) {
        rows.push({
          ...common,
          id: `${bundle.bundleId}:oro`,
          itemId: '-1',
          name: bundle.name.es,
          isGold: true,
          seasons: [],
          note: bundle.note || `Entregar ${bundle.goldCost.toLocaleString('es')} de oro`,
          deps: Array.isArray(bundle.deps) ? bundle.deps : []
        });
        return;
      }

      bundle.items.forEach((item, index) => {
        const id = `${bundle.bundleId}:${index}`;
        const quality = QUALITY_LABELS[item.minQuality] ? `Calidad ${QUALITY_LABELS[item.minQuality]} o superior` : '';
        const defaultNote = [`Cantidad: ${item.quantity}`, quality].filter(Boolean).join(' · ');
        rows.push({
          ...common,
          id,
          itemId: item.itemId,
          name: item.quantity > 1 ? `${item.name.es} (x${item.quantity})` : item.name.es,
          isGold: false,
          seasons: item.seasons, // [] = cualquier estación
          note: item.note || defaultNote,
          deps: Array.isArray(item.deps) ? item.deps : []
        });
      });
    });
  return rows;
}

// Pide los lotes a la API. Si falla, no tumba el resto del arranque: marca el error
// y la pestaña Centro Cívico muestra su propio aviso.
async function loadBundles() {
  try {
    const response = await fetch('/api/bundles');
    if (!response.ok) throw new Error(`La API respondió ${response.status}`);
    bundlesCatalog = await response.json();
    ccItems = adaptBundles(bundlesCatalog);
    if (state.communityCenter) applyCommunityCenterFromSave();
    bundlesLoadFailed = false;
  } catch (error) {
    console.error('No se pudieron cargar los lotes del Centro Cívico:', error);
    bundlesLoadFailed = true;
  }
}

// Un ítem se muestra en una estación si la incluye o si no tiene estación (cualquiera).
function ccMatchesSeason(item) {
  return item.seasons.length === 0 || item.seasons.includes(state.season);
}

// Texto de estaciones de un ítem para la lista completa.
function ccSeasonLabel(item) {
  if (item.seasons.length === 0 || item.seasons.length === 4) return 'Cualquier estación';
  return item.seasons.map((s) => SEASON_NAMES[s]).join('/');
}

// Progreso por lote: un lote queda completo con minRequired ítems hechos (o todos si es null).
function getBundleStats() {
  const stats = new Map();
  ccItems.forEach((item) => {
    if (!stats.has(item.bundleId)) {
      stats.set(item.bundleId, {
        room: item.room,
        roomName: item.roomName,
        roomReward: item.roomReward,
        minRequired: item.minRequired,
        total: 0,
        done: 0
      });
    }
    const s = stats.get(item.bundleId);
    s.total += 1;
    if (item.done) s.done += 1;
  });
  stats.forEach((s) => {
    s.required = s.minRequired === null ? s.total : Math.min(s.minRequired, s.total);
    s.complete = s.done >= s.required;
  });
  return stats;
}

// Lectura del progreso del Centro Cívico desde el XML de la partida.
// Busca un hijo directo por nombre de etiqueta (más rápido y seguro en XML grande).
function getXmlDirectChild(parent, tagName) {
  if (!parent || !parent.children) return null;
  return [...parent.children].find((el) => el.tagName === tagName) || null;
}

// Extrae las casillas de bundles, las áreas completas y las definiciones <bundleData> de la partida.
function parseCommunityCenterSave(xml) {
  const root = xml && xml.documentElement;
  if (!root) return null;

  const locationsNode = getXmlDirectChild(root, 'locations');
  const ccLocation = locationsNode
    ? [...locationsNode.children].find(
        (loc) =>
          loc.tagName === 'GameLocation' &&
          (loc.getAttribute('xsi:type') === 'CommunityCenter' ||
            loc.getAttributeNS('http://www.w3.org/2001/XMLSchema-instance', 'type') === 'CommunityCenter' ||
            getXmlDirectChild(loc, 'name')?.textContent === 'CommunityCenter')
      )
    : null;
  if (!ccLocation) return null;

  // Casillas de cada lote: cada arreglo mide 3 * n ingredientes, solo cuentan las primeras n.
  const flagsByBundleId = {};
  const bundlesNode = getXmlDirectChild(ccLocation, 'bundles');
  if (bundlesNode) {
    [...bundlesNode.children].forEach((item) => {
      if (item.tagName !== 'item') return;
      const keyEl = getXmlDirectChild(getXmlDirectChild(item, 'key'), 'int');
      const arrEl = getXmlDirectChild(getXmlDirectChild(item, 'value'), 'ArrayOfBoolean');
      if (!keyEl || !arrEl) return;
      const bundleId = Number(keyEl.textContent);
      if (!Number.isInteger(bundleId)) return;
      flagsByBundleId[bundleId] = [...arrEl.children]
        .filter((el) => el.tagName === 'boolean')
        .map((el) => el.textContent.trim() === 'true');
    });
  }

  // Las 6 salas completas en el orden oficial: Pantry, Crafts Room, Fish Tank, Boiler Room, Vault, Bulletin Board.
  const areasComplete = {};
  const areasNode = getXmlDirectChild(ccLocation, 'areasComplete');
  if (areasNode) {
    const areaFlags = [...areasNode.children]
      .filter((el) => el.tagName === 'boolean')
      .map((el) => el.textContent.trim() === 'true');
    CC_AREA_ROOMS.forEach((room, idx) => {
      if (idx < areaFlags.length) areasComplete[room] = areaFlags[idx];
    });
  }

  // Definición de lotes que trae esta partida (<bundleData> en la raíz del XML).
  const bundleDataByKey = {};
  const bundleDataById = {};
  const bundleDataNode = getXmlDirectChild(root, 'bundleData');
  if (bundleDataNode) {
    [...bundleDataNode.children].forEach((item) => {
      if (item.tagName !== 'item') return;
      const key = getXmlDirectChild(getXmlDirectChild(item, 'key'), 'string')?.textContent;
      const value = getXmlDirectChild(getXmlDirectChild(item, 'value'), 'string')?.textContent;
      if (!key || value === undefined) return;
      const [room, idText] = key.split('/');
      const bundleId = Number(idText);
      const fields = value.split('/');
      const tokens = (fields[2] || '').split(' ').filter(Boolean);
      const ingredients = [];
      for (let i = 0; i + 2 < tokens.length; i += 3) {
        ingredients.push({
          itemId: tokens[i],
          quantity: Number(tokens[i + 1]),
          minQuality: Number(tokens[i + 2])
        });
      }
      const parsed = {
        key,
        room,
        bundleId,
        minRequired: fields[4] ? Number(fields[4]) : null,
        ingredients
      };
      bundleDataByKey[key] = parsed;
      if (Number.isInteger(bundleId)) bundleDataById[bundleId] = parsed;
    });
  }

  return { flagsByBundleId, bundleDataByKey, bundleDataById, areasComplete, modsDetected: false };
}

// Compara el <bundleData> de la partida contra el catálogo vanilla de la API para saber si hubo mods o lotes remezclados.
function detectModdedBundles(ccSave) {
  if (!ccSave || bundlesCatalog.length === 0) return false;
  const ccVanillaBundles = bundlesCatalog.filter((b) => !CC_EXCLUDED_ROOMS.includes(b.room));
  const saveKeys = Object.keys(ccSave.bundleDataByKey).filter(
    (k) => !CC_EXCLUDED_ROOMS.includes(ccSave.bundleDataByKey[k].room)
  );
  if (saveKeys.length === 0) return false;
  if (saveKeys.length !== ccVanillaBundles.length) return true;

  for (const bundle of ccVanillaBundles) {
    const saveDef = ccSave.bundleDataByKey[bundle.key];
    if (!saveDef) return true;

    if (bundle.goldCost !== null) {
      if (
        saveDef.ingredients.length !== 1 ||
        saveDef.ingredients[0].itemId !== '-1' ||
        saveDef.ingredients[0].quantity !== bundle.goldCost
      ) {
        return true;
      }
      continue;
    }

    if ((saveDef.minRequired ?? null) !== (bundle.minRequired ?? null)) return true;
    if (saveDef.ingredients.length !== bundle.items.length) return true;
    for (let i = 0; i < bundle.items.length; i += 1) {
      const s = saveDef.ingredients[i];
      const v = bundle.items[i];
      if (s.itemId !== v.itemId || s.quantity !== v.quantity || s.minQuality !== v.minQuality) {
        return true;
      }
    }
  }
  return false;
}

// Aplica el progreso de la partida a ccItems: lee las casillas en el orden de la partida y descarta ingredientes no vanilla.
function applyCommunityCenterFromSave() {
  if (ccItems.length === 0) return;
  ccItems.forEach((item) => {
    item.done = false;
  });
  if (!state.communityCenter) return;

  state.communityCenter.modsDetected = detectModdedBundles(state.communityCenter);

  const rowsByBundleId = new Map();
  ccItems.forEach((row) => {
    if (!rowsByBundleId.has(row.bundleId)) rowsByBundleId.set(row.bundleId, []);
    rowsByBundleId.get(row.bundleId).push(row);
  });

  rowsByBundleId.forEach((rows, bundleId) => {
    const flags = state.communityCenter.flagsByBundleId[bundleId];
    if (!Array.isArray(flags)) return;

    // Lotes de la Bóveda: solo la primera casilla indica si ya se pagó.
    if (rows.length === 1 && rows[0].isGold) {
      rows[0].done = Boolean(flags[0]);
      return;
    }

    const saveDef = state.communityCenter.bundleDataById[bundleId];
    if (saveDef && saveDef.ingredients.length > 0) {
      // Se leen solo las primeras n casillas en el orden de <bundleData> y se agrupan por itemId
      // en cola para conservar el orden cuando un ítem se repite (como la madera en Construcción).
      const queueByItemId = new Map();
      saveDef.ingredients.forEach((ing, idx) => {
        if (!queueByItemId.has(ing.itemId)) queueByItemId.set(ing.itemId, []);
        queueByItemId.get(ing.itemId).push(Boolean(flags[idx]));
      });
      rows.forEach((row) => {
        const queue = queueByItemId.get(row.itemId);
        row.done = queue && queue.length > 0 ? queue.shift() : false;
      });
    } else {
      rows.forEach((row, idx) => {
        row.done = Boolean(flags[idx]);
      });
    }
  });
}

// NUEVO: importa profesiones, niveles de habilidad e ítems de cofres y nevera desde el XML.
// Profesiones de la partida: bloques de 6 por habilidad (0-5 agricultura, 6-11 pesca,
// 12-17 recolección, 18-23 minería, 24-29 combate).
const PROFESSION_BY_ID = {
  0: { skill: 'farming', tier: 'lv5', id: 'rancher' },
  1: { skill: 'farming', tier: 'lv5', id: 'tiller' },
  2: { skill: 'farming', tier: 'lv10', id: 'coopmaster' },
  3: { skill: 'farming', tier: 'lv10', id: 'shepherd' },
  4: { skill: 'farming', tier: 'lv10', id: 'artisan' },
  5: { skill: 'farming', tier: 'lv10', id: 'agriculturist' },
  6: { skill: 'fishing', tier: 'lv5', id: 'fisher' },
  7: { skill: 'fishing', tier: 'lv5', id: 'trapper' },
  8: { skill: 'fishing', tier: 'lv10', id: 'angler' },
  9: { skill: 'fishing', tier: 'lv10', id: 'pirate' },
  10: { skill: 'fishing', tier: 'lv10', id: 'mariner' },
  11: { skill: 'fishing', tier: 'lv10', id: 'luremaster' },
  12: { skill: 'foraging', tier: 'lv5', id: 'forester' },
  13: { skill: 'foraging', tier: 'lv5', id: 'gatherer' },
  14: { skill: 'foraging', tier: 'lv10', id: 'lumberjack' },
  15: { skill: 'foraging', tier: 'lv10', id: 'tapper' },
  16: { skill: 'foraging', tier: 'lv10', id: 'botanist' },
  17: { skill: 'foraging', tier: 'lv10', id: 'tracker' },
  18: { skill: 'mining', tier: 'lv5', id: 'miner' },
  19: { skill: 'mining', tier: 'lv5', id: 'geologist' },
  20: { skill: 'mining', tier: 'lv10', id: 'blacksmith' },
  21: { skill: 'mining', tier: 'lv10', id: 'prospector' },
  22: { skill: 'mining', tier: 'lv10', id: 'excavator' },
  23: { skill: 'mining', tier: 'lv10', id: 'gemologist' },
  24: { skill: 'combat', tier: 'lv5', id: 'fighter' },
  25: { skill: 'combat', tier: 'lv5', id: 'scout' },
  26: { skill: 'combat', tier: 'lv10', id: 'brute' },
  27: { skill: 'combat', tier: 'lv10', id: 'defender' },
  28: { skill: 'combat', tier: 'lv10', id: 'acrobat' },
  29: { skill: 'combat', tier: 'lv10', id: 'desperado' }
};

function getXmlXsiAttr(el, localName) {
  if (!el) return null;
  return (
    el.getAttribute(`xsi:${localName}`) ||
    el.getAttributeNS('http://www.w3.org/2001/XMLSchema-instance', localName) ||
    null
  );
}

// Lee profesiones (0-29 -> slugs de SKILLS_TREE) y los 5 niveles de habilidad del jugador.
function parsePlayerSkillsSave(xml) {
  const playerNode = getXmlDirectChild(xml && xml.documentElement, 'player');
  if (!playerNode) return null;

  const skills = {
    farming: { lv5: null, lv10: null },
    mining: { lv5: null, lv10: null },
    foraging: { lv5: null, lv10: null },
    fishing: { lv5: null, lv10: null },
    combat: { lv5: null, lv10: null }
  };

  const profNode = getXmlDirectChild(playerNode, 'professions');
  if (profNode) {
    [...profNode.children].forEach((el) => {
      if (el.tagName !== 'int') return;
      const prof = PROFESSION_BY_ID[Number(el.textContent)];
      if (prof) skills[prof.skill][prof.tier] = prof.id;
    });
  }

  const readLevel = (tag) => {
    const val = Number(getXmlDirectChild(playerNode, tag)?.textContent);
    return Number.isFinite(val) ? val : 0;
  };
  const skillLevels = {
    farming: readLevel('farmingLevel'),
    mining: readLevel('miningLevel'),
    foraging: readLevel('foragingLevel'),
    fishing: readLevel('fishingLevel'),
    combat: readLevel('combatLevel')
  };

  return { skills, skillLevels };
}

// Suma los objetos vanilla de todos los cofres del jugador y la nevera de FarmHouse,
// agrupados por itemId + calidad (ignora herramientas, ropa, muebles y objetos de mods).
function parseAvailableItemsSave(xml) {
  const root = xml && xml.documentElement;
  if (!root) return [];

  const aggregated = new Map();
  const collectFromItemsNode = (itemsNode) => {
    if (!itemsNode) return;
    [...itemsNode.children].forEach((item) => {
      if (item.tagName !== 'Item') return;
      if (getXmlXsiAttr(item, 'nil') === 'true') return;
      const xsiType = getXmlXsiAttr(item, 'type');
      // En Stardew, vinos, mermeladas y flores son ColoredObject; el resto de objetos, Object.
      if (xsiType !== 'Object' && xsiType !== 'ColoredObject') return;
      const itemId = getXmlDirectChild(item, 'itemId')?.textContent?.trim();
      // Los objetos de mods llevan prefijo con punto (ej. Author.Mod_Item); se ignoran.
      if (!itemId || itemId.includes('.')) return;
      const stack = Number(getXmlDirectChild(item, 'stack')?.textContent) || 1;
      const quality = Number(getXmlDirectChild(item, 'quality')?.textContent) || 0;
      const key = `${itemId}:${quality}`;
      const existing = aggregated.get(key);
      if (existing) {
        existing.quantity += stack;
      } else {
        aggregated.set(key, { itemId, quality, quantity: stack });
      }
    });
  };

  // Cofres colocados por el jugador en cualquier mapa o edificio (normales, grandes, mini-neveras).
  xml.querySelectorAll('Object').forEach((obj) => {
    if (getXmlXsiAttr(obj, 'type') !== 'Chest') return;
    if (getXmlDirectChild(obj, 'playerChest')?.textContent !== 'true') return;
    collectFromItemsNode(getXmlDirectChild(obj, 'items'));
  });

  // Nevera fija de la casa (hijo directo <fridge> de FarmHouse, no el booleano de los cofres).
  const locationsNode = getXmlDirectChild(root, 'locations');
  if (locationsNode) {
    const farmHouse = [...locationsNode.children].find(
      (loc) =>
        loc.tagName === 'GameLocation' &&
        (getXmlXsiAttr(loc, 'type') === 'FarmHouse' ||
          getXmlDirectChild(loc, 'name')?.textContent === 'FarmHouse')
    );
    const fridgeNode = getXmlDirectChild(farmHouse, 'fridge');
    collectFromItemsNode(getXmlDirectChild(fridgeNode, 'items'));
  }

  return [...aggregated.values()];
}

// Llena el buscador inverso de regalos (state.chestItems) con los regalos amados del catálogo
// que aparecieron en los cofres o nevera de la partida cargada.
function syncChestGiftTagsFromSave() {
  if (!Array.isArray(state.availableItems) || villagers.length === 0) return;
  const lovedNameById = new Map();
  villagers.forEach((v) => {
    v.loves.forEach((gift) => {
      if (!lovedNameById.has(gift.itemId)) lovedNameById.set(gift.itemId, gift.name);
    });
  });

  const foundNames = new Set();
  state.availableItems.forEach((entry) => {
    const name = lovedNameById.get(entry.itemId);
    if (name) foundNames.add(name);
  });
  state.chestItems = [...foundNames].sort((a, b) => a.localeCompare(b, 'es'));
}

// NUEVO: persistencia de granjas en MongoDB Atlas (/api/farms) con accessToken en localStorage.
const FARM_STORAGE_KEY = 'junimostats_farms';
let farmSyncTimer = null;

// Mapa inverso slug -> { skill, tier } construido desde PROFESSION_BY_ID para restaurar state.skills.
const PROFESSION_META_BY_SLUG = Object.fromEntries(
  Object.values(PROFESSION_BY_ID).map((p) => [p.id, { skill: p.skill, tier: p.tier }])
);

function readFarmStorage() {
  try {
    const raw = localStorage.getItem(FARM_STORAGE_KEY);
    if (!raw) return { currentToken: null, byGameId: {} };
    const parsed = JSON.parse(raw);
    return {
      currentToken: typeof parsed?.currentToken === 'string' ? parsed.currentToken : null,
      byGameId: parsed?.byGameId && typeof parsed.byGameId === 'object' ? parsed.byGameId : {}
    };
  } catch {
    return { currentToken: null, byGameId: {} };
  }
}

function writeFarmStorage(data) {
  try {
    localStorage.setItem(FARM_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Modo privado o almacenamiento bloqueado: la app sigue funcionando en memoria.
  }
}

// Empaqueta el estado actual de la app con la forma exacta del modelo Farm (sin XML ni calculados).
function buildFarmPayload() {
  const professions = Object.values(state.skills)
    .flatMap((s) => [s.lv5, s.lv10])
    .filter(Boolean);

  const catalogKeys = new Set(villagers.map((v) => v.key));
  const friendship = state.friendship
    ? Object.entries(state.friendship)
        .filter(([key]) => catalogKeys.size === 0 || catalogKeys.has(key))
        .map(([villagerKey, info]) => ({
          villagerKey,
          points: Math.max(0, Number(info.points) || 0),
          status: info.status || null
        }))
    : [];

  // Agrupa ccItems por bundleId en su orden vanilla para guardar solo booleanos vanilla.
  const bundlesMap = new Map();
  ccItems.forEach((row) => {
    if (!bundlesMap.has(row.bundleId)) bundlesMap.set(row.bundleId, []);
    bundlesMap.get(row.bundleId).push(Boolean(row.done));
  });
  const bundles = [...bundlesMap.entries()].map(([bundleId, itemsDone]) => ({ bundleId, itemsDone }));

  const areasMap = state.communityCenter?.areasComplete;
  const areasComplete = areasMap && Object.keys(areasMap).length === CC_AREA_ROOMS.length
    ? CC_AREA_ROOMS.map((room) => Boolean(areasMap[room]))
    : [];

  const mapCrops = (list) =>
    (list || [])
      .filter((c) => c && c.id && Number(c.qty) >= 1)
      .map((c) => ({ seedId: String(c.id), qty: Math.max(1, Math.round(Number(c.qty))) }));

  return {
    gameId: state.farmMeta.gameId || null,
    farmName: state.farmMeta.farmName || 'Mi Granja',
    playerName: state.farmMeta.playerName || '',
    gameVersion: state.farmMeta.gameVersion || null,
    season: state.season,
    day: state.day,
    year: Math.max(1, Number(state.farmMeta.year) || 1),
    money: Math.max(0, Number(state.budget) || 0),
    professions,
    skillLevels: state.skillLevels || { farming: 0, mining: 0, foraging: 0, fishing: 0, combat: 0 },
    friendship,
    communityCenter: { areasComplete, bundles },
    availableItems: Array.isArray(state.availableItems) ? state.availableItems : [],
    modsDetected: Boolean(state.communityCenter?.modsDetected),
    simulations: {
      processType: state.processType,
      cropsBySeason: {
        spring: mapCrops(state.activeCropsBySeason.spring),
        summer: mapCrops(state.activeCropsBySeason.summer),
        fall: mapCrops(state.activeCropsBySeason.fall),
        winter: mapCrops(state.activeCropsBySeason.winter)
      }
    }
  };
}

// Guarda la granja en /api/farms. Si el gameId ya tenía token guardado en este navegador,
// actualiza esa misma granja (PUT); si no, crea una nueva (POST) y guarda su accessToken.
async function saveCurrentFarmToApi({ isImport = false } = {}) {
  const payload = buildFarmPayload();
  const storage = readFarmStorage();
  let token = isImport
    ? (payload.gameId ? storage.byGameId[payload.gameId] || null : null)
    : state.farmToken;

  try {
    let response = null;
    if (token) {
      response = await fetch(`/api/farms/${encodeURIComponent(token)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      // Si esa granja fue borrada en Atlas, creamos una nueva en vez de fallar.
      if (response.status === 404) {
        token = null;
        response = null;
      }
    }

    if (!response) {
      response = await fetch('/api/farms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    }

    if (!response.ok) throw new Error(`La API respondió ${response.status}`);
    const saved = await response.json();

    state.farmToken = saved.accessToken;
    storage.currentToken = saved.accessToken;
    if (saved.gameId) storage.byGameId[saved.gameId] = saved.accessToken;
    writeFarmStorage(storage);

    if (saveFileName) {
      const label = `Granja ${saved.farmName} · Guardada en la nube`;
      saveFileName.textContent = label;
      saveFileName.title = label;
    }
  } catch (error) {
    console.error('No se pudo guardar la granja en la nube:', error);
  }
}

// Programa un guardado automático (PUT) con pausa de 800 ms cuando ya existe una granja guardada.
function scheduleFarmSync() {
  if (!state.farmToken) return;
  clearTimeout(farmSyncTimer);
  farmSyncTimer = setTimeout(() => {
    saveCurrentFarmToApi({ isImport: false });
  }, 800);
}

// Restaura en la interfaz una granja recuperada desde GET /api/farms/:accessToken.
function applySavedFarm(farm) {
  state.farmToken = farm.accessToken;
  state.farmMeta = {
    gameId: farm.gameId || null,
    farmName: farm.farmName || 'Mi Granja',
    playerName: farm.playerName || '',
    gameVersion: farm.gameVersion || null,
    year: farm.year || 1
  };

  if (farmDisplayName && farm.farmName) {
    farmDisplayName.textContent = `Granja ${farm.farmName}`;
    farmDisplayName.title = farm.farmName;
  }
  if (saveFileName) {
    const label = `Granja ${farm.farmName} · Año ${farm.year || 1} (nube)`;
    saveFileName.textContent = label;
    saveFileName.title = label;
  }

  if (typeof farm.money === 'number') {
    state.budget = farm.money;
    if (budgetInput) budgetInput.value = state.budget;
  }
  if (farm.season && SEASON_NAMES[farm.season]) {
    state.season = farm.season;
    if (seasonSelect) seasonSelect.value = state.season;
  }
  if (typeof farm.day === 'number') {
    state.day = Math.min(28, Math.max(1, farm.day));
    if (dayInput) dayInput.value = state.day;
  }

  // Reconstruye profesiones y niveles de habilidad.
  const skills = {
    farming: { lv5: null, lv10: null },
    mining: { lv5: null, lv10: null },
    foraging: { lv5: null, lv10: null },
    fishing: { lv5: null, lv10: null },
    combat: { lv5: null, lv10: null }
  };
  (farm.professions || []).forEach((slug) => {
    const meta = PROFESSION_META_BY_SLUG[slug];
    if (meta) skills[meta.skill][meta.tier] = slug;
  });
  state.skills = skills;
  state.skillLevels = farm.skillLevels || null;
  renderSkillDropdowns();

  // Reconstruye amistad y aldeanos conocidos.
  if (Array.isArray(farm.friendship) && farm.friendship.length > 0) {
    state.metVillagers = new Set(farm.friendship.map((f) => f.villagerKey));
    state.friendship = Object.fromEntries(
      farm.friendship.map((f) => [f.villagerKey, { points: f.points, status: f.status ?? null }])
    );
  }
  populateVillagerSelect();
  fillHeartsFromSave();

  // Reconstruye progreso del Centro Cívico (casillas vanilla + aviso de mods).
  const areasComplete = {};
  if (Array.isArray(farm.communityCenter?.areasComplete)) {
    CC_AREA_ROOMS.forEach((room, idx) => {
      if (idx < farm.communityCenter.areasComplete.length) {
        areasComplete[room] = Boolean(farm.communityCenter.areasComplete[idx]);
      }
    });
  }
  state.communityCenter = {
    flagsByBundleId: {},
    bundleDataByKey: {},
    bundleDataById: {},
    areasComplete,
    modsDetected: Boolean(farm.modsDetected)
  };
  if (Array.isArray(farm.communityCenter?.bundles) && ccItems.length > 0) {
    const doneByBundle = new Map(farm.communityCenter.bundles.map((b) => [b.bundleId, b.itemsDone || []]));
    const indexByBundle = new Map();
    ccItems.forEach((row) => {
      const idx = indexByBundle.get(row.bundleId) || 0;
      indexByBundle.set(row.bundleId, idx + 1);
      const flags = doneByBundle.get(row.bundleId);
      row.done = Array.isArray(flags) ? Boolean(flags[idx]) : false;
    });
  }

  // Restaura ítems de cofres/nevera y llena el buscador inverso de regalos.
  state.availableItems = Array.isArray(farm.availableItems) ? farm.availableItems : [];
  syncChestGiftTagsFromSave();

  // Restaura simulaciones de cultivos y tipo de procesado.
  if (farm.simulations) {
    if (farm.simulations.processType) {
      state.processType = farm.simulations.processType;
      if (processSelectSummary) processSelectSummary.value = state.processType;
      if (processSelectEcon) processSelectEcon.value = state.processType;
    }
    if (farm.simulations.cropsBySeason) {
      ['spring', 'summer', 'fall', 'winter'].forEach((season) => {
        const list = farm.simulations.cropsBySeason[season];
        if (Array.isArray(list)) {
          state.activeCropsBySeason[season] = list.map((c) => ({ id: c.seedId, qty: c.qty }));
        }
      });
    }
  }

  setHudLocked(true);
}

// Al abrir la página, intenta recuperar la última granja guardada en este navegador.
async function loadSavedFarm() {
  const storage = readFarmStorage();
  if (!storage.currentToken) return;
  try {
    const response = await fetch(`/api/farms/${encodeURIComponent(storage.currentToken)}`);
    if (response.status === 404 || response.status === 400) {
      storage.currentToken = null;
      writeFarmStorage(storage);
      return;
    }
    if (!response.ok) return;
    const farm = await response.json();
    applySavedFarm(farm);
  } catch (error) {
    console.error('No se pudo recuperar la granja guardada:', error);
  }
}

// Elimina la granja actual de Atlas y limpia su token del navegador (disponible para futuro botón).
async function deleteSavedFarm() {
  if (!state.farmToken) return false;
  const token = state.farmToken;
  const response = await fetch(`/api/farms/${encodeURIComponent(token)}`, { method: 'DELETE' });
  if (!response.ok && response.status !== 404) {
    throw new Error(`La API respondió ${response.status}`);
  }
  const storage = readFarmStorage();
  if (storage.currentToken === token) storage.currentToken = null;
  Object.keys(storage.byGameId).forEach((gid) => {
    if (storage.byGameId[gid] === token) delete storage.byGameId[gid];
  });
  writeFarmStorage(storage);
  state.farmToken = null;
  setHudLocked(false);
  return true;
}

const SKILLS_TREE = [
  {
    key: 'farming',
    label: 'Agricultura',
    branches: [
      {
        lv5: { id: 'rancher', name: 'Ganadero', desc: 'Nv. 5 · +20% productos animales' },
        lv10: [
          { id: 'coopmaster', name: 'Avicultor', desc: 'Nv. 10 · Amistad rápida en corral' },
          { id: 'shepherd', name: 'Pastor', desc: 'Nv. 10 · Amistad rápida en establo' }
        ]
      },
      {
        lv5: { id: 'tiller', name: 'Labrador', desc: 'Nv. 5 · +10% valor de cultivos' },
        lv10: [
          { id: 'artisan', name: 'Artesano', desc: 'Nv. 10 · +40% productos artesanales' },
          { id: 'agriculturist', name: 'Agricultor', desc: 'Nv. 10 · +10% velocidad de cultivo' }
        ]
      }
    ]
  },
  {
    key: 'mining',
    label: 'Minería',
    branches: [
      {
        lv5: { id: 'miner', name: 'Minero', desc: 'Nv. 5 · +1 mena por veta' },
        lv10: [
          { id: 'blacksmith', name: 'Herrero', desc: 'Nv. 10 · +50% lingotes de metal' },
          { id: 'prospector', name: 'Prospector', desc: 'Nv. 10 · x2 probabilidad de carbón' }
        ]
      },
      {
        lv5: { id: 'geologist', name: 'Geólogo', desc: 'Nv. 5 · Probabilidad de gemas dobles' },
        lv10: [
          { id: 'excavator', name: 'Excavador', desc: 'Nv. 10 · x2 probabilidad de geodas' },
          { id: 'gemologist', name: 'Gemólogo', desc: 'Nv. 10 · +30% valor de gemas' }
        ]
      }
    ]
  },
  {
    key: 'foraging',
    label: 'Recolección',
    branches: [
      {
        lv5: { id: 'forester', name: 'Silvicultor', desc: 'Nv. 5 · +25% madera de árboles' },
        lv10: [
          { id: 'lumberjack', name: 'Leñador', desc: 'Nv. 10 · Árboles dan madera noble' },
          { id: 'tapper', name: 'Resinero', desc: 'Nv. 10 · +25% valor de siropes' }
        ]
      },
      {
        lv5: { id: 'gatherer', name: 'Recolector', desc: 'Nv. 5 · Probabilidad de doble botín' },
        lv10: [
          { id: 'botanist', name: 'Botánico', desc: 'Nv. 10 · Recolección calidad iridio' },
          { id: 'tracker', name: 'Rastreador', desc: 'Nv. 10 · Marca objetos recolectables' }
        ]
      }
    ]
  },
  {
    key: 'fishing',
    label: 'Pesca',
    branches: [
      {
        lv5: { id: 'fisher', name: 'Pescador', desc: 'Nv. 5 · +25% valor de peces' },
        lv10: [
          { id: 'angler', name: 'Pescador experto', desc: 'Nv. 10 · +50% valor de peces' },
          { id: 'pirate', name: 'Pirata', desc: 'Nv. 10 · x2 probabilidad de cofres' }
        ]
      },
      {
        lv5: { id: 'trapper', name: 'Trampero', desc: 'Nv. 5 · Trampas más baratas' },
        lv10: [
          { id: 'mariner', name: 'Marinero', desc: 'Nv. 10 · Trampas sin basura' },
          { id: 'luremaster', name: 'Maestro de cebos', desc: 'Nv. 10 · Trampas sin cebo' }
        ]
      }
    ]
  },
  {
    key: 'combat',
    label: 'Combate',
    branches: [
      {
        lv5: { id: 'fighter', name: 'Luchador', desc: 'Nv. 5 · +10% daño y +15 salud' },
        lv10: [
          { id: 'brute', name: 'Bruto', desc: 'Nv. 10 · +15% daño adicional' },
          { id: 'defender', name: 'Defensor', desc: 'Nv. 10 · +25 salud adicional' }
        ]
      },
      {
        lv5: { id: 'scout', name: 'Explorador', desc: 'Nv. 5 · +50% prob. de crítico' },
        lv10: [
          { id: 'acrobat', name: 'Acróbata', desc: 'Nv. 10 · -50% recarga movimiento esp.' },
          { id: 'desperado', name: 'Desperado', desc: 'Nv. 10 · Críticos letales' }
        ]
      }
    ]
  }
];
// =========================================
// ESTADO DE LA APLICACIÓN
// =========================================
const state = {
  season: 'spring',
  day: 1,
  weather: 'sunny',
  budget: 15000,
  processType: 'raw',
  skills: {
    farming: { lv5: null, lv10: null },
    mining: { lv5: null, lv10: null },
    foraging: { lv5: null, lv10: null },
    fishing: { lv5: null, lv10: null },
    combat: { lv5: null, lv10: null }
  },

  // NUEVO: niveles de habilidad (0-10) leídos de la partida (null = no hay partida cargada).
  skillLevels: null,
  // NUEVO: objetos vanilla en cofres y nevera agrupados por { itemId, quality, quantity } (null = sin partida).
  availableItems: null,

  // Los cultivos de ejemplo usan los IDs reales de semilla de la API. Invierno
  // empieza vacío porque casi no hay semillas que se compren con oro.
  activeCropsBySeason: {
    spring: [
      { id: '472', qty: 30 }, // Chirivía
      { id: '474', qty: 15 }, // Coliflor
      { id: '745', qty: 20 }  // Fresa
    ],
    summer: [
      { id: '479', qty: 20 }, // Melón
      { id: '481', qty: 25 }, // Arándano
      { id: '486', qty: 10 }  // Carambola
    ],
    fall: [
      { id: '490', qty: 25 }, // Calabaza
      { id: '493', qty: 20 }  // Grosella
    ],
    winter: []
  },
  chestItems: ['Café', 'Amatista', 'Queso de cabra'],
  // Claves de los aldeanos que la partida cargada dice que ya conoces
  // (null = no hay partida cargada, no se filtra nada).
  metVillagers: null,
  // Puntos y relación (Friendly, Dating, Married) de cada aldeano según la partida
  // cargada, ej. { Abigail: { points: 2749, status: 'Dating' } }. null = no hay partida.
  friendship: null,
  // Progreso del Centro Cívico leído de la partida cargada (null = no hay partida).
  communityCenter: null,
  // NUEVO: token y metadatos de la granja sincronizada con /api/farms.
  farmToken: null,
  saveLoaded: false,
  farmMeta: { gameId: null, farmName: '', playerName: '', gameVersion: null, year: 1 }
};

// =========================================
// ELEMENTOS DEL DOM
// =========================================
const seasonSelect = document.getElementById('season-select');
const dayInput = document.getElementById('day-input');
const weatherSelect = document.getElementById('weather-select');
const budgetInput = document.getElementById('gold-budget');
const processSelectSummary = document.getElementById('process-type');
const processSelectEcon = document.getElementById('econ-process-type');
const panelHud = document.querySelector('.panel-hud');

function setHudLocked(locked) {
  const isLocked = Boolean(locked);
  state.saveLoaded = isLocked;
  const lockHint = isLocked ? 'Bloqueado: los datos provienen de la partida cargada' : '';

  [budgetInput, dayInput, seasonSelect, weatherSelect].forEach((el) => {
    if (!el) return;
    el.disabled = isLocked;
    el.title = lockHint;
  });

  if (panelHud) {
    panelHud.classList.toggle('is-save-locked', isLocked);
  }

  if (isLocked) {
    openSkillKey = null;
  }
  renderSkillDropdowns();
}

const MAX_SEARCH_LENGTH = 50;
const CC_LIST_INITIAL_COUNT = 6;
let ccShowAll = false;

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function blockNonIntegerKeys(input) {
  if (!input) return;
  input.addEventListener('keydown', (e) => {
    if (['e', 'E', '+', '-', '.', ','].includes(e.key)) {
      e.preventDefault();
    }
  });
}

function clampIntegerInput(input, min, max, fallback, { allowEmpty = false } = {}) {
  const digitsOnly = String(input.value).replace(/\D+/g, '');
  if (digitsOnly === '') {
    if (allowEmpty) {
      input.value = '';
      return null;
    }
    input.value = String(fallback);
    return fallback;
  }
  const clamped = Math.min(max, Math.max(min, parseInt(digitsOnly, 10)));
  input.value = String(clamped);
  return clamped;
}

// =========================================
// 1. NAVEGACIÓN POR PESTAÑAS
// =========================================
function switchTab(tabId) {
  document.querySelectorAll('.stardew-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabId);
  });
  document.querySelectorAll('.tab-view').forEach((view) => {
    view.classList.toggle('active', view.id === `view-${tabId}`);
  });
  if (tabId === 'resumen') {
    drawScatterChart();
  }
}

document.querySelectorAll('.stardew-tab').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

document.getElementById('goto-cc-btn').addEventListener('click', () => switchTab('centro-civico'));
document.getElementById('goto-rel-btn').addEventListener('click', () => switchTab('relaciones'));

// =========================================
// 2. CARGA DE ARCHIVO DE PARTIDA (XML STARDEW)
// =========================================
const saveFileInput = document.getElementById('save-file-input');
const saveFileName = document.getElementById('save-file-name');
const saveFileError = document.getElementById('save-file-error');
const farmDisplayName = document.getElementById('farm-display-name');

const MAX_SAVE_SIZE_BYTES = 50 * 1024 * 1024;
const DISALLOWED_SAVE_EXTS = new Set([
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'ico',
  'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
  'zip', 'rar', '7z', 'tar', 'gz', 'exe', 'msi', 'dll', 'bat', 'cmd', 'ps1', 'sh',
  'mp3', 'wav', 'ogg', 'mp4', 'mkv', 'avi', 'mov',
  'js', 'ts', 'json', 'html', 'htm', 'css', 'md', 'csv', 'txt', 'psd', 'ai'
]);

function showSaveError(message) {
  if (!saveFileError) return;
  saveFileError.textContent = message;
  saveFileError.hidden = false;
}

function clearSaveError() {
  if (!saveFileError) return;
  saveFileError.textContent = '';
  saveFileError.hidden = true;
}

function validateStardewSaveFile(file) {
  if (!file) return 'No se seleccionó ningún archivo.';
  if (file.size === 0) return 'El archivo está vacío. Selecciona una partida válida de Stardew Valley.';
  if (file.size > MAX_SAVE_SIZE_BYTES) {
    return 'El archivo es demasiado grande para ser una partida de Stardew Valley.';
  }

  const lowerName = file.name.trim().toLowerCase();
  if (lowerName === 'savegameinfo' || lowerName === 'savegameinfo_old') {
    return 'Elegiste "SaveGameInfo". Selecciona el archivo principal de tu granja (sin extensión).';
  }

  const dotIdx = lowerName.lastIndexOf('.');
  if (dotIdx > 0 && dotIdx < lowerName.length - 1) {
    const ext = lowerName.slice(dotIdx + 1);
    if (DISALLOWED_SAVE_EXTS.has(ext)) {
      return 'Archivo no válido: solo se permiten archivos de partida de Stardew Valley.';
    }
  }

  if (file.type && /^(image|audio|video)\//i.test(file.type)) {
    return 'Archivo no válido: solo se permiten archivos de partida de Stardew Valley.';
  }

  return null;
}

function parseAndValidateStardewSaveXml(rawText) {
  if (typeof rawText !== 'string') {
    return { error: 'No se pudo leer el contenido del archivo.' };
  }
  const cleanText = rawText.replace(/^\uFEFF/, '').trim();
  if (!cleanText || cleanText.includes('\u0000') || !cleanText.startsWith('<')) {
    return { error: 'Archivo no válido: solo se permiten archivos de partida de Stardew Valley.' };
  }

  const parser = new DOMParser();
  const xml = parser.parseFromString(cleanText, 'application/xml');
  if (xml.querySelector('parsererror')) {
    return { error: 'El archivo no tiene formato XML válido de Stardew Valley.' };
  }

  const root = xml.documentElement;
  if (!root) {
    return { error: 'El archivo no contiene datos de partida válidos.' };
  }
  if (root.localName === 'Farmer') {
    return { error: 'Elegiste "SaveGameInfo". Selecciona el archivo principal de tu granja (raíz <SaveGame>).' };
  }
  if (root.localName !== 'SaveGame') {
    return { error: 'Archivo no válido: no corresponde a una partida de Stardew Valley (<SaveGame>).' };
  }

  const playerNode = getXmlDirectChild(root, 'player');
  const farmNode = playerNode ? getXmlDirectChild(playerNode, 'farmName') : null;
  const seasonNode = getXmlDirectChild(root, 'currentSeason');
  const dayNode = getXmlDirectChild(root, 'dayOfMonth');
  const locationsNode = getXmlDirectChild(root, 'locations');
  const gameIdNode = getXmlDirectChild(root, 'uniqueIDForThisGame');
  const dayNum = Number(dayNode?.textContent);

  if (
    !playerNode ||
    !farmNode?.textContent?.trim() ||
    !seasonNode || !SEASON_NAMES[seasonNode.textContent] ||
    !Number.isInteger(dayNum) || dayNum < 1 || dayNum > 28 ||
    (!locationsNode && !gameIdNode)
  ) {
    return { error: 'El archivo XML no contiene la estructura de una partida de Stardew Valley.' };
  }

  return { xml, root, playerNode, farmNode, seasonNode, dayNode };
}

// Botón "Copiar ruta" de la ayuda para encontrar la partida. Copia al portapapeles la
// ruta donde Windows guarda las partidas y avisa cuando termina; si el navegador no deja
// copiar, deja la ruta seleccionada para que se copie con Ctrl+C.
const copySavePathBtn = document.getElementById('copy-save-path-btn');
if (copySavePathBtn) {
  copySavePathBtn.addEventListener('click', async () => {
    const pathElement = document.getElementById('save-path-text');
    try {
      await navigator.clipboard.writeText(pathElement.textContent);
      copySavePathBtn.textContent = '¡Copiada!';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(pathElement);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      copySavePathBtn.textContent = 'Copia con Ctrl+C';
    }
    setTimeout(() => { copySavePathBtn.textContent = 'Copiar ruta'; }, 2000);
  });
}

saveFileInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;

  const fileError = validateStardewSaveFile(file);
  if (fileError) {
    showSaveError(fileError);
    e.target.value = '';
    return;
  }

  clearSaveError();

  const reader = new FileReader();
  reader.onerror = () => {
    showSaveError('No se pudo leer el archivo seleccionado.');
    e.target.value = '';
  };
  reader.onload = () => {
    try {
      const parsed = parseAndValidateStardewSaveXml(reader.result);
      if (parsed.error) {
        showSaveError(parsed.error);
        e.target.value = '';
        return;
      }

      const { xml, root, playerNode, farmNode, seasonNode, dayNode } = parsed;
      const moneyNode = getXmlDirectChild(playerNode, 'money');

      clearSaveError();
      saveFileName.textContent = `Archivo: ${file.name}`;
      saveFileName.title = file.name;

      if (farmNode && farmNode.textContent) {
        farmDisplayName.textContent = `Granja ${farmNode.textContent}`;
        farmDisplayName.title = farmNode.textContent;
      }
      if (moneyNode && !isNaN(Number(moneyNode.textContent))) {
        state.budget = Number(moneyNode.textContent);
        budgetInput.value = state.budget;
      }
      if (seasonNode && SEASON_NAMES[seasonNode.textContent]) {
        state.season = seasonNode.textContent;
        seasonSelect.value = state.season;
      }
      if (dayNode && !isNaN(Number(dayNode.textContent))) {
        state.day = Math.min(28, Math.max(1, Number(dayNode.textContent)));
        dayInput.value = state.day;
      }
      const isRainingNode = getXmlDirectChild(root, 'isRaining');
      const isLightningNode = getXmlDirectChild(root, 'isLightning');
      const rainyFromSave =
        isRainingNode?.textContent === 'true' || isLightningNode?.textContent === 'true';
      state.weather = rainyFromSave ? 'rainy' : 'sunny';
      if (weatherSelect) weatherSelect.value = state.weather;
      // Lee de la partida los aldeanos que ya conoces y rehace el selector de corazones.
      const friendshipNode = xml.querySelector('player > friendshipData');
      state.metVillagers = friendshipNode
        ? new Set([...xml.querySelectorAll('player > friendshipData > item > key > string')].map((n) => n.textContent))
        : null;
      // Guarda los puntos y la relación de cada aldeano, y rellena los corazones
      // actuales de la calculadora con los de la partida.
      state.friendship = friendshipNode
        ? Object.fromEntries([...xml.querySelectorAll('player > friendshipData > item')].map((item) => [
            item.querySelector('key > string').textContent,
            {
              points: Number(item.querySelector('value > Friendship > Points').textContent),
              status: item.querySelector('value > Friendship > Status')?.textContent ?? null
            }
          ]))
        : null;
      populateVillagerSelect();
      fillHeartsFromSave();
      // Lee el progreso del Centro Cívico de la partida y marca las casillas vanilla.
      state.communityCenter = parseCommunityCenterSave(xml);
      applyCommunityCenterFromSave();
      // NUEVO: importa profesiones, niveles de habilidad e ítems de cofres y nevera.
      const savedSkills = parsePlayerSkillsSave(xml);
      if (savedSkills) {
        state.skills = savedSkills.skills;
        state.skillLevels = savedSkills.skillLevels;
        renderSkillDropdowns();
      }
      state.availableItems = parseAvailableItemsSave(xml);
      syncChestGiftTagsFromSave();
      // NUEVO: guarda metadatos del XML y persiste/actualiza la granja en /api/farms.
      state.farmMeta = {
        gameId: getXmlDirectChild(root, 'uniqueIDForThisGame')?.textContent?.trim() || null,
        farmName: farmNode?.textContent?.trim() || file.name,
        playerName: getXmlDirectChild(playerNode, 'name')?.textContent?.trim() || '',
        gameVersion: getXmlDirectChild(playerNode, 'gameVersion')?.textContent?.trim() || null,
        year: Number(getXmlDirectChild(root, 'year')?.textContent) || 1
      };
      setHudLocked(true);
      syncAllViews();
      saveCurrentFarmToApi({ isImport: true });
      e.target.value = '';
    } catch {
      showSaveError('Ocurrió un error al procesar el archivo. Asegúrate de elegir una partida válida de Stardew Valley.');
      e.target.value = '';
    }
  };
  reader.readAsText(file);
});

// =========================================
// 3. CÁLCULOS DE ECONOMÍA Y CULTIVOS POR ESTACIÓN
// =========================================
function hasFarmingProf(profId) {
  return state.skills.farming.lv5 === profId || state.skills.farming.lv10 === profId;
}

// NUEVO: reglas de venta y procesado verificadas contra Stardew Valley 1.6.
// Excepciones de Barril por harvestItemId: Trigo -> Cerveza (200o), Lúpulo -> Cerveza pálida (300o),
// Grano de café -> Café (150o por cada 5 granos = 30o/grano; el Café no recibe bono de Artesano).
const KEG_EXCEPTIONS = {
  '262': { price: 200, artisanEligible: true },
  '304': { price: 300, artisanEligible: true },
  '433': { price: 30, artisanEligible: false }
};

// Multiplicadores por calidad de cosecha (mismos códigos que el XML: 0 normal, 1 plata, 2 oro, 4 iridio).
const QUALITY_MULTIPLIERS = { 0: 1, 1: 1.25, 2: 1.5, 4: 2 };

// Calcula el precio unitario usando truncamientos enteros Math.floor (evita errores de punto flotante).
function calcUnitSellPrice(crop, quality = 0) {
  const qualityMult = QUALITY_MULTIPLIERS[quality] ?? 1;
  const isArtisan = hasFarmingProf('artisan');
  const isTiller = hasFarmingProf('tiller');
  // Labrador (+10%) aplica a verduras, frutas y flores; NO a Baya de gema dulce ni Grano de café.
  const tillerEligible = crop.type === 'veg' || crop.type === 'fruit' || crop.type === 'flower';

  if (state.processType === 'keg') {
    const special = KEG_EXCEPTIONS[crop.harvestItemId];
    if (special) {
      return special.artisanEligible && isArtisan ? Math.floor((special.price * 14) / 10) : special.price;
    }
    if (crop.type === 'fruit' || crop.type === 'veg') {
      const processed = crop.type === 'fruit' ? crop.sellPrice * 3 : Math.floor((crop.sellPrice * 9) / 4);
      return isArtisan ? Math.floor((processed * 14) / 10) : processed;
    }
  } else if (state.processType === 'jar') {
    if (crop.type === 'fruit' || crop.type === 'veg') {
      const processed = crop.sellPrice * 2 + 50;
      return isArtisan ? Math.floor((processed * 14) / 10) : processed;
    }
  }

  // Venta en crudo (o cultivos que no entran en la máquina elegida): dos truncamientos Math.floor.
  const baseQuality = Math.floor(crop.sellPrice * qualityMult);
  return tillerEligible && isTiller ? Math.floor((baseQuality * 11) / 10) : baseQuality;
}

function calcCropMetrics(crop, qty) {
  const effectiveGrow = hasFarmingProf('agriculturist')
    ? Math.max(1, Math.floor(crop.growDays * 0.9))
    : crop.growDays;

  const unitSell = calcUnitSellPrice(crop, 0);
  const daysRemaining = 28 - state.day;
  const canHarvest = daysRemaining >= effectiveGrow;
  const harvests = canHarvest
    ? (crop.regrow > 0 ? 1 + Math.floor((daysRemaining - effectiveGrow) / crop.regrow) : 1)
    : 0;

  const totalCost = crop.seedCost * qty;
  const totalRevenue = unitSell * harvests * crop.yieldPerHarvest * qty;
  const totalProfit = canHarvest ? totalRevenue - totalCost : -totalCost;

  // Días reales que ocupa el cultivo: días de crecimiento en cosecha única; hasta la última cosecha en rebrote.
  const daysOccupied = canHarvest
    ? (crop.regrow > 0 ? effectiveGrow + (harvests - 1) * crop.regrow : effectiveGrow)
    : 1;
  const profitPerDay = canHarvest
    ? Number(((unitSell * harvests * crop.yieldPerHarvest - crop.seedCost) / daysOccupied).toFixed(1))
    : 0;
  const lastDayToPlant = 28 - effectiveGrow;

  return {
    effectiveGrow,
    unitSell,
    totalCost,
    totalProfit,
    profitPerDay,
    lastDayToPlant,
    canHarvest
  };
}

function populateCropSelect() {
  const select = document.getElementById('crop-select');
  const allowed = getSeasonCrops(state.season); // Cultivos de la estación, desde la API
  select.innerHTML = allowed
    .map((c) => `<option value="${c.id}">${c.name} (${c.seedCost}g · ${c.growDays}d)</option>`)
    .join('');
}

function renderEconomyTable() {
  const tbody = document.getElementById('active-crops-tbody');
  const catalog = getSeasonCrops(state.season); // Cultivos de la estación, desde la API
  const activeList = state.activeCropsBySeason[state.season] || [];
  const daysLeft = 28 - state.day;

  document.getElementById('days-left-badge').textContent = `Quedan ${daysLeft} días en ${SEASON_NAMES[state.season]}`;
  document.getElementById('econ-season-pill').textContent = `Solo cultivos de ${SEASON_NAMES[state.season]}`;

  if (activeList.length === 0) {
    // Mensaje especial en invierno, porque casi no hay semillas que comprar con oro.
    const emptyMessage = state.season === 'winter'
      ? 'En invierno casi no hay semillas que comprar con oro (solo el higo chumbo); las demás se consiguen por trueque.'
      : 'No hay cultivos agregados para esta estación.';
    tbody.innerHTML = `<tr><td colspan="9">${emptyMessage}</td></tr>`;
    return;
  }

  let bestCrop = null;
  tbody.innerHTML = activeList.map((entry, idx) => {
    const crop = catalog.find((c) => c.id === entry.id);
    if (!crop) return '';
    const m = calcCropMetrics(crop, entry.qty);

    if (!bestCrop || m.profitPerDay > bestCrop.profitPerDay) {
      bestCrop = { name: crop.name, seedCost: crop.seedCost, profitPerDay: m.profitPerDay };
    }

    return `
      <tr>
        <td><strong>${crop.name}</strong></td>
        <td>${entry.qty}</td>
        <td>${m.totalCost.toLocaleString()}g</td>
        <td>${m.effectiveGrow}d${crop.regrow ? ` (+${crop.regrow}d)` : ''}</td>
        <td>Día ${m.lastDayToPlant}</td>
        <td><strong>${m.profitPerDay}g/día</strong></td>
        <td>${m.totalProfit.toLocaleString()}g</td>
        <td class="${m.canHarvest ? 'status-ok' : 'status-late'}">
          ${m.canHarvest ? 'A tiempo' : 'Fuera de plazo'}
        </td>
        <td><button type="button" class="btn-mini" data-remove-crop="${idx}">Quitar</button></td>
      </tr>
    `;
  }).join('');

  if (bestCrop) {
    document.getElementById('kpi-best-crop').textContent = bestCrop.name;
    document.getElementById('kpi-best-crop-sub').textContent = `+${bestCrop.profitPerDay}g/día · Semilla: ${bestCrop.seedCost}g`;
  }

  tbody.querySelectorAll('[data-remove-crop]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.removeCrop);
      state.activeCropsBySeason[state.season].splice(idx, 1);
      renderEconomyTable();
      drawScatterChart();
      scheduleFarmSync();
    });
  });
}

document.getElementById('add-crop-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const cropId = document.getElementById('crop-select').value;
  const qty = Math.max(1, Number(document.getElementById('crop-qty').value) || 1);
  const list = state.activeCropsBySeason[state.season];
  const existing = list.find((c) => c.id === cropId);

  if (existing) {
    existing.qty += qty;
  } else {
    list.push({ id: cropId, qty });
  }
  renderEconomyTable();
  drawScatterChart();
  scheduleFarmSync();
});

// Gráfica de dispersión ligera en Canvas (sin dependencias externas)
function drawScatterChart() {
  const canvas = document.getElementById('crops-scatter-chart');
  if (!canvas || !canvas.parentElement) return;

  const container = canvas.parentElement;
  const styles = getComputedStyle(container);
  const cssW = Math.floor(
    container.clientWidth - parseFloat(styles.paddingLeft) - parseFloat(styles.paddingRight)
  );
  const cssH = Math.floor(
    container.clientHeight - parseFloat(styles.paddingTop) - parseFloat(styles.paddingBottom)
  );
  if (cssW <= 0 || cssH <= 0) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const targetW = Math.round(cssW * dpr);
  const targetH = Math.round(cssH * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);

  const catalog = getSeasonCrops(state.season); // Cultivos de la estación, desde la API
  const activeList = state.activeCropsBySeason[state.season] || [];
  const points = activeList
    .map((entry) => {
      const crop = catalog.find((c) => c.id === entry.id);
      if (!crop) return null;
      const m = calcCropMetrics(crop, entry.qty);
      return { name: crop.name, x: crop.seedCost, y: m.profitPerDay };
    })
    .filter(Boolean);

  const padLeft = 50;
  const padRight = 24;
  const padTop = 22;
  const padBottom = 34;
  const plotW = Math.max(40, cssW - padLeft - padRight);
  const plotH = Math.max(40, cssH - padTop - padBottom);

  // Ejes principales
  ctx.strokeStyle = '#7e4926';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padLeft, padTop);
  ctx.lineTo(padLeft, padTop + plotH);
  ctx.lineTo(padLeft + plotW, padTop + plotH);
  ctx.stroke();

  if (points.length === 0) {
    ctx.fillStyle = '#7e4926';
    ctx.font = '22px VT323, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      'Agrega cultivos en la pestaña Economía para graficar',
      padLeft + plotW / 2,
      padTop + plotH / 2,
      plotW - 24
    );
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    return;
  }

  const maxX = Math.max(100, ...points.map((p) => p.x)) * 1.15;
  const maxY = Math.max(10, ...points.map((p) => p.y)) * 1.2;
  const accentColor = getComputedStyle(document.body).getPropertyValue('--accent').trim() || '#d948a0';

  // Guías discretas y marcas en ejes
  const ticks = 4;
  ctx.font = '600 12px Rubik, sans-serif';
  ctx.fillStyle = '#7e4926';
  for (let i = 1; i <= ticks; i++) {
    const ratio = i / ticks;
    const gy = padTop + plotH - ratio * plotH;
    const gx = padLeft + ratio * plotW;

    ctx.strokeStyle = 'rgba(126, 73, 38, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padLeft + 1, gy);
    ctx.lineTo(padLeft + plotW, gy);
    ctx.moveTo(gx, padTop);
    ctx.lineTo(gx, padTop + plotH - 1);
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(maxY * ratio)}g`, padLeft - 6, gy);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`${Math.round(maxX * ratio)}g`, gx, padTop + plotH + 8);
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '19px VT323, monospace';

  points.forEach((pt) => {
    const px = padLeft + (pt.x / maxX) * plotW;
    const py = padTop + plotH - (pt.y / maxY) * plotH;

    ctx.fillStyle = accentColor;
    ctx.fillRect(px - 6, py - 6, 12, 12);
    ctx.strokeStyle = '#5b2b10';
    ctx.lineWidth = 2;
    ctx.strokeRect(px - 6, py - 6, 12, 12);

    const label = `${pt.name} (${pt.y}g/d)`;
    const labelW = ctx.measureText(label).width;
    const drawLeft = px + 10 + labelW > cssW - 8;
    const clampedY = Math.min(padTop + plotH - 10, Math.max(padTop + 10, py));

    ctx.fillStyle = '#441f0b';
    ctx.textAlign = drawLeft ? 'right' : 'left';
    ctx.fillText(label, drawLeft ? px - 10 : px + 10, clampedY);
  });

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

// Redibuja la gráfica si cambia el tamaño del contenedor (ej. al cargarse Peligro Estacional o cambiar ventana)
const chartContainerEl = document.querySelector('.chart-container');
if (chartContainerEl && typeof ResizeObserver !== 'undefined') {
  const chartResizeObserver = new ResizeObserver(() => {
    drawScatterChart();
  });
  chartResizeObserver.observe(chartContainerEl);
}
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => drawScatterChart());
}

// =========================================
// 4. RELACIONES: COFRE INVERSO, CALCULADORA Y GRAFO
// =========================================
// Dibuja la pestaña Relaciones: usa los aldeanos visibles que llegan de la API, compara los
// regalos sin importar acentos ni mayúsculas y no truena si la lista está vacía.
function renderRelations() {
  const tagsBox = document.getElementById('selected-items');
  const resultsBox = document.getElementById('villager-results');
  const summaryBox = document.getElementById('summary-villager-results');

  tagsBox.innerHTML = state.chestItems.map((item, idx) => `
    <span class="inv-tag" title="${escapeHtml(item)}"><span class="inv-tag-text">${escapeHtml(item)}</span> <button type="button" data-remove-tag="${idx}" aria-label="Quitar">x</button></span>
  `).join('');

  tagsBox.querySelectorAll('[data-remove-tag]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.chestItems.splice(Number(btn.dataset.removeTag), 1);
      renderRelations();
    });
  });

  const visible = getVisibleVillagers();
  const normalized = state.chestItems.map(normalizeText);
  const matches = visible.map((v) => {
    const loved = v.loves.filter((gift) => normalized.includes(normalizeText(gift.name)));
    return { name: v.name, loved: loved.map((gift) => gift.name) };
  }).filter((m) => m.loved.length > 0);

  const cardsHtml = matches.length
    ? matches.map((m) => `
        <div class="inv-slot villager-slot">
          <strong>${m.name}</strong>
          <span class="match-love">Ama: ${m.loved.join(', ')}</span>
        </div>
      `).join('')
    : '<p class="dep-empty">Agrega ítems como Café, Amatista, Vino o Queso de cabra para encontrar coincidencias.</p>';

  resultsBox.innerHTML = cardsHtml;
  summaryBox.innerHTML = cardsHtml;

  // Actualizar KPI de próximo cumpleaños en la estación
  const seasonBdays = visible
    .filter((v) => v.birthday.season === state.season && v.birthday.day >= state.day)
    .sort((a, b) => a.birthday.day - b.birthday.day);
  const nextBday = seasonBdays[0] || visible[0];
  if (nextBday) {
    document.getElementById('kpi-next-bday').textContent =
      `${nextBday.name} (Día ${nextBday.birthday.day})`;
    document.getElementById('kpi-next-bday-sub').textContent =
      `Ama: ${nextBday.loves.slice(0, 2).map((gift) => gift.name).join(', ')}`;
  } else {
    document.getElementById('kpi-next-bday').textContent = '—';
    document.getElementById('kpi-next-bday-sub').textContent = '';
  }

  renderSharedTastes(); // La red de gustos compartidos ahora se dibuja aparte
}

// Red de gustos compartidos del aldeano elegido en su selector. Muestra solo los
// regalos que él ama y que también aman otros aldeanos visibles, de más a menos compartido.
function renderSharedTastes() {
  const select = document.getElementById('shared-villager-select');
  const sharedGrid = document.getElementById('shared-tastes-grid');
  if (!select) return;

  const visible = getVisibleVillagers();
  const chosen = visible.find((v) => v.key === select.value);
  if (!chosen) {
    sharedGrid.innerHTML = '<p class="dep-empty">Elige un aldeano para ver con quién comparte gustos.</p>';
    return;
  }

  const shared = chosen.loves
    .filter((gift) => !UNIVERSAL_LOVE_IDS.has(gift.itemId))
    .map((gift) => ({
      name: gift.name,
      others: visible
        .filter((v) => v.key !== chosen.key && v.loves.some((g) => g.itemId === gift.itemId))
        .map((v) => v.name)
    }))
    .filter((gift) => gift.others.length > 0)
    .sort((a, b) => b.others.length - a.others.length || a.name.localeCompare(b.name, 'es'));

  sharedGrid.innerHTML = shared.length
    ? shared.map((gift) => `
        <div class="inv-slot graph-node-card">
          <span class="graph-node-title">${gift.name}</span>
          <span class="graph-links">Lo comparte con: ${gift.others.join(' · ')}</span>
        </div>
      `).join('')
    : `<p class="dep-empty">Ningún regalo de ${chosen.name} lo ama otro aldeano visible.</p>`;
}

// Al cambiar de aldeano se vuelve a dibujar la red de gustos compartidos.
const sharedVillagerSelect = document.getElementById('shared-villager-select');
if (sharedVillagerSelect) sharedVillagerSelect.addEventListener('change', renderSharedTastes);

function addChestTag() {
  const input = document.getElementById('item-tag-input');
  const val = input.value.trim().slice(0, MAX_SEARCH_LENGTH);
  if (!val) return;
  if (!state.chestItems.some((i) => i.toLowerCase() === val.toLowerCase())) {
    state.chestItems.push(val);
  }
  input.value = '';
  renderRelations();
}

const itemTagInput = document.getElementById('item-tag-input');
document.getElementById('add-tag-btn').addEventListener('click', addChestTag);
itemTagInput.addEventListener('input', () => {
  if (itemTagInput.value.length > MAX_SEARCH_LENGTH) {
    itemTagInput.value = itemTagInput.value.slice(0, MAX_SEARCH_LENGTH);
  }
});
itemTagInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    addChestTag();
  }
});

// Máximo de corazones según la relación: casados y compañeros de cuarto 14;
// en citas y comprometidos 10; con simple amistad, 8 si se puede romancear (hasta darle el
// ramo) y 10 si no. Los textos 'Roommate' y 'Engaged' son los del código del juego y aún no
// se han confirmado con una partida; si el XML usa otros, cae en la regla de amistad.
function getHeartCap(villager, status) {
  if (status === 'Married' || status === 'Roommate') return 14;
  if (status === 'Dating' || status === 'Engaged') return 10;
  return villager.canBeRomanced ? 8 : 10;
}

// Devuelve los puntos y la relación que la partida guarda de ese aldeano, o null.
function getSavedFriendship(villager) {
  return villager && state.friendship ? state.friendship[villager.key] || null : null;
}

// Si hay partida cargada, llena los corazones actuales con los puntos reales del
// aldeano elegido en la calculadora. Guarda los puntos exactos mientras no los edites.
function fillHeartsFromSave() {
  const villager = villagers.find((v) => v.key === document.getElementById('calc-villager').value);
  const saved = getSavedFriendship(villager);
  const currentInput = document.getElementById('calc-current-hearts');
  if (saved) {
    currentInput.value = Math.floor(saved.points / 250);
    currentInput.dataset.points = saved.points;
  } else {
    delete currentInput.dataset.points;
  }
}

function getHeartInputMax(villager, cap) {
  return (villager && villager.canBeRomanced) || cap === 14 ? 14 : 10;
}

// Ahora usa al aldeano elegido: respeta su máximo de corazones, usa los
// puntos exactos de la partida y sugiere regalos que ama.
function updateHeartCalculator() {
  const villager = villagers.find((v) => v.key === document.getElementById('calc-villager').value);
  const saved = getSavedFriendship(villager);
  const cap = villager ? getHeartCap(villager, saved && saved.status) : 10;
  const inputMax = getHeartInputMax(villager, cap);

  const currentInput = document.getElementById('calc-current-hearts');
  const targetInput = document.getElementById('calc-target-hearts');
  currentInput.max = inputMax;
  targetInput.max = inputMax;

  if (currentInput.value !== '') {
    clampIntegerInput(currentInput, 0, inputMax, 0, { allowEmpty: true });
  }
  if (targetInput.value !== '') {
    clampIntegerInput(targetInput, 1, inputMax, Math.min(8, inputMax), { allowEmpty: true });
  }

  const ptsPerGift = Number(document.getElementById('calc-gift-tier').value) || 80;
  const wantedTarget = Math.min(inputMax, Math.max(1, Number(targetInput.value) || Math.min(8, inputMax)));
  const target = Math.min(wantedTarget, cap);
  const currentPts = currentInput.dataset.points
    ? Number(currentInput.dataset.points)
    : Math.min(inputMax, Math.max(0, Number(currentInput.value) || 0)) * 250;
  const out = document.getElementById('heart-calc-text');
  const lines = [];

  if (saved) {
    lines.push(`Según tu partida tienes ${saved.points} puntos (${Math.floor(saved.points / 250)} corazones).`);
  }

  const neededPts = target * 250 - currentPts;
  if (neededPts <= 0) {
    lines.push('Ya alcanzaste esa meta de corazones.');
  } else {
    const totalGifts = Math.ceil(neededPts / ptsPerGift);
    const weeks = Math.ceil(totalGifts / 2);
    lines.push(`Necesitas ${neededPts} puntos: aprox. ${totalGifts} regalos (${weeks} ${weeks === 1 ? 'semana' : 'semanas'} dando 2 regalos/semana).`);
  }

  if (villager && wantedTarget > cap) {
    const hint = villager.canBeRomanced && cap === 8
      ? ' Para pasar de 8 necesitas darle el ramo (con él llegas a 10) y casarte para llegar a 14.'
      : '';
    lines.push(`Con ${villager.name} el máximo ahora es ${cap} corazones.${hint}`);
  }

  if (villager) {
    const ideas = villager.loves
      .filter((gift) => !UNIVERSAL_LOVE_IDS.has(gift.itemId))
      .slice(0, 6)
      .map((gift) => gift.name);
    if (ideas.length > 0) lines.push(`Regalos que ama: ${ideas.join(', ')}.`);
  }

  out.innerHTML = lines.join('<br>');
}

const calcCurrentHeartsInput = document.getElementById('calc-current-hearts');
const calcTargetHeartsInput = document.getElementById('calc-target-hearts');
blockNonIntegerKeys(calcCurrentHeartsInput);
blockNonIntegerKeys(calcTargetHeartsInput);

// Al cambiar de aldeano se rellenan los corazones con los de la partida; si escribes
// los corazones a mano, se dejan de usar los puntos exactos de la partida.
document.getElementById('calc-villager').addEventListener('change', () => {
  fillHeartsFromSave();
  updateHeartCalculator();
});
calcCurrentHeartsInput.addEventListener('input', () => {
  delete calcCurrentHeartsInput.dataset.points;
  updateHeartCalculator();
});
calcCurrentHeartsInput.addEventListener('blur', () => {
  const maxVal = Number(calcCurrentHeartsInput.max) || 14;
  clampIntegerInput(calcCurrentHeartsInput, 0, maxVal, 0);
  updateHeartCalculator();
});
calcTargetHeartsInput.addEventListener('input', updateHeartCalculator);
calcTargetHeartsInput.addEventListener('blur', () => {
  const maxVal = Number(calcTargetHeartsInput.max) || 14;
  clampIntegerInput(calcTargetHeartsInput, 1, maxVal, Math.min(8, maxVal));
  updateHeartCalculator();
});
document.getElementById('calc-gift-tier').addEventListener('change', updateHeartCalculator);

// =========================================
// 5. CENTRO COMUNITARIO
// =========================================
let seasonalFeedbackTimer = null;
let seasonalRerenderTimer = null;

function showSeasonalFeedback(message, { undoItem = null, isUndo = false } = {}) {
  const box = document.getElementById('seasonal-cc-feedback');
  if (!box) return;

  clearTimeout(seasonalFeedbackTimer);
  box.classList.toggle('is-undo', isUndo);
  box.hidden = false;
  box.innerHTML = `
    <span>${escapeHtml(message)}</span>
    ${undoItem ? '<button type="button" class="seasonal-undo-btn" id="seasonal-undo-btn">Deshacer</button>' : ''}
  `;

  if (undoItem) {
    const undoBtn = document.getElementById('seasonal-undo-btn');
    if (undoBtn) {
      undoBtn.addEventListener('click', () => {
        clearTimeout(seasonalRerenderTimer);
        seasonalRerenderTimer = null;
        undoItem.done = false;
        renderCommunityCenter();
        scheduleFarmSync();
        showSeasonalFeedback(`Se desmarcó "${undoItem.name}".`, { isUndo: true });
      });
    }
  }

  seasonalFeedbackTimer = setTimeout(() => {
    box.hidden = true;
    box.innerHTML = '';
  }, isUndo ? 2500 : 4500);
}

function renderCommunityCenter() {
  const kpiProgress = document.getElementById('kpi-cc-progress');
  const kpiSub = document.getElementById('kpi-cc-sub');
  const globalBadge = document.getElementById('cc-global-badge');
  const summaryList = document.getElementById('seasonal-cc-list');
  const rewardsGrid = document.getElementById('cc-rewards-grid');
  const fullList = document.getElementById('full-cc-list');
  const fullListActions = document.getElementById('cc-list-actions');
  const filterSelect = document.getElementById('cc-filter-select');

  // Sin lotes (API caída o aún cargando): avisos en vez de mostrar números inventados.
  if (ccItems.length === 0) {
    const message = bundlesLoadFailed
      ? 'No se pudieron cargar los lotes del Centro Cívico. Revisa que el servidor esté funcionando.'
      : 'Cargando lotes del Centro Cívico...';
    if (kpiProgress) kpiProgress.textContent = '—';
    if (kpiSub) kpiSub.textContent = bundlesLoadFailed ? 'Sin datos del Centro Cívico' : 'Cargando...';
    if (globalBadge) globalBadge.textContent = '—';
    if (summaryList) summaryList.innerHTML = `<li><small>${message}</small></li>`;
    if (rewardsGrid) rewardsGrid.innerHTML = `<p class="dep-empty">${message}</p>`;
    if (fullList) fullList.innerHTML = `<li><small>${message}</small></li>`;
    if (fullListActions) {
      fullListActions.hidden = true;
      fullListActions.innerHTML = '';
    }
    return;
  }

  // Progreso global: lotes completos (respetando minRequired) sobre el total de lotes.
  const bundleStats = getBundleStats();
  const totalBundles = bundleStats.size;
  const completeBundles = [...bundleStats.values()].filter((s) => s.complete).length;
  const pct = Math.round((completeBundles / totalBundles) * 100);

  if (kpiProgress) kpiProgress.textContent = `${pct}%`;
  if (kpiSub) kpiSub.textContent = `${completeBundles} de ${totalBundles} lotes completos`;
  if (globalBadge) globalBadge.textContent = `${pct}% Completado`;

  // Lista rápida estacional en Resumen: ítems pendientes que solo se consiguen en esta
  // estación (los de "cualquier estación" no corren peligro) y cuyo lote sigue incompleto.
  if (summaryList) {
    const seasonalItems = ccItems.filter((i) =>
      !i.done &&
      !bundleStats.get(i.bundleId).complete &&
      i.seasons.length > 0 && i.seasons.length < 4 &&
      i.seasons.includes(state.season)
    );
    summaryList.innerHTML = seasonalItems.length === 0
      ? '<li><small>Nada urgente en esta estación.</small></li>'
      : seasonalItems.slice(0, 5).map((item) => `
    <li class="${item.done ? 'completed' : ''}">
      <label>
        <input type="checkbox" data-cc-toggle="${item.id}" ${item.done ? 'checked' : ''}>
        <span class="item-info">
          <strong>${item.name}</strong>
          <small>${item.bundle} · ${item.note}</small>
        </span>
      </label>
    </li>
  `).join('');
  }

  // Barras por recompensa desbloqueable de cada sala (en el orden oficial de areasComplete).
  if (rewardsGrid) {
    // Aviso discreto si el <bundleData> de la partida difiere del vanilla.
    if (rewardsGrid.parentElement) {
      let notice = document.getElementById('cc-mods-notice');
      if (state.communityCenter?.modsDetected) {
        if (!notice) {
          notice = document.createElement('p');
          notice.id = 'cc-mods-notice';
          notice.className = 'save-help-warning';
          notice.style.marginBottom = '0.75rem';
          rewardsGrid.parentElement.insertBefore(notice, rewardsGrid);
        }
        notice.textContent = 'Esta partida usa lotes distintos a los estándar (por mods o lotes remezclados). Solo se muestran los ítems estándar, así que el progreso puede no ser exacto.';
      } else if (notice) {
        notice.remove();
      }
    }

    const rooms = {};
    CC_AREA_ROOMS.forEach((room) => {
      rooms[room] = { roomName: room, roomReward: room, total: 0, done: 0 };
    });
    bundleStats.forEach((s) => {
      if (!rooms[s.room]) rooms[s.room] = { roomName: s.roomName, roomReward: s.roomReward, total: 0, done: 0 };
      rooms[s.room].roomName = s.roomName;
      rooms[s.room].roomReward = s.roomReward;
      rooms[s.room].total += 1;
      if (s.complete) rooms[s.room].done += 1;
    });

    // Cada tarjeta muestra la recompensa desbloqueable y el nombre de la sala desde la API.
    rewardsGrid.innerHTML = Object.entries(rooms)
      .filter(([, stats]) => stats.total > 0)
      .map(([, stats]) => {
      const rPct = Math.round((stats.done / stats.total) * 100);
      return `
      <div class="inv-slot reward-card">
        <div class="reward-head">
          <span>${stats.roomReward}</span>
          <span>${rPct}% (${stats.done}/${stats.total})</span>
        </div>
        <small>${stats.roomName}</small>
        <div class="progress-track">
          <div class="progress-fill" style="width: ${rPct}%"></div>
        </div>
      </div>
    `;
    }).join('');
  }

  // Lista completa filtrable (acortada con botón "Ver más" / "Ver menos")
  if (fullList) {
    const filter = filterSelect ? filterSelect.value : 'all';
    const filtered = ccItems.filter((item) => {
      if (filter === 'current') return ccMatchesSeason(item);
      if (filter === 'pending') return !item.done && !bundleStats.get(item.bundleId).complete;
      return true;
    });

    if (filtered.length === 0) {
      fullList.innerHTML = '<li><small>No hay ítems para este filtro.</small></li>';
      if (fullListActions) {
        fullListActions.hidden = true;
        fullListActions.innerHTML = '';
      }
    } else {
      const visibleItems = ccShowAll ? filtered : filtered.slice(0, CC_LIST_INITIAL_COUNT);
      fullList.innerHTML = visibleItems.map((item) => `
    <li class="${item.done ? 'completed' : ''}">
      <label>
        <input type="checkbox" data-cc-toggle="${item.id}" ${item.done ? 'checked' : ''}>
        <span class="item-info">
          <strong>${item.name} (${ccSeasonLabel(item)})</strong>
          <small>${item.bundle} · ${item.note}</small>
        </span>
      </label>
      <button type="button" class="btn-mini" data-cc-dep="${item.id}">Ver ruta</button>
    </li>
  `).join('');

      if (fullListActions) {
        if (filtered.length > CC_LIST_INITIAL_COUNT) {
          const remaining = filtered.length - CC_LIST_INITIAL_COUNT;
          fullListActions.hidden = false;
          fullListActions.innerHTML = `<button type="button" class="wood-btn" id="cc-toggle-more-btn">${ccShowAll ? 'Ver menos' : `Ver más (${remaining} restantes)`}</button>`;
          document.getElementById('cc-toggle-more-btn').addEventListener('click', () => {
            ccShowAll = !ccShowAll;
            renderCommunityCenter();
          });
        } else {
          fullListActions.hidden = true;
          fullListActions.innerHTML = '';
        }
      }
    }
  }

  document.querySelectorAll('[data-cc-toggle]').forEach((cb) => {
    cb.addEventListener('change', () => {
      const target = ccItems.find((i) => i.id === cb.dataset.ccToggle);
      if (!target) return;

      const isFromSeasonal = Boolean(cb.closest('#seasonal-cc-list'));
      const wasBundleComplete = getBundleStats().get(target.bundleId)?.complete;
      target.done = cb.checked;
      scheduleFarmSync();

      if (isFromSeasonal && target.done) {
        const isBundleNowComplete = !wasBundleComplete && getBundleStats().get(target.bundleId)?.complete;
        const msg = isBundleNowComplete
          ? `✓ ${target.name} obtenido · ¡Lote "${target.bundle}" completado!`
          : `✓ ${target.name} marcado como obtenido`;

        showSeasonalFeedback(msg, { undoItem: target });

        const li = cb.closest('li');
        if (li) {
          cb.disabled = true;
          li.classList.add('is-obtained');
          if (!li.querySelector('.obtained-badge')) {
            const badge = document.createElement('span');
            badge.className = 'obtained-badge';
            badge.textContent = '¡Obtenido!';
            li.appendChild(badge);
          }
        }

        clearTimeout(seasonalRerenderTimer);
        seasonalRerenderTimer = setTimeout(() => {
          seasonalRerenderTimer = null;
          renderCommunityCenter();
        }, 380);
        return;
      }

      renderCommunityCenter();
    });
  });

  document.querySelectorAll('[data-cc-dep]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = ccItems.find((i) => i.id === btn.dataset.ccDep);
      const viewer = document.getElementById('dependency-viewer');
      if (!target || !viewer) return;
      viewer.innerHTML = `
        <h3 class="dep-title">${target.name} (${target.reward})</h3>
        ${target.deps.length === 0
          ? '<p class="dep-empty">Todavía no hay una ruta escrita para este ítem.</p>'
          : `<ol class="dep-steps">${target.deps.map((step) => `<li>${step}</li>`).join('')}</ol>`}
      `;
    });
  });
}

document.getElementById('cc-filter-select').addEventListener('change', () => {
  ccShowAll = false;
  renderCommunityCenter();
});

// =========================================
// 6. SINCRONIZACIÓN GLOBAL DEL HUD
// =========================================
function syncAllViews() {
  document.body.setAttribute('data-season', state.season);
  const label = SEASON_NAMES[state.season];
  document.getElementById('season-badge').textContent = label;
  document.querySelectorAll('.current-season-label').forEach((el) => {
    el.textContent = label;
  });

  populateCropSelect();
  renderEconomyTable();
  drawScatterChart();
  renderRelations();
  updateHeartCalculator();
  renderCommunityCenter();
}

seasonSelect.addEventListener('change', (e) => {
  if (state.saveLoaded) return;
  state.season = e.target.value;
  syncAllViews();
  scheduleFarmSync();
});

blockNonIntegerKeys(dayInput);

dayInput.addEventListener('input', () => {
  if (state.saveLoaded) return;
  const val = clampIntegerInput(dayInput, 1, 28, state.day, { allowEmpty: true });
  if (val === null) return;
  state.day = val;
  renderEconomyTable();
  drawScatterChart();
  renderRelations();
  scheduleFarmSync();
});

dayInput.addEventListener('blur', () => {
  if (state.saveLoaded) return;
  state.day = clampIntegerInput(dayInput, 1, 28, state.day, { allowEmpty: false });
  renderEconomyTable();
  drawScatterChart();
  renderRelations();
});

weatherSelect.addEventListener('change', (e) => {
  if (state.saveLoaded) return;
  state.weather = e.target.value;
});

budgetInput.addEventListener('input', (e) => {
  if (state.saveLoaded) return;
  state.budget = Math.max(0, Number(e.target.value) || 0);
  scheduleFarmSync();
});

function syncProcessSelect(val) {
  state.processType = val;
  processSelectSummary.value = val;
  processSelectEcon.value = val;
  renderEconomyTable();
  drawScatterChart();
  scheduleFarmSync();
}

let openSkillKey = null;

function getSkillSummaryText(skill) {
  const selected = state.skills[skill.key];
  const names = [];
  skill.branches.forEach((branch) => {
    if (selected.lv5 === branch.lv5.id) names.push(branch.lv5.name);
    branch.lv10.forEach((p10) => {
      if (selected.lv10 === p10.id) names.push(p10.name);
    });
  });
  return names.length ? names.join(' + ') : 'Sin profesión';
}

function renderSkillDropdowns() {
  const container = document.getElementById('skills-grid');
  if (!container) return;

  container.innerHTML = SKILLS_TREE.map((skill) => {
    const selected = state.skills[skill.key];
    const isOpen = openSkillKey === skill.key;

    const branchesHtml = skill.branches.map((branch) => {
      const lv5Checked = selected.lv5 === branch.lv5.id;
      const lv10Html = branch.lv10.map((p10) => {
        const lv10Checked = lv5Checked && selected.lv10 === p10.id;
        return `
          <label class="prof-option ${!lv5Checked ? 'is-disabled' : ''}">
            <input
              type="checkbox"
              data-skill="${skill.key}"
              data-tier="lv10"
              data-prof="${p10.id}"
              ${lv10Checked ? 'checked' : ''}
              ${!lv5Checked ? 'disabled' : ''}
            >
            <span class="prof-text">
              <strong>${p10.name}</strong>
              <small>${p10.desc}</small>
            </span>
          </label>
        `;
      }).join('');

      return `
        <div class="skill-branch">
          <label class="prof-option">
            <input
              type="checkbox"
              data-skill="${skill.key}"
              data-tier="lv5"
              data-prof="${branch.lv5.id}"
              ${lv5Checked ? 'checked' : ''}
            >
            <span class="prof-text">
              <strong>${branch.lv5.name}</strong>
              <small>${branch.lv5.desc}</small>
            </span>
          </label>
          <div class="prof-lv10-group">
            ${lv10Html}
          </div>
        </div>
      `;
    }).join('');

    
    const levelTag = state.skillLevels ? ` (Nv. ${state.skillLevels[skill.key]})` : '';
    const isLocked = state.saveLoaded;
    return `
      <div class="skill-dropdown ${!isLocked && isOpen ? 'open' : ''} ${isLocked ? 'is-locked' : ''}" data-dropdown="${skill.key}">
        <button
          type="button"
          class="skill-trigger"
          data-toggle-skill="${skill.key}"
          aria-expanded="${!isLocked && isOpen}"
          ${isLocked ? 'disabled title="Bloqueado: profesiones cargadas desde tu partida"' : ''}
        >
          <span class="skill-trigger-head">
            <span>${skill.label}${levelTag}</span>
            ${isLocked ? '' : '<span class="skill-caret">v</span>'}
          </span>
          <span class="skill-summary">${getSkillSummaryText(skill)}</span>
        </button>
        ${isLocked ? '' : `<div class="skill-menu">${branchesHtml}</div>`}
      </div>
    `;
  }).join('');

  // Abrir / cerrar combo
  container.querySelectorAll('[data-toggle-skill]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (state.saveLoaded) return;
      const key = btn.dataset.toggleSkill;
      openSkillKey = openSkillKey === key ? null : key;
      renderSkillDropdowns();
    });
  });

  // Evitar que clics internos cierren el menú
  container.querySelectorAll('.skill-menu').forEach((menu) => {
    menu.addEventListener('click', (e) => e.stopPropagation());
  });

  // Aplicar restricciones de Nivel 5 -> Nivel 10
  container.querySelectorAll('input[type="checkbox"][data-skill]').forEach((cb) => {
    cb.addEventListener('change', () => {
      const { skill, tier, prof } = cb.dataset;
      const current = state.skills[skill];

      if (tier === 'lv5') {
        if (cb.checked) {
          current.lv5 = prof;
          current.lv10 = null; // Cambió de rama: se reinicia Nivel 10
        } else {
          current.lv5 = null;
          current.lv10 = null; // Sin Nivel 5 no puede quedar Nivel 10
        }
      } else if (tier === 'lv10') {
        current.lv10 = cb.checked ? prof : null;
      }


      renderSkillDropdowns();
      if (skill === 'farming') {
        renderEconomyTable();
        drawScatterChart();
      }
      scheduleFarmSync();
    });
  });
}

// Cerrar menú desplegable al hacer clic fuera o presionar Escape
document.addEventListener('click', () => {
  if (openSkillKey !== null) {
    openSkillKey = null;
    renderSkillDropdowns();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && openSkillKey !== null) {
    openSkillKey = null;
    renderSkillDropdowns();
  }
});

processSelectSummary.addEventListener('change', (e) => syncProcessSelect(e.target.value));
processSelectEcon.addEventListener('change', (e) => syncProcessSelect(e.target.value));

// =========================================
// Diseño de buscador de regalos (haro no la borres again)
// =========================================
(function setupGiftDropdown() {
  const input = document.getElementById('item-tag-input');
  const addBtn = document.getElementById('add-tag-btn');
  if (!input) return;

  const datalist = document.getElementById(input.getAttribute('list'));
  if (!datalist) return;

  input.removeAttribute('list');
  input.setAttribute('autocomplete', 'off');

  const wrap = document.createElement('div');
  wrap.className = 'gift-autocomplete';

  const menu = document.createElement('ul');
  menu.className = 'gift-autocomplete-menu';

  input.parentNode.insertBefore(wrap, input);
  wrap.appendChild(input);
  wrap.appendChild(menu);

  let activeIndex = -1;

  function closeMenu() {
    wrap.classList.remove('open');
    activeIndex = -1;
  }

  function updateActiveItem() {
    const items = menu.querySelectorAll('li');
    for (let i = 0; i < items.length; i++) {
      items[i].classList.toggle('is-active', i === activeIndex);
    }
    if (activeIndex >= 0 && items[activeIndex]) {
      items[activeIndex].scrollIntoView({ block: 'nearest' });
    }
  }

  function selectValue(val) {
    input.value = val;
    closeMenu();
    if (addBtn) addBtn.click();
  }

  function showMenu() {
    const query = normalizeText(input.value.trim());
    let html = '';

    for (let i = 0; i < datalist.options.length; i++) {
      const val = datalist.options[i].value;
      if (!query || normalizeText(val).indexOf(query) !== -1) {
        html += '<li>' + val + '</li>';
      }
    }

    menu.innerHTML = html;
    activeIndex = -1;
    wrap.classList.toggle('open', html !== '');
  }

  menu.addEventListener('click', (e) => {
    if (e.target.tagName !== 'LI') return;
    e.stopPropagation();
    selectValue(e.target.textContent);
  });

  input.addEventListener('focus', showMenu);
  input.addEventListener('input', showMenu);
  input.addEventListener('click', (e) => {
    e.stopPropagation();
    showMenu();
  });

  // Fase de captura (true) para interceptar Enter antes del listener original de app.js
  input.addEventListener('keydown', (e) => {
    const isOpen = wrap.classList.contains('open');
    const items = menu.querySelectorAll('li');

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) showMenu();
      const currentItems = menu.querySelectorAll('li');
      if (currentItems.length === 0) return;
      activeIndex = (activeIndex + 1) % currentItems.length;
      updateActiveItem();
    } else if (e.key === 'ArrowUp') {
      if (!isOpen || items.length === 0) return;
      e.preventDefault();
      activeIndex = activeIndex <= 0 ? items.length - 1 : activeIndex - 1;
      updateActiveItem();
    } else if (e.key === 'Enter') {
      if (isOpen && activeIndex >= 0 && items[activeIndex]) {
        e.preventDefault();
        e.stopPropagation();
        selectValue(items[activeIndex].textContent);
      } else {
        closeMenu();
      }
    } else if (e.key === 'Escape') {
      closeMenu();
    }
  }, true);

  document.addEventListener('click', closeMenu);
})();

// =====================================
// Ventana "Donde está mi partida?"
// =====================================
const openSaveHelpBtn = document.getElementById('open-save-help-btn');
const closeSaveHelpBtn = document.getElementById('close-save-help-btn');
const saveHelpModal = document.getElementById('save-help-modal');

if (openSaveHelpBtn && closeSaveHelpBtn && saveHelpModal) {
  openSaveHelpBtn.addEventListener('click', function () {
    saveHelpModal.showModal();
  });

  closeSaveHelpBtn.addEventListener('click', function () {
    saveHelpModal.close();
  });

  saveHelpModal.addEventListener('click', function (event) {
    if (event.target === saveHelpModal) {
      saveHelpModal.close();
    }
  });
}

// Inicializar
renderSkillDropdowns();
// NUEVO: espera las tres peticiones por separado (allSettled) para que un fallo en un catálogo
// muestre su aviso solo en su pestaña sin romper las demás.
Promise.allSettled([loadCrops(), loadVillagers(), loadBundles()]).then(
  async ([cropsRes, villagersRes]) => {
    if (cropsRes.status === 'rejected') {
      console.error('No se pudieron cargar los cultivos:', cropsRes.reason);
    }
    if (villagersRes.status === 'rejected') {
      console.error('No se pudieron cargar los aldeanos:', villagersRes.reason);
    } else {
      populateVillagerSelect();
      populateGiftOptions();
    }

    await loadSavedFarm();
    syncAllViews();

    if (cropsRes.status === 'rejected') {
      const tbody = document.getElementById('active-crops-tbody');
      if (tbody) {
        tbody.innerHTML =
          '<tr><td colspan="9">No se pudo cargar el catálogo de cultivos. Revisa que el servidor esté funcionando.</td></tr>';
      }
    }
    if (villagersRes.status === 'rejected') {
      const results = document.getElementById('villager-results');
      if (results) {
        results.innerHTML =
          '<p class="dep-empty">No se pudieron cargar los aldeanos. Revisa que el servidor esté funcionando.</p>';
      }
    }
  }
);