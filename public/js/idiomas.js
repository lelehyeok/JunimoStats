const LANG_STORAGE_KEY = 'junimostats_lang';
const SUPPORTED_LANGS = new Set(['es', 'en']);

const I18N_MESSAGES = {
  es: {
    'meta.title': 'JunimoStats | Analítica de Stardew Valley',
    'lang.ariaLabel': 'Idioma',

    'tabs.navAria': 'Navegación principal',
    'tabs.resumen': 'Resumen',
    'tabs.economia': 'Economía',
    'tabs.relaciones': 'Relaciones',
    'tabs.centroCivico': 'Centro Cívico',
    'tabs.acercaDe': 'Acerca de',

    'overview.seasonalDangerTitle': 'Peligro Estacional',
    'overview.gotoCcBtn': 'Ir al Centro Cívico',
    'overview.chestQuickTitle': 'Cofre de Regalos (Vista Rápida)',
    'overview.openFullModule': 'Abrir módulo completo',

    'hud.panelAria': 'Estado de la granja',
    'hud.avatarAria': 'Mascota Junimo',
    'hud.junimoAlt': 'Junimo',
    'hud.noSaveLoaded': 'Sin partida cargada',
    'hud.saveHelpBtn': '¿Dónde está mi partida?',
    'hud.clearSaveBtn': 'Quitar partida',
    'hud.fundsLabel': 'Fondos:',
    'hud.dateLabel': 'Fecha:',
    'hud.dayPrefix': 'Día',
    'hud.dayAria': 'Día',
    'hud.dateOf': 'de',
    'hud.seasonSpring': 'Primavera',
    'hud.seasonSummer': 'Verano',
    'hud.seasonFall': 'Otoño',
    'hud.seasonWinter': 'Invierno',
    'hud.weatherLabel': 'Clima:',
    'hud.weatherSunny': 'Soleado',
    'hud.weatherRainy': 'Lluvia',
    'hud.editionLabel': 'Edición:',
    'hud.editionVanilla': 'Vanilla',
    'hud.editionSve': 'SVE',
    'hud.uploadAria': 'Subir archivo de partida de Stardew Valley',
    'hud.loadSaveBtn': 'Cargar Partida',
    'hud.skillsAria': 'Profesiones por habilidad',
    'hud.lockedHint': 'Bloqueado: los datos provienen de la partida cargada',
    'hud.confirmReset': '¿Quitar esta partida guardada y volver al modo libre?',
    'hud.fileLabel': 'Archivo: {name}',
    'hud.farmDisplayName': 'Granja {name}',
    'hud.defaultFarmName': 'Mi Granja',
    'hud.cloudSavedImport': '{farm} · Guardada en la nube',
    'hud.cloudSavedUpdate': '{farm} · Cambios guardados',
    'hud.cloudLocalOnly': '{farm} · Solo local (sin nube)',
    'hud.cloudSaveError': '{farm} · Error al guardar en la nube',
    'hud.cloudSaving': '{farm} · Guardando...',
    'hud.cloudLoaded': '{farm} · Año {year} (nube)',
    'hud.cloudDeleted': 'Partida eliminada · Modo libre',

    'saveHelp.title': '¿Dónde está mi partida?',
    'saveHelp.closeAria': 'Cerrar',
    'saveHelp.tabsAria': 'Sistema operativo',
    'saveHelp.osWindows': 'Windows',
    'saveHelp.osMac': 'Mac / Linux',
    'saveHelp.osAndroid': 'Android',
    'saveHelp.osIos': 'iOS',
    'saveHelp.copyPath': 'Copiar ruta',
    'saveHelp.copied': '¡Copiada!',
    'saveHelp.copyFallback': 'Copia el texto',
    'saveHelp.winStep1': 'Copia esta ruta de Windows:',
    'saveHelp.winStep2Html':
      'Pégala en la barra de direcciones del selector de archivos y presiona <strong>Enter</strong> (abrirá <code>AppData\\Roaming\\StardewValley\\Saves</code>).',
    'saveHelp.winStep3Html':
      'Entra a la carpeta de tu granja (por ejemplo <code>Granja_123456789</code>) y elige el archivo que se llama igual que la carpeta, sin extensión.',
    'saveHelp.macStep1': 'Copia esta ruta:',
    'saveHelp.macStep2Html':
      'Al abrir el selector de archivos, presiona <strong>Cmd + Shift + G</strong> en Mac (o <strong>Ctrl + L</strong> en Linux), pega la ruta y presiona <strong>Enter</strong>.',
    'saveHelp.macStep3Html':
      'Entra a la carpeta de tu granja (por ejemplo <code>Granja_123456789</code>) y elige el archivo que se llama igual que la carpeta, sin extensión.',
    'saveHelp.androidStep1Html':
      'Abre un gestor de archivos (como <strong>ZArchiver</strong>) y ve a esta carpeta:',
    'saveHelp.androidStep2Html':
      'Entra a la carpeta de tu granja (por ejemplo <code>Granja_123456789</code>) y copia el archivo principal (sin extensión) a tu carpeta <strong>Descargas</strong> (Android 11+ bloquea abrir <code>Android/data</code> directo desde el navegador).',
    'saveHelp.androidStep3Html':
      'Toca <strong>Cargar Partida</strong> aquí y selecciona ese archivo desde <strong>Descargas</strong>.',
    'saveHelp.iosStep1Html':
      'Toca <strong>Cargar Partida</strong> aquí y elige <strong>Seleccionar archivo</strong> para abrir la app <strong>Archivos</strong>.',
    'saveHelp.iosStep2Html':
      'Entra a <strong>En mi iPhone</strong> (o <strong>En mi iPad</strong>) y abre la carpeta <strong>Stardew Valley</strong>.',
    'saveHelp.iosStep3Html':
      'Abre la carpeta de tu granja (por ejemplo <code>Granja_123456789</code>) y selecciona el archivo que se llama igual que la carpeta, sin extensión.',
    'saveHelp.warningHtml':
      '<strong>Importante:</strong> No elijas el archivo <code>SaveGameInfo</code>.',

    'kpi.bestCropLabel': 'Mejor Cultivo Hoy',
    'kpi.loadingCrops': 'Cargando cultivos...',
    'kpi.nextBdayLabel': 'Próx. Cumpleaños',
    'kpi.loadingVillagers': 'Cargando aldeanos...',
    'kpi.ccLabel': 'Centro Cívico',
    'kpi.loadingBundles': 'Cargando lotes...',
    'kpi.bestCropSub': '+{profit}g/día · Semilla: {cost}g',
    'kpi.noCropsData': 'Sin datos de cultivos',
    'kpi.noVillagersData': 'Sin datos de aldeanos',
    'kpi.noCcData': 'Sin datos del Centro Cívico',
    'kpi.loading': 'Cargando...',
    'kpi.ccSub': '{done} de {total} lotes completos',

    'econ.chartTitle': 'Rentabilidad de Cultivos',
    'econ.processAria': 'Tipo de procesamiento',
    'econ.processRaw': 'Venta Cruda',
    'econ.processKeg': 'Barril (Vino/Jugo)',
    'econ.processJar': 'Tarro de Conservas',
    'econ.chartAria': 'Gráfica de dispersión de rentabilidad de cultivos',
    'econ.legendAria': 'Leyenda de la gráfica',
    'econ.legendBest': 'Mejor cultivo hoy',
    'econ.legendOk': 'A tiempo y rentable',
    'econ.legendBad': 'Pérdida o fuera de plazo',
    'econ.legendTip': 'Pasa el cursor por un punto para ver el detalle',
    'econ.addCropTitle': 'Agregar Cultivo a la Simulación',
    'econ.seasonPillOnly': 'Solo cultivos de {season}',
    'econ.cropLabel': 'Cultivo permitido en estación',
    'econ.seedsLabel': 'Semillas',
    'econ.processLabel': 'Procesamiento',
    'econ.fertilizerLabel': 'Fertilizante',
    'econ.fertNone': 'Sin fertilizante',
    'econ.fertGroupSpeed': 'Aceleradores (velocidad)',
    'econ.fertSpeedGro': 'Acelerador básico (+10% vel.)',
    'econ.fertDeluxeSpeedGro': 'Acelerador deluxe (+25% vel.)',
    'econ.fertHyperSpeedGro': 'Hiperacelerador (+33% vel.)',
    'econ.fertGroupQuality': 'Fertilizantes (calidad en crudo)',
    'econ.fertBasic': 'Fertilizante básico (calidad Nv. 1)',
    'econ.fertQuality': 'Fertilizante de calidad (calidad Nv. 2)',
    'econ.fertDeluxe': 'Fertilizante deluxe (hasta Iridio)',
    'econ.addCropBtn': 'Agregar Cultivo',
    'econ.tableTitle': 'Comparativa de Rentabilidad y Punto de No Retorno',
    'econ.daysLeftOne': 'Queda 1 día en {season}',
    'econ.daysLeftMany': 'Quedan {days} días en {season}',
    'econ.thCrop': 'Cultivo',
    'econ.thSeeds': 'Semillas',
    'econ.thInvestment': 'Inversión',
    'econ.thGrowth': 'Crecimiento',
    'econ.thLastDay': 'Último Día',
    'econ.thProfitDay': 'Ganancia/Día',
    'econ.thTotalProfit': 'Ganancia Total',
    'econ.thStatus': 'Estado',
    'econ.cropOption': '{name} ({cost}g · {days}d)',
    'econ.loadError':
      'No se pudo cargar el catálogo de cultivos. Revisa que el servidor esté funcionando.',
    'econ.emptyWinter':
      'En invierno casi no hay semillas que comprar con oro (solo el higo chumbo); las demás se consiguen por trueque.',
    'econ.emptySeason':
      'No hay cultivos agregados para esta estación. Agrega semillas arriba para simular tu inversión.',
    'econ.winterNoViable': 'Sin cultivos de invierno viables hoy',
    'econ.noneProfitableToday': 'Ningún cultivo es rentable hoy',
    'econ.noneCanHarvestToday': 'Ningún cultivo alcanza a cosecharse',
    'econ.survivesUntil': 'Sobrevive hasta {season}',
    'econ.lastDaySingle': 'Día {day}',
    'econ.lastDayMultiSeason': '{season} {day}',
    'econ.unitPerDay': 'g/día',
    'econ.statusOnTime': 'A tiempo',
    'econ.statusOutOfTime': 'Fuera de plazo',
    'econ.removeBtn': 'Quitar',
    'econ.budgetTotalsHtml':
      'Inversión total: <strong>{investment}g</strong> · Fondos: <strong>{budget}g</strong>',
    'econ.budgetMissing': 'Te faltan {amount}g para cubrir estas semillas',
    'econ.budgetRemaining': 'Te sobran {amount}g tras sembrar',
    'econ.axisY': 'Ganancia/día (g/d)',
    'econ.axisX': 'Costo por semilla (g)',
    'econ.chartEmpty': 'Agrega cultivos en la pestaña Economía para graficar',
    'econ.chartHint': '↑ Más rentable · ← Más barato',
    'econ.tooltipOnTime': 'A tiempo · Último día: {day}',
    'econ.tooltipOutOfTime': 'Fuera de plazo (no alcanza a cosecharse)',
    'econ.tooltipSeed': 'Semilla:',
    'econ.tooltipGrowth': 'Crecimiento:',
    'econ.tooltipDailyProfit': 'Ganancia diaria:',
    'econ.tooltipTotal': 'Total ({qty} sem.):',

    'rel.reverseSearchTitle': 'Buscador Inverso de Regalos',
    'rel.searchAria': 'Buscar regalo del cofre',
    'rel.searchPlaceholder': 'Escribe un ítem y presiona Enter (ej. Café, Amatista)...',
    'rel.addBtn': 'Añadir',
    'rel.removeTagAria': 'Quitar {item}',
    'rel.loadError':
      'No se pudieron cargar los aldeanos. Revisa que el servidor esté funcionando.',
    'rel.noDataOption': 'Sin datos de aldeanos',
    'rel.lovesLabel': 'Ama:',
    'rel.emptyChestHint':
      'Agrega ítems como Café, Amatista, Vino o Queso de cabra para encontrar coincidencias.',
    'rel.birthdayBanner': '¡Hoy es cumpleaños de {names}!',
    'rel.andJoiner': ' y ',
    'rel.today': '¡Hoy!',
    'rel.birthdayDaySameSeason': 'Día {day}',
    'rel.birthdaySeasonDay': '{season} {day}',
    'rel.noBirthday': 'Sin cumpleaños',
    'rel.villagerOptionBday': '{name} (Cumple: {season} {day})',
    'rel.invalidGiftError':
      'Ese objeto no existe en el catálogo de regalos amados. Elige uno de la lista.',
    'rel.calcTitle': 'Calculadora de Corazones',
    'rel.villagerLabel': 'Aldeano',
    'rel.loadingVillagersOption': 'Cargando aldeanos...',
    'rel.currentHeartsLabel': 'Corazones actuales',
    'rel.targetHeartsLabel': 'Meta de corazones',
    'rel.giftTierLabel': 'Tipo de regalo (2 veces por semana)',
    'rel.giftLovedNormal': 'Regalo Amado normal (+80 pts)',
    'rel.giftLovedSilver': 'Regalo Amado calidad Plata (+88 pts)',
    'rel.giftLovedGold': 'Regalo Amado calidad Oro (+100 pts)',
    'rel.giftLovedIridium': 'Regalo Amado calidad Iridio (+120 pts)',
    'rel.giftLikedNormal': 'Regalo Gustado normal (+45 pts)',
    'rel.giftLikedSilver': 'Regalo Gustado calidad Plata (+49 pts)',
    'rel.giftLikedGold': 'Regalo Gustado calidad Oro (+56 pts)',
    'rel.giftLikedIridium': 'Regalo Gustado calidad Iridio (+67 pts)',
    'rel.includeBirthdayLabel': 'Incluir regalo de cumpleaños (×8 pts)',
    'rel.friendshipBookLabel': 'Libro "Amistad 101" leído (+10% amistad)',
    'rel.estimateLabel': 'Estimación:',
    'rel.calculating': 'Calculando...',
    'rel.lockedHeartsTitle': 'Bloqueado: corazones actuales cargados desde tu partida',
    'rel.lockedBookTitle': 'Bloqueado: detectado automáticamente desde tu partida',
    'rel.bdayOnlyTooltip': 'Solo disponible el día de su cumpleaños ({date})',
    'rel.bdayTodayTooltip': '¡Hoy es el cumpleaños de {name}!',
    'rel.bookSuffix': ' · incluye +10% de Amistad 101',
    'rel.savedPointsExact': 'Según tu partida tienes {points} puntos ({hearts} corazones).',
    'rel.savedPointsSimulated':
      'En tu partida tienes {points} puntos ({hearts} corazones); simulando desde {simHearts}.',
    'rel.capReached': 'Ya alcanzaste el tope actual de {cap} corazones.',
    'rel.goalReached': 'Ya alcanzaste esa meta de corazones.',
    'rel.bdayGiftOnly':
      'Necesitas {pts} puntos: te basta 1 regalo en su cumpleaños (+{bdayPts} pts{bookSuffix}).',
    'rel.bdayPlusGifts':
      'Necesitas {pts} puntos: 1 regalo en su cumpleaños (+{bdayPts} pts) + {count} {giftWord} ({weeks} {weekWord}{bookSuffix}).',
    'rel.giftsNeeded':
      'Necesitas {pts} puntos: aprox. {count} {giftWord} ({weeks} {weekWord} dando 2 regalos/semana{bookSuffix}).',
    'rel.normalGiftOne': 'regalo normal',
    'rel.normalGiftMany': 'regalos normales',
    'rel.giftOne': 'regalo',
    'rel.giftMany': 'regalos',
    'rel.weekOne': 'semana',
    'rel.weekMany': 'semanas',
    'rel.capHintBouquet':
      'Para pasar de 8 necesitas darle el ramo (con él llegas a 10) y casarte para llegar a 14.',
    'rel.capHintMarriage': 'Para pasar de 10 necesitas casarte (llegas a 14).',
    'rel.capCurrentLine': 'Con {name} el máximo ahora es {cap} corazones.',
    'rel.inChests': 'Tienes en cofres: {items}.',
    'rel.lovedGiftsList': 'Regalos que ama: {items}.',
    'rel.sharedTitle': 'Red de Gustos en Común (Nodos Compartidos)',
    'rel.sharedEmptySelect': 'Elige un aldeano para ver con quién comparte gustos.',
    'rel.sharedWith': 'Lo comparte con:',
    'rel.sharedNone': 'Ningún regalo de {name} lo ama otro aldeano visible.',

    'cc.rewardsTitle': 'Progreso por Recompensa Desbloqueable',
    'cc.checklistTitle': 'Checklist de Ruta Crítica',
    'cc.filterBundleAria': 'Filtrar por lote',
    'cc.filterAllBundles': 'Todos los lotes',
    'cc.filterStateAria': 'Filtrar por estación o estado',
    'cc.filterAllSeasons': 'Todas las estaciones',
    'cc.filterCurrentSeason': 'Solo estación actual',
    'cc.filterPending': 'Solo pendientes',
    'cc.depTreeTitle': 'Árbol de Dependencias',
    'cc.clearDepBtn': 'Limpiar',
    'cc.depEmpty': 'Haz clic en "Ver ruta" en cualquier ítem para revisar sus requisitos previos.',
    'cc.depNoPath': 'Todavía no hay una ruta escrita para este ítem.',
    'cc.viewPathBtn': 'Ver ruta',
    'cc.loadError':
      'No se pudieron cargar los lotes del Centro Cívico. Revisa que el servidor esté funcionando.',
    'cc.loadingBundles': 'Cargando lotes del Centro Cívico...',
    'cc.pctCompleted': '{pct}% Completado',
    'cc.nothingUrgent': 'Nada urgente en esta estación.',
    'cc.modsNotice':
      'Esta partida usa lotes distintos a los estándar (por mods o lotes remezclados). Solo se muestran los ítems estándar, así que el progreso puede no ser exacto.',
    'cc.emptyFilter': 'No hay ítems para este filtro.',
    'cc.lockedFromSaveTitle': 'Ya entregado en tu partida',
    'cc.showMore': 'Ver más ({remaining} restantes)',
    'cc.showLess': 'Ver menos',
    'cc.undoBtn': 'Deshacer',
    'cc.undoMsg': 'Se desmarcó "{name}".',
    'cc.obtainedBadge': '¡Obtenido!',
    'cc.bundleCompletedFeedback': '✓ {name} obtenido · ¡Lote "{bundle}" completado!',
    'cc.itemObtainedFeedback': '✓ {name} marcado como obtenido',
    'cc.canAfford': 'Te alcanza',
    'cc.inChestsReady': 'En cofres (x{count})',
    'cc.inChestsPartial': 'En cofres ({have}/{required})',
    'cc.anySeason': 'Cualquier estación',
    'cc.noReward': 'Sin recompensa',
    'cc.deliverGold': 'Entregar {gold}g de oro',
    'cc.minQuality': 'Calidad {quality} o superior',
    'cc.quantityLabel': 'Cantidad: {count}',
    'cc.qualitySilver': 'plata',
    'cc.qualityGold': 'oro',
    'cc.qualityIridium': 'iridio',

    'about.title': 'Acerca de JunimoStats',
    'about.versionPill': 'Stardew Valley 1.6',
    'about.descriptionHtml':
      '<strong>JunimoStats</strong> es una aplicación web de apoyo y analítica para <em>Stardew Valley</em> diseñada para optimizar la rentabilidad de cultivos, gestionar regalos y amistad con los aldeanos, y dar seguimiento al Centro Cívico importando directamente tu archivo de partida.',
    'about.stackAria': 'Tecnologías utilizadas',
    'about.teamTitle': 'Equipo de Desarrollo',
    'about.schoolSubtitle': 'Instituto Tecnológico de Tepic · Bases de Datos NoSQL',
    'about.lilithAlt': 'Retrato pixel art de Lilith Moreno Haro',
    'about.lilithRole': 'Desarrollo Full-Stack',
    'about.lilithDesc':
      'Diseño de interfaz, catálogo de datos, integración de partidas y funcionalidades del proyecto.',
    'about.valeAlt': 'Retrato pixel art de Valeria Cervantes Pérez',
    'about.valeRole': 'Desarrollo Frontend & UI',
    'about.valeDesc':
      'Interfaz temática de Stardew Valley, componentes interactivos, responsividad y experiencia de usuario.',
    'about.dessAlt': 'Retrato pixel art de Dessiré Saucedo Dominguez',
    'about.dessRole': 'Backend & Base de Datos',
    'about.dessDesc':
      'Modelado NoSQL en MongoDB, endpoints de la API REST y sincronización de granjas.',

    'skills.noProfession': 'Sin profesión',
    'skills.lockedTitle': 'Bloqueado: profesiones cargadas desde tu partida',
    'skills.levelTag': 'Nv. {level}',

    'xmlErrors.noFile': 'No se seleccionó ningún archivo.',
    'xmlErrors.emptyFile': 'El archivo está vacío. Selecciona una partida válida de Stardew Valley.',
    'xmlErrors.tooLarge': 'El archivo es demasiado grande para ser una partida de Stardew Valley.',
    'xmlErrors.saveGameInfoFile':
      'Elegiste "SaveGameInfo". Selecciona el archivo principal de tu granja (sin extensión).',
    'xmlErrors.invalidFileType':
      'Archivo no válido: solo se permiten archivos de partida de Stardew Valley.',
    'xmlErrors.unreadableContent': 'No se pudo leer el contenido del archivo.',
    'xmlErrors.invalidXml': 'El archivo no tiene formato XML válido de Stardew Valley.',
    'xmlErrors.noSaveData': 'El archivo no contiene datos de partida válidos.',
    'xmlErrors.saveGameInfoRoot':
      'Elegiste "SaveGameInfo". Selecciona el archivo principal de tu granja (raíz <SaveGame>).',
    'xmlErrors.invalidRoot':
      'Archivo no válido: no corresponde a una partida de Stardew Valley (<SaveGame>).',
    'xmlErrors.invalidStructure':
      'El archivo XML no contiene la estructura de una partida de Stardew Valley.',
    'xmlErrors.fileReadError': 'No se pudo leer el archivo seleccionado.',
    'xmlErrors.processError':
      'Ocurrió un error al procesar el archivo. Asegúrate de elegir una partida válida de Stardew Valley.',
  },

  en: {
    'meta.title': 'JunimoStats | Stardew Valley Analytics',
    'lang.ariaLabel': 'Language',

    'tabs.navAria': 'Main navigation',
    'tabs.resumen': 'Overview',
    'tabs.economia': 'Economy',
    'tabs.relaciones': 'Social',
    'tabs.centroCivico': 'Community Center',
    'tabs.acercaDe': 'About',

    'overview.seasonalDangerTitle': 'Seasonal Alert',
    'overview.gotoCcBtn': 'Go to Community Center',
    'overview.chestQuickTitle': 'Gift Chest (Quick View)',
    'overview.openFullModule': 'Open full module',

    'hud.panelAria': 'Farm status',
    'hud.avatarAria': 'Junimo mascot',
    'hud.junimoAlt': 'Junimo',
    'hud.noSaveLoaded': 'No save file loaded',
    'hud.saveHelpBtn': 'Where is my save file?',
    'hud.clearSaveBtn': 'Remove save',
    'hud.fundsLabel': 'Funds:',
    'hud.dateLabel': 'Date:',
    'hud.dayPrefix': 'Day',
    'hud.dayAria': 'Day',
    'hud.dateOf': 'of',
    'hud.seasonSpring': 'Spring',
    'hud.seasonSummer': 'Summer',
    'hud.seasonFall': 'Fall',
    'hud.seasonWinter': 'Winter',
    'hud.weatherLabel': 'Weather:',
    'hud.weatherSunny': 'Sunny',
    'hud.weatherRainy': 'Rainy',
    'hud.editionLabel': 'Edition:',
    'hud.editionVanilla': 'Vanilla',
    'hud.editionSve': 'SVE',
    'hud.uploadAria': 'Upload Stardew Valley save file',
    'hud.loadSaveBtn': 'Load Save',
    'hud.skillsAria': 'Professions by skill',
    'hud.lockedHint': 'Locked: data loaded from your save file',
    'hud.confirmReset': 'Remove this saved farm and return to free mode?',
    'hud.fileLabel': 'File: {name}',
    'hud.farmDisplayName': '{name} Farm',
    'hud.defaultFarmName': 'My Farm',
    'hud.cloudSavedImport': '{farm} · Saved to cloud',
    'hud.cloudSavedUpdate': '{farm} · Changes saved',
    'hud.cloudLocalOnly': '{farm} · Local only (offline)',
    'hud.cloudSaveError': '{farm} · Cloud save error',
    'hud.cloudSaving': '{farm} · Saving...',
    'hud.cloudLoaded': '{farm} · Year {year} (cloud)',
    'hud.cloudDeleted': 'Save deleted · Free mode',

    'saveHelp.title': 'Where is my save file?',
    'saveHelp.closeAria': 'Close',
    'saveHelp.tabsAria': 'Operating system',
    'saveHelp.osWindows': 'Windows',
    'saveHelp.osMac': 'Mac / Linux',
    'saveHelp.osAndroid': 'Android',
    'saveHelp.osIos': 'iOS',
    'saveHelp.copyPath': 'Copy path',
    'saveHelp.copied': 'Copied!',
    'saveHelp.copyFallback': 'Copy selected text',
    'saveHelp.winStep1': 'Copy this Windows path:',
    'saveHelp.winStep2Html':
      'Paste it into the file picker address bar and press <strong>Enter</strong> (it will open <code>AppData\\Roaming\\StardewValley\\Saves</code>).',
    'saveHelp.winStep3Html':
      'Open your farm folder (for example, <code>Farm_123456789</code>) and select the file with the same name as the folder, with no file extension.',
    'saveHelp.macStep1': 'Copy this path:',
    'saveHelp.macStep2Html':
      'When the file picker opens, press <strong>Cmd + Shift + G</strong> on Mac (or <strong>Ctrl + L</strong> on Linux), paste the path, and press <strong>Enter</strong>.',
    'saveHelp.macStep3Html':
      'Open your farm folder (for example, <code>Farm_123456789</code>) and select the file with the same name as the folder, with no file extension.',
    'saveHelp.androidStep1Html':
      'Open a file manager (such as <strong>ZArchiver</strong>) and navigate to this folder:',
    'saveHelp.androidStep2Html':
      'Open your farm folder (for example, <code>Farm_123456789</code>) and copy the main file (no file extension) to your <strong>Downloads</strong> folder (Android 11+ blocks browsers from opening <code>Android/data</code> directly).',
    'saveHelp.androidStep3Html':
      'Tap <strong>Load Save</strong> here and select that file from <strong>Downloads</strong>.',
    'saveHelp.iosStep1Html':
      'Tap <strong>Load Save</strong> here and choose <strong>Choose File</strong> to open the <strong>Files</strong> app.',
    'saveHelp.iosStep2Html':
      'Go to <strong>On My iPhone</strong> (or <strong>On My iPad</strong>) and open the <strong>Stardew Valley</strong> folder.',
    'saveHelp.iosStep3Html':
      'Open your farm folder (for example, <code>Farm_123456789</code>) and select the file with the same name as the folder, with no file extension.',
    'saveHelp.warningHtml':
      '<strong>Important:</strong> Do not select the <code>SaveGameInfo</code> file.',

    'kpi.bestCropLabel': 'Best Crop Today',
    'kpi.loadingCrops': 'Loading crops...',
    'kpi.nextBdayLabel': 'Next Birthday',
    'kpi.loadingVillagers': 'Loading villagers...',
    'kpi.ccLabel': 'Community Center',
    'kpi.loadingBundles': 'Loading bundles...',
    'kpi.bestCropSub': '+{profit}g/day · Seed: {cost}g',
    'kpi.noCropsData': 'No crop data',
    'kpi.noVillagersData': 'No villager data',
    'kpi.noCcData': 'No Community Center data',
    'kpi.loading': 'Loading...',
    'kpi.ccSub': '{done} of {total} bundles complete',

    'econ.chartTitle': 'Crop Profitability',
    'econ.processAria': 'Processing method',
    'econ.processRaw': 'Raw Sale',
    'econ.processKeg': 'Keg (Wine/Juice)',
    'econ.processJar': 'Preserves Jar',
    'econ.chartAria': 'Crop profitability scatter chart',
    'econ.legendAria': 'Chart legend',
    'econ.legendBest': 'Best crop today',
    'econ.legendOk': 'On time & profitable',
    'econ.legendBad': 'Loss or out of time',
    'econ.legendTip': 'Hover over a point for details',
    'econ.addCropTitle': 'Add Crop to Simulation',
    'econ.seasonPillOnly': '{season} crops only',
    'econ.cropLabel': 'Allowed seasonal crop',
    'econ.seedsLabel': 'Seeds',
    'econ.processLabel': 'Processing',
    'econ.fertilizerLabel': 'Fertilizer',
    'econ.fertNone': 'No fertilizer',
    'econ.fertGroupSpeed': 'Speed-Gro (growth speed)',
    'econ.fertSpeedGro': 'Speed-Gro (+10% speed)',
    'econ.fertDeluxeSpeedGro': 'Deluxe Speed-Gro (+25% speed)',
    'econ.fertHyperSpeedGro': 'Hyper Speed-Gro (+33% speed)',
    'econ.fertGroupQuality': 'Fertilizers (raw crop quality)',
    'econ.fertBasic': 'Basic Fertilizer (Lv. 1 quality)',
    'econ.fertQuality': 'Quality Fertilizer (Lv. 2 quality)',
    'econ.fertDeluxe': 'Deluxe Fertilizer (up to Iridium)',
    'econ.addCropBtn': 'Add Crop',
    'econ.tableTitle': 'Profitability Comparison & Point of No Return',
    'econ.daysLeftOne': '1 day left in {season}',
    'econ.daysLeftMany': '{days} days left in {season}',
    'econ.thCrop': 'Crop',
    'econ.thSeeds': 'Seeds',
    'econ.thInvestment': 'Investment',
    'econ.thGrowth': 'Growth',
    'econ.thLastDay': 'Last Day',
    'econ.thProfitDay': 'Profit/Day',
    'econ.thTotalProfit': 'Total Profit',
    'econ.thStatus': 'Status',
    'econ.cropOption': '{name} ({cost}g · {days}d)',
    'econ.loadError':
      'Could not load the crop catalog. Please check that the server is running.',
    'econ.emptyWinter':
      'In Winter almost no seeds can be bought with gold (only Cactus Fruit); the rest are obtained by trading.',
    'econ.emptySeason':
      'No crops added for this season. Add seeds above to simulate your investment.',
    'econ.winterNoViable': 'No viable winter crops today',
    'econ.noneProfitableToday': 'No crop is profitable today',
    'econ.noneCanHarvestToday': 'No crop can be harvested in time',
    'econ.survivesUntil': 'Survives into {season}',
    'econ.lastDaySingle': 'Day {day}',
    'econ.lastDayMultiSeason': '{season} {day}',
    'econ.unitPerDay': 'g/day',
    'econ.statusOnTime': 'On time',
    'econ.statusOutOfTime': 'Out of time',
    'econ.removeBtn': 'Remove',
    'econ.budgetTotalsHtml':
      'Total investment: <strong>{investment}g</strong> · Funds: <strong>{budget}g</strong>',
    'econ.budgetMissing': 'You need {amount}g more to afford these seeds',
    'econ.budgetRemaining': 'You have {amount}g left after planting',
    'econ.axisY': 'Profit/day (g/d)',
    'econ.axisX': 'Seed cost (g)',
    'econ.chartEmpty': 'Add crops in the Economy tab to plot the chart',
    'econ.chartHint': '↑ More profitable · ← Cheaper',
    'econ.tooltipOnTime': 'On time · Last day: {day}',
    'econ.tooltipOutOfTime': 'Out of time (cannot mature in time)',
    'econ.tooltipSeed': 'Seed:',
    'econ.tooltipGrowth': 'Growth:',
    'econ.tooltipDailyProfit': 'Daily profit:',
    'econ.tooltipTotal': 'Total ({qty} seeds):',

    'rel.reverseSearchTitle': 'Reverse Gift Finder',
    'rel.searchAria': 'Search gift from chest',
    'rel.searchPlaceholder': 'Type an item and press Enter (e.g., Coffee, Amethyst)...',
    'rel.addBtn': 'Add',
    'rel.removeTagAria': 'Remove {item}',
    'rel.loadError':
      'Could not load villagers. Please check that the server is running.',
    'rel.noDataOption': 'No villager data',
    'rel.lovesLabel': 'Loves:',
    'rel.emptyChestHint':
      'Add items like Coffee, Amethyst, Wine, or Goat Cheese to find matches.',
    'rel.birthdayBanner': "Today is {names}'s birthday!",
    'rel.andJoiner': ' and ',
    'rel.today': 'Today!',
    'rel.birthdayDaySameSeason': 'Day {day}',
    'rel.birthdaySeasonDay': '{season} {day}',
    'rel.noBirthday': 'No birthday',
    'rel.villagerOptionBday': '{name} (Bday: {season} {day})',
    'rel.invalidGiftError':
      'That item is not in the loved gifts catalog. Choose one from the list.',
    'rel.calcTitle': 'Heart Calculator',
    'rel.villagerLabel': 'Villager',
    'rel.loadingVillagersOption': 'Loading villagers...',
    'rel.currentHeartsLabel': 'Current hearts',
    'rel.targetHeartsLabel': 'Target hearts',
    'rel.giftTierLabel': 'Gift type (twice per week)',
    'rel.giftLovedNormal': 'Normal Loved gift (+80 pts)',
    'rel.giftLovedSilver': 'Silver Loved gift (+88 pts)',
    'rel.giftLovedGold': 'Gold Loved gift (+100 pts)',
    'rel.giftLovedIridium': 'Iridium Loved gift (+120 pts)',
    'rel.giftLikedNormal': 'Normal Liked gift (+45 pts)',
    'rel.giftLikedSilver': 'Silver Liked gift (+49 pts)',
    'rel.giftLikedGold': 'Gold Liked gift (+56 pts)',
    'rel.giftLikedIridium': 'Iridium Liked gift (+67 pts)',
    'rel.includeBirthdayLabel': 'Include birthday gift (×8 pts)',
    'rel.friendshipBookLabel': 'Read "Friendship 101" book (+10% friendship)',
    'rel.estimateLabel': 'Estimate:',
    'rel.calculating': 'Calculating...',
    'rel.lockedHeartsTitle': 'Locked: current hearts loaded from your save file',
    'rel.lockedBookTitle': 'Locked: automatically detected from your save file',
    'rel.bdayOnlyTooltip': 'Only available on their birthday ({date})',
    'rel.bdayTodayTooltip': "Today is {name}'s birthday!",
    'rel.bookSuffix': ' · includes +10% from Friendship 101',
    'rel.savedPointsExact': 'In your save you have {points} points ({hearts} hearts).',
    'rel.savedPointsSimulated':
      'In your save you have {points} points ({hearts} hearts); simulating from {simHearts}.',
    'rel.capReached': 'You have already reached the current cap of {cap} hearts.',
    'rel.goalReached': 'You have already reached that heart goal.',
    'rel.bdayGiftOnly':
      'You need {pts} points: 1 birthday gift is enough (+{bdayPts} pts{bookSuffix}).',
    'rel.bdayPlusGifts':
      'You need {pts} points: 1 birthday gift (+{bdayPts} pts) + {count} {giftWord} ({weeks} {weekWord}{bookSuffix}).',
    'rel.giftsNeeded':
      'You need {pts} points: approx. {count} {giftWord} ({weeks} {weekWord} at 2 gifts/week{bookSuffix}).',
    'rel.normalGiftOne': 'normal gift',
    'rel.normalGiftMany': 'normal gifts',
    'rel.giftOne': 'gift',
    'rel.giftMany': 'gifts',
    'rel.weekOne': 'week',
    'rel.weekMany': 'weeks',
    'rel.capHintBouquet':
      'To go past 8, give them a Bouquet (unlocks up to 10) and get married to reach 14.',
    'rel.capHintMarriage': 'To go past 10, you need to get married (unlocks up to 14).',
    'rel.capCurrentLine': 'Current maximum for {name} is {cap} hearts.',
    'rel.inChests': 'In your chests: {items}.',
    'rel.lovedGiftsList': 'Loved gifts: {items}.',
    'rel.sharedTitle': 'Shared Gift Network (Common Nodes)',
    'rel.sharedEmptySelect': 'Choose a villager to see who shares their loved gifts.',
    'rel.sharedWith': 'Shared with:',
    'rel.sharedNone': 'No gift loved by {name} is loved by another visible villager.',

    'cc.rewardsTitle': 'Progress by Unlockable Reward',
    'cc.checklistTitle': 'Critical Path Checklist',
    'cc.filterBundleAria': 'Filter by bundle',
    'cc.filterAllBundles': 'All bundles',
    'cc.filterStateAria': 'Filter by season or status',
    'cc.filterAllSeasons': 'All seasons',
    'cc.filterCurrentSeason': 'Current season only',
    'cc.filterPending': 'Pending only',
    'cc.depTreeTitle': 'Dependency Tree',
    'cc.clearDepBtn': 'Clear',
    'cc.depEmpty': 'Click "View path" on any item to check its prerequisites.',
    'cc.depNoPath': 'No path guide has been written for this item yet.',
    'cc.viewPathBtn': 'View path',
    'cc.loadError':
      'Could not load Community Center bundles. Please check that the server is running.',
    'cc.loadingBundles': 'Loading Community Center bundles...',
    'cc.pctCompleted': '{pct}% Complete',
    'cc.nothingUrgent': 'Nothing urgent this season.',
    'cc.modsNotice':
      'This save uses non-standard bundles (from mods or remixed bundles). Only standard items are shown, so progress may not be exact.',
    'cc.emptyFilter': 'No items match this filter.',
    'cc.lockedFromSaveTitle': 'Already donated in your save',
    'cc.showMore': 'Show more ({remaining} remaining)',
    'cc.showLess': 'Show less',
    'cc.undoBtn': 'Undo',
    'cc.undoMsg': 'Unchecked "{name}".',
    'cc.obtainedBadge': 'Obtained!',
    'cc.bundleCompletedFeedback': '✓ {name} obtained · "{bundle}" bundle complete!',
    'cc.itemObtainedFeedback': '✓ {name} marked as obtained',
    'cc.canAfford': 'Can afford',
    'cc.inChestsReady': 'In chests (x{count})',
    'cc.inChestsPartial': 'In chests ({have}/{required})',
    'cc.anySeason': 'Any season',
    'cc.noReward': 'No reward',
    'cc.deliverGold': 'Donate {gold}g gold',
    'cc.minQuality': '{quality} quality or higher',
    'cc.quantityLabel': 'Quantity: {count}',
    'cc.qualitySilver': 'Silver',
    'cc.qualityGold': 'Gold',
    'cc.qualityIridium': 'Iridium',

    'about.title': 'About JunimoStats',
    'about.versionPill': 'Stardew Valley 1.6',
    'about.descriptionHtml':
      '<strong>JunimoStats</strong> is a companion and analytics web app for <em>Stardew Valley</em> designed to optimize crop profitability, manage villager gifts and friendship, and track Community Center progress by importing your save file directly.',
    'about.stackAria': 'Technologies used',
    'about.teamTitle': 'Development Team',
    'about.schoolSubtitle': 'Instituto Tecnológico de Tepic · NoSQL Databases',
    'about.lilithAlt': 'Pixel art portrait of Lilith Moreno Haro',
    'about.lilithRole': 'Full-Stack Development',
    'about.lilithDesc':
      'UI design, game data catalog, save file integration, and core application features.',
    'about.valeAlt': 'Pixel art portrait of Valeria Cervantes Pérez',
    'about.valeRole': 'Frontend & UI Development',
    'about.valeDesc':
      'Stardew Valley-themed interface, interactive components, responsiveness, and user experience.',
    'about.dessAlt': 'Pixel art portrait of Dessiré Saucedo Dominguez',
    'about.dessRole': 'Backend & Database',
    'about.dessDesc':
      'MongoDB NoSQL modeling, REST API endpoints, and farm synchronization.',

    'skills.noProfession': 'No profession',
    'skills.lockedTitle': 'Locked: professions loaded from your save file',
    'skills.levelTag': 'Lv. {level}',

    'xmlErrors.noFile': 'No file selected.',
    'xmlErrors.emptyFile': 'The file is empty. Please select a valid Stardew Valley save file.',
    'xmlErrors.tooLarge': 'The file is too large to be a Stardew Valley save file.',
    'xmlErrors.saveGameInfoFile':
      'You selected "SaveGameInfo". Please select your main farm save file (no file extension).',
    'xmlErrors.invalidFileType': 'Invalid file: only Stardew Valley save files are allowed.',
    'xmlErrors.unreadableContent': 'Could not read the file contents.',
    'xmlErrors.invalidXml': 'The file is not valid Stardew Valley XML.',
    'xmlErrors.noSaveData': 'The file does not contain valid save data.',
    'xmlErrors.saveGameInfoRoot':
      'You selected "SaveGameInfo". Please select your main farm save file (<SaveGame> root).',
    'xmlErrors.invalidRoot':
      'Invalid file: not a Stardew Valley save file (<SaveGame>).',
    'xmlErrors.invalidStructure':
      'The XML file does not match a Stardew Valley save structure.',
    'xmlErrors.fileReadError': 'Could not read the selected file.',
    'xmlErrors.processError':
      'An error occurred while processing the file. Make sure to select a valid Stardew Valley save file.',
  },
};

