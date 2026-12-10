// =============================================================================
// economia.js — Cálculos de cultivos 1.6, tabla de economía y gráfica interactiva
// =============================================================================

// =========================================
// 3. CÁLCULOS DE ECONOMÍA Y CULTIVOS POR ESTACIÓN
// =========================================
function hasFarmingProf(profId) {
  return state.skills.farming.lv5 === profId || state.skills.farming.lv10 === profId;
}

// Reglas de venta y procesado verificadas contra Stardew Valley 1.6.
// Excepciones de Barril por harvestItemId: Trigo -> Cerveza (200o), Lúpulo -> Cerveza pálida (300o),
// Grano de café -> Café (150o por cada 5 granos = 30o/grano; el Café no recibe bono de Artesano).
const KEG_EXCEPTIONS = {
  '262': { price: 200, artisanEligible: true },
  '304': { price: 300, artisanEligible: true },
  '433': { price: 30, artisanEligible: false }
};

// Multiplicadores por calidad de cosecha (mismos códigos que el XML: 0 normal, 1 plata, 2 oro, 4 iridio).
const QUALITY_MULTIPLIERS = { 0: 1, 1: 1.25, 2: 1.5, 4: 2 };

// Calcula el precio unitario usando truncamientos enteros Math.floor (evita errores de punto flotante).
function calcUnitSellPrice(crop, quality = 0) {
  const qualityMult = QUALITY_MULTIPLIERS[quality] ?? 1;
  const isArtisan = hasFarmingProf('artisan');
  const isTiller = hasFarmingProf('tiller');
  // Labrador (+10%) aplica a verduras, frutas y flores; NO a Baya de gema dulce ni Grano de café.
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

  // Venta en crudo (o cultivos que no entran en la máquina elegida): dos truncamientos Math.floor.
  const baseQuality = Math.floor(crop.sellPrice * qualityMult);
  return tillerEligible && isTiller ? Math.floor((baseQuality * 11) / 10) : baseQuality;
}

// Bonos de velocidad de crecimiento en Stardew 1.6 (se suman con +10% de Agricultor).
const FERTILIZER_SPEED_PCT = {
  none: 0,
  speed_gro: 10,
  deluxe_speed_gro: 25,
  hyper_speed_gro: 33
};

// Niveles de fertilizante de calidad en Stardew 1.6 (afectan probabilidades en venta cruda).
const FERTILIZER_QUALITY_LEVEL = {
  basic_fertilizer: 1,
  quality_fertilizer: 2,
  deluxe_fertilizer: 3
};

function isValidFertilizer(value) {
  return FERTILIZER_SPEED_PCT[value] !== undefined || FERTILIZER_QUALITY_LEVEL[value] !== undefined;
}

// Nivel de Agricultura usado para calcular calidad esperada: el de la partida si existe,
// o inferido de las profesiones elegidas en modo libre.
function getEffectiveFarmingLevel() {
  if (state.skillLevels && typeof state.skillLevels.farming === 'number') {
    return Math.max(0, state.skillLevels.farming);
  }
  if (state.skills.farming.lv10) return 10;
  if (state.skills.farming.lv5) return 5;
  return 0;
}

// Probabilidades oficiales de calidad de cosecha (Stardew Valley 1.6, Crop.cs).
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

