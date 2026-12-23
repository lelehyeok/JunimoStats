// evita querySelector en el XML (~7 MB) y no agarra etiquetas homónimas anidadas
function getXmlDirectChild(parent, tagName) {
  if (!parent || !parent.children) return null;
  return [...parent.children].find((el) => el.tagName === tagName) || null;
}

// evita que etiquetas vacías (<int />, <money />) se conviertan en 0 con Number("")
function parseXmlNumber(text) {
  if (typeof text !== 'string') return NaN;
  const trimmed = text.trim();
  if (trimmed === '') return NaN;
  return Number(trimmed);
}

const SVE_ITEM_PREFIX = 'FlashShifter.StardewValleyExpandedCP_';
const SVE_SOCIAL_NPC_KEYS_SET = new Set([
  'Andy', 'Apples', 'Claire', 'GuntherSilvian', 'SVE_Henchman',
  'Lance', 'MarlonFay', 'Martin', 'Morgan', 'MorrisTod',
  'Olivia', 'Scarlett', 'Sophia', 'Susan', 'Victor'
]);
const SVE_LOCATION_NAMES_SET = new Set([
  'Custom_BlueMoonVineyard', 'Custom_JenkinsHouse', 'Custom_GrandpasShed',
  'Custom_AdventurerSummit', 'Custom_CastleVillageOutpost', 'Custom_Highlands',
  'Custom_JunimoWoods', 'Custom_SophiaHouse', 'Custom_AndyHouse',
  'Custom_SusanHouse', 'Custom_ClaireHouse', 'Custom_ScarlettHouse',
  'Custom_HenchmanHouse', 'Custom_ShearwaterBridge', 'Custom_AuroraVineyard',
  'Custom_FableReef', 'Custom_SpriteSpring'
]);

function stripQualifiedItemPrefix(itemId) {
  return String(itemId ?? '').trim().replace(/^\((?:O|BC|R)\)/, '').trim();
}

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

  // en el XML cada lote trae 3 * n booleanos, pero solo cuentan los primeros n
  const flagsByBundleId = {};
  const bundlesNode = getXmlDirectChild(ccLocation, 'bundles');
  if (bundlesNode) {
    [...bundlesNode.children].forEach((item) => {
      if (item.tagName !== 'item') return;
      const keyEl = getXmlDirectChild(getXmlDirectChild(item, 'key'), 'int');
      const arrEl = getXmlDirectChild(getXmlDirectChild(item, 'value'), 'ArrayOfBoolean');
      if (!keyEl || !arrEl) return;
      const bundleId = parseXmlNumber(keyEl.textContent);
      if (!Number.isInteger(bundleId)) return;
      flagsByBundleId[bundleId] = [...arrEl.children]
        .filter((el) => el.tagName === 'boolean')
        .map((el) => el.textContent.trim() === 'true');
    });
  }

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

  // cada partida guarda sus propias definiciones en <bundleData> (mods como SVE añaden ítems aquí)
  const bundleDataByKey = Object.create(null);
  const bundleDataById = Object.create(null);
  const bundleDataNode = getXmlDirectChild(root, 'bundleData');
  if (bundleDataNode) {
    [...bundleDataNode.children].forEach((item) => {
      if (item.tagName !== 'item') return;
      const key = getXmlDirectChild(getXmlDirectChild(item, 'key'), 'string')?.textContent;
      const value = getXmlDirectChild(getXmlDirectChild(item, 'value'), 'string')?.textContent;
      if (!key || value === undefined) return;
      const [room, idText] = key.split('/');
      const bundleId = parseXmlNumber(idText);
      const fields = value.split('/');
      const tokens = (fields[2] || '').split(' ').filter(Boolean);
      const ingredients = [];
      for (let i = 0; i + 2 < tokens.length; i += 3) {
        ingredients.push({
          itemId: stripQualifiedItemPrefix(tokens[i]),
          quantity: parseXmlNumber(tokens[i + 1]),
          minQuality: parseXmlNumber(tokens[i + 2])
        });
      }
      const rawMinReq = parseXmlNumber(fields[4]);
      const parsed = {
        key,
        room,
        bundleId,
        minRequired: Number.isInteger(rawMinReq) && rawMinReq >= 1 ? rawMinReq : null,
        ingredients
      };
      bundleDataByKey[key] = parsed;
      if (Number.isInteger(bundleId)) bundleDataById[bundleId] = parsed;
    });
  }

  return { flagsByBundleId, bundleDataByKey, bundleDataById, areasComplete, modsDetected: false };
}

