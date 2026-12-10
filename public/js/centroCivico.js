// =============================================================================
// centroCivico.js — Progreso del Centro Cívico, filtros, cofres y ruta crítica
// =============================================================================

// Revisa si el jugador ya tiene el ítem (con la calidad mínima) en sus cofres/nevera,
// o suficiente oro en Fondos para los lotes de la Bóveda.
function getChestStockForCcItem(item) {
  if (!item || item.done) return null;
  if (item.isGold && item.goldCost !== null) {
    return state.budget >= item.goldCost
      ? { status: 'ready', label: 'Te alcanza' }
      : null;
  }
  if (!Array.isArray(state.availableItems) || state.availableItems.length === 0) return null;
  const minQ = item.minQuality || 0;
  const requiredQty = item.quantity || 1;
  let have = 0;
  state.availableItems.forEach((entry) => {
    if (entry.itemId === item.itemId && (entry.quality || 0) >= minQ) {
      have += entry.quantity || 0;
    }
  });
  if (have <= 0) return null;
  if (have >= requiredQty) {
    return { status: 'ready', label: `En cofres (x${have})` };
  }
  return { status: 'partial', label: `En cofres (${have}/${requiredQty})` };
}

function renderCcStockBadge(item, isBundleComplete = false) {
  if (isBundleComplete) return '';
  const stock = getChestStockForCcItem(item);
  if (!stock) return '';
  const cls = stock.status === 'ready' ? 'is-ready' : 'is-partial';
  return `<span class="cc-stock-badge ${cls}">${stock.label}</span>`;
}

// Un ítem se muestra en una estación si la incluye o si no tiene estación (cualquiera).
function ccMatchesSeason(item) {
  return item.seasons.length === 0 || item.seasons.includes(state.season);
}

// Texto de estaciones de un ítem para la lista completa.
function ccSeasonLabel(item) {
  if (item.seasons.length === 0 || item.seasons.length === 4) return 'Cualquier estación';
  return item.seasons.map((s) => SEASON_NAMES[s]).join('/');
}

// Progreso por lote: un lote queda completo con minRequired ítems hechos (o todos si es null).
function getBundleStats() {
  const stats = new Map();
  ccItems.forEach((item) => {
    if (!stats.has(item.bundleId)) {
      stats.set(item.bundleId, {
        room: item.room,
        roomName: item.roomName,
        roomReward: item.roomReward,
        minRequired: item.minRequired,
        total: 0,
        done: 0
      });
    }
    const s = stats.get(item.bundleId);
    s.total += 1;
    if (item.done) s.done += 1;
  });
  stats.forEach((s) => {
    s.required = s.minRequired === null ? s.total : Math.min(s.minRequired, s.total);
    s.complete = s.done >= s.required;
  });
  return stats;
}

const CC_LIST_INITIAL_COUNT = 6;
let ccShowAll = false;
let selectedCcDepId = null;

// =========================================
// 5. CENTRO COMUNITARIO
// =========================================
let seasonalFeedbackTimer = null;
let seasonalRerenderTimer = null;

function clearSeasonalFeedback() {
  clearTimeout(seasonalFeedbackTimer);
  seasonalFeedbackTimer = null;
  clearTimeout(seasonalRerenderTimer);
  seasonalRerenderTimer = null;
  const box = document.getElementById('seasonal-cc-feedback');
  if (box) {
    box.hidden = true;
    box.innerHTML = '';
  }
}

