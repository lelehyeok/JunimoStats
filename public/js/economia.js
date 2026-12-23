function hasFarmingProf(profId) {
  return state.skills.farming.lv5 === profId || state.skills.farming.lv10 === profId;
}

// excepciones de Barril por harvestItemId: Trigo 262 (200o), Lúpulo 304 (300o),
// Grano de café 433 (150o / 5 granos = 30o/u, sin bono de Artesano)
const KEG_EXCEPTIONS = {
  '262': { price: 200, artisanEligible: true },
  '304': { price: 300, artisanEligible: true },
  '433': { price: 30, artisanEligible: false }
};

// códigos de calidad del XML: 0 normal, 1 plata, 2 oro, 4 iridio
const QUALITY_MULTIPLIERS = { 0: 1, 1: 1.25, 2: 1.5, 4: 2 };

function calcUnitSellPrice(crop, quality = 0) {
  const qualityMult = QUALITY_MULTIPLIERS[quality] ?? 1;
  const isArtisan = hasFarmingProf('artisan');
  const isTiller = hasFarmingProf('tiller');
  // Labrador (+10%) aplica a -75/-79/-80; entre los 37 comprables excluye Baya de gema dulce (-17) y Grano de café (-74)
  const tillerEligible = crop.type === 'veg' || crop.type === 'fruit' || crop.type === 'flower';

  if (state.processType === 'keg') {
    const special = KEG_EXCEPTIONS[crop.harvestItemId];
    if (special) {
      return special.artisanEligible && isArtisan ? Math.floor((special.price * 14) / 10) : special.price;
    }
    if (crop.type === 'fruit' || crop.type === 'veg') {
      const processed = crop.type === 'fruit' ? crop.sellPrice * 3 : Math.floor((crop.sellPrice * 9) / 4);
      return isArtisan ? Math.floor((processed * 14) / 10) : processed;
    }
  } else if (state.processType === 'jar') {
    if (crop.type === 'fruit' || crop.type === 'veg') {
      const processed = crop.sellPrice * 2 + 50;
      return isArtisan ? Math.floor((processed * 14) / 10) : processed;
    }
  }

  // venta cruda (o cultivos sin receta en la máquina): dos Math.floor seguidos como en el juego
  const baseQuality = Math.floor(crop.sellPrice * qualityMult);
  return tillerEligible && isTiller ? Math.floor((baseQuality * 11) / 10) : baseQuality;
}

// % de reducción de crecimiento; se suman con +10% de Agricultor
const FERTILIZER_SPEED_PCT = {
  none: 0,
  speed_gro: 10,
  deluxe_speed_gro: 25,
  hyper_speed_gro: 33
};

// nivel de calidad (1-3) para Crop.cs; solo cambia precio en venta cruda
const FERTILIZER_QUALITY_LEVEL = {
  basic_fertilizer: 1,
  quality_fertilizer: 2,
  deluxe_fertilizer: 3
};

function isValidFertilizer(value) {
  return (
    typeof value === 'string' &&
    (Object.hasOwn(FERTILIZER_SPEED_PCT, value) || Object.hasOwn(FERTILIZER_QUALITY_LEVEL, value))
  );
}

// usa farmingLevel del XML si hay partida; en modo libre lo infiere de la profesión (5 o 10)
function getEffectiveFarmingLevel() {
  if (state.skillLevels && typeof state.skillLevels.farming === 'number') {
    return Math.max(0, state.skillLevels.farming);
  }
  if (state.skills.farming.lv10) return 10;
  if (state.skills.farming.lv5) return 5;
  return 0;
}

