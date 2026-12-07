// Capa editorial del Centro Civico: datos escritos a mano y verificados contra
// la wiki oficial en espanol (https://es.stardewvalleywiki.com) y los JSON del juego.
// Este archivo SI se guarda en git; seedBundles.js lo mezcla cada vez que corre.

// Nombre oficial en espanol y recompensa desbloqueable de cada sala del Centro Civico.
export const ROOM_EDITORIAL = {
  'Pantry': {
    name: { en: 'Pantry', es: 'Despensa' },
    reward: { en: 'Greenhouse', es: 'Invernadero' },
  },
  'Crafts Room': {
    name: { en: 'Crafts Room', es: 'Sala de manualidades' },
    reward: { en: 'Bridge Repair', es: 'Puente de la cantera' },
  },
  'Fish Tank': {
    name: { en: 'Fish Tank', es: 'Pecera' },
    reward: { en: 'Glittering Boulder Removed', es: 'Roca brillante' },
  },
  'Boiler Room': {
    name: { en: 'Boiler Room', es: 'Sala de calderas' },
    reward: { en: 'Minecarts Repaired', es: 'Vagonetas' },
  },
  'Vault': {
    name: { en: 'Vault', es: 'Caja fuerte' },
    reward: { en: 'Bus Repair', es: 'Autobús' },
  },
  'Bulletin Board': {
    name: { en: 'Bulletin Board', es: 'Tablón de anuncios' },
    reward: { en: 'Friendship', es: 'Amistad' },
  },
  'Abandoned Joja Mart': {
    name: { en: 'Abandoned Joja Mart', es: 'MercaJoja abandonado' },
    reward: { en: 'Movie Theater', es: 'Cine' },
  },
};

// Notas y pasos del arbol de dependencias para los 4 lotes de oro de la Caja fuerte.
// La clave es el bundleId numerico (23, 24, 25, 26).
export const GOLD_BUNDLE_EDITORIAL = {
  '23': {
    note: 'Pago de 2.500o · Se desbloquea tras completar 4 lotes',
    deps: [
      'Completar al menos 4 lotes en cualquier otra sala para abrir la Caja fuerte',
      'Juntar 2.500o vendiendo cultivos, peces o minerales',
      'Entregar el pago en el lote de 2.500o de la Caja fuerte (recompensa: 3 Pasteles de chocolate)',
    ],
  },
  '24': {
    note: 'Pago de 5.000o · Se desbloquea tras completar 4 lotes',
    deps: [
      'Completar al menos 4 lotes en cualquier otra sala para abrir la Caja fuerte',
      'Juntar 5.000o vendiendo cosechas o productos artesanales',
      'Entregar el pago en el lote de 5.000o de la Caja fuerte (recompensa: 30 Fertilizantes de calidad)',
    ],
  },
  '25': {
    note: 'Pago de 10.000o · Se desbloquea tras completar 4 lotes',
    deps: [
      'Completar al menos 4 lotes en cualquier otra sala para abrir la Caja fuerte',
      'Juntar 10.000o con cultivos rentables o productos artesanales',
      'Entregar el pago en el lote de 10.000o de la Caja fuerte (recompensa: 1 Pararrayos)',
    ],
  },
  '26': {
    note: 'Pago de 25.000o · Completa los 42.500o totales de la Caja fuerte',
    deps: [
      'Completar al menos 4 lotes en cualquier otra sala para abrir la Caja fuerte',
      'Juntar 25.000o con cosechas grandes, barriles, envasadoras o ganadería',
      'Entregar el pago en el lote de 25.000o de la Caja fuerte (recompensa: 1 Cristalario)',
    ],
  },
};

