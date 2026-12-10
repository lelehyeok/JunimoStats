// =============================================================================
// relaciones.js — Buscador inverso de regalos, gustos compartidos y corazones
// =============================================================================

// =========================================
// 4. RELACIONES: COFRE INVERSO, CALCULADORA Y GRAFO
// =========================================
// Dibuja la pestaña Relaciones: usa los aldeanos visibles que llegan de la API, compara los
// regalos sin importar acentos ni mayúsculas y no truena si la lista está vacía.
function renderRelations() {
  const tagsBox = document.getElementById('selected-items');
  const resultsBox = document.getElementById('villager-results');
  const summaryBox = document.getElementById('summary-villager-results');

  tagsBox.innerHTML = state.chestItems.map((item, idx) => `
    <span class="inv-tag" title="${escapeHtml(item)}"><span class="inv-tag-text">${escapeHtml(item)}</span> <button type="button" data-remove-tag="${idx}" aria-label="Quitar">x</button></span>
  `).join('');

  tagsBox.querySelectorAll('[data-remove-tag]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.chestItems.splice(Number(btn.dataset.removeTag), 1);
      renderRelations();
      scheduleFarmSync();
    });
  });

  if (villagersLoadFailed && villagers.length === 0) {
    const errHtml = '<p class="dep-empty">No se pudieron cargar los aldeanos. Revisa que el servidor esté funcionando.</p>';
    resultsBox.innerHTML = errHtml;
    summaryBox.innerHTML = errHtml;
    const calcSelect = document.getElementById('calc-villager');
    if (calcSelect) {
      calcSelect.innerHTML = '<option value="">Sin datos de aldeanos</option>';
      refreshIconSelect(calcSelect);
    }
    const bdayBanner = document.getElementById('birthday-banner');
    if (bdayBanner) {
      bdayBanner.hidden = true;
      bdayBanner.innerHTML = '';
    }
    document.getElementById('kpi-next-bday').textContent = '—';
    document.getElementById('kpi-next-bday-sub').textContent = 'Sin datos de aldeanos';
    renderSharedTastes();
    return;
  }

  const visible = getVisibleVillagers();
  const normalized = state.chestItems.map(normalizeText);
  const matches = visible.map((v) => {
    const loved = v.loves.filter((gift) => normalized.includes(normalizeText(gift.name)));
    return { name: v.name, loved: loved.map((gift) => gift.name) };
  }).filter((m) => m.loved.length > 0);

  const cardsHtml = matches.length
    ? matches.map((m) => `
        <div class="inv-slot villager-slot">
          <strong>${m.name}</strong>
          <span class="match-love">Ama: ${m.loved.join(', ')}</span>
        </div>
      `).join('')
    : '<p class="dep-empty">Agrega ítems como Café, Amatista, Vino o Queso de cabra para encontrar coincidencias.</p>';

  resultsBox.innerHTML = cardsHtml;
  summaryBox.innerHTML = cardsHtml;

  // Busca el próximo cumpleaños en todo el ciclo anual (si ya no quedan en esta estación, pasa a la siguiente).
  const seasonOrder = ['spring', 'summer', 'fall', 'winter'];
  const todayOfYear = seasonOrder.indexOf(state.season) * 28 + (state.day - 1);
  const daysUntilBirthday = (v) => {
    const bdayOfYear = seasonOrder.indexOf(v.birthday.season) * 28 + (v.birthday.day - 1);
    return (bdayOfYear - todayOfYear + 112) % 112;
  };
  // Muestra un aviso discreto en el HUD cuando hoy es el cumpleaños de un aldeano visible.
  const todayBdays = visible.filter((v) => v.birthday.season === state.season && v.birthday.day === state.day);
  const bdayBanner = document.getElementById('birthday-banner');
  if (bdayBanner) {
    if (todayBdays.length > 0) {
      const names = todayBdays.map((v) => v.name).join(' y ');
      bdayBanner.innerHTML = `<img class="pixel-icon-sm" src="assets/img/HeartIconLarge.png" alt=""><span>¡Hoy es cumpleaños de ${names}!</span>`;
      bdayBanner.hidden = false;
    } else {
      bdayBanner.hidden = true;
      bdayBanner.innerHTML = '';
    }
  }

  const nextBday = [...visible].sort((a, b) => daysUntilBirthday(a) - daysUntilBirthday(b))[0];
  const kpiNextBdayEl = document.getElementById('kpi-next-bday');
  const kpiBdayCard = kpiNextBdayEl?.closest?.('.kpi-slot');
  if (nextBday) {
    const isToday = daysUntilBirthday(nextBday) === 0;
    const when = isToday
      ? '¡Hoy!'
      : (nextBday.birthday.season === state.season
          ? `Día ${nextBday.birthday.day}`
          : `${SEASON_NAMES[nextBday.birthday.season]} ${nextBday.birthday.day}`);
    kpiNextBdayEl.textContent = `${nextBday.name} (${when})`;
    document.getElementById('kpi-next-bday-sub').textContent =
      `Ama: ${nextBday.loves.slice(0, 2).map((gift) => gift.name).join(', ')}`;
    if (kpiBdayCard) kpiBdayCard.classList.toggle('is-birthday-today', isToday);
  } else {
    kpiNextBdayEl.textContent = '—';
    document.getElementById('kpi-next-bday-sub').textContent = '';
    if (kpiBdayCard) kpiBdayCard.classList.remove('is-birthday-today');
  }

  renderSharedTastes(); // La red de gustos compartidos ahora se dibuja aparte
}

