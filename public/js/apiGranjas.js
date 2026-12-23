const FARM_STORAGE_KEY = 'junimostats_farms';
const FARM_TOKEN_PATTERN = /^[a-f0-9]{48}$/;
const KEEPALIVE_MAX_BYTES = 60000;
let farmSyncTimer = null;
// contador de sesión para descartar respuestas de fetch que llegan tras resetToFreeMode
let farmSessionVersion = 0;
let farmSaveInFlight = false;
let farmSyncPending = false;
let farmSaveRequestSeq = 0;

function isDefaultFarmName(name) {
  if (typeof name !== 'string') return true;
  const clean = name.trim();
  if (!clean) return true;
  const esDefault = I18N_MESSAGES?.es?.['hud.defaultFarmName'] || 'Mi Granja';
  const enDefault = I18N_MESSAGES?.en?.['hud.defaultFarmName'] || 'My Farm';
  return clean === esDefault || clean === enDefault;
}

function formatFarmLabel(name) {
  return isDefaultFarmName(name)
    ? t('hud.defaultFarmName')
    : t('hud.farmDisplayName', { name: name.trim() });
}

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
      const displayLabel = formatFarmLabel(customName);
      farmDisplayName.textContent = displayLabel;
      farmDisplayName.title = isDefaultFarmName(customName) ? displayLabel : customName;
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
      params = {
        farm: formatFarmLabel(metaName),
        year: Math.max(1, Number(state.farmMeta?.year) || 1)
      };
      titleMode = 'label';
    } else if (params && key.startsWith('hud.cloud') && key !== 'hud.cloudDeleted') {
      const rawName = params.useDefaultFarmName ? '' : (params.name ?? metaName);
      params = { ...params, farm: formatFarmLabel(rawName) };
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
        const tok = parsed.byGameId[gid];
        if (typeof tok === 'string' && FARM_TOKEN_PATTERN.test(tok)) {
          byGameId[gid] = tok;
        }
      });
    }
    const currentToken =
      typeof parsed?.currentToken === 'string' && FARM_TOKEN_PATTERN.test(parsed.currentToken)
        ? parsed.currentToken
        : null;
    return { currentToken, byGameId };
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

function safeInt(val, min, fallback) {
  const n = Number(val);
  return Number.isFinite(n) ? Math.max(min, Math.floor(n)) : fallback;
}

