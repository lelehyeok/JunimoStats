function renderRelations() {
  const tagsBox = document.getElementById('selected-items');
  const resultsBox = document.getElementById('villager-results');
  const summaryBox = document.getElementById('summary-villager-results');

  tagsBox.innerHTML = state.chestItems.map((item, idx) => {
    const displayName = resolveGiftDisplayName(item);
    return `
    <span class="inv-tag" title="${escapeHtml(displayName)}"><span class="inv-tag-text">${escapeHtml(displayName)}</span> <button type="button" data-remove-tag="${idx}" aria-label="${escapeHtml(t('rel.removeTagAria', { item: displayName }))}">x</button></span>
  `;
  }).join('');

  tagsBox.querySelectorAll('[data-remove-tag]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.chestItems.splice(Number(btn.dataset.removeTag), 1);
      renderRelations();
      scheduleFarmSync();
    });
  });

  if (villagersLoadFailed && villagers.length === 0) {
    const errHtml = `<p class="dep-empty">${escapeHtml(t('rel.loadError'))}</p>`;
    resultsBox.innerHTML = errHtml;
    summaryBox.innerHTML = errHtml;
    const calcSelect = document.getElementById('calc-villager');
    if (calcSelect) {
      calcSelect.innerHTML = `<option value="">${escapeHtml(t('rel.noDataOption'))}</option>`;
      refreshIconSelect(calcSelect);
    }
    const bdayBanner = document.getElementById('birthday-banner');
    if (bdayBanner) {
      bdayBanner.hidden = true;
      bdayBanner.innerHTML = '';
    }
    document.getElementById('kpi-next-bday').textContent = '—';
    document.getElementById('kpi-next-bday-sub').textContent = t('kpi.noVillagersData');
    renderSharedTastes();
    return;
  }

  const visible = getVisibleVillagers();
  const chestItemIds = new Set();
  const chestNormalizedNames = new Set();
  state.chestItems.forEach((chestName) => {
    const itemId = resolveGiftItemId(chestName);
    if (itemId) {
      // solo compara por itemId cuando está resuelto (evita colisiones como "Helado" 233 vs Ice_Cream_Sundae)
      chestItemIds.add(itemId);
      return;
    }
    const displayNorm = normalizeText(resolveGiftDisplayName(chestName));
    if (displayNorm) chestNormalizedNames.add(displayNorm);
    const rawNorm = normalizeText(String(chestName || ''));
    if (rawNorm) chestNormalizedNames.add(rawNorm);
  });

  const matches = visible.map((v) => {
    const seenNames = new Set();
    const loved = [];
    v.loves.forEach((gift) => {
      const matched =
        (gift.itemId && chestItemIds.has(String(gift.itemId))) ||
        chestNormalizedNames.has(normalizeText(gift.name));
      if (!matched) return;
      const norm = normalizeText(gift.name);
      if (seenNames.has(norm)) return;
      seenNames.add(norm);
      loved.push(gift.name);
    });
    return { name: v.name, loved };
  }).filter((m) => m.loved.length > 0);

  const cardsHtml = matches.length
    ? matches.map((m) => `
        <div class="inv-slot villager-slot">
          <strong>${escapeHtml(m.name)}</strong>
          <span class="match-love">${escapeHtml(t('rel.lovesLabel'))} ${m.loved.map(escapeHtml).join(', ')}</span>
        </div>
      `).join('')
    : `<p class="dep-empty">${escapeHtml(t('rel.emptyChestHint'))}</p>`;

  resultsBox.innerHTML = cardsHtml;
  summaryBox.innerHTML = cardsHtml;

  // año de Stardew = 112 días (4 × 28); el módulo envuelve de invierno a primavera
  const seasonOrder = ['spring', 'summer', 'fall', 'winter'];
  const todayOfYear = seasonOrder.indexOf(state.season) * 28 + (state.day - 1);
  const visibleWithBirthday = visible.filter(hasValidBirthday);
  const daysUntilBirthday = (v) => {
    const bdayOfYear = seasonOrder.indexOf(v.birthday.season) * 28 + (Number(v.birthday.day) - 1);
    return (bdayOfYear - todayOfYear + 112) % 112;
  };
  const todayBdays = visibleWithBirthday.filter(
    (v) => v.birthday.season === state.season && Number(v.birthday.day) === state.day
  );
  const bdayBanner = document.getElementById('birthday-banner');
  if (bdayBanner) {
    if (todayBdays.length > 0) {
      const names = todayBdays.map((v) => v.name).join(t('rel.andJoiner'));
      const bannerText = t('rel.birthdayBanner', { names });
      bdayBanner.innerHTML = `<img class="pixel-icon-sm" src="assets/img/HeartIconLarge.png" alt=""><span>${escapeHtml(bannerText)}</span>`;
      bdayBanner.hidden = false;
    } else {
      bdayBanner.hidden = true;
      bdayBanner.innerHTML = '';
    }
  }

  const nextBday = [...visibleWithBirthday].sort((a, b) => daysUntilBirthday(a) - daysUntilBirthday(b))[0];
  const kpiNextBdayEl = document.getElementById('kpi-next-bday');
  const kpiBdayCard = kpiNextBdayEl?.closest?.('.kpi-slot');
  if (nextBday) {
    const isToday = daysUntilBirthday(nextBday) === 0;
    const when = isToday
      ? t('rel.today')
      : (nextBday.birthday.season === state.season
          ? t('rel.birthdayDaySameSeason', { day: nextBday.birthday.day })
          : t('rel.birthdaySeasonDay', {
              season: getSeasonName(nextBday.birthday.season),
              day: nextBday.birthday.day
            }));
    kpiNextBdayEl.textContent = `${nextBday.name} (${when})`;
    const topLoves = [];
    const seenTopLoves = new Set();
    for (const gift of nextBday.loves) {
      const norm = normalizeText(gift.name);
      if (seenTopLoves.has(norm)) continue;
      seenTopLoves.add(norm);
      topLoves.push(gift.name);
      if (topLoves.length >= 2) break;
    }
    document.getElementById('kpi-next-bday-sub').textContent =
      `${t('rel.lovesLabel')} ${topLoves.join(', ')}`;
    if (kpiBdayCard) kpiBdayCard.classList.toggle('is-birthday-today', isToday);
  } else {
    kpiNextBdayEl.textContent = '—';
    document.getElementById('kpi-next-bday-sub').textContent = '';
    if (kpiBdayCard) kpiBdayCard.classList.remove('is-birthday-today');
  }

  renderSharedTastes();
}

