// pre-indexa cofres por itemId -> Map<calidad, cantidad> para O(1) por fila del Centro Cívico
function buildAvailableItemsIndex() {
  const index = new Map();
  if (!Array.isArray(state.availableItems) || state.availableItems.length === 0) return index;
  state.availableItems.forEach((entry) => {
    const id = entry?.itemId;
    const qty = entry?.quantity || 0;
    if (!id || qty <= 0) return;
    const q = entry.quality || 0;
    let byQuality = index.get(id);
    if (!byQuality) {
      byQuality = new Map();
      index.set(id, byQuality);
    }
    byQuality.set(q, (byQuality.get(q) || 0) + qty);
  });
  return index;
}

function getChestStockForCcItem(item, stockIndex = null) {
  if (!item || item.done) return null;
  if (item.isGold && item.goldCost !== null) {
    return state.budget >= item.goldCost
      ? { status: 'ready', label: t('cc.canAfford') }
      : null;
  }
  const index = stockIndex || buildAvailableItemsIndex();
  const byQuality = index.get(item.itemId);
  if (!byQuality || byQuality.size === 0) return null;

  const minQ = item.minQuality || 0;
  const requiredQty = item.quantity || 1;
  // en Stardew 1.6 las ranuras con quantity > 1 exigen un solo stack de la misma calidad (>= minQuality)
  let have = 0;
  byQuality.forEach((qty, q) => {
    if (q < minQ) return;
    if (requiredQty > 1) {
      if (qty > have) have = qty;
    } else {
      have += qty;
    }
  });
  if (have <= 0) return null;
  if (have >= requiredQty) {
    return { status: 'ready', label: t('cc.inChestsReady', { count: have }) };
  }
  return { status: 'partial', label: t('cc.inChestsPartial', { have, required: requiredQty }) };
}

function renderCcStockBadge(item, isBundleComplete = false, stockIndex = null) {
  if (isBundleComplete) return '';
  const stock = getChestStockForCcItem(item, stockIndex);
  if (!stock) return '';
  const cls = stock.status === 'ready' ? 'is-ready' : 'is-partial';
  return `<span class="cc-stock-badge ${cls}">${escapeHtml(stock.label)}</span>`;
}

function ccMatchesSeason(item) {
  return item.seasons.length === 0 || item.seasons.includes(state.season);
}

function ccSeasonLabel(item) {
  if (item.seasons.length === 0 || item.seasons.length === 4) return t('cc.anySeason');
  return item.seasons.map((s) => getSeasonName(s)).join('/');
}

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

function clearDependencyViewer() {
  selectedCcDepId = null;
  document.querySelectorAll('li[data-cc-row].is-selected').forEach((li) => {
    li.classList.remove('is-selected');
  });
  const viewer = document.getElementById('dependency-viewer');
  if (viewer) {
    viewer.innerHTML = `<p class="dep-empty">${escapeHtml(t('cc.depEmpty'))}</p>`;
  }
  const clearBtn = document.getElementById('clear-dep-btn');
  if (clearBtn) {
    clearBtn.hidden = true;
  }
}