function buildFarmPayload() {
  const professions = [...new Set(
    Object.values(state.skills)
      .flatMap((s) => [s.lv5, s.lv10])
      .filter(Boolean)
  )].slice(0, 10);

  const catalogKeys = new Set(villagers.map((v) => v.key));
  const friendship = state.friendship
    ? Object.entries(state.friendship)
        .filter(([key]) => typeof key === 'string' && key.trim() !== '' && (catalogKeys.size === 0 || catalogKeys.has(key)))
        .slice(0, 100)
        .map(([villagerKey, info]) => ({
          villagerKey: villagerKey.trim().slice(0, 64),
          points: safeInt(info?.points, 0, 0),
          status: info?.status ? String(info.status).trim().slice(0, 32) || null : null
        }))
    : [];

  // agrupa ccItems y El extraviado por bundleId manteniendo su orden;
  // si /api/bundles falló al iniciar, conserva savedBundles (o omite bundles en re-importación XML)
  const allCcRows = getAllCcRows();
  let bundles = null;
  if (allCcRows.length > 0) {
    const bundlesMap = new Map();
    allCcRows.forEach((row) => {
      if (!Number.isInteger(row.bundleId) || row.bundleId < 0) return;
      if (!bundlesMap.has(row.bundleId)) {
        bundlesMap.set(row.bundleId, { itemsDone: [], itemsLocked: [] });
      }
      const entry = bundlesMap.get(row.bundleId);
      entry.itemsDone.push(Boolean(row.done));
      entry.itemsLocked.push(Boolean(row.lockedFromSave));
    });
    bundles = [...bundlesMap.entries()]
      .slice(0, 40)
      .map(([bundleId, entry]) => ({
        bundleId,
        itemsDone: entry.itemsDone.slice(0, 16),
        itemsLocked: entry.itemsLocked.slice(0, 16)
      }));
  } else if (Array.isArray(state.communityCenter?.savedBundles)) {
    bundles = state.communityCenter.savedBundles
      .filter((b) => b && Number.isInteger(b.bundleId) && b.bundleId >= 0)
      .slice(0, 40)
      .map((b) => ({
        bundleId: b.bundleId,
        itemsDone: Array.isArray(b.itemsDone) ? b.itemsDone.slice(0, 16).map(Boolean) : [],
        itemsLocked: Array.isArray(b.itemsLocked) ? b.itemsLocked.slice(0, 16).map(Boolean) : []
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
      .filter((c) => c && c.id !== null && c.id !== undefined && String(c.id).trim() !== '' && Number.isFinite(Number(c.qty)) && Number(c.qty) >= 1)
      .slice(0, 100)
      .map((c) => ({ seedId: String(c.id).trim().slice(0, 128), qty: Math.max(1, Math.round(Number(c.qty))) }));

  const availableItems = Array.isArray(state.availableItems)
    ? state.availableItems
        .filter((it) => it && typeof it.itemId === 'string' && it.itemId.trim().length > 0 && it.itemId.trim().length <= 128)
        .slice(0, 2000)
        .map((it) => ({
          itemId: it.itemId.trim(),
          quality: [0, 1, 2, 4].includes(Number(it.quality)) ? Number(it.quality) : 0,
          quantity: safeInt(it.quantity, 1, 1)
        }))
    : [];

  const clampSkill = (val) => Math.min(10, safeInt(val, 0, 0));
  const skillLevels = state.skillLevels
    ? {
        farming: clampSkill(state.skillLevels.farming),
        mining: clampSkill(state.skillLevels.mining),
        foraging: clampSkill(state.skillLevels.foraging),
        fishing: clampSkill(state.skillLevels.fishing),
        combat: clampSkill(state.skillLevels.combat)
      }
    : { farming: 0, mining: 0, foraging: 0, fishing: 0, combat: 0 };

  const rawFarmName = state.farmMeta.farmName?.trim() || (I18N_MESSAGES?.es?.['hud.defaultFarmName'] || 'Mi Granja');
  const payload = {
    gameId: state.farmMeta.gameId ? String(state.farmMeta.gameId).trim().slice(0, 64) || null : null,
    farmName: rawFarmName.slice(0, 80),
    playerName: String(state.farmMeta.playerName || '').trim().slice(0, 80),
    gameVersion: state.farmMeta.gameVersion ? String(state.farmMeta.gameVersion).trim().slice(0, 32) || null : null,
    season: state.season,
    day: Math.min(28, safeInt(state.day, 1, 1)),
    year: safeInt(state.farmMeta.year, 1, 1),
    weather: state.weather === 'rainy' ? 'rainy' : 'sunny',
    money: safeInt(state.budget, 0, 0),
    professions,
    skillLevels,
    friendship,
    communityCenter,
    availableItems,
    modsDetected: Boolean(state.communityCenter?.modsDetected),
    edition: state.edition === 'sve' ? 'sve' : 'vanilla',
    bundleVariant: ['vanilla', 'sve', 'sve-hard', 'custom'].includes(state.bundleVariant)
      ? state.bundleVariant
      : (state.edition === 'sve' ? 'sve' : 'vanilla'),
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
  if (!state.chestItemsDeferred) {
    payload.chestItems = (Array.isArray(state.chestItems) ? state.chestItems : [])
      .filter((item) => typeof item === 'string' && item.trim() !== '')
      .map((item) => item.trim().slice(0, 80))
      .slice(0, 300);
  }
  return payload;
}

// patch ligero para PUT incremental y pagehide: omite availableItems y friendship (solo cambian al importar XML)
// para no rebasar los 64 KB de keepalive en partidas SVE grandes
function buildMutableFarmPatch() {
  const full = buildFarmPayload();
  const patch = {
    farmName: full.farmName,
    season: full.season,
    day: full.day,
    year: full.year,
    weather: full.weather,
    money: full.money,
    professions: full.professions,
    skillLevels: full.skillLevels,
    edition: full.edition,
    bundleVariant: full.bundleVariant,
    hasFriendshipBook: full.hasFriendshipBook,
    simulations: full.simulations
  };
  if (Array.isArray(full.communityCenter?.bundles)) {
    patch.communityCenter = { bundles: full.communityCenter.bundles };
  }
  if (Object.hasOwn(full, 'chestItems')) {
    patch.chestItems = full.chestItems;
  }
  return patch;
}

let inFlightPutAbortController = null;
let farmLoadInFlight = false;
let resetInFlightCount = 0;

function isEditionSelectLocked() {
  return Boolean(
    state.saveLoaded ||
    farmLoadInFlight ||
    resetInFlightCount > 0 ||
    (typeof saveImportInFlightCount !== 'undefined' && saveImportInFlightCount > 0)
  );
}

function syncEditionSelectDisabled() {
  const el = document.getElementById('edition-select');
  if (el) el.disabled = isEditionSelectLocked();
}

function abortInFlightPut() {
  if (!inFlightPutAbortController) return;
  inFlightPutAbortController.abort();
  inFlightPutAbortController = null;
}

// si el gameId ya tiene token en localStorage hace PUT (re-importación); si no, POST
async function saveCurrentFarmToApi({ isImport = false } = {}) {
  if (!isImport && farmSaveInFlight) {
    farmSyncPending = true;
    return;
  }
  if (isImport) abortInFlightPut();

  const sessionAtStart = farmSessionVersion;
  farmSaveRequestSeq += 1;
  const requestSeq = farmSaveRequestSeq;
  farmSaveInFlight = true;
  farmSyncPending = false;
  clearTimeout(farmSyncTimer);
  farmSyncTimer = null;

  const fullPayload = isImport ? buildFarmPayload() : null;
  const putPayload = isImport ? fullPayload : buildMutableFarmPatch();
  const storage = readFarmStorage();
  let token = isImport
    ? (fullPayload.gameId ? storage.byGameId[fullPayload.gameId] || null : null)
    : state.farmToken;

  const controller = !isImport && typeof AbortController !== 'undefined' ? new AbortController() : null;
  if (controller) inFlightPutAbortController = controller;

  try {
    let response = null;
    if (token) {
      const putOpts = {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(putPayload)
      };
      if (controller) putOpts.signal = controller.signal;
      response = await fetch(`/api/farms/${encodeURIComponent(token)}`, putOpts);
      if (sessionAtStart !== farmSessionVersion || requestSeq !== farmSaveRequestSeq) return;
      // si borraron la granja en Atlas (404), crea una nueva con POST
      if (response.status === 404) {
        token = null;
        response = null;
      }
    }

    let createdNewFarm = false;
    if (!response) {
      createdNewFarm = true;
      const postPayload = fullPayload || buildFarmPayload();
      response = await fetch('/api/farms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(postPayload)
      });
    }

    if (!response.ok) throw new Error(`La API respondió ${response.status}`);
    const saved = await response.json();
    if (sessionAtStart !== farmSessionVersion || requestSeq !== farmSaveRequestSeq) {
      // evita documentos huérfanos en Atlas si el POST quedó descartado por reset, re-importación o flush
      if (createdNewFarm && saved?.accessToken) {
        fetch(`/api/farms/${encodeURIComponent(saved.accessToken)}`, {
          method: 'DELETE',
          keepalive: true
        }).catch(() => {});
      }
      return;
    }

    state.farmToken = saved.accessToken;
    // re-lee localStorage antes de escribir para no pisar granjas guardadas en otra pestaña
    const latestStorage = readFarmStorage();
    latestStorage.currentToken = saved.accessToken;
    if (saved.gameId) latestStorage.byGameId[saved.gameId] = saved.accessToken;
    writeFarmStorage(latestStorage);

    const savedName = saved.farmName || putPayload.farmName;
    if (farmStatusState.hasCustomFarmTitle && saved.farmName) {
      farmStatusState.farmTitleName = saved.farmName;
    }
    if (!farmSyncPending) {
      setFarmStatus(
        isImport ? 'hud.cloudSavedImport' : 'hud.cloudSavedUpdate',
        { name: savedName, useDefaultFarmName: isDefaultFarmName(savedName) }
      );
    }
  } catch (error) {
    if (error?.name === 'AbortError') return;
    console.error('No se pudo guardar la granja en la nube:', error);
    const canRetryPending = farmSyncPending && Boolean(state.farmToken);
    if (sessionAtStart === farmSessionVersion && requestSeq === farmSaveRequestSeq && !canRetryPending) {
      setFarmStatus(
        isImport ? 'hud.cloudLocalOnly' : 'hud.cloudSaveError',
        { name: putPayload.farmName, useDefaultFarmName: isDefaultFarmName(putPayload.farmName) }
      );
    }
  } finally {
    if (controller && inFlightPutAbortController === controller) {
      inFlightPutAbortController = null;
    }
    if (sessionAtStart === farmSessionVersion && requestSeq === farmSaveRequestSeq) {
      farmSaveInFlight = false;
      const shouldRetry = farmSyncPending && Boolean(state.farmToken);
      farmSyncPending = false;
      if (shouldRetry) {
        saveCurrentFarmToApi({ isImport: false });
      }
    }
  }
}

function scheduleFarmSync() {
  if (!state.farmToken && !farmSaveInFlight) return;
  const rawFarmName = state.farmMeta.farmName;
  setFarmStatus('hud.cloudSaving', {
    name: rawFarmName || '',
    useDefaultFarmName: isDefaultFarmName(rawFarmName)
  });
  if (farmSaveInFlight) {
    farmSyncPending = true;
    clearTimeout(farmSyncTimer);
    farmSyncTimer = null;
    return;
  }
  clearTimeout(farmSyncTimer);
  farmSyncTimer = setTimeout(() => {
    farmSyncTimer = null;
    saveCurrentFarmToApi({ isImport: false });
  }, 800);
}

function getUtf8ByteLength(text) {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text).length;
  }
  return text.length;
}

function flushPendingFarmSync({ forceOnPending = false } = {}) {
  if (!state.farmToken) return;
  const hasTimer = farmSyncTimer !== null;
  const hasPending = farmSyncPending;
  if (!hasTimer && !hasPending) return;
  if (farmSaveInFlight && !(forceOnPending && hasPending)) return;

  if (forceOnPending) abortInFlightPut();

  const sessionAtStart = farmSessionVersion;
  farmSaveRequestSeq += 1;
  const requestSeq = farmSaveRequestSeq;
  clearTimeout(farmSyncTimer);
  farmSyncTimer = null;
  farmSyncPending = false;
  farmSaveInFlight = true;

  const payload = buildMutableFarmPatch();
  const body = JSON.stringify(payload);
  const opts = {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body
  };
  if (getUtf8ByteLength(body) <= KEEPALIVE_MAX_BYTES) {
    opts.keepalive = true;
  }
  try {
    const req = fetch(`/api/farms/${encodeURIComponent(state.farmToken)}`, opts);
    if (req && typeof req.then === 'function') {
      req
        .then((response) => {
          if (sessionAtStart !== farmSessionVersion || requestSeq !== farmSaveRequestSeq) return;
          if (!response || !response.ok) {
            if (!farmSyncPending && farmSyncTimer === null) {
              setFarmStatus('hud.cloudSaveError', {
                name: payload.farmName,
                useDefaultFarmName: isDefaultFarmName(payload.farmName)
              });
            }
            return;
          }
          if (!farmSyncPending && farmSyncTimer === null) {
            setFarmStatus('hud.cloudSavedUpdate', {
              name: payload.farmName,
              useDefaultFarmName: isDefaultFarmName(payload.farmName)
            });
          }
        })
        .catch(() => {
          if (sessionAtStart !== farmSessionVersion || requestSeq !== farmSaveRequestSeq) return;
          if (!farmSyncPending && farmSyncTimer === null) {
            setFarmStatus('hud.cloudSaveError', {
              name: payload.farmName,
              useDefaultFarmName: isDefaultFarmName(payload.farmName)
            });
          }
        })
        .finally(() => {
          if (sessionAtStart === farmSessionVersion && requestSeq === farmSaveRequestSeq) {
            farmSaveInFlight = false;
            const shouldRetry = farmSyncPending && Boolean(state.farmToken);
            farmSyncPending = false;
            if (shouldRetry) {
              saveCurrentFarmToApi({ isImport: false });
            }
          }
        });
    } else {
      farmSaveInFlight = false;
    }
  } catch {
    if (sessionAtStart === farmSessionVersion && requestSeq === farmSaveRequestSeq) {
      farmSaveInFlight = false;
    }
  }
}

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('pagehide', () => flushPendingFarmSync({ forceOnPending: true }));
}
if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushPendingFarmSync();
  });
}

