const SEASON_NAMES = {
  spring: 'Primavera',
  summer: 'Verano',
  fall: 'Otoño',
  winter: 'Invierno'
};

const SEASON_NAMES_BY_LANG = {
  es: SEASON_NAMES,
  en: {
    spring: 'Spring',
    summer: 'Summer',
    fall: 'Fall',
    winter: 'Winter'
  }
};

function getSeasonName(season) {
  const lang = getLang();
  const map = Object.hasOwn(SEASON_NAMES_BY_LANG, lang) ? SEASON_NAMES_BY_LANG[lang] : SEASON_NAMES_BY_LANG.es;
  return typeof season === 'string' && Object.hasOwn(map, season) ? map[season] : '';
}

function toLocalizedNameObj(nameField, fallback = '') {
  if (nameField && typeof nameField === 'object') {
    return {
      es: typeof nameField.es === 'string' ? nameField.es : fallback,
      en: typeof nameField.en === 'string' ? nameField.en : ''
    };
  }
  const text = typeof nameField === 'string' ? nameField : fallback;
  return { es: text, en: '' };
}

let cropsCatalog = [];
let cropsLoadFailed = false;
const cropsApiCache = new Map();
const villagersApiCache = new Map();
const bundlesApiCache = new Map();
let catalogLoadSeq = 0;
let catalogLoadInFlight = 0;

function normalizeCatalogEdition(edition) {
  return edition === 'sve' ? 'sve' : 'vanilla';
}

function normalizeBundleEdition(bundleEdition, fallbackEdition = 'vanilla') {
  if (bundleEdition === 'vanilla' || bundleEdition === 'sve' || bundleEdition === 'sve-hard') {
    return bundleEdition;
  }
  return normalizeCatalogEdition(fallbackEdition);
}

function hasValidBirthday(villager) {
  return Boolean(
    villager &&
    villager.birthday &&
    typeof villager.birthday.season === 'string' &&
    villager.birthday.day !== null &&
    villager.birthday.day !== '' &&
    Number.isFinite(Number(villager.birthday.day)) &&
    Object.hasOwn(SEASON_NAMES, villager.birthday.season)
  );
}

// en assets/img 39 cultivos llevan prefijo "36px-" y solo estos 4 no
const CROP_ICON_FILES_NO_PREFIX = new Set(['Cactus_Fruit', 'Corn', 'Grape', 'Radish']);

function getCropIconUrl(crop) {
  if (!crop || !crop.nameEn) return '';
  const slug = crop.nameEn.trim().replace(/\s+/g, '_');
  if (crop.source === 'sve') return `assets/img/sve/${slug}.png`;
  const file = CROP_ICON_FILES_NO_PREFIX.has(slug) ? `${slug}.png` : `36px-${slug}.png`;
  return `assets/img/${file}`;
}

function getVillagerIconUrl(villager) {
  if (!villager || !villager.key) return '';
  const prefix = villager.source === 'sve' ? 'assets/img/sve' : 'assets/img';
  return `${prefix}/${villager.key}_Icon.png`;
}

function getCropName(crop) {
  if (!crop) return '';
  return pickLocalized(crop.nameLocalized, crop.name || crop.nameEn || '');
}

function adaptCrop(apiCrop) {
  const typeByCategory = { '-75': 'veg', '-79': 'fruit', '-80': 'flower' };
  const nameLocalized = toLocalizedNameObj(apiCrop.name);
  const minStack = Math.max(1, Number(apiCrop.harvestMinStack) || 1);
  const maxStack = Math.max(minStack, Number(apiCrop.harvestMaxStack) || minStack);
  const extraChance = Number(apiCrop.extraHarvestChance) || 0;
  // rendimiento esperado segun Crop.cs: uniforme [min, max] + serie geometrica p/(1-p)
  const expectedExtra = extraChance > 0 && extraChance < 1 ? extraChance / (1 - extraChance) : 0;
  const yieldPerHarvest = (minStack + maxStack) / 2 + expectedExtra;
  return {
    id: apiCrop.seedId,
    harvestItemId: apiCrop.harvestItemId,
    source: apiCrop.source || 'vanilla',
    nameLocalized,
    name: pickLocalized(nameLocalized, apiCrop.name?.en || ''),
    nameEn: nameLocalized.en || '',
    seedCost: apiCrop.seedPrice,
    sellPrice: apiCrop.basePrice,
    growDays: apiCrop.growthDays,
    regrow: apiCrop.regrowDays > 0 ? apiCrop.regrowDays : 0, // -1 en la API = una sola cosecha
    yieldPerHarvest,
    type: typeByCategory[apiCrop.harvestCategory] || 'other',
    seasons: apiCrop.seasons
  };
}

