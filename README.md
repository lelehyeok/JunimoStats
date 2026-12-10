# JunimoStats — Analítica y apoyo a decisiones para Stardew Valley 1.6

**Proyecto Final · Bases de Datos NoSQL**  
Instituto Tecnológico de Tepic

| Integrante | Usuario de GitHub |
|---|---|
| Lilith Moreno Haro | [@lelehyeok](https://github.com/lelehyeok) |
| Valeria Cervantes Pérez | [@vlcrvnts](https://github.com/vlcrvnts) |
| Dessiré Saucedo Dóminguez | [@dsaucedod](https://github.com/dsaucedod) |

- **Sitio en producción:** https://junimo-stats.vercel.app
- **Video demo:** `[PENDIENTE: enlace al video demo]`

---

## 1. Descripción

**JunimoStats** es una aplicación web para jugadores de **Stardew Valley (v1.6)** que ayuda a tomar mejores decisiones en la granja. Funciona tanto en modo libre como cargando una partida guardada real para analizar cultivos rentables, regalos para aldeanos y avance del Centro Cívico en un solo lugar.

Cuenta con cuatro módulos:

- **Resumen:** vista rápida con el mejor cultivo del día, próximo cumpleaños, avance del Centro Cívico, gráfica de rentabilidad y alertas de la estación.
- **Economía y Cultivos:** compara ganancias por estación según procesamiento (crudo, barril o conservas), fertilizantes, profesiones, cultivos multi-estación y fondos disponibles.
- **Relaciones:** buscador inverso de regalos (qué aldeanos aman lo que tienes en tus cofres), red de gustos compartidos, avisos de cumpleaños y calculadora de corazones.
- **Centro Cívico:** progreso por recompensa desbloqueable, filtros por estación o pendientes, aviso de ítems que ya tienes en cofres, árbol de dependencias y el lote secreto del Cine al llegar al 100 %.

![Captura de la pestaña Resumen](docs/img/resumen.png)

---

## 2. Arquitectura y tecnologías

```mermaid
flowchart LR
    XML[Partida XML<br/>solo en el navegador] --> UI[Interfaz web<br/>HTML + CSS + JS]
    UI -- "fetch / JSON" --> API[Servidor Express<br/>Node.js + Mongoose]
    API --> DB[(MongoDB Atlas)]
```

- **Frontend (`public/`):** HTML, CSS y JavaScript puro, sin frameworks. La partida guardada se lee directamente en el navegador y **el archivo XML nunca se sube al servidor**.
- **Backend (`server.js`):** Node.js (ES Modules), Express y Mongoose conectados a **MongoDB Atlas** (`junimostats`).
- **Despliegue:** alojado en **Vercel**.

---

## 3. Diseño de la base de datos

```mermaid
erDiagram
    CROPS { string seedId  object name  number basePrice  number seedPrice  array seasons }
    VILLAGERS { string key  object name  object birthday  bool canBeRomanced  array loves }
    BUNDLES { number bundleId  string room  object name  object reward  array items }
    FARMS { string accessToken  string farmName  string season  number day  number money  object communityCenter }

    FARMS }o..o{ CROPS : "simulaciones"
    FARMS }o..o{ VILLAGERS : "amistades"
    FARMS }o..o{ BUNDLES : "progreso"
```

**Decisiones principales**

- **Catálogos y estado separados:** `crops` (50), `villagers` (34) y `bundles` (31) son catálogos oficiales de solo lectura; `farms` guarda el progreso de cada partida.
- **Documentos autocontenidos:** cada colección guarda sus nombres en inglés y español y los subdocumentos que necesita la interfaz, usando las claves propias del juego.
- **Sin datos calculados ni XML:** los cálculos (ganancias, corazones, cumpleaños) se hacen en el navegador; en la base de datos solo se guarda el estado esencial de la granja.

---

## 4. Estructura del proyecto

```text
JunimoStats/
├── server.js          # Servidor Express y conexión a MongoDB Atlas
├── models/            # Modelos de Mongoose (Crop, Villager, Bundle, Farm)
├── controllers/       # Lógica de las consultas y validaciones de la API
├── routes/            # Rutas montadas bajo /api
├── scripts/           # Scripts de carga de catálogos (seeds) y textos del Centro Cívico
├── data/              # (No incluida en git) Archivos .json del juego para los seeds
├── public/            # Interfaz web (index.html, estilos, imágenes y JS modular)
│   └── js/            # Módulos del frontend: estado, lectorPartida, apiGranjas, economia, relaciones, centroCivico y app
├── .env.example       # Plantilla de variables de entorno
└── LICENSE            # Licencia ISC
```

---

## 5. Importar una partida

En Windows, las partidas de Stardew Valley se encuentran en:

```text
%appdata%\StardewValley\Saves
```

Dentro de la carpeta de tu granja elige el archivo principal sin extensión (no `SaveGameInfo`). La app extrae tus datos en el navegador, guarda el resumen en la nube para retomarlo después y permite volver al modo libre con **Quitar partida**.

![Captura de la pestaña Economía](docs/img/economia.png)
![Captura de la pestaña Relaciones](docs/img/relaciones.png)
![Captura de la pestaña Centro Cívico](docs/img/centro-civico.png)

---

## 6. Cómo ejecutarlo y desplegarlo

**Requisitos:** Node.js `>= 20.19.0` y una base de datos en MongoDB Atlas.

1. Clonar e instalar:
   ```bash
   git clone https://github.com/lelehyeok/JunimoStats.git
   cd JunimoStats
   npm install
   ```
2. Copiar `.env.example` a `.env` y colocar tu cadena de conexión en `MONGODB_URI` (opcionalmente `PORT=3000`).
3. *(Opcional, solo para poblar catálogos desde cero)* Desempaquetar los `.json` del juego con **StardewXnbHack** y colocar en `data/` los archivos necesarios (`Crops`, `Objects`, `Objects.es-ES`, `Shops`, `Characters`, `NPCGiftTastes`, `NPCNames`, `NPCNames.es-ES`, `Bundles`, `Bundles.es-ES`, `BigCraftables`, `BigCraftables.es-ES` y `Fish`). Esa carpeta se ignora en git para no redistribuir archivos del juego. Luego validar con `--dry-run` y cargar:
   ```bash
   node scripts/seedCrops.js --dry-run
   node scripts/seedVillagers.js --dry-run
   node scripts/seedBundles.js --dry-run

   node scripts/seedCrops.js
   node scripts/seedVillagers.js
   node scripts/seedBundles.js
   ```
   *(Propuesta opcional: estos comandos podrían añadirse como scripts en `package.json` más adelante.)*
4. Iniciar en local con `npm run dev` (o `npm start`) y abrir http://localhost:3000.

**Despliegue en Vercel:** conectar el repositorio, agregar la variable `MONGODB_URI` en la configuración del proyecto y habilitar el acceso de red en MongoDB Atlas.

---

## 7. Endpoints de la API

| Ruta | Método | Parámetros | Descripción |
|---|---|---|---|
| `/api/health` | `GET` | — | Estado del servidor y la conexión a MongoDB |
| `/api/crops` | `GET` | `?season=` (opcional) | Lista de cultivos (`/:seedId` para uno) |
| `/api/villagers` | `GET` | `?season=`, `?loves=` (opcionales) | Lista de aldeanos (`/:key` para uno) |
| `/api/bundles` | `GET` | `?room=` (opcional) | Lista de lotes del Centro Cívico (`/:bundleId` para uno) |
| `/api/farms` | `POST` | JSON de la granja | Guarda una partida y devuelve su `accessToken` |
| `/api/farms/:accessToken` | `GET`, `PUT`, `DELETE` | `accessToken` | Consultar, actualizar o eliminar una granja guardada |

---

## 8. Alcance y limitaciones

El proyecto soporta únicamente **contenido oficial (vanilla) de Stardew Valley 1.6**. Al cargar partidas con mods, los aldeanos, objetos e ingredientes adicionales se ignoran (y se muestra un aviso si los lotes del Centro Cívico difieren del estándar).

---

## 9. Pendientes

`[PENDIENTE]`

---

## 10. Licencia y aviso legal

Distribuido bajo licencia **ISC** (ver [LICENSE](LICENSE)).

*Stardew Valley* es propiedad de **ConcernedApe**. JunimoStats es un proyecto estudiantil y de aficionados sin relación oficial con él, y este repositorio no incluye archivos del juego.