// fórmula de probabilidades de Stardew 1.6 (Crop.cs); nivel 3 garantiza mínimo plata y habilita iridio
function getQualityProbabilities(farmingLevel, fertQualityLevel) {
  const chanceGold = 0.2 * (farmingLevel / 10) + 0.2 * fertQualityLevel * ((farmingLevel + 2) / 12) + 0.01;
  const chanceSilver = Math.min(0.75, chanceGold * 2);
  const pIridium = fertQualityLevel >= 3 ? Math.min(1, Math.max(0, chanceGold / 2)) : 0;
  const remAfterIridium = 1 - pIridium;
  const pGold = remAfterIridium * Math.min(1, Math.max(0, chanceGold));
  const remAfterGold = remAfterIridium - pGold;
  const pSilver = fertQualityLevel >= 3 ? remAfterGold : remAfterGold * Math.min(1, Math.max(0, chanceSilver));
  const pNormal = Math.max(0, 1 - pIridium - pGold - pSilver);
  return { pNormal, pSilver, pGold, pIridium };
}

const OUTDOOR_SEASONS = ['spring', 'summer', 'fall'];

// suma días de estaciones exteriores seguidas (Girasol, Trigo, Maíz, Café); < 4 excluye Higo chumbo
function getCropDaysWindow(crop) {
  let daysRemaining = 28 - state.day;
  let extraSeasons = 0;
  let lastSeason = state.season;

  if (Array.isArray(crop.seasons) && crop.seasons.length > 1 && crop.seasons.length < 4) {
    const startIdx = OUTDOOR_SEASONS.indexOf(state.season);
    if (startIdx >= 0) {
      for (let i = startIdx + 1; i < OUTDOOR_SEASONS.length; i += 1) {
        const nextSeason = OUTDOOR_SEASONS[i];
        if (!crop.seasons.includes(nextSeason)) break;
        daysRemaining += 28;
        extraSeasons += 1;
        lastSeason = nextSeason;
      }
    }
  }

  return { daysRemaining, extraSeasons, lastSeason };
}

function calcCropMetrics(crop, qty) {
  // los días ahorrados con aceleradores + Agricultor se redondean hacia arriba (Math.ceil)
  const fertPct = FERTILIZER_SPEED_PCT[state.fertilizer] || 0;
  const totalSpeedPct = fertPct + (hasFarmingProf('agriculturist') ? 10 : 0);
  const daysSaved = totalSpeedPct > 0 ? Math.ceil((crop.growDays * totalSpeedPct) / 100) : 0;
  const effectiveGrow = Math.max(1, crop.growDays - daysSaved);

  const normalUnitSell = calcUnitSellPrice(crop, 0);
  const fertQualityLevel = FERTILIZER_QUALITY_LEVEL[state.fertilizer] || 0;
  const farmingLevel = getEffectiveFarmingLevel();

  // en Stardew 1.6 (Crop.cs) incluso nivel 0 sin fertilizante tiene 1% oro + 1.98% plata;
  // en cosecha múltiple (Grano de café x4, Arándano x3, Pepino SVE 2-3) solo la 1.ª unidad recibe calidad
  const probs = getQualityProbabilities(farmingLevel, fertQualityLevel);
  const expectedFirstUnit =
    probs.pNormal * normalUnitSell +
    probs.pSilver * calcUnitSellPrice(crop, 1) +
    probs.pGold * calcUnitSellPrice(crop, 2) +
    probs.pIridium * calcUnitSellPrice(crop, 4);
  const unitSell = Math.round(expectedFirstUnit);
  const revenuePerHarvest = expectedFirstUnit + Math.max(0, crop.yieldPerHarvest - 1) * normalUnitSell;

  const { daysRemaining, extraSeasons, lastSeason } = getCropDaysWindow(crop);
  const canHarvest = daysRemaining >= effectiveGrow;
  const harvests = canHarvest
    ? (crop.regrow > 0 ? 1 + Math.floor((daysRemaining - effectiveGrow) / crop.regrow) : 1)
    : 0;

  const totalCost = crop.seedCost * qty;
  const totalRevenue = Math.round(revenuePerHarvest * harvests * qty);
  const totalProfit = canHarvest ? totalRevenue - totalCost : -totalCost;

  // en rebrote divide entre los días reales hasta la última cosecha, no entre 28
  const daysOccupied = canHarvest
    ? (crop.regrow > 0 ? effectiveGrow + (harvests - 1) * crop.regrow : effectiveGrow)
    : 1;
  const profitPerDay = canHarvest
    ? Number(((revenuePerHarvest * harvests - crop.seedCost) / daysOccupied).toFixed(1))
    : 0;
  const lastDayToPlant = 28 - effectiveGrow;
  const lastDayLabel = extraSeasons > 0
    ? t('econ.lastDayMultiSeason', { season: getSeasonName(lastSeason), day: lastDayToPlant })
    : t('econ.lastDaySingle', { day: lastDayToPlant });

  return {
    effectiveGrow,
    unitSell,
    totalCost,
    totalProfit,
    profitPerDay,
    lastDayToPlant,
    lastDayLabel,
    extraSeasons,
    lastSeason,
    canHarvest
  };
}