function normalizeLang(value) {
  if (typeof value !== 'string') return null;
  const clean = value.trim().toLowerCase();
  return SUPPORTED_LANGS.has(clean) ? clean : null;
}

function persistLang(lang) {
  try {
    if (typeof localStorage !== 'undefined' && typeof localStorage.setItem === 'function') {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    }
  } catch {
    // modo privado o almacenamiento bloqueado: sigue en memoria
  }
}

function readStoredLang() {
  try {
    if (typeof localStorage === 'undefined' || typeof localStorage.getItem !== 'function') {
      return null;
    }
    return normalizeLang(localStorage.getItem(LANG_STORAGE_KEY));
  } catch {
    return null;
  }
}

function readQueryLang() {
  try {
    if (typeof window === 'undefined' || !window.location || typeof window.location.search !== 'string') {
      return null;
    }
    const params = new URLSearchParams(window.location.search);
    return normalizeLang(params.get('lang'));
  } catch {
    return null;
  }
}

function readNavigatorLang() {
  if (typeof navigator === 'undefined' || !navigator) return 'es';
  const raw = navigator.language || (Array.isArray(navigator.languages) ? navigator.languages[0] : '');
  if (typeof raw === 'string' && raw.trim().toLowerCase().startsWith('en')) {
    return 'en';
  }
  return 'es';
}

