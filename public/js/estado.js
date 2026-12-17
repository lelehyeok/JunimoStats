const SEASON_NAMES = {
  spring: 'Primavera',
  summer: 'Verano',
  fall: 'Otoño',
  winter: 'Invierno'
};

let cropsCatalog = [];
let cropsLoadFailed = false;

// en assets/img 39 cultivos llevan prefijo "36px-" y solo estos 4 no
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
    regrow: apiCrop.regrowDays > 0 ? apiCrop.regrowDays : 0, // -1 en la API = una sola cosecha
    yieldPerHarvest: apiCrop.harvestMinStack,
    type: typeByCategory[apiCrop.harvestCategory] || 'other',
    seasons: apiCrop.seasons
  };
}

async function loadCrops() {
  const response = await fetch('/api/crops');
  if (!response.ok) throw new Error(`La API respondió ${response.status}`);
  const apiCrops = await response.json();
  // descarta los 13 cultivos con seedPrice null (trueque o sin tienda)
  cropsCatalog = apiCrops
    .filter((c) => c.seedPrice !== null)
    .map(adaptCrop)
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  cropsLoadFailed = false;
}

function getSeasonCrops(season) {
  return cropsCatalog.filter((c) => c.seasons.includes(season));
}

let villagers = [];
let villagersLoadFailed = false;

// 5 amores universales (74, 446, 797, 373, 279): fuera de la red para no conectar a todos con todos
const UNIVERSAL_LOVE_IDS = new Set(['74', '446', '797', '373', '279']);

function adaptVillager(apiVillager) {
  return {
    key: apiVillager.key,
    name: apiVillager.name.es,
    birthday: apiVillager.birthday,
    socialTab: apiVillager.socialTab,
    canBeRomanced: apiVillager.canBeRomanced,
    loves: apiVillager.loves.map((gift) => ({ itemId: gift.itemId, name: gift.name.es }))
  };
}

async function loadVillagers() {
  const response = await fetch('/api/villagers'); // /api/villagers ya ordena con collation 'es'
  if (!response.ok) throw new Error(`La API respondió ${response.status}`);
  const apiVillagers = await response.json();
  villagers = apiVillagers.map(adaptVillager);
  villagersLoadFailed = false;
  if (state.availableItems !== null) syncChestGiftTagsFromSave();
}

// sin partida muestra los 34; con partida solo AlwaysShown (4) y los de friendshipData
function getVisibleVillagers() {
  return villagers.filter(
    (v) => state.metVillagers === null || v.socialTab === 'AlwaysShown' || state.metVillagers.has(v.key)
  );
}

// quita tildes (NFD + rango diacrítico) para que "cafe" empate con "Café"
function normalizeText(text) {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

// <select> nativo no muestra <img> en <option>; se envuelve con menú propio sincronizado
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
  selectEl.setAttribute('aria-hidden', 'true');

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
      if (!menu.hidden) {
        const selectedItem = menu.querySelector('.icon-select-option.is-selected');
        if (selectedItem && typeof selectedItem.scrollIntoView === 'function') {
          selectedItem.scrollIntoView({ block: 'nearest' });
        }
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  });

  // el <select> oculto no recibe foco, así que el <label> delega al botón
  if (selectEl.id && typeof document.querySelector === 'function') {
    const labelEl = document.querySelector(`label[for="${selectEl.id}"]`);
    if (labelEl) {
      if (!labelEl.id) labelEl.id = `${selectEl.id}-label`;
      triggerLabel.id = `${selectEl.id}-value`;
      trigger.setAttribute('aria-labelledby', `${labelEl.id} ${triggerLabel.id}`);
      labelEl.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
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

  const prevScrollTop = entry.menu.scrollTop || 0;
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
      if (changed) {
        selectEl.dispatchEvent(new Event('change', { bubbles: true }));
      }
      entry.trigger.focus();
    });

    entry.menu.appendChild(li);
  });
  entry.menu.scrollTop = prevScrollTop;
}

function populateVillagerSelect() {
  ['calc-villager', 'shared-villager-select'].forEach((id) => {
    const select = document.getElementById(id);
    if (!select) return;
    const previous = select.value;
    select.innerHTML = getVisibleVillagers().map((v) => {
      const seasonLabel = Object.hasOwn(SEASON_NAMES, v.birthday.season) ? SEASON_NAMES[v.birthday.season] : '';
      return `
      <option value="${escapeHtml(v.key)}" data-icon="${escapeHtml(getVillagerIconUrl(v))}">${escapeHtml(v.name)} (Cumple: ${escapeHtml(seasonLabel)} ${v.birthday.day})</option>
    `;
    }).join('');
    if ([...select.options].some((option) => option.value === previous)) {
      select.value = previous;
    }
    refreshIconSelect(select);
  });
}

let validGiftNameByNorm = new Map();

function populateGiftOptions() {
  const names = [...new Set(villagers.flatMap((v) => v.loves.map((gift) => gift.name)))]
    .sort((a, b) => a.localeCompare(b, 'es'));
  validGiftNameByNorm = new Map(names.map((name) => [normalizeText(name), name]));
  document.getElementById('gift-options').innerHTML =
    names.map((name) => `<option value="${escapeHtml(name)}"></option>`).join('');
}

let bundlesCatalog = [];
let ccItems = [];
let missingBundleItems = [];
let bundlesLoadFailed = false;

// El extraviado (MercaJoja abandonado) queda fuera para que el 100% sean solo las 6 salas
const CC_EXCLUDED_ROOMS = ['Abandoned Joja Mart'];

// orden de los 6 booleanos de areasComplete en el XML
const CC_AREA_ROOMS = ['Pantry', 'Crafts Room', 'Fish Tank', 'Boiler Room', 'Vault', 'Bulletin Board'];

// códigos de calidad del XML (0 normal no lleva etiqueta)
const QUALITY_LABELS = { 1: 'plata', 2: 'oro', 4: 'iridio' };

// aplana a 1 fila por ítem con id "bundleId:índice" (Crafts Room/17 repite 388); Vault va en 1 fila de oro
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
      minRequired: bundle.minRequired, // null = entregar todos
      done: false,
      lockedFromSave: false // true si ya venía entregado en el XML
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

// captura el error aquí para marcar bundlesLoadFailed sin frenar el resto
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

// IDs de player > professions en el XML: bloques de 6 por habilidad (0-29)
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

  // niveles 0-10 del XML; null = sin partida
  skillLevels: null,
  // cofres y nevera ({ itemId, quality, quantity }); null = sin partida
  availableItems: null,

  // en modo libre usa ejemplos; al importar XML se vacía para simular desde hoy
  activeCropsBySeason: createDefaultActiveCrops(),
  chestItems: ['Café', 'Amatista', 'Queso de cabra'],
  // Set de claves conocidas del XML; null = sin filtro
  metVillagers: null,
  // { Abigail: { points, status } } del XML; null = sin partida
  friendship: null,
  // libro "Amistad 101" (+10% pts)
  hasFriendshipBook: false,
  communityCenter: null,
  farmToken: null,
  saveLoaded: false,
  farmMeta: { gameId: null, farmName: '', playerName: '', gameVersion: null, year: 1 }
};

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
    // input[type=number] acepta notación científica (e/E) y signos por defecto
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

const saveFileInput = document.getElementById('save-file-input');
const saveFileName = document.getElementById('save-file-name');
const saveFileError = document.getElementById('save-file-error');
const farmDisplayName = document.getElementById('farm-display-name');
