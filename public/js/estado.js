// =============================================================================
// estado.js — Estado global, catálogos de la API, referencias al HUD y utilidades
// =============================================================================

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

const CROP_ICON_FILES_NO_PREFIX = new Set(['Cactus_Fruit', 'Corn', 'Grape', 'Radish']);

function getCropIconUrl(crop) {
  if (!crop || !crop.nameEn) return '';
  const slug = crop.nameEn.trim().replace(/\s+/g, '_');
  const file = CROP_ICON_FILES_NO_PREFIX.has(slug) ? `${slug}.png` : `36px-${slug}.png`;
  return `assets/img/${file}`;
}

function getVillagerIconUrl(villager) {
  if (!villager || !villager.key) return '';
  return `assets/img/${villager.key}_Icon.png`;
}

// Traduce un cultivo de la API a la forma que usa el resto del código (el -1 de rebrote pasa a 0).
function adaptCrop(apiCrop) {
  const typeByCategory = { '-75': 'veg', '-79': 'fruit', '-80': 'flower' };
  return {
    id: apiCrop.seedId,
    harvestItemId: apiCrop.harvestItemId,
    name: apiCrop.name.es,
    nameEn: apiCrop.name.en || '',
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

// Combobox visual con íconos pixel-art sincronizado con el <select> real (cultivos y aldeanos).
const iconSelectRegistry = new WeakMap();
let iconSelectGlobalListenersAttached = false;

function closeAllIconSelects(exceptWrap = null) {
  if (typeof document.querySelectorAll !== 'function') return;
  document.querySelectorAll('.icon-select-wrap.is-open').forEach((wrap) => {
    if (wrap === exceptWrap) return;
    wrap.classList.remove('is-open');
    const menu = wrap.querySelector('.icon-select-menu');
    const trigger = wrap.querySelector('.icon-select-trigger');
    if (menu) menu.hidden = true;
    if (trigger) trigger.setAttribute('aria-expanded', 'false');
  });
}

function initIconSelect(selectEl) {
  if (
    !selectEl ||
    !selectEl.parentNode ||
    typeof selectEl.insertAdjacentElement !== 'function' ||
    typeof document.createElement !== 'function'
  ) {
    return null;
  }
  if (iconSelectRegistry.has(selectEl)) return iconSelectRegistry.get(selectEl);

  const wrap = document.createElement('div');
  wrap.className = 'icon-select-wrap';
  selectEl.parentNode.insertBefore(wrap, selectEl);
  wrap.appendChild(selectEl);
  selectEl.classList.add('icon-select-native');
  selectEl.tabIndex = -1;

  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'icon-select-trigger';
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-expanded', 'false');

  const triggerImg = document.createElement('img');
  triggerImg.className = 'icon-select-img';
  triggerImg.alt = '';
  triggerImg.width = 22;
  triggerImg.height = 22;
  triggerImg.hidden = true;
  triggerImg.addEventListener('error', () => { triggerImg.hidden = true; });

  const triggerLabel = document.createElement('span');
  triggerLabel.className = 'icon-select-label';

  const triggerArrow = document.createElement('span');
  triggerArrow.className = 'icon-select-arrow';
  triggerArrow.setAttribute('aria-hidden', 'true');
  triggerArrow.textContent = '▾';

  trigger.appendChild(triggerImg);
  trigger.appendChild(triggerLabel);
  trigger.appendChild(triggerArrow);

  const menu = document.createElement('ul');
  menu.className = 'icon-select-menu';
  menu.setAttribute('role', 'listbox');
  menu.hidden = true;

  wrap.appendChild(trigger);
  wrap.appendChild(menu);

  const setOpen = (open) => {
    if (open) closeAllIconSelects(wrap);
    wrap.classList.toggle('is-open', open);
    menu.hidden = !open;
    trigger.setAttribute('aria-expanded', String(open));
    if (open) {
      const selectedItem = menu.querySelector('.icon-select-option.is-selected');
      if (selectedItem && typeof selectedItem.scrollIntoView === 'function') {
        selectedItem.scrollIntoView({ block: 'nearest' });
      }
    }
  };

  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    setOpen(menu.hidden);
  });

  trigger.addEventListener('keydown', (e) => {
    const opts = [...selectEl.options];
    if (opts.length === 0) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const delta = e.key === 'ArrowDown' ? 1 : -1;
      const curIdx = Math.max(0, opts.findIndex((o) => o.value === selectEl.value));
      const nextIdx = (curIdx + delta + opts.length) % opts.length;
      selectEl.value = opts[nextIdx].value;
      selectEl.dispatchEvent(new Event('change', { bubbles: true }));
      refreshIconSelect(selectEl);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  });

  // Permite que hacer clic en el <label for="..."> abra o enfoque el combobox visual.
  if (selectEl.id && typeof document.querySelector === 'function') {
    const labelEl = document.querySelector(`label[for="${selectEl.id}"]`);
    if (labelEl) {
      labelEl.addEventListener('click', (e) => {
        e.preventDefault();
        trigger.focus();
        setOpen(menu.hidden);
      });
    }
  }

  selectEl.addEventListener('change', () => refreshIconSelect(selectEl));

  if (!iconSelectGlobalListenersAttached) {
    iconSelectGlobalListenersAttached = true;
    document.addEventListener('click', () => closeAllIconSelects());
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeAllIconSelects();
    });
  }

  const entry = { wrap, trigger, triggerImg, triggerLabel, menu, setOpen };
  iconSelectRegistry.set(selectEl, entry);
  return entry;
}