// Red de gustos compartidos del aldeano elegido en su selector. Muestra solo los
// regalos que él ama y que también aman otros aldeanos visibles, de más a menos compartido.
function renderSharedTastes() {
  const select = document.getElementById('shared-villager-select');
  const sharedGrid = document.getElementById('shared-tastes-grid');
  if (!select) return;

  if (villagersLoadFailed && villagers.length === 0) {
    if (sharedGrid) {
      sharedGrid.innerHTML = '<p class="dep-empty">No se pudieron cargar los aldeanos. Revisa que el servidor esté funcionando.</p>';
    }
    select.innerHTML = '<option value="">Sin datos de aldeanos</option>';
    refreshIconSelect(select);
    return;
  }

  const visible = getVisibleVillagers();
  const chosen = visible.find((v) => v.key === select.value);
  if (!chosen) {
    sharedGrid.innerHTML = '<p class="dep-empty">Elige un aldeano para ver con quién comparte gustos.</p>';
    return;
  }

  const shared = chosen.loves
    .filter((gift) => !UNIVERSAL_LOVE_IDS.has(gift.itemId))
    .map((gift) => ({
      name: gift.name,
      others: visible
        .filter((v) => v.key !== chosen.key && v.loves.some((g) => g.itemId === gift.itemId))
        .map((v) => v.name)
    }))
    .filter((gift) => gift.others.length > 0)
    .sort((a, b) => b.others.length - a.others.length || a.name.localeCompare(b.name, 'es'));

  sharedGrid.innerHTML = shared.length
    ? shared.map((gift) => `
        <div class="inv-slot graph-node-card">
          <span class="graph-node-title">${gift.name}</span>
          <span class="graph-links">Lo comparte con: ${gift.others.join(' · ')}</span>
        </div>
      `).join('')
    : `<p class="dep-empty">Ningún regalo de ${chosen.name} lo ama otro aldeano visible.</p>`;
}

// Al cambiar de aldeano se vuelve a dibujar la red de gustos compartidos.
const sharedVillagerSelect = document.getElementById('shared-villager-select');
if (sharedVillagerSelect) sharedVillagerSelect.addEventListener('change', renderSharedTastes);

function showGiftInputError(message) {
  const errEl = document.getElementById('gift-input-error');
  if (!errEl) return;
  errEl.textContent = message;
  errEl.hidden = false;
}

function clearGiftInputError() {
  const errEl = document.getElementById('gift-input-error');
  if (!errEl) return;
  errEl.textContent = '';
  errEl.hidden = true;
}