function getCcSaveBundleKeys(ccSave) {
  if (!ccSave || !ccSave.bundleDataByKey) return [];
  return Object.keys(ccSave.bundleDataByKey).filter(
    (k) => !CC_EXCLUDED_ROOMS.includes(ccSave.bundleDataByKey[k].room)
  );
}

function matchesBundlesCatalog(ccSave, catalog) {
  if (!ccSave || !ccSave.bundleDataByKey || !Array.isArray(catalog) || catalog.length === 0) {
    return false;
  }
  const ccCatalogBundles = catalog.filter((b) => !CC_EXCLUDED_ROOMS.includes(b.room));
  if (ccCatalogBundles.length === 0) return false;
  const saveKeys = getCcSaveBundleKeys(ccSave);
  if (saveKeys.length === 0 || saveKeys.length !== ccCatalogBundles.length) return false;

  for (const bundle of ccCatalogBundles) {
    const saveDef = ccSave.bundleDataByKey[bundle.key];
    if (!saveDef) return false;

    if (bundle.goldCost !== null && bundle.goldCost !== undefined) {
      if (
        saveDef.ingredients.length !== 1 ||
        saveDef.ingredients[0].itemId !== '-1' ||
        saveDef.ingredients[0].quantity !== bundle.goldCost
      ) {
        return false;
      }
      continue;
    }

    if ((saveDef.minRequired ?? null) !== (bundle.minRequired ?? null)) return false;
    const items = Array.isArray(bundle.items) ? bundle.items : [];
    if (saveDef.ingredients.length !== items.length) return false;
    for (let i = 0; i < items.length; i += 1) {
      const s = saveDef.ingredients[i];
      const v = items[i];
      if (
        s.itemId !== String(v.itemId) ||
        s.quantity !== v.quantity ||
        s.minQuality !== (v.minQuality ?? 0)
      ) {
        return false;
      }
    }
  }
  return true;
}

function detectModdedBundles(ccSave) {
  if (!ccSave || bundlesCatalog.length === 0) return false;
  if (getCcSaveBundleKeys(ccSave).length === 0) return false;
  return !matchesBundlesCatalog(ccSave, bundlesCatalog);
}

function resolveBundleVariantFromSave(
  ccSave,
  { vanilla = null, sve = null, sveHard = null, edition = 'vanilla' } = {}
) {
  const defaultVariant = edition === 'sve' ? 'sve' : 'vanilla';
  if (!ccSave || getCcSaveBundleKeys(ccSave).length === 0) {
    return { bundleVariant: defaultVariant, modsDetected: false };
  }

  const candidates = edition === 'sve'
    ? [
        ['sve-hard', sveHard],
        ['sve', sve],
        ['vanilla', vanilla]
      ]
    : [
        ['vanilla', vanilla],
        ['sve-hard', sveHard],
        ['sve', sve]
      ];

  for (const [bundleVariant, catalog] of candidates) {
    if (matchesBundlesCatalog(ccSave, catalog)) {
      return { bundleVariant, modsDetected: false };
    }
  }

  return { bundleVariant: 'custom', modsDetected: true };
}