function showSeasonalFeedback(message, { undoItem = null, isUndo = false } = {}) {
  const box = document.getElementById('seasonal-cc-feedback');
  if (!box) return;

  clearTimeout(seasonalFeedbackTimer);
  box.classList.toggle('is-undo', isUndo);
  box.hidden = false;
  box.innerHTML = `
    <span>${escapeHtml(message)}</span>
    ${undoItem ? '<button type="button" class="seasonal-undo-btn" id="seasonal-undo-btn">Deshacer</button>' : ''}
  `;

  if (undoItem) {
    const undoBtn = document.getElementById('seasonal-undo-btn');
    if (undoBtn) {
      undoBtn.addEventListener('click', () => {
        clearTimeout(seasonalRerenderTimer);
        seasonalRerenderTimer = null;
        undoItem.done = false;
        renderCommunityCenter();
        scheduleFarmSync();
        showSeasonalFeedback(`Se desmarcó "${undoItem.name}".`, { isUndo: true });
      });
    }
  }

  seasonalFeedbackTimer = setTimeout(() => {
    box.hidden = true;
    box.innerHTML = '';
  }, isUndo ? 2500 : 4500);
}

let lastCcBundleSelectKey = '';

// Llena el selector de filtro por lote agrupado por sala (incluye "El extraviado" solo al 100%).
function syncCcBundleSelect(unlockedMissing) {
  const bundleSelect = document.getElementById('cc-bundle-select');
  if (!bundleSelect) return;

  const sourceItems = unlockedMissing ? [...ccItems, ...missingBundleItems] : ccItems;
  const roomOrder = unlockedMissing ? [...CC_AREA_ROOMS, ...CC_EXCLUDED_ROOMS] : [...CC_AREA_ROOMS];
  const byRoom = new Map();
  const seenBundles = new Set();

  sourceItems.forEach((item) => {
    if (seenBundles.has(item.bundleId)) return;
    seenBundles.add(item.bundleId);
    if (!byRoom.has(item.room)) {
      byRoom.set(item.room, { label: item.roomName || item.room, bundles: [] });
    }
    byRoom.get(item.room).bundles.push({ id: String(item.bundleId), name: item.bundle });
  });

  const cacheKey = `${unlockedMissing ? '1' : '0'}:${[...seenBundles].join(',')}`;
  if (cacheKey === lastCcBundleSelectKey) return;
  lastCcBundleSelectKey = cacheKey;

  const previous = bundleSelect.value || 'all';
  const groupsHtml = roomOrder
    .filter((room) => byRoom.has(room))
    .map((room) => {
      const group = byRoom.get(room);
      const opts = group.bundles
        .map((b) => `<option value="${b.id}">${b.name}</option>`)
        .join('');
      return `<optgroup label="${group.label}">${opts}</optgroup>`;
    })
    .join('');

  bundleSelect.innerHTML = `<option value="all">Todos los lotes</option>${groupsHtml}`;
  bundleSelect.value = previous !== 'all' && seenBundles.has(Number(previous)) ? previous : 'all';
}