function populateCropSelect() {
  const select = document.getElementById('crop-select');
  if (!select) return;
  const previous = select.value;
  const allowed = getSeasonCrops(state.season);
  select.innerHTML = allowed
    .map((c) => {
      const label = t('econ.cropOption', {
        name: c.name,
        cost: formatNumber(c.seedCost),
        days: c.growDays
      });
      return `<option value="${escapeHtml(c.id)}" data-icon="${escapeHtml(getCropIconUrl(c))}">${escapeHtml(label)}</option>`;
    })
    .join('');
  if (previous && allowed.some((c) => String(c.id) === String(previous))) {
    select.value = previous;
  }
  refreshIconSelect(select);
}

function renderEconomyTable() {
  const tbody = document.getElementById('active-crops-tbody');
  const catalog = getSeasonCrops(state.season);
  const activeList = state.activeCropsBySeason[state.season] || [];
  const daysLeft = 28 - state.day;
  const seasonLabel = getSeasonName(state.season);

  document.getElementById('days-left-badge').textContent = daysLeft === 1
    ? t('econ.daysLeftOne', { season: seasonLabel })
    : t('econ.daysLeftMany', { days: daysLeft, season: seasonLabel });
  document.getElementById('econ-season-pill').textContent = t('econ.seasonPillOnly', { season: seasonLabel });
  const budgetBar = document.getElementById('econ-budget-summary');

  if (cropsLoadFailed && cropsCatalog.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9">${escapeHtml(t('econ.loadError'))}</td></tr>`;
    if (budgetBar) budgetBar.hidden = true;
    const kpiCrop = document.getElementById('kpi-best-crop');
    const kpiCropSub = document.getElementById('kpi-best-crop-sub');
    if (kpiCrop) kpiCrop.textContent = '—';
    if (kpiCropSub) kpiCropSub.textContent = t('kpi.noCropsData');
    return;
  }

  // descarta entradas huérfanas antes del empty-state para evitar tabla vacía sin recomendación
  const validEntries = activeList
    .map((entry, idx) => ({ entry, idx, crop: catalog.find((c) => c.id === entry.id) }))
    .filter((row) => Boolean(row.crop));

  if (validEntries.length === 0) {
    const emptyMessage = state.season === 'winter'
      ? t('econ.emptyWinter')
      : t('econ.emptySeason');
    tbody.innerHTML = `<tr><td colspan="9">${escapeHtml(emptyMessage)}</td></tr>`;
    if (budgetBar) budgetBar.hidden = true;
    const kpiCrop = document.getElementById('kpi-best-crop');
    const kpiCropSub = document.getElementById('kpi-best-crop-sub');
    let bestCatalogCrop = null;
    let anyCatalogHarvest = false;
    catalog.forEach((crop) => {
      const m = calcCropMetrics(crop, 1);
      if (m.canHarvest) anyCatalogHarvest = true;
      if (m.canHarvest && m.profitPerDay > 0 && (!bestCatalogCrop || m.profitPerDay > bestCatalogCrop.profitPerDay)) {
        bestCatalogCrop = { name: crop.name, seedCost: crop.seedCost, profitPerDay: m.profitPerDay };
      }
    });
    if (bestCatalogCrop) {
      if (kpiCrop) kpiCrop.textContent = bestCatalogCrop.name;
      if (kpiCropSub) {
        kpiCropSub.textContent = t('kpi.bestCropSub', {
          profit: formatNumber(bestCatalogCrop.profitPerDay),
          cost: formatNumber(bestCatalogCrop.seedCost)
        });
      }
    } else {
      if (kpiCrop) kpiCrop.textContent = '—';
      if (kpiCropSub) {
        kpiCropSub.textContent = state.season === 'winter'
          ? t('econ.winterNoViable')
          : (anyCatalogHarvest ? t('econ.noneProfitableToday') : t('econ.noneCanHarvestToday'));
      }
    }
    return;
  }

  let bestCrop = null;
  let anyCanHarvest = false;
  let totalInvestment = 0;
  tbody.innerHTML = validEntries.map(({ entry, idx, crop }) => {
    const m = calcCropMetrics(crop, entry.qty);
    totalInvestment += m.totalCost;
    if (m.canHarvest) anyCanHarvest = true;

    if (m.canHarvest && m.profitPerDay > 0 && (!bestCrop || m.profitPerDay > bestCrop.profitPerDay)) {
      bestCrop = { name: crop.name, seedCost: crop.seedCost, profitPerDay: m.profitPerDay };
    }

    const nextSeasonLabel = getSeasonName(m.lastSeason);
    const multiTag = m.extraSeasons > 0
      ? `<span class="multi-season-tag" title="${escapeHtml(t('econ.survivesUntil', { season: nextSeasonLabel }))}">+${escapeHtml(nextSeasonLabel)}</span>`
      : '';

    return `
      <tr>
        <td><strong>${escapeHtml(crop.name)}</strong>${multiTag}</td>
        <td>${formatNumber(entry.qty)}</td>
        <td>${escapeHtml(formatNumber(m.totalCost))}g</td>
        <td>${m.effectiveGrow}d${crop.regrow ? ` (+${crop.regrow}d)` : ''}</td>
        <td>${escapeHtml(m.lastDayLabel)}</td>
        <td><strong>${escapeHtml(formatNumber(m.profitPerDay))}${escapeHtml(t('econ.unitPerDay'))}</strong></td>
        <td>${escapeHtml(formatNumber(m.totalProfit))}g</td>
        <td class="${m.canHarvest ? 'status-ok' : 'status-late'}">
          ${escapeHtml(m.canHarvest ? t('econ.statusOnTime') : t('econ.statusOutOfTime'))}
        </td>
        <td><button type="button" class="btn-mini" data-remove-crop="${idx}">${escapeHtml(t('econ.removeBtn'))}</button></td>
      </tr>
    `;
  }).join('');

  if (budgetBar) {
    const remaining = state.budget - totalInvestment;
    const isOver = remaining < 0;
    budgetBar.hidden = false;
    budgetBar.classList.toggle('is-over-budget', isOver);
    const totalsHtml = t('econ.budgetTotalsHtml', {
      investment: escapeHtml(formatNumber(totalInvestment)),
      budget: escapeHtml(formatNumber(state.budget))
    });
    const statusText = isOver
      ? t('econ.budgetMissing', { amount: formatNumber(Math.abs(remaining)) })
      : t('econ.budgetRemaining', { amount: formatNumber(remaining) });
    budgetBar.innerHTML = `
      <span>${totalsHtml}</span>
      <span class="${isOver ? 'budget-status-over' : 'budget-status-ok'}">
        ${escapeHtml(statusText)}
      </span>
    `;
  }

  const kpiCrop = document.getElementById('kpi-best-crop');
  const kpiCropSub = document.getElementById('kpi-best-crop-sub');
  if (bestCrop) {
    if (kpiCrop) kpiCrop.textContent = bestCrop.name;
    if (kpiCropSub) {
      kpiCropSub.textContent = t('kpi.bestCropSub', {
        profit: formatNumber(bestCrop.profitPerDay),
        cost: formatNumber(bestCrop.seedCost)
      });
    }
  } else {
    if (kpiCrop) kpiCrop.textContent = '—';
    if (kpiCropSub) {
      kpiCropSub.textContent = anyCanHarvest
        ? t('econ.noneProfitableToday')
        : t('econ.noneCanHarvestToday');
    }
  }

  tbody.querySelectorAll('[data-remove-crop]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.removeCrop);
      state.activeCropsBySeason[state.season].splice(idx, 1);
      renderEconomyTable();
      drawScatterChart();
      scheduleFarmSync();
    });
  });
}

