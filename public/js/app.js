// =============================================================================
// app.js — Punto de entrada, navegación por pestañas, HUD, habilidades y arranque
// =============================================================================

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
      // Limpia los cultivos de ejemplo del modo libre para no mezclarlos con la partida real.
      state.activeCropsBySeason = createEmptyActiveCrops();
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