function renderCommunityCenter() {
  const kpiProgress = document.getElementById('kpi-cc-progress');
  const kpiSub = document.getElementById('kpi-cc-sub');
  const globalBadge = document.getElementById('cc-global-badge');
  const summaryList = document.getElementById('seasonal-cc-list');
  const rewardsGrid = document.getElementById('cc-rewards-grid');
  const fullList = document.getElementById('full-cc-list');
  const fullListActions = document.getElementById('cc-list-actions');
  const filterSelect = document.getElementById('cc-filter-select');
  const bundleSelect = document.getElementById('cc-bundle-select');

  // Sin lotes (API caída o aún cargando): avisos en vez de mostrar números inventados.
  if (ccItems.length === 0) {
    const message = bundlesLoadFailed
      ? 'No se pudieron cargar los lotes del Centro Cívico. Revisa que el servidor esté funcionando.'
      : 'Cargando lotes del Centro Cívico...';
    if (kpiProgress) kpiProgress.textContent = '—';
    if (kpiSub) kpiSub.textContent = bundlesLoadFailed ? 'Sin datos del Centro Cívico' : 'Cargando...';
    if (globalBadge) globalBadge.textContent = '—';
    if (summaryList) summaryList.innerHTML = `<li><small>${message}</small></li>`;
    if (rewardsGrid) rewardsGrid.innerHTML = `<p class="dep-empty">${message}</p>`;
    if (fullList) fullList.innerHTML = `<li><small>${message}</small></li>`;
    if (fullListActions) {
      fullListActions.hidden = true;
      fullListActions.innerHTML = '';
    }
    return;
  }

  // Progreso global: lotes completos (respetando minRequired) sobre el total de lotes.
  const bundleStats = getBundleStats();
  const totalBundles = bundleStats.size;
  const completeBundles = [...bundleStats.values()].filter((s) => s.complete).length;
  const pct = Math.round((completeBundles / totalBundles) * 100);
  // "El extraviado" (Cine) solo se desbloquea al alcanzar el 100% del Centro Cívico.
  const unlockedMissing = missingBundleItems.length > 0 && completeBundles === totalBundles;
  const missingRequired = unlockedMissing
    ? (missingBundleItems[0].minRequired || missingBundleItems.length)
    : 0;
  const missingDoneCount = unlockedMissing
    ? missingBundleItems.filter((item) => item.done).length
    : 0;
  const isMissingDone = unlockedMissing && missingDoneCount >= missingRequired;

  if (kpiProgress) kpiProgress.textContent = `${pct}%`;
  if (kpiSub) kpiSub.textContent = `${completeBundles} de ${totalBundles} lotes completos`;
  if (globalBadge) globalBadge.textContent = `${pct}% Completado`;

  // Lista rápida estacional en Resumen: ítems pendientes que solo se consiguen en esta
  // estación (los de "cualquier estación" no corren peligro) y cuyo lote sigue incompleto.
  if (summaryList) {
    const seasonalItems = ccItems.filter((i) =>
      !i.done &&
      !bundleStats.get(i.bundleId).complete &&
      i.seasons.length > 0 && i.seasons.length < 4 &&
      i.seasons.includes(state.season)
    );
    summaryList.innerHTML = seasonalItems.length === 0
      ? '<li><small>Nada urgente en esta estación.</small></li>'
      : seasonalItems.slice(0, 5).map((item) => `
    <li class="${item.done ? 'completed' : ''}">
      <label>
        <input type="checkbox" data-cc-toggle="${item.id}" ${item.done ? 'checked' : ''}>
        <span class="item-info">
          <span class="cc-item-head"><strong>${item.name}</strong>${renderCcStockBadge(item)}</span>
          <small>${item.bundle} · ${item.note}</small>
        </span>
      </label>
    </li>
  `).join('');
  }

  // Barras por recompensa desbloqueable de cada sala (en el orden oficial de areasComplete).
  if (rewardsGrid) {
    // Aviso discreto si el <bundleData> de la partida difiere del vanilla.
    if (rewardsGrid.parentElement) {
      let notice = document.getElementById('cc-mods-notice');
      if (state.communityCenter?.modsDetected) {
        if (!notice) {
          notice = document.createElement('p');
          notice.id = 'cc-mods-notice';
          notice.className = 'save-help-warning';
          notice.style.marginBottom = '0.75rem';
          rewardsGrid.parentElement.insertBefore(notice, rewardsGrid);
        }
        notice.textContent = 'Esta partida usa lotes distintos a los estándar (por mods o lotes remezclados). Solo se muestran los ítems estándar, así que el progreso puede no ser exacto.';
      } else if (notice) {
        notice.remove();
      }
    }

    const rooms = {};
    CC_AREA_ROOMS.forEach((room) => {
      rooms[room] = { roomName: room, roomReward: room, total: 0, done: 0 };
    });
    bundleStats.forEach((s) => {
      if (!rooms[s.room]) rooms[s.room] = { roomName: s.roomName, roomReward: s.roomReward, total: 0, done: 0 };
      rooms[s.room].roomName = s.roomName;
      rooms[s.room].roomReward = s.roomReward;
      rooms[s.room].total += 1;
      if (s.complete) rooms[s.room].done += 1;
    });

    // Cada tarjeta muestra la recompensa desbloqueable y el nombre de la sala desde la API.
    const cards = Object.entries(rooms)
      .filter(([, stats]) => stats.total > 0)
      .map(([, stats]) => {
        const rPct = Math.round((stats.done / stats.total) * 100);
        return `
      <div class="inv-slot reward-card">
        <div class="reward-head">
          <span>${stats.roomReward}</span>
          <span>${rPct}% (${stats.done}/${stats.total})</span>
        </div>
        <small>${stats.roomName}</small>
        <div class="progress-track">
          <div class="progress-fill" style="width: ${rPct}%"></div>
        </div>
      </div>
    `;
      });

    // Al completar el 100% del Centro Cívico aparece la 7.ª tarjeta: Cine (MercaJoja abandonado).
    if (unlockedMissing) {
      const shownDone = Math.min(missingDoneCount, missingRequired);
      const mPct = Math.round((shownDone / missingRequired) * 100);
      cards.push(`
      <div class="inv-slot reward-card">
        <div class="reward-head">
          <span>${missingBundleItems[0].roomReward}</span>
          <span>${mPct}% (${shownDone}/${missingRequired})</span>
        </div>
        <small>${missingBundleItems[0].roomName}</small>
        <div class="progress-track">
          <div class="progress-fill" style="width: ${mPct}%"></div>
        </div>
      </div>
    `);
    }

    rewardsGrid.innerHTML = cards.join('');
  }

  syncCcBundleSelect(unlockedMissing);

  // Lista completa filtrable por lote y estación/estado (acortada con botón "Ver más" / "Ver menos")
  if (fullList) {
    const filter = filterSelect ? filterSelect.value : 'all';
    const selectedBundle = bundleSelect ? bundleSelect.value : 'all';
    const sourceItems = unlockedMissing ? [...ccItems, ...missingBundleItems] : ccItems;
    const isItemBundleDone = (item) =>
      bundleStats.has(item.bundleId) ? Boolean(bundleStats.get(item.bundleId).complete) : isMissingDone;
    const filtered = sourceItems.filter((item) => {
      if (selectedBundle !== 'all' && String(item.bundleId) !== selectedBundle) return false;
      if (filter === 'current') return ccMatchesSeason(item);
      if (filter === 'pending') return !item.done && !isItemBundleDone(item);
      return true;
    });

    // Muestra primero los pendientes y desplaza al final los ítems ya marcados.
    const itemSortRank = (item) => {
      if (item.done) return 2;
      if (isItemBundleDone(item)) return 1;
      return 0;
    };
    filtered.sort((a, b) => itemSortRank(a) - itemSortRank(b));

    if (filtered.length === 0) {
      fullList.innerHTML = '<li><small>No hay ítems para este filtro.</small></li>';
      if (fullListActions) {
        fullListActions.hidden = true;
        fullListActions.innerHTML = '';
      }
    } else {
      const showAllForSelection = ccShowAll || selectedBundle !== 'all';
      const visibleItems = showAllForSelection ? filtered : filtered.slice(0, CC_LIST_INITIAL_COUNT);
      // Bloquea las casillas de ítems que ya venían entregados en la partida cargada;
      // los ítems pendientes que marques a mano siguen pudiendo desmarcarse.
      fullList.innerHTML = visibleItems.map((item) => {
        const isLocked = state.saveLoaded && item.lockedFromSave;
        const isBundleDone = isItemBundleDone(item);
        const classes = [
          item.done ? 'completed' : '',
          isLocked ? 'is-locked-save' : '',
          item.id === selectedCcDepId ? 'is-selected' : ''
        ].filter(Boolean).join(' ');
        return `
    <li class="${classes}" data-cc-row="${item.id}">
      <label ${isLocked ? 'title="Ya entregado en tu partida"' : ''}>
        <input type="checkbox" data-cc-toggle="${item.id}" ${item.done ? 'checked' : ''} ${isLocked ? 'disabled' : ''}>
        <span class="item-info">
          <span class="cc-item-head"><strong>${item.name} (${ccSeasonLabel(item)})</strong>${renderCcStockBadge(item, isBundleDone)}</span>
          <small>${item.bundle} · ${item.note}</small>
        </span>
      </label>
      <button type="button" class="btn-mini" data-cc-dep="${item.id}">Ver ruta</button>
    </li>
  `;
      }).join('');

      if (fullListActions) {
        if (selectedBundle === 'all' && filtered.length > CC_LIST_INITIAL_COUNT) {
          const remaining = filtered.length - CC_LIST_INITIAL_COUNT;
          fullListActions.hidden = false;
          fullListActions.innerHTML = `<button type="button" class="wood-btn" id="cc-toggle-more-btn">${ccShowAll ? 'Ver menos' : `Ver más (${remaining} restantes)`}</button>`;
          document.getElementById('cc-toggle-more-btn').addEventListener('click', () => {
            ccShowAll = !ccShowAll;
            renderCommunityCenter();
          });
        } else {
          fullListActions.hidden = true;
          fullListActions.innerHTML = '';
        }
      }
    }
  }

  const allCcRows = getAllCcRows();
  document.querySelectorAll('[data-cc-toggle]').forEach((cb) => {
    cb.addEventListener('change', () => {
      const target = allCcRows.find((i) => i.id === cb.dataset.ccToggle);
      if (!target) return;
      if (state.saveLoaded && target.lockedFromSave) {
        cb.checked = true;
        return;
      }

      const isFromSeasonal = Boolean(cb.closest('#seasonal-cc-list'));
      const wasBundleComplete = getBundleStats().get(target.bundleId)?.complete;
      target.done = cb.checked;
      scheduleFarmSync();

      if (isFromSeasonal && target.done) {
        const isBundleNowComplete = !wasBundleComplete && getBundleStats().get(target.bundleId)?.complete;
        const msg = isBundleNowComplete
          ? `✓ ${target.name} obtenido · ¡Lote "${target.bundle}" completado!`
          : `✓ ${target.name} marcado como obtenido`;

        showSeasonalFeedback(msg, { undoItem: target });

        const li = cb.closest('li');
        if (li) {
          cb.disabled = true;
          li.classList.add('is-obtained');
          if (!li.querySelector('.obtained-badge')) {
            const badge = document.createElement('span');
            badge.className = 'obtained-badge';
            badge.textContent = '¡Obtenido!';
            li.appendChild(badge);
          }
        }

        clearTimeout(seasonalRerenderTimer);
        seasonalRerenderTimer = setTimeout(() => {
          seasonalRerenderTimer = null;
          renderCommunityCenter();
        }, 380);
        return;
      }

      renderCommunityCenter();
    });
  });

  document.querySelectorAll('[data-cc-dep]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = allCcRows.find((i) => i.id === btn.dataset.ccDep);
      const viewer = document.getElementById('dependency-viewer');
      if (!target || !viewer) return;
      // Resalta el ítem seleccionado y desplaza la vista hasta el Árbol de Dependencias.
      selectedCcDepId = target.id;
      document.querySelectorAll('li[data-cc-row]').forEach((li) => {
        li.classList.toggle('is-selected', li.dataset.ccRow === selectedCcDepId);
      });
      viewer.innerHTML = `
        <h3 class="dep-title">${target.name} (${target.reward})</h3>
        ${target.deps.length === 0
          ? '<p class="dep-empty">Todavía no hay una ruta escrita para este ítem.</p>'
          : `<ol class="dep-steps">${target.deps.map((step) => `<li>${step}</li>`).join('')}</ol>`}
      `;
      const depPanel = viewer.closest('.inv-panel') || viewer;
      if (typeof depPanel.scrollIntoView === 'function') {
        depPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });
}

document.getElementById('cc-filter-select').addEventListener('change', () => {
  ccShowAll = false;
  renderCommunityCenter();
});

const ccBundleSelect = document.getElementById('cc-bundle-select');
if (ccBundleSelect) {
  ccBundleSelect.addEventListener('change', () => {
    ccShowAll = false;
    renderCommunityCenter();
  });
}