async function loadCrops(edition = state.edition, seq = null) {
  const key = normalizeCatalogEdition(edition);
  let apiCrops;
  if (cropsApiCache.has(key)) {
    apiCrops = cropsApiCache.get(key);
  } else {
    const url = key === 'sve' ? '/api/crops?edition=sve' : '/api/crops';
    const response = await fetch(url);
    if (!response.ok) throw new Error(`La API respondió ${response.status}`);
    apiCrops = await response.json();
    cropsApiCache.set(key, apiCrops);
  }
  if (seq !== null && seq !== catalogLoadSeq) return false;
  // descarta los cultivos con seedPrice null (trueque o sin tienda)
  cropsCatalog = apiCrops
    .filter((c) => c.seedPrice !== null)
    .map(adaptCrop)
    .sort((a, b) => a.name.localeCompare(b.name, getLang()));
  cropsLoadFailed = false;
  return true;
}

function getSeasonCrops(season) {
  return cropsCatalog.filter((c) => c.seasons.includes(season));
}

let villagers = [];
let villagersLoadFailed = false;

// 5 amores universales vanilla + 6 de SVE: fuera de la red para no conectar a todos con todos
const UNIVERSAL_LOVE_IDS = new Set([
  '74', '446', '797', '373', '279',
  'FlashShifter.StardewValleyExpandedCP_Gold_Slime_Egg',
  'FlashShifter.StardewValleyExpandedCP_Mega_Purple_Mushroom',
  'FlashShifter.StardewValleyExpandedCP_Magic_Lamp',
  'FlashShifter.StardewValleyExpandedCP_Golden_Ocean_Flower',
  'FlashShifter.StardewValleyExpandedCP_Golden_Goose_Egg',
  'FlashShifter.StardewValleyExpandedCP_Prismatic_Pop'
]);

function adaptVillager(apiVillager) {
  const nameLocalized = toLocalizedNameObj(apiVillager.name, apiVillager.key || '');
  return {
    key: apiVillager.key,
    source: apiVillager.source || 'vanilla',
    nameLocalized,
    name: pickLocalized(nameLocalized, apiVillager.key || ''),
    birthday: apiVillager.birthday,
    socialTab: apiVillager.socialTab,
    canBeRomanced: apiVillager.canBeRomanced,
    loves: apiVillager.loves.map((gift) => {
      const giftNameLocalized = toLocalizedNameObj(gift.name);
      return {
        itemId: gift.itemId,
        nameLocalized: giftNameLocalized,
        name: pickLocalized(giftNameLocalized)
      };
    })
  };
}

async function loadVillagers(edition = state.edition, seq = null) {
  const key = normalizeCatalogEdition(edition);
  let apiVillagers;
  if (villagersApiCache.has(key)) {
    apiVillagers = villagersApiCache.get(key);
  } else {
    const url = key === 'sve' ? '/api/villagers?edition=sve' : '/api/villagers';
    const response = await fetch(url);
    if (!response.ok) throw new Error(`La API respondió ${response.status}`);
    apiVillagers = await response.json();
    villagersApiCache.set(key, apiVillagers);
  }
  if (seq !== null && seq !== catalogLoadSeq) return false;
  villagers = apiVillagers
    .map(adaptVillager)
    .sort((a, b) => a.name.localeCompare(b.name, getLang()));
  villagersLoadFailed = false;
  populateGiftOptions();
  if (state.availableItems !== null) syncChestGiftTagsFromSave();
  return true;
}