function handleEditionCatalogLoadFailures(res) {
  if (res?.cropsRes?.status === 'rejected') {
    cropsLoadFailed = true;
    console.error('No se pudieron cargar los cultivos:', res.cropsRes.reason);
  }
  if (res?.villagersRes?.status === 'rejected') {
    villagersLoadFailed = true;
    console.error('No se pudieron cargar los aldeanos:', res.villagersRes.reason);
  }
}

function applySavedFarm(farm) {
  // invalida cualquier loadEditionCatalogs de modo libre en vuelo para que no pise la granja
  catalogLoadSeq += 1;
  clearSeasonalFeedback();
  clearDependencyViewer();
  state.edition = farm.edition === 'sve' ? 'sve' : 'vanilla';
  state.bundleVariant = ['vanilla', 'sve', 'sve-hard', 'custom'].includes(farm.bundleVariant)
    ? farm.bundleVariant
    : state.edition;
  const editionSelectEl = document.getElementById('edition-select');
  if (editionSelectEl) editionSelectEl.value = state.edition;
  state.farmToken = farm.accessToken;
  state.farmMeta = {
    gameId: farm.gameId || null,
    farmName: farm.farmName || '',
    playerName: farm.playerName || '',
    gameVersion: farm.gameVersion || null,
    year: farm.year || 1
  };

  const isDefaultName = isDefaultFarmName(farm.farmName);
  farmStatusState.hasCustomFarmTitle = Boolean(farm.farmName);
  farmStatusState.farmTitleName = farm.farmName || '';
  setFarmStatus('hud.cloudLoaded', {
    name: farm.farmName || '',
    year: farm.year || 1,
    useDefaultFarmName: isDefaultName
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
    state.chestItemsDeferred = false;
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
  farmLoadInFlight = true;
  syncEditionSelectDisabled();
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
    const savedEdition = farm.edition === 'sve' ? 'sve' : 'vanilla';
    const savedBundleEdition = ['vanilla', 'sve', 'sve-hard'].includes(farm.bundleVariant)
      ? farm.bundleVariant
      : savedEdition;
    const needsCatalogReload =
      savedEdition !== state.edition ||
      savedBundleEdition !== state.bundleVariant ||
      catalogLoadInFlight > 0 ||
      cropsCatalog.length === 0 ||
      villagers.length === 0 ||
      bundlesCatalog.length === 0;
    if (needsCatalogReload) {
      const res = await loadEditionCatalogs(savedEdition, savedBundleEdition);
      if (res?.stale || sessionAtStart !== farmSessionVersion || state.saveLoaded) return;
      handleEditionCatalogLoadFailures(res);
    }
    applySavedFarm(farm);
  } catch (error) {
    console.error('No se pudo recuperar la granja guardada:', error);
  } finally {
    farmLoadInFlight = false;
    syncEditionSelectDisabled();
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
  abortInFlightPut();
  clearTimeout(farmSyncTimer);
  farmSyncTimer = null;
  farmSaveInFlight = false;
  farmSyncPending = false;
  farmSessionVersion += 1;
  const sessionAtStart = farmSessionVersion;
  resetInFlightCount += 1;
  const editionSelectEl = document.getElementById('edition-select');
  if (clearSaveBtn) clearSaveBtn.disabled = true;
  if (saveFileInput) saveFileInput.disabled = true;
  syncEditionSelectDisabled();
  clearSeasonalFeedback();
  clearDependencyViewer();
  try {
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
    }

    if (sessionAtStart !== farmSessionVersion) return;

    // también revisa las filas cargadas por si una importación SVE previa falló a medias
    const needsVanillaReload =
      state.edition !== 'vanilla' ||
      state.bundleVariant !== 'vanilla' ||
      cropsCatalog.some((c) => c.source === 'sve') ||
      villagers.some((v) => v.source === 'sve');
    if (needsVanillaReload) {
      const reloadRes = await loadEditionCatalogs('vanilla', 'vanilla');
      if (reloadRes?.stale || sessionAtStart !== farmSessionVersion) return;
      handleEditionCatalogLoadFailures(reloadRes);
    }

    state.edition = 'vanilla';
    state.bundleVariant = 'vanilla';
    if (editionSelectEl) editionSelectEl.value = 'vanilla';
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
    state.chestItemsDeferred = false;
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
    const ccFilterSelectEl = document.getElementById('cc-filter-select');
    if (ccFilterSelectEl) ccFilterSelectEl.value = 'all';
    if (typeof ccShowAll !== 'undefined') ccShowAll = false;
    const giftErrEl = document.getElementById('gift-input-error');
    if (giftErrEl) {
      giftErrEl.textContent = '';
      giftErrEl.hidden = true;
    }
    if (saveFileInput) saveFileInput.value = '';

    setHudLocked(false);
    if (calcCurrentHeartsInput) calcCurrentHeartsInput.value = '3';
    if (calcTargetHeartsInput) calcTargetHeartsInput.value = '8';
    populateVillagerSelect();
    fillHeartsFromSave();
    syncAllViews();
  } finally {
    resetInFlightCount = Math.max(0, resetInFlightCount - 1);
    if (resetInFlightCount === 0) {
      if (clearSaveBtn) clearSaveBtn.disabled = false;
      if (saveFileInput) saveFileInput.disabled = false;
    }
    syncEditionSelectDisabled();
  }
}