// Solo permite añadir regalos que existen en el catálogo oficial de regalos amados.
function addChestTag() {
  const input = document.getElementById('item-tag-input');
  const val = input.value.trim().slice(0, MAX_SEARCH_LENGTH);
  if (!val) return;

  const norm = normalizeText(val);
  const officialName = validGiftNameByNorm.get(norm);
  if (!officialName) {
    showGiftInputError('Ese objeto no existe en el catálogo de regalos amados. Elige uno de la lista.');
    return;
  }

  clearGiftInputError();
  if (!state.chestItems.some((i) => normalizeText(i) === norm)) {
    state.chestItems.push(officialName);
    scheduleFarmSync();
  }
  input.value = '';
  renderRelations();
}

const itemTagInput = document.getElementById('item-tag-input');
document.getElementById('add-tag-btn').addEventListener('click', addChestTag);
itemTagInput.addEventListener('input', () => {
  clearGiftInputError();
  if (itemTagInput.value.length > MAX_SEARCH_LENGTH) {
    itemTagInput.value = itemTagInput.value.slice(0, MAX_SEARCH_LENGTH);
  }
});
itemTagInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    addChestTag();
  }
});

// Máximo de corazones según la relación: casados y compañeros de cuarto 14;
// en citas y comprometidos 10; con simple amistad, 8 si se puede romancear (hasta darle el
// ramo) y 10 si no. Los textos 'Roommate' y 'Engaged' son los del código del juego y aún no
// se han confirmado con una partida; si el XML usa otros, cae en la regla de amistad.
function getHeartCap(villager, status) {
  if (status === 'Married' || status === 'Roommate') return 14;
  if (status === 'Dating' || status === 'Engaged') return 10;
  return villager.canBeRomanced ? 8 : 10;
}

// Devuelve los puntos y la relación que la partida guarda de ese aldeano, o null.
function getSavedFriendship(villager) {
  return villager && state.friendship ? state.friendship[villager.key] || null : null;
}

// Rellena los corazones actuales desde la partida (0 si aún no conoces al aldeano)
// y ajusta la meta mínima para que nunca quede por debajo de los corazones actuales en una partida cargada.
function fillHeartsFromSave() {
  const villagerSelect = document.getElementById('calc-villager');
  const currentInput = document.getElementById('calc-current-hearts');
  const targetInput = document.getElementById('calc-target-hearts');
  if (!villagerSelect || !currentInput) return;

  const villager = villagers.find((v) => v.key === villagerSelect.value);
  const saved = getSavedFriendship(villager);
  if (saved) {
    currentInput.value = Math.floor(saved.points / 250);
    currentInput.dataset.points = saved.points;
  } else {
    delete currentInput.dataset.points;
    if (state.saveLoaded) {
      currentInput.value = 0;
    }
  }

  if (targetInput) {
    const cap = villager ? getHeartCap(villager, saved && saved.status) : 10;
    const inputMax = getHeartInputMax(villager, cap);
    const currentHearts = Math.min(inputMax, Math.max(0, Number(currentInput.value) || 0));
    const targetMin = state.saveLoaded ? Math.min(inputMax, Math.max(1, currentHearts)) : 1;
    targetInput.min = targetMin;
    targetInput.max = inputMax;

    const currentTarget = Number(targetInput.value);
    if (!Number.isFinite(currentTarget) || currentTarget < targetMin) {
      targetInput.value = Math.min(inputMax, Math.max(targetMin, cap));
    } else if (currentTarget > inputMax) {
      targetInput.value = inputMax;
    }
  }
}

function getHeartInputMax(villager, cap) {
  return (villager && villager.canBeRomanced) || cap === 14 ? 14 : 10;
}

// Puntos exactos de regalo de cumpleaños (×8) en Stardew Valley 1.6 por cada nivel de regalo.
const BIRTHDAY_PTS_BY_GIFT_TIER = {
  80: 640,
  88: 704,
  100: 800,
  120: 960,
  45: 360,
  49: 396,
  56: 450,
  67: 540
};