// Calcula los días disponibles para un cultivo incluyendo estaciones exteriores consecutivas
// (ej. Maíz/Trigo/Girasol en Verano+Otoño o Grano de café en Primavera+Verano).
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
  // Aceleradores + Agricultor (+10%) suman porcentajes y redondean hacia arriba los días ahorrados.
  const fertPct = FERTILIZER_SPEED_PCT[state.fertilizer] || 0;
  const totalSpeedPct = fertPct + (hasFarmingProf('agriculturist') ? 10 : 0);
  const daysSaved = totalSpeedPct > 0 ? Math.ceil((crop.growDays * totalSpeedPct) / 100) : 0;
  const effectiveGrow = Math.max(1, crop.growDays - daysSaved);

  const normalUnitSell = calcUnitSellPrice(crop, 0);
  const fertQualityLevel = FERTILIZER_QUALITY_LEVEL[state.fertilizer] || 0;
  let unitSell = normalUnitSell;
  let revenuePerHarvest = normalUnitSell * crop.yieldPerHarvest;

  // Con fertilizantes de calidad, calcula el valor promedio esperado según nivel de Agricultura.
  // En cultivos con cosecha múltiple (ej. Grano de café x4), solo la primera unidad recibe bono de calidad.
  if (fertQualityLevel > 0) {
    const probs = getQualityProbabilities(getEffectiveFarmingLevel(), fertQualityLevel);
    const expectedFirstUnit =
      probs.pNormal * normalUnitSell +
      probs.pSilver * calcUnitSellPrice(crop, 1) +
      probs.pGold * calcUnitSellPrice(crop, 2) +
      probs.pIridium * calcUnitSellPrice(crop, 4);
    unitSell = Math.round(expectedFirstUnit);
    revenuePerHarvest = expectedFirstUnit + (crop.yieldPerHarvest - 1) * normalUnitSell;
  }

  const { daysRemaining, extraSeasons, lastSeason } = getCropDaysWindow(crop);
  const canHarvest = daysRemaining >= effectiveGrow;
  const harvests = canHarvest
    ? (crop.regrow > 0 ? 1 + Math.floor((daysRemaining - effectiveGrow) / crop.regrow) : 1)
    : 0;

  const totalCost = crop.seedCost * qty;
  const totalRevenue = Math.round(revenuePerHarvest * harvests * qty);
  const totalProfit = canHarvest ? totalRevenue - totalCost : -totalCost;

  // Días reales que ocupa el cultivo: días de crecimiento en cosecha única; hasta la última cosecha en rebrote.
  const daysOccupied = canHarvest
    ? (crop.regrow > 0 ? effectiveGrow + (harvests - 1) * crop.regrow : effectiveGrow)
    : 1;
  const profitPerDay = canHarvest
    ? Number(((revenuePerHarvest * harvests - crop.seedCost) / daysOccupied).toFixed(1))
    : 0;
  const lastDayToPlant = 28 - effectiveGrow;
  const lastDayLabel = extraSeasons > 0
    ? `${SEASON_NAMES[lastSeason]} ${lastDayToPlant}`
    : `Día ${lastDayToPlant}`;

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
  const allowed = getSeasonCrops(state.season); // Cultivos de la estación, desde la API
  select.innerHTML = allowed
    .map((c) => `<option value="${c.id}" data-icon="${getCropIconUrl(c)}">${c.name} (${c.seedCost}g · ${c.growDays}d)</option>`)
    .join('');
  refreshIconSelect(select);
}