function detectInitialLang() {
  const fromQuery = readQueryLang();
  if (fromQuery) {
    persistLang(fromQuery);
    return fromQuery;
  }
  const fromStorage = readStoredLang();
  if (fromStorage) return fromStorage;
  return readNavigatorLang();
}

let currentLang = detectInitialLang();

function syncDocumentMeta() {
  if (typeof document === 'undefined' || !document) return;
  if (document.documentElement) {
    document.documentElement.lang = currentLang;
  }
  document.title = t('meta.title');
}

function getLang() {
  return currentLang;
}

function setLang(lang) {
  const next = normalizeLang(lang);
  if (next) {
    currentLang = next;
    persistLang(next);
  }
  syncDocumentMeta();
  return currentLang;
}

function lookupMessage(lang, key) {
  const dict = I18N_MESSAGES[lang];
  if (dict && Object.hasOwn(dict, key)) return dict[key];
  return null;
}

function t(key, params) {
  if (typeof key !== 'string' || !key) return '';
  let template = lookupMessage(currentLang, key);
  if (template === null && currentLang !== 'es') {
    template = lookupMessage('es', key);
  }
  if (template === null) return key;

  if (params && typeof params === 'object') {
    template = template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, token) => {
      if (Object.hasOwn(params, token) && params[token] !== undefined && params[token] !== null) {
        return String(params[token]);
      }
      return match;
    });
  }
  return template;
}