function refreshIconSelect(selectEl) {
  const entry = initIconSelect(selectEl);
  if (!entry) return;

  const options = [...selectEl.options];
  const selectedOpt = options.find((o) => o.value === selectEl.value) || options[0] || null;
  const selectedIcon = selectedOpt && selectedOpt.dataset ? selectedOpt.dataset.icon : '';

  entry.triggerLabel.textContent = selectedOpt ? selectedOpt.textContent : '';
  if (selectedIcon) {
    entry.triggerImg.src = selectedIcon;
    entry.triggerImg.hidden = false;
  } else {
    entry.triggerImg.hidden = true;
  }

  entry.menu.innerHTML = '';
  options.forEach((opt) => {
    const li = document.createElement('li');
    li.className = 'icon-select-option';
    li.setAttribute('role', 'option');
    const isSelected = selectedOpt && opt.value === selectedOpt.value;
    li.classList.toggle('is-selected', Boolean(isSelected));
    li.setAttribute('aria-selected', String(Boolean(isSelected)));

    const iconUrl = opt.dataset ? opt.dataset.icon : '';
    if (iconUrl) {
      const img = document.createElement('img');
      img.className = 'icon-select-img';
      img.src = iconUrl;
      img.alt = '';
      img.width = 22;
      img.height = 22;
      img.loading = 'lazy';
      img.addEventListener('error', () => { img.hidden = true; });
      li.appendChild(img);
    }

    const span = document.createElement('span');
    span.textContent = opt.textContent;
    li.appendChild(span);

    li.addEventListener('click', (e) => {
      e.stopPropagation();
      const changed = selectEl.value !== opt.value;
      selectEl.value = opt.value;
      entry.setOpen(false);
      refreshIconSelect(selectEl);
      if (changed) {
        selectEl.dispatchEvent(new Event('change', { bubbles: true }));
      }
      entry.trigger.focus();
    });

    entry.menu.appendChild(li);
  });
}

// Llena con los aldeanos visibles el selector de la calculadora de corazones y el
// de la red de gustos compartidos.
function populateVillagerSelect() {
  ['calc-villager', 'shared-villager-select'].forEach((id) => {
    const select = document.getElementById(id);
    if (!select) return;
    const previous = select.value;
    select.innerHTML = getVisibleVillagers().map((v) => `
      <option value="${v.key}" data-icon="${getVillagerIconUrl(v)}">${v.name} (Cumple: ${SEASON_NAMES[v.birthday.season]} ${v.birthday.day})</option>
    `).join('');
    if ([...select.options].some((option) => option.value === previous)) {
      select.value = previous; // conserva la elección si el aldeano sigue en la lista
    }
    refreshIconSelect(select);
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

// Mapa inverso slug -> { skill, tier } construido desde PROFESSION_BY_ID para restaurar state.skills.
const PROFESSION_META_BY_SLUG = Object.fromEntries(
  Object.values(PROFESSION_BY_ID).map((p) => [p.id, { skill: p.skill, tier: p.tier }])
);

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
// Cultivos de ejemplo para el modo libre (IDs reales de semilla de la API).
function createDefaultActiveCrops() {
  return {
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
  };
}

function createEmptyActiveCrops() {
  return { spring: [], summer: [], fall: [], winter: [] };
}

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

  // En modo libre inicia con ejemplos; al cargar una partida XML arranca vacío para simular desde hoy.
  activeCropsBySeason: createDefaultActiveCrops(),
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

const MAX_SEARCH_LENGTH = 50;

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
// 2. CARGA DE ARCHIVO DE PARTIDA (XML STARDEW)
// =========================================
const saveFileInput = document.getElementById('save-file-input');
const saveFileName = document.getElementById('save-file-name');
const saveFileError = document.getElementById('save-file-error');
const farmDisplayName = document.getElementById('farm-display-name');