function renderEconomyTable() {
  const tbody = document.getElementById('active-crops-tbody');
  const catalog = getSeasonCrops(state.season); // Cultivos de la estación, desde la API
  const activeList = state.activeCropsBySeason[state.season] || [];
  const daysLeft = 28 - state.day;

  const daysLabel = daysLeft === 1 ? 'Queda 1 día' : `Quedan ${daysLeft} días`;
  document.getElementById('days-left-badge').textContent = `${daysLabel} en ${SEASON_NAMES[state.season]}`;
  document.getElementById('econ-season-pill').textContent = `Solo cultivos de ${SEASON_NAMES[state.season]}`;
  const budgetBar = document.getElementById('econ-budget-summary');

  if (cropsLoadFailed && cropsCatalog.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="9">No se pudo cargar el catálogo de cultivos. Revisa que el servidor esté funcionando.</td></tr>';
    if (budgetBar) budgetBar.hidden = true;
    const kpiCrop = document.getElementById('kpi-best-crop');
    const kpiCropSub = document.getElementById('kpi-best-crop-sub');
    if (kpiCrop) kpiCrop.textContent = '—';
    if (kpiCropSub) kpiCropSub.textContent = 'Sin datos de cultivos';
    return;
  }

  if (activeList.length === 0) {
    // Mensaje especial en invierno, porque casi no hay semillas que comprar con oro.
    const emptyMessage = state.season === 'winter'
      ? 'En invierno casi no hay semillas que comprar con oro (solo el higo chumbo); las demás se consiguen por trueque.'
      : 'No hay cultivos agregados para esta estación. Agrega semillas arriba para simular tu inversión.';
    tbody.innerHTML = `<tr><td colspan="9">${emptyMessage}</td></tr>`;
    if (budgetBar) budgetBar.hidden = true;
    const kpiCrop = document.getElementById('kpi-best-crop');
    const kpiCropSub = document.getElementById('kpi-best-crop-sub');
    // Si la tabla está vacía (ej. partida recién cargada), recomienda el mejor cultivo viable del catálogo.
    let bestCatalogCrop = null;
    catalog.forEach((crop) => {
      const m = calcCropMetrics(crop, 1);
      if (m.canHarvest && (!bestCatalogCrop || m.profitPerDay > bestCatalogCrop.profitPerDay)) {
        bestCatalogCrop = { name: crop.name, seedCost: crop.seedCost, profitPerDay: m.profitPerDay };
      }
    });
    if (bestCatalogCrop) {
      if (kpiCrop) kpiCrop.textContent = bestCatalogCrop.name;
      if (kpiCropSub) {
        kpiCropSub.textContent = `${bestCatalogCrop.profitPerDay}g/día · Semilla: ${bestCatalogCrop.seedCost}g `;
      }
    } else {
      if (kpiCrop) kpiCrop.textContent = '—';
      if (kpiCropSub) {
        kpiCropSub.textContent = state.season === 'winter'
          ? 'Sin cultivos de invierno viables hoy'
          : 'Ningún cultivo alcanza a cosecharse';
      }
    }
    return;
  }

  let bestCrop = null;
  let totalInvestment = 0;
  tbody.innerHTML = activeList.map((entry, idx) => {
    const crop = catalog.find((c) => c.id === entry.id);
    if (!crop) return '';
    const m = calcCropMetrics(crop, entry.qty);
    totalInvestment += m.totalCost;

    // Solo recomienda cultivos que sí alcancen a cosecharse en lo que resta de estación.
    if (m.canHarvest && (!bestCrop || m.profitPerDay > bestCrop.profitPerDay)) {
      bestCrop = { name: crop.name, seedCost: crop.seedCost, profitPerDay: m.profitPerDay };
    }

    const multiTag = m.extraSeasons > 0
      ? `<span class="multi-season-tag" title="Sobrevive hasta ${SEASON_NAMES[m.lastSeason]}">+${SEASON_NAMES[m.lastSeason]}</span>`
      : '';

    return `
      <tr>
        <td><strong>${crop.name}</strong>${multiTag}</td>
        <td>${entry.qty}</td>
        <td>${m.totalCost.toLocaleString()}g</td>
        <td>${m.effectiveGrow}d${crop.regrow ? ` (+${crop.regrow}d)` : ''}</td>
        <td>${m.lastDayLabel}</td>
        <td><strong>${m.profitPerDay}g/día</strong></td>
        <td>${m.totalProfit.toLocaleString()}g</td>
        <td class="${m.canHarvest ? 'status-ok' : 'status-late'}">
          ${m.canHarvest ? 'A tiempo' : 'Fuera de plazo'}
        </td>
        <td><button type="button" class="btn-mini" data-remove-crop="${idx}">Quitar</button></td>
      </tr>
    `;
  }).join('');

  if (budgetBar) {
    const remaining = state.budget - totalInvestment;
    const isOver = remaining < 0;
    budgetBar.hidden = false;
    budgetBar.classList.toggle('is-over-budget', isOver);
    budgetBar.innerHTML = `
      <span>Inversión total: <strong>${totalInvestment.toLocaleString()}g</strong> · Fondos: <strong>${state.budget.toLocaleString()}g</strong></span>
      <span class="${isOver ? 'budget-status-over' : 'budget-status-ok'}">
        ${isOver
          ? `Te faltan ${Math.abs(remaining).toLocaleString()}g para cubrir estas semillas`
          : `Te sobran ${remaining.toLocaleString()}g tras sembrar`}
      </span>
    `;
  }

  const kpiCrop = document.getElementById('kpi-best-crop');
  const kpiCropSub = document.getElementById('kpi-best-crop-sub');
  if (bestCrop) {
    const sign = bestCrop.profitPerDay >= 0 ? '+' : '';
    if (kpiCrop) kpiCrop.textContent = bestCrop.name;
    if (kpiCropSub) kpiCropSub.textContent = `${sign}${bestCrop.profitPerDay}g/día · Semilla: ${bestCrop.seedCost}g`;
  } else {
    if (kpiCrop) kpiCrop.textContent = '—';
    if (kpiCropSub) kpiCropSub.textContent = 'Ningún cultivo alcanza a cosecharse';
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
    existing.qty += qty;
  } else {
    list.push({ id: cropId, qty });
  }
  renderEconomyTable();
  drawScatterChart();
  scheduleFarmSync();
});