const cropQtyInput = document.getElementById('crop-qty');
blockNonIntegerKeys(cropQtyInput);
if (cropQtyInput) {
  cropQtyInput.addEventListener('blur', () => {
    clampIntegerInput(cropQtyInput, 1, 999, 1);
  });
}

document.getElementById('add-crop-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const cropId = document.getElementById('crop-select').value;
  if (!cropId) return;
  const qty = cropQtyInput ? clampIntegerInput(cropQtyInput, 1, 999, 1) : 1;
  const list = state.activeCropsBySeason[state.season];
  const existing = list.find((c) => c.id === cropId);

  if (existing) {
    existing.qty = Math.min(999, existing.qty + qty);
  } else {
    list.push({ id: cropId, qty });
  }
  renderEconomyTable();
  drawScatterChart();
  scheduleFarmSync();
});

let chartHitTargets = [];
let hoveredChartCropId = null;
let pinnedChartCropId = null;

function drawScatterChart() {
  const canvas = document.getElementById('crops-scatter-chart');
  if (!canvas || !canvas.parentElement) return;

  const container = canvas.parentElement;
  const styles = getComputedStyle(container);
  const cssW = Math.floor(
    container.clientWidth - parseFloat(styles.paddingLeft) - parseFloat(styles.paddingRight)
  );
  const cssH = Math.floor(
    container.clientHeight - parseFloat(styles.paddingTop) - parseFloat(styles.paddingBottom)
  );
  if (cssW <= 0 || cssH <= 0) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const targetW = Math.round(cssW * dpr);
  const targetH = Math.round(cssH * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);

  const catalog = getSeasonCrops(state.season);
  const activeList = state.activeCropsBySeason[state.season] || [];
  const points = activeList
    .map((entry) => {
      const crop = catalog.find((c) => c.id === entry.id);
      if (!crop) return null;
      const m = calcCropMetrics(crop, entry.qty);
      return {
        id: crop.id,
        name: crop.name,
        qty: entry.qty,
        x: crop.seedCost,
        y: m.profitPerDay,
        totalCost: m.totalCost,
        totalProfit: m.totalProfit,
        effectiveGrow: m.effectiveGrow,
        regrow: crop.regrow,
        lastDayLabel: m.lastDayLabel,
        canHarvest: m.canHarvest,
        isBest: false
      };
    })
    .filter(Boolean);

  let bestPoint = null;
  points.forEach((pt) => {
    if (pt.canHarvest && pt.y > 0 && (!bestPoint || pt.y > bestPoint.y)) bestPoint = pt;
  });
  if (bestPoint) bestPoint.isBest = true;

  const padLeft = 64;
  const padRight = 22;
  const padTop = 30;
  const padBottom = 46;
  const plotW = Math.max(40, cssW - padLeft - padRight);
  const plotH = Math.max(40, cssH - padTop - padBottom);

  ctx.strokeStyle = '#7e4926';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padLeft, padTop);
  ctx.lineTo(padLeft, padTop + plotH);
  ctx.lineTo(padLeft + plotW, padTop + plotH);
  ctx.stroke();

  ctx.fillStyle = '#7e4926';
  ctx.font = '700 11px Rubik, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText(t('econ.axisY'), 4, padTop - 8);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(t('econ.axisX'), padLeft + plotW / 2, cssH - 2);

  if (points.length === 0) {
    chartHitTargets = [];
    hoveredChartCropId = null;
    pinnedChartCropId = null;
    const tooltip = document.getElementById('chart-tooltip');
    if (tooltip) tooltip.hidden = true;
    ctx.fillStyle = '#7e4926';
    ctx.font = '22px VT323, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      t('econ.chartEmpty'),
      padLeft + plotW / 2,
      padTop + plotH / 2,
      plotW - 24
    );
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    return;
  }

  if (cssW >= 360) {
    ctx.fillStyle = 'rgba(126, 73, 38, 0.78)';
    ctx.font = '600 10.5px Rubik, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(t('econ.chartHint'), padLeft + plotW, padTop - 8);
  }

  // eje Y admite ganancia negativa (ej. Grano de café cuesta 2500g)
  const maxX = Math.max(100, ...points.map((p) => p.x)) * 1.15;
  const rawMinY = Math.min(0, ...points.map((p) => p.y));
  const minY = rawMinY < 0 ? rawMinY * 1.15 : 0;
  const maxY = Math.max(10, ...points.map((p) => p.y)) * 1.2;
  const rangeY = Math.max(1, maxY - minY);
  const yToCanvas = (val) => padTop + plotH - ((val - minY) / rangeY) * plotH;
  const accentColor = getComputedStyle(document.body).getPropertyValue('--accent').trim() || '#d948a0';

  const zeroY = minY < 0 ? yToCanvas(0) : null;
  if (minY < 0) {
    ctx.fillStyle = 'rgba(184, 41, 47, 0.08)';
    ctx.fillRect(padLeft + 1, zeroY, plotW - 1, padTop + plotH - zeroY - 1);
  }

  const ticks = plotW < 220 ? 2 : (plotW < 320 ? 3 : 4);
  ctx.font = '600 11px Rubik, sans-serif';
  ctx.fillStyle = '#7e4926';
  for (let i = 1; i <= ticks; i++) {
    const ratio = i / ticks;
    const valY = minY + rangeY * ratio;
    const gy = yToCanvas(valY);
    const gx = padLeft + ratio * plotW;

    ctx.strokeStyle = 'rgba(126, 73, 38, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padLeft + 1, gy);
    ctx.lineTo(padLeft + plotW, gy);
    ctx.moveTo(gx, padTop);
    ctx.lineTo(gx, padTop + plotH - 1);
    ctx.stroke();

    // evita superponer la etiqueta del tick con la línea roja 0g/d
    if (zeroY === null || Math.abs(gy - zeroY) >= 14) {
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${formatNumber(Math.round(valY))}${t('econ.unitPerDay')}`, padLeft - 6, gy);
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`${formatNumber(Math.round(maxX * ratio))}g`, gx, padTop + plotH + 6);
  }

  if (minY < 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(184, 41, 47, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(padLeft + 1, zeroY);
    ctx.lineTo(padLeft + plotW, zeroY);
    ctx.stroke();
    ctx.restore();
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#b8292f';
    ctx.fillText(`0${t('econ.unitPerDay')}`, padLeft - 6, zeroY);
  }

  ctx.font = '18px VT323, monospace';
  const plotted = points.map((pt) => {
    const px = padLeft + (pt.x / maxX) * plotW;
    const py = Math.min(padTop + plotH - 7, Math.max(padTop + 7, yToCanvas(pt.y)));
    const sign = pt.y > 0 ? '+' : '';
    const prefix = pt.isBest ? '★ ' : '';
    const label = `${prefix}${pt.name} (${sign}${formatNumber(pt.y)}${t('econ.unitPerDay')})`;
    const labelW = ctx.measureText(label).width;
    const spaceRight = Math.max(0, cssW - 6 - (px + 10));
    const spaceLeft = Math.max(0, (px - 10) - padLeft - 4);
    const drawLeft = labelW > spaceRight && spaceLeft > spaceRight;
    const maxLabelW = Math.max(24, drawLeft ? spaceLeft : spaceRight);
    const drawnW = Math.min(labelW, maxLabelW);
    const lx1 = drawLeft ? px - 10 - drawnW : px + 10;
    const lx2 = drawLeft ? px - 10 : px + 10 + drawnW;
    return {
      pt,
      px,
      py,
      label,
      drawLeft,
      maxLabelW,
      lx1,
      lx2,
      labelY: Math.min(padTop + plotH - 10, Math.max(padTop + 10, py))
    };
  });

  // separa etiquetas que se enciman en X moviendo la inferior 16px
  const sortedForLabels = [...plotted].sort((a, b) => a.labelY - b.labelY);
  for (let i = 1; i < sortedForLabels.length; i += 1) {
    const cur = sortedForLabels[i];
    for (let j = 0; j < i; j += 1) {
      const prev = sortedForLabels[j];
      const xOverlap = cur.lx1 < prev.lx2 + 6 && cur.lx2 + 6 > prev.lx1;
      if (xOverlap && Math.abs(cur.labelY - prev.labelY) < 16) {
        cur.labelY = Math.min(padTop + plotH - 10, prev.labelY + 16);
      }
    }
  }

  chartHitTargets = [];
  plotted.forEach((item) => {
    const { pt, px, py, label, drawLeft, maxLabelW, labelY } = item;
    const isBad = !pt.canHarvest || pt.y < 0;
    const size = pt.isBest ? 14 : 12;
    const half = size / 2;
    const fillColor = pt.isBest ? '#f4b41a' : (isBad ? '#b8292f' : accentColor);

    if (hoveredChartCropId === pt.id) {
      ctx.strokeStyle = '#441f0b';
      ctx.lineWidth = 2;
      ctx.strokeRect(px - half - 3, py - half - 3, size + 6, size + 6);
    }

    ctx.fillStyle = fillColor;
    ctx.fillRect(px - half, py - half, size, size);
    ctx.strokeStyle = '#5b2b10';
    ctx.lineWidth = 2;
    ctx.strokeRect(px - half, py - half, size, size);

    ctx.textBaseline = 'middle';
    ctx.fillStyle = isBad ? '#8f1f24' : '#441f0b';
    ctx.textAlign = drawLeft ? 'right' : 'left';
    const labelX = drawLeft ? px - 10 : px + 10;
    ctx.fillText(label, labelX, labelY, maxLabelW);

    chartHitTargets.push({ px, py, radius: 16, pt });
  });

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  const tooltip = document.getElementById('chart-tooltip');
  const activeId = pinnedChartCropId ?? hoveredChartCropId;
  if (tooltip && !tooltip.hidden) {
    const activeHit = activeId !== null
      ? chartHitTargets.find((h) => h.pt.id === activeId)
      : null;
    if (activeHit) {
      showChartTooltip(activeHit, container);
    } else {
      pinnedChartCropId = null;
      hoveredChartCropId = null;
      tooltip.hidden = true;
    }
  }
}

function showChartTooltip(hit, container) {
  const tooltip = document.getElementById('chart-tooltip');
  if (!tooltip || !container) return;
  const { pt, px, py } = hit;
  const signDay = pt.y > 0 ? '+' : '';
  const signTot = pt.totalProfit > 0 ? '+' : '';
  const statusHtml = pt.canHarvest
    ? `<span class="status-ok">${escapeHtml(t('econ.tooltipOnTime', { day: pt.lastDayLabel }))}</span>`
    : `<span class="status-late">${escapeHtml(t('econ.tooltipOutOfTime'))}</span>`;

  tooltip.innerHTML = `
    <strong class="chart-tooltip-title">${pt.isBest ? '★ ' : ''}${escapeHtml(pt.name)}</strong>
    <div>${escapeHtml(t('econ.tooltipSeed'))} <strong>${escapeHtml(formatNumber(pt.x))}g</strong> · ${escapeHtml(t('econ.tooltipGrowth'))} ${pt.effectiveGrow}d${pt.regrow ? ` (+${pt.regrow}d)` : ''}</div>
    <div>${escapeHtml(t('econ.tooltipDailyProfit'))} <strong>${signDay}${escapeHtml(formatNumber(pt.y))}${escapeHtml(t('econ.unitPerDay'))}</strong></div>
    <div>${escapeHtml(t('econ.tooltipTotal', { qty: formatNumber(pt.qty) }))} <strong>${signTot}${escapeHtml(formatNumber(pt.totalProfit))}g</strong></div>
    <div>${statusHtml}</div>
  `;
  tooltip.hidden = false;

  const cStyles = getComputedStyle(container);
  const cPadLeft = parseFloat(cStyles.paddingLeft) || 0;
  const cPadTop = parseFloat(cStyles.paddingTop) || 0;
  const tipPx = px + cPadLeft;
  const tipPy = py + cPadTop;

  const pad = 8;
  const tipW = tooltip.offsetWidth || 210;
  const tipH = tooltip.offsetHeight || 90;
  const maxLeft = Math.max(pad, container.clientWidth - tipW - pad);
  const maxTop = Math.max(pad, container.clientHeight - tipH - pad);
  let left = tipPx + 18;
  if (left > maxLeft) left = Math.max(pad, tipPx - tipW - 10);
  let top = tipPy - tipH / 2;
  top = Math.min(maxTop, Math.max(pad, top));
  tooltip.style.left = `${Math.round(left)}px`;
  tooltip.style.top = `${Math.round(top)}px`;
}

function hideChartTooltip({ unpin = false } = {}) {
  if (unpin) pinnedChartCropId = null;
  const tooltip = document.getElementById('chart-tooltip');
  if (tooltip) tooltip.hidden = true;
  if (hoveredChartCropId !== null) {
    hoveredChartCropId = null;
    drawScatterChart();
  }
}

const scatterCanvasEl = document.getElementById('crops-scatter-chart');
if (scatterCanvasEl) {
  const findHit = (e) => {
    const rect = scatterCanvasEl.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    let closest = null;
    let minDist = Infinity;
    chartHitTargets.forEach((t) => {
      const dist = Math.hypot(mx - t.px, my - t.py);
      if (dist <= t.radius && dist < minDist) {
        minDist = dist;
        closest = t;
      }
    });
    return closest;
  };

  scatterCanvasEl.addEventListener('mousemove', (e) => {
    const hit = findHit(e);
    if (hit) {
      scatterCanvasEl.style.cursor = 'pointer';
      if (pinnedChartCropId !== null) return;
      const tooltip = document.getElementById('chart-tooltip');
      const changedPoint = hoveredChartCropId !== hit.pt.id;
      if (changedPoint) {
        hoveredChartCropId = hit.pt.id;
        drawScatterChart();
      }
      if (changedPoint || (tooltip && tooltip.hidden)) {
        showChartTooltip(hit, scatterCanvasEl.parentElement);
      }
    } else {
      scatterCanvasEl.style.cursor = 'default';
      if (pinnedChartCropId === null) hideChartTooltip();
    }
  });

  scatterCanvasEl.addEventListener('mouseleave', () => {
    scatterCanvasEl.style.cursor = 'default';
    if (pinnedChartCropId === null) hideChartTooltip();
  });

  scatterCanvasEl.addEventListener('click', (e) => {
    const hit = findHit(e);
    if (hit) {
      if (pinnedChartCropId === hit.pt.id) {
        hideChartTooltip({ unpin: true });
      } else {
        pinnedChartCropId = hit.pt.id;
        hoveredChartCropId = hit.pt.id;
        drawScatterChart();
        showChartTooltip(hit, scatterCanvasEl.parentElement);
      }
    } else {
      hideChartTooltip({ unpin: true });
    }
  });
}

// redibuja al cambiar el ancho del contenedor o terminar de cargar la fuente VT323
const chartContainerEl = document.querySelector('.chart-container');
if (chartContainerEl && typeof ResizeObserver !== 'undefined') {
  const chartResizeObserver = new ResizeObserver(() => {
    drawScatterChart();
  });
  chartResizeObserver.observe(chartContainerEl);
}
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => drawScatterChart());
}
