// =============================================================================
// lectorPartida.js — Validación y lectura del archivo XML de Stardew Valley
// =============================================================================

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