// Ahora usa al aldeano elegido: respeta su máximo de corazones, usa los
// puntos exactos de la partida, contempla cumpleaños (×8) y cruza con tus cofres.
function updateHeartCalculator() {
  const out = document.getElementById('heart-calc-text');
  if (villagersLoadFailed && villagers.length === 0) {
    if (out) out.textContent = 'No se pudieron cargar los aldeanos. Revisa que el servidor esté funcionando.';
    return;
  }

  const villager = villagers.find((v) => v.key === document.getElementById('calc-villager').value);
  const saved = getSavedFriendship(villager);
  const cap = villager ? getHeartCap(villager, saved && saved.status) : 10;
  const inputMax = getHeartInputMax(villager, cap);

  const currentInput = document.getElementById('calc-current-hearts');
  const targetInput = document.getElementById('calc-target-hearts');
  // La casilla de regalo de cumpleaños (×8) solo se habilita si hoy es el cumpleaños del aldeano.
  const isBirthdayToday = Boolean(
    villager && villager.birthday &&
    villager.birthday.season === state.season &&
    villager.birthday.day === state.day
  );
  const birthdayCheckbox = document.getElementById('calc-include-birthday');
  if (birthdayCheckbox) {
    birthdayCheckbox.disabled = !isBirthdayToday;
    if (!isBirthdayToday) {
      birthdayCheckbox.checked = false;
      const bdayText = villager?.birthday
        ? `${SEASON_NAMES[villager.birthday.season]} ${villager.birthday.day}`
        : '';
      birthdayCheckbox.title = bdayText
        ? `Solo disponible el día de su cumpleaños (${bdayText})`
        : '';
    } else {
      birthdayCheckbox.title = `¡Hoy es el cumpleaños de ${villager.name}!`;
    }
    if (birthdayCheckbox.parentElement) {
      birthdayCheckbox.parentElement.title = birthdayCheckbox.title;
    }
  }
  const includeBirthday = isBirthdayToday && Boolean(birthdayCheckbox?.checked);
  const bookCheckbox = document.getElementById('calc-friendship-book');
  const hasFriendshipBook = state.saveLoaded
    ? Boolean(state.hasFriendshipBook)
    : Boolean(bookCheckbox?.checked);
  currentInput.max = inputMax;
  targetInput.max = inputMax;

  if (!state.saveLoaded && currentInput.value !== '') {
    clampIntegerInput(currentInput, 0, inputMax, 0, { allowEmpty: true });
  }
  const currentHearts = Math.min(inputMax, Math.max(0, Number(currentInput.value) || 0));
  const targetMin = state.saveLoaded ? Math.min(inputMax, Math.max(1, currentHearts)) : 1;
  targetInput.min = targetMin;

  if (targetInput.value !== '') {
    // Permite escribir dígitos intermedios (ej. "1" antes de "14") y ajusta el límite inferior al salir del campo.
    clampIntegerInput(targetInput, 0, inputMax, targetMin, { allowEmpty: true });
  }

  const basePtsPerGift = Number(document.getElementById('calc-gift-tier').value) || 80;
  const baseBirthdayPts = BIRTHDAY_PTS_BY_GIFT_TIER[basePtsPerGift] || basePtsPerGift * 8;
  // Libro "Amistad 101" (+10% en Farmer::changeFriendship con truncamiento entero).
  const ptsPerGift = hasFriendshipBook ? Math.floor((basePtsPerGift * 11) / 10) : basePtsPerGift;
  const birthdayPts = hasFriendshipBook ? Math.floor((baseBirthdayPts * 11) / 10) : baseBirthdayPts;
  const bookSuffix = hasFriendshipBook ? ' · incluye +10% de Amistad 101' : '';
  const rawTarget = Number(targetInput.value);
  const fallbackTarget = Math.min(inputMax, Math.max(targetMin, Math.min(8, inputMax)));
  const wantedTarget = Number.isFinite(rawTarget) && rawTarget > 0
    ? Math.min(inputMax, Math.max(targetMin, rawTarget))
    : fallbackTarget;
  const target = Math.min(wantedTarget, cap);
  const currentPts = currentInput.dataset.points
    ? Number(currentInput.dataset.points)
    : currentHearts * 250;
  const lines = [];

  const usingSavedPts = Boolean(currentInput.dataset.points);
  if (saved && usingSavedPts) {
    lines.push(`Según tu partida tienes ${saved.points} puntos (${Math.floor(saved.points / 250)} corazones).`);
  } else if (saved) {
    lines.push(`En tu partida tienes ${saved.points} puntos (${Math.floor(saved.points / 250)} corazones); simulando desde ${Math.floor(currentPts / 250)}.`);
  }

  const neededPts = target * 250 - currentPts;
  if (neededPts <= 0) {
    lines.push('Ya alcanzaste esa meta de corazones.');
  } else if (includeBirthday) {
    const remainingAfterBday = Math.max(0, neededPts - birthdayPts);
    if (remainingAfterBday === 0) {
      lines.push(`Necesitas ${neededPts} puntos: te basta 1 regalo en su cumpleaños (+${birthdayPts} pts${bookSuffix}).`);
    } else {
      const restGifts = Math.ceil(remainingAfterBday / ptsPerGift);
      const weeks = Math.ceil(restGifts / 2);
      lines.push(`Necesitas ${neededPts} puntos: 1 regalo en su cumpleaños (+${birthdayPts} pts) + ${restGifts} ${restGifts === 1 ? 'regalo normal' : 'regalos normales'} (${weeks} ${weeks === 1 ? 'semana' : 'semanas'}${bookSuffix}).`);
    }
  } else {
    const totalGifts = Math.ceil(neededPts / ptsPerGift);
    const weeks = Math.ceil(totalGifts / 2);
    lines.push(`Necesitas ${neededPts} puntos: aprox. ${totalGifts} regalos (${weeks} ${weeks === 1 ? 'semana' : 'semanas'} dando 2 regalos/semana${bookSuffix}).`);
  }

  if (villager && wantedTarget > cap) {
    let hint = '';
    if (villager.canBeRomanced && cap === 8) {
      hint = ' Para pasar de 8 necesitas darle el ramo (con él llegas a 10) y casarte para llegar a 14.';
    } else if (villager.canBeRomanced && cap === 10) {
      hint = ' Para pasar de 10 necesitas casarte (llegas a 14).';
    }
    lines.push(`Con ${villager.name} el máximo ahora es ${cap} corazones.${hint}`);
  }

  if (villager) {
    if (Array.isArray(state.availableItems) && state.availableItems.length > 0) {
      const qtyByItemId = new Map();
      state.availableItems.forEach((entry) => {
        qtyByItemId.set(entry.itemId, (qtyByItemId.get(entry.itemId) || 0) + (entry.quantity || 0));
      });
      const ownedLoves = villager.loves
        .filter((gift) => (qtyByItemId.get(gift.itemId) || 0) > 0)
        .sort((a, b) => Number(UNIVERSAL_LOVE_IDS.has(a.itemId)) - Number(UNIVERSAL_LOVE_IDS.has(b.itemId)))
        .slice(0, 5)
        .map((gift) => `${gift.name} (x${qtyByItemId.get(gift.itemId)})`);
      if (ownedLoves.length > 0) {
        lines.push(`<span class="heart-chest-note">Tienes en cofres: ${ownedLoves.join(', ')}.</span>`);
      }
    }

    const ideas = villager.loves
      .filter((gift) => !UNIVERSAL_LOVE_IDS.has(gift.itemId))
      .slice(0, 6)
      .map((gift) => gift.name);
    if (ideas.length > 0) lines.push(`Regalos que ama: ${ideas.join(', ')}.`);
  }

  out.innerHTML = lines.join('<br>');
}

