const FARM_STORAGE_KEY = 'junimostats_farms';
let farmSyncTimer = null;
// contador de sesión para descartar respuestas de fetch que llegan tras resetToFreeMode
let farmSessionVersion = 0;

let farmStatusState = {
  key: 'hud.noSaveLoaded',
  params: null,
  titleMode: 'none',
  fileName: '',
  hasCustomFarmTitle: false,
  farmTitleName: ''
};

function refreshFarmHeaderLabels() {
  const metaName = typeof state.farmMeta?.farmName === 'string' ? state.farmMeta.farmName.trim() : '';
  const customName = farmStatusState.farmTitleName || metaName;
  if (farmDisplayName) {
    if (customName && (state.saveLoaded || farmStatusState.hasCustomFarmTitle)) {
      farmDisplayName.textContent = t('hud.farmDisplayName', { name: customName });
      farmDisplayName.title = customName;
    } else {
      farmDisplayName.textContent = 'JunimoStats';
      farmDisplayName.title = '';
    }
  }

  if (saveFileName) {
    let key = farmStatusState.key || 'hud.noSaveLoaded';
    let params = farmStatusState.params ? { ...farmStatusState.params } : null;
    let titleMode = farmStatusState.titleMode || 'none';

    if (key === 'hud.noSaveLoaded' && state.saveLoaded && metaName) {
      key = 'hud.cloudLoaded';
      params = { name: metaName, year: Math.max(1, Number(state.farmMeta?.year) || 1) };
      titleMode = 'label';
    } else if (params && params.useDefaultFarmName) {
      params = { ...params, name: t('hud.defaultFarmName') };
    }

    const label = t(key, params || undefined);
    saveFileName.textContent = label;
    if (titleMode === 'file') {
      saveFileName.title = farmStatusState.fileName || label;
    } else if (titleMode === 'label') {
      saveFileName.title = label;
    } else {
      saveFileName.title = '';
    }
  }
}

function setFarmStatus(key, params = null, { titleMode = 'label', fileName = '' } = {}) {
  farmStatusState = {
    ...farmStatusState,
    key,
    params,
    titleMode,
    fileName
  };
  refreshFarmHeaderLabels();
}

function setImportedFarmHeader(fileName, farmName = '') {
  farmStatusState = {
    key: 'hud.fileLabel',
    params: { name: fileName },
    titleMode: 'file',
    fileName,
    hasCustomFarmTitle: Boolean(farmName),
    farmTitleName: farmName || ''
  };
  refreshFarmHeaderLabels();
}

function readFarmStorage() {
  const emptyByGameId = Object.create(null);
  try {
    const raw = localStorage.getItem(FARM_STORAGE_KEY);
    if (!raw) return { currentToken: null, byGameId: emptyByGameId };
    const parsed = JSON.parse(raw);
    const byGameId = Object.create(null);
    if (parsed?.byGameId && typeof parsed.byGameId === 'object' && !Array.isArray(parsed.byGameId)) {
      Object.keys(parsed.byGameId).forEach((gid) => {
        if (typeof parsed.byGameId[gid] === 'string') {
          byGameId[gid] = parsed.byGameId[gid];
        }
      });
    }
    return {
      currentToken: typeof parsed?.currentToken === 'string' ? parsed.currentToken : null,
      byGameId
    };
  } catch {
    return { currentToken: null, byGameId: emptyByGameId };
  }
}