// Notas cortas y pasos del arbol de dependencias para los 131 ingredientes de los 31 lotes.
// La clave es "<bundleId>:<posicion>" (posicion 0, 1, 2... dentro de items del lote),
// para evitar choques cuando un mismo itemId se repite (como la madera en Construccion).
export const ITEM_EDITORIAL = {
  // =========================================================
  // DESPENSA (Pantry) — Recompensa de sala: Invernadero
  // =========================================================

  // [0] Cultivos de primavera
  '0:0': { // Chirivia
    note: 'Primavera · 4 días de crecimiento',
    deps: [
      'Usar las 15 Semillas de chirivía iniciales o comprarlas en la tienda de Pierre (20o)',
      'Plantar y regar a más tardar el día 24 de Primavera',
      'Cosechar al cuarto día y guardar 1 unidad para el lote',
    ],
  },
  '0:1': { // Judia verde
    note: 'Primavera · 10 días · Enrejado (rebrote cada 3 días)',
    deps: [
      'Comprar Kit de judías en la tienda de Pierre (60o)',
      'Plantar dejando espacio para caminar (es cultivo de enrejado) a más tardar el día 18 de Primavera',
      'Regar durante 10 días hasta la primera cosecha',
    ],
  },
  '0:2': { // Coliflor
    note: 'Primavera · 12 días de crecimiento',
    deps: [
      'Comprar Semillas de coliflor en la tienda de Pierre (80o)',
      'Plantar a más tardar el día 16 de Primavera',
      'Regar durante 12 días y guardar 1 unidad para el lote',
    ],
  },
  '0:3': { // Patata
    note: 'Primavera · 6 días de crecimiento',
    deps: [
      'Comprar Brote de patata en la tienda de Pierre (50o)',
      'Plantar a más tardar el día 22 de Primavera',
      'Regar durante 6 días y cosechar (puede dar patatas extra al recoger)',
    ],
  },

  // [1] Cultivos de verano
  '1:0': { // Tomate
    note: 'Verano · 11 días · Rebrote cada 4 días',
    deps: [
      'Comprar Semillas de tomate en la tienda de Pierre (50o)',
      'Plantar a más tardar el día 17 de Verano',
      'Regar durante 11 días hasta la primera cosecha',
    ],
  },
  '1:1': { // Chile
    note: 'Verano · 5 días · Rebrote cada 3 días',
    deps: [
      'Comprar Semillas de chile en la tienda de Pierre (40o)',
      'Plantar a más tardar el día 23 de Verano',
      'Regar durante 5 días y recoger el primer chile',
    ],
  },
  '1:2': { // Arandano
    note: 'Verano · 13 días · Rebrote cada 4 días (3 frutos por cosecha)',
    deps: [
      'Comprar Semillas de arándano en la tienda de Pierre (80o)',
      'Plantar a más tardar el día 15 de Verano',
      'Regar durante 13 días y cosechar los arándanos',
    ],
  },
  '1:3': { // Melon
    note: 'Verano · 12 días de crecimiento',
    deps: [
      'Comprar Semillas de melón en la tienda de Pierre (80o)',
      'Plantar a más tardar el día 16 de Verano',
      'Regar durante 12 días y guardar 1 melón para el lote',
    ],
  },

  // [2] Cultivos de otono
  '2:0': { // Maiz
    note: 'Verano y Otoño · 14 días · Rebrote cada 4 días',
    deps: [
      'Comprar Semillas de maíz en la tienda de Pierre (150o)',
      'Plantar en Verano o a más tardar el día 14 de Otoño (sobrevive al cambio de Verano a Otoño)',
      'Regar durante 14 días hasta la primera cosecha',
    ],
  },
  '2:1': { // Berenjena
    note: 'Otoño · 5 días · Rebrote cada 5 días',
    deps: [
      'Comprar Semillas de berenjena en la tienda de Pierre (20o)',
      'Plantar a más tardar el día 23 de Otoño',
      'Regar durante 5 días y recoger la primera berenjena',
    ],
  },
  '2:2': { // Calabaza
    note: 'Otoño · 13 días de crecimiento',
    deps: [
      'Comprar Semillas de calabaza en la tienda de Pierre (100o)',
      'Plantar a más tardar el día 15 de Otoño',
      'Regar durante 13 días y guardar 1 calabaza para el lote',
    ],
  },
  '2:3': { // Name
    note: 'Otoño · 10 días de crecimiento',
    deps: [
      'Comprar Semillas de ñame en la tienda de Pierre (60o)',
      'Plantar a más tardar el día 18 de Otoño',
      'Regar durante 10 días y cosechar (también puede caer de duendes excavadores en pisos 1-29)',
    ],
  },

  // [3] Cultivos de calidad (pide 3 de 4, x5 calidad oro)
  '3:0': { // Chirivia x5 oro
    note: 'Primavera · 4 días · 5 unidades calidad oro',
    deps: [
      'Fabricar Fertilizante básico con Savia (2 de Savia por unidad) y aplicarlo antes de sembrar',
      'Plantar al menos 25-30 Semillas de chirivía (20o en tienda de Pierre) a más tardar el día 24 de Primavera',
      'Cosechar y guardar 5 unidades con estrella de oro',
    ],
  },
  '3:1': { // Melon x5 oro
    note: 'Verano · 12 días · 5 unidades calidad oro',
    deps: [
      'Aplicar Fertilizante básico o de calidad en la tierra labrada antes de plantar',
      'Plantar Semillas de melón (80o en tienda de Pierre) a más tardar el día 16 de Verano',
      'Cosechar (mejor con nivel alto de Agricultura) y guardar 5 unidades con estrella de oro',
    ],
  },
  '3:2': { // Calabaza x5 oro
    note: 'Otoño · 13 días · 5 unidades calidad oro',
    deps: [
      'Aplicar Fertilizante básico o de calidad antes de sembrar',
      'Plantar Semillas de calabaza (100o en tienda de Pierre) a más tardar el día 15 de Otoño',
      'Cosechar y guardar 5 unidades con estrella de oro',
    ],
  },
  '3:3': { // Maiz x5 oro
    note: 'Verano y Otoño · 14 días · 5 unidades calidad oro',
    deps: [
      'Aplicar Fertilizante básico o de calidad antes de sembrar (dura varias cosechas)',
      'Plantar Semillas de maíz (150o en tienda de Pierre) al inicio de Verano para tener muchas cosechas hasta Otoño',
      'Ir guardando 5 unidades con estrella de oro',
    ],
  },

  // [4] Origen animal (pide 5 de 6)
  '4:0': { // Leche XXL
    note: 'Vaca con amistad alta · Cubo lechero',
    deps: [
      'Construir un Establo con Robin y comprar una Vaca en el Rancho de Marnie (1.500o)',
      'Comprar el Cubo lechero en el Rancho de Marnie (1.000o)',
      'Alimentar y acariciar a la vaca a diario hasta subir su amistad y ordeñar Leche XXL',
    ],
  },
  '4:1': { // Huevo marron XXL (182)
    note: 'Huevo marrón XXL · Gallina marrón con amistad alta',
    deps: [
      'Construir un Corral con Robin y comprar una Gallina marrón en el Rancho de Marnie (800o)',
      'Alimentar y acariciar a la gallina cada día para subir corazones',
      'Recoger un Huevo marrón XXL del suelo del corral cuando tenga suficiente amistad',
    ],
  },
  '4:2': { // Huevo blanco XXL (174)
    note: 'Huevo blanco XXL · Gallina blanca con amistad alta',
    deps: [
      'Construir un Corral con Robin y comprar una Gallina blanca en el Rancho de Marnie (800o)',
      'Alimentar y acariciar a la gallina cada día para subir corazones',
      'Recoger un Huevo blanco XXL del suelo del corral cuando tenga suficiente amistad',
    ],
  },
  '4:3': { // Leche de cabra XXL
    note: 'Cabra (Establo grande) · Cubo lechero',
    deps: [
      'Mejorar el Establo a Establo grande con Robin',
      'Comprar una Cabra en el Rancho de Marnie (4.000o) y el Cubo lechero (1.000o)',
      'Cuidar a la cabra hasta subir su amistad y ordeñarla cada 2 días para obtener Leche de cabra XXL',
    ],
  },
  '4:4': { // Lana
    note: 'Oveja (Establo de lujo) o Conejo (Corral de lujo)',
    deps: [
      'Mejorar a Establo de lujo (Oveja, 8.000o + Tijeras de esquilar 1.000o) o Corral de lujo (Conejo, 8.000o)',
      'Alimentar al animal hasta que sea adulto',
      'Esquilar a la oveja cada 3 días o recoger la Lana que suelta el conejo cada 4 días',
    ],
  },
  '4:5': { // Huevo de pato
    note: 'Pato (Corral grande) · Cada 2 días',
    deps: [
      'Mejorar el Corral a Corral grande con Robin',
      'Comprar un Pato en el Rancho de Marnie (1.200o)',
      'Alimentarlo hasta que madure (5 noches) y recoger un Huevo de pato cada 2 días',
    ],
  },

  // [5] Origen artesanal (pide 6 de 12)
  '5:0': { // Aceite de trufa
    note: 'Trufa en Prensa de aceite (Nivel 8 de Agricultura)',
    deps: [
      'Conseguir una Trufa con un Cerdo adulto en un Establo de lujo',
      'Alcanzar Nivel 8 de Agricultura y fabricar una Prensa de aceite',
      'Procesar la Trufa en la Prensa de aceite (tarda 6 horas)',
    ],
  },
  '5:1': { // Tela
    note: 'Lana en Telar (Nivel 7 de Agricultura) o reciclando periódicos',
    deps: [
      'Obtener Lana de una Oveja o Conejo (o guardar Periódicos empapados de la pesca)',
      'Alcanzar Nivel 7 de Agricultura y fabricar un Telar (o usar una Máquina recicladora con periódicos)',
      'Procesar la Lana en el Telar (tarda 4 horas)',
    ],
  },
  '5:2': { // Queso de cabra
    note: 'Leche de cabra en Prensa de queso (Nivel 6 de Agricultura)',
    deps: [
      'Ordeñar Leche de cabra de una Cabra adulta en Establo grande',
      'Fabricar una Prensa de queso (Nivel 6 de Agricultura, o recompensa del lote Origen animal)',
      'Procesar la Leche de cabra en la Prensa de queso (tarda ~3 horas)',
    ],
  },
  '5:3': { // Queso
    note: 'Leche de vaca en Prensa de queso (Nivel 6 de Agricultura)',
    deps: [
      'Ordeñar Leche de una Vaca adulta en el Establo',
      'Fabricar una Prensa de queso (Nivel 6 de Agricultura, o recompensa del lote Origen animal)',
      'Procesar la Leche en la Prensa de queso (tarda ~3 horas)',
    ],
  },
  '5:4': { // Miel
    note: 'Colmena (Nivel 3 de Agricultura) · Cada 4 días (no en Invierno)',
    deps: [
      'Alcanzar Nivel 3 de Agricultura y fabricar una Colmena (o conseguirla completando Cultivos de otoño)',
      'Colocar la Colmena al aire libre en Primavera, Verano u Otoño',
      'Recoger la Miel tras 4 días',
    ],
  },
  '5:5': { // Mermelada
    note: 'Cualquier fruta en Envasadora (Nivel 4 de Agricultura)',
    deps: [
      'Alcanzar Nivel 4 de Agricultura y fabricar una Envasadora (o ganarla en Cultivos de calidad)',
      'Introducir cualquier fruta (como moras, melones o arándanos) en la Envasadora',
      'Esperar 2-3 días y recoger la Mermelada',
    ],
  },
  '5:6': { // Manzana
    note: 'Árbol de manzana (Otoño, 28 días) o Cueva de murciélagos',
    deps: [
      'Comprar un Brote de manzano en la tienda de Pierre (2.000o) o elegir Murciélagos en la cueva de la granja',
      'Plantar el brote con los 8 cuadros alrededor despejados al menos 28 días antes de Otoño (o en el Invernadero)',
      'Recoger la Manzana durante el Otoño',
    ],
  },
  '5:7': { // Albaricoque
    note: 'Árbol de albaricoque (Primavera, 28 días) o Cueva de murciélagos',
    deps: [
      'Comprar un Brote de albaricoquero en la tienda de Pierre (1.000o) o elegir Murciélagos en la cueva',
      'Plantar con los 8 cuadros alrededor despejados al menos 28 días antes de Primavera (o en el Invernadero)',
      'Recoger el Albaricoque durante la Primavera',
    ],
  },
  '5:8': { // Naranja
    note: 'Árbol de naranja (Verano, 28 días) o Cueva de murciélagos',
    deps: [
      'Comprar un Brote de naranjo en la tienda de Pierre (2.000o) o elegir Murciélagos en la cueva',
      'Plantar con los 8 cuadros alrededor despejados al menos 28 días antes de Verano (o en el Invernadero)',
      'Recoger la Naranja durante el Verano',
    ],
  },
  '5:9': { // Melocoton
    note: 'Árbol de melocotón (Verano, 28 días) o Cueva de murciélagos',
    deps: [
      'Comprar un Brote de melocotonero en la tienda de Pierre (3.000o) o elegir Murciélagos en la cueva',
      'Plantar con los 8 cuadros alrededor despejados al menos 28 días antes de Verano (o en el Invernadero)',
      'Recoger el Melocotón durante el Verano',
    ],
  },
  '5:10': { // Granada
    note: 'Árbol de granada (Otoño, 28 días) o Cueva de murciélagos',
    deps: [
      'Comprar un Brote de granado en la tienda de Pierre (3.000o) o elegir Murciélagos en la cueva',
      'Plantar con los 8 cuadros alrededor despejados al menos 28 días antes de Otoño (o en el Invernadero)',
      'Recoger la Granada durante el Otoño',
    ],
  },
  '5:11': { // Cereza
    note: 'Árbol de cereza (Primavera, 28 días) o Cueva de murciélagos',
    deps: [
      'Comprar un Brote de cerezo en la tienda de Pierre (1.700o) o elegir Murciélagos en la cueva',
      'Plantar con los 8 cuadros alrededor despejados al menos 28 días antes de Primavera (o en el Invernadero)',
      'Recoger la Cereza durante la Primavera',
    ],
  },

  // =========================================================
  // PECERA (Fish Tank) — Recompensa de sala: Roca brillante
  // =========================================================

  // [6] Peces fluviales
  '6:0': { // Pez sol
    note: 'Río · Primavera y Verano · 6:00 a 19:00 · Soleado o viento',
    deps: [
      'Equipar cualquier caña de pescar',
      'Esperar un día soleado o con viento en Primavera o Verano',
      'Pescar en el río del Pueblo Pelícano o del Bosque Tizón entre 6:00 y 19:00',
    ],
  },
  '6:1': { // Pez gato
    note: 'Río · 6:00 a 24:00 · Solo con lluvia',
    deps: [
      'Recomendado: usar Caña de fibra de vidrio (o mejor) de la tienda de Willy',
      'Esperar día de lluvia en Primavera u Otoño (o en Verano en el Bosque Secreto; en Invierno solo con Tótem de lluvia)',
      'Pescar en el río del Pueblo Pelícano o Bosque Tizón entre 6:00 y 24:00',
    ],
  },
  '6:2': { // Sabalo
    note: 'Río · Primavera, Verano y Otoño · 9:00 a 2:00 · Solo con lluvia',
    deps: [
      'Esperar un día de lluvia en Primavera, Verano u Otoño',
      'Ir al río del Pueblo Pelícano o del Bosque Tizón',
      'Pescar entre 9:00 y 2:00',
    ],
  },
  '6:3': { // Trucha tigre
    note: 'Río · Otoño e Invierno · 6:00 a 19:00 · Cualquier clima',
    deps: [
      'Ir al río del Pueblo Pelícano o del Bosque Tizón en Otoño o Invierno',
      'Pescar en cualquier clima entre 6:00 y 19:00',
    ],
  },

  // [7] Peces de lago
  '7:0': { // Perca (Largemouth Bass)
    note: 'Lago de la montaña · Todo el año · 6:00 a 19:00',
    deps: [
      'Ir al Lago de la montaña (junto a la entrada de Las minas)',
      'Pescar en cualquier estación y clima entre 6:00 y 19:00',
    ],
  },
  '7:1': { // Carpa
    note: 'Lago de la montaña (Prim/Ver/Oto) o Bosque Secreto/Cloacas (todo el año)',
    deps: [
      'Ir al Lago de la montaña en Primavera, Verano u Otoño (o al Bosque Secreto / Cloacas todo el año)',
      'Pescar a cualquier hora y en cualquier clima',
    ],
  },
  '7:2': { // Siluro (Bullhead)
    note: 'Lago de la montaña · Todo el año · Cualquier hora y clima',
    deps: [
      'Ir al Lago de la montaña (junto a la carpintería de Robin y Las minas)',
      'Pescar en cualquier estación, hora y clima',
    ],
  },
  '7:3': { // Esturion
    note: 'Lago de la montaña · Verano e Invierno · 6:00 a 19:00',
    deps: [
      'Recomendado: subir nivel de Pesca o usar comida/corcho que amplíe la barra (es un pez difícil)',
      'Ir al Lago de la montaña en Verano o Invierno',
      'Pescar en cualquier clima entre 6:00 y 19:00',
    ],
  },

  // [8] Peces marinos
  '8:0': { // Sardina
    note: 'Océano · Primavera, Otoño e Invierno · 6:00 a 19:00',
    deps: [
      'Ir a la Playa en Primavera, Otoño o Invierno',
      'Pescar en el océano entre 6:00 y 19:00 en cualquier clima',
    ],
  },
  '8:1': { // Atun
    note: 'Océano · Verano e Invierno · 6:00 a 19:00',
    deps: [
      'Ir a la Playa en Verano o Invierno (también todo el año en Isla Jengibre)',
      'Pescar en el océano entre 6:00 y 19:00 en cualquier clima',
    ],
  },
  '8:2': { // Pargo colorado
    note: 'Océano · Verano y Otoño · 6:00 a 19:00 · Solo con lluvia',
    deps: [
      'Esperar un día de lluvia en Verano u Otoño (en Invierno solo con Tótem de lluvia)',
      'Ir a la Playa y pescar en el océano entre 6:00 y 19:00',
    ],
  },
  '8:3': { // Tilapia
    note: 'Océano · Verano y Otoño · 6:00 a 14:00',
    deps: [
      'Ir a la Playa en Verano u Otoño (también todo el año en Isla Jengibre)',
      'Pescar en el océano por la mañana, entre 6:00 y 14:00',
    ],
  },

  // [9] Peces nocturnos
  '9:0': { // Lucio
    note: 'Río, Lago o estanque del Bosque · Otoño · 12:00 a 2:00 · Lluvia',
    deps: [
      'Esperar un día de lluvia en Otoño (en Invierno solo con Tótem de lluvia)',
      'Ir al río, Lago de la montaña o estanque del Bosque Tizón',
      'Pescar desde las 12:00 hasta las 2:00',
    ],
  },
  '9:1': { // Besugo
    note: 'Río · Todo el año · 18:00 a 2:00 · Cualquier clima',
    deps: [
      'Ir al río del Pueblo Pelícano o del Bosque Tizón en cualquier estación y clima',
      'Pescar al anochecer, entre 18:00 y 2:00',
    ],
  },
  '9:2': { // Anguila
    note: 'Océano · Primavera y Otoño · 16:00 a 2:00 · Solo con lluvia',
    deps: [
      'Esperar un día de lluvia en Primavera u Otoño',
      'Ir a la Playa y pescar en el océano entre 16:00 y 2:00',
    ],
  },

  // [10] Peces especiales
  '10:0': { // Pez globo
    note: 'Océano · Verano · 12:00 a 16:00 · Soleado',
    deps: [
      'Subir nivel de Pesca o usar comida con bono de pesca',
      'Ir a la playa en un día soleado de Verano entre 12:00 y 16:00 (también aparece todo el año en Isla Jengibre)',
    ],
  },
  '10:1': { // Pez fantasma
    note: 'Las minas (pisos 20 y 60) · Todo el año · O botín de Fantasmas',
    deps: [
      'Bajar al piso 20 o 60 de Las minas (estanque subterráneo)',
      'Pescar a cualquier hora del año (también puede caer al derrotar Fantasmas en pisos 51-79)',
    ],
  },
  '10:2': { // Lenguado (Sandfish)
    note: 'Desierto de Calico · Todo el año · 6:00 a 20:00',
    deps: [
      'Reparar el Autobús completando la Caja fuerte para acceder al Desierto de Calico',
      'Ir al estanque del Desierto y pescar entre 6:00 y 20:00 cualquier día del año',
    ],
  },
  '10:3': { // Muyu (Woodskip)
    note: 'Bosque Secreto · Todo el año · Cualquier hora',
    deps: [
      'Mejorar el Hacha a Hacha de acero con Clint para romper el tronco grande al noroeste del Bosque Tizón',
      'Entrar al Bosque Secreto y pescar en el estanque a cualquier hora y en cualquier estación',
    ],
  },

  // [11] Trampa para cangrejos (pide 5 de 10)
  '11:0': { // Langosta
    note: 'Trampa para cangrejos en el océano (La playa)',
    deps: [
      'Alcanzar Nivel 3 de Pesca y comprar (1.500o con Willy) o fabricar una Trampa para cangrejos',
      'Colocarla en el agua del océano en La playa y ponerle Cebo',
      'Recoger al día siguiente hasta atrapar una Langosta',
    ],
  },
  '11:1': { // Cangrejo de rio
    note: 'Trampa para cangrejos en agua dulce (río, lago o estanque)',
    deps: [
      'Alcanzar Nivel 3 de Pesca y conseguir una Trampa para cangrejos',
      'Colocarla en agua dulce (río, Lago de la montaña o estanque de la granja) con Cebo',
      'Revisarla al día siguiente hasta obtener un Cangrejo de río',
    ],
  },
  '11:2': { // Cangrejo
    note: 'Trampa para cangrejos en el océano o Cangrejos de roca/lava en Las minas',
    deps: [
      'Colocar una Trampa para cangrejos con Cebo en el océano en La playa',
      'Alternativa sin trampa: derrotar Cangrejos de roca (pisos 1-29) o Cangrejos de lava (pisos 81-119) en Las minas',
    ],
  },
  '11:3': { // Berberecho
    note: 'Recolección en la Playa todo el año o Trampa en el océano',
    deps: [
      'Recorrer la arena de La playa cualquier día del año para recogerlo del suelo sin necesidad de trampa',
      'También puede atraparse en una Trampa para cangrejos con Cebo en el océano',
    ],
  },
  '11:4': { // Mejillon
    note: 'Recolección en la Playa todo el año o Trampa en el océano',
    deps: [
      'Recorrer la arena de La playa cualquier día del año para recogerlo del suelo',
      'También puede atraparse en una Trampa para cangrejos con Cebo en el océano',
    ],
  },
  '11:5': { // Gamba
    note: 'Trampa para cangrejos en el océano (La playa)',
    deps: [
      'Alcanzar Nivel 3 de Pesca y conseguir una Trampa para cangrejos',
      'Colocarla en el agua de La playa y ponerle Cebo',
      'Revisarla al día siguiente hasta atrapar una Gamba',
    ],
  },
  '11:6': { // Caracol
    note: 'Trampa para cangrejos en agua dulce (río, lago o estanque)',
    deps: [
      'Alcanzar Nivel 3 de Pesca y conseguir una Trampa para cangrejos',
      'Colocarla en agua dulce (río, lago o estanque de la granja) con Cebo',
      'Revisarla al día siguiente hasta atrapar un Caracol',
    ],
  },
  '11:7': { // Bigaro
    note: 'Trampa para cangrejos en agua dulce (río, lago o estanque)',
    deps: [
      'Alcanzar Nivel 3 de Pesca y conseguir una Trampa para cangrejos',
      'Colocarla en agua dulce (río, lago o estanque de la granja) con Cebo',
      'Revisarla al día siguiente hasta atrapar un Bígaro',
    ],
  },
  '11:8': { // Ostra
    note: 'Recolección en la Playa todo el año o Trampa en el océano',
    deps: [
      'Recorrer la arena de La playa cualquier día del año para recogerla del suelo sin trampa',
      'También puede atraparse en una Trampa para cangrejos con Cebo en el océano',
    ],
  },
  '11:9': { // Almeja
    note: 'Recolección en la Playa todo el año o Trampa en el océano',
    deps: [
      'Recorrer la arena de La playa cualquier día del año para recogerla del suelo sin trampa',
      'También puede atraparse en una Trampa para cangrejos con Cebo en el océano',
    ],
  },

  // =========================================================
  // SALA DE MANUALIDADES (Crafts Room) — Recompensa: Puente de la cantera
  // =========================================================

  // [13] Recoleccion primaveral
  '13:0': { // Rabano silvestre
    note: 'Recolección en Primavera · Todo el valle',
    deps: [
      'Recorrer el Bosque Tizón, la Montaña, el Remanso y el Pueblo durante la Primavera',
      'También puede crecer plantando Semillas primaverales (7 días)',
    ],
  },
  '13:1': { // Narciso
    note: 'Recolección en Primavera · Pueblo, Montaña y Parada de autobús',
    deps: [
      'Recorrer el Pueblo, la Parada de autobús, el Remanso y la Montaña en Primavera',
      'También se vende en la Danza floral (50o) o crece con Semillas primaverales',
    ],
  },
  '13:2': { // Puerro
    note: 'Recolección en Primavera · Montaña, Remanso y Parada de autobús',
    deps: [
      'Recorrer el Remanso, la Montaña y la Parada de autobús durante la Primavera',
      'También puede crecer plantando Semillas primaverales (7 días)',
    ],
  },
  '13:3': { // Diente de leon
    note: 'Recolección en Primavera · Pueblo, Bosque y Parada de autobús',
    deps: [
      'Recorrer el Bosque Tizón, el Pueblo y la Parada de autobús durante la Primavera',
      'También se vende en la Danza floral (50o) o crece con Semillas primaverales',
    ],
  },

  // [14] Recoleccion veraniega
  '14:0': { // Baya especiada
    note: 'Recolección en Verano · Todo el valle',
    deps: [
      'Recorrer el Bosque Tizón, la Montaña, la Parada de autobús y el Remanso en Verano',
      'También aparece en la Cueva de murciélagos o cultivando Semillas veraniegas (7 días)',
    ],
  },
  '14:1': { // Uva
    note: 'Recolección en Verano · O cultivo en Otoño (Kit de uvas, 60o)',
    deps: [
      'Recogerla del suelo en el Remanso, la Montaña o la Parada de autobús durante el Verano',
      'Alternativa en Otoño: plantar Kit de uvas (60o en tienda de Pierre, 10 días)',
    ],
  },
  '14:2': { // Guisante dulce
    note: 'Recolección en Verano · Pueblo, Bosque y Montaña',
    deps: [
      'Recorrer el Pueblo, el Bosque Tizón, el Remanso y la Montaña durante el Verano',
      'También puede crecer plantando Semillas veraniegas (7 días)',
    ],
  },

  // [15] Recoleccion otonal
  '15:0': { // Seta comun
    note: 'Recolección en Otoño · Bosque Secreto o Cueva de setas',
    deps: [
      'Recogerla del suelo en el Bosque Tizón o el Bosque Secreto durante el Otoño (en el Bosque Secreto también en Primavera)',
      'También sale en la Cueva de la granja (opción Setas) o con Semillas otoñales',
    ],
  },
  '15:1': { // Ciruela salvaje
    note: 'Recolección en Otoño · Montaña, Remanso y Parada de autobús',
    deps: [
      'Recorrer la Montaña, el Remanso y la Parada de autobús durante el Otoño',
      'También puede aparecer en la Cueva de murciélagos o con Semillas otoñales',
    ],
  },
  '15:2': { // Avellana
    note: 'Recolección en Otoño · Remanso, Montaña y Bosque Tizón',
    deps: [
      'Recorrer el Remanso, la Montaña y el Bosque Tizón en Otoño (también caen al sacudir arces del 15 al 28 de Otoño)',
      'También puede crecer plantando Semillas otoñales (7 días)',
    ],
  },
  '15:3': { // Mora
    note: 'Recolección en Otoño · Arbustos del 8 al 11 de Otoño',
    deps: [
      'Recogerla del suelo por todo el valle en Otoño, o sacudir arbustos con bayas entre los días 8 y 11 de Otoño',
      'También puede aparecer en la Cueva de murciélagos o con Semillas otoñales',
    ],
  },

  // [16] Recoleccion invernal
  '16:0': { // Raiz invernal
    note: 'Invierno · Cavar tierra/nieve con el azadón o pisos 41-79 de Las minas',
    deps: [
      'Usar el azadón en tierra despejada o puntos de artefactos (gusanos) durante el Invierno',
      'Alternativa: derrotar Babas azules en pisos 41-79 de Las minas o plantar Semillas invernales',
    ],
  },
  '16:1': { // Fruta de cristal
    note: 'Recolección en Invierno · Todo el valle o pisos 41-79 de Las minas',
    deps: [
      'Recorrer el valle durante el Invierno para recogerla del suelo',
      'Alternativa: derrotar Duendes del polvo en pisos 41-79 de Las minas o plantar Semillas invernales',
    ],
  },
  '16:2': { // Name nival
    note: 'Invierno · Cavar tierra/nieve con el azadón',
    deps: [
      'Usar el azadón en tierra o puntos de artefactos (gusanos) por el valle durante el Invierno (especialmente en La playa)',
      'También puede crecer plantando Semillas invernales (7 días)',
    ],
  },
  '16:3': { // Azafran
    note: 'Recolección en Invierno · Todo el valle',
    deps: [
      'Recorrer la Montaña, el Pueblo, el Bosque Tizón o La playa durante el Invierno',
      'También puede crecer plantando Semillas invernales (7 días)',
    ],
  },

  // [17] Construccion (388 aparece dos veces)
  '17:0': { // Madera x99 (primera pila)
    note: 'Talar árboles con el hacha (primera pila de 99)',
    deps: [
      'Talar árboles y ramas en la granja o en el Bosque Tizón con el hacha',
      'Guardar una pila de 99 de Madera (o comprarla en la carpintería de Robin)',
    ],
  },
  '17:1': { // Madera x99 (segunda pila)
    note: 'Talar árboles con el hacha (segunda pila de 99)',
    deps: [
      'Seguir talando árboles en la granja, Montaña o Bosque Tizón (el lote pide 198 de Madera en total)',
      'Guardar una segunda pila de 99 de Madera para esta casilla',
    ],
  },
  '17:2': { // Piedra x99
    note: 'Picar rocas en la granja o en Las minas',
    deps: [
      'Romper rocas con el pico en la granja o en cualquier piso de Las minas',
      'Juntar 99 de Piedra (o comprarla en la carpintería de Robin)',
    ],
  },
  '17:3': { // Madera noble x10
    note: 'Tocones grandes (Hacha de cobre) o Bosque Secreto (Hacha de acero)',
    deps: [
      'Mejorar el Hacha a Hacha de cobre con Clint para talar tocones grandes en la granja (2 de Madera noble cada uno)',
      'Con Hacha de acero puedes abrir el Bosque Secreto, donde salen 6 tocones (12 de Madera noble) cada día',
    ],
  },

  // [19] Recoleccion exotica (pide 5 de 9)
  '19:0': { // Coco
    note: 'Desierto de Calico · Recolección todo el año',
    deps: [
      'Reparar el Autobús completando la Caja fuerte para viajar al Desierto de Calico (o revisar el Carro ambulante)',
      'Recoger un Coco del suelo en el Desierto (también salen en Isla Jengibre)',
    ],
  },
  '19:1': { // Higo chumbo
    note: 'Desierto de Calico · Recolección todo el año',
    deps: [
      'Reparar el Autobús completando la Caja fuerte para viajar al Desierto de Calico',
      'Recoger un Higo chumbo del suelo (o cultivar Semillas de cactus de Sandy por 150o en maceta/Invernadero)',
    ],
  },
  '19:2': { // Zanahoria cavernaria
    note: 'Las minas · Cavar tierra o romper cajas y barriles',
    deps: [
      'Entrar a Las minas con el azadón desde los primeros pisos',
      'Romper cajas/barriles o cavar en zonas de tierra dentro de Las minas hasta conseguir 1',
    ],
  },
  '19:3': { // Seta roja
    note: 'Bosque Secreto (Verano) · Las minas (pisos 27+) · Cueva de setas',
    deps: [
      'Buscar en Las minas a partir del piso 27 (en especial pisos de setas a partir del 81) o en la Cueva de setas',
      'Alternativa: recogerla en el Bosque Secreto durante el Verano',
    ],
  },
  '19:4': { // Seta lila
    note: 'Las minas (pisos 81+) · Cueva de setas',
    deps: [
      'Bajar a la zona de lava de Las minas (pisos 81 a 119) y buscarla en el suelo',
      'También puede aparecer en la Cueva de la granja si elegiste la opción de Setas',
    ],
  },
  '19:5': { // Jarabe de arce
    note: 'Resinera en un Arce · 9 días (Nivel 3 de Recolección)',
    deps: [
      'Alcanzar Nivel 3 de Recolección y fabricar una Resinera (40 Madera + 2 Lingotes de cobre)',
      'Colocar la Resinera en un Arce (árbol de corteza clara y hoja ancha)',
      'Esperar 9 días y recoger el Jarabe de arce (funciona incluso en Invierno)',
    ],
  },
  '19:6': { // Resina de roble
    note: 'Resinera en un Roble · 7-8 días (Nivel 3 de Recolección)',
    deps: [
      'Alcanzar Nivel 3 de Recolección y fabricar una Resinera (40 Madera + 2 Lingotes de cobre)',
      'Colocar la Resinera en un Roble',
      'Esperar 7-8 días y recoger la Resina de roble (funciona incluso en Invierno)',
    ],
  },
  '19:7': { // Brea de pino
    note: 'Resinera en un Pino · 5-6 días (Nivel 3 de Recolección)',
    deps: [
      'Alcanzar Nivel 3 de Recolección y fabricar una Resinera (40 Madera + 2 Lingotes de cobre)',
      'Colocar la Resinera en un Pino',
      'Esperar 5-6 días y recoger la Brea de pino (funciona incluso en Invierno)',
    ],
  },
  '19:8': { // Colmenilla
    note: 'Bosque Secreto en Primavera · O Cueva de setas',
    deps: [
      'Mejorar el Hacha a Hacha de acero para entrar al Bosque Secreto durante la Primavera',
      'Recoger una Colmenilla del suelo (también sale en la Granja Forestal o en la Cueva de setas)',
    ],
  },

  // =========================================================
  // SALA DE CALDERAS (Boiler Room) — Recompensa: Vagonetas
  // =========================================================

  // [20] Herrero
  '20:0': { // Lingote de cobre
    note: 'Fundir 5 Menas de cobre + 1 Carbón en un Horno',
    deps: [
      'Picar 5 Menas de cobre en Las minas (pisos 1-39) y conseguir 1 de Carbón',
      'Fabricar un Horno (Clint te da la receta tras tu primera mena de cobre)',
      'Fundir en el Horno durante 30 minutos del juego para obtener el Lingote de cobre',
    ],
  },
  '20:1': { // Lingote de hierro
    note: 'Fundir 5 Menas de hierro + 1 Carbón en un Horno',
    deps: [
      'Picar 5 Menas de hierro en Las minas (pisos 40-79) y conseguir 1 de Carbón',
      'Fundir en el Horno durante 2 horas del juego para obtener el Lingote de hierro',
    ],
  },
  '20:2': { // Lingote de oro
    note: 'Fundir 5 Menas de oro + 1 Carbón en un Horno',
    deps: [
      'Picar 5 Menas de oro en Las minas (pisos 80-119) y conseguir 1 de Carbón',
      'Fundir en el Horno durante 5 horas del juego para obtener el Lingote de oro',
    ],
  },

  // [21] Geologo
  '21:0': { // Cuarzo
    note: 'Las minas · Cualquier piso (del suelo)',
    deps: [
      'Bajar a cualquier piso de Las minas y recoger un Cuarzo del suelo',
      'También puede obtenerse reciclando gafas rotas o CDs rotos en una Máquina recicladora',
    ],
  },
  '21:1': { // Cristal terrestre
    note: 'Las minas · Pisos 1-39 · O en geodas',
    deps: [
      'Recorrer los pisos 1 a 39 de Las minas y recoger un Cristal terrestre del suelo',
      'También puede caer de Cavadorines (pisos 6-29) o abrirse en Geodas y Omnigeodas con Clint',
    ],
  },
  '21:2': { // Lagrima helada
    note: 'Las minas · Pisos 41-79 · O en Geodas de hielo',
    deps: [
      'Recorrer la zona helada de Las minas (pisos 41 a 79) y recoger una Lágrima helada del suelo',
      'También cae de Duendes del polvo o al abrir Geodas de hielo y Omnigeodas con Clint',
    ],
  },
  '21:3': { // Cuarzo de fuego
    note: 'Las minas · Pisos 81-119 · O en Geodas de magma',
    deps: [
      'Recorrer la zona de lava de Las minas (pisos 81 a 119) y recoger un Cuarzo de fuego del suelo',
      'También sale al abrir Geodas de magma y Omnigeodas con Clint',
    ],
  },

  // [22] Aventurero (pide 2 de 4)
  '22:0': { // Baba x99
    note: 'Botín de Babas en cualquier piso de Las minas',
    deps: [
      'Derrotar Babas (verdes, azules o rojas) en Las minas o el Bosque Secreto',
      'Acumular 99 unidades de Baba (también se consigue en el Corral de babas)',
    ],
  },
  '22:1': { // Ala de murcielago x10
    note: 'Murciélagos en Las minas (pisos 31-119) · O Krobus los domingos',
    deps: [
      'Derrotar Murciélagos (pisos 31-39), Murciélagos de hielo (41-79) o Murciélagos de lava (80-119)',
      'Juntar 10 Alas de murciélago (Krobus también vende 10 los domingos en Las cloacas)',
    ],
  },
  '22:2': { // Esencia solar
    note: 'Fantasmas, Niños calamar o Cabezas de metal en Las minas · O Krobus',
    deps: [
      'Derrotar Fantasmas (pisos 51-79), Cabezas de metal (80-119) o Niños calamar (91-119) en Las minas',
      'Alternativa: comprarla a Krobus en Las cloacas (vende 10 al día tras donar 60 objetos al Museo)',
    ],
  },
  '22:3': { // Esencia sombria
    note: 'Bestias y chamanes de las sombras (pisos 80-119) · O Krobus',
    deps: [
      'Derrotar Bestias de las sombras o Chamanes de las sombras en pisos 80-119 de Las minas',
      'Alternativa: comprarla a Krobus en Las cloacas (vende 10 al día tras donar 60 objetos al Museo)',
    ],
  },

  // =========================================================
  // TABLON DE ANUNCIOS (Bulletin Board) — Recompensa: Amistad
  // =========================================================

  // [31] Chef
  '31:0': { // Jarabe de arce
    note: 'Resinera en un Arce · 9 días (Nivel 3 de Recolección)',
    deps: [
      'Alcanzar Nivel 3 de Recolección y fabricar una Resinera (40 Madera + 2 Lingotes de cobre)',
      'Colocar la Resinera en un Arce y esperar 9 días para recoger el Jarabe de arce',
    ],
  },
  '31:1': { // Helecho
    note: 'Bosque Secreto en Verano (requiere Hacha de acero)',
    deps: [
      'Mejorar el Hacha a Hacha de acero con Clint para romper el tronco que bloquea el Bosque Secreto',
      'Entrar al Bosque Secreto durante el Verano y recoger un Helecho del suelo (también sale en pisos prehistóricos de la Caverna Calavera e Isla Jengibre)',
    ],
  },
  '31:2': { // Trufa
    note: 'Requiere Cerdo adulto (Establo de lujo)',
    deps: [
      'Construir Establo con Robin y mejorarlo hasta Establo de lujo',
      'Comprar Cerdo en el Rancho de Marnie (16.000o)',
      'Esperar 10 días de crecimiento alimentándolo cada día',
      'Dejarlo salir al exterior en día sin lluvia (Primavera, Verano u Otoño)',
    ],
  },
  '31:3': { // Amapola
    note: 'Verano · 7 días de crecimiento',
    deps: [
      'Comprar Semillas de amapola en la tienda de Pierre (100o)',
      'Plantar a más tardar el día 21 de Verano',
      'Regar durante 7 días y cosechar 1 Amapola',
    ],
  },
  '31:4': { // Rollitos maki
    note: 'Cocina: 1 Pescado + 1 Alga + 1 Arroz (o comprar en el Salón)',
    deps: [
      'Mejorar la casa con Robin para tener cocina (o usar un Kit de cocina)',
      'Aprender la receta viendo La reina de la salsa (21 de Verano, Año 1) o comprarla en el Salón Fruta Estelar (300o)',
      'Cocinar con 1 Pescado cualquiera + 1 Alga (pescando en el mar) + 1 Arroz (tienda de Pierre)',
    ],
  },
  '31:5': { // Huevo frito
    note: 'Cocina: 1 Huevo cualquiera (receta inicial)',
    deps: [
      'Mejorar la casa con Robin para desbloquear la cocina (o usar un Kit de cocina)',
      'Conseguir 1 Huevo cualquiera (gallina en el Corral o comprarlo si aparece en el Salón)',
      'Cocinar Huevo frito (la receta viene desbloqueada desde el principio)',
    ],
  },

  // [32] Estudio de campo
  '32:0': { // Seta lila
    note: 'Las minas (pisos 81+) · O Cueva de setas',
    deps: [
      'Bajar a los pisos 81 a 119 de Las minas y recogerla del suelo',
      'También puede aparecer en la Cueva de la granja si elegiste Setas',
    ],
  },
  '32:1': { // Concha de nautilo
    note: 'Recolección en la playa en Invierno',
    deps: [
      'Visitar la playa durante días de Invierno y revisar la arena',
      'También puede enviarla Demetrius por correo al llegar a 7 o más corazones',
    ],
  },
  '32:2': { // Barbo (Chub)
    note: 'Lago de la montaña o río del Bosque · Todo el año · Cualquier hora',
    deps: [
      'Ir al Lago de la montaña o al río del Bosque Tizón',
      'Pescar en cualquier estación, clima y horario',
    ],
  },
  '32:3': { // Geoda de hielo
    note: 'Las minas (pisos 41-79) · Entregar SIN abrirla con Clint',
    deps: [
      'Picar rocas en la zona helada de Las minas (pisos 41 a 79)',
      'Guardar 1 Geoda de hielo sin llevarla a romper con Clint y entregarla directo al lote',
    ],
  },

  // [33] Encantador
  '33:0': { // Resina de roble
    note: 'Resinera en un Roble · 7-8 días (Nivel 3 de Recolección)',
    deps: [
      'Alcanzar Nivel 3 de Recolección y fabricar una Resinera (40 Madera + 2 Lingotes de cobre)',
      'Colocar la Resinera en un Roble y esperar 7-8 días para recoger la Resina de roble',
    ],
  },
  '33:1': { // Vino
    note: 'Cualquier fruta en un Barril (Nivel 8 de Agricultura, ~7 días)',
    deps: [
      'Alcanzar Nivel 8 de Agricultura y fabricar un Barril (o ganarlo completando el lote Origen artesanal)',
      'Introducir cualquier fruta en el Barril y esperar 7 días para recoger el Vino',
    ],
  },
  '33:2': { // Pata de conejo
    note: 'Conejo (Corral de lujo) con amistad alta · O Serpientes en Caverna Calavera',
    deps: [
      'Mejorar el Corral a Corral de lujo con Robin y comprar un Conejo en el Rancho de Marnie (8.000o)',
      'Alimentar y acariciar al conejo a diario para subir corazones hasta que suelte una Pata de conejo',
      'Alternativa: puede caer raramente de Serpientes en la Caverna Calavera o venderse en el Carro ambulante',
    ],
  },
  '33:3': { // Granada
    note: 'Árbol de granada (Otoño, 28 días) o Cueva de murciélagos',
    deps: [
      'Comprar un Brote de granado en la tienda de Pierre (3.000o) o elegir Murciélagos en la cueva',
      'Plantarlo con los 8 cuadros alrededor libres al menos 28 días antes de Otoño (o en el Invernadero)',
      'Recoger 1 Granada durante el Otoño',
    ],
  },

  // [34] Tinte
  '34:0': { // Seta roja
    note: 'Bosque Secreto (Verano) · Las minas (pisos 27+) · Cueva de setas',
    deps: [
      'Buscar en Las minas desde el piso 27 (muy común en pisos de setas 81+) o en la Cueva de setas',
      'Alternativa: recogerla en el Bosque Secreto durante el Verano',
    ],
  },
  '34:1': { // Erizo de mar
    note: 'Playa (zona este) · Reparar puente roto con 300 de Madera',
    deps: [
      'Juntar 300 de Madera y reparar el puente roto al este de La playa',
      'Cruzar a las pozas de marea cualquier día del año y recoger un Erizo de mar',
    ],
  },
  '34:2': { // Girasol
    note: 'Verano y Otoño · 8 días de crecimiento',
    deps: [
      'Comprar Semillas de girasol en la tienda de Pierre (100o en 1.6)',
      'Plantar en Verano o a más tardar el día 20 de Otoño',
      'Regar durante 8 días y cosechar 1 Girasol',
    ],
  },
  '34:3': { // Pluma de pato
    note: 'Pato (Corral grande) con amistad alta',
    deps: [
      'Mejorar el Corral a Corral grande y comprar un Pato en el Rancho de Marnie (1.200o)',
      'Alimentar y acariciar al pato a diario hasta subir su amistad y recoger una Pluma de pato del suelo',
    ],
  },
  '34:4': { // Aguamarina
    note: 'Las minas · Picar nodos de aguamarina (pisos 40+)',
    deps: [
      'Bajar a Las minas a partir del piso 40 y picar rocas azules de Aguamarina o nodos de gema',
      'También puede aparecer en cofres de pesca, bateando o en la Cantera',
    ],
  },
  '34:5': { // Lombarda
    note: 'Verano · 9 días · Semillas en Pierre desde Año 2 (o Carro ambulante en Año 1)',
    deps: [
      'En Año 2+: comprar Semillas de lombarda en la tienda de Pierre (100o) en Verano',
      'En Año 1: revisar el Carro ambulante cada viernes y domingo en el Bosque Tizón (o buscar semillas de monstruos en Caverna Calavera)',
      'Plantar a más tardar el día 19 de Verano y regar durante 9 días',
    ],
  },

  // [35] Pienso
  '35:0': { // Trigo x10
    note: 'Verano y Otoño · 4 días · Cosechar con guadaña (10 unidades)',
    deps: [
      'Comprar al menos 10 Semillas de trigo en la tienda de Pierre (10o cada una)',
      'Plantar en Verano o a más tardar el día 24 de Otoño y regar 4 días',
      'Cosechar con la guadaña (además da Heno al azar si tienes Silo)',
    ],
  },
  '35:1': { // Heno x10
    note: 'Segar hierba con Silo construido o comprar en Rancho de Marnie (50o c/u)',
    deps: [
      'Opción 1: construir un Silo con Robin y segar hierba en la granja con la guadaña (sacarlo de la tolva del Corral o Establo)',
      'Opción 2: comprar 10 de Heno directamente en el Rancho de Marnie (50o cada uno = 500o total)',
    ],
  },
  '35:2': { // Manzana x3
    note: 'Árbol de manzana (Otoño, 28 días) o Cueva de murciélagos (3 unidades)',
    deps: [
      'Comprar un Brote de manzano en la tienda de Pierre (2.000o) y plantarlo al menos 28 días antes de Otoño (o en el Invernadero)',
      'Recoger 3 Manzanas en Otoño (también pueden acumularse en la Cueva de murciélagos)',
    ],
  },

  // =========================================================
  // MERCAJOJA ABANDONADO (Abandoned Joja Mart) — Recompensa: Cine
  // =========================================================

  // [36] El extraviado (pide 5 de 6)
  '36:0': { // Vino calidad plata
    note: 'Fruta en Barril (~7 días) + envejecer en Tonel en el Sótano (14 días)',
    deps: [
      'Hacer Vino metiendo cualquier fruta en un Barril (~7 días)',
      'Construir la última mejora de la casa con Robin para desbloquear el Sótano y los Toneles',
      'Meter el Vino en un Tonel durante 14 días hasta que alcance estrella de plata y sacarlo con pico o hacha',
    ],
  },
  '36:1': { // Mayonesa dinosaurio
    note: 'Huevo de dinosaurio en Mayonesera (3 horas)',
    deps: [
      'Conseguir un Huevo de dinosaurio (Pisos prehistóricos de Caverna Calavera, cofres de pesca o puntos de artefactos en la Montaña)',
      'Opcional recomendado: incubar el primero en un Corral grande para tener dinosaurios y huevos infinitos',
      'Meter 1 Huevo de dinosaurio en una Mayonesera (Nivel 2 de Agricultura) y esperar 3 horas',
    ],
  },
  '36:2': { // Esquirla prismatica
    note: 'Rocas de iridio (Caverna Calavera), vetas místicas o Omnigeodas',
    deps: [
      'Explorar la Caverna Calavera en días de buena suerte picando nodos de iridio (4% de probabilidad)',
      'También puede salir en vetas místicas (Cantera/Minas 100+), en Omnigeodas o al final del Volcán de Isla Jengibre',
    ],
  },
  '36:3': { // Fruta milenaria x5 oro
    note: '28 días (+rebrote cada 7) · 5 unidades calidad oro',
    deps: [
      'Donar el artefacto Semilla milenaria al Museo para recibir las Semillas milenarias plantables',
      'Plantarlas en Primavera/Verano (o todo el año en el Invernadero) con Fertilizante de calidad',
      'Esperar 28 días y cosechar cada 7 días hasta juntar 5 con estrella de oro',
    ],
  },
  '36:4': { // Salmon sombrio calidad oro
    note: 'Pantano de la Bruja · Todo el año · Calidad oro',
    deps: [
      'Completar el Centro Cívico y la misión del Talismán oscuro del Mago para abrir el Pantano de la Bruja',
      'Lanzar lejos de la orilla con nivel alto de Pesca (o usar Corcho de calidad) para obtener calidad oro',
    ],
  },
  '36:5': { // Caviar
    note: 'Huevas de esturión (Estanque de peces) en Envasadora (4 días)',
    deps: [
      'Construir un Estanque de peces con Robin y pescar un Esturión (Lago de la montaña en Verano o Invierno, 6:00-19:00)',
      'Meter el Esturión en el estanque y recoger las Huevas de esturión cuando las produzca',
      'Procesar las Huevas de esturión en una Envasadora durante 4 días para obtener Caviar',
    ],
  },
};