const calcCurrentHeartsInput = document.getElementById('calc-current-hearts');
const calcTargetHeartsInput = document.getElementById('calc-target-hearts');
blockNonIntegerKeys(calcCurrentHeartsInput);
blockNonIntegerKeys(calcTargetHeartsInput);

// Al cambiar de aldeano se rellenan los corazones con los de la partida; si escribes
// los corazones a mano, se dejan de usar los puntos exactos de la partida.
document.getElementById('calc-villager').addEventListener('change', () => {
  fillHeartsFromSave();
  updateHeartCalculator();
});
calcCurrentHeartsInput.addEventListener('input', () => {
  if (state.saveLoaded) return;
  delete calcCurrentHeartsInput.dataset.points;
  updateHeartCalculator();
});
calcCurrentHeartsInput.addEventListener('blur', () => {
  if (state.saveLoaded) return;
  const maxVal = Number(calcCurrentHeartsInput.max) || 14;
  clampIntegerInput(calcCurrentHeartsInput, 0, maxVal, 0);
  updateHeartCalculator();
});
calcTargetHeartsInput.addEventListener('input', updateHeartCalculator);
calcTargetHeartsInput.addEventListener('blur', () => {
  const minVal = Number(calcTargetHeartsInput.min) || 1;
  const maxVal = Number(calcTargetHeartsInput.max) || 14;
  const fallback = Math.min(maxVal, Math.max(minVal, Math.min(8, maxVal)));
  clampIntegerInput(calcTargetHeartsInput, minVal, maxVal, fallback);
  updateHeartCalculator();
});
document.getElementById('calc-gift-tier').addEventListener('change', updateHeartCalculator);
const calcIncludeBirthday = document.getElementById('calc-include-birthday');
if (calcIncludeBirthday) calcIncludeBirthday.addEventListener('change', updateHeartCalculator);
const calcFriendshipBook = document.getElementById('calc-friendship-book');
if (calcFriendshipBook) {
  calcFriendshipBook.addEventListener('change', () => {
    if (state.saveLoaded) return;
    state.hasFriendshipBook = calcFriendshipBook.checked;
    updateHeartCalculator();
  });
}

