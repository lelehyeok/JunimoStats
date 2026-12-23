const editionSelect = document.getElementById('edition-select');

function pruneInvalidSimulatedCrops() {
  if (!Array.isArray(cropsCatalog) || cropsCatalog.length === 0) return;
  const validIds = new Set(cropsCatalog.map((c) => String(c.id)));
  ['spring', 'summer', 'fall', 'winter'].forEach((season) => {
    const list = state.activeCropsBySeason?.[season];
    if (!Array.isArray(list)) return;
    state.activeCropsBySeason[season] = list.filter(
      (c) => c && validIds.has(String(c.id))
    );
  });
}

async function applyEditionChange(nextEdition) {
  if (state.saveLoaded) {
    if (editionSelect) editionSelect.value = state.edition;
    return;
  }
  const target = nextEdition === 'sve' ? 'sve' : 'vanilla';
  const result = await loadEditionCatalogs(target, target);
  if (result?.stale || state.saveLoaded) return;
  handleEditionCatalogLoadFailures(result);
  catalogsLoaded = true;
  if (editionSelect) editionSelect.value = state.edition;
  pruneInvalidSimulatedCrops();
  if (villagers.length > 0 && Array.isArray(state.chestItems)) {
    // depura etiquetas exclusivas de SVE al cambiar a Vanilla en modo libre
    state.chestItems = state.chestItems.filter((item) => resolveGiftInput(item) !== null);
  }
  clearSeasonalFeedback();
  clearDependencyViewer();
  const ccBundleSelectEl = document.getElementById('cc-bundle-select');
  if (ccBundleSelectEl && ccBundleSelectEl.value !== 'all') {
    const stillExists = ccItems.some((item) => String(item.bundleId) === String(ccBundleSelectEl.value));
    if (!stillExists) ccBundleSelectEl.value = 'all';
  }
  populateVillagerSelect();
  fillHeartsFromSave();
  syncAllViews();
}

if (editionSelect) {
  editionSelect.addEventListener('change', (e) => {
    applyEditionChange(e.target.value);
  });
}

let saveImportInFlightCount = 0;

function setHudLocked(locked) {
  const isLocked = Boolean(locked);
  state.saveLoaded = isLocked;
  const lockHint = isLocked ? t('hud.lockedHint') : '';

  [budgetInput, dayInput, seasonSelect, weatherSelect, editionSelect].forEach((el) => {
    if (!el) return;
    el.disabled = el === editionSelect ? isEditionSelectLocked() : isLocked;
    el.title = lockHint;
  });

  const calcCurrentHeartsEl = document.getElementById('calc-current-hearts');
  if (calcCurrentHeartsEl) {
    calcCurrentHeartsEl.disabled = isLocked;
    calcCurrentHeartsEl.title = isLocked
      ? t('rel.lockedHeartsTitle')
      : '';
  }
  const calcFriendshipBookEl = document.getElementById('calc-friendship-book');
  if (calcFriendshipBookEl) {
    calcFriendshipBookEl.disabled = isLocked;
    calcFriendshipBookEl.title = isLocked
      ? t('rel.lockedBookTitle')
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
    if (!window.confirm(t('hud.confirmReset'))) return;
    await resetToFreeMode();
  });
}

function switchTab(tabId) {
  document.querySelectorAll('.stardew-tab').forEach((btn) => {
    const isActive = btn.dataset.tab === tabId;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', String(isActive));
    btn.setAttribute('tabindex', isActive ? '0' : '-1');
  });
  document.querySelectorAll('.tab-view').forEach((view) => {
    view.classList.toggle('active', view.id === `view-${tabId}`);
  });
  // el canvas mide 0px mientras Resumen está oculto; al volver se redibuja
  if (tabId === 'resumen') {
    drawScatterChart();
  }
}

const mainTabs = [...document.querySelectorAll('.stardew-tab')];
mainTabs.forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

