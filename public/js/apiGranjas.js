// =============================================================================
// apiGranjas.js — Persistencia de granjas en /api/farms (CRUD) y localStorage
// =============================================================================

// Persistencia de granjas en MongoDB Atlas (/api/farms) con accessToken en localStorage.
const FARM_STORAGE_KEY = 'junimostats_farms';
let farmSyncTimer = null;
// Versión de sesión para ignorar respuestas tardías al cambiar o quitar de partida.
let farmSessionVersion = 0;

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
      const label = isImport
        ? `Granja ${saved.farmName} · Guardada en la nube`
        : `Granja ${saved.farmName} · Cambios guardados`;
      saveFileName.textContent = label;
      saveFileName.title = label;
    }
  } catch (error) {
    console.error('No se pudo guardar la granja en la nube:', error);
    if (sessionAtStart === farmSessionVersion && saveFileName) {
      const label = isImport
        ? `Granja ${payload.farmName} · Solo local (sin nube)`
        : `Granja ${payload.farmName} · Error al guardar en la nube`;
      saveFileName.textContent = label;
      saveFileName.title = label;
    }
  }
}

// Programa un guardado automático (PUT) con pausa de 800 ms cuando ya existe una granja guardada.
function scheduleFarmSync() {
  if (!state.farmToken) return;
  if (saveFileName) {
    const farmLabel = state.farmMeta.farmName || 'Mi Granja';
    const label = `Granja ${farmLabel} · Guardando...`;
    saveFileName.textContent = label;
    saveFileName.title = label;
  }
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
  let deletedInCloud = false;
  try {
    deletedInCloud = await deleteSavedFarm();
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

  if (farmDisplayName) {
    farmDisplayName.textContent = 'JunimoStats';
    farmDisplayName.title = '';
  }
  if (saveFileName) {
    const label = deletedInCloud ? 'Partida eliminada · Modo libre' : 'Sin partida cargada';
    saveFileName.textContent = label;
    saveFileName.title = deletedInCloud ? label : '';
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