// =========================================
// Diseño de buscador de regalos (haro no la borres again)
// =========================================
(function setupGiftDropdown() {
  const input = document.getElementById('item-tag-input');
  const addBtn = document.getElementById('add-tag-btn');
  if (!input) return;

  const datalist = document.getElementById(input.getAttribute('list'));
  if (!datalist) return;

  input.removeAttribute('list');
  input.setAttribute('autocomplete', 'off');

  const wrap = document.createElement('div');
  wrap.className = 'gift-autocomplete';

  const menu = document.createElement('ul');
  menu.className = 'gift-autocomplete-menu';

  input.parentNode.insertBefore(wrap, input);
  wrap.appendChild(input);
  wrap.appendChild(menu);

  let activeIndex = -1;

  function closeMenu() {
    wrap.classList.remove('open');
    activeIndex = -1;
  }

  function updateActiveItem() {
    const items = menu.querySelectorAll('li');
    for (let i = 0; i < items.length; i++) {
      items[i].classList.toggle('is-active', i === activeIndex);
    }
    if (activeIndex >= 0 && items[activeIndex]) {
      items[activeIndex].scrollIntoView({ block: 'nearest' });
    }
  }

  function selectValue(val) {
    input.value = val;
    closeMenu();
    if (addBtn) addBtn.click();
  }

  function showMenu() {
    const query = normalizeText(input.value.trim());
    let html = '';

    for (let i = 0; i < datalist.options.length; i++) {
      const val = datalist.options[i].value;
      if (!query || normalizeText(val).indexOf(query) !== -1) {
        html += '<li>' + val + '</li>';
      }
    }

    menu.innerHTML = html;
    activeIndex = -1;
    wrap.classList.toggle('open', html !== '');
  }

  menu.addEventListener('click', (e) => {
    if (e.target.tagName !== 'LI') return;
    e.stopPropagation();
    selectValue(e.target.textContent);
  });

  input.addEventListener('focus', showMenu);
  input.addEventListener('input', showMenu);
  input.addEventListener('click', (e) => {
    e.stopPropagation();
    showMenu();
  });

  // Fase de captura (true) para interceptar Enter antes del listener original de app.js
  input.addEventListener('keydown', (e) => {
    const isOpen = wrap.classList.contains('open');
    const items = menu.querySelectorAll('li');

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) showMenu();
      const currentItems = menu.querySelectorAll('li');
      if (currentItems.length === 0) return;
      activeIndex = (activeIndex + 1) % currentItems.length;
      updateActiveItem();
    } else if (e.key === 'ArrowUp') {
      if (!isOpen || items.length === 0) return;
      e.preventDefault();
      activeIndex = activeIndex <= 0 ? items.length - 1 : activeIndex - 1;
      updateActiveItem();
    } else if (e.key === 'Enter') {
      if (isOpen && activeIndex >= 0 && items[activeIndex]) {
        e.preventDefault();
        e.stopPropagation();
        selectValue(items[activeIndex].textContent);
      } else {
        closeMenu();
      }
    } else if (e.key === 'Escape') {
      closeMenu();
    }
  }, true);

  document.addEventListener('click', closeMenu);
})();
