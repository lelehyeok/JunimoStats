// textos a mano para el Centro Civico; seedBundles.js los mezcla con los JSON de data/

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

// claves = bundleId de Vault (23, 24, 25, 26)
export const GOLD_BUNDLE_EDITORIAL = {
  '23': {
    note: 'Pago de 2.500o · Se desbloquea tras completar 4 lotes',
    deps: [
      'Completar al menos 4 lotes en cualquier otra sala para abrir la Caja fuerte',
      'Juntar 2.500o vendiendo cultivos, peces o minerales',
      'Entregar el pago en el lote de 2.500o de la Caja fuerte (recompensa: 3 Pasteles de chocolate)',
    ],
    noteEn: '2,500g payment · Unlocks after completing 4 bundles',
    depsEn: [
      'Complete at least 4 bundles in any other room to unlock the Vault',
      'Save up 2,500g by selling crops, fish, or minerals',
      'Submit the payment to the 2,500g Bundle in the Vault (reward: 3 Chocolate Cakes)',
    ],
  },
  '24': {
    note: 'Pago de 5.000o · Se desbloquea tras completar 4 lotes',
    deps: [
      'Completar al menos 4 lotes en cualquier otra sala para abrir la Caja fuerte',
      'Juntar 5.000o vendiendo cosechas o productos artesanales',
      'Entregar el pago en el lote de 5.000o de la Caja fuerte (recompensa: 30 Fertilizantes de calidad)',
    ],
    noteEn: '5,000g payment · Unlocks after completing 4 bundles',
    depsEn: [
      'Complete at least 4 bundles in any other room to unlock the Vault',
      'Save up 5,000g by selling harvests or artisan goods',
      'Submit the payment to the 5,000g Bundle in the Vault (reward: 30 Quality Fertilizer)',
    ],
  },
  '25': {
    note: 'Pago de 10.000o · Se desbloquea tras completar 4 lotes',
    deps: [
      'Completar al menos 4 lotes en cualquier otra sala para abrir la Caja fuerte',
      'Juntar 10.000o con cultivos rentables o productos artesanales',
      'Entregar el pago en el lote de 10.000o de la Caja fuerte (recompensa: 1 Pararrayos)',
    ],
    noteEn: '10,000g payment · Unlocks after completing 4 bundles',
    depsEn: [
      'Complete at least 4 bundles in any other room to unlock the Vault',
      'Save up 10,000g from profitable crops or artisan goods',
      'Submit the payment to the 10,000g Bundle in the Vault (reward: 1 Lightning Rod)',
    ],
  },
  '26': {
    note: 'Pago de 25.000o · Completa los 42.500o totales de la Caja fuerte',
    deps: [
      'Completar al menos 4 lotes en cualquier otra sala para abrir la Caja fuerte',
      'Juntar 25.000o con cosechas grandes, barriles, envasadoras o ganadería',
      'Entregar el pago en el lote de 25.000o de la Caja fuerte (recompensa: 1 Cristalario)',
    ],
    noteEn: '25,000g payment · Completes the 42,500g total in the Vault',
    depsEn: [
      'Complete at least 4 bundles in any other room to unlock the Vault',
      'Save up 25,000g from large harvests, Kegs, Preserves Jars, or livestock',
      'Submit the payment to the 25,000g Bundle in the Vault (reward: 1 Crystalarium)',
    ],
  },
};