let chartHitTargets = [];
let hoveredChartCropId = null;

// NUEVO: gráfica de dispersión en Canvas con títulos en ejes, colores por estado,
// separación de etiquetas y tooltip interactivo al pasar el cursor.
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

  const catalog = getSeasonCrops(state.season); // Cultivos de la estación, desde la API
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

  // Marca el mejor cultivo a tiempo para resaltarlo igual que en el KPI 1.
  let bestPoint = null;
  points.forEach((pt) => {
    if (pt.canHarvest && (!bestPoint || pt.y > bestPoint.y)) bestPoint = pt;
  });
  if (bestPoint) bestPoint.isBest = true;

  const padLeft = 64;
  const padRight = 22;
  const padTop = 30;
  const padBottom = 46;
  const plotW = Math.max(40, cssW - padLeft - padRight);
  const plotH = Math.max(40, cssH - padTop - padBottom);

  // Ejes principales
  ctx.strokeStyle = '#7e4926';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padLeft, padTop);
  ctx.lineTo(padLeft, padTop + plotH);
  ctx.lineTo(padLeft + plotW, padTop + plotH);
  ctx.stroke();

  // Títulos explícitos en ambos ejes
  ctx.fillStyle = '#7e4926';
  ctx.font = '700 11px Rubik, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText('Ganancia/día (g/d)', 4, padTop - 8);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText('Costo por semilla (g)', padLeft + plotW / 2, cssH - 2);

  if (points.length === 0) {
    chartHitTargets = [];
    const tooltip = document.getElementById('chart-tooltip');
    if (tooltip) tooltip.hidden = true;
    ctx.fillStyle = '#7e4926';
    ctx.font = '22px VT323, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      'Agrega cultivos en la pestaña Economía para graficar',
      padLeft + plotW / 2,
      padTop + plotH / 2,
      plotW - 24
    );
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    return;
  }

  // Guía de lectura en la esquina superior derecha
  if (cssW >= 360) {
    ctx.fillStyle = 'rgba(126, 73, 38, 0.78)';
    ctx.font = '600 10.5px Rubik, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText('↑ Más rentable · ← Más barato', padLeft + plotW, padTop - 8);
  }

  // Escala el eje Y con soporte para ganancias negativas (ej. Café) sin salirse del gráfico.
  const maxX = Math.max(100, ...points.map((p) => p.x)) * 1.15;
  const rawMinY = Math.min(0, ...points.map((p) => p.y));
  const minY = rawMinY < 0 ? rawMinY * 1.15 : 0;
  const maxY = Math.max(10, ...points.map((p) => p.y)) * 1.2;
  const rangeY = Math.max(1, maxY - minY);
  const yToCanvas = (val) => padTop + plotH - ((val - minY) / rangeY) * plotH;
  const accentColor = getComputedStyle(document.body).getPropertyValue('--accent').trim() || '#d948a0';

  // Si hay cultivos con pérdida, sombreado rojo muy suave y línea guía en 0g/d.
  if (minY < 0) {
    const zeroY = yToCanvas(0);
    ctx.fillStyle = 'rgba(184, 41, 47, 0.08)';
    ctx.fillRect(padLeft + 1, zeroY, plotW - 1, padTop + plotH - zeroY - 1);
  }

  // Guías discretas y marcas en ejes
  const ticks = 4;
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

    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(valY)}g/d`, padLeft - 6, gy);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`${Math.round(maxX * ratio)}g`, gx, padTop + plotH + 6);
  }

  if (minY < 0) {
    const zeroY = yToCanvas(0);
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
    ctx.fillText('0g/d', padLeft - 6, zeroY);
  }

  // Calcula posiciones de puntos y evita que sus etiquetas se encimen.
  ctx.font = '18px VT323, monospace';
  const plotted = points.map((pt) => {
    const px = padLeft + (pt.x / maxX) * plotW;
    const py = Math.min(padTop + plotH - 7, Math.max(padTop + 7, yToCanvas(pt.y)));
    const sign = pt.y > 0 ? '+' : '';
    const prefix = pt.isBest ? '★ ' : '';
    const label = `${prefix}${pt.name} (${sign}${pt.y}g/d)`;
    const labelW = ctx.measureText(label).width;
    const drawLeft = px + 11 + labelW > cssW - 6;
    const lx1 = drawLeft ? px - 11 - labelW : px + 11;
    const lx2 = drawLeft ? px - 11 : px + 11 + labelW;
    return {
      pt,
      px,
      py,
      label,
      drawLeft,
      lx1,
      lx2,
      labelY: Math.min(padTop + plotH - 10, Math.max(padTop + 10, py))
    };
  });

  // Ordena de arriba a abajo y desplaza ligeramente etiquetas que choquen entre sí.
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
    const { pt, px, py, label, drawLeft, labelY } = item;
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
    ctx.fillText(label, drawLeft ? px - 10 : px + 10, labelY);

    chartHitTargets.push({ px, py, radius: 16, pt });
  });

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function showChartTooltip(hit, container) {
  const tooltip = document.getElementById('chart-tooltip');
  if (!tooltip || !container) return;
  const { pt, px, py } = hit;
  const signDay = pt.y > 0 ? '+' : '';
  const signTot = pt.totalProfit > 0 ? '+' : '';
  const statusHtml = pt.canHarvest
    ? `<span class="status-ok">A tiempo · Último día: ${pt.lastDayLabel}</span>`
    : '<span class="status-late">Fuera de plazo (no alcanza a cosecharse)</span>';

  tooltip.innerHTML = `
    <strong class="chart-tooltip-title">${pt.isBest ? '★ ' : ''}${escapeHtml(pt.name)}</strong>
    <div>Semilla: <strong>${pt.x.toLocaleString()}g</strong> · Crecimiento: ${pt.effectiveGrow}d${pt.regrow ? ` (+${pt.regrow}d)` : ''}</div>
    <div>Ganancia diaria: <strong>${signDay}${pt.y}g/día</strong></div>
    <div>Total (${pt.qty} sem.): <strong>${signTot}${pt.totalProfit.toLocaleString()}g</strong></div>
    <div>${statusHtml}</div>
  `;
  tooltip.hidden = false;

  const pad = 8;
  const tipW = tooltip.offsetWidth || 210;
  const tipH = tooltip.offsetHeight || 90;
  const maxLeft = Math.max(pad, container.clientWidth - tipW - pad);
  const maxTop = Math.max(pad, container.clientHeight - tipH - pad);
  let left = px + 18;
  if (left > maxLeft) left = Math.max(pad, px - tipW - 10);
  let top = py - tipH / 2;
  top = Math.min(maxTop, Math.max(pad, top));
  tooltip.style.left = `${Math.round(left)}px`;
  tooltip.style.top = `${Math.round(top)}px`;
}

function hideChartTooltip() {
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
      if (hoveredChartCropId !== hit.pt.id) {
        hoveredChartCropId = hit.pt.id;
        drawScatterChart();
      }
      showChartTooltip(hit, scatterCanvasEl.parentElement);
    } else {
      scatterCanvasEl.style.cursor = 'default';
      hideChartTooltip();
    }
  });

  scatterCanvasEl.addEventListener('mouseleave', () => {
    scatterCanvasEl.style.cursor = 'default';
    hideChartTooltip();
  });

  scatterCanvasEl.addEventListener('click', (e) => {
    const hit = findHit(e);
    if (hit) {
      hoveredChartCropId = hit.pt.id;
      drawScatterChart();
      showChartTooltip(hit, scatterCanvasEl.parentElement);
    } else {
      hideChartTooltip();
    }
  });
}

// Redibuja la gráfica si cambia el tamaño del contenedor (ej. al cargarse Peligro Estacional o cambiar ventana)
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