function writeFarmStorage(data) {
  try {
    localStorage.setItem(FARM_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // en modo privado localStorage lanza error; sigue en memoria
  }
}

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

  // agrupa ccItems y El extraviado por bundleId manteniendo su orden;
  // si /api/bundles falló al iniciar, conserva savedBundles (o omite bundles en re-importación XML)
  const allCcRows = getAllCcRows();
  let bundles = null;
  if (allCcRows.length > 0) {
    const bundlesMap = new Map();
    allCcRows.forEach((row) => {
      if (!bundlesMap.has(row.bundleId)) {
        bundlesMap.set(row.bundleId, { itemsDone: [], itemsLocked: [] });
      }
      const entry = bundlesMap.get(row.bundleId);
      entry.itemsDone.push(Boolean(row.done));
      entry.itemsLocked.push(Boolean(row.lockedFromSave));
    });
    bundles = [...bundlesMap.entries()].map(([bundleId, entry]) => ({
      bundleId,
      itemsDone: entry.itemsDone,
      itemsLocked: entry.itemsLocked
    }));
  } else if (Array.isArray(state.communityCenter?.savedBundles)) {
    bundles = state.communityCenter.savedBundles
      .filter((b) => b && Number.isInteger(b.bundleId))
      .map((b) => ({
        bundleId: b.bundleId,
        itemsDone: Array.isArray(b.itemsDone) ? b.itemsDone.map(Boolean) : [],
        itemsLocked: Array.isArray(b.itemsLocked) ? b.itemsLocked.map(Boolean) : []
      }));
  }

  const areasMap = state.communityCenter?.areasComplete;
  const areasComplete = areasMap && Object.keys(areasMap).length === CC_AREA_ROOMS.length
    ? CC_AREA_ROOMS.map((room) => Boolean(areasMap[room]))
    : [];
  const communityCenter = { areasComplete };
  if (bundles !== null) communityCenter.bundles = bundles;

  const mapCrops = (list) =>
    (list || [])
      .filter((c) => c && c.id && Number(c.qty) >= 1)
      .map((c) => ({ seedId: String(c.id), qty: Math.max(1, Math.round(Number(c.qty))) }));

  return {
    gameId: state.farmMeta.gameId || null,
    farmName: state.farmMeta.farmName || t('hud.defaultFarmName'),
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
    communityCenter,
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

// si el gameId ya tiene token en localStorage hace PUT (re-importación); si no, POST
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
      // si borraron la granja en Atlas (404), crea una nueva con POST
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

    const savedName = saved.farmName || payload.farmName;
    if (farmStatusState.hasCustomFarmTitle && saved.farmName) {
      farmStatusState.farmTitleName = saved.farmName;
    }
    setFarmStatus(
      isImport ? 'hud.cloudSavedImport' : 'hud.cloudSavedUpdate',
      { name: savedName, useDefaultFarmName: !saved.farmName && !state.farmMeta.farmName }
    );
  } catch (error) {
    console.error('No se pudo guardar la granja en la nube:', error);
    if (sessionAtStart === farmSessionVersion) {
      setFarmStatus(
        isImport ? 'hud.cloudLocalOnly' : 'hud.cloudSaveError',
        { name: payload.farmName, useDefaultFarmName: !state.farmMeta.farmName }
      );
    }
  }
}

function scheduleFarmSync() {
  if (!state.farmToken) return;
  const rawFarmName = state.farmMeta.farmName;
  setFarmStatus('hud.cloudSaving', {
    name: rawFarmName || t('hud.defaultFarmName'),
    useDefaultFarmName: !rawFarmName
  });
  clearTimeout(farmSyncTimer);
  farmSyncTimer = setTimeout(() => {
    saveCurrentFarmToApi({ isImport: false });
  }, 800);
}