// 131 ingredientes con clave "bundleId:posicion" (Crafts Room/17 repite el itemId 388)
export const ITEM_EDITORIAL = {
  // [0] Cultivos de primavera
  '0:0': { // Chirivia
    note: 'Primavera · 4 días de crecimiento',
    deps: [
      'Usar las 15 Semillas de chirivía iniciales o comprarlas en la tienda de Pierre (20o)',
      'Plantar y regar a más tardar el día 24 de Primavera',
      'Cosechar al cuarto día y guardar 1 unidad para el lote',
    ],
    noteEn: 'Spring · 4 days to grow',
    depsEn: [
      "Use the 15 starting Parsnip Seeds or buy them at Pierre's General Store (20g)",
      'Plant and water no later than Spring 24',
      'Harvest on day 4 and save 1 for the bundle',
    ],
  },
  '0:1': { // Judia verde
    note: 'Primavera · 10 días · Enrejado (rebrote cada 3 días)',
    deps: [
      'Comprar Kit de judías en la tienda de Pierre (60o)',
      'Plantar dejando espacio para caminar (es cultivo de enrejado) a más tardar el día 18 de Primavera',
      'Regar durante 10 días hasta la primera cosecha',
    ],
    noteEn: 'Spring · 10 days · Trellis (regrows every 3 days)',
    depsEn: [
      "Buy Bean Starter at Pierre's General Store (60g)",
      'Plant leaving walking space around it (trellis crop) no later than Spring 18',
      'Water for 10 days until the first harvest',
    ],
  },
  '0:2': { // Coliflor
    note: 'Primavera · 12 días de crecimiento',
    deps: [
      'Comprar Semillas de coliflor en la tienda de Pierre (80o)',
      'Plantar a más tardar el día 16 de Primavera',
      'Regar durante 12 días y guardar 1 unidad para el lote',
    ],
    noteEn: 'Spring · 12 days to grow',
    depsEn: [
      "Buy Cauliflower Seeds at Pierre's General Store (80g)",
      'Plant no later than Spring 16',
      'Water for 12 days and save 1 for the bundle',
    ],
  },
  '0:3': { // Patata
    note: 'Primavera · 6 días de crecimiento',
    deps: [
      'Comprar Brote de patata en la tienda de Pierre (50o)',
      'Plantar a más tardar el día 22 de Primavera',
      'Regar durante 6 días y cosechar (puede dar patatas extra al recoger)',
    ],
    noteEn: 'Spring · 6 days to grow',
    depsEn: [
      "Buy Potato Seeds at Pierre's General Store (50g)",
      'Plant no later than Spring 22',
      'Water for 6 days and harvest (chance for extra Potatoes when harvested)',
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
    noteEn: 'Summer · 11 days · Regrows every 4 days',
    depsEn: [
      "Buy Tomato Seeds at Pierre's General Store (50g)",
      'Plant no later than Summer 17',
      'Water for 11 days until the first harvest',
    ],
  },
  '1:1': { // Chile
    note: 'Verano · 5 días · Rebrote cada 3 días',
    deps: [
      'Comprar Semillas de chile en la tienda de Pierre (40o)',
      'Plantar a más tardar el día 23 de Verano',
      'Regar durante 5 días y recoger el primer chile',
    ],
    noteEn: 'Summer · 5 days · Regrows every 3 days',
    depsEn: [
      "Buy Pepper Seeds at Pierre's General Store (40g)",
      'Plant no later than Summer 23',
      'Water for 5 days and pick the first Hot Pepper',
    ],
  },
  '1:2': { // Arandano
    note: 'Verano · 13 días · Rebrote cada 4 días (3 frutos por cosecha)',
    deps: [
      'Comprar Semillas de arándano en la tienda de Pierre (80o)',
      'Plantar a más tardar el día 15 de Verano',
      'Regar durante 13 días y cosechar los arándanos',
    ],
    noteEn: 'Summer · 13 days · Regrows every 4 days (3 berries per harvest)',
    depsEn: [
      "Buy Blueberry Seeds at Pierre's General Store (80g)",
      'Plant no later than Summer 15',
      'Water for 13 days and harvest the Blueberries',
    ],
  },
  '1:3': { // Melon
    note: 'Verano · 12 días de crecimiento',
    deps: [
      'Comprar Semillas de melón en la tienda de Pierre (80o)',
      'Plantar a más tardar el día 16 de Verano',
      'Regar durante 12 días y guardar 1 melón para el lote',
    ],
    noteEn: 'Summer · 12 days to grow',
    depsEn: [
      "Buy Melon Seeds at Pierre's General Store (80g)",
      'Plant no later than Summer 16',
      'Water for 12 days and save 1 Melon for the bundle',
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
    noteEn: 'Summer & Fall · 14 days · Regrows every 4 days',
    depsEn: [
      "Buy Corn Seeds at Pierre's General Store (150g)",
      'Plant in Summer or no later than Fall 14 (survives the Summer-to-Fall transition)',
      'Water for 14 days until the first harvest',
    ],
  },
  '2:1': { // Berenjena
    note: 'Otoño · 5 días · Rebrote cada 5 días',
    deps: [
      'Comprar Semillas de berenjena en la tienda de Pierre (20o)',
      'Plantar a más tardar el día 23 de Otoño',
      'Regar durante 5 días y recoger la primera berenjena',
    ],
    noteEn: 'Fall · 5 days · Regrows every 5 days',
    depsEn: [
      "Buy Eggplant Seeds at Pierre's General Store (20g)",
      'Plant no later than Fall 23',
      'Water for 5 days and pick the first Eggplant',
    ],
  },
  '2:2': { // Calabaza
    note: 'Otoño · 13 días de crecimiento',
    deps: [
      'Comprar Semillas de calabaza en la tienda de Pierre (100o)',
      'Plantar a más tardar el día 15 de Otoño',
      'Regar durante 13 días y guardar 1 calabaza para el lote',
    ],
    noteEn: 'Fall · 13 days to grow',
    depsEn: [
      "Buy Pumpkin Seeds at Pierre's General Store (100g)",
      'Plant no later than Fall 15',
      'Water for 13 days and save 1 Pumpkin for the bundle',
    ],
  },
  '2:3': { // Name
    note: 'Otoño · 10 días de crecimiento',
    deps: [
      'Comprar Semillas de ñame en la tienda de Pierre (60o)',
      'Plantar a más tardar el día 18 de Otoño',
      'Regar durante 10 días y cosechar (también puede caer de duendes excavadores en pisos 1-29)',
    ],
    noteEn: 'Fall · 10 days to grow',
    depsEn: [
      "Buy Yam Seeds at Pierre's General Store (60g)",
      'Plant no later than Fall 18',
      'Water for 10 days and harvest (can also drop from Duggies on floors 1-29 of The Mines)',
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
    noteEn: 'Spring · 4 days · 5 Gold quality',
    depsEn: [
      'Craft Basic Fertilizer using Sap (2 Sap each) and apply it before planting',
      "Plant at least 25-30 Parsnip Seeds (20g at Pierre's General Store) no later than Spring 24",
      'Harvest and save 5 Gold quality Parsnips',
    ],
  },
  '3:1': { // Melon x5 oro
    note: 'Verano · 12 días · 5 unidades calidad oro',
    deps: [
      'Aplicar Fertilizante básico o de calidad en la tierra labrada antes de plantar',
      'Plantar Semillas de melón (80o en tienda de Pierre) a más tardar el día 16 de Verano',
      'Cosechar (mejor con nivel alto de Agricultura) y guardar 5 unidades con estrella de oro',
    ],
    noteEn: 'Summer · 12 days · 5 Gold quality',
    depsEn: [
      'Apply Basic Fertilizer or Quality Fertilizer to tilled soil before planting',
      "Plant Melon Seeds (80g at Pierre's General Store) no later than Summer 16",
      'Harvest (higher Farming level helps) and save 5 Gold quality Melons',
    ],
  },
  '3:2': { // Calabaza x5 oro
    note: 'Otoño · 13 días · 5 unidades calidad oro',
    deps: [
      'Aplicar Fertilizante básico o de calidad antes de sembrar',
      'Plantar Semillas de calabaza (100o en tienda de Pierre) a más tardar el día 15 de Otoño',
      'Cosechar y guardar 5 unidades con estrella de oro',
    ],
    noteEn: 'Fall · 13 days · 5 Gold quality',
    depsEn: [
      'Apply Basic Fertilizer or Quality Fertilizer before planting',
      "Plant Pumpkin Seeds (100g at Pierre's General Store) no later than Fall 15",
      'Harvest and save 5 Gold quality Pumpkins',
    ],
  },
  '3:3': { // Maiz x5 oro
    note: 'Verano y Otoño · 14 días · 5 unidades calidad oro',
    deps: [
      'Aplicar Fertilizante básico o de calidad antes de sembrar (dura varias cosechas)',
      'Plantar Semillas de maíz (150o en tienda de Pierre) al inicio de Verano para tener muchas cosechas hasta Otoño',
      'Ir guardando 5 unidades con estrella de oro',
    ],
    noteEn: 'Summer & Fall · 14 days · 5 Gold quality',
    depsEn: [
      'Apply Basic Fertilizer or Quality Fertilizer before planting (lasts across multiple harvests)',
      "Plant Corn Seeds (150g at Pierre's General Store) in early Summer for plenty of harvests through Fall",
      'Save 5 Gold quality Corn as you harvest',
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
    noteEn: 'High-friendship Cow · Milk Pail',
    depsEn: [
      "Build a Barn at Robin's Carpenter Shop and buy a Cow at Marnie's Ranch (1,500g)",
      "Buy the Milk Pail at Marnie's Ranch (1,000g)",
      'Feed and pet the Cow daily to raise friendship until you can milk Large Milk',
    ],
  },
  '4:1': { // Huevo marron XXL (182)
    note: 'Huevo marrón XXL · Gallina marrón con amistad alta',
    deps: [
      'Construir un Corral con Robin y comprar una Gallina marrón en el Rancho de Marnie (800o)',
      'Alimentar y acariciar a la gallina cada día para subir corazones',
      'Recoger un Huevo marrón XXL del suelo del corral cuando tenga suficiente amistad',
    ],
    noteEn: 'Large Egg (Brown) · High-friendship Brown Chicken',
    depsEn: [
      "Build a Coop at Robin's Carpenter Shop and buy a Brown Chicken at Marnie's Ranch (800g)",
      'Feed and pet the Chicken daily to raise hearts',
      'Collect a Large Egg (Brown) from the Coop floor once friendship is high enough',
    ],
  },
  '4:2': { // Huevo blanco XXL (174)
    note: 'Huevo blanco XXL · Gallina blanca con amistad alta',
    deps: [
      'Construir un Corral con Robin y comprar una Gallina blanca en el Rancho de Marnie (800o)',
      'Alimentar y acariciar a la gallina cada día para subir corazones',
      'Recoger un Huevo blanco XXL del suelo del corral cuando tenga suficiente amistad',
    ],
    noteEn: 'Large Egg (White) · High-friendship White Chicken',
    depsEn: [
      "Build a Coop at Robin's Carpenter Shop and buy a White Chicken at Marnie's Ranch (800g)",
      'Feed and pet the Chicken daily to raise hearts',
      'Collect a Large Egg (White) from the Coop floor once friendship is high enough',
    ],
  },
  '4:3': { // Leche de cabra XXL
    note: 'Cabra (Establo grande) · Cubo lechero',
    deps: [
      'Mejorar el Establo a Establo grande con Robin',
      'Comprar una Cabra en el Rancho de Marnie (4.000o) y el Cubo lechero (1.000o)',
      'Cuidar a la cabra hasta subir su amistad y ordeñarla cada 2 días para obtener Leche de cabra XXL',
    ],
    noteEn: 'Goat (Big Barn) · Milk Pail',
    depsEn: [
      "Upgrade the Barn to a Big Barn at Robin's Carpenter Shop",
      "Buy a Goat at Marnie's Ranch (4,000g) and a Milk Pail (1,000g)",
      'Care for the Goat to raise friendship and milk it every 2 days for Large Goat Milk',
    ],
  },
  '4:4': { // Lana
    note: 'Oveja (Establo de lujo) o Conejo (Corral de lujo)',
    deps: [
      'Mejorar a Establo de lujo (Oveja, 8.000o + Tijeras de esquilar 1.000o) o Corral de lujo (Conejo, 8.000o)',
      'Alimentar al animal hasta que sea adulto',
      'Esquilar a la oveja cada 3 días o recoger la Lana que suelta el conejo cada 4 días',
    ],
    noteEn: 'Sheep (Deluxe Barn) or Rabbit (Deluxe Coop)',
    depsEn: [
      'Upgrade to a Deluxe Barn (Sheep, 8,000g + Shears, 1,000g) or Deluxe Coop (Rabbit, 8,000g)',
      'Feed the animal until it reaches adulthood',
      'Shear the Sheep every 3 days or collect Wool dropped by the Rabbit every 4 days',
    ],
  },
  '4:5': { // Huevo de pato
    note: 'Pato (Corral grande) · Cada 2 días',
    deps: [
      'Mejorar el Corral a Corral grande con Robin',
      'Comprar un Pato en el Rancho de Marnie (1.200o)',
      'Alimentarlo hasta que madure (5 noches) y recoger un Huevo de pato cada 2 días',
    ],
    noteEn: 'Duck (Big Coop) · Every 2 days',
    depsEn: [
      "Upgrade the Coop to a Big Coop at Robin's Carpenter Shop",
      "Buy a Duck at Marnie's Ranch (1,200g)",
      'Feed it until mature (5 nights) and collect a Duck Egg every 2 days',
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
    noteEn: 'Truffle in Oil Maker (Farming Level 8)',
    depsEn: [
      'Get a Truffle from an adult Pig in a Deluxe Barn',
      'Reach Farming Level 8 and craft an Oil Maker',
      'Process the Truffle in the Oil Maker (takes 6 hours)',
    ],
  },
  '5:1': { // Tela
    note: 'Lana en Telar (Nivel 7 de Agricultura) o reciclando periódicos',
    deps: [
      'Obtener Lana de una Oveja o Conejo (o guardar Periódicos empapados de la pesca)',
      'Alcanzar Nivel 7 de Agricultura y fabricar un Telar (o usar una Máquina recicladora con periódicos)',
      'Procesar la Lana en el Telar (tarda 4 horas)',
    ],
    noteEn: 'Wool in Loom (Farming Level 7) or recycling Soggy Newspapers',
    depsEn: [
      'Get Wool from a Sheep or Rabbit (or save Soggy Newspapers from fishing)',
      'Reach Farming Level 7 and craft a Loom (or use a Recycling Machine on Soggy Newspapers)',
      'Process the Wool in the Loom (takes 4 hours)',
    ],
  },
  '5:2': { // Queso de cabra
    note: 'Leche de cabra en Prensa de queso (Nivel 6 de Agricultura)',
    deps: [
      'Ordeñar Leche de cabra de una Cabra adulta en Establo grande',
      'Fabricar una Prensa de queso (Nivel 6 de Agricultura, o recompensa del lote Origen animal)',
      'Procesar la Leche de cabra en la Prensa de queso (tarda ~3 horas)',
    ],
    noteEn: 'Goat Milk in Cheese Press (Farming Level 6)',
    depsEn: [
      'Milk an adult Goat in a Big Barn for Goat Milk',
      'Craft a Cheese Press (Farming Level 6, or reward from the Animal Bundle)',
      'Process the Goat Milk in the Cheese Press (takes ~3 hours)',
    ],
  },
  '5:3': { // Queso
    note: 'Leche de vaca en Prensa de queso (Nivel 6 de Agricultura)',
    deps: [
      'Ordeñar Leche de una Vaca adulta en el Establo',
      'Fabricar una Prensa de queso (Nivel 6 de Agricultura, o recompensa del lote Origen animal)',
      'Procesar la Leche en la Prensa de queso (tarda ~3 horas)',
    ],
    noteEn: 'Cow Milk in Cheese Press (Farming Level 6)',
    depsEn: [
      'Milk an adult Cow in the Barn',
      'Craft a Cheese Press (Farming Level 6, or reward from the Animal Bundle)',
      'Process the Milk in the Cheese Press (takes ~3 hours)',
    ],
  },
  '5:4': { // Miel
    note: 'Colmena (Nivel 3 de Agricultura) · Cada 4 días (no en Invierno)',
    deps: [
      'Alcanzar Nivel 3 de Agricultura y fabricar una Colmena (o conseguirla completando Cultivos de otoño)',
      'Colocar la Colmena al aire libre en Primavera, Verano u Otoño',
      'Recoger la Miel tras 4 días',
    ],
    noteEn: 'Bee House (Farming Level 3) · Every 4 days (not in Winter)',
    depsEn: [
      'Reach Farming Level 3 and craft a Bee House (or get one from completing the Fall Crops Bundle)',
      'Place the Bee House outdoors during Spring, Summer, or Fall',
      'Collect Honey after 4 days',
    ],
  },
  '5:5': { // Mermelada
    note: 'Cualquier fruta en Envasadora (Nivel 4 de Agricultura)',
    deps: [
      'Alcanzar Nivel 4 de Agricultura y fabricar una Envasadora (o ganarla en Cultivos de calidad)',
      'Introducir cualquier fruta (como moras, melones o arándanos) en la Envasadora',
      'Esperar 2-3 días y recoger la Mermelada',
    ],
    noteEn: 'Any fruit in Preserves Jar (Farming Level 4)',
    depsEn: [
      'Reach Farming Level 4 and craft a Preserves Jar (or win one from the Quality Crops Bundle)',
      'Place any fruit (such as Blackberries, Melons, or Blueberries) into the Preserves Jar',
      'Wait 2-3 days and collect the Jelly',
    ],
  },
  '5:6': { // Manzana
    note: 'Árbol de manzana (Otoño, 28 días) o Cueva de murciélagos',
    deps: [
      'Comprar un Brote de manzano en la tienda de Pierre (2.000o) o elegir Murciélagos en la cueva de la granja',
      'Plantar el brote con los 8 cuadros alrededor despejados al menos 28 días antes de Otoño (o en el Invernadero)',
      'Recoger la Manzana durante el Otoño',
    ],
    noteEn: 'Apple Tree (Fall, 28 days) or Fruit Bat Cave',
    depsEn: [
      "Buy an Apple Sapling at Pierre's General Store (2,000g) or choose Fruit Bats for the Farm Cave",
      'Plant the sapling with all 8 surrounding tiles clear at least 28 days before Fall (or in the Greenhouse)',
      'Harvest the Apple during Fall',
    ],
  },
  '5:7': { // Albaricoque
    note: 'Árbol de albaricoque (Primavera, 28 días) o Cueva de murciélagos',
    deps: [
      'Comprar un Brote de albaricoquero en la tienda de Pierre (1.000o) o elegir Murciélagos en la cueva',
      'Plantar con los 8 cuadros alrededor despejados al menos 28 días antes de Primavera (o en el Invernadero)',
      'Recoger el Albaricoque durante la Primavera',
    ],
    noteEn: 'Apricot Tree (Spring, 28 days) or Fruit Bat Cave',
    depsEn: [
      "Buy an Apricot Sapling at Pierre's General Store (1,000g) or choose Fruit Bats for the Farm Cave",
      'Plant with all 8 surrounding tiles clear at least 28 days before Spring (or in the Greenhouse)',
      'Harvest the Apricot during Spring',
    ],
  },
  '5:8': { // Naranja
    note: 'Árbol de naranja (Verano, 28 días) o Cueva de murciélagos',
    deps: [
      'Comprar un Brote de naranjo en la tienda de Pierre (2.000o) o elegir Murciélagos en la cueva',
      'Plantar con los 8 cuadros alrededor despejados al menos 28 días antes de Verano (o en el Invernadero)',
      'Recoger la Naranja durante el Verano',
    ],
    noteEn: 'Orange Tree (Summer, 28 days) or Fruit Bat Cave',
    depsEn: [
      "Buy an Orange Sapling at Pierre's General Store (2,000g) or choose Fruit Bats for the Farm Cave",
      'Plant with all 8 surrounding tiles clear at least 28 days before Summer (or in the Greenhouse)',
      'Harvest the Orange during Summer',
    ],
  },
  '5:9': { // Melocoton
    note: 'Árbol de melocotón (Verano, 28 días) o Cueva de murciélagos',
    deps: [
      'Comprar un Brote de melocotonero en la tienda de Pierre (3.000o) o elegir Murciélagos en la cueva',
      'Plantar con los 8 cuadros alrededor despejados al menos 28 días antes de Verano (o en el Invernadero)',
      'Recoger el Melocotón durante el Verano',
    ],
    noteEn: 'Peach Tree (Summer, 28 days) or Fruit Bat Cave',
    depsEn: [
      "Buy a Peach Sapling at Pierre's General Store (3,000g) or choose Fruit Bats for the Farm Cave",
      'Plant with all 8 surrounding tiles clear at least 28 days before Summer (or in the Greenhouse)',
      'Harvest the Peach during Summer',
    ],
  },
  '5:10': { // Granada
    note: 'Árbol de granada (Otoño, 28 días) o Cueva de murciélagos',
    deps: [
      'Comprar un Brote de granado en la tienda de Pierre (3.000o) o elegir Murciélagos en la cueva',
      'Plantar con los 8 cuadros alrededor despejados al menos 28 días antes de Otoño (o en el Invernadero)',
      'Recoger la Granada durante el Otoño',
    ],
    noteEn: 'Pomegranate Tree (Fall, 28 days) or Fruit Bat Cave',
    depsEn: [
      "Buy a Pomegranate Sapling at Pierre's General Store (3,000g) or choose Fruit Bats for the Farm Cave",
      'Plant with all 8 surrounding tiles clear at least 28 days before Fall (or in the Greenhouse)',
      'Harvest the Pomegranate during Fall',
    ],
  },
  '5:11': { // Cereza
    note: 'Árbol de cereza (Primavera, 28 días) o Cueva de murciélagos',
    deps: [
      'Comprar un Brote de cerezo en la tienda de Pierre (1.700o) o elegir Murciélagos en la cueva',
      'Plantar con los 8 cuadros alrededor despejados al menos 28 días antes de Primavera (o en el Invernadero)',
      'Recoger la Cereza durante la Primavera',
    ],
    noteEn: 'Cherry Tree (Spring, 28 days) or Fruit Bat Cave',
    depsEn: [
      "Buy a Cherry Sapling at Pierre's General Store (1,700g) or choose Fruit Bats for the Farm Cave",
      'Plant with all 8 surrounding tiles clear at least 28 days before Spring (or in the Greenhouse)',
      'Harvest the Cherry during Spring',
    ],
  },

  // [6] Peces fluviales
  '6:0': { // Pez sol
    note: 'Río · Primavera y Verano · 6:00 a 19:00 · Soleado o viento',
    deps: [
      'Equipar cualquier caña de pescar',
      'Esperar un día soleado o con viento en Primavera o Verano',
      'Pescar en el río del Pueblo Pelícano o del Bosque Tizón entre 6:00 y 19:00',
    ],
    noteEn: 'River · Spring & Summer · 6:00 AM - 7:00 PM · Sunny or Windy',
    depsEn: [
      'Equip any Fishing Rod',
      'Wait for a Sunny or Windy day in Spring or Summer',
      'Fish in the river in Pelican Town or Cindersap Forest between 6:00 AM and 7:00 PM',
    ],
  },
  '6:1': { // Pez gato
    note: 'Río · 6:00 a 24:00 · Solo con lluvia',
    deps: [
      'Recomendado: usar Caña de fibra de vidrio (o mejor) de la tienda de Willy',
      'Esperar día de lluvia en Primavera u Otoño (o en Verano en el Bosque Secreto; en Invierno solo con Tótem de lluvia)',
      'Pescar en el río del Pueblo Pelícano o Bosque Tizón entre 6:00 y 24:00',
    ],
    noteEn: 'River · 6:00 AM - 12:00 AM · Rainy only',
    depsEn: [
      "Recommended: use a Fiberglass Rod (or better) from Willy's Fish Shop",
      'Wait for a Rainy day in Spring or Fall (or Summer in the Secret Woods; in Winter only with a Rain Totem)',
      'Fish in the river in Pelican Town or Cindersap Forest between 6:00 AM and 12:00 AM',
    ],
  },
  '6:2': { // Sabalo
    note: 'Río · Primavera, Verano y Otoño · 9:00 a 2:00 · Solo con lluvia',
    deps: [
      'Esperar un día de lluvia en Primavera, Verano u Otoño',
      'Ir al río del Pueblo Pelícano o del Bosque Tizón',
      'Pescar entre 9:00 y 2:00',
    ],
    noteEn: 'River · Spring, Summer & Fall · 9:00 AM - 2:00 AM · Rainy only',
    depsEn: [
      'Wait for a Rainy day in Spring, Summer, or Fall',
      'Go to the river in Pelican Town or Cindersap Forest',
      'Fish between 9:00 AM and 2:00 AM',
    ],
  },
  '6:3': { // Trucha tigre
    note: 'Río · Otoño e Invierno · 6:00 a 19:00 · Cualquier clima',
    deps: [
      'Ir al río del Pueblo Pelícano o del Bosque Tizón en Otoño o Invierno',
      'Pescar en cualquier clima entre 6:00 y 19:00',
    ],
    noteEn: 'River · Fall & Winter · 6:00 AM - 7:00 PM · Any weather',
    depsEn: [
      'Go to the river in Pelican Town or Cindersap Forest in Fall or Winter',
      'Fish in any weather between 6:00 AM and 7:00 PM',
    ],
  },

  // [7] Peces de lago
  '7:0': { // Perca (Largemouth Bass)
    note: 'Lago de la montaña · Todo el año · 6:00 a 19:00',
    deps: [
      'Ir al Lago de la montaña (junto a la entrada de Las minas)',
      'Pescar en cualquier estación y clima entre 6:00 y 19:00',
    ],
    noteEn: 'Mountain Lake · Year-round · 6:00 AM - 7:00 PM',
    depsEn: [
      'Go to Mountain Lake (next to The Mines entrance)',
      'Fish in any season and weather between 6:00 AM and 7:00 PM',
    ],
  },
  '7:1': { // Carpa
    note: 'Lago de la montaña (Prim/Ver/Oto) o Bosque Secreto/Cloacas (todo el año)',
    deps: [
      'Ir al Lago de la montaña en Primavera, Verano u Otoño (o al Bosque Secreto / Cloacas todo el año)',
      'Pescar a cualquier hora y en cualquier clima',
    ],
    noteEn: 'Mountain Lake (Spring/Summer/Fall) or Secret Woods/The Sewers (Year-round)',
    depsEn: [
      'Go to Mountain Lake in Spring, Summer, or Fall (or Secret Woods / The Sewers year-round)',
      'Fish at any time of day and in any weather',
    ],
  },
  '7:2': { // Siluro (Bullhead)
    note: 'Lago de la montaña · Todo el año · Cualquier hora y clima',
    deps: [
      'Ir al Lago de la montaña (junto a la carpintería de Robin y Las minas)',
      'Pescar en cualquier estación, hora y clima',
    ],
    noteEn: 'Mountain Lake · Year-round · Any time & weather',
    depsEn: [
      "Go to Mountain Lake (near Robin's Carpenter Shop and The Mines)",
      'Fish in any season, time of day, and weather',
    ],
  },
  '7:3': { // Esturion
    note: 'Lago de la montaña · Verano e Invierno · 6:00 a 19:00',
    deps: [
      'Recomendado: subir nivel de Pesca o usar comida/corcho que amplíe la barra (es un pez difícil)',
      'Ir al Lago de la montaña en Verano o Invierno',
      'Pescar en cualquier clima entre 6:00 y 19:00',
    ],
    noteEn: 'Mountain Lake · Summer & Winter · 6:00 AM - 7:00 PM',
    depsEn: [
      'Recommended: raise your Fishing level or use food/tackle that widens the fishing bar (challenging catch)',
      'Go to Mountain Lake in Summer or Winter',
      'Fish in any weather between 6:00 AM and 7:00 PM',
    ],
  },

  // [8] Peces marinos
  '8:0': { // Sardina
    note: 'Océano · Primavera, Otoño e Invierno · 6:00 a 19:00',
    deps: [
      'Ir a la Playa en Primavera, Otoño o Invierno',
      'Pescar en el océano entre 6:00 y 19:00 en cualquier clima',
    ],
    noteEn: 'Ocean · Spring, Fall & Winter · 6:00 AM - 7:00 PM',
    depsEn: [
      'Go to The Beach in Spring, Fall, or Winter',
      'Fish in the ocean between 6:00 AM and 7:00 PM in any weather',
    ],
  },
  '8:1': { // Atun
    note: 'Océano · Verano e Invierno · 6:00 a 19:00',
    deps: [
      'Ir a la Playa en Verano o Invierno (también todo el año en Isla Jengibre)',
      'Pescar en el océano entre 6:00 y 19:00 en cualquier clima',
    ],
    noteEn: 'Ocean · Summer & Winter · 6:00 AM - 7:00 PM',
    depsEn: [
      'Go to The Beach in Summer or Winter (also available year-round on Ginger Island)',
      'Fish in the ocean between 6:00 AM and 7:00 PM in any weather',
    ],
  },
  '8:2': { // Pargo colorado
    note: 'Océano · Verano y Otoño · 6:00 a 19:00 · Solo con lluvia',
    deps: [
      'Esperar un día de lluvia en Verano u Otoño (en Invierno solo con Tótem de lluvia)',
      'Ir a la Playa y pescar en el océano entre 6:00 y 19:00',
    ],
    noteEn: 'Ocean · Summer & Fall · 6:00 AM - 7:00 PM · Rainy only',
    depsEn: [
      'Wait for a Rainy day in Summer or Fall (in Winter only with a Rain Totem)',
      'Go to The Beach and fish in the ocean between 6:00 AM and 7:00 PM',
    ],
  },
  '8:3': { // Tilapia
    note: 'Océano · Verano y Otoño · 6:00 a 14:00',
    deps: [
      'Ir a la Playa en Verano u Otoño (también todo el año en Isla Jengibre)',
      'Pescar en el océano por la mañana, entre 6:00 y 14:00',
    ],
    noteEn: 'Ocean · Summer & Fall · 6:00 AM - 2:00 PM',
    depsEn: [
      'Go to The Beach in Summer or Fall (also available year-round on Ginger Island)',
      'Fish in the ocean during the morning/early afternoon, between 6:00 AM and 2:00 PM',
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
    noteEn: 'River, Mountain Lake, or Cindersap Forest pond · Fall · 12:00 PM - 2:00 AM · Rainy',
    depsEn: [
      'Wait for a Rainy day in Fall (in Winter only with a Rain Totem)',
      'Go to the river, Mountain Lake, or Cindersap Forest pond',
      'Fish from 12:00 PM until 2:00 AM',
    ],
  },
  '9:1': { // Besugo
    note: 'Río · Todo el año · 18:00 a 2:00 · Cualquier clima',
    deps: [
      'Ir al río del Pueblo Pelícano o del Bosque Tizón en cualquier estación y clima',
      'Pescar al anochecer, entre 18:00 y 2:00',
    ],
    noteEn: 'River · Year-round · 6:00 PM - 2:00 AM · Any weather',
    depsEn: [
      'Go to the river in Pelican Town or Cindersap Forest in any season and weather',
      'Fish in the evening/night, between 6:00 PM and 2:00 AM',
    ],
  },
  '9:2': { // Anguila
    note: 'Océano · Primavera y Otoño · 16:00 a 2:00 · Solo con lluvia',
    deps: [
      'Esperar un día de lluvia en Primavera u Otoño',
      'Ir a la Playa y pescar en el océano entre 16:00 y 2:00',
    ],
    noteEn: 'Ocean · Spring & Fall · 4:00 PM - 2:00 AM · Rainy only',
    depsEn: [
      'Wait for a Rainy day in Spring or Fall',
      'Go to The Beach and fish in the ocean between 4:00 PM and 2:00 AM',
    ],
  },

  // [10] Peces especiales
  '10:0': { // Pez globo
    note: 'Océano · Verano · 12:00 a 16:00 · Soleado',
    deps: [
      'Subir nivel de Pesca o usar comida con bono de pesca',
      'Ir a la playa en un día soleado de Verano entre 12:00 y 16:00 (también aparece todo el año en Isla Jengibre)',
    ],
    noteEn: 'Ocean · Summer · 12:00 PM - 4:00 PM · Sunny',
    depsEn: [
      'Raise your Fishing level or eat food with a Fishing buff',
      'Go to The Beach on a Sunny Summer day between 12:00 PM and 4:00 PM (also available year-round on Ginger Island)',
    ],
  },
  '10:1': { // Pez fantasma
    note: 'Las minas (pisos 20 y 60) · Todo el año · O botín de Fantasmas',
    deps: [
      'Bajar al piso 20 o 60 de Las minas (estanque subterráneo)',
      'Pescar a cualquier hora del año (también puede caer al derrotar Fantasmas en pisos 51-79)',
    ],
    noteEn: 'The Mines (floors 20 & 60) · Year-round · Or Ghost drop',
    depsEn: [
      'Go down to floor 20 or 60 of The Mines (underground lake)',
      'Fish at any time of year (can also drop when defeating Ghosts on floors 51-79)',
    ],
  },
  '10:2': { // Lenguado (Sandfish)
    note: 'Desierto de Calico · Todo el año · 6:00 a 20:00',
    deps: [
      'Reparar el Autobús completando la Caja fuerte para acceder al Desierto de Calico',
      'Ir al estanque del Desierto y pescar entre 6:00 y 20:00 cualquier día del año',
    ],
    noteEn: 'Calico Desert · Year-round · 6:00 AM - 8:00 PM',
    depsEn: [
      'Repair the Bus by completing the Vault to access Calico Desert',
      'Go to the pond in Calico Desert and fish between 6:00 AM and 8:00 PM on any day of the year',
    ],
  },
  '10:3': { // Muyu (Woodskip)
    note: 'Bosque Secreto · Todo el año · Cualquier hora',
    deps: [
      'Mejorar el Hacha a Hacha de acero con Clint para romper el tronco grande al noroeste del Bosque Tizón',
      'Entrar al Bosque Secreto y pescar en el estanque a cualquier hora y en cualquier estación',
    ],
    noteEn: 'Secret Woods · Year-round · Any time',
    depsEn: [
      'Upgrade your Axe to a Steel Axe with Clint to chop the Hardwood log at the northwest corner of Cindersap Forest',
      'Enter the Secret Woods and fish in the pond at any time and in any season',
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
    noteEn: 'Crab Pot in the ocean (The Beach)',
    depsEn: [
      "Reach Fishing Level 3 and buy (1,500g at Willy's Fish Shop) or craft a Crab Pot",
      'Place it in the ocean water at The Beach and load it with Bait',
      'Check it the next day until you catch a Lobster',
    ],
  },
  '11:1': { // Cangrejo de rio
    note: 'Trampa para cangrejos en agua dulce (río, lago o estanque)',
    deps: [
      'Alcanzar Nivel 3 de Pesca y conseguir una Trampa para cangrejos',
      'Colocarla en agua dulce (río, Lago de la montaña o estanque de la granja) con Cebo',
      'Revisarla al día siguiente hasta obtener un Cangrejo de río',
    ],
    noteEn: 'Crab Pot in freshwater (river, lake, or farm pond)',
    depsEn: [
      'Reach Fishing Level 3 and obtain a Crab Pot',
      'Place it in freshwater (river, Mountain Lake, or farm pond) with Bait',
      'Check it the next day until you catch a Crayfish',
    ],
  },
  '11:2': { // Cangrejo
    note: 'Trampa para cangrejos en el océano o Cangrejos de roca/lava en Las minas',
    deps: [
      'Colocar una Trampa para cangrejos con Cebo en el océano en La playa',
      'Alternativa sin trampa: derrotar Cangrejos de roca (pisos 1-29) o Cangrejos de lava (pisos 81-119) en Las minas',
    ],
    noteEn: 'Crab Pot in the ocean or Rock/Lava Crabs in The Mines',
    depsEn: [
      'Place a Crab Pot loaded with Bait in the ocean at The Beach',
      'No-pot alternative: defeat Rock Crabs (floors 1-29) or Lava Crabs (floors 81-119) in The Mines',
    ],
  },
  '11:3': { // Berberecho
    note: 'Recolección en la Playa todo el año o Trampa en el océano',
    deps: [
      'Recorrer la arena de La playa cualquier día del año para recogerlo del suelo sin necesidad de trampa',
      'También puede atraparse en una Trampa para cangrejos con Cebo en el océano',
    ],
    noteEn: 'Beach foraging year-round or Crab Pot in the ocean',
    depsEn: [
      'Walk along the sand at The Beach on any day of the year to forage it without needing a Crab Pot',
      'Can also be caught in a Crab Pot loaded with Bait in the ocean',
    ],
  },
  '11:4': { // Mejillon
    note: 'Recolección en la Playa todo el año o Trampa en el océano',
    deps: [
      'Recorrer la arena de La playa cualquier día del año para recogerlo del suelo',
      'También puede atraparse en una Trampa para cangrejos con Cebo en el océano',
    ],
    noteEn: 'Beach foraging year-round or Crab Pot in the ocean',
    depsEn: [
      'Walk along the sand at The Beach on any day of the year to forage it from the ground',
      'Can also be caught in a Crab Pot loaded with Bait in the ocean',
    ],
  },
  '11:5': { // Gamba
    note: 'Trampa para cangrejos en el océano (La playa)',
    deps: [
      'Alcanzar Nivel 3 de Pesca y conseguir una Trampa para cangrejos',
      'Colocarla en el agua de La playa y ponerle Cebo',
      'Revisarla al día siguiente hasta atrapar una Gamba',
    ],
    noteEn: 'Crab Pot in the ocean (The Beach)',
    depsEn: [
      'Reach Fishing Level 3 and obtain a Crab Pot',
      'Place it in the water at The Beach and load it with Bait',
      'Check it the next day until you catch a Shrimp',
    ],
  },
  '11:6': { // Caracol
    note: 'Trampa para cangrejos en agua dulce (río, lago o estanque)',
    deps: [
      'Alcanzar Nivel 3 de Pesca y conseguir una Trampa para cangrejos',
      'Colocarla en agua dulce (río, lago o estanque de la granja) con Cebo',
      'Revisarla al día siguiente hasta atrapar un Caracol',
    ],
    noteEn: 'Crab Pot in freshwater (river, lake, or farm pond)',
    depsEn: [
      'Reach Fishing Level 3 and obtain a Crab Pot',
      'Place it in freshwater (river, lake, or farm pond) with Bait',
      'Check it the next day until you catch a Snail',
    ],
  },
  '11:7': { // Bigaro
    note: 'Trampa para cangrejos en agua dulce (río, lago o estanque)',
    deps: [
      'Alcanzar Nivel 3 de Pesca y conseguir una Trampa para cangrejos',
      'Colocarla en agua dulce (río, lago o estanque de la granja) con Cebo',
      'Revisarla al día siguiente hasta atrapar un Bígaro',
    ],
    noteEn: 'Crab Pot in freshwater (river, lake, or farm pond)',
    depsEn: [
      'Reach Fishing Level 3 and obtain a Crab Pot',
      'Place it in freshwater (river, lake, or farm pond) with Bait',
      'Check it the next day until you catch a Periwinkle',
    ],
  },
  '11:8': { // Ostra
    note: 'Recolección en la Playa todo el año o Trampa en el océano',
    deps: [
      'Recorrer la arena de La playa cualquier día del año para recogerla del suelo sin trampa',
      'También puede atraparse en una Trampa para cangrejos con Cebo en el océano',
    ],
    noteEn: 'Beach foraging year-round or Crab Pot in the ocean',
    depsEn: [
      'Walk along the sand at The Beach on any day of the year to forage it without needing a Crab Pot',
      'Can also be caught in a Crab Pot loaded with Bait in the ocean',
    ],
  },
  '11:9': { // Almeja
    note: 'Recolección en la Playa todo el año o Trampa en el océano',
    deps: [
      'Recorrer la arena de La playa cualquier día del año para recogerla del suelo sin trampa',
      'También puede atraparse en una Trampa para cangrejos con Cebo en el océano',
    ],
    noteEn: 'Beach foraging year-round or Crab Pot in the ocean',
    depsEn: [
      'Walk along the sand at The Beach on any day of the year to forage it without needing a Crab Pot',
      'Can also be caught in a Crab Pot loaded with Bait in the ocean',
    ],
  },

  // [13] Recoleccion primaveral
  '13:0': { // Rabano silvestre
    note: 'Recolección en Primavera · Todo el valle',
    deps: [
      'Recorrer el Bosque Tizón, la Montaña, el Remanso y el Pueblo durante la Primavera',
      'También puede crecer plantando Semillas primaverales (7 días)',
    ],
    noteEn: 'Spring foraging · All over the valley',
    depsEn: [
      'Forage in Cindersap Forest, The Mountain, Backwoods, and Pelican Town during Spring',
      'Can also be grown from Spring Seeds (7 days)',
    ],
  },
  '13:1': { // Narciso
    note: 'Recolección en Primavera · Pueblo, Montaña y Parada de autobús',
    deps: [
      'Recorrer el Pueblo, la Parada de autobús, el Remanso y la Montaña en Primavera',
      'También se vende en la Danza floral (50o) o crece con Semillas primaverales',
    ],
    noteEn: 'Spring foraging · Town, Mountain & Bus Stop',
    depsEn: [
      'Forage in Pelican Town, Bus Stop, Backwoods, and The Mountain during Spring',
      'Also sold at the Flower Dance (50g) or grown from Spring Seeds',
    ],
  },
  '13:2': { // Puerro
    note: 'Recolección en Primavera · Montaña, Remanso y Parada de autobús',
    deps: [
      'Recorrer el Remanso, la Montaña y la Parada de autobús durante la Primavera',
      'También puede crecer plantando Semillas primaverales (7 días)',
    ],
    noteEn: 'Spring foraging · Mountain, Backwoods & Bus Stop',
    depsEn: [
      'Forage in Backwoods, The Mountain, and Bus Stop during Spring',
      'Can also be grown from Spring Seeds (7 days)',
    ],
  },
  '13:3': { // Diente de leon
    note: 'Recolección en Primavera · Pueblo, Bosque y Parada de autobús',
    deps: [
      'Recorrer el Bosque Tizón, el Pueblo y la Parada de autobús durante la Primavera',
      'También se vende en la Danza floral (50o) o crece con Semillas primaverales',
    ],
    noteEn: 'Spring foraging · Town, Forest & Bus Stop',
    depsEn: [
      'Forage in Cindersap Forest, Pelican Town, and Bus Stop during Spring',
      'Also sold at the Flower Dance (50g) or grown from Spring Seeds',
    ],
  },

  // [14] Recoleccion veraniega
  '14:0': { // Baya especiada
    note: 'Recolección en Verano · Todo el valle',
    deps: [
      'Recorrer el Bosque Tizón, la Montaña, la Parada de autobús y el Remanso en Verano',
      'También aparece en la Cueva de murciélagos o cultivando Semillas veraniegas (7 días)',
    ],
    noteEn: 'Summer foraging · All over the valley',
    depsEn: [
      'Forage in Cindersap Forest, The Mountain, Bus Stop, and Backwoods during Summer',
      'Also appears in the Fruit Bats Farm Cave or grown from Summer Seeds (7 days)',
    ],
  },
  '14:1': { // Uva
    note: 'Recolección en Verano · O cultivo en Otoño (Kit de uvas, 60o)',
    deps: [
      'Recogerla del suelo en el Remanso, la Montaña o la Parada de autobús durante el Verano',
      'Alternativa en Otoño: plantar Kit de uvas (60o en tienda de Pierre, 10 días)',
    ],
    noteEn: 'Summer foraging · Or Fall crop (Grape Starter, 60g)',
    depsEn: [
      'Forage from the ground in Backwoods, The Mountain, or Bus Stop during Summer',
      "Fall alternative: plant Grape Starter (60g at Pierre's General Store, 10 days)",
    ],
  },
  '14:2': { // Guisante dulce
    note: 'Recolección en Verano · Pueblo, Bosque y Montaña',
    deps: [
      'Recorrer el Pueblo, el Bosque Tizón, el Remanso y la Montaña durante el Verano',
      'También puede crecer plantando Semillas veraniegas (7 días)',
    ],
    noteEn: 'Summer foraging · Town, Forest & Mountain',
    depsEn: [
      'Forage in Pelican Town, Cindersap Forest, Backwoods, and The Mountain during Summer',
      'Can also be grown from Summer Seeds (7 days)',
    ],
  },

  // [15] Recoleccion otonal
  '15:0': { // Seta comun
    note: 'Recolección en Otoño · Bosque Secreto o Cueva de setas',
    deps: [
      'Recogerla del suelo en el Bosque Tizón o el Bosque Secreto durante el Otoño (en el Bosque Secreto también en Primavera)',
      'También sale en la Cueva de la granja (opción Setas) o con Semillas otoñales',
    ],
    noteEn: 'Fall foraging · Secret Woods or Mushroom Cave',
    depsEn: [
      'Forage in Cindersap Forest or Secret Woods during Fall (also in Secret Woods in Spring)',
      'Also grows in the Farm Cave (Mushroom option) or from Fall Seeds',
    ],
  },
  '15:1': { // Ciruela salvaje
    note: 'Recolección en Otoño · Montaña, Remanso y Parada de autobús',
    deps: [
      'Recorrer la Montaña, el Remanso y la Parada de autobús durante el Otoño',
      'También puede aparecer en la Cueva de murciélagos o con Semillas otoñales',
    ],
    noteEn: 'Fall foraging · Mountain, Backwoods & Bus Stop',
    depsEn: [
      'Forage in The Mountain, Backwoods, and Bus Stop during Fall',
      'Can also appear in the Fruit Bats Farm Cave or grow from Fall Seeds',
    ],
  },
  '15:2': { // Avellana
    note: 'Recolección en Otoño · Remanso, Montaña y Bosque Tizón',
    deps: [
      'Recorrer el Remanso, la Montaña y el Bosque Tizón en Otoño (también caen al sacudir arces del 15 al 28 de Otoño)',
      'También puede crecer plantando Semillas otoñales (7 días)',
    ],
    noteEn: 'Fall foraging · Backwoods, Mountain & Cindersap Forest',
    depsEn: [
      'Forage in Backwoods, The Mountain, and Cindersap Forest in Fall (also drops from shaking Maple Trees from Fall 15 to 28)',
      'Can also be grown from Fall Seeds (7 days)',
    ],
  },
  '15:3': { // Mora
    note: 'Recolección en Otoño · Arbustos del 8 al 11 de Otoño',
    deps: [
      'Recogerla del suelo por todo el valle en Otoño, o sacudir arbustos con bayas entre los días 8 y 11 de Otoño',
      'También puede aparecer en la Cueva de murciélagos o con Semillas otoñales',
    ],
    noteEn: 'Fall foraging · Berry bushes on Fall 8-11',
    depsEn: [
      'Forage from the ground across the valley in Fall, or shake berry bushes between Fall 8 and 11',
      'Can also appear in the Fruit Bats Farm Cave or grow from Fall Seeds',
    ],
  },

  // [16] Recoleccion invernal
  '16:0': { // Raiz invernal
    note: 'Invierno · Cavar tierra/nieve con el azadón o pisos 41-79 de Las minas',
    deps: [
      'Usar el azadón en tierra despejada o puntos de artefactos (gusanos) durante el Invierno',
      'Alternativa: derrotar Babas azules en pisos 41-79 de Las minas o plantar Semillas invernales',
    ],
    noteEn: 'Winter · Till soil/snow with Hoe or floors 41-79 of The Mines',
    depsEn: [
      'Use the Hoe on tillable ground or Artifact Spots (worms) during Winter',
      'Alternative: defeat Blue Slimes on floors 41-79 of The Mines or plant Winter Seeds',
    ],
  },
  '16:1': { // Fruta de cristal
    note: 'Recolección en Invierno · Todo el valle o pisos 41-79 de Las minas',
    deps: [
      'Recorrer el valle durante el Invierno para recogerla del suelo',
      'Alternativa: derrotar Duendes del polvo en pisos 41-79 de Las minas o plantar Semillas invernales',
    ],
    noteEn: 'Winter foraging · All over the valley or floors 41-79 of The Mines',
    depsEn: [
      'Explore the valley during Winter to forage it from the ground',
      'Alternative: defeat Dust Sprites on floors 41-79 of The Mines or plant Winter Seeds',
    ],
  },
  '16:2': { // Name nival
    note: 'Invierno · Cavar tierra/nieve con el azadón',
    deps: [
      'Usar el azadón en tierra o puntos de artefactos (gusanos) por el valle durante el Invierno (especialmente en La playa)',
      'También puede crecer plantando Semillas invernales (7 días)',
    ],
    noteEn: 'Winter · Till soil/snow with Hoe',
    depsEn: [
      'Use the Hoe on tillable ground or Artifact Spots (worms) across the valley in Winter (especially at The Beach)',
      'Can also be grown from Winter Seeds (7 days)',
    ],
  },
  '16:3': { // Azafran
    note: 'Recolección en Invierno · Todo el valle',
    deps: [
      'Recorrer la Montaña, el Pueblo, el Bosque Tizón o La playa durante el Invierno',
      'También puede crecer plantando Semillas invernales (7 días)',
    ],
    noteEn: 'Winter foraging · All over the valley',
    depsEn: [
      'Forage in The Mountain, Pelican Town, Cindersap Forest, or The Beach during Winter',
      'Can also be grown from Winter Seeds (7 days)',
    ],
  },

  // [17] Construccion (388 aparece dos veces)
  '17:0': { // Madera x99 (primera pila)
    note: 'Talar árboles con el hacha (primera pila de 99)',
    deps: [
      'Talar árboles y ramas en la granja o en el Bosque Tizón con el hacha',
      'Guardar una pila de 99 de Madera (o comprarla en la carpintería de Robin)',
    ],
    noteEn: 'Chop trees with an Axe (first stack of 99)',
    depsEn: [
      'Chop trees and branches on the Farm or in Cindersap Forest with an Axe',
      "Save a stack of 99 Wood (or buy it at Robin's Carpenter Shop)",
    ],
  },
  '17:1': { // Madera x99 (segunda pila)
    note: 'Talar árboles con el hacha (segunda pila de 99)',
    deps: [
      'Seguir talando árboles en la granja, Montaña o Bosque Tizón (el lote pide 198 de Madera en total)',
      'Guardar una segunda pila de 99 de Madera para esta casilla',
    ],
    noteEn: 'Chop trees with an Axe (second stack of 99)',
    depsEn: [
      'Keep chopping trees on the Farm, The Mountain, or Cindersap Forest (the bundle requires 198 Wood total)',
      'Save a second stack of 99 Wood for this slot',
    ],
  },
  '17:2': { // Piedra x99
    note: 'Picar rocas en la granja o en Las minas',
    deps: [
      'Romper rocas con el pico en la granja o en cualquier piso de Las minas',
      'Juntar 99 de Piedra (o comprarla en la carpintería de Robin)',
    ],
    noteEn: 'Break rocks on the Farm or in The Mines',
    depsEn: [
      'Break rocks with a Pickaxe on the Farm or on any floor of The Mines',
      "Collect 99 Stone (or buy it at Robin's Carpenter Shop)",
    ],
  },
  '17:3': { // Madera noble x10
    note: 'Tocones grandes (Hacha de cobre) o Bosque Secreto (Hacha de acero)',
    deps: [
      'Mejorar el Hacha a Hacha de cobre con Clint para talar tocones grandes en la granja (2 de Madera noble cada uno)',
      'Con Hacha de acero puedes abrir el Bosque Secreto, donde salen 6 tocones (12 de Madera noble) cada día',
    ],
    noteEn: 'Large Stumps (Copper Axe) or Secret Woods (Steel Axe)',
    depsEn: [
      'Upgrade your Axe to a Copper Axe with Clint to chop Large Stumps on the Farm (2 Hardwood each)',
      'With a Steel Axe you can enter the Secret Woods, where 6 Large Stumps (12 Hardwood) spawn every day',
    ],
  },

  // [19] Recoleccion exotica (pide 5 de 9)
  '19:0': { // Coco
    note: 'Desierto de Calico · Recolección todo el año',
    deps: [
      'Reparar el Autobús completando la Caja fuerte para viajar al Desierto de Calico (o revisar el Carro ambulante)',
      'Recoger un Coco del suelo en el Desierto (también salen en Isla Jengibre)',
    ],
    noteEn: 'Calico Desert · Year-round foraging',
    depsEn: [
      'Repair the Bus by completing the Vault to travel to Calico Desert (or check the Traveling Cart)',
      'Forage a Coconut from the ground in Calico Desert (also found on Ginger Island)',
    ],
  },
  '19:1': { // Higo chumbo
    note: 'Desierto de Calico · Recolección todo el año',
    deps: [
      'Reparar el Autobús completando la Caja fuerte para viajar al Desierto de Calico',
      'Recoger un Higo chumbo del suelo (o cultivar Semillas de cactus de Sandy por 150o en maceta/Invernadero)',
    ],
    noteEn: 'Calico Desert · Year-round foraging',
    depsEn: [
      'Repair the Bus by completing the Vault to travel to Calico Desert',
      'Forage a Cactus Fruit from the ground (or grow Cactus Seeds from Sandy for 150g in a Garden Pot or Greenhouse)',
    ],
  },
  '19:2': { // Zanahoria cavernaria
    note: 'Las minas · Cavar tierra o romper cajas y barriles',
    deps: [
      'Entrar a Las minas con el azadón desde los primeros pisos',
      'Romper cajas/barriles o cavar en zonas de tierra dentro de Las minas hasta conseguir 1',
    ],
    noteEn: 'The Mines · Till dirt or break crates and barrels',
    depsEn: [
      'Enter The Mines with your Hoe starting from the early floors',
      'Break crates/barrels or till dirt patches inside The Mines until you get 1',
    ],
  },
  '19:3': { // Seta roja
    note: 'Bosque Secreto (Verano) · Las minas (pisos 27+) · Cueva de setas',
    deps: [
      'Buscar en Las minas a partir del piso 27 (en especial pisos de setas a partir del 81) o en la Cueva de setas',
      'Alternativa: recogerla en el Bosque Secreto durante el Verano',
    ],
    noteEn: 'Secret Woods (Summer) · The Mines (floors 27+) · Mushroom Cave',
    depsEn: [
      'Search in The Mines starting at floor 27 (especially mushroom floors starting at 81) or in the Mushroom Cave',
      'Alternative: forage it in the Secret Woods during Summer',
    ],
  },
  '19:4': { // Seta lila
    note: 'Las minas (pisos 81+) · Cueva de setas',
    deps: [
      'Bajar a la zona de lava de Las minas (pisos 81 a 119) y buscarla en el suelo',
      'También puede aparecer en la Cueva de la granja si elegiste la opción de Setas',
    ],
    noteEn: 'The Mines (floors 81+) · Mushroom Cave',
    depsEn: [
      'Go down to the lava zone of The Mines (floors 81 to 119) and forage it from the ground',
      'Can also appear in the Farm Cave if you chose the Mushrooms option',
    ],
  },
  '19:5': { // Jarabe de arce
    note: 'Resinera en un Arce · 9 días (Nivel 3 de Recolección)',
    deps: [
      'Alcanzar Nivel 3 de Recolección y fabricar una Resinera (40 Madera + 2 Lingotes de cobre)',
      'Colocar la Resinera en un Arce (árbol de corteza clara y hoja ancha)',
      'Esperar 9 días y recoger el Jarabe de arce (funciona incluso en Invierno)',
    ],
    noteEn: 'Tapper on a Maple Tree · 9 days (Foraging Level 3)',
    depsEn: [
      'Reach Foraging Level 3 and craft a Tapper (40 Wood + 2 Copper Bars)',
      'Place the Tapper on a Maple Tree (light bark and broad leaves)',
      'Wait 9 days and collect Maple Syrup (works even in Winter)',
    ],
  },
  '19:6': { // Resina de roble
    note: 'Resinera en un Roble · 7-8 días (Nivel 3 de Recolección)',
    deps: [
      'Alcanzar Nivel 3 de Recolección y fabricar una Resinera (40 Madera + 2 Lingotes de cobre)',
      'Colocar la Resinera en un Roble',
      'Esperar 7-8 días y recoger la Resina de roble (funciona incluso en Invierno)',
    ],
    noteEn: 'Tapper on an Oak Tree · 7-8 days (Foraging Level 3)',
    depsEn: [
      'Reach Foraging Level 3 and craft a Tapper (40 Wood + 2 Copper Bars)',
      'Place the Tapper on an Oak Tree',
      'Wait 7-8 days and collect Oak Resin (works even in Winter)',
    ],
  },
  '19:7': { // Brea de pino
    note: 'Resinera en un Pino · 5-6 días (Nivel 3 de Recolección)',
    deps: [
      'Alcanzar Nivel 3 de Recolección y fabricar una Resinera (40 Madera + 2 Lingotes de cobre)',
      'Colocar la Resinera en un Pino',
      'Esperar 5-6 días y recoger la Brea de pino (funciona incluso en Invierno)',
    ],
    noteEn: 'Tapper on a Pine Tree · 5-6 days (Foraging Level 3)',
    depsEn: [
      'Reach Foraging Level 3 and craft a Tapper (40 Wood + 2 Copper Bars)',
      'Place the Tapper on a Pine Tree',
      'Wait 5-6 days and collect Pine Tar (works even in Winter)',
    ],
  },
  '19:8': { // Colmenilla
    note: 'Bosque Secreto en Primavera · O Cueva de setas',
    deps: [
      'Mejorar el Hacha a Hacha de acero para entrar al Bosque Secreto durante la Primavera',
      'Recoger una Colmenilla del suelo (también sale en la Granja Forestal o en la Cueva de setas)',
    ],
    noteEn: 'Secret Woods in Spring · Or Mushroom Cave',
    depsEn: [
      'Upgrade your Axe to a Steel Axe to enter the Secret Woods during Spring',
      'Forage a Morel from the ground (also spawns on the Forest Farm or in the Mushroom Cave)',
    ],
  },

  // [20] Herrero
  '20:0': { // Lingote de cobre
    note: 'Fundir 5 Menas de cobre + 1 Carbón en un Horno',
    deps: [
      'Picar 5 Menas de cobre en Las minas (pisos 1-39) y conseguir 1 de Carbón',
      'Fabricar un Horno (Clint te da la receta tras tu primera mena de cobre)',
      'Fundir en el Horno durante 30 minutos del juego para obtener el Lingote de cobre',
    ],
    noteEn: 'Smelt 5 Copper Ore + 1 Coal in a Furnace',
    depsEn: [
      'Mine 5 Copper Ore in The Mines (floors 1-39) and gather 1 Coal',
      'Craft a Furnace (Clint gives you the recipe after your first Copper Ore)',
      'Smelt in the Furnace for 30 in-game minutes to get a Copper Bar',
    ],
  },
  '20:1': { // Lingote de hierro
    note: 'Fundir 5 Menas de hierro + 1 Carbón en un Horno',
    deps: [
      'Picar 5 Menas de hierro en Las minas (pisos 40-79) y conseguir 1 de Carbón',
      'Fundir en el Horno durante 2 horas del juego para obtener el Lingote de hierro',
    ],
    noteEn: 'Smelt 5 Iron Ore + 1 Coal in a Furnace',
    depsEn: [
      'Mine 5 Iron Ore in The Mines (floors 40-79) and gather 1 Coal',
      'Smelt in the Furnace for 2 in-game hours to get an Iron Bar',
    ],
  },
  '20:2': { // Lingote de oro
    note: 'Fundir 5 Menas de oro + 1 Carbón en un Horno',
    deps: [
      'Picar 5 Menas de oro en Las minas (pisos 80-119) y conseguir 1 de Carbón',
      'Fundir en el Horno durante 5 horas del juego para obtener el Lingote de oro',
    ],
    noteEn: 'Smelt 5 Gold Ore + 1 Coal in a Furnace',
    depsEn: [
      'Mine 5 Gold Ore in The Mines (floors 80-119) and gather 1 Coal',
      'Smelt in the Furnace for 5 in-game hours to get a Gold Bar',
    ],
  },

  // [21] Geologo
  '21:0': { // Cuarzo
    note: 'Las minas · Cualquier piso (del suelo)',
    deps: [
      'Bajar a cualquier piso de Las minas y recoger un Cuarzo del suelo',
      'También puede obtenerse reciclando gafas rotas o CDs rotos en una Máquina recicladora',
    ],
    noteEn: 'The Mines · Any floor (on the ground)',
    depsEn: [
      'Go to any floor of The Mines and pick up a Quartz from the ground',
      'Can also be obtained by recycling Broken Glasses or Broken CDs in a Recycling Machine',
    ],
  },
  '21:1': { // Cristal terrestre
    note: 'Las minas · Pisos 1-39 · O en geodas',
    deps: [
      'Recorrer los pisos 1 a 39 de Las minas y recoger un Cristal terrestre del suelo',
      'También puede caer de Cavadorines (pisos 6-29) o abrirse en Geodas y Omnigeodas con Clint',
    ],
    noteEn: 'The Mines · Floors 1-39 · Or in Geodes',
    depsEn: [
      'Search floors 1 to 39 of The Mines and pick up an Earth Crystal from the ground',
      "Can also drop from Duggies (floors 6-29) or be opened from Geodes and Omni Geodes at Clint's",
    ],
  },
  '21:2': { // Lagrima helada
    note: 'Las minas · Pisos 41-79 · O en Geodas de hielo',
    deps: [
      'Recorrer la zona helada de Las minas (pisos 41 a 79) y recoger una Lágrima helada del suelo',
      'También cae de Duendes del polvo o al abrir Geodas de hielo y Omnigeodas con Clint',
    ],
    noteEn: 'The Mines · Floors 41-79 · Or in Frozen Geodes',
    depsEn: [
      'Search the frozen zone of The Mines (floors 41 to 79) and pick up a Frozen Tear from the ground',
      "Also drops from Dust Sprites or when opening Frozen Geodes and Omni Geodes at Clint's",
    ],
  },
  '21:3': { // Cuarzo de fuego
    note: 'Las minas · Pisos 81-119 · O en Geodas de magma',
    deps: [
      'Recorrer la zona de lava de Las minas (pisos 81 a 119) y recoger un Cuarzo de fuego del suelo',
      'También sale al abrir Geodas de magma y Omnigeodas con Clint',
    ],
    noteEn: 'The Mines · Floors 81-119 · Or in Magma Geodes',
    depsEn: [
      'Search the lava zone of The Mines (floors 81 to 119) and pick up a Fire Quartz from the ground',
      "Also found when opening Magma Geodes and Omni Geodes at Clint's",
    ],
  },

  // [22] Aventurero (pide 2 de 4)
  '22:0': { // Baba x99
    note: 'Botín de Babas en cualquier piso de Las minas',
    deps: [
      'Derrotar Babas (verdes, azules o rojas) en Las minas o el Bosque Secreto',
      'Acumular 99 unidades de Baba (también se consigue en el Corral de babas)',
    ],
    noteEn: 'Slime drops on any floor of The Mines',
    depsEn: [
      'Defeat Slimes (Green, Blue, or Red) in The Mines or Secret Woods',
      'Collect 99 Slime (can also be obtained in a Slime Hutch)',
    ],
  },
  '22:1': { // Ala de murcielago x10
    note: 'Murciélagos en Las minas (pisos 31-119) · O Krobus los domingos',
    deps: [
      'Derrotar Murciélagos (pisos 31-39), Murciélagos de hielo (41-79) o Murciélagos de lava (80-119)',
      'Juntar 10 Alas de murciélago (Krobus también vende 10 los domingos en Las cloacas)',
    ],
    noteEn: 'Bats in The Mines (floors 31-119) · Or Krobus on Sundays',
    depsEn: [
      'Defeat Bats (floors 31-39), Frost Bats (41-79), or Lava Bats (80-119)',
      'Collect 10 Bat Wings (Krobus also sells 10 on Sundays in The Sewers)',
    ],
  },
  '22:2': { // Esencia solar
    note: 'Fantasmas, Niños calamar o Cabezas de metal en Las minas · O Krobus',
    deps: [
      'Derrotar Fantasmas (pisos 51-79), Cabezas de metal (80-119) o Niños calamar (91-119) en Las minas',
      'Alternativa: comprarla a Krobus en Las cloacas (vende 10 al día tras donar 60 objetos al Museo)',
    ],
    noteEn: 'Ghosts, Squid Kids, or Metal Heads in The Mines · Or Krobus',
    depsEn: [
      'Defeat Ghosts (floors 51-79), Metal Heads (80-119), or Squid Kids (91-119) in The Mines',
      'Alternative: buy it from Krobus in The Sewers (sells 10 per day after donating 60 items to the Museum)',
    ],
  },
  '22:3': { // Esencia sombria
    note: 'Bestias y chamanes de las sombras (pisos 80-119) · O Krobus',
    deps: [
      'Derrotar Bestias de las sombras o Chamanes de las sombras en pisos 80-119 de Las minas',
      'Alternativa: comprarla a Krobus en Las cloacas (vende 10 al día tras donar 60 objetos al Museo)',
    ],
    noteEn: 'Shadow Brutes & Shadow Shamans (floors 80-119) · Or Krobus',
    depsEn: [
      'Defeat Shadow Brutes or Shadow Shamans on floors 80-119 of The Mines',
      'Alternative: buy it from Krobus in The Sewers (sells 10 per day after donating 60 items to the Museum)',
    ],
  },

  // [31] Chef
  '31:0': { // Jarabe de arce
    note: 'Resinera en un Arce · 9 días (Nivel 3 de Recolección)',
    deps: [
      'Alcanzar Nivel 3 de Recolección y fabricar una Resinera (40 Madera + 2 Lingotes de cobre)',
      'Colocar la Resinera en un Arce y esperar 9 días para recoger el Jarabe de arce',
    ],
    noteEn: 'Tapper on a Maple Tree · 9 days (Foraging Level 3)',
    depsEn: [
      'Reach Foraging Level 3 and craft a Tapper (40 Wood + 2 Copper Bars)',
      'Place the Tapper on a Maple Tree and wait 9 days to collect Maple Syrup',
    ],
  },
  '31:1': { // Helecho
    note: 'Bosque Secreto en Verano (requiere Hacha de acero)',
    deps: [
      'Mejorar el Hacha a Hacha de acero con Clint para romper el tronco que bloquea el Bosque Secreto',
      'Entrar al Bosque Secreto durante el Verano y recoger un Helecho del suelo (también sale en pisos prehistóricos de la Caverna Calavera e Isla Jengibre)',
    ],
    noteEn: 'Secret Woods in Summer (requires Steel Axe)',
    depsEn: [
      'Upgrade your Axe to a Steel Axe with Clint to chop the log blocking the Secret Woods',
      'Enter the Secret Woods during Summer and forage a Fiddlehead Fern from the ground (also spawns on prehistoric floors in Skull Cavern and on Ginger Island)',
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
    noteEn: 'Requires adult Pig (Deluxe Barn)',
    depsEn: [
      "Build a Barn at Robin's Carpenter Shop and upgrade it to a Deluxe Barn",
      "Buy a Pig at Marnie's Ranch (16,000g)",
      'Wait 10 days for it to mature while feeding it daily',
      'Let it outside on a non-rainy day (Spring, Summer, or Fall)',
    ],
  },
  '31:3': { // Amapola
    note: 'Verano · 7 días de crecimiento',
    deps: [
      'Comprar Semillas de amapola en la tienda de Pierre (100o)',
      'Plantar a más tardar el día 21 de Verano',
      'Regar durante 7 días y cosechar 1 Amapola',
    ],
    noteEn: 'Summer · 7 days to grow',
    depsEn: [
      "Buy Poppy Seeds at Pierre's General Store (100g)",
      'Plant no later than Summer 21',
      'Water for 7 days and harvest 1 Poppy',
    ],
  },
  '31:4': { // Rollitos maki
    note: 'Cocina: 1 Pescado + 1 Alga + 1 Arroz (o comprar en el Salón)',
    deps: [
      'Mejorar la casa con Robin para tener cocina (o usar un Kit de cocina)',
      'Aprender la receta viendo La reina de la salsa (21 de Verano, Año 1) o comprarla en el Salón Fruta Estelar (300o)',
      'Cocinar con 1 Pescado cualquiera + 1 Alga (pescando en el mar) + 1 Arroz (tienda de Pierre)',
    ],
    noteEn: 'Cooking: 1 Fish + 1 Seaweed + 1 Rice (or buy at The Stardrop Saloon)',
    depsEn: [
      "Upgrade your Farmhouse at Robin's Carpenter Shop to unlock the kitchen (or use a Cookout Kit)",
      'Learn the recipe from The Queen of Sauce (Summer 21, Year 1) or buy it at The Stardrop Saloon (300g)',
      "Cook with 1 Any Fish + 1 Seaweed (fished from the ocean) + 1 Rice (Pierre's General Store)",
    ],
  },
  '31:5': { // Huevo frito
    note: 'Cocina: 1 Huevo cualquiera (receta inicial)',
    deps: [
      'Mejorar la casa con Robin para desbloquear la cocina (o usar un Kit de cocina)',
      'Conseguir 1 Huevo cualquiera (gallina en el Corral o comprarlo si aparece en el Salón)',
      'Cocinar Huevo frito (la receta viene desbloqueada desde el principio)',
    ],
    noteEn: 'Cooking: 1 Any Egg (starter recipe)',
    depsEn: [
      "Upgrade your Farmhouse at Robin's Carpenter Shop to unlock the kitchen (or use a Cookout Kit)",
      'Obtain 1 Any Egg (from a Chicken in a Coop or buy one if stocked at The Stardrop Saloon)',
      'Cook Fried Egg (the recipe is unlocked from the start)',
    ],
  },

  // [32] Estudio de campo
  '32:0': { // Seta lila
    note: 'Las minas (pisos 81+) · O Cueva de setas',
    deps: [
      'Bajar a los pisos 81 a 119 de Las minas y recogerla del suelo',
      'También puede aparecer en la Cueva de la granja si elegiste Setas',
    ],
    noteEn: 'The Mines (floors 81+) · Or Mushroom Cave',
    depsEn: [
      'Go down to floors 81 to 119 of The Mines and forage it from the ground',
      'Can also appear in the Farm Cave if you chose Mushrooms',
    ],
  },
  '32:1': { // Concha de nautilo
    note: 'Recolección en la playa en Invierno',
    deps: [
      'Visitar la playa durante días de Invierno y revisar la arena',
      'También puede enviarla Demetrius por correo al llegar a 7 o más corazones',
    ],
    noteEn: 'Beach foraging in Winter',
    depsEn: [
      'Visit The Beach during Winter days and search the sand',
      'Can also be sent in the mail by Demetrius after reaching 7+ hearts',
    ],
  },
  '32:2': { // Barbo (Chub)
    note: 'Lago de la montaña o río del Bosque · Todo el año · Cualquier hora',
    deps: [
      'Ir al Lago de la montaña o al río del Bosque Tizón',
      'Pescar en cualquier estación, clima y horario',
    ],
    noteEn: 'Mountain Lake or Cindersap Forest river · Year-round · Any time',
    depsEn: [
      'Go to Mountain Lake or the river in Cindersap Forest',
      'Fish in any season, weather, and time of day',
    ],
  },
  '32:3': { // Geoda de hielo
    note: 'Las minas (pisos 41-79) · Entregar SIN abrirla con Clint',
    deps: [
      'Picar rocas en la zona helada de Las minas (pisos 41 a 79)',
      'Guardar 1 Geoda de hielo sin llevarla a romper con Clint y entregarla directo al lote',
    ],
    noteEn: "The Mines (floors 41-79) · Submit WITHOUT cracking at Clint's",
    depsEn: [
      'Break rocks in the frozen zone of The Mines (floors 41 to 79)',
      'Save 1 Frozen Geode without having Clint crack it open and donate it directly to the bundle',
    ],
  },

  // [33] Encantador
  '33:0': { // Resina de roble
    note: 'Resinera en un Roble · 7-8 días (Nivel 3 de Recolección)',
    deps: [
      'Alcanzar Nivel 3 de Recolección y fabricar una Resinera (40 Madera + 2 Lingotes de cobre)',
      'Colocar la Resinera en un Roble y esperar 7-8 días para recoger la Resina de roble',
    ],
    noteEn: 'Tapper on an Oak Tree · 7-8 days (Foraging Level 3)',
    depsEn: [
      'Reach Foraging Level 3 and craft a Tapper (40 Wood + 2 Copper Bars)',
      'Place the Tapper on an Oak Tree and wait 7-8 days to collect Oak Resin',
    ],
  },
  '33:1': { // Vino
    note: 'Cualquier fruta en un Barril (Nivel 8 de Agricultura, ~7 días)',
    deps: [
      'Alcanzar Nivel 8 de Agricultura y fabricar un Barril (o ganarlo completando el lote Origen artesanal)',
      'Introducir cualquier fruta en el Barril y esperar 7 días para recoger el Vino',
    ],
    noteEn: 'Any fruit in a Keg (Farming Level 8, ~7 days)',
    depsEn: [
      'Reach Farming Level 8 and craft a Keg (or earn one by completing the Artisan Bundle)',
      'Place any fruit into the Keg and wait 7 days to collect Wine',
    ],
  },
  '33:2': { // Pata de conejo
    note: 'Conejo (Corral de lujo) con amistad alta · O Serpientes en Caverna Calavera',
    deps: [
      'Mejorar el Corral a Corral de lujo con Robin y comprar un Conejo en el Rancho de Marnie (8.000o)',
      'Alimentar y acariciar al conejo a diario para subir corazones hasta que suelte una Pata de conejo',
      'Alternativa: puede caer raramente de Serpientes en la Caverna Calavera o venderse en el Carro ambulante',
    ],
    noteEn: 'High-friendship Rabbit (Deluxe Coop) · Or Serpents in Skull Cavern',
    depsEn: [
      "Upgrade your Coop to a Deluxe Coop at Robin's Carpenter Shop and buy a Rabbit at Marnie's Ranch (8,000g)",
      "Feed and pet the Rabbit daily to raise hearts until it drops a Rabbit's Foot",
      'Alternative: rarely drops from Serpents in Skull Cavern or sold at the Traveling Cart',
    ],
  },
  '33:3': { // Granada
    note: 'Árbol de granada (Otoño, 28 días) o Cueva de murciélagos',
    deps: [
      'Comprar un Brote de granado en la tienda de Pierre (3.000o) o elegir Murciélagos en la cueva',
      'Plantarlo con los 8 cuadros alrededor libres al menos 28 días antes de Otoño (o en el Invernadero)',
      'Recoger 1 Granada durante el Otoño',
    ],
    noteEn: 'Pomegranate Tree (Fall, 28 days) or Fruit Bat Cave',
    depsEn: [
      "Buy a Pomegranate Sapling at Pierre's General Store (3,000g) or choose Fruit Bats for the Farm Cave",
      'Plant it with all 8 surrounding tiles clear at least 28 days before Fall (or in the Greenhouse)',
      'Harvest 1 Pomegranate during Fall',
    ],
  },

  // [34] Tinte
  '34:0': { // Seta roja
    note: 'Bosque Secreto (Verano) · Las minas (pisos 27+) · Cueva de setas',
    deps: [
      'Buscar en Las minas desde el piso 27 (muy común en pisos de setas 81+) o en la Cueva de setas',
      'Alternativa: recogerla en el Bosque Secreto durante el Verano',
    ],
    noteEn: 'Secret Woods (Summer) · The Mines (floors 27+) · Mushroom Cave',
    depsEn: [
      'Search in The Mines starting at floor 27 (very common on mushroom floors 81+) or in the Mushroom Cave',
      'Alternative: forage it in the Secret Woods during Summer',
    ],
  },
  '34:1': { // Erizo de mar
    note: 'Playa (zona este) · Reparar puente roto con 300 de Madera',
    deps: [
      'Juntar 300 de Madera y reparar el puente roto al este de La playa',
      'Cruzar a las pozas de marea cualquier día del año y recoger un Erizo de mar',
    ],
    noteEn: 'The Beach (east side) · Repair broken bridge with 300 Wood',
    depsEn: [
      'Gather 300 Wood and repair the broken bridge on the east side of The Beach',
      'Cross over to the tide pools on any day of the year and pick up a Sea Urchin',
    ],
  },
  '34:2': { // Girasol
    note: 'Verano y Otoño · 8 días de crecimiento',
    deps: [
      'Comprar Semillas de girasol en la tienda de Pierre (100o en 1.6)',
      'Plantar en Verano o a más tardar el día 20 de Otoño',
      'Regar durante 8 días y cosechar 1 Girasol',
    ],
    noteEn: 'Summer & Fall · 8 days to grow',
    depsEn: [
      "Buy Sunflower Seeds at Pierre's General Store (100g in 1.6)",
      'Plant in Summer or no later than Fall 20',
      'Water for 8 days and harvest 1 Sunflower',
    ],
  },
  '34:3': { // Pluma de pato
    note: 'Pato (Corral grande) con amistad alta',
    deps: [
      'Mejorar el Corral a Corral grande y comprar un Pato en el Rancho de Marnie (1.200o)',
      'Alimentar y acariciar al pato a diario hasta subir su amistad y recoger una Pluma de pato del suelo',
    ],
    noteEn: 'High-friendship Duck (Big Coop)',
    depsEn: [
      "Upgrade your Coop to a Big Coop and buy a Duck at Marnie's Ranch (1,200g)",
      'Feed and pet the Duck daily to raise friendship and collect a Duck Feather from the Coop floor',
    ],
  },
  '34:4': { // Aguamarina
    note: 'Las minas · Picar nodos de aguamarina (pisos 40+)',
    deps: [
      'Bajar a Las minas a partir del piso 40 y picar rocas azules de Aguamarina o nodos de gema',
      'También puede aparecer en cofres de pesca, bateando o en la Cantera',
    ],
    noteEn: 'The Mines · Mine Aquamarine Nodes (floors 40+)',
    depsEn: [
      'Go down to The Mines from floor 40 onward and mine blue Aquamarine Nodes or Gem Nodes',
      'Can also be found in Fishing Treasure Chests, by panning, or in the Quarry',
    ],
  },
  '34:5': { // Lombarda
    note: 'Verano · 9 días · Semillas en Pierre desde Año 2 (o Carro ambulante en Año 1)',
    deps: [
      'En Año 2+: comprar Semillas de lombarda en la tienda de Pierre (100o) en Verano',
      'En Año 1: revisar el Carro ambulante cada viernes y domingo en el Bosque Tizón (o buscar semillas de monstruos en Caverna Calavera)',
      'Plantar a más tardar el día 19 de Verano y regar durante 9 días',
    ],
    noteEn: "Summer · 9 days · Seeds at Pierre's from Year 2 (or Traveling Cart in Year 1)",
    depsEn: [
      "In Year 2+: buy Red Cabbage Seeds at Pierre's General Store (100g) in Summer",
      'In Year 1: check the Traveling Cart every Friday and Sunday in Cindersap Forest (or look for seed drops from monsters in Skull Cavern)',
      'Plant no later than Summer 19 and water for 9 days',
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
    noteEn: 'Summer & Fall · 4 days · Harvest with Scythe (10 units)',
    depsEn: [
      "Buy at least 10 Wheat Seeds at Pierre's General Store (10g each)",
      'Plant in Summer or no later than Fall 24 and water for 4 days',
      'Harvest with the Scythe (also gives random Hay if you have a Silo)',
    ],
  },
  '35:1': { // Heno x10
    note: 'Segar hierba con Silo construido o comprar en Rancho de Marnie (50o c/u)',
    deps: [
      'Opción 1: construir un Silo con Robin y segar hierba en la granja con la guadaña (sacarlo de la tolva del Corral o Establo)',
      'Opción 2: comprar 10 de Heno directamente en el Rancho de Marnie (50o cada uno = 500o total)',
    ],
    noteEn: "Cut grass with a Silo built or buy at Marnie's Ranch (50g each)",
    depsEn: [
      "Option 1: build a Silo at Robin's Carpenter Shop and cut grass on the Farm with a Scythe (pull Hay from the Coop or Barn feed hopper)",
      "Option 2: buy 10 Hay directly from Marnie's Ranch (50g each = 500g total)",
    ],
  },
  '35:2': { // Manzana x3
    note: 'Árbol de manzana (Otoño, 28 días) o Cueva de murciélagos (3 unidades)',
    deps: [
      'Comprar un Brote de manzano en la tienda de Pierre (2.000o) y plantarlo al menos 28 días antes de Otoño (o en el Invernadero)',
      'Recoger 3 Manzanas en Otoño (también pueden acumularse en la Cueva de murciélagos)',
    ],
    noteEn: 'Apple Tree (Fall, 28 days) or Fruit Bat Cave (3 units)',
    depsEn: [
      "Buy an Apple Sapling at Pierre's General Store (2,000g) and plant it at least 28 days before Fall (or in the Greenhouse)",
      'Harvest 3 Apples in Fall (they can also accumulate in the Fruit Bats Farm Cave)',
    ],
  },

  // [36] El extraviado (pide 5 de 6)
  '36:0': { // Vino calidad plata
    note: 'Fruta en Barril (~7 días) + envejecer en Tonel en el Sótano (14 días)',
    deps: [
      'Hacer Vino metiendo cualquier fruta en un Barril (~7 días)',
      'Construir la última mejora de la casa con Robin para desbloquear el Sótano y los Toneles',
      'Meter el Vino en un Tonel durante 14 días hasta que alcance estrella de plata y sacarlo con pico o hacha',
    ],
    noteEn: 'Fruit in Keg (~7 days) + age in Cask in the Cellar (14 days)',
    depsEn: [
      'Make Wine by placing any fruit into a Keg (~7 days)',
      "Build the final Farmhouse upgrade at Robin's Carpenter Shop to unlock the Cellar and Casks",
      'Place the Wine in a Cask for 14 days until it reaches Silver quality, then hit it with a Pickaxe or Axe to remove it',
    ],
  },
  '36:1': { // Mayonesa dinosaurio
    note: 'Huevo de dinosaurio en Mayonesera (3 horas)',
    deps: [
      'Conseguir un Huevo de dinosaurio (Pisos prehistóricos de Caverna Calavera, cofres de pesca o puntos de artefactos en la Montaña)',
      'Opcional recomendado: incubar el primero en un Corral grande para tener dinosaurios y huevos infinitos',
      'Meter 1 Huevo de dinosaurio en una Mayonesera (Nivel 2 de Agricultura) y esperar 3 horas',
    ],
    noteEn: 'Dinosaur Egg in Mayonnaise Machine (3 hours)',
    depsEn: [
      'Find a Dinosaur Egg (Prehistoric floors in Skull Cavern, Fishing Treasure Chests, or Artifact Spots in The Mountain)',
      'Recommended option: incubate the first one in a Big Coop to raise Dinosaurs for unlimited eggs',
      'Place 1 Dinosaur Egg into a Mayonnaise Machine (Farming Level 2) and wait 3 hours',
    ],
  },
  '36:2': { // Esquirla prismatica
    note: 'Rocas de iridio (Caverna Calavera), vetas místicas o Omnigeodas',
    deps: [
      'Explorar la Caverna Calavera en días de buena suerte picando nodos de iridio (4% de probabilidad)',
      'También puede salir en vetas místicas (Cantera/Minas 100+), en Omnigeodas o al final del Volcán de Isla Jengibre',
    ],
    noteEn: 'Iridium Nodes (Skull Cavern), Mystic Stones, or Omni Geodes',
    depsEn: [
      'Explore Skull Cavern on high-luck days mining Iridium Nodes (4% chance)',
      'Can also drop from Mystic Stones (Quarry / The Mines floors 100+), Omni Geodes, or the Ginger Island Volcano',
    ],
  },
  '36:3': { // Fruta milenaria x5 oro
    note: '28 días (+rebrote cada 7) · 5 unidades calidad oro',
    deps: [
      'Donar el artefacto Semilla milenaria al Museo para recibir las Semillas milenarias plantables',
      'Plantarlas en Primavera/Verano (o todo el año en el Invernadero) con Fertilizante de calidad',
      'Esperar 28 días y cosechar cada 7 días hasta juntar 5 con estrella de oro',
    ],
    noteEn: '28 days (+regrows every 7) · 5 Gold quality',
    depsEn: [
      'Donate the Ancient Seed artifact to the Museum to receive plantable Ancient Seeds',
      'Plant them in Spring/Summer (or year-round in the Greenhouse) with Quality Fertilizer',
      'Wait 28 days and harvest every 7 days until you have 5 Gold quality Ancient Fruit',
    ],
  },
  '36:4': { // Salmon sombrio calidad oro
    note: 'Pantano de la Bruja · Todo el año · Calidad oro',
    deps: [
      'Completar el Centro Cívico y la misión del Talismán oscuro del Mago para abrir el Pantano de la Bruja',
      'Lanzar lejos de la orilla con nivel alto de Pesca (o usar Corcho de calidad) para obtener calidad oro',
    ],
    noteEn: "Witch's Swamp · Year-round · Gold quality",
    depsEn: [
      "Complete the Community Center and the Wizard's Dark Talisman quest to unlock the Witch's Swamp",
      'Cast far from the shore with a high Fishing level (or use a Quality Bobber) to catch Gold quality',
    ],
  },
  '36:5': { // Caviar
    note: 'Huevas de esturión (Estanque de peces) en Envasadora (4 días)',
    deps: [
      'Construir un Estanque de peces con Robin y pescar un Esturión (Lago de la montaña en Verano o Invierno, 6:00-19:00)',
      'Meter el Esturión en el estanque y recoger las Huevas de esturión cuando las produzca',
      'Procesar las Huevas de esturión en una Envasadora durante 4 días para obtener Caviar',
    ],
    noteEn: 'Sturgeon Roe (Fish Pond) in Preserves Jar (4 days)',
    depsEn: [
      "Build a Fish Pond at Robin's Carpenter Shop and catch a Sturgeon (Mountain Lake in Summer or Winter, 6:00 AM - 7:00 PM)",
      'Place the Sturgeon in the Fish Pond and collect Roe when it produces some',
      'Process the Sturgeon Roe in a Preserves Jar for 4 days to make Caviar',
    ],
  },
};