function renderSharedTastes() {
  const select = document.getElementById('shared-villager-select');
  const sharedGrid = document.getElementById('shared-tastes-grid');
  if (!select) return;

  if (villagersLoadFailed && villagers.length === 0) {
    if (sharedGrid) {
      sharedGrid.innerHTML = `<p class="dep-empty">${escapeHtml(t('rel.loadError'))}</p>`;
    }
    select.innerHTML = `<option value="">${escapeHtml(t('rel.noDataOption'))}</option>`;
    refreshIconSelect(select);
    return;
  }

  const visible = getVisibleVillagers();
  const chosen = visible.find((v) => v.key === select.value);
  if (!chosen) {
    sharedGrid.innerHTML = `<p class="dep-empty">${escapeHtml(t('rel.sharedEmptySelect'))}</p>`;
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
    .sort((a, b) => b.others.length - a.others.length || a.name.localeCompare(b.name, getLang()));

  sharedGrid.innerHTML = shared.length
    ? shared.map((gift) => `
        <div class="inv-slot graph-node-card">
          <span class="graph-node-title">${escapeHtml(gift.name)}</span>
          <span class="graph-links">${escapeHtml(t('rel.sharedWith'))} ${gift.others.map(escapeHtml).join(' · ')}</span>
        </div>
      `).join('')
    : `<p class="dep-empty">${escapeHtml(t('rel.sharedNone', { name: chosen.name }))}</p>`;
}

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

function addChestTag() {
  const input = document.getElementById('item-tag-input');
  const val = input.value.trim().slice(0, MAX_SEARCH_LENGTH);
  if (!val) return;

  const resolved = resolveGiftInput(val);
  if (!resolved) {
    showGiftInputError(t('rel.invalidGiftError'));
    return;
  }

  clearGiftInputError();
  const isDuplicate = resolved.itemId
    ? state.chestItems.some((existing) => resolveGiftItemId(existing) === resolved.itemId)
    : state.chestItems.some(
        (existing) => normalizeText(resolveGiftDisplayName(existing)) === normalizeText(resolved.displayName)
      );
  if (!isDuplicate) {
    state.chestItems.push(resolved.displayName);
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

// tope: Married/Roommate 14, Dating/Engaged 10, amistad 8 si es romanceable (sin ramo) o 10
// Roommate y Engaged no se vieron en las 4 partidas; otro texto cae en amistad
function getHeartCap(villager, status) {
  if (status === 'Married' || status === 'Roommate') return 14;
  if (status === 'Dating' || status === 'Engaged') return 10;
  return villager.canBeRomanced ? 8 : 10;
}

function getSavedFriendship(villager) {
  return villager && state.friendship ? state.friendship[villager.key] || null : null;
}

function fillHeartsFromSave() {
  const villagerSelect = document.getElementById('calc-villager');
  const currentInput = document.getElementById('calc-current-hearts');
  const targetInput = document.getElementById('calc-target-hearts');
  if (!villagerSelect || !currentInput) return;

  const villager = villagers.find((v) => v.key === villagerSelect.value);
  const saved = getSavedFriendship(villager);
  if (saved) {
    currentInput.value = Math.floor(saved.points / 250); // 250 puntos = 1 corazón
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

// tabla exacta (no base*8): en gustados multiplica 45*8=360 antes de calidad (396/450/540)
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

function updateHeartCalculator() {
  const out = document.getElementById('heart-calc-text');
  if (villagersLoadFailed && villagers.length === 0) {
    if (out) out.textContent = t('rel.loadError');
    return;
  }

  const villager = villagers.find((v) => v.key === document.getElementById('calc-villager').value);
  const saved = getSavedFriendship(villager);
  const saveCap = villager ? getHeartCap(villager, saved && saved.status) : 10;
  const inputMax = getHeartInputMax(villager, saveCap);
  const cap = (state.saveLoaded || saved) ? saveCap : inputMax;

  const currentInput = document.getElementById('calc-current-hearts');
  const targetInput = document.getElementById('calc-target-hearts');
  const isBirthdayToday = Boolean(
    villager && villager.birthday &&
    villager.birthday.season === state.season &&
    Number(villager.birthday.day) === state.day
  );
  const birthdayCheckbox = document.getElementById('calc-include-birthday');
  if (birthdayCheckbox) {
    birthdayCheckbox.disabled = !isBirthdayToday;
    if (!isBirthdayToday) {
      birthdayCheckbox.checked = false;
      const bdayText = hasValidBirthday(villager)
        ? t('rel.birthdaySeasonDay', {
            season: getSeasonName(villager.birthday.season),
            day: villager.birthday.day
          })
        : '';
      birthdayCheckbox.title = bdayText
        ? t('rel.bdayOnlyTooltip', { date: bdayText })
        : (villager ? t('rel.noBirthday') : '');
    } else {
      birthdayCheckbox.title = t('rel.bdayTodayTooltip', { name: villager.name });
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
    // permite escribir dígitos parciales ("1" antes de "14"); el mínimo se aplica en blur
    clampIntegerInput(targetInput, 0, inputMax, targetMin, { allowEmpty: true });
  }

  const basePtsPerGift = Number(document.getElementById('calc-gift-tier').value) || 80;
  const baseBirthdayPts = BIRTHDAY_PTS_BY_GIFT_TIER[basePtsPerGift] || basePtsPerGift * 8;
  // Amistad 101 aplica +10% con truncamiento entero (Math.floor)
  const ptsPerGift = hasFriendshipBook ? Math.floor((basePtsPerGift * 11) / 10) : basePtsPerGift;
  const birthdayPts = hasFriendshipBook ? Math.floor((baseBirthdayPts * 11) / 10) : baseBirthdayPts;
  const bookSuffix = hasFriendshipBook ? t('rel.bookSuffix') : '';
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
    lines.push(escapeHtml(t('rel.savedPointsExact', {
      points: saved.points,
      hearts: Math.floor(saved.points / 250)
    })));
  }

  const neededPts = target * 250 - currentPts;
  if (neededPts <= 0) {
    lines.push(escapeHtml(
      wantedTarget > cap
        ? t('rel.capReached', { cap })
        : t('rel.goalReached')
    ));
  } else if (includeBirthday) {
    const remainingAfterBday = Math.max(0, neededPts - birthdayPts);
    if (remainingAfterBday === 0) {
      lines.push(escapeHtml(t('rel.bdayGiftOnly', {
        pts: neededPts,
        bdayPts: birthdayPts,
        bookSuffix
      })));
    } else {
      const restGifts = Math.ceil(remainingAfterBday / ptsPerGift);
      const weeks = Math.ceil(restGifts / 2);
      const giftWord = t(restGifts === 1 ? 'rel.normalGiftOne' : 'rel.normalGiftMany');
      const weekWord = t(weeks === 1 ? 'rel.weekOne' : 'rel.weekMany');
      lines.push(escapeHtml(t('rel.bdayPlusGifts', {
        pts: neededPts,
        bdayPts: birthdayPts,
        count: restGifts,
        giftWord,
        weeks,
        weekWord,
        bookSuffix
      })));
    }
  } else {
    const totalGifts = Math.ceil(neededPts / ptsPerGift);
    const weeks = Math.ceil(totalGifts / 2);
    const giftWord = t(totalGifts === 1 ? 'rel.giftOne' : 'rel.giftMany');
    const weekWord = t(weeks === 1 ? 'rel.weekOne' : 'rel.weekMany');
    lines.push(escapeHtml(t('rel.giftsNeeded', {
      pts: neededPts,
      count: totalGifts,
      giftWord,
      weeks,
      weekWord,
      bookSuffix
    })));
  }

  if (villager && wantedTarget > cap) {
    let hint = '';
    if (villager.canBeRomanced && cap === 8) {
      hint = ` ${t('rel.capHintBouquet')}`;
    } else if (villager.canBeRomanced && cap === 10) {
      hint = ` ${t('rel.capHintMarriage')}`;
    }
    lines.push(escapeHtml(`${t('rel.capCurrentLine', { name: villager.name, cap })}${hint}`));
  }

  if (villager) {
    if (Array.isArray(state.availableItems) && state.availableItems.length > 0) {
      const qtyByItemId = new Map();
      state.availableItems.forEach((entry) => {
        qtyByItemId.set(entry.itemId, (qtyByItemId.get(entry.itemId) || 0) + (entry.quantity || 0));
      });
      const ownedLoves = villager.loves
        .filter((gift) => (qtyByItemId.get(gift.itemId) || 0) > 0)
        // prioriza regalos propios antes que los amores universales
        .sort((a, b) => Number(UNIVERSAL_LOVE_IDS.has(a.itemId)) - Number(UNIVERSAL_LOVE_IDS.has(b.itemId)))
        .slice(0, 5)
        .map((gift) => `${gift.name} (x${qtyByItemId.get(gift.itemId)})`);
      if (ownedLoves.length > 0) {
        lines.push(`<span class="heart-chest-note">${escapeHtml(t('rel.inChests', { items: ownedLoves.join(', ') }))}</span>`);
      }
    }

    const ideas = [];
    const seenIdeas = new Set();
    for (const gift of villager.loves) {
      if (UNIVERSAL_LOVE_IDS.has(gift.itemId)) continue;
      const norm = normalizeText(gift.name);
      if (seenIdeas.has(norm)) continue;
      seenIdeas.add(norm);
      ideas.push(gift.name);
      if (ideas.length >= 6) break;
    }
    if (ideas.length > 0) {
      lines.push(escapeHtml(t('rel.lovedGiftsList', { items: ideas.join(', ') })));
    }
  }

  out.innerHTML = lines.join('<br>');
}

const calcCurrentHeartsInput = document.getElementById('calc-current-hearts');
const calcTargetHeartsInput = document.getElementById('calc-target-hearts');
blockNonIntegerKeys(calcCurrentHeartsInput);
blockNonIntegerKeys(calcTargetHeartsInput);

document.getElementById('calc-villager').addEventListener('change', () => {
  fillHeartsFromSave();
  updateHeartCalculator();
});
calcCurrentHeartsInput.addEventListener('input', () => {
  if (state.saveLoaded) return;
  // al editar corazones a mano se descartan los puntos exactos de la partida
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
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-expanded', 'false');
  input.setAttribute('aria-controls', 'gift-autocomplete-menu');

  const wrap = document.createElement('div');
  wrap.className = 'gift-autocomplete';

  const menu = document.createElement('ul');
  menu.id = 'gift-autocomplete-menu';
  menu.className = 'gift-autocomplete-menu';
  menu.setAttribute('role', 'listbox');
  const menuLabel = input.getAttribute('aria-label') || (typeof t === 'function' ? t('rel.searchAria') : '');
  if (menuLabel) menu.setAttribute('aria-label', menuLabel);
  menu.setAttribute('data-i18n-aria', 'rel.searchAria');

  input.parentNode.insertBefore(wrap, input);
  wrap.appendChild(input);
  wrap.appendChild(menu);

  let activeIndex = -1;

  function closeMenu() {
    wrap.classList.remove('open');
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    activeIndex = -1;
  }

  function updateActiveItem() {
    const items = menu.querySelectorAll('li');
    for (let i = 0; i < items.length; i++) {
      const isActive = i === activeIndex;
      items[i].classList.toggle('is-active', isActive);
      items[i].setAttribute('aria-selected', isActive ? 'true' : 'false');
    }
    if (activeIndex >= 0 && items[activeIndex]) {
      input.setAttribute('aria-activedescendant', items[activeIndex].id);
      items[activeIndex].scrollIntoView({ block: 'nearest' });
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  }

  function selectValue(val) {
    input.value = val;
    closeMenu();
    if (addBtn) addBtn.click();
  }

  function showMenu() {
    const query = normalizeText(input.value.trim());
    const fragment = document.createDocumentFragment();
    let matchIndex = 0;

    for (let i = 0; i < datalist.options.length; i++) {
      const val = datalist.options[i].value;
      if (!query || normalizeText(val).indexOf(query) !== -1) {
        const li = document.createElement('li');
        li.id = `gift-opt-${matchIndex}`;
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', 'false');
        li.textContent = val;
        fragment.appendChild(li);
        matchIndex += 1;
      }
    }

    const hasMatches = matchIndex > 0;
    menu.textContent = '';
    menu.appendChild(fragment);
    activeIndex = -1;
    wrap.classList.toggle('open', hasMatches);
    input.setAttribute('aria-expanded', hasMatches ? 'true' : 'false');
    input.removeAttribute('aria-activedescendant');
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
    if (!wrap.classList.contains('open')) showMenu();
  });

  // Fase de captura (true) para interceptar Enter antes del listener bubble de relaciones.js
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
        e.stopImmediatePropagation();
        selectValue(items[activeIndex].textContent);
      } else {
        closeMenu();
      }
    } else if (e.key === 'Escape' || e.key === 'Tab') {
      closeMenu();
    }
  }, true);

  document.addEventListener('click', closeMenu);
})();
