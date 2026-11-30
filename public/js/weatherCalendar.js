(function initWeatherCalendar() {
  // =========================================
  // 1. CATÁLOGO DE CLIMAS Y FESTIVALES
  // =========================================
  const CALENDAR_SEASON_NAMES = {
    spring: 'Primavera',
    summer: 'Verano',
    fall: 'Otoño',
    winter: 'Invierno'
  };

  const WEATHER_TYPES = {
    sunny: {
      label: 'Soleado',
      short: 'Sol',
      note: 'Día despejado. Requiere regar cultivos y activa eventos soleados.',
      icon: 'assets/img/StatusSun.png'
    },
    rain: {
      label: 'Lluvia',
      short: 'Lluvia',
      note: 'Riega cultivos automáticamente. Habilita pesca de lluvia y aparece el Viejo Marinero.',
      icon: 'assets/img/StatusRain.png'
    },
    storm: {
      label: 'Tormenta',
      short: 'Tormenta',
      note: 'Cuenta como lluvia para riego y pesca. Los pararrayos interceptan rayos y generan Pilas.',
      icon: 'assets/img/StatusStorm.png'
    },
    green_rain: {
      label: 'Lluvia verde',
      short: 'L. Verde',
      note: 'Evento único de Verano. Riega cultivos y genera árboles de lluvia verde, musgo y helechos.',
      icon: 'assets/img/StatusGreenRain.png'
    },
    wind_spring: {
      label: 'Viento (Polen)',
      short: 'Viento',
      note: 'Brisa con polen en Primavera. Cuenta como día soleado para riego y eventos.',
      icon: 'assets/img/StatusWindSpring.png'
    },
    wind_fall: {
      label: 'Viento (Hojas)',
      short: 'Viento',
      note: 'Ráfagas con hojas en Otoño. Cuenta como día soleado para riego y eventos.',
      icon: 'assets/img/StatusWindFall.png'
    },
    snow: {
      label: 'Nieve',
      short: 'Nieve',
      note: 'Nevada invernal. Las semillas invernales siguen requiriendo riego diario.',
      icon: 'assets/img/StatusSnow.png'
    },
    festival: {
      label: 'Festival',
      short: 'Festival',
      note: 'El clima siempre es soleado y despejado durante los festivales del pueblo.',
      icon: 'assets/img/StatusFestival.png'
    }
  };

  const FESTIVAL_DAYS = {
    spring: { 13: 'Festival del Huevo', 24: 'Danza Floral' },
    summer: { 11: 'Luau', 28: 'Danza de las Medusas Lunares' },
    fall: { 16: 'Feria de Stardew Valley', 27: 'Víspera de los Espíritus' },
    winter: { 8: 'Festival del Hielo', 25: 'Fiesta de la Estrella de Invierno' }
  };

  // =========================================
  // 2. MOCK DATA (SUSTITUIR AL INTEGRAR BACKEND)
  // =========================================
  const MOCK_CALENDAR_YEAR = 2;

  const MOCK_WEATHER_BY_SEASON = {
    spring: [
      'sunny', 'sunny', 'rain', 'sunny', 'wind_spring', 'sunny', 'rain',
      'sunny', 'wind_spring', 'sunny', 'sunny', 'rain', 'festival', 'rain',
      'sunny', 'wind_spring', 'sunny', 'sunny', 'rain', 'sunny', 'wind_spring',
      'sunny', 'rain', 'festival', 'sunny', 'wind_spring', 'sunny', 'rain'
    ],
    summer: [
      'sunny', 'sunny', 'sunny', 'rain', 'sunny', 'storm', 'sunny',
      'sunny', 'sunny', 'rain', 'festival', 'sunny', 'storm', 'sunny',
      'green_rain', 'sunny', 'sunny', 'rain', 'sunny', 'sunny', 'storm',
      'sunny', 'sunny', 'sunny', 'rain', 'storm', 'sunny', 'festival'
    ],
    fall: [
      'sunny', 'wind_fall', 'sunny', 'rain', 'sunny', 'wind_fall', 'sunny',
      'rain', 'sunny', 'sunny', 'wind_fall', 'sunny', 'rain', 'sunny',
      'wind_fall', 'festival', 'sunny', 'rain', 'sunny', 'wind_fall', 'sunny',
      'sunny', 'rain', 'sunny', 'wind_fall', 'sunny', 'festival', 'sunny'
    ],
    winter: [
      'snow', 'sunny', 'snow', 'sunny', 'sunny', 'snow', 'snow',
      'festival', 'sunny', 'snow', 'sunny', 'snow', 'sunny', 'sunny',
      'snow', 'snow', 'sunny', 'sunny', 'snow', 'sunny', 'snow',
      'sunny', 'snow', 'sunny', 'festival', 'snow', 'sunny', 'snow'
    ]
  };

  // =========================================
  // 3. REFERENCIAS DEL DOM Y ESTADO LOCAL
  // =========================================
  const lockedBox = document.getElementById('weather-locked-box');
  const calBody = document.getElementById('weather-calendar-body');
  const statusEl = document.getElementById('weather-cal-status');
  const legendBox = document.getElementById('weather-legend');
  const gridBox = document.getElementById('weather-calendar-grid');
  const detailBox = document.getElementById('weather-day-detail');
  const previewBtn = document.getElementById('weather-preview-btn');
  const exitPreviewBtn = document.getElementById('weather-exit-preview-btn');

  const seasonSelect = document.getElementById('season-select');
  const dayInput = document.getElementById('day-input');
  const saveFileInput = document.getElementById('save-file-input');
  const seasonBadge = document.getElementById('season-badge');

  if (!lockedBox || !calBody || !gridBox) return;

  const calState = {
    saveLoaded: false,
    previewMode: false,
    year: MOCK_CALENDAR_YEAR,
    selectedDay: 14
  };

  function getCurrentSeason() {
    if (seasonSelect && CALENDAR_SEASON_NAMES[seasonSelect.value]) {
      return seasonSelect.value;
    }
    return 'spring';
  }

  function getCurrentDay() {
    const raw = dayInput ? Number(dayInput.value) : 14;
    if (isNaN(raw)) return 14;
    return Math.min(28, Math.max(1, raw));
  }

  function getWeatherImgHtml(info) {
    return '<img class="weather-icon" src="' + info.icon + '" alt="">';
  }

  function getSeasonWeatherMock(season) {
    const weatherList = MOCK_WEATHER_BY_SEASON[season] || MOCK_WEATHER_BY_SEASON.spring;
    const festivals = FESTIVAL_DAYS[season] || {};
    const days = [];

    for (let i = 0; i < weatherList.length; i++) {
      const dayNum = i + 1;
      days.push({
        day: dayNum,
        type: weatherList[i],
        festivalName: festivals[dayNum] || ''
      });
    }
    return days;
  }

  function renderWeatherDetail(entry, season, today) {
    if (!detailBox || !entry) return;
    const info = WEATHER_TYPES[entry.type] || WEATHER_TYPES.sunny;
    const festivalPart = entry.festivalName ? ' (' + entry.festivalName + ')' : '';
    const todayPart = entry.day === today ? ' [Día actual]' : '';
    const titleText = 'Día ' + entry.day + ' de ' + CALENDAR_SEASON_NAMES[season] + ' · ' + info.label + festivalPart + todayPart;

    detailBox.innerHTML = '<strong>' + titleText + '</strong><span>' + info.note + '</span>';
  }

  function renderWeatherCalendar() {
    const isUnlocked = calState.saveLoaded || calState.previewMode;

    if (!isUnlocked) {
      lockedBox.hidden = false;
      calBody.hidden = true;
      if (exitPreviewBtn) exitPreviewBtn.hidden = true;
      statusEl.textContent = 'Requiere partida cargada';
      return;
    }

    const season = getCurrentSeason();
    const today = getCurrentDay();

    lockedBox.hidden = true;
    calBody.hidden = false;
    if (exitPreviewBtn) exitPreviewBtn.hidden = !calState.previewMode;

    const modeTag = calState.previewMode ? ' · Vista previa' : '';
    statusEl.textContent = CALENDAR_SEASON_NAMES[season] + ' · Año ' + calState.year + modeTag;

    const days = getSeasonWeatherMock(season);
    const usedTypes = [];

    for (let i = 0; i < days.length; i++) {
      if (usedTypes.indexOf(days[i].type) === -1) {
        usedTypes.push(days[i].type);
      }
    }

    let legendHtml = '';
    for (let i = 0; i < usedTypes.length; i++) {
      const t = WEATHER_TYPES[usedTypes[i]];
      legendHtml += '<span class="legend-item">' + getWeatherImgHtml(t) + '<span>' + t.label + '</span></span>';
    }
    legendBox.innerHTML = legendHtml;

    let gridHtml = '';
    for (let i = 0; i < days.length; i++) {
      const item = days[i];
      const info = WEATHER_TYPES[item.type] || WEATHER_TYPES.sunny;
      const isToday = item.day === today ? ' is-today' : '';
      const isSelected = item.day === calState.selectedDay ? ' is-selected' : '';
      const ariaText = 'Día ' + item.day + ': ' + info.label;

      gridHtml +=
        '<button type="button" class="cal-day' + isToday + isSelected + '" data-cal-day="' + item.day + '" data-weather="' + item.type + '" aria-label="' + ariaText + '">' +
          '<span class="cal-day-num">' + item.day + '</span>' +
          getWeatherImgHtml(info) +
          '<span class="cal-day-tag">' + info.short + '</span>' +
        '</button>';
    }
    gridBox.innerHTML = gridHtml;

    const activeEntry = days[calState.selectedDay - 1] || days[0];
    renderWeatherDetail(activeEntry, season, today);
  }

  // =========================================
  // 4. EVENTOS Y SINCRONIZACIÓN CON EL HUD
  // =========================================
  gridBox.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cal-day]');
    if (!btn) return;
    calState.selectedDay = Number(btn.getAttribute('data-cal-day'));
    renderWeatherCalendar();
  });

  if (previewBtn) {
    previewBtn.addEventListener('click', () => {
      calState.previewMode = true;
      calState.selectedDay = getCurrentDay();
      renderWeatherCalendar();
    });
  }

  if (exitPreviewBtn) {
    exitPreviewBtn.addEventListener('click', () => {
      calState.previewMode = false;
      renderWeatherCalendar();
    });
  }

  if (seasonSelect) {
    seasonSelect.addEventListener('change', () => {
      renderWeatherCalendar();
    });
  }

  if (dayInput) {
    dayInput.addEventListener('input', () => {
      calState.selectedDay = getCurrentDay();
      renderWeatherCalendar();
    });
  }

  // Desbloquea el calendario cuando el usuario carga un archivo real sin interferir con app.js
  if (saveFileInput) {
    saveFileInput.addEventListener('change', (e) => {
      if (!e.target.files || e.target.files.length === 0) return;
      calState.saveLoaded = true;
      calState.previewMode = false;
      calState.selectedDay = getCurrentDay();
      renderWeatherCalendar();
    });
  }

  // Sincroniza automáticamente si app.js actualiza fecha o estación tras leer un archivo real
  if (seasonBadge) {
    const observer = new MutationObserver(() => {
      calState.selectedDay = getCurrentDay();
      renderWeatherCalendar();
    });
    observer.observe(seasonBadge, { childList: true, characterData: true, subtree: true });
  }

  calState.selectedDay = getCurrentDay();
  renderWeatherCalendar();
})();