function renderDependencyViewer(itemId = null, { scroll = false } = {}) {
  const viewer = document.getElementById('dependency-viewer');
  if (!viewer) return;

  const targetId = itemId || selectedCcDepId;
  if (!targetId) {
    selectedCcDepId = null;
    viewer.innerHTML = `<p class="dep-empty">${escapeHtml(t('cc.depEmpty'))}</p>`;
    const clearBtn = document.getElementById('clear-dep-btn');
    if (clearBtn) clearBtn.hidden = true;
    return;
  }

  const allRows = getAllCcRows();
  const target = allRows.find((i) => i.id === targetId);
  if (!target) {
    if (allRows.length > 0) clearDependencyViewer();
    return;
  }

  // Resalta el ítem seleccionado y desplaza la vista hasta el Árbol de Dependencias cuando corresponde.
  selectedCcDepId = target.id;
  document.querySelectorAll('li[data-cc-row]').forEach((li) => {
    li.classList.toggle('is-selected', li.dataset.ccRow === selectedCcDepId);
  });
  viewer.innerHTML = `
    <h3 class="dep-title">${escapeHtml(target.name)} (${escapeHtml(target.reward)})</h3>
    ${target.deps.length === 0
      ? `<p class="dep-empty">${escapeHtml(t('cc.depNoPath'))}</p>`
      : `<ol class="dep-steps">${target.deps.map((step) => `<li>${escapeHtml(step)}</li>`).join('')}</ol>`}
  `;
  const clearBtn = document.getElementById('clear-dep-btn');
  if (clearBtn) clearBtn.hidden = false;
  if (scroll) {
    const depPanel = viewer.closest('.inv-panel') || viewer;
    if (typeof depPanel.scrollIntoView === 'function') {
      depPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}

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
    ${undoItem ? `<button type="button" class="seasonal-undo-btn" id="seasonal-undo-btn">${escapeHtml(t('cc.undoBtn'))}</button>` : ''}
  `;

  if (undoItem) {
    const undoBtn = document.getElementById('seasonal-undo-btn');
    if (undoBtn) {
      undoBtn.addEventListener('click', () => {
        // espera 380ms para mostrar "¡Obtenido!" antes de quitar la fila
        clearTimeout(seasonalRerenderTimer);
        seasonalRerenderTimer = null;
        if (!getAllCcRows().includes(undoItem)) {
          clearSeasonalFeedback();
          return;
        }
        undoItem.done = false;
        renderCommunityCenter();
        scheduleFarmSync();
        showSeasonalFeedback(t('cc.undoMsg', { name: undoItem.name }), { isUndo: true });
      });
    }
  }

  seasonalFeedbackTimer = setTimeout(() => {
    box.hidden = true;
    box.innerHTML = '';
  }, isUndo ? 2500 : 4500);
}

let lastCcBundleSelectKey = '';

function syncCcBundleSelect(unlockedMissing) {
  const bundleSelect = document.getElementById('cc-bundle-select');
  if (!bundleSelect) return;

  const sourceItems = unlockedMissing ? [...ccItems, ...missingBundleItems] : ccItems;
  const roomOrder = unlockedMissing ? [...CC_AREA_ROOMS, ...CC_EXCLUDED_ROOMS] : [...CC_AREA_ROOMS];
  const byRoom = new Map();
  const seenBundles = new Set();
  const cacheParts = [];

  sourceItems.forEach((item) => {
    const idStr = String(item.bundleId);
    if (seenBundles.has(idStr)) return;
    seenBundles.add(idStr);
    const roomLabel = item.roomName || item.room;
    if (!byRoom.has(item.room)) {
      byRoom.set(item.room, { label: roomLabel, bundles: [] });
    }
    byRoom.get(item.room).bundles.push({ id: idStr, name: item.bundle });
    cacheParts.push(`${idStr}=${roomLabel}:${item.bundle}`);
  });

  // evita reconstruir el <select> si el idioma y los lotes visibles (incluidos nombres remixed) no cambiaron
  const cacheKey = `${getLang()}:${unlockedMissing ? '1' : '0'}:${cacheParts.join('|')}`;
  if (cacheKey === lastCcBundleSelectKey) return;
  lastCcBundleSelectKey = cacheKey;

  const previous = bundleSelect.value || 'all';
  const groupsHtml = roomOrder
    .filter((room) => byRoom.has(room))
    .map((room) => {
      const group = byRoom.get(room);
      const opts = group.bundles
        .map((b) => `<option value="${escapeHtml(b.id)}">${escapeHtml(b.name)}</option>`)
        .join('');
      return `<optgroup label="${escapeHtml(group.label)}">${opts}</optgroup>`;
    })
    .join('');

  bundleSelect.innerHTML = `<option value="all">${escapeHtml(t('cc.filterAllBundles'))}</option>${groupsHtml}`;
  bundleSelect.value = previous !== 'all' && seenBundles.has(String(previous)) ? previous : 'all';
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

  if (ccItems.length === 0) {
    const message = bundlesLoadFailed
      ? t('cc.loadError')
      : t('cc.loadingBundles');
    if (kpiProgress) kpiProgress.textContent = '—';
    if (kpiSub) kpiSub.textContent = bundlesLoadFailed ? t('kpi.noCcData') : t('kpi.loading');
    if (globalBadge) globalBadge.textContent = '—';
    if (summaryList) summaryList.innerHTML = `<li><small>${escapeHtml(message)}</small></li>`;
    if (rewardsGrid) rewardsGrid.innerHTML = `<p class="dep-empty">${escapeHtml(message)}</p>`;
    if (fullList) fullList.innerHTML = `<li><small>${escapeHtml(message)}</small></li>`;
    if (fullListActions) {
      fullListActions.hidden = true;
      fullListActions.innerHTML = '';
    }
    return;
  }

  const bundleStats = getBundleStats();
  const stockIndex = buildAvailableItemsIndex();
  const totalBundles = bundleStats.size;
  const completeBundles = [...bundleStats.values()].filter((s) => s.complete).length;
  const pct = Math.round((completeBundles / totalBundles) * 100);
  // El extraviado (MercaJoja abandonado) solo aparece al 100% de las 6 salas
  const unlockedMissing = missingBundleItems.length > 0 && completeBundles === totalBundles;
  const missingRequired = unlockedMissing
    ? (missingBundleItems[0].minRequired || missingBundleItems.length)
    : 0;
  const missingDoneCount = unlockedMissing
    ? missingBundleItems.filter((item) => item.done).length
    : 0;
  const isMissingDone = unlockedMissing && missingDoneCount >= missingRequired;

  if (kpiProgress) kpiProgress.textContent = `${pct}%`;
  if (kpiSub) kpiSub.textContent = t('kpi.ccSub', { done: completeBundles, total: totalBundles });
  if (globalBadge) globalBadge.textContent = t('cc.pctCompleted', { pct });

  // excluye ítems de cualquier estación (length 0 o 4) porque no corren peligro de pasar
  if (summaryList) {
    const seasonalItems = ccItems.filter((i) =>
      !i.done &&
      !bundleStats.get(i.bundleId).complete &&
      i.seasons.length > 0 && i.seasons.length < 4 &&
      i.seasons.includes(state.season)
    );
    summaryList.innerHTML = seasonalItems.length === 0
      ? `<li><small>${escapeHtml(t('cc.nothingUrgent'))}</small></li>`
      : seasonalItems.slice(0, 5).map((item) => `
    <li class="${item.done ? 'completed' : ''}">
      <label>
        <input type="checkbox" data-cc-toggle="${escapeHtml(item.id)}" ${item.done ? 'checked' : ''}>
        <span class="item-info">
          <span class="cc-item-head"><strong>${escapeHtml(item.name)}</strong>${renderCcStockBadge(item, false, stockIndex)}</span>
          <small>${escapeHtml(item.bundle)} · ${escapeHtml(item.note)}</small>
        </span>
      </label>
    </li>
  `).join('');
  }

  if (rewardsGrid) {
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
        notice.textContent = t('cc.modsNotice');
      } else if (notice) {
        notice.remove();
      }
    }

    const rooms = new Map();
    CC_AREA_ROOMS.forEach((room) => {
      rooms.set(room, { roomName: room, roomReward: room, total: 0, done: 0 });
    });
    bundleStats.forEach((s) => {
      if (!rooms.has(s.room)) {
        rooms.set(s.room, { roomName: s.roomName, roomReward: s.roomReward, total: 0, done: 0 });
      }
      const entry = rooms.get(s.room);
      entry.roomName = s.roomName;
      entry.roomReward = s.roomReward;
      entry.total += 1;
      if (s.complete) entry.done += 1;
    });

    const cards = [...rooms.values()]
      .filter((stats) => stats.total > 0)
      .map((stats) => {
        const rPct = Math.round((stats.done / stats.total) * 100);
        return `
      <div class="inv-slot reward-card">
        <div class="reward-head">
          <span>${escapeHtml(stats.roomReward)}</span>
          <span>${rPct}% (${stats.done}/${stats.total})</span>
        </div>
        <small>${escapeHtml(stats.roomName)}</small>
        <div class="progress-track">
          <div class="progress-fill" style="width: ${rPct}%"></div>
        </div>
      </div>
    `;
      });

    if (unlockedMissing) {
      const shownDone = Math.min(missingDoneCount, missingRequired);
      const mPct = Math.round((shownDone / missingRequired) * 100);
      cards.push(`
      <div class="inv-slot reward-card">
        <div class="reward-head">
          <span>${escapeHtml(missingBundleItems[0].roomReward)}</span>
          <span>${mPct}% (${shownDone}/${missingRequired})</span>
        </div>
        <small>${escapeHtml(missingBundleItems[0].roomName)}</small>
        <div class="progress-track">
          <div class="progress-fill" style="width: ${mPct}%"></div>
        </div>
      </div>
    `);
    }

    rewardsGrid.innerHTML = cards.join('');
  }

  syncCcBundleSelect(unlockedMissing);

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
      fullList.innerHTML = `<li><small>${escapeHtml(t('cc.emptyFilter'))}</small></li>`;
      if (fullListActions) {
        fullListActions.hidden = true;
        fullListActions.innerHTML = '';
      }
    } else {
      const showAllForSelection = ccShowAll || selectedBundle !== 'all';
      const visibleItems = showAllForSelection ? filtered : filtered.slice(0, CC_LIST_INITIAL_COUNT);
      // solo bloquea ítems ya entregados en el XML; los marcados a mano se pueden desmarcar
      fullList.innerHTML = visibleItems.map((item) => {
        const isLocked = state.saveLoaded && item.lockedFromSave;
        const isBundleDone = isItemBundleDone(item);
        const classes = [
          item.done ? 'completed' : '',
          isLocked ? 'is-locked-save' : '',
          item.id === selectedCcDepId ? 'is-selected' : ''
        ].filter(Boolean).join(' ');
        return `
    <li class="${classes}" data-cc-row="${escapeHtml(item.id)}">
      <label ${isLocked ? `title="${escapeHtml(t('cc.lockedFromSaveTitle'))}"` : ''}>
        <input type="checkbox" data-cc-toggle="${escapeHtml(item.id)}" ${item.done ? 'checked' : ''} ${isLocked ? 'disabled' : ''}>
        <span class="item-info">
          <span class="cc-item-head"><strong>${escapeHtml(item.name)} (${escapeHtml(ccSeasonLabel(item))})</strong>${renderCcStockBadge(item, isBundleDone, stockIndex)}</span>
          <small>${escapeHtml(item.bundle)} · ${escapeHtml(item.note)}</small>
        </span>
      </label>
      <button type="button" class="btn-mini" data-cc-dep="${escapeHtml(item.id)}">${escapeHtml(t('cc.viewPathBtn'))}</button>
    </li>
  `;
      }).join('');

      if (fullListActions) {
        if (selectedBundle === 'all' && filtered.length > CC_LIST_INITIAL_COUNT) {
          const remaining = filtered.length - CC_LIST_INITIAL_COUNT;
          fullListActions.hidden = false;
          const toggleLabel = ccShowAll ? t('cc.showLess') : t('cc.showMore', { remaining });
          fullListActions.innerHTML = `<button type="button" class="wood-btn" id="cc-toggle-more-btn">${escapeHtml(toggleLabel)}</button>`;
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
          ? t('cc.bundleCompletedFeedback', { name: target.name, bundle: target.bundle })
          : t('cc.itemObtainedFeedback', { name: target.name });

        showSeasonalFeedback(msg, { undoItem: target });

        const li = cb.closest('li');
        if (li) {
          cb.disabled = true;
          li.classList.add('is-obtained');
          if (!li.querySelector('.obtained-badge')) {
            const badge = document.createElement('span');
            badge.className = 'obtained-badge';
            badge.textContent = t('cc.obtainedBadge');
            li.appendChild(badge);
          }
        }

        // espera 380ms para mostrar "¡Obtenido!" antes de quitar la fila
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
      renderDependencyViewer(btn.dataset.ccDep, { scroll: true });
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

const clearDepBtn = document.getElementById('clear-dep-btn');
if (clearDepBtn) {
  clearDepBtn.addEventListener('click', clearDependencyViewer);
}