const mainTabList = document.querySelector('.tab-nav');
if (mainTabList && mainTabs.length > 0) {
  mainTabList.addEventListener('keydown', (event) => {
    const currentIdx = mainTabs.findIndex((btn) => btn.classList.contains('active'));
    if (currentIdx === -1) return;
    let nextIdx = null;
    if (event.key === 'ArrowRight') nextIdx = (currentIdx + 1) % mainTabs.length;
    else if (event.key === 'ArrowLeft') nextIdx = (currentIdx - 1 + mainTabs.length) % mainTabs.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = mainTabs.length - 1;
    if (nextIdx === null) return;
    event.preventDefault();
    switchTab(mainTabs[nextIdx].dataset.tab);
    mainTabs[nextIdx].focus?.();
  });
}

document.getElementById('goto-cc-btn').addEventListener('click', () => switchTab('centro-civico'));
document.getElementById('goto-rel-btn').addEventListener('click', () => switchTab('relaciones'));

document.querySelectorAll('.copy-save-path-btn').forEach((btn) => {
  let resetTimer = null;
  btn.addEventListener('click', async () => {
    const pathElement = btn.closest('.save-path-box')?.querySelector('code');
    if (!pathElement) return;
    try {
      await navigator.clipboard.writeText(pathElement.textContent);
      btn.textContent = t('saveHelp.copied');
    } catch {
      // fallback si el navegador bloquea clipboard: deja el texto seleccionado
      const range = document.createRange();
      range.selectNodeContents(pathElement);
      const selection = window.getSelection?.();
      if (selection) {
        selection.removeAllRanges();
        selection.addRange(range);
      }
      btn.textContent = t('saveHelp.copyFallback');
    }
    clearTimeout(resetTimer);
    resetTimer = setTimeout(() => { btn.textContent = t('saveHelp.copyPath'); }, 2000);
  });
});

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
    showSaveError(t('xmlErrors.fileReadError'), 'xmlErrors.fileReadError');
    e.target.value = '';
  };
  reader.onload = async () => {
    let sessionAtStart = null;
    saveImportInFlightCount += 1;
    syncEditionSelectDisabled();
    try {
      const parsed = parseAndValidateStardewSaveXml(reader.result);
      if (parsed.error) {
        showSaveError(parsed.error);
        return;
      }

      const { xml, root, playerNode, farmNode, seasonNode, dayNode } = parsed;
      const moneyNode = getXmlDirectChild(playerNode, 'money');

      abortInFlightPut();
      clearTimeout(farmSyncTimer);
      farmSyncTimer = null;
      farmSaveInFlight = false;
      farmSyncPending = false;
      farmSessionVersion += 1;
      sessionAtStart = farmSessionVersion;
      clearSeasonalFeedback();
      clearDependencyViewer();
      clearSaveError();

      const isSve = detectSveFromSave(xml);
      const detectedEdition = isSve ? 'sve' : 'vanilla';
      const ccSave = parseCommunityCenterSave(xml);
      let detectedBundleVariant = detectedEdition;
      let resolvedModsDetected = false;
      let hasRequiredRefs = true;

      if (ccSave && getCcSaveBundleKeys(ccSave).length > 0) {
        const bundlePromises = [fetchBundlesRaw('vanilla')];
        if (isSve) {
          bundlePromises.push(fetchBundlesRaw('sve'), fetchBundlesRaw('sve-hard'));
        }
        const bundleResults = await Promise.allSettled(bundlePromises);
        if (sessionAtStart !== farmSessionVersion) return;

        const vanillaRef = bundleResults[0]?.status === 'fulfilled' ? bundleResults[0].value : null;
        const sveRef = isSve && bundleResults[1]?.status === 'fulfilled' ? bundleResults[1].value : null;
        const sveHardRef = isSve && bundleResults[2]?.status === 'fulfilled' ? bundleResults[2].value : null;

        hasRequiredRefs = isSve ? Boolean(vanillaRef && sveRef && sveHardRef) : Boolean(vanillaRef);
        const resolved = resolveBundleVariantFromSave(ccSave, {
          vanilla: vanillaRef,
          sve: sveRef,
          sveHard: sveHardRef,
          edition: detectedEdition
        });
        if (!resolved.modsDetected) {
          // coincidió con un catálogo conocido aunque alguna referencia secundaria haya fallado
          detectedBundleVariant = resolved.bundleVariant;
          resolvedModsDetected = false;
        } else if (hasRequiredRefs) {
          detectedBundleVariant = resolved.bundleVariant;
          resolvedModsDetected = true;
        }
      }

      const loadRes = await loadEditionCatalogs(detectedEdition, detectedBundleVariant);
      if (sessionAtStart !== farmSessionVersion) return;
      if (loadRes?.stale) return;
      handleEditionCatalogLoadFailures(loadRes);
      catalogsLoaded = true;

      state.farmToken = null;
      state.edition = detectedEdition;
      state.bundleVariant = detectedBundleVariant;
      if (editionSelect) editionSelect.value = detectedEdition;

      setImportedFarmHeader(file.name, farmNode?.textContent?.trim() || '');
      const parsedMoney = moneyNode ? parseXmlNumber(moneyNode.textContent) : NaN;
      if (Number.isFinite(parsedMoney)) {
        state.budget = parsedMoney;
        budgetInput.value = state.budget;
      }
      const seasonText = (seasonNode?.textContent || '').trim();
      if (Object.hasOwn(SEASON_NAMES, seasonText)) {
        state.season = seasonText;
        seasonSelect.value = state.season;
      }
      const parsedDay = dayNode ? parseXmlNumber(dayNode.textContent) : NaN;
      if (Number.isFinite(parsedDay)) {
        state.day = Math.min(28, Math.max(1, parsedDay));
        dayInput.value = state.day;
      }
      const isRainingNode = getXmlDirectChild(root, 'isRaining');
      const isLightningNode = getXmlDirectChild(root, 'isLightning');
      const rainyFromSave =
        isRainingNode?.textContent?.trim() === 'true' ||
        isLightningNode?.textContent?.trim() === 'true';
      state.weather = rainyFromSave ? 'rainy' : 'sunny';
      if (weatherSelect) weatherSelect.value = state.weather;
      // amistad del XML con recorrido directo (sin querySelectorAll sobre 7+ MB); tolera NPCs incompletos de mods
      const friendshipNode = getXmlDirectChild(playerNode, 'friendshipData');
      const friendshipEntries = [];
      if (friendshipNode && friendshipNode.children) {
        for (const item of friendshipNode.children) {
          if (item.tagName !== 'item') continue;
          const key = getXmlDirectChild(getXmlDirectChild(item, 'key'), 'string')?.textContent?.trim();
          if (!key) continue;
          const friendshipObj = getXmlDirectChild(getXmlDirectChild(item, 'value'), 'Friendship');
          const rawPoints = parseXmlNumber(getXmlDirectChild(friendshipObj, 'Points')?.textContent);
          friendshipEntries.push([
            key,
            {
              points: Number.isFinite(rawPoints) ? Math.max(0, Math.floor(rawPoints)) : 0,
              status: getXmlDirectChild(friendshipObj, 'Status')?.textContent?.trim() || null
            }
          ]);
        }
      }
      state.metVillagers = friendshipNode ? new Set(friendshipEntries.map(([key]) => key)) : null;
      state.friendship = friendshipNode ? Object.fromEntries(friendshipEntries) : null;
      state.communityCenter = ccSave;
      applyCommunityCenterFromSave();
      if (state.communityCenter && (!hasRequiredRefs || loadRes?.bundlesRes?.value === false)) {
        state.communityCenter.modsDetected = resolvedModsDetected;
      }
      const savedSkills = parsePlayerSkillsSave(xml);
      if (savedSkills) {
        state.skills = savedSkills.skills;
        state.skillLevels = savedSkills.skillLevels;
      }
      state.availableItems = parseAvailableItemsSave(xml, { allowSve: isSve });
      syncChestGiftTagsFromSave();
      state.hasFriendshipBook = parseFriendshipBookSave(xml);
      const bookCheckbox = document.getElementById('calc-friendship-book');
      if (bookCheckbox) bookCheckbox.checked = state.hasFriendshipBook;
      // limpia los cultivos de ejemplo del modo libre para no guardarlos en la partida real
      state.activeCropsBySeason = createEmptyActiveCrops();
      pruneInvalidSimulatedCrops();
      state.farmMeta = {
        gameId: getXmlDirectChild(root, 'uniqueIDForThisGame')?.textContent?.trim() || null,
        farmName: farmNode?.textContent?.trim() || file.name,
        playerName: getXmlDirectChild(playerNode, 'name')?.textContent?.trim() || '',
        gameVersion: getXmlDirectChild(playerNode, 'gameVersion')?.textContent?.trim() || null,
        year: Math.max(1, Math.floor(parseXmlNumber(getXmlDirectChild(root, 'year')?.textContent) || 1))
      };
      setHudLocked(true);
      populateVillagerSelect();
      fillHeartsFromSave();
      syncAllViews();
      saveCurrentFarmToApi({ isImport: true });
    } catch {
      if (sessionAtStart === null || sessionAtStart === farmSessionVersion) {
        showSaveError(t('xmlErrors.processError'), 'xmlErrors.processError');
      }
    } finally {
      saveImportInFlightCount = Math.max(0, saveImportInFlightCount - 1);
      syncEditionSelectDisabled();
      // limpia el input para poder volver a elegir el mismo archivo, salvo si una sesión nueva ya eligió otro
      if (sessionAtStart === null || sessionAtStart === farmSessionVersion) {
        e.target.value = '';
      }
    }
  };
  reader.readAsText(file);
});