function applyCommunityCenterFromSave() {
  const allRows = getAllCcRows();
  if (allRows.length === 0) return;
  allRows.forEach((item) => {
    item.done = false;
    item.lockedFromSave = false;
  });
  if (!state.communityCenter) return;

  const hasXmlFlags = state.communityCenter.flagsByBundleId &&
    Object.keys(state.communityCenter.flagsByBundleId).length > 0;
  if (!hasXmlFlags && Array.isArray(state.communityCenter.savedBundles)) {
    const bundleById = new Map(state.communityCenter.savedBundles.map((b) => [b.bundleId, b]));
    const indexByBundle = new Map();
    allRows.forEach((row) => {
      const idx = indexByBundle.get(row.bundleId) || 0;
      indexByBundle.set(row.bundleId, idx + 1);
      const savedBundle = bundleById.get(row.bundleId);
      const doneFlags = savedBundle?.itemsDone;
      const lockedFlags = savedBundle?.itemsLocked;
      row.done = Array.isArray(doneFlags) ? Boolean(doneFlags[idx]) : false;
      row.lockedFromSave = Array.isArray(lockedFlags) && lockedFlags.length > 0
        ? Boolean(lockedFlags[idx])
        : row.done;
    });
    return;
  }

  state.communityCenter.modsDetected = detectModdedBundles(state.communityCenter);

  const rowsByBundleId = new Map();
  allRows.forEach((row) => {
    if (!rowsByBundleId.has(row.bundleId)) rowsByBundleId.set(row.bundleId, []);
    rowsByBundleId.get(row.bundleId).push(row);
  });

  rowsByBundleId.forEach((rows, bundleId) => {
    const flags = state.communityCenter.flagsByBundleId[bundleId];
    if (!Array.isArray(flags)) return;

    // en Vault solo flags[0] indica si ya se pagó el lote
    if (rows.length === 1 && rows[0].isGold) {
      rows[0].done = Boolean(flags[0]);
      rows[0].lockedFromSave = rows[0].done;
      return;
    }

    const saveDef = state.communityCenter.bundleDataById[bundleId];
    if (saveDef && saveDef.ingredients.length > 0) {
      // cola por itemId (shift) para ignorar ítems de mods y respetar repetidos (388 en Crafts Room/17)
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
      const profId = parseXmlNumber(el.textContent);
      if (!Number.isInteger(profId)) return;
      const prof = Object.hasOwn(PROFESSION_BY_ID, profId) ? PROFESSION_BY_ID[profId] : null;
      if (prof) skills[prof.skill][prof.tier] = prof.id;
    });
  }

  const readLevel = (tag) => {
    const val = parseXmlNumber(getXmlDirectChild(playerNode, tag)?.textContent);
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

// "Amistad 101" viene como Book_Friendship (> 0) en player > stats > Values
function parseFriendshipBookSave(xml) {
  const playerNode = getXmlDirectChild(xml && xml.documentElement, 'player');
  const statsNode = getXmlDirectChild(playerNode, 'stats');
  const valuesNode = getXmlDirectChild(statsNode, 'Values');
  if (!valuesNode) return false;
  return [...valuesNode.children].some((item) => {
    if (item.tagName !== 'item') return false;
    const key = getXmlDirectChild(getXmlDirectChild(item, 'key'), 'string')?.textContent?.trim();
    if (key !== 'Book_Friendship') return false;
    const val = parseXmlNumber(getXmlDirectChild(getXmlDirectChild(item, 'value'), 'unsignedInt')?.textContent);
    return Number.isFinite(val) && val > 0;
  });
}

function hasSveItemInItemsNode(itemsNode) {
  if (!itemsNode || !itemsNode.children) return false;
  for (const item of itemsNode.children) {
    if (item.tagName !== 'Item') continue;
    if (getXmlXsiAttr(item, 'nil') === 'true') continue;
    const itemId = getXmlDirectChild(item, 'itemId')?.textContent?.trim();
    if (itemId && itemId.startsWith(SVE_ITEM_PREFIX)) return true;
  }
  return false;
}

function hasSveItemInObjectsNode(objectsNode) {
  if (!objectsNode || !objectsNode.children) return false;
  for (const entry of objectsNode.children) {
    if (entry.tagName !== 'item') continue;
    const obj = getXmlDirectChild(getXmlDirectChild(entry, 'value'), 'Object');
    if (!obj || getXmlXsiAttr(obj, 'type') !== 'Chest') continue;
    if (getXmlDirectChild(obj, 'playerChest')?.textContent?.trim() !== 'true') continue;
    if (hasSveItemInItemsNode(getXmlDirectChild(obj, 'items'))) return true;
  }
  return false;
}

function isFridgeLocation(loc) {
  if (!loc) return false;
  const xsiType = getXmlXsiAttr(loc, 'type');
  if (xsiType === 'FarmHouse' || xsiType === 'IslandFarmHouse' || xsiType === 'Cabin') return true;
  const locName = getXmlDirectChild(loc, 'name')?.textContent?.trim();
  return locName === 'FarmHouse' || locName === 'IslandFarmHouse';
}

function hasSveItemInLocationTree(loc) {
  if (isFridgeLocation(loc)) {
    const fridgeNode = getXmlDirectChild(loc, 'fridge');
    if (hasSveItemInItemsNode(getXmlDirectChild(fridgeNode, 'items'))) return true;
  }
  if (hasSveItemInObjectsNode(getXmlDirectChild(loc, 'objects'))) return true;

  const buildingsNode = getXmlDirectChild(loc, 'buildings');
  if (buildingsNode && buildingsNode.children) {
    for (const building of buildingsNode.children) {
      if (building.tagName !== 'Building') continue;
      const indoors = getXmlDirectChild(building, 'indoors');
      if (indoors && hasSveItemInLocationTree(indoors)) return true;
    }
  }
  return false;
}

// recorrido directo con getXmlDirectChild (sin querySelectorAll('*')) para mantener rendimiento en XML grandes
function detectSveFromSave(xml, availableItems = null) {
  const root = xml && xml.documentElement;
  if (!root) return false;

  if (
    Array.isArray(availableItems) &&
    availableItems.some((entry) => typeof entry?.itemId === 'string' && entry.itemId.startsWith(SVE_ITEM_PREFIX))
  ) {
    return true;
  }

  const playerNode = getXmlDirectChild(root, 'player');
  const friendshipNode = getXmlDirectChild(playerNode, 'friendshipData');
  if (friendshipNode && friendshipNode.children) {
    for (const item of friendshipNode.children) {
      if (item.tagName !== 'item') continue;
      const key = getXmlDirectChild(getXmlDirectChild(item, 'key'), 'string')?.textContent?.trim();
      if (key && SVE_SOCIAL_NPC_KEYS_SET.has(key)) return true;
    }
  }

  const locationsNode = getXmlDirectChild(root, 'locations');
  if (locationsNode && locationsNode.children) {
    for (const loc of locationsNode.children) {
      if (loc.tagName !== 'GameLocation') continue;
      const locName = getXmlDirectChild(loc, 'name')?.textContent?.trim();
      if (locName && SVE_LOCATION_NAMES_SET.has(locName)) return true;
    }
  }

  const bundleDataNode = getXmlDirectChild(root, 'bundleData');
  if (bundleDataNode && bundleDataNode.children) {
    for (const item of bundleDataNode.children) {
      if (item.tagName !== 'item') continue;
      const value = getXmlDirectChild(getXmlDirectChild(item, 'value'), 'string')?.textContent;
      if (value && value.includes(SVE_ITEM_PREFIX)) return true;
    }
  }

  if (locationsNode && locationsNode.children) {
    for (const loc of locationsNode.children) {
      if (loc.tagName !== 'GameLocation') continue;
      if (hasSveItemInLocationTree(loc)) return true;
    }
  }

  return false;
}

function parseAvailableItemsSave(xml, options = {}) {
  const { allowSve = false } = options || {};
  const root = xml && xml.documentElement;
  if (!root) return [];

  const isAllowedItemId = (itemId) => {
    if (!itemId) return false;
    if (!itemId.includes('.')) return true;
    return Boolean(allowSve) && itemId.startsWith(SVE_ITEM_PREFIX);
  };

  const aggregated = new Map();
  const collectFromItemsNode = (itemsNode) => {
    if (!itemsNode) return;
    [...itemsNode.children].forEach((item) => {
      if (item.tagName !== 'Item') return;
      if (getXmlXsiAttr(item, 'nil') === 'true') return;
      const xsiType = getXmlXsiAttr(item, 'type');
      // vinos, mermeladas y flores vienen como ColoredObject; el resto como Object (descarta herramientas/muebles)
      if (xsiType !== 'Object' && xsiType !== 'ColoredObject') return;
      const itemId = getXmlDirectChild(item, 'itemId')?.textContent?.trim();
      // los ítems de mods llevan prefijo con punto (ej. Author.Mod_Item); SVE solo se conserva si allowSve está activo
      if (!isAllowedItemId(itemId)) return;
      const rawStack = parseXmlNumber(getXmlDirectChild(item, 'stack')?.textContent);
      const stack = Number.isFinite(rawStack) && rawStack >= 1 ? Math.floor(rawStack) : 1;
      const rawQuality = parseXmlNumber(getXmlDirectChild(item, 'quality')?.textContent);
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

  // recorrido directo por locations y edificios (sin querySelectorAll sobre XML de 7+ MB)
  // lee cofres del jugador (playerChest=true) y neveras de FarmHouse, IslandFarmHouse y Cabin
  const collectFromObjectsNode = (objectsNode) => {
    if (!objectsNode || !objectsNode.children) return;
    for (const entry of objectsNode.children) {
      if (entry.tagName !== 'item') continue;
      const obj = getXmlDirectChild(getXmlDirectChild(entry, 'value'), 'Object');
      if (!obj || getXmlXsiAttr(obj, 'type') !== 'Chest') continue;
      if (getXmlDirectChild(obj, 'playerChest')?.textContent?.trim() !== 'true') continue;
      collectFromItemsNode(getXmlDirectChild(obj, 'items'));
    }
  };

  const collectFromLocationTree = (loc) => {
    if (!loc) return;
    if (isFridgeLocation(loc)) {
      const fridgeNode = getXmlDirectChild(loc, 'fridge');
      collectFromItemsNode(getXmlDirectChild(fridgeNode, 'items'));
    }
    collectFromObjectsNode(getXmlDirectChild(loc, 'objects'));

    const buildingsNode = getXmlDirectChild(loc, 'buildings');
    if (buildingsNode && buildingsNode.children) {
      for (const building of buildingsNode.children) {
        if (building.tagName !== 'Building') continue;
        const indoors = getXmlDirectChild(building, 'indoors');
        if (indoors) collectFromLocationTree(indoors);
      }
    }
  };

  const locationsNode = getXmlDirectChild(root, 'locations');
  if (locationsNode && locationsNode.children) {
    for (const loc of locationsNode.children) {
      if (loc.tagName !== 'GameLocation') continue;
      collectFromLocationTree(loc);
    }
  }

  return [...aggregated.values()];
}

function syncChestGiftTagsFromSave() {
  if (!Array.isArray(state.availableItems)) return;
  if (villagers.length === 0) {
    // limpia etiquetas previas o de modo libre para no arrastrarlas ni persistirlas en la nube
    state.chestItems = [];
    state.chestItemsDeferred = true;
    return;
  }
  state.chestItemsDeferred = false;
  const lovedNameById = new Map();
  villagers.forEach((v) => {
    v.loves.forEach((gift) => {
      const id = String(gift.itemId);
      if (!lovedNameById.has(id)) {
        const localizedName = gift.nameLocalized
          ? pickLocalized(gift.nameLocalized, gift.name || '')
          : resolveGiftDisplayName(gift.name);
        if (localizedName) lovedNameById.set(id, localizedName);
      }
    });
  });

  const foundById = new Map();
  const seenNorm = new Set();
  state.availableItems.forEach((entry) => {
    const id = String(entry.itemId);
    const name = lovedNameById.get(id);
    if (!name) return;
    const canonicalId = resolveGiftItemId(name) || id;
    if (foundById.has(canonicalId)) return;
    const displayName = resolveGiftDisplayName(name);
    const norm = normalizeText(displayName);
    if (norm && seenNorm.has(norm)) return;
    if (norm) seenNorm.add(norm);
    foundById.set(canonicalId, displayName);
  });
  state.chestItems = [...foundById.values()].sort((a, b) => a.localeCompare(b, getLang()));
}

const MAX_SAVE_SIZE_BYTES = 50 * 1024 * 1024;
// las partidas de Stardew no tienen extensión (ej. Frijolito_392261765), por eso se rechazan extensiones conocidas
const DISALLOWED_SAVE_EXTS = new Set([
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'ico',
  'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
  'zip', 'rar', '7z', 'tar', 'gz', 'exe', 'msi', 'dll', 'bat', 'cmd', 'ps1', 'sh',
  'mp3', 'wav', 'ogg', 'mp4', 'mkv', 'avi', 'mov',
  'js', 'ts', 'json', 'html', 'htm', 'css', 'md', 'csv', 'txt', 'psd', 'ai'
]);

let lastSaveErrorKey = null;

function showSaveError(message, key = null) {
  const activeDict = typeof I18N_MESSAGES !== 'undefined' ? I18N_MESSAGES[getLang()] : null;
  lastSaveErrorKey = key || (activeDict
    ? Object.keys(activeDict).find((k) => k.startsWith('xmlErrors.') && activeDict[k] === message) || null
    : null);
  if (!saveFileError) return;
  saveFileError.textContent = message;
  saveFileError.hidden = false;
}

function clearSaveError() {
  lastSaveErrorKey = null;
  if (!saveFileError) return;
  saveFileError.textContent = '';
  saveFileError.hidden = true;
}

function refreshSaveError() {
  if (!saveFileError || saveFileError.hidden || !lastSaveErrorKey) return;
  saveFileError.textContent = t(lastSaveErrorKey);
}

function validateStardewSaveFile(file) {
  if (!file) return t('xmlErrors.noFile');
  if (file.size === 0) return t('xmlErrors.emptyFile');
  if (file.size > MAX_SAVE_SIZE_BYTES) {
    return t('xmlErrors.tooLarge');
  }

  const lowerName = file.name.trim().toLowerCase();
  if (lowerName === 'savegameinfo' || lowerName === 'savegameinfo_old') {
    return t('xmlErrors.saveGameInfoFile');
  }

  const dotIdx = lowerName.lastIndexOf('.');
  if (dotIdx > 0 && dotIdx < lowerName.length - 1) {
    const ext = lowerName.slice(dotIdx + 1);
    if (DISALLOWED_SAVE_EXTS.has(ext)) {
      return t('xmlErrors.invalidFileType');
    }
  }

  if (file.type && /^(image|audio|video)\//i.test(file.type)) {
    return t('xmlErrors.invalidFileType');
  }

  return null;
}

function parseAndValidateStardewSaveXml(rawText) {
  if (typeof rawText !== 'string') {
    return { error: t('xmlErrors.unreadableContent') };
  }
  // por si el XML trae BOM al inicio; \u0000 descarta binarios sin extensión
  const cleanText = rawText.replace(/^\uFEFF/, '').trim();
  if (!cleanText || cleanText.includes('\u0000') || !cleanText.startsWith('<')) {
    return { error: t('xmlErrors.invalidFileType') };
  }

  const parser = new DOMParser();
  const xml = parser.parseFromString(cleanText, 'application/xml');
  if (xml.querySelector('parsererror')) {
    return { error: t('xmlErrors.invalidXml') };
  }

  const root = xml.documentElement;
  if (!root) {
    return { error: t('xmlErrors.noSaveData') };
  }
  if (root.localName === 'Farmer') {
    return { error: t('xmlErrors.saveGameInfoRoot') };
  }
  if (root.localName !== 'SaveGame') {
    return { error: t('xmlErrors.invalidRoot') };
  }

  const playerNode = getXmlDirectChild(root, 'player');
  const farmNode = playerNode ? getXmlDirectChild(playerNode, 'farmName') : null;
  const seasonNode = getXmlDirectChild(root, 'currentSeason');
  const dayNode = getXmlDirectChild(root, 'dayOfMonth');
  const locationsNode = getXmlDirectChild(root, 'locations');
  const gameIdNode = getXmlDirectChild(root, 'uniqueIDForThisGame');
  const dayNum = parseXmlNumber(dayNode?.textContent);

  const seasonText = (seasonNode?.textContent || '').trim();
  if (
    !playerNode ||
    !farmNode?.textContent?.trim() ||
    !Object.hasOwn(SEASON_NAMES, seasonText) ||
    !Number.isInteger(dayNum) || dayNum < 1 || dayNum > 28 ||
    (!locationsNode && !gameIdNode)
  ) {
    return { error: t('xmlErrors.invalidStructure') };
  }

  return { xml, root, playerNode, farmNode, seasonNode, dayNode };
}