function applySavedFarm(farm) {
  clearSeasonalFeedback();
  clearDependencyViewer();
  state.farmToken = farm.accessToken;
  state.farmMeta = {
    gameId: farm.gameId || null,
    farmName: farm.farmName || '',
    playerName: farm.playerName || '',
    gameVersion: farm.gameVersion || null,
    year: farm.year || 1
  };

  const resolvedFarmName = farm.farmName || t('hud.defaultFarmName');
  farmStatusState.hasCustomFarmTitle = Boolean(farm.farmName);
  farmStatusState.farmTitleName = farm.farmName || '';
  setFarmStatus('hud.cloudLoaded', {
    name: resolvedFarmName,
    year: farm.year || 1,
    useDefaultFarmName: !farm.farmName
  });

  if (typeof farm.money === 'number') {
    state.budget = farm.money;
    if (budgetInput) budgetInput.value = state.budget;
  }
  if (farm.season && Object.hasOwn(SEASON_NAMES, farm.season)) {
    state.season = farm.season;
    if (seasonSelect) seasonSelect.value = state.season;
  }
  if (typeof farm.day === 'number') {
    state.day = Math.min(28, Math.max(1, farm.day));
    if (dayInput) dayInput.value = state.day;
  }
  state.weather = farm.weather === 'rainy' ? 'rainy' : 'sunny';
  if (weatherSelect) weatherSelect.value = state.weather;

  const skills = {
    farming: { lv5: null, lv10: null },
    mining: { lv5: null, lv10: null },
    foraging: { lv5: null, lv10: null },
    fishing: { lv5: null, lv10: null },
    combat: { lv5: null, lv10: null }
  };
  (Array.isArray(farm.professions) ? farm.professions : []).forEach((slug) => {
    if (!Object.hasOwn(PROFESSION_META_BY_SLUG, slug)) return;
    const meta = PROFESSION_META_BY_SLUG[slug];
    skills[meta.skill][meta.tier] = slug;
  });
  state.skills = skills;
  if (farm.skillLevels && typeof farm.skillLevels === 'object' && !Array.isArray(farm.skillLevels)) {
    const clampSkill = (val) => {
      const n = Number(val);
      return Number.isFinite(n) ? Math.min(10, Math.max(0, Math.floor(n))) : 0;
    };
    state.skillLevels = {
      farming: clampSkill(farm.skillLevels.farming),
      mining: clampSkill(farm.skillLevels.mining),
      foraging: clampSkill(farm.skillLevels.foraging),
      fishing: clampSkill(farm.skillLevels.fishing),
      combat: clampSkill(farm.skillLevels.combat)
    };
  } else {
    state.skillLevels = null;
  }

  if (Array.isArray(farm.friendship) && farm.friendship.length > 0) {
    state.metVillagers = new Set(farm.friendship.map((f) => f.villagerKey));
    state.friendship = Object.fromEntries(
      farm.friendship.map((f) => [
        f.villagerKey,
        { points: Math.max(0, Number(f.points) || 0), status: f.status ?? null }
      ])
    );
  } else {
    state.metVillagers = new Set();
    state.friendship = {};
  }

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
    savedBundles: Array.isArray(farm.communityCenter?.bundles) ? farm.communityCenter.bundles : [],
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
      // compatibilidad con granjas sin itemsLocked: bloquea lo que venía marcado
      row.lockedFromSave = Array.isArray(lockedFlags) && lockedFlags.length > 0
        ? Boolean(lockedFlags[idx])
        : row.done;
    });
  }

  state.hasFriendshipBook = Boolean(farm.hasFriendshipBook);
  const bookCheckbox = document.getElementById('calc-friendship-book');
  if (bookCheckbox) bookCheckbox.checked = state.hasFriendshipBook;

  state.availableItems = Array.isArray(farm.availableItems) ? farm.availableItems : [];
  // chestItems null = sin ediciones manuales, se llena desde availableItems
  if (Array.isArray(farm.chestItems)) {
    state.chestItems = farm.chestItems.filter((item) => typeof item === 'string' && item.trim() !== '');
  } else {
    syncChestGiftTagsFromSave();
  }

  if (farm.simulations) {
    if (farm.simulations.processType) {
      state.processType = farm.simulations.processType;
      if (processSelectSummary) processSelectSummary.value = state.processType;
      if (processSelectEcon) processSelectEcon.value = state.processType;
    }
    state.fertilizer = isValidFertilizer(farm.simulations.fertilizer)
      ? farm.simulations.fertilizer
      : 'none';
    if (fertilizerSelect) fertilizerSelect.value = state.fertilizer;
    state.activeCropsBySeason = createEmptyActiveCrops();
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

async function loadSavedFarm() {
  if (state.saveLoaded) return;
  const sessionAtStart = farmSessionVersion;
  const storage = readFarmStorage();
  const token = storage.currentToken;
  if (!token) return;
  try {
    const response = await fetch(`/api/farms/${encodeURIComponent(token)}`);
    if (sessionAtStart !== farmSessionVersion || state.saveLoaded) return;
    // token borrado o corrupto: se limpia para no reintentar en cada recarga
    if (response.status === 404 || response.status === 400) {
      const latest = readFarmStorage();
      if (latest.currentToken === token) {
        latest.currentToken = null;
        writeFarmStorage(latest);
      }
      return;
    }
    if (!response.ok) return;
    const farm = await response.json();
    if (sessionAtStart !== farmSessionVersion || state.saveLoaded) return;
    applySavedFarm(farm);
  } catch (error) {
    console.error('No se pudo recuperar la granja guardada:', error);
  }
}

async function deleteSavedFarm() {
  if (!state.farmToken) return false;
  const token = state.farmToken;
  // desvincula el token en localStorage antes del DELETE para evitar colisiones si re-importan la misma granja
  const storage = readFarmStorage();
  if (storage.currentToken === token) storage.currentToken = null;
  Object.keys(storage.byGameId).forEach((gid) => {
    if (storage.byGameId[gid] === token) delete storage.byGameId[gid];
  });
  writeFarmStorage(storage);
  state.farmToken = null;

  const response = await fetch(`/api/farms/${encodeURIComponent(token)}`, { method: 'DELETE' });
  if (!response.ok && response.status !== 404) {
    throw new Error(`La API respondió ${response.status}`);
  }
  return true;
}

async function resetToFreeMode() {
  clearTimeout(farmSyncTimer);
  farmSessionVersion += 1;
  const sessionAtStart = farmSessionVersion;
  if (clearSaveBtn) clearSaveBtn.disabled = true;
  if (saveFileInput) saveFileInput.disabled = true;
  clearSeasonalFeedback();
  clearDependencyViewer();
  let deletedInCloud = false;
  try {
    deletedInCloud = await deleteSavedFarm();
  } catch (error) {
    console.error('No se pudo eliminar la granja en Atlas:', error);
    if (sessionAtStart !== farmSessionVersion) return;
    // si falla la red igual limpia el token local para no dejar el HUD bloqueado
    const storage = readFarmStorage();
    storage.currentToken = null;
    writeFarmStorage(storage);
    state.farmToken = null;
  } finally {
    if (clearSaveBtn) clearSaveBtn.disabled = false;
    if (saveFileInput) saveFileInput.disabled = false;
  }

  if (sessionAtStart !== farmSessionVersion) return;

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
  state.activeCropsBySeason = createDefaultActiveCrops();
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

  farmStatusState.hasCustomFarmTitle = false;
  farmStatusState.farmTitleName = '';
  setFarmStatus(
    deletedInCloud ? 'hud.cloudDeleted' : 'hud.noSaveLoaded',
    null,
    { titleMode: deletedInCloud ? 'label' : 'none' }
  );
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
