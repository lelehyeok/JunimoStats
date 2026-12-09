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
let cropsLoadFailed = false;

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
  cropsLoadFailed = false;
}

// Devuelve los cultivos de una estación.
function getSeasonCrops(season) {
  return cropsCatalog.filter((c) => c.seasons.includes(season));
}

// Lista de aldeanos que llega de la API (/api/villagers). Cada regalo trae su ID
// y su nombre en español.
let villagers = [];
let villagersLoadFailed = false;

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
  villagersLoadFailed = false;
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

let validGiftNameByNorm = new Map();

// Llena la lista de sugerencias del buscador de regalos con los nombres oficiales.
function populateGiftOptions() {
  const names = [...new Set(villagers.flatMap((v) => v.loves.map((gift) => gift.name)))]
    .sort((a, b) => a.localeCompare(b, 'es'));
  validGiftNameByNorm = new Map(names.map((name) => [normalizeText(name), name]));
  document.getElementById('gift-options').innerHTML =
    names.map((name) => `<option value="${name}"></option>`).join('');
}

// El Centro Cívico se llena con los lotes de la API (/api/bundles) en vez de la lista escrita a mano.
// Lista de lotes tal como llegan de la API, y su versión aplanada (una fila por ítem) para los renders.
let bundlesCatalog = [];
let ccItems = [];
let missingBundleItems = [];
let bundlesLoadFailed = false;

// El lote secreto del MercaJoja abandonado ("El extraviado") se desbloquea después de
// completar el Centro Cívico: se deja fuera para que el 100% corresponda a las 6 salas principales.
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
function adaptBundleList(bundlesList) {
  const rows = [];
  bundlesList.forEach((bundle) => {
    const rewardName = bundle.reward
      ? (bundle.reward.quantity > 1 ? `${bundle.reward.name.es} (x${bundle.reward.quantity})` : bundle.reward.name.es)
      : (bundle.roomReward?.es || 'Sin recompensa');
    const common = {
      bundleId: bundle.bundleId,
      bundle: bundle.name.es,
      room: bundle.room,
      roomName: bundle.roomName?.es || bundle.room,
      roomReward: bundle.roomReward?.es || bundle.room,
      reward: rewardName,
      minRequired: bundle.minRequired, // null = hay que entregar todos
      done: false, // empieza sin marcar; al cargar una partida se rellena con su progreso
      lockedFromSave: false // true cuando ya venía entregado en el XML de la partida
    };

    if (bundle.goldCost !== null) {
      rows.push({
        ...common,
        id: `${bundle.bundleId}:oro`,
        itemId: '-1',
        name: bundle.name.es,
        isGold: true,
        goldCost: bundle.goldCost,
        quantity: 1,
        minQuality: 0,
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
        goldCost: null,
        quantity: item.quantity || 1,
        minQuality: item.minQuality || 0,
        seasons: item.seasons, // [] = cualquier estación
        note: item.note || defaultNote,
        deps: Array.isArray(item.deps) ? item.deps : []
      });
    });
  });
  return rows;
}

function adaptBundles(apiBundles) {
  return adaptBundleList(apiBundles.filter((bundle) => !CC_EXCLUDED_ROOMS.includes(bundle.room)));
}

function getAllCcRows() {
  return [...ccItems, ...missingBundleItems];
}

// Revisa si el jugador ya tiene el ítem (con la calidad mínima) en sus cofres/nevera,
// o suficiente oro en Fondos para los lotes de la Bóveda.
function getChestStockForCcItem(item) {
  if (!item || item.done) return null;
  if (item.isGold && item.goldCost !== null) {
    return state.budget >= item.goldCost
      ? { status: 'ready', label: 'Te alcanza' }
      : null;
  }
  if (!Array.isArray(state.availableItems) || state.availableItems.length === 0) return null;
  const minQ = item.minQuality || 0;
  const requiredQty = item.quantity || 1;
  let have = 0;
  state.availableItems.forEach((entry) => {
    if (entry.itemId === item.itemId && (entry.quality || 0) >= minQ) {
      have += entry.quantity || 0;
    }
  });
  if (have <= 0) return null;
  if (have >= requiredQty) {
    return { status: 'ready', label: `En cofres (x${have})` };
  }
  return { status: 'partial', label: `En cofres (${have}/${requiredQty})` };
}

function renderCcStockBadge(item, isBundleComplete = false) {
  if (isBundleComplete) return '';
  const stock = getChestStockForCcItem(item);
  if (!stock) return '';
  const cls = stock.status === 'ready' ? 'is-ready' : 'is-partial';
  return `<span class="cc-stock-badge ${cls}">${stock.label}</span>`;
}

// Pide los lotes a la API. Si falla, no tumba el resto del arranque: marca el error
// y la pestaña Centro Cívico muestra su propio aviso.
async function loadBundles() {
  try {
    const response = await fetch('/api/bundles');
    if (!response.ok) throw new Error(`La API respondió ${response.status}`);
    bundlesCatalog = await response.json();
    ccItems = adaptBundles(bundlesCatalog);
    missingBundleItems = adaptBundleList(
      bundlesCatalog.filter((bundle) => CC_EXCLUDED_ROOMS.includes(bundle.room))
    );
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
  const allRows = getAllCcRows();
  if (allRows.length === 0) return;
  allRows.forEach((item) => {
    item.done = false;
    item.lockedFromSave = false;
  });
  if (!state.communityCenter) return;

  state.communityCenter.modsDetected = detectModdedBundles(state.communityCenter);

  const rowsByBundleId = new Map();
  allRows.forEach((row) => {
    if (!rowsByBundleId.has(row.bundleId)) rowsByBundleId.set(row.bundleId, []);
    rowsByBundleId.get(row.bundleId).push(row);
  });

  rowsByBundleId.forEach((rows, bundleId) => {
    const flags = state.communityCenter.flagsByBundleId[bundleId];
    if (!Array.isArray(flags)) return;

    // Lotes de la Bóveda: solo la primera casilla indica si ya se pagó.
    if (rows.length === 1 && rows[0].isGold) {
      rows[0].done = Boolean(flags[0]);
      rows[0].lockedFromSave = rows[0].done;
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
        row.lockedFromSave = row.done;
      });
    } else {
      rows.forEach((row, idx) => {
        row.done = Boolean(flags[idx]);
        row.lockedFromSave = row.done;
      });
    }
  });
}

// Importa profesiones, niveles de habilidad e ítems de cofres y nevera desde el XML.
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
    return Number.isFinite(val) ? Math.min(10, Math.max(0, Math.floor(val))) : 0;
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