function pickNonEmptyString(candidate) {
  return typeof candidate === 'string' && candidate.trim() !== '' ? candidate : null;
}

function pickLocalized(value, fallback = '') {
  const safeFallback = fallback === undefined || fallback === null ? '' : String(fallback);
  if (value === null || value === undefined) return safeFallback;
  if (typeof value === 'string') return pickNonEmptyString(value) ?? safeFallback;
  if (typeof value === 'object') {
    const otherLang = currentLang === 'en' ? 'es' : 'en';
    const primary = Object.hasOwn(value, currentLang) ? pickNonEmptyString(value[currentLang]) : null;
    if (primary !== null) return primary;
    const secondary = Object.hasOwn(value, otherLang) ? pickNonEmptyString(value[otherLang]) : null;
    if (secondary !== null) return secondary;
  }
  return safeFallback;
}

function filterStringList(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.filter((item) => typeof item === 'string' && item.trim() !== '');
}

function pickLocalizedList(value) {
  if (!value || typeof value !== 'object') return [];
  if (Array.isArray(value)) return filterStringList(value);
  const otherLang = currentLang === 'en' ? 'es' : 'en';
  const primary = Object.hasOwn(value, currentLang) ? filterStringList(value[currentLang]) : [];
  if (primary.length > 0) return primary;
  const secondary = Object.hasOwn(value, otherLang) ? filterStringList(value[otherLang]) : [];
  return secondary;
}