// sin partida muestra todos los aldeanos de la edición; con partida solo AlwaysShown y los de friendshipData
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
  const visible = getVisibleVillagers();
  ['calc-villager', 'shared-villager-select'].forEach((id) => {
    const select = document.getElementById(id);
    if (!select) return;
    const previous = select.value;
    if (visible.length === 0) {
      const fallbackText = villagersLoadFailed ? t('rel.noDataOption') : t('rel.loadingVillagersOption');
      select.innerHTML = `<option value="">${escapeHtml(fallbackText)}</option>`;
      select.value = '';
      refreshIconSelect(select);
      return;
    }
    select.innerHTML = visible.map((v) => {
      const labelText = hasValidBirthday(v)
        ? t('rel.villagerOptionBday', {
            name: v.name,
            season: getSeasonName(v.birthday.season),
            day: v.birthday.day
          })
        : `${v.name} (${t('rel.noBirthday')})`;
      return `
      <option value="${escapeHtml(v.key)}" data-icon="${escapeHtml(getVillagerIconUrl(v))}">${escapeHtml(labelText)}</option>
    `;
    }).join('');
    if ([...select.options].some((option) => option.value === previous)) {
      select.value = previous;
    }
    refreshIconSelect(select);
  });
}

let validGiftNameByNorm = new Map();
let giftCatalogByItemId = new Map();
let giftItemIdByNormName = new Map();

function populateGiftOptions() {
  giftCatalogByItemId = new Map();
  giftItemIdByNormName = new Map();
  validGiftNameByNorm = new Map();

  const activeNames = new Set();
  villagers.forEach((v) => {
    (v.loves || []).forEach((gift) => {
      const nameObj = gift.nameLocalized || toLocalizedNameObj(gift.name);
      const activeName = pickLocalized(nameObj, gift.name || '');
      if (activeName) activeNames.add(activeName);

      const itemId = gift.itemId !== undefined && gift.itemId !== null && String(gift.itemId) !== ''
        ? String(gift.itemId)
        : null;
      if (itemId) {
        if (!giftCatalogByItemId.has(itemId)) {
          giftCatalogByItemId.set(itemId, {
            es: nameObj.es || activeName,
            en: nameObj.en || ''
          });
        } else {
          const existing = giftCatalogByItemId.get(itemId);
          if (!existing.es && nameObj.es) existing.es = nameObj.es;
          if (!existing.en && nameObj.en) existing.en = nameObj.en;
        }
      }

      [nameObj.es, nameObj.en, gift.name].forEach((candidate) => {
        if (typeof candidate !== 'string' || !candidate.trim()) return;
        const norm = normalizeText(candidate.trim());
        if (!norm) return;
        if (itemId && !giftItemIdByNormName.has(norm)) {
          giftItemIdByNormName.set(norm, itemId);
        }
        if (activeName && !validGiftNameByNorm.has(norm)) {
          validGiftNameByNorm.set(norm, activeName);
        }
      });
    });
  });

  const sortedNames = [...activeNames].sort((a, b) => a.localeCompare(b, getLang()));
  const datalist = document.getElementById('gift-options');
  if (datalist) {
    datalist.innerHTML = sortedNames
      .map((name) => `<option value="${escapeHtml(name)}"></option>`)
      .join('');
  }
}

function lookupGiftEntry(rawText) {
  if (typeof rawText !== 'string') return null;
  const trimmed = rawText.trim();
  if (!trimmed) return null;
  const norm = normalizeText(trimmed);
  if (!norm) return null;
  const itemId = giftItemIdByNormName.has(norm) ? giftItemIdByNormName.get(norm) : null;
  if (itemId && giftCatalogByItemId.has(itemId)) {
    return {
      itemId,
      displayName: pickLocalized(giftCatalogByItemId.get(itemId), trimmed)
    };
  }
  if (validGiftNameByNorm.has(norm)) {
    return {
      itemId,
      displayName: validGiftNameByNorm.get(norm)
    };
  }
  return null;
}