// Detecta si el jugador ya leyó el libro "Amistad 101" (Book_Friendship en player > stats > Values).
function parseFriendshipBookSave(xml) {
  const playerNode = getXmlDirectChild(xml && xml.documentElement, 'player');
  const statsNode = getXmlDirectChild(playerNode, 'stats');
  const valuesNode = getXmlDirectChild(statsNode, 'Values');
  if (!valuesNode) return false;
  return [...valuesNode.children].some((item) => {
    if (item.tagName !== 'item') return false;
    const key = getXmlDirectChild(getXmlDirectChild(item, 'key'), 'string')?.textContent?.trim();
    if (key !== 'Book_Friendship') return false;
    const val = Number(getXmlDirectChild(getXmlDirectChild(item, 'value'), 'unsignedInt')?.textContent);
    return Number.isFinite(val) && val > 0;
  });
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
      const rawStack = Number(getXmlDirectChild(item, 'stack')?.textContent);
      const stack = Number.isFinite(rawStack) && rawStack >= 1 ? Math.floor(rawStack) : 1;
      const rawQuality = Number(getXmlDirectChild(item, 'quality')?.textContent);
      const quality = [0, 1, 2, 4].includes(rawQuality) ? rawQuality : 0;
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

// Persistencia de granjas en MongoDB Atlas (/api/farms) con accessToken en localStorage.
const FARM_STORAGE_KEY = 'junimostats_farms';
let farmSyncTimer = null;
// Versión de sesión para ignorar respuestas tardías al cambiar o quitar de partida.
let farmSessionVersion = 0;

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

  // Agrupa ccItems + lote secreto por bundleId en su orden vanilla para guardar estado y bloqueo desde el XML.
  const bundlesMap = new Map();
  getAllCcRows().forEach((row) => {
    if (!bundlesMap.has(row.bundleId)) {
      bundlesMap.set(row.bundleId, { itemsDone: [], itemsLocked: [] });
    }
    const entry = bundlesMap.get(row.bundleId);
    entry.itemsDone.push(Boolean(row.done));
    entry.itemsLocked.push(Boolean(row.lockedFromSave));
  });
  const bundles = [...bundlesMap.entries()].map(([bundleId, entry]) => ({
    bundleId,
    itemsDone: entry.itemsDone,
    itemsLocked: entry.itemsLocked
  }));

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
    weather: state.weather === 'rainy' ? 'rainy' : 'sunny',
    money: Math.max(0, Number(state.budget) || 0),
    professions,
    skillLevels: state.skillLevels || { farming: 0, mining: 0, foraging: 0, fishing: 0, combat: 0 },
    friendship,
    communityCenter: { areasComplete, bundles },
    availableItems: Array.isArray(state.availableItems) ? state.availableItems : [],
    chestItems: [...state.chestItems],
    modsDetected: Boolean(state.communityCenter?.modsDetected),
    hasFriendshipBook: Boolean(state.hasFriendshipBook),
    simulations: {
      processType: state.processType,
      fertilizer: state.fertilizer,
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
  const sessionAtStart = farmSessionVersion;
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
    if (sessionAtStart !== farmSessionVersion) return;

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
    if (sessionAtStart === farmSessionVersion && isImport && saveFileName) {
      const label = `Granja ${payload.farmName} · Solo local (sin nube)`;
      saveFileName.textContent = label;
      saveFileName.title = label;
    }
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
  clearSeasonalFeedback();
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
  state.weather = farm.weather === 'rainy' ? 'rainy' : 'sunny';
  if (weatherSelect) weatherSelect.value = state.weather;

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

  // Reconstruye amistad y aldeanos conocidos (limpia si la partida aún no tiene amistades).
  if (Array.isArray(farm.friendship) && farm.friendship.length > 0) {
    state.metVillagers = new Set(farm.friendship.map((f) => f.villagerKey));
    state.friendship = Object.fromEntries(
      farm.friendship.map((f) => [f.villagerKey, { points: f.points, status: f.status ?? null }])
    );
  } else {
    state.metVillagers = new Set();
    state.friendship = {};
  }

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
  const allRows = getAllCcRows();
  if (Array.isArray(farm.communityCenter?.bundles) && allRows.length > 0) {
    const bundleById = new Map(farm.communityCenter.bundles.map((b) => [b.bundleId, b]));
    const indexByBundle = new Map();
    allRows.forEach((row) => {
      const idx = indexByBundle.get(row.bundleId) || 0;
      indexByBundle.set(row.bundleId, idx + 1);
      const savedBundle = bundleById.get(row.bundleId);
      const doneFlags = savedBundle?.itemsDone;
      const lockedFlags = savedBundle?.itemsLocked;
      row.done = Array.isArray(doneFlags) ? Boolean(doneFlags[idx]) : false;
      // Si la granja se guardó antes de existir itemsLocked, bloquea lo que ya venía marcado.
      row.lockedFromSave = Array.isArray(lockedFlags) && lockedFlags.length > 0
        ? Boolean(lockedFlags[idx])
        : row.done;
    });
  }

  // Restaura estado del libro "Amistad 101" leído en la partida.
  state.hasFriendshipBook = Boolean(farm.hasFriendshipBook);
  const bookCheckbox = document.getElementById('calc-friendship-book');
  if (bookCheckbox) bookCheckbox.checked = state.hasFriendshipBook;

  // Restaura ítems de cofres/nevera y las etiquetas del buscador inverso (respetando ediciones manuales).
  state.availableItems = Array.isArray(farm.availableItems) ? farm.availableItems : [];
  if (Array.isArray(farm.chestItems)) {
    state.chestItems = farm.chestItems.filter((item) => typeof item === 'string' && item.trim() !== '');
  } else {
    syncChestGiftTagsFromSave();
  }

  // Restaura simulaciones de cultivos, tipo de procesado y fertilizante.
  if (farm.simulations) {
    if (farm.simulations.processType) {
      state.processType = farm.simulations.processType;
      if (processSelectSummary) processSelectSummary.value = state.processType;
      if (processSelectEcon) processSelectEcon.value = state.processType;
    }
    state.fertilizer = FERTILIZER_SPEED_PCT[farm.simulations.fertilizer] !== undefined
      ? farm.simulations.fertilizer
      : 'none';
    if (fertilizerSelect) fertilizerSelect.value = state.fertilizer;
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
  populateVillagerSelect();
  fillHeartsFromSave();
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

// Elimina la granja actual de Atlas y limpia su token del navegador.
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
  return true;
}

// Desvincula/elimina la partida guardada y devuelve toda la app al modo libre editable.
async function resetToFreeMode() {
  clearTimeout(farmSyncTimer);
  farmSessionVersion += 1;
  clearSeasonalFeedback();
  try {
    await deleteSavedFarm();
  } catch (error) {
    console.error('No se pudo eliminar la granja en Atlas:', error);
    // Aun si falla la red, limpia el estado local para no dejar bloqueado al usuario.
    const storage = readFarmStorage();
    storage.currentToken = null;
    writeFarmStorage(storage);
    state.farmToken = null;
  }

  state.season = 'spring';
  state.day = 1;
  state.weather = 'sunny';
  state.budget = 15000;
  state.processType = 'raw';
  state.fertilizer = 'none';
  state.skills = {
    farming: { lv5: null, lv10: null },
    mining: { lv5: null, lv10: null },
    foraging: { lv5: null, lv10: null },
    fishing: { lv5: null, lv10: null },
    combat: { lv5: null, lv10: null }
  };
  state.skillLevels = null;
  state.availableItems = null;
  state.chestItems = ['Café', 'Amatista', 'Queso de cabra'];
  state.metVillagers = null;
  state.friendship = null;
  state.hasFriendshipBook = false;
  state.communityCenter = null;
  state.farmMeta = { gameId: null, farmName: '', playerName: '', gameVersion: null, year: 1 };
  getAllCcRows().forEach((row) => {
    row.done = false;
    row.lockedFromSave = false;
  });

  if (farmDisplayName) {
    farmDisplayName.textContent = 'JunimoStats';
    farmDisplayName.title = '';
  }
  if (saveFileName) {
    saveFileName.textContent = 'Sin partida cargada';
    saveFileName.title = '';
  }
  clearSaveError();
  if (budgetInput) budgetInput.value = state.budget;
  if (dayInput) dayInput.value = state.day;
  if (seasonSelect) seasonSelect.value = state.season;
  if (weatherSelect) weatherSelect.value = state.weather;
  if (processSelectSummary) processSelectSummary.value = state.processType;
  if (processSelectEcon) processSelectEcon.value = state.processType;
  if (fertilizerSelect) fertilizerSelect.value = state.fertilizer;
  const bookCheckbox = document.getElementById('calc-friendship-book');
  if (bookCheckbox) bookCheckbox.checked = false;
  const ccBundleSelectEl = document.getElementById('cc-bundle-select');
  if (ccBundleSelectEl) ccBundleSelectEl.value = 'all';

  setHudLocked(false);
  if (calcCurrentHeartsInput) calcCurrentHeartsInput.value = '3';
  if (calcTargetHeartsInput) calcTargetHeartsInput.value = '8';
  populateVillagerSelect();
  fillHeartsFromSave();
  syncAllViews();
}

const SKILLS_TREE = [
  {
    key: 'farming',
    label: 'Agricultura',
    icon: 'assets/img/Farming_Skill_Icon.png',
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
    icon: 'assets/img/Mining_Skill_Icon.png',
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
    icon: 'assets/img/Foraging_Skill_Icon.png',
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
    icon: 'assets/img/Fishing_Skill_Icon.png',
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
    icon: 'assets/img/Combat_Skill_Icon.png',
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
  fertilizer: 'none',
  skills: {
    farming: { lv5: null, lv10: null },
    mining: { lv5: null, lv10: null },
    foraging: { lv5: null, lv10: null },
    fishing: { lv5: null, lv10: null },
    combat: { lv5: null, lv10: null }
  },

  // Niveles de habilidad (0-10) leídos de la partida (null = no hay partida cargada).
  skillLevels: null,
  // Objetos vanilla en cofres y nevera agrupados por { itemId, quality, quantity } (null = sin partida).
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
  // true si el jugador ya leyó el libro "Amistad 101" (+10% puntos de amistad).
  hasFriendshipBook: false,
  // Progreso del Centro Cívico leído de la partida cargada (null = no hay partida).
  communityCenter: null,
  // Token y metadatos de la granja sincronizada con /api/farms.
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
const fertilizerSelect = document.getElementById('econ-fertilizer');
const panelHud = document.querySelector('.panel-hud');
const clearSaveBtn = document.getElementById('clear-save-btn');

function setHudLocked(locked) {
  const isLocked = Boolean(locked);
  state.saveLoaded = isLocked;
  const lockHint = isLocked ? 'Bloqueado: los datos provienen de la partida cargada' : '';

  [budgetInput, dayInput, seasonSelect, weatherSelect].forEach((el) => {
    if (!el) return;
    el.disabled = isLocked;
    el.title = lockHint;
  });

  // Bloquea los corazones actuales y el libro "Amistad 101" cuando provienen de una partida cargada.
  const calcCurrentHeartsEl = document.getElementById('calc-current-hearts');
  if (calcCurrentHeartsEl) {
    calcCurrentHeartsEl.disabled = isLocked;
    calcCurrentHeartsEl.title = isLocked
      ? 'Bloqueado: corazones actuales cargados desde tu partida'
      : '';
  }
  const calcFriendshipBookEl = document.getElementById('calc-friendship-book');
  if (calcFriendshipBookEl) {
    calcFriendshipBookEl.disabled = isLocked;
    calcFriendshipBookEl.title = isLocked
      ? 'Bloqueado: detectado automáticamente desde tu partida'
      : '';
  }

  if (panelHud) {
    panelHud.classList.toggle('is-save-locked', isLocked);
  }
  if (clearSaveBtn) {
    clearSaveBtn.hidden = !isLocked;
  }

  if (isLocked) {
    openSkillKey = null;
  }
  renderSkillDropdowns();
}

if (clearSaveBtn) {
  clearSaveBtn.addEventListener('click', async () => {
    if (!window.confirm('¿Quitar esta partida guardada y volver al modo libre?')) return;
    await resetToFreeMode();
  });
}

const MAX_SEARCH_LENGTH = 50;
const CC_LIST_INITIAL_COUNT = 6;
let ccShowAll = false;
let selectedCcDepId = null;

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

      clearTimeout(farmSyncTimer);
      farmSessionVersion += 1;
      state.farmToken = null;
      clearSeasonalFeedback();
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
      // Lee de la partida los aldeanos conocidos, puntos y relación (tolerando entradas incompletas de mods).
      const friendshipNode = xml.querySelector('player > friendshipData');
      const friendshipEntries = [];
      if (friendshipNode) {
        xml.querySelectorAll('player > friendshipData > item').forEach((item) => {
          const key = item.querySelector('key > string')?.textContent?.trim();
          if (!key) return;
          const rawPoints = Number(item.querySelector('value > Friendship > Points')?.textContent);
          friendshipEntries.push([
            key,
            {
              points: Number.isFinite(rawPoints) ? Math.max(0, rawPoints) : 0,
              status: item.querySelector('value > Friendship > Status')?.textContent?.trim() || null
            }
          ]);
        });
      }
      state.metVillagers = friendshipNode ? new Set(friendshipEntries.map(([key]) => key)) : null;
      state.friendship = friendshipNode ? Object.fromEntries(friendshipEntries) : null;
      // Lee el progreso del Centro Cívico de la partida y marca las casillas vanilla.
      state.communityCenter = parseCommunityCenterSave(xml);
      applyCommunityCenterFromSave();
      // Importa profesiones, niveles de habilidad e ítems de cofres y nevera.
      const savedSkills = parsePlayerSkillsSave(xml);
      if (savedSkills) {
        state.skills = savedSkills.skills;
        state.skillLevels = savedSkills.skillLevels;
      }
      state.availableItems = parseAvailableItemsSave(xml);
      syncChestGiftTagsFromSave();
      state.hasFriendshipBook = parseFriendshipBookSave(xml);
      const bookCheckbox = document.getElementById('calc-friendship-book');
      if (bookCheckbox) bookCheckbox.checked = state.hasFriendshipBook;
      // Guarda metadatos del XML y persiste/actualiza la granja en /api/farms.
      state.farmMeta = {
        gameId: getXmlDirectChild(root, 'uniqueIDForThisGame')?.textContent?.trim() || null,
        farmName: farmNode?.textContent?.trim() || file.name,
        playerName: getXmlDirectChild(playerNode, 'name')?.textContent?.trim() || '',
        gameVersion: getXmlDirectChild(playerNode, 'gameVersion')?.textContent?.trim() || null,
        year: Number(getXmlDirectChild(root, 'year')?.textContent) || 1
      };
      setHudLocked(true);
      populateVillagerSelect();
      fillHeartsFromSave();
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

// Reglas de venta y procesado verificadas contra Stardew Valley 1.6.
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

// Bonos de velocidad de crecimiento en Stardew 1.6 (se suman con +10% de Agricultor).
const FERTILIZER_SPEED_PCT = {
  none: 0,
  speed_gro: 10,
  deluxe_speed_gro: 25,
  hyper_speed_gro: 33
};

const OUTDOOR_SEASONS = ['spring', 'summer', 'fall'];

// Calcula los días disponibles para un cultivo incluyendo estaciones exteriores consecutivas
// (ej. Maíz/Trigo/Girasol en Verano+Otoño o Grano de café en Primavera+Verano).
function getCropDaysWindow(crop) {
  let daysRemaining = 28 - state.day;
  let extraSeasons = 0;
  let lastSeason = state.season;

  if (Array.isArray(crop.seasons) && crop.seasons.length > 1 && crop.seasons.length < 4) {
    const startIdx = OUTDOOR_SEASONS.indexOf(state.season);
    if (startIdx >= 0) {
      for (let i = startIdx + 1; i < OUTDOOR_SEASONS.length; i += 1) {
        const nextSeason = OUTDOOR_SEASONS[i];
        if (!crop.seasons.includes(nextSeason)) break;
        daysRemaining += 28;
        extraSeasons += 1;
        lastSeason = nextSeason;
      }
    }
  }

  return { daysRemaining, extraSeasons, lastSeason };
}

function calcCropMetrics(crop, qty) {
  // Aceleradores + Agricultor (+10%) suman porcentajes y redondean hacia arriba los días ahorrados.
  const fertPct = FERTILIZER_SPEED_PCT[state.fertilizer] || 0;
  const totalSpeedPct = fertPct + (hasFarmingProf('agriculturist') ? 10 : 0);
  const daysSaved = totalSpeedPct > 0 ? Math.ceil((crop.growDays * totalSpeedPct) / 100) : 0;
  const effectiveGrow = Math.max(1, crop.growDays - daysSaved);

  const unitSell = calcUnitSellPrice(crop, 0);
  const { daysRemaining, extraSeasons, lastSeason } = getCropDaysWindow(crop);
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
  const lastDayLabel = extraSeasons > 0
    ? `${SEASON_NAMES[lastSeason]} ${lastDayToPlant}`
    : `Día ${lastDayToPlant}`;

  return {
    effectiveGrow,
    unitSell,
    totalCost,
    totalProfit,
    profitPerDay,
    lastDayToPlant,
    lastDayLabel,
    extraSeasons,
    lastSeason,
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

  const daysLabel = daysLeft === 1 ? 'Queda 1 día' : `Quedan ${daysLeft} días`;
  document.getElementById('days-left-badge').textContent = `${daysLabel} en ${SEASON_NAMES[state.season]}`;
  document.getElementById('econ-season-pill').textContent = `Solo cultivos de ${SEASON_NAMES[state.season]}`;
  const budgetBar = document.getElementById('econ-budget-summary');

  if (cropsLoadFailed && cropsCatalog.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="9">No se pudo cargar el catálogo de cultivos. Revisa que el servidor esté funcionando.</td></tr>';
    if (budgetBar) budgetBar.hidden = true;
    const kpiCrop = document.getElementById('kpi-best-crop');
    const kpiCropSub = document.getElementById('kpi-best-crop-sub');
    if (kpiCrop) kpiCrop.textContent = '—';
    if (kpiCropSub) kpiCropSub.textContent = 'Sin datos de cultivos';
    return;
  }

  if (activeList.length === 0) {
    // Mensaje especial en invierno, porque casi no hay semillas que comprar con oro.
    const emptyMessage = state.season === 'winter'
      ? 'En invierno casi no hay semillas que comprar con oro (solo el higo chumbo); las demás se consiguen por trueque.'
      : 'No hay cultivos agregados para esta estación.';
    tbody.innerHTML = `<tr><td colspan="9">${emptyMessage}</td></tr>`;
    if (budgetBar) budgetBar.hidden = true;
    const kpiCrop = document.getElementById('kpi-best-crop');
    const kpiCropSub = document.getElementById('kpi-best-crop-sub');
    if (kpiCrop) kpiCrop.textContent = '—';
    if (kpiCropSub) {
      kpiCropSub.textContent = state.season === 'winter'
        ? 'Sin cultivos de invierno en simulación'
        : 'Sin cultivos en simulación';
    }
    return;
  }

  let bestCrop = null;
  let totalInvestment = 0;
  tbody.innerHTML = activeList.map((entry, idx) => {
    const crop = catalog.find((c) => c.id === entry.id);
    if (!crop) return '';
    const m = calcCropMetrics(crop, entry.qty);
    totalInvestment += m.totalCost;

    // Solo recomienda cultivos que sí alcancen a cosecharse en lo que resta de estación.
    if (m.canHarvest && (!bestCrop || m.profitPerDay > bestCrop.profitPerDay)) {
      bestCrop = { name: crop.name, seedCost: crop.seedCost, profitPerDay: m.profitPerDay };
    }

    const multiTag = m.extraSeasons > 0
      ? `<span class="multi-season-tag" title="Sobrevive hasta ${SEASON_NAMES[m.lastSeason]}">+${SEASON_NAMES[m.lastSeason]}</span>`
      : '';

    return `
      <tr>
        <td><strong>${crop.name}</strong>${multiTag}</td>
        <td>${entry.qty}</td>
        <td>${m.totalCost.toLocaleString()}g</td>
        <td>${m.effectiveGrow}d${crop.regrow ? ` (+${crop.regrow}d)` : ''}</td>
        <td>${m.lastDayLabel}</td>
        <td><strong>${m.profitPerDay}g/día</strong></td>
        <td>${m.totalProfit.toLocaleString()}g</td>
        <td class="${m.canHarvest ? 'status-ok' : 'status-late'}">
          ${m.canHarvest ? 'A tiempo' : 'Fuera de plazo'}
        </td>
        <td><button type="button" class="btn-mini" data-remove-crop="${idx}">Quitar</button></td>
      </tr>
    `;
  }).join('');

  if (budgetBar) {
    const remaining = state.budget - totalInvestment;
    const isOver = remaining < 0;
    budgetBar.hidden = false;
    budgetBar.classList.toggle('is-over-budget', isOver);
    budgetBar.innerHTML = `
      <span>Inversión total: <strong>${totalInvestment.toLocaleString()}g</strong> · Fondos: <strong>${state.budget.toLocaleString()}g</strong></span>
      <span class="${isOver ? 'budget-status-over' : 'budget-status-ok'}">
        ${isOver
          ? `Te faltan ${Math.abs(remaining).toLocaleString()}g para cubrir estas semillas`
          : `Te sobran ${remaining.toLocaleString()}g tras sembrar`}
      </span>
    `;
  }

  const kpiCrop = document.getElementById('kpi-best-crop');
  const kpiCropSub = document.getElementById('kpi-best-crop-sub');
  if (bestCrop) {
    const sign = bestCrop.profitPerDay >= 0 ? '+' : '';
    if (kpiCrop) kpiCrop.textContent = bestCrop.name;
    if (kpiCropSub) kpiCropSub.textContent = `${sign}${bestCrop.profitPerDay}g/día · Semilla: ${bestCrop.seedCost}g`;
  } else {
    if (kpiCrop) kpiCrop.textContent = '—';
    if (kpiCropSub) kpiCropSub.textContent = 'Ningún cultivo alcanza a cosecharse';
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

const cropQtyInput = document.getElementById('crop-qty');
blockNonIntegerKeys(cropQtyInput);
if (cropQtyInput) {
  cropQtyInput.addEventListener('blur', () => {
    clampIntegerInput(cropQtyInput, 1, 999, 1);
  });
}

document.getElementById('add-crop-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const cropId = document.getElementById('crop-select').value;
  if (!cropId) return;
  const qty = cropQtyInput ? clampIntegerInput(cropQtyInput, 1, 999, 1) : 1;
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

let chartHitTargets = [];
let hoveredChartCropId = null;

// NUEVO: gráfica de dispersión en Canvas con títulos en ejes, colores por estado,
// separación de etiquetas y tooltip interactivo al pasar el cursor.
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
      return {
        id: crop.id,
        name: crop.name,
        qty: entry.qty,
        x: crop.seedCost,
        y: m.profitPerDay,
        totalCost: m.totalCost,
        totalProfit: m.totalProfit,
        effectiveGrow: m.effectiveGrow,
        regrow: crop.regrow,
        lastDayLabel: m.lastDayLabel,
        canHarvest: m.canHarvest,
        isBest: false
      };
    })
    .filter(Boolean);

  // Marca el mejor cultivo a tiempo para resaltarlo igual que en el KPI 1.
  let bestPoint = null;
  points.forEach((pt) => {
    if (pt.canHarvest && (!bestPoint || pt.y > bestPoint.y)) bestPoint = pt;
  });
  if (bestPoint) bestPoint.isBest = true;

  const padLeft = 64;
  const padRight = 22;
  const padTop = 30;
  const padBottom = 46;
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

  // Títulos explícitos en ambos ejes
  ctx.fillStyle = '#7e4926';
  ctx.font = '700 11px Rubik, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText('Ganancia/día (g/d)', 4, padTop - 8);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText('Costo por semilla (g)', padLeft + plotW / 2, cssH - 2);

  if (points.length === 0) {
    chartHitTargets = [];
    const tooltip = document.getElementById('chart-tooltip');
    if (tooltip) tooltip.hidden = true;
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

  // Guía de lectura en la esquina superior derecha
  if (cssW >= 360) {
    ctx.fillStyle = 'rgba(126, 73, 38, 0.78)';
    ctx.font = '600 10.5px Rubik, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText('↑ Más rentable · ← Más barato', padLeft + plotW, padTop - 8);
  }

  // Escala el eje Y con soporte para ganancias negativas (ej. Café) sin salirse del gráfico.
  const maxX = Math.max(100, ...points.map((p) => p.x)) * 1.15;
  const rawMinY = Math.min(0, ...points.map((p) => p.y));
  const minY = rawMinY < 0 ? rawMinY * 1.15 : 0;
  const maxY = Math.max(10, ...points.map((p) => p.y)) * 1.2;
  const rangeY = Math.max(1, maxY - minY);
  const yToCanvas = (val) => padTop + plotH - ((val - minY) / rangeY) * plotH;
  const accentColor = getComputedStyle(document.body).getPropertyValue('--accent').trim() || '#d948a0';

  // Si hay cultivos con pérdida, sombreado rojo muy suave y línea guía en 0g/d.
  if (minY < 0) {
    const zeroY = yToCanvas(0);
    ctx.fillStyle = 'rgba(184, 41, 47, 0.08)';
    ctx.fillRect(padLeft + 1, zeroY, plotW - 1, padTop + plotH - zeroY - 1);
  }

  // Guías discretas y marcas en ejes
  const ticks = 4;
  ctx.font = '600 11px Rubik, sans-serif';
  ctx.fillStyle = '#7e4926';
  for (let i = 1; i <= ticks; i++) {
    const ratio = i / ticks;
    const valY = minY + rangeY * ratio;
    const gy = yToCanvas(valY);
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
    ctx.fillText(`${Math.round(valY)}g/d`, padLeft - 6, gy);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`${Math.round(maxX * ratio)}g`, gx, padTop + plotH + 6);
  }

  if (minY < 0) {
    const zeroY = yToCanvas(0);
    ctx.save();
    ctx.strokeStyle = 'rgba(184, 41, 47, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(padLeft + 1, zeroY);
    ctx.lineTo(padLeft + plotW, zeroY);
    ctx.stroke();
    ctx.restore();
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#b8292f';
    ctx.fillText('0g/d', padLeft - 6, zeroY);
  }

  // Calcula posiciones de puntos y evita que sus etiquetas se encimen.
  ctx.font = '18px VT323, monospace';
  const plotted = points.map((pt) => {
    const px = padLeft + (pt.x / maxX) * plotW;
    const py = Math.min(padTop + plotH - 7, Math.max(padTop + 7, yToCanvas(pt.y)));
    const sign = pt.y > 0 ? '+' : '';
    const prefix = pt.isBest ? '★ ' : '';
    const label = `${prefix}${pt.name} (${sign}${pt.y}g/d)`;
    const labelW = ctx.measureText(label).width;
    const drawLeft = px + 11 + labelW > cssW - 6;
    const lx1 = drawLeft ? px - 11 - labelW : px + 11;
    const lx2 = drawLeft ? px - 11 : px + 11 + labelW;
    return {
      pt,
      px,
      py,
      label,
      drawLeft,
      lx1,
      lx2,
      labelY: Math.min(padTop + plotH - 10, Math.max(padTop + 10, py))
    };
  });

  // Ordena de arriba a abajo y desplaza ligeramente etiquetas que choquen entre sí.
  const sortedForLabels = [...plotted].sort((a, b) => a.labelY - b.labelY);
  for (let i = 1; i < sortedForLabels.length; i += 1) {
    const cur = sortedForLabels[i];
    for (let j = 0; j < i; j += 1) {
      const prev = sortedForLabels[j];
      const xOverlap = cur.lx1 < prev.lx2 + 6 && cur.lx2 + 6 > prev.lx1;
      if (xOverlap && Math.abs(cur.labelY - prev.labelY) < 16) {
        cur.labelY = Math.min(padTop + plotH - 10, prev.labelY + 16);
      }
    }
  }

  chartHitTargets = [];
  plotted.forEach((item) => {
    const { pt, px, py, label, drawLeft, labelY } = item;
    const isBad = !pt.canHarvest || pt.y < 0;
    const size = pt.isBest ? 14 : 12;
    const half = size / 2;
    const fillColor = pt.isBest ? '#f4b41a' : (isBad ? '#b8292f' : accentColor);

    if (hoveredChartCropId === pt.id) {
      ctx.strokeStyle = '#441f0b';
      ctx.lineWidth = 2;
      ctx.strokeRect(px - half - 3, py - half - 3, size + 6, size + 6);
    }

    ctx.fillStyle = fillColor;
    ctx.fillRect(px - half, py - half, size, size);
    ctx.strokeStyle = '#5b2b10';
    ctx.lineWidth = 2;
    ctx.strokeRect(px - half, py - half, size, size);

    ctx.textBaseline = 'middle';
    ctx.fillStyle = isBad ? '#8f1f24' : '#441f0b';
    ctx.textAlign = drawLeft ? 'right' : 'left';
    ctx.fillText(label, drawLeft ? px - 10 : px + 10, labelY);

    chartHitTargets.push({ px, py, radius: 16, pt });
  });

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function showChartTooltip(hit, container) {
  const tooltip = document.getElementById('chart-tooltip');
  if (!tooltip || !container) return;
  const { pt, px, py } = hit;
  const signDay = pt.y > 0 ? '+' : '';
  const signTot = pt.totalProfit > 0 ? '+' : '';
  const statusHtml = pt.canHarvest
    ? `<span class="status-ok">A tiempo · Último día: ${pt.lastDayLabel}</span>`
    : '<span class="status-late">Fuera de plazo (no alcanza a cosecharse)</span>';

  tooltip.innerHTML = `
    <strong class="chart-tooltip-title">${pt.isBest ? '★ ' : ''}${escapeHtml(pt.name)}</strong>
    <div>Semilla: <strong>${pt.x.toLocaleString()}g</strong> · Crecimiento: ${pt.effectiveGrow}d${pt.regrow ? ` (+${pt.regrow}d)` : ''}</div>
    <div>Ganancia diaria: <strong>${signDay}${pt.y}g/día</strong></div>
    <div>Total (${pt.qty} sem.): <strong>${signTot}${pt.totalProfit.toLocaleString()}g</strong></div>
    <div>${statusHtml}</div>
  `;
  tooltip.hidden = false;

  const pad = 8;
  const tipW = tooltip.offsetWidth || 210;
  const tipH = tooltip.offsetHeight || 90;
  const maxLeft = Math.max(pad, container.clientWidth - tipW - pad);
  const maxTop = Math.max(pad, container.clientHeight - tipH - pad);
  let left = px + 18;
  if (left > maxLeft) left = Math.max(pad, px - tipW - 10);
  let top = py - tipH / 2;
  top = Math.min(maxTop, Math.max(pad, top));
  tooltip.style.left = `${Math.round(left)}px`;
  tooltip.style.top = `${Math.round(top)}px`;
}

function hideChartTooltip() {
  const tooltip = document.getElementById('chart-tooltip');
  if (tooltip) tooltip.hidden = true;
  if (hoveredChartCropId !== null) {
    hoveredChartCropId = null;
    drawScatterChart();
  }
}

const scatterCanvasEl = document.getElementById('crops-scatter-chart');
if (scatterCanvasEl) {
  const findHit = (e) => {
    const rect = scatterCanvasEl.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    let closest = null;
    let minDist = Infinity;
    chartHitTargets.forEach((t) => {
      const dist = Math.hypot(mx - t.px, my - t.py);
      if (dist <= t.radius && dist < minDist) {
        minDist = dist;
        closest = t;
      }
    });
    return closest;
  };

  scatterCanvasEl.addEventListener('mousemove', (e) => {
    const hit = findHit(e);
    if (hit) {
      scatterCanvasEl.style.cursor = 'pointer';
      if (hoveredChartCropId !== hit.pt.id) {
        hoveredChartCropId = hit.pt.id;
        drawScatterChart();
      }
      showChartTooltip(hit, scatterCanvasEl.parentElement);
    } else {
      scatterCanvasEl.style.cursor = 'default';
      hideChartTooltip();
    }
  });

  scatterCanvasEl.addEventListener('mouseleave', () => {
    scatterCanvasEl.style.cursor = 'default';
    hideChartTooltip();
  });

  scatterCanvasEl.addEventListener('click', (e) => {
    const hit = findHit(e);
    if (hit) {
      hoveredChartCropId = hit.pt.id;
      drawScatterChart();
      showChartTooltip(hit, scatterCanvasEl.parentElement);
    } else {
      hideChartTooltip();
    }
  });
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
      scheduleFarmSync();
    });
  });

  if (villagersLoadFailed && villagers.length === 0) {
    const errHtml = '<p class="dep-empty">No se pudieron cargar los aldeanos. Revisa que el servidor esté funcionando.</p>';
    resultsBox.innerHTML = errHtml;
    summaryBox.innerHTML = errHtml;
    const calcSelect = document.getElementById('calc-villager');
    if (calcSelect) calcSelect.innerHTML = '<option value="">Sin datos de aldeanos</option>';
    const bdayBanner = document.getElementById('birthday-banner');
    if (bdayBanner) {
      bdayBanner.hidden = true;
      bdayBanner.innerHTML = '';
    }
    document.getElementById('kpi-next-bday').textContent = '—';
    document.getElementById('kpi-next-bday-sub').textContent = 'Sin datos de aldeanos';
    renderSharedTastes();
    return;
  }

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

  // Busca el próximo cumpleaños en todo el ciclo anual (si ya no quedan en esta estación, pasa a la siguiente).
  const seasonOrder = ['spring', 'summer', 'fall', 'winter'];
  const todayOfYear = seasonOrder.indexOf(state.season) * 28 + (state.day - 1);
  const daysUntilBirthday = (v) => {
    const bdayOfYear = seasonOrder.indexOf(v.birthday.season) * 28 + (v.birthday.day - 1);
    return (bdayOfYear - todayOfYear + 112) % 112;
  };
  // Muestra un aviso discreto en el HUD cuando hoy es el cumpleaños de un aldeano visible.
  const todayBdays = visible.filter((v) => v.birthday.season === state.season && v.birthday.day === state.day);
  const bdayBanner = document.getElementById('birthday-banner');
  if (bdayBanner) {
    if (todayBdays.length > 0) {
      const names = todayBdays.map((v) => v.name).join(' y ');
      bdayBanner.innerHTML = `<img class="pixel-icon-sm" src="assets/img/HeartIconLarge.png" alt=""><span>¡Hoy es cumpleaños de ${names}!</span>`;
      bdayBanner.hidden = false;
    } else {
      bdayBanner.hidden = true;
      bdayBanner.innerHTML = '';
    }
  }

  const nextBday = [...visible].sort((a, b) => daysUntilBirthday(a) - daysUntilBirthday(b))[0];
  const kpiNextBdayEl = document.getElementById('kpi-next-bday');
  const kpiBdayCard = kpiNextBdayEl?.closest?.('.kpi-slot');
  if (nextBday) {
    const isToday = daysUntilBirthday(nextBday) === 0;
    const when = isToday
      ? '¡Hoy!'
      : (nextBday.birthday.season === state.season
          ? `Día ${nextBday.birthday.day}`
          : `${SEASON_NAMES[nextBday.birthday.season]} ${nextBday.birthday.day}`);
    kpiNextBdayEl.textContent = `${nextBday.name} (${when})`;
    document.getElementById('kpi-next-bday-sub').textContent =
      `Ama: ${nextBday.loves.slice(0, 2).map((gift) => gift.name).join(', ')}`;
    if (kpiBdayCard) kpiBdayCard.classList.toggle('is-birthday-today', isToday);
  } else {
    kpiNextBdayEl.textContent = '—';
    document.getElementById('kpi-next-bday-sub').textContent = '';
    if (kpiBdayCard) kpiBdayCard.classList.remove('is-birthday-today');
  }

  renderSharedTastes(); // La red de gustos compartidos ahora se dibuja aparte
}

// Red de gustos compartidos del aldeano elegido en su selector. Muestra solo los
// regalos que él ama y que también aman otros aldeanos visibles, de más a menos compartido.
function renderSharedTastes() {
  const select = document.getElementById('shared-villager-select');
  const sharedGrid = document.getElementById('shared-tastes-grid');
  if (!select) return;

  if (villagersLoadFailed && villagers.length === 0) {
    if (sharedGrid) {
      sharedGrid.innerHTML = '<p class="dep-empty">No se pudieron cargar los aldeanos. Revisa que el servidor esté funcionando.</p>';
    }
    select.innerHTML = '<option value="">Sin datos de aldeanos</option>';
    return;
  }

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

function showGiftInputError(message) {
  const errEl = document.getElementById('gift-input-error');
  if (!errEl) return;
  errEl.textContent = message;
  errEl.hidden = false;
}

function clearGiftInputError() {
  const errEl = document.getElementById('gift-input-error');
  if (!errEl) return;
  errEl.textContent = '';
  errEl.hidden = true;
}

// Solo permite añadir regalos que existen en el catálogo oficial de regalos amados.
function addChestTag() {
  const input = document.getElementById('item-tag-input');
  const val = input.value.trim().slice(0, MAX_SEARCH_LENGTH);
  if (!val) return;

  const norm = normalizeText(val);
  const officialName = validGiftNameByNorm.get(norm);
  if (!officialName) {
    showGiftInputError('Ese objeto no existe en el catálogo de regalos amados. Elige uno de la lista.');
    return;
  }

  clearGiftInputError();
  if (!state.chestItems.some((i) => normalizeText(i) === norm)) {
    state.chestItems.push(officialName);
    scheduleFarmSync();
  }
  input.value = '';
  renderRelations();
}

const itemTagInput = document.getElementById('item-tag-input');
document.getElementById('add-tag-btn').addEventListener('click', addChestTag);
itemTagInput.addEventListener('input', () => {
  clearGiftInputError();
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

// Rellena los corazones actuales desde la partida (0 si aún no conoces al aldeano)
// y ajusta la meta mínima para que nunca quede por debajo de los corazones actuales en una partida cargada.
function fillHeartsFromSave() {
  const villagerSelect = document.getElementById('calc-villager');
  const currentInput = document.getElementById('calc-current-hearts');
  const targetInput = document.getElementById('calc-target-hearts');
  if (!villagerSelect || !currentInput) return;

  const villager = villagers.find((v) => v.key === villagerSelect.value);
  const saved = getSavedFriendship(villager);
  if (saved) {
    currentInput.value = Math.floor(saved.points / 250);
    currentInput.dataset.points = saved.points;
  } else {
    delete currentInput.dataset.points;
    if (state.saveLoaded) {
      currentInput.value = 0;
    }
  }

  if (targetInput) {
    const cap = villager ? getHeartCap(villager, saved && saved.status) : 10;
    const inputMax = getHeartInputMax(villager, cap);
    const currentHearts = Math.min(inputMax, Math.max(0, Number(currentInput.value) || 0));
    const targetMin = state.saveLoaded ? Math.min(inputMax, Math.max(1, currentHearts)) : 1;
    targetInput.min = targetMin;
    targetInput.max = inputMax;

    const currentTarget = Number(targetInput.value);
    if (!Number.isFinite(currentTarget) || currentTarget < targetMin) {
      targetInput.value = Math.min(inputMax, Math.max(targetMin, cap));
    } else if (currentTarget > inputMax) {
      targetInput.value = inputMax;
    }
  }
}

function getHeartInputMax(villager, cap) {
  return (villager && villager.canBeRomanced) || cap === 14 ? 14 : 10;
}

// Puntos exactos de regalo de cumpleaños (×8) en Stardew Valley 1.6 por cada nivel de regalo.
const BIRTHDAY_PTS_BY_GIFT_TIER = {
  80: 640,
  88: 704,
  100: 800,
  120: 960,
  45: 360,
  49: 396,
  56: 450,
  67: 540
};

// Ahora usa al aldeano elegido: respeta su máximo de corazones, usa los
// puntos exactos de la partida, contempla cumpleaños (×8) y cruza con tus cofres.
function updateHeartCalculator() {
  const out = document.getElementById('heart-calc-text');
  if (villagersLoadFailed && villagers.length === 0) {
    if (out) out.textContent = 'No se pudieron cargar los aldeanos. Revisa que el servidor esté funcionando.';
    return;
  }

  const villager = villagers.find((v) => v.key === document.getElementById('calc-villager').value);
  const saved = getSavedFriendship(villager);
  const cap = villager ? getHeartCap(villager, saved && saved.status) : 10;
  const inputMax = getHeartInputMax(villager, cap);

  const currentInput = document.getElementById('calc-current-hearts');
  const targetInput = document.getElementById('calc-target-hearts');
  // La casilla de regalo de cumpleaños (×8) solo se habilita si hoy es el cumpleaños del aldeano.
  const isBirthdayToday = Boolean(
    villager && villager.birthday &&
    villager.birthday.season === state.season &&
    villager.birthday.day === state.day
  );
  const birthdayCheckbox = document.getElementById('calc-include-birthday');
  if (birthdayCheckbox) {
    birthdayCheckbox.disabled = !isBirthdayToday;
    if (!isBirthdayToday) {
      birthdayCheckbox.checked = false;
      const bdayText = villager?.birthday
        ? `${SEASON_NAMES[villager.birthday.season]} ${villager.birthday.day}`
        : '';
      birthdayCheckbox.title = bdayText
        ? `Solo disponible el día de su cumpleaños (${bdayText})`
        : '';
    } else {
      birthdayCheckbox.title = `¡Hoy es el cumpleaños de ${villager.name}!`;
    }
    if (birthdayCheckbox.parentElement) {
      birthdayCheckbox.parentElement.title = birthdayCheckbox.title;
    }
  }
  const includeBirthday = isBirthdayToday && Boolean(birthdayCheckbox?.checked);
  const bookCheckbox = document.getElementById('calc-friendship-book');
  const hasFriendshipBook = state.saveLoaded
    ? Boolean(state.hasFriendshipBook)
    : Boolean(bookCheckbox?.checked);
  currentInput.max = inputMax;
  targetInput.max = inputMax;

  if (!state.saveLoaded && currentInput.value !== '') {
    clampIntegerInput(currentInput, 0, inputMax, 0, { allowEmpty: true });
  }
  const currentHearts = Math.min(inputMax, Math.max(0, Number(currentInput.value) || 0));
  const targetMin = state.saveLoaded ? Math.min(inputMax, Math.max(1, currentHearts)) : 1;
  targetInput.min = targetMin;

  if (targetInput.value !== '') {
    // Permite escribir dígitos intermedios (ej. "1" antes de "14") y ajusta el límite inferior al salir del campo.
    clampIntegerInput(targetInput, 0, inputMax, targetMin, { allowEmpty: true });
  }

  const basePtsPerGift = Number(document.getElementById('calc-gift-tier').value) || 80;
  const baseBirthdayPts = BIRTHDAY_PTS_BY_GIFT_TIER[basePtsPerGift] || basePtsPerGift * 8;
  // Libro "Amistad 101" (+10% en Farmer::changeFriendship con truncamiento entero).
  const ptsPerGift = hasFriendshipBook ? Math.floor((basePtsPerGift * 11) / 10) : basePtsPerGift;
  const birthdayPts = hasFriendshipBook ? Math.floor((baseBirthdayPts * 11) / 10) : baseBirthdayPts;
  const bookSuffix = hasFriendshipBook ? ' · incluye +10% de Amistad 101' : '';
  const rawTarget = Number(targetInput.value);
  const fallbackTarget = Math.min(inputMax, Math.max(targetMin, Math.min(8, inputMax)));
  const wantedTarget = Number.isFinite(rawTarget) && rawTarget > 0
    ? Math.min(inputMax, Math.max(targetMin, rawTarget))
    : fallbackTarget;
  const target = Math.min(wantedTarget, cap);
  const currentPts = currentInput.dataset.points
    ? Number(currentInput.dataset.points)
    : currentHearts * 250;
  const lines = [];

  const usingSavedPts = Boolean(currentInput.dataset.points);
  if (saved && usingSavedPts) {
    lines.push(`Según tu partida tienes ${saved.points} puntos (${Math.floor(saved.points / 250)} corazones).`);
  } else if (saved) {
    lines.push(`En tu partida tienes ${saved.points} puntos (${Math.floor(saved.points / 250)} corazones); simulando desde ${Math.floor(currentPts / 250)}.`);
  }

  const neededPts = target * 250 - currentPts;
  if (neededPts <= 0) {
    lines.push('Ya alcanzaste esa meta de corazones.');
  } else if (includeBirthday) {
    const remainingAfterBday = Math.max(0, neededPts - birthdayPts);
    if (remainingAfterBday === 0) {
      lines.push(`Necesitas ${neededPts} puntos: te basta 1 regalo en su cumpleaños (+${birthdayPts} pts${bookSuffix}).`);
    } else {
      const restGifts = Math.ceil(remainingAfterBday / ptsPerGift);
      const weeks = Math.ceil(restGifts / 2);
      lines.push(`Necesitas ${neededPts} puntos: 1 regalo en su cumpleaños (+${birthdayPts} pts) + ${restGifts} ${restGifts === 1 ? 'regalo normal' : 'regalos normales'} (${weeks} ${weeks === 1 ? 'semana' : 'semanas'}${bookSuffix}).`);
    }
  } else {
    const totalGifts = Math.ceil(neededPts / ptsPerGift);
    const weeks = Math.ceil(totalGifts / 2);
    lines.push(`Necesitas ${neededPts} puntos: aprox. ${totalGifts} regalos (${weeks} ${weeks === 1 ? 'semana' : 'semanas'} dando 2 regalos/semana${bookSuffix}).`);
  }

  if (villager && wantedTarget > cap) {
    let hint = '';
    if (villager.canBeRomanced && cap === 8) {
      hint = ' Para pasar de 8 necesitas darle el ramo (con él llegas a 10) y casarte para llegar a 14.';
    } else if (villager.canBeRomanced && cap === 10) {
      hint = ' Para pasar de 10 necesitas casarte (llegas a 14).';
    }
    lines.push(`Con ${villager.name} el máximo ahora es ${cap} corazones.${hint}`);
  }

  if (villager) {
    if (Array.isArray(state.availableItems) && state.availableItems.length > 0) {
      const qtyByItemId = new Map();
      state.availableItems.forEach((entry) => {
        qtyByItemId.set(entry.itemId, (qtyByItemId.get(entry.itemId) || 0) + (entry.quantity || 0));
      });
      const ownedLoves = villager.loves
        .filter((gift) => (qtyByItemId.get(gift.itemId) || 0) > 0)
        .sort((a, b) => Number(UNIVERSAL_LOVE_IDS.has(a.itemId)) - Number(UNIVERSAL_LOVE_IDS.has(b.itemId)))
        .slice(0, 5)
        .map((gift) => `${gift.name} (x${qtyByItemId.get(gift.itemId)})`);
      if (ownedLoves.length > 0) {
        lines.push(`<span class="heart-chest-note">Tienes en cofres: ${ownedLoves.join(', ')}.</span>`);
      }
    }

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
  if (state.saveLoaded) return;
  delete calcCurrentHeartsInput.dataset.points;
  updateHeartCalculator();
});
calcCurrentHeartsInput.addEventListener('blur', () => {
  if (state.saveLoaded) return;
  const maxVal = Number(calcCurrentHeartsInput.max) || 14;
  clampIntegerInput(calcCurrentHeartsInput, 0, maxVal, 0);
  updateHeartCalculator();
});
calcTargetHeartsInput.addEventListener('input', updateHeartCalculator);
calcTargetHeartsInput.addEventListener('blur', () => {
  const minVal = Number(calcTargetHeartsInput.min) || 1;
  const maxVal = Number(calcTargetHeartsInput.max) || 14;
  const fallback = Math.min(maxVal, Math.max(minVal, Math.min(8, maxVal)));
  clampIntegerInput(calcTargetHeartsInput, minVal, maxVal, fallback);
  updateHeartCalculator();
});
document.getElementById('calc-gift-tier').addEventListener('change', updateHeartCalculator);
const calcIncludeBirthday = document.getElementById('calc-include-birthday');
if (calcIncludeBirthday) calcIncludeBirthday.addEventListener('change', updateHeartCalculator);
const calcFriendshipBook = document.getElementById('calc-friendship-book');
if (calcFriendshipBook) {
  calcFriendshipBook.addEventListener('change', () => {
    if (state.saveLoaded) return;
    state.hasFriendshipBook = calcFriendshipBook.checked;
    updateHeartCalculator();
  });
}

// =========================================
// 5. CENTRO COMUNITARIO
// =========================================
let seasonalFeedbackTimer = null;
let seasonalRerenderTimer = null;

function clearSeasonalFeedback() {
  clearTimeout(seasonalFeedbackTimer);
  seasonalFeedbackTimer = null;
  clearTimeout(seasonalRerenderTimer);
  seasonalRerenderTimer = null;
  const box = document.getElementById('seasonal-cc-feedback');
  if (box) {
    box.hidden = true;
    box.innerHTML = '';
  }
}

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

let lastCcBundleSelectKey = '';

// Llena el selector de filtro por lote agrupado por sala (incluye "El extraviado" solo al 100%).
function syncCcBundleSelect(unlockedMissing) {
  const bundleSelect = document.getElementById('cc-bundle-select');
  if (!bundleSelect) return;

  const sourceItems = unlockedMissing ? [...ccItems, ...missingBundleItems] : ccItems;
  const roomOrder = unlockedMissing ? [...CC_AREA_ROOMS, ...CC_EXCLUDED_ROOMS] : [...CC_AREA_ROOMS];
  const byRoom = new Map();
  const seenBundles = new Set();

  sourceItems.forEach((item) => {
    if (seenBundles.has(item.bundleId)) return;
    seenBundles.add(item.bundleId);
    if (!byRoom.has(item.room)) {
      byRoom.set(item.room, { label: item.roomName || item.room, bundles: [] });
    }
    byRoom.get(item.room).bundles.push({ id: String(item.bundleId), name: item.bundle });
  });

  const cacheKey = `${unlockedMissing ? '1' : '0'}:${[...seenBundles].join(',')}`;
  if (cacheKey === lastCcBundleSelectKey) return;
  lastCcBundleSelectKey = cacheKey;

  const previous = bundleSelect.value || 'all';
  const groupsHtml = roomOrder
    .filter((room) => byRoom.has(room))
    .map((room) => {
      const group = byRoom.get(room);
      const opts = group.bundles
        .map((b) => `<option value="${b.id}">${b.name}</option>`)
        .join('');
      return `<optgroup label="${group.label}">${opts}</optgroup>`;
    })
    .join('');

  bundleSelect.innerHTML = `<option value="all">Todos los lotes</option>${groupsHtml}`;
  bundleSelect.value = previous !== 'all' && seenBundles.has(Number(previous)) ? previous : 'all';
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
  const bundleSelect = document.getElementById('cc-bundle-select');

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
  // "El extraviado" (Cine) solo se desbloquea al alcanzar el 100% del Centro Cívico.
  const unlockedMissing = missingBundleItems.length > 0 && completeBundles === totalBundles;
  const missingRequired = unlockedMissing
    ? (missingBundleItems[0].minRequired || missingBundleItems.length)
    : 0;
  const missingDoneCount = unlockedMissing
    ? missingBundleItems.filter((item) => item.done).length
    : 0;
  const isMissingDone = unlockedMissing && missingDoneCount >= missingRequired;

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
          <span class="cc-item-head"><strong>${item.name}</strong>${renderCcStockBadge(item)}</span>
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
    const cards = Object.entries(rooms)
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
      });

    // Al completar el 100% del Centro Cívico aparece la 7.ª tarjeta: Cine (MercaJoja abandonado).
    if (unlockedMissing) {
      const shownDone = Math.min(missingDoneCount, missingRequired);
      const mPct = Math.round((shownDone / missingRequired) * 100);
      cards.push(`
      <div class="inv-slot reward-card">
        <div class="reward-head">
          <span>${missingBundleItems[0].roomReward}</span>
          <span>${mPct}% (${shownDone}/${missingRequired})</span>
        </div>
        <small>${missingBundleItems[0].roomName}</small>
        <div class="progress-track">
          <div class="progress-fill" style="width: ${mPct}%"></div>
        </div>
      </div>
    `);
    }

    rewardsGrid.innerHTML = cards.join('');
  }

  syncCcBundleSelect(unlockedMissing);

  // Lista completa filtrable por lote y estación/estado (acortada con botón "Ver más" / "Ver menos")
  if (fullList) {
    const filter = filterSelect ? filterSelect.value : 'all';
    const selectedBundle = bundleSelect ? bundleSelect.value : 'all';
    const sourceItems = unlockedMissing ? [...ccItems, ...missingBundleItems] : ccItems;
    const isItemBundleDone = (item) =>
      bundleStats.has(item.bundleId) ? Boolean(bundleStats.get(item.bundleId).complete) : isMissingDone;
    const filtered = sourceItems.filter((item) => {
      if (selectedBundle !== 'all' && String(item.bundleId) !== selectedBundle) return false;
      if (filter === 'current') return ccMatchesSeason(item);
      if (filter === 'pending') return !item.done && !isItemBundleDone(item);
      return true;
    });

    // Muestra primero los pendientes y desplaza al final los ítems ya marcados.
    const itemSortRank = (item) => {
      if (item.done) return 2;
      if (isItemBundleDone(item)) return 1;
      return 0;
    };
    filtered.sort((a, b) => itemSortRank(a) - itemSortRank(b));

    if (filtered.length === 0) {
      fullList.innerHTML = '<li><small>No hay ítems para este filtro.</small></li>';
      if (fullListActions) {
        fullListActions.hidden = true;
        fullListActions.innerHTML = '';
      }
    } else {
      const showAllForSelection = ccShowAll || selectedBundle !== 'all';
      const visibleItems = showAllForSelection ? filtered : filtered.slice(0, CC_LIST_INITIAL_COUNT);
      // Bloquea las casillas de ítems que ya venían entregados en la partida cargada;
      // los ítems pendientes que marques a mano siguen pudiendo desmarcarse.
      fullList.innerHTML = visibleItems.map((item) => {
        const isLocked = state.saveLoaded && item.lockedFromSave;
        const isBundleDone = isItemBundleDone(item);
        const classes = [
          item.done ? 'completed' : '',
          isLocked ? 'is-locked-save' : '',
          item.id === selectedCcDepId ? 'is-selected' : ''
        ].filter(Boolean).join(' ');
        return `
    <li class="${classes}" data-cc-row="${item.id}">
      <label ${isLocked ? 'title="Ya entregado en tu partida"' : ''}>
        <input type="checkbox" data-cc-toggle="${item.id}" ${item.done ? 'checked' : ''} ${isLocked ? 'disabled' : ''}>
        <span class="item-info">
          <span class="cc-item-head"><strong>${item.name} (${ccSeasonLabel(item)})</strong>${renderCcStockBadge(item, isBundleDone)}</span>
          <small>${item.bundle} · ${item.note}</small>
        </span>
      </label>
      <button type="button" class="btn-mini" data-cc-dep="${item.id}">Ver ruta</button>
    </li>
  `;
      }).join('');

      if (fullListActions) {
        if (selectedBundle === 'all' && filtered.length > CC_LIST_INITIAL_COUNT) {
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

  const allCcRows = getAllCcRows();
  document.querySelectorAll('[data-cc-toggle]').forEach((cb) => {
    cb.addEventListener('change', () => {
      const target = allCcRows.find((i) => i.id === cb.dataset.ccToggle);
      if (!target) return;
      if (state.saveLoaded && target.lockedFromSave) {
        cb.checked = true;
        return;
      }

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
      const target = allCcRows.find((i) => i.id === btn.dataset.ccDep);
      const viewer = document.getElementById('dependency-viewer');
      if (!target || !viewer) return;
      // Resalta el ítem seleccionado y desplaza la vista hasta el Árbol de Dependencias.
      selectedCcDepId = target.id;
      document.querySelectorAll('li[data-cc-row]').forEach((li) => {
        li.classList.toggle('is-selected', li.dataset.ccRow === selectedCcDepId);
      });
      viewer.innerHTML = `
        <h3 class="dep-title">${target.name} (${target.reward})</h3>
        ${target.deps.length === 0
          ? '<p class="dep-empty">Todavía no hay una ruta escrita para este ítem.</p>'
          : `<ol class="dep-steps">${target.deps.map((step) => `<li>${step}</li>`).join('')}</ol>`}
      `;
      const depPanel = viewer.closest('.inv-panel') || viewer;
      if (typeof depPanel.scrollIntoView === 'function') {
        depPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });
}

document.getElementById('cc-filter-select').addEventListener('change', () => {
  ccShowAll = false;
  renderCommunityCenter();
});

const ccBundleSelect = document.getElementById('cc-bundle-select');
if (ccBundleSelect) {
  ccBundleSelect.addEventListener('change', () => {
    ccShowAll = false;
    renderCommunityCenter();
  });
}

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
  updateHeartCalculator();
  scheduleFarmSync();
});

dayInput.addEventListener('blur', () => {
  if (state.saveLoaded) return;
  state.day = clampIntegerInput(dayInput, 1, 28, state.day, { allowEmpty: false });
  renderEconomyTable();
  drawScatterChart();
  renderRelations();
  updateHeartCalculator();
});

weatherSelect.addEventListener('change', (e) => {
  if (state.saveLoaded) return;
  state.weather = e.target.value;
  scheduleFarmSync();
});

blockNonIntegerKeys(budgetInput);
budgetInput.addEventListener('input', () => {
  if (state.saveLoaded) return;
  const val = clampIntegerInput(budgetInput, 0, 999999999, state.budget, { allowEmpty: true });
  if (val === null) return;
  state.budget = val;
  renderEconomyTable();
  renderCommunityCenter();
  scheduleFarmSync();
});
budgetInput.addEventListener('blur', () => {
  if (state.saveLoaded) return;
  state.budget = clampIntegerInput(budgetInput, 0, 999999999, state.budget, { allowEmpty: false });
  renderEconomyTable();
  renderCommunityCenter();
  scheduleFarmSync();
});

if (fertilizerSelect) {
  fertilizerSelect.addEventListener('change', (e) => {
    state.fertilizer = FERTILIZER_SPEED_PCT[e.target.value] !== undefined ? e.target.value : 'none';
    renderEconomyTable();
    drawScatterChart();
    scheduleFarmSync();
  });
}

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
            <span class="skill-label-wrap">
              <img class="skill-icon" src="${skill.icon}" alt="">
              <span>${skill.label}${levelTag}</span>
            </span>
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
// Espera las tres peticiones por separado (allSettled) para que un fallo en un catálogo
// muestre su aviso solo en su pestaña sin romper las demás.
Promise.allSettled([loadCrops(), loadVillagers(), loadBundles()]).then(
  async ([cropsRes, villagersRes]) => {
    if (cropsRes.status === 'rejected') {
      cropsLoadFailed = true;
      console.error('No se pudieron cargar los cultivos:', cropsRes.reason);
    }
    if (villagersRes.status === 'rejected') {
      villagersLoadFailed = true;
      console.error('No se pudieron cargar los aldeanos:', villagersRes.reason);
    } else {
      populateVillagerSelect();
      populateGiftOptions();
    }

    await loadSavedFarm();
    syncAllViews();
  }
);