function formatNumber(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value ?? '');
  return num.toLocaleString(currentLang === 'en' ? 'en-US' : 'es-MX');
}

const STATIC_ATTR_BINDINGS = [
  { dataAttr: 'data-i18n-placeholder', targetAttr: 'placeholder', prop: 'placeholder' },
  { dataAttr: 'data-i18n-aria', targetAttr: 'aria-label', prop: null },
  { dataAttr: 'data-i18n-title', targetAttr: 'title', prop: 'title' },
  { dataAttr: 'data-i18n-alt', targetAttr: 'alt', prop: 'alt' },
  { dataAttr: 'data-i18n-label', targetAttr: 'label', prop: 'label' },
];

function applyStaticTranslations(root = typeof document !== 'undefined' ? document : null) {
  syncDocumentMeta();
  if (!root || typeof root.querySelectorAll !== 'function') return;

  const collectElements = (attrName) => {
    const matches = [...root.querySelectorAll(`[${attrName}]`)];
    if (typeof root.getAttribute === 'function' && root.getAttribute(attrName) !== null) {
      matches.unshift(root);
    }
    return matches;
  };

  collectElements('data-i18n').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (key) el.textContent = t(key);
  });

  collectElements('data-i18n-html').forEach((el) => {
    const key = el.getAttribute('data-i18n-html');
    if (key) el.innerHTML = t(key);
  });

  STATIC_ATTR_BINDINGS.forEach(({ dataAttr, targetAttr, prop }) => {
    collectElements(dataAttr).forEach((el) => {
      const key = el.getAttribute(dataAttr);
      if (!key) return;
      const translated = t(key);
      if (typeof el.setAttribute === 'function') {
        el.setAttribute(targetAttr, translated);
      }
      if (prop && prop in el) {
        el[prop] = translated;
      }
    });
  });
}

syncDocumentMeta();