function resolveGiftItemId(name) {
  return lookupGiftEntry(name)?.itemId ?? null;
}

function resolveGiftDisplayName(name) {
  if (typeof name !== 'string') return '';
  return lookupGiftEntry(name)?.displayName ?? name;
}

function resolveGiftInput(rawText) {
  return lookupGiftEntry(rawText);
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
const QUALITY_KEYS = { 1: 'cc.qualitySilver', 2: 'cc.qualityGold', 4: 'cc.qualityIridium' };

function getQualityLabel(quality) {
  const num = Number(quality);
  if (!Object.hasOwn(QUALITY_KEYS, num)) return '';
  return t(QUALITY_KEYS[num]);
}

function getDefaultCcRowNote(row) {
  if (row.isGold) {
    return t('cc.deliverGold', { gold: formatNumber(row.goldCost) });
  }
  const quality = getQualityLabel(row.minQuality);
  const qualityText = quality ? t('cc.minQuality', { quality }) : '';
  return [t('cc.quantityLabel', { count: row.quantity }), qualityText].filter(Boolean).join(' · ');
}

function applyLocalizedCcRowFields(row) {
  const bundleName = pickLocalized(row.bundleLocalized, row.bundle || '');
  const roomName = pickLocalized(row.roomNameLocalized, row.room);
  const roomReward = pickLocalized(row.roomRewardLocalized, row.room);
  const reward = row.rewardLocalized
    ? (() => {
        const base = pickLocalized(row.rewardLocalized, '');
        return row.rewardQuantity > 1 ? `${base} (x${row.rewardQuantity})` : base;
      })()
    : pickLocalized(row.roomRewardLocalized, t('cc.noReward'));

  row.bundle = bundleName;
  row.roomName = roomName;
  row.roomReward = roomReward;
  row.reward = reward;

  if (row.isGold) {
    row.name = bundleName;
  } else {
    const itemName = pickLocalized(row.itemNameLocalized, row.name || '');
    row.name = row.quantity > 1 ? `${itemName} (x${row.quantity})` : itemName;
  }

  row.note = pickLocalized(row.noteLocalized, getDefaultCcRowNote(row));
  row.deps = pickLocalizedList(row.depsLocalized);
  return row;
}

// aplana a 1 fila por ítem con id "bundleId:índice" (Crafts Room/17 repite 388); Vault va en 1 fila de oro
function adaptBundleList(bundlesList) {
  const rows = [];
  bundlesList.forEach((bundle) => {
    const bundleLocalized = toLocalizedNameObj(bundle.name);
    const roomNameLocalized = toLocalizedNameObj(bundle.roomName, bundle.room);
    const roomRewardLocalized = bundle.roomReward
      ? toLocalizedNameObj(bundle.roomReward, '')
      : null;
    const rewardLocalized = bundle.reward ? toLocalizedNameObj(bundle.reward.name) : null;
    const rewardQuantity = bundle.reward ? (bundle.reward.quantity || 1) : 1;

    const common = {
      bundleId: bundle.bundleId,
      bundleLocalized,
      room: bundle.room,
      roomNameLocalized,
      roomRewardLocalized,
      rewardLocalized,
      rewardQuantity,
      minRequired: bundle.minRequired, // null = entregar todos
      done: false,
      lockedFromSave: false // true si ya venía entregado en el XML
    };

    if (bundle.goldCost !== null) {
      rows.push(applyLocalizedCcRowFields({
        ...common,
        id: `${bundle.bundleId}:oro`,
        itemId: '-1',
        isGold: true,
        goldCost: bundle.goldCost,
        quantity: 1,
        minQuality: 0,
        seasons: [],
        noteLocalized: { es: bundle.note ?? null, en: bundle.noteEn ?? null },
        depsLocalized: {
          es: Array.isArray(bundle.deps) ? bundle.deps : [],
          en: Array.isArray(bundle.depsEn) ? bundle.depsEn : []
        }
      }));
      return;
    }

    bundle.items.forEach((item, index) => {
      rows.push(applyLocalizedCcRowFields({
        ...common,
        id: `${bundle.bundleId}:${index}`,
        itemId: item.itemId,
        itemNameLocalized: toLocalizedNameObj(item.name),
        isGold: false,
        goldCost: null,
        quantity: item.quantity || 1,
        minQuality: item.minQuality || 0,
        seasons: item.seasons, // [] = cualquier estación
        noteLocalized: { es: item.note ?? null, en: item.noteEn ?? null },
        depsLocalized: {
          es: Array.isArray(item.deps) ? item.deps : [],
          en: Array.isArray(item.depsEn) ? item.depsEn : []
        }
      }));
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

async function fetchBundlesRaw(bundleEdition = 'vanilla') {
  const key = normalizeBundleEdition(bundleEdition, 'vanilla');
  if (bundlesApiCache.has(key)) return bundlesApiCache.get(key);
  const url = key === 'vanilla' ? '/api/bundles' : `/api/bundles?edition=${key}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`La API respondió ${response.status}`);
  const data = await response.json();
  bundlesApiCache.set(key, data);
  return data;
}

// captura el error aquí para marcar bundlesLoadFailed sin frenar el resto
async function loadBundles(bundleEdition = state.bundleVariant, seq = null) {
  const key = normalizeBundleEdition(bundleEdition, state.edition);
  try {
    const data = await fetchBundlesRaw(key);
    if (seq !== null && seq !== catalogLoadSeq) return false;
    bundlesCatalog = data;
    ccItems = adaptBundles(bundlesCatalog);
    missingBundleItems = adaptBundleList(
      bundlesCatalog.filter((bundle) => CC_EXCLUDED_ROOMS.includes(bundle.room))
    );
    if (state.communityCenter) applyCommunityCenterFromSave();
    bundlesLoadFailed = false;
    return true;
  } catch (error) {
    if (seq !== null && seq !== catalogLoadSeq) return false;
    console.error('No se pudieron cargar los lotes del Centro Cívico:', error);
    bundlesLoadFailed = true;
    return false;
  }
}

async function loadEditionCatalogs(edition = 'vanilla', bundleVariant = edition) {
  const prevEdition = state.edition;
  const prevBundleVariant = state.bundleVariant;
  const nextEdition = normalizeCatalogEdition(edition);
  const nextBundleEdition = normalizeBundleEdition(bundleVariant, nextEdition);
  catalogLoadSeq += 1;
  const seq = catalogLoadSeq;
  catalogLoadInFlight += 1;

  let cropsRes, villagersRes, bundlesRes;
  try {
    [cropsRes, villagersRes, bundlesRes] = await Promise.allSettled([
      loadCrops(nextEdition, seq),
      loadVillagers(nextEdition, seq),
      loadBundles(nextBundleEdition, seq)
    ]);
  } finally {
    catalogLoadInFlight = Math.max(0, catalogLoadInFlight - 1);
  }

  if (seq !== catalogLoadSeq) {
    return { stale: true };
  }

  if (cropsRes.status === 'rejected') {
    cropsLoadFailed = true;
    if (nextEdition !== prevEdition) cropsCatalog = [];
  }
  if (villagersRes.status === 'rejected') {
    villagersLoadFailed = true;
    if (nextEdition !== prevEdition) {
      villagers = [];
      populateGiftOptions();
    }
  }
  if (bundlesRes.status === 'rejected' || bundlesRes.value === false) {
    bundlesLoadFailed = true;
    if (nextBundleEdition !== prevBundleVariant) {
      bundlesCatalog = [];
      ccItems = [];
      missingBundleItems = [];
    }
  }

  state.edition = nextEdition;
  state.bundleVariant = bundleVariant === 'custom' ? 'custom' : nextBundleEdition;
  return { stale: false, cropsRes, villagersRes, bundlesRes };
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

const SKILLS_DATA = [
  {
    key: 'farming',
    label: { es: 'Agricultura', en: 'Farming' },
    icon: 'assets/img/Farming_Skill_Icon.png',
    branches: [
      {
        lv5: {
          id: 'rancher',
          name: { es: 'Ganadero', en: 'Rancher' },
          desc: { es: 'Nv. 5 · +20% productos animales', en: 'Lv. 5 · +20% animal product value' }
        },
        lv10: [
          {
            id: 'coopmaster',
            name: { es: 'Avicultor', en: 'Coopmaster' },
            desc: { es: 'Nv. 10 · Amistad rápida en corral', en: 'Lv. 10 · Faster coop friendship' }
          },
          {
            id: 'shepherd',
            name: { es: 'Pastor', en: 'Shepherd' },
            desc: { es: 'Nv. 10 · Amistad rápida en establo', en: 'Lv. 10 · Faster barn friendship' }
          }
        ]
      },
      {
        lv5: {
          id: 'tiller',
          name: { es: 'Labrador', en: 'Tiller' },
          desc: { es: 'Nv. 5 · +10% valor de cultivos', en: 'Lv. 5 · +10% crop value' }
        },
        lv10: [
          {
            id: 'artisan',
            name: { es: 'Artesano', en: 'Artisan' },
            desc: { es: 'Nv. 10 · +40% productos artesanales', en: 'Lv. 10 · +40% artisan goods' }
          },
          {
            id: 'agriculturist',
            name: { es: 'Agricultor', en: 'Agriculturist' },
            desc: { es: 'Nv. 10 · +10% velocidad de cultivo', en: 'Lv. 10 · +10% crop growth speed' }
          }
        ]
      }
    ]
  },
  {
    key: 'mining',
    label: { es: 'Minería', en: 'Mining' },
    icon: 'assets/img/Mining_Skill_Icon.png',
    branches: [
      {
        lv5: {
          id: 'miner',
          name: { es: 'Minero', en: 'Miner' },
          desc: { es: 'Nv. 5 · +1 mena por veta', en: 'Lv. 5 · +1 ore per vein' }
        },
        lv10: [
          {
            id: 'blacksmith',
            name: { es: 'Herrero', en: 'Blacksmith' },
            desc: { es: 'Nv. 10 · +50% lingotes de metal', en: 'Lv. 10 · +50% metal bar value' }
          },
          {
            id: 'prospector',
            name: { es: 'Prospector', en: 'Prospector' },
            desc: { es: 'Nv. 10 · x2 probabilidad de carbón', en: 'Lv. 10 · 2x coal chance' }
          }
        ]
      },
      {
        lv5: {
          id: 'geologist',
          name: { es: 'Geólogo', en: 'Geologist' },
          desc: { es: 'Nv. 5 · Probabilidad de gemas dobles', en: 'Lv. 5 · Chance for double gems' }
        },
        lv10: [
          {
            id: 'excavator',
            name: { es: 'Excavador', en: 'Excavator' },
            desc: { es: 'Nv. 10 · x2 probabilidad de geodas', en: 'Lv. 10 · 2x geode chance' }
          },
          {
            id: 'gemologist',
            name: { es: 'Gemólogo', en: 'Gemologist' },
            desc: { es: 'Nv. 10 · +30% valor de gemas', en: 'Lv. 10 · +30% gem value' }
          }
        ]
      }
    ]
  },
  {
    key: 'foraging',
    label: { es: 'Recolección', en: 'Foraging' },
    icon: 'assets/img/Foraging_Skill_Icon.png',
    branches: [
      {
        lv5: {
          id: 'forester',
          name: { es: 'Silvicultor', en: 'Forester' },
          desc: { es: 'Nv. 5 · +25% madera de árboles', en: 'Lv. 5 · +25% wood from trees' }
        },
        lv10: [
          {
            id: 'lumberjack',
            name: { es: 'Leñador', en: 'Lumberjack' },
            desc: { es: 'Nv. 10 · Árboles dan madera noble', en: 'Lv. 10 · Trees drop hardwood' }
          },
          {
            id: 'tapper',
            name: { es: 'Resinero', en: 'Tapper' },
            desc: { es: 'Nv. 10 · +25% valor de siropes', en: 'Lv. 10 · +25% syrup value' }
          }
        ]
      },
      {
        lv5: {
          id: 'gatherer',
          name: { es: 'Recolector', en: 'Gatherer' },
          desc: { es: 'Nv. 5 · Probabilidad de doble botín', en: 'Lv. 5 · Chance for double forage' }
        },
        lv10: [
          {
            id: 'botanist',
            name: { es: 'Botánico', en: 'Botanist' },
            desc: { es: 'Nv. 10 · Recolección calidad iridio', en: 'Lv. 10 · Iridium-quality forage' }
          },
          {
            id: 'tracker',
            name: { es: 'Rastreador', en: 'Tracker' },
            desc: { es: 'Nv. 10 · Marca objetos recolectables', en: 'Lv. 10 · Reveals forageable locations' }
          }
        ]
      }
    ]
  },
  {
    key: 'fishing',
    label: { es: 'Pesca', en: 'Fishing' },
    icon: 'assets/img/Fishing_Skill_Icon.png',
    branches: [
      {
        lv5: {
          id: 'fisher',
          name: { es: 'Pescador', en: 'Fisher' },
          desc: { es: 'Nv. 5 · +25% valor de peces', en: 'Lv. 5 · +25% fish value' }
        },
        lv10: [
          {
            id: 'angler',
            name: { es: 'Pescador experto', en: 'Angler' },
            desc: { es: 'Nv. 10 · +50% valor de peces', en: 'Lv. 10 · +50% fish value' }
          },
          {
            id: 'pirate',
            name: { es: 'Pirata', en: 'Pirate' },
            desc: { es: 'Nv. 10 · x2 probabilidad de cofres', en: 'Lv. 10 · 2x treasure chest chance' }
          }
        ]
      },
      {
        lv5: {
          id: 'trapper',
          name: { es: 'Trampero', en: 'Trapper' },
          desc: { es: 'Nv. 5 · Trampas más baratas', en: 'Lv. 5 · Cheaper crab pots' }
        },
        lv10: [
          {
            id: 'mariner',
            name: { es: 'Marinero', en: 'Mariner' },
            desc: { es: 'Nv. 10 · Trampas sin basura', en: 'Lv. 10 · Crab pots never catch trash' }
          },
          {
            id: 'luremaster',
            name: { es: 'Maestro de cebos', en: 'Luremaster' },
            desc: { es: 'Nv. 10 · Trampas sin cebo', en: 'Lv. 10 · Crab pots need no bait' }
          }
        ]
      }
    ]
  },
  {
    key: 'combat',
    label: { es: 'Combate', en: 'Combat' },
    icon: 'assets/img/Combat_Skill_Icon.png',
    branches: [
      {
        lv5: {
          id: 'fighter',
          name: { es: 'Luchador', en: 'Fighter' },
          desc: { es: 'Nv. 5 · +10% daño y +15 salud', en: 'Lv. 5 · +10% damage & +15 HP' }
        },
        lv10: [
          {
            id: 'brute',
            name: { es: 'Bruto', en: 'Brute' },
            desc: { es: 'Nv. 10 · +15% daño adicional', en: 'Lv. 10 · +15% additional damage' }
          },
          {
            id: 'defender',
            name: { es: 'Defensor', en: 'Defender' },
            desc: { es: 'Nv. 10 · +25 salud adicional', en: 'Lv. 10 · +25 additional HP' }
          }
        ]
      },
      {
        lv5: {
          id: 'scout',
          name: { es: 'Explorador', en: 'Scout' },
          desc: { es: 'Nv. 5 · +50% prob. de crítico', en: 'Lv. 5 · +50% crit. chance' }
        },
        lv10: [
          {
            id: 'acrobat',
            name: { es: 'Acróbata', en: 'Acrobat' },
            desc: { es: 'Nv. 10 · -50% recarga movimiento esp.', en: 'Lv. 10 · -50% special move cooldown' }
          },
          {
            id: 'desperado',
            name: { es: 'Desperado', en: 'Desperado' },
            desc: { es: 'Nv. 10 · Críticos letales', en: 'Lv. 10 · Deadly critical strikes' }
          }
        ]
      }
    ]
  }
];

const SKILL_DATA_BY_KEY = Object.create(null);
const PROF_DATA_BY_ID = Object.create(null);
SKILLS_DATA.forEach((skill) => {
  SKILL_DATA_BY_KEY[skill.key] = skill;
  skill.branches.forEach((branch) => {
    PROF_DATA_BY_ID[branch.lv5.id] = branch.lv5;
    branch.lv10.forEach((p10) => {
      PROF_DATA_BY_ID[p10.id] = p10;
    });
  });
});

function resolveLocalizedSkillField(item, map, idProp, field, fallbackToKey = true) {
  if (typeof item === 'string') {
    const entry = Object.hasOwn(map, item) ? map[item] : null;
    const fallback = fallbackToKey ? item : '';
    return entry ? pickLocalized(entry[field], fallback) : fallback;
  }
  if (item && typeof item === 'object') {
    const key = typeof item[idProp] === 'string' ? item[idProp] : '';
    const fallback = fallbackToKey ? key : '';
    if (item[field] && typeof item[field] === 'object') {
      return pickLocalized(item[field], fallback);
    }
    const entry = key && Object.hasOwn(map, key) ? map[key] : null;
    if (entry) return pickLocalized(entry[field], fallback);
    return typeof item[field] === 'string' ? item[field] : '';
  }
  return '';
}

function getSkillLabel(skill) {
  return resolveLocalizedSkillField(skill, SKILL_DATA_BY_KEY, 'key', 'label', true);
}

function getProfName(prof) {
  return resolveLocalizedSkillField(prof, PROF_DATA_BY_ID, 'id', 'name', true);
}

function getProfDesc(prof) {
  return resolveLocalizedSkillField(prof, PROF_DATA_BY_ID, 'id', 'desc', false);
}

function buildLocalizedSkillsTree() {
  return SKILLS_DATA.map((skill) => ({
    key: skill.key,
    label: getSkillLabel(skill),
    icon: skill.icon,
    branches: skill.branches.map((branch) => ({
      lv5: {
        id: branch.lv5.id,
        name: getProfName(branch.lv5),
        desc: getProfDesc(branch.lv5)
      },
      lv10: branch.lv10.map((p10) => ({
        id: p10.id,
        name: getProfName(p10),
        desc: getProfDesc(p10)
      }))
    }))
  }));
}

let SKILLS_TREE = buildLocalizedSkillsTree();

function refreshLocalizedCatalogViews() {
  const lang = getLang();
  cropsCatalog.forEach((crop) => {
    crop.name = getCropName(crop);
  });
  cropsCatalog.sort((a, b) => a.name.localeCompare(b.name, lang));

  villagers.forEach((v) => {
    v.name = pickLocalized(v.nameLocalized, v.key || '');
    if (Array.isArray(v.loves)) {
      v.loves.forEach((gift) => {
        gift.name = pickLocalized(gift.nameLocalized, gift.name || '');
      });
    }
  });
  villagers.sort((a, b) => a.name.localeCompare(b.name, lang));

  getAllCcRows().forEach(applyLocalizedCcRowFields);
  SKILLS_TREE = buildLocalizedSkillsTree();
  populateGiftOptions();
}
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
  edition: 'vanilla',
  bundleVariant: 'vanilla',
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
  chestItemsDeferred: false,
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