function syncAllViews() {
  document.body.setAttribute('data-season', state.season);
  const label = getSeasonName(state.season);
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
    state.fertilizer = isValidFertilizer(e.target.value) ? e.target.value : 'none';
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
    if (selected.lv5 === branch.lv5.id) names.push(getProfName(branch.lv5));
    branch.lv10.forEach((p10) => {
      if (selected.lv10 === p10.id) names.push(getProfName(p10));
    });
  });
  return names.length ? names.join(' + ') : t('skills.noProfession');
}

function renderSkillDropdowns() {
  const container = document.getElementById('skills-grid');
  if (!container) return;

  container.innerHTML = SKILLS_TREE.map((skill) => {
    const selected = state.skills[skill.key];
    const isOpen = openSkillKey === skill.key;

    const branchesHtml = skill.branches.map((branch) => {
      const lv5Checked = selected.lv5 === branch.lv5.id;
      const lv5Name = getProfName(branch.lv5);
      const lv5Desc = getProfDesc(branch.lv5);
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
              <strong>${escapeHtml(getProfName(p10))}</strong>
              <small>${escapeHtml(getProfDesc(p10))}</small>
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
              <strong>${escapeHtml(lv5Name)}</strong>
              <small>${escapeHtml(lv5Desc)}</small>
            </span>
          </label>
          <div class="prof-lv10-group">
            ${lv10Html}
          </div>
        </div>
      `;
    }).join('');

    
    const rawLevel = state.skillLevels ? Number(state.skillLevels[skill.key]) : NaN;
    const levelTag = Number.isFinite(rawLevel)
      ? ` (${t('skills.levelTag', { level: Math.min(10, Math.max(0, Math.floor(rawLevel))) })})`
      : '';
    const isLocked = state.saveLoaded;
    const skillLabel = getSkillLabel(skill);
    const lockedTitle = t('skills.lockedTitle');
    return `
      <div class="skill-dropdown ${!isLocked && isOpen ? 'open' : ''} ${isLocked ? 'is-locked' : ''}" data-dropdown="${skill.key}">
        <button
          type="button"
          class="skill-trigger"
          data-toggle-skill="${skill.key}"
          aria-expanded="${!isLocked && isOpen}"
          ${isLocked ? `disabled title="${escapeHtml(lockedTitle)}"` : ''}
        >
          <span class="skill-trigger-head">
            <span class="skill-label-wrap">
              <img class="skill-icon" src="${skill.icon}" alt="">
              <span>${escapeHtml(skillLabel)}${escapeHtml(levelTag)}</span>
            </span>
            ${isLocked ? '' : '<span class="skill-caret" aria-hidden="true">v</span>'}
          </span>
          <span class="skill-summary">${escapeHtml(getSkillSummaryText(skill))}</span>
        </button>
        ${isLocked ? '' : `<div class="skill-menu">${branchesHtml}</div>`}
      </div>
    `;
  }).join('');

  container.querySelectorAll('[data-toggle-skill]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (state.saveLoaded) return;
      const key = btn.dataset.toggleSkill;
      openSkillKey = openSkillKey === key ? null : key;
      renderSkillDropdowns();
      container.querySelector(`[data-toggle-skill="${key}"]`)?.focus?.();
    });
  });

  // evita que el clic burbujee al cierre global en document
  container.querySelectorAll('.skill-menu').forEach((menu) => {
    menu.addEventListener('click', (e) => e.stopPropagation());
  });

  container.querySelectorAll('input[type="checkbox"][data-skill]').forEach((cb) => {
    cb.addEventListener('change', () => {
      const { skill, tier, prof } = cb.dataset;
      const current = state.skills[skill];

      if (tier === 'lv5') {
        if (cb.checked) {
          current.lv5 = prof;
          current.lv10 = null; // cambió de rama: reinicia lv10
        } else {
          current.lv5 = null;
          current.lv10 = null; // sin lv5 no puede quedar lv10
        }
      } else if (tier === 'lv10') {
        current.lv10 = cb.checked ? prof : null;
      }

      renderSkillDropdowns();
      container.querySelector(`input[data-skill="${skill}"][data-prof="${prof}"]`)?.focus?.();
      if (skill === 'farming') {
        renderEconomyTable();
        drawScatterChart();
      }
      scheduleFarmSync();
    });
  });
}

document.addEventListener('click', () => {
  if (openSkillKey !== null) {
    openSkillKey = null;
    renderSkillDropdowns();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && openSkillKey !== null) {
    const skillsGrid = document.getElementById('skills-grid');
    const hadFocusInside = Boolean(skillsGrid?.contains?.(document.activeElement));
    const closedKey = openSkillKey;
    openSkillKey = null;
    renderSkillDropdowns();
    if (hadFocusInside) {
      skillsGrid?.querySelector(`[data-toggle-skill="${closedKey}"]`)?.focus?.();
    }
  }
});

processSelectSummary.addEventListener('change', (e) => syncProcessSelect(e.target.value));
processSelectEcon.addEventListener('change', (e) => syncProcessSelect(e.target.value));

// =====================================
// Ventana "Donde está mi partida?"
// =====================================
const openSaveHelpBtn = document.getElementById('open-save-help-btn');
const closeSaveHelpBtn = document.getElementById('close-save-help-btn');
const saveHelpModal = document.getElementById('save-help-modal');

if (openSaveHelpBtn && closeSaveHelpBtn && saveHelpModal) {
  const saveHelpTabList = saveHelpModal.querySelector('.save-help-tabs');
  const saveHelpTabs = [...saveHelpModal.querySelectorAll('.save-help-tab')];
  const saveHelpPanels = [...saveHelpModal.querySelectorAll('[data-os-panel]')];

  const detectUserOs = () => {
    const ua = typeof navigator !== 'undefined' ? (navigator.userAgent || '') : '';
    const touchPoints = typeof navigator !== 'undefined' ? (navigator.maxTouchPoints || 0) : 0;
    if (/Android/i.test(ua)) return 'android';
    if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && touchPoints > 1)) return 'ios';
    if (/Macintosh|Mac OS|Linux/i.test(ua)) return 'mac';
    return 'windows';
  };

  const setSaveHelpOs = (os) => {
    const targetOs = saveHelpTabs.some((tab) => tab.dataset.os === os) ? os : 'windows';
    saveHelpTabs.forEach((tab) => {
      const isSelected = tab.dataset.os === targetOs;
      tab.classList.toggle('active', isSelected);
      tab.setAttribute('aria-selected', String(isSelected));
      tab.setAttribute('tabindex', isSelected ? '0' : '-1');
    });
    saveHelpPanels.forEach((panel) => {
      panel.hidden = panel.dataset.osPanel !== targetOs;
    });
  };

  saveHelpTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      setSaveHelpOs(tab.dataset.os);
    });
  });

  if (saveHelpTabList && saveHelpTabs.length > 0) {
    saveHelpTabList.addEventListener('keydown', (event) => {
      const currentIdx = saveHelpTabs.findIndex((tab) => tab.classList.contains('active'));
      if (currentIdx === -1) return;
      let nextIdx = null;
      if (event.key === 'ArrowRight') nextIdx = (currentIdx + 1) % saveHelpTabs.length;
      else if (event.key === 'ArrowLeft') nextIdx = (currentIdx - 1 + saveHelpTabs.length) % saveHelpTabs.length;
      else if (event.key === 'Home') nextIdx = 0;
      else if (event.key === 'End') nextIdx = saveHelpTabs.length - 1;
      if (nextIdx === null) return;
      event.preventDefault();
      setSaveHelpOs(saveHelpTabs[nextIdx].dataset.os);
      saveHelpTabs[nextIdx].focus?.();
    });
  }

  openSaveHelpBtn.addEventListener('click', () => {
    setSaveHelpOs(detectUserOs());
    saveHelpModal.showModal();
  });

  closeSaveHelpBtn.addEventListener('click', () => {
    saveHelpModal.close();
  });

  saveHelpModal.addEventListener('click', (event) => {
    if (event.target === saveHelpModal) {
      saveHelpModal.close();
    }
  });
}

let catalogsLoaded = false;

function refreshInitialSeasonLabels() {
  const seasonLabel = getSeasonName(state.season);
  const seasonBadge = document.getElementById('season-badge');
  if (seasonBadge) seasonBadge.textContent = seasonLabel;
  document.querySelectorAll('.current-season-label').forEach((el) => {
    el.textContent = seasonLabel;
  });
  const econSeasonPill = document.getElementById('econ-season-pill');
  if (econSeasonPill) econSeasonPill.textContent = t('econ.seasonPillOnly', { season: seasonLabel });
  const daysLeftBadge = document.getElementById('days-left-badge');
  if (daysLeftBadge) {
    const daysLeft = 28 - state.day;
    daysLeftBadge.textContent = daysLeft === 1
      ? t('econ.daysLeftOne', { season: seasonLabel })
      : t('econ.daysLeftMany', { days: daysLeft, season: seasonLabel });
  }
}

function applyLanguageChange(lang) {
  const nextLang = setLang(lang);
  const langSelect = document.getElementById('lang-select');
  if (langSelect) {
    langSelect.value = nextLang;
  }

  applyStaticTranslations();
  refreshSaveError();
  refreshLocalizedCatalogViews();
  populateVillagerSelect();
  refreshFarmHeaderLabels();
  setHudLocked(state.saveLoaded);
  if (!catalogsLoaded) {
    refreshInitialSeasonLabels();
    return;
  }
  fillHeartsFromSave();
  syncAllViews();
  renderDependencyViewer();
}

const langSelect = document.getElementById('lang-select');
if (langSelect) {
  langSelect.value = getLang();
  langSelect.addEventListener('change', (e) => {
    applyLanguageChange(e.target.value);
  });
}

applyStaticTranslations();
refreshFarmHeaderLabels();
refreshInitialSeasonLabels();

renderSkillDropdowns();
const bootSession = farmSessionVersion;
const bootSeq = catalogLoadSeq;
const hasBootSavedToken = Boolean(readFarmStorage().currentToken);
if (hasBootSavedToken) {
  farmLoadInFlight = true;
  syncEditionSelectDisabled();
}
// allSettled en vez de all para que si falla un catálogo sigan cargando los otros dos
Promise.allSettled([
  loadCrops(state.edition, bootSeq),
  loadVillagers(state.edition, bootSeq),
  loadBundles(state.bundleVariant, bootSeq)
]).then(async ([cropsRes, villagersRes]) => {
  try {
    catalogsLoaded = true;
    if (bootSeq === catalogLoadSeq) {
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
    }

    if (bootSession === farmSessionVersion && !state.saveLoaded) {
      await loadSavedFarm();
    }
    syncAllViews();
  } finally {
    if (hasBootSavedToken && farmLoadInFlight) {
      farmLoadInFlight = false;
      syncEditionSelectDisabled();
    }
  }
});
