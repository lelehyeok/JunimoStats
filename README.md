# JunimoStats — Analítica y apoyo a decisiones para Stardew Valley 1.6

**Proyecto Final · Bases de Datos NoSQL**  
Instituto Tecnológico de Tepic

| Integrante | Usuario de GitHub |
|---|---|
| Lilith Moreno Haro | [@lelehyeok](https://github.com/lelehyeok) |
| Valeria Cervantes Pérez | [@vlcrvnts](https://github.com/vlcrvnts) |
| Dessiré Saucedo Domínguez | [@dsaucedod](https://github.com/dsaucedod) |

- **Sitio en producción:** https://junimo-stats.vercel.app
- **Video demo:** `[PENDIENTE: enlace al video demo]`

---

## 1. Descripción

**JunimoStats** es una aplicación web bilingüe (**Español / Inglés**) para jugadores de **Stardew Valley (v1.6)** —con soporte completo tanto para el juego **Vanilla** como para el mod **Stardew Valley Expanded (SVE v1.15.11)**— que ayuda a tomar mejores decisiones en la granja. Detecta automáticamente el idioma del navegador y permite cambiar entre **ES/EN** y entre **Vanilla / SVE** desde la barra superior sin recargar ni perder tu progreso. Funciona tanto en modo libre como cargando una partida guardada real (detectando SVE y sus lotes Normal o Difícil automáticamente) para analizar cultivos rentables, regalos para aldeanos y avance del Centro Cívico en un solo lugar.

Cuenta con cinco módulos:

- **Resumen:** vista rápida con el mejor cultivo del día, próximo cumpleaños, avance del Centro Cívico, gráfica de rentabilidad y alertas de la estación.
- **Economía y Cultivos:** compara ganancias por estación según procesamiento (crudo, barril o conservas), fertilizantes (incluyendo calidad 1.6), profesiones, cultivos multi-estación y fondos disponibles.
- **Relaciones:** buscador inverso de regalos (qué aldeanos aman lo que tienes en tus cofres), red de gustos compartidos, avisos de cumpleaños y calculadora de corazones.
- **Centro Cívico:** progreso por recompensa desbloqueable, filtros por lote, estación o pendientes, aviso de ítems que ya tienes en cofres, árbol de dependencias y el lote secreto del Cine al llegar al 100 %.
- **Acerca de:** resumen del proyecto, tecnologías utilizadas y créditos del equipo de desarrollo.

---

## 2. Arquitectura y tecnologías

```mermaid
flowchart LR
    XML[Partida XML<br/>solo en el navegador] --> UI[Interfaz web ES/EN<br/>HTML + CSS + JS]
    UI -- "fetch / JSON" --> API[Servidor Express<br/>Node.js + Mongoose]
    API --> DB[(MongoDB Atlas)]
```

- **Frontend (`public/`):** HTML, CSS y JavaScript puro, sin frameworks ni bundler. Incluye motor de internacionalización (`idiomas.js`), lectura local de partidas con `DOMParser` (el archivo XML nunca se sube al servidor) y sincronización segura de progreso con `keepalive` al cerrar pestaña.
- **Backend (`server.js`):** Node.js (ES Modules), Express y Mongoose conectados a **MongoDB Atlas** (`junimostats`), con validaciones estrictas de esquema y caché CDN solo en respuestas `2xx`/`304` de catálogos.
- **Despliegue y seguridad:** alojado en **Vercel** con cabeceras de seguridad y CSP estricto en `vercel.json` y `server.js`, analítica de visitas con **Vercel Web Analytics** (`/_vercel/insights/script.js`) y regla de **rate limiting** en Vercel Firewall para `POST /api/farms`.

---

## 3. Diseño de la base de datos

```mermaid
erDiagram
    CROPS { string seedId  string source  object name  number basePrice  number seedPrice  array seasons }
    VILLAGERS { string key  string source  object name  object birthday  bool canBeRomanced  array loves  object sveOverrides }
    BUNDLES { number bundleId  string edition  string room  object name  object reward  array items }
    FARMS { string accessToken  string farmName  string edition  string bundleVariant  string season  number day  number money  object communityCenter }

    FARMS }o..o{ CROPS : "simulaciones"
    FARMS }o..o{ VILLAGERS : "amistades"
    FARMS }o..o{ BUNDLES : "progreso"
```

**Decisiones principales**

- **Catálogos unificados y filtrados por edición:** `crops` (`50` Vanilla + `12` SVE = `62`), `villagers` (`34` Vanilla con `sveOverrides` + `15` SVE = `49`) y `bundles` (`31` Vanilla + `31` SVE Normal + `31` SVE Difícil = `93`, con índice único `{ edition, bundleId }`) son catálogos de solo lectura filtrados por `?edition=`; `farms` guarda el progreso de cada partida.
- **Documentos autocontenidos bilingües:** cada catálogo guarda sus nombres y notas en inglés y español (`{ en, es }`, `noteEn`, `depsEn`) usando las claves propias del juego y de SVE.
- **Sin datos calculados ni XML:** los cálculos (ganancias, corazones, cumpleaños) se hacen en el navegador; en la base de datos solo se guarda el estado esencial de la granja.

---

## 4. Estructura del proyecto

```text
JunimoStats/
├── server.js          # Servidor Express, cabeceras de seguridad y conexión a MongoDB Atlas
├── vercel.json        # Cabeceras HTTP de seguridad y Content-Security-Policy en Vercel
├── models/            # Modelos de Mongoose (Crop, Villager, Bundle, Farm)
├── controllers/       # Lógica de las consultas y validaciones de la API
├── routes/            # Rutas montadas bajo /api
├── scripts/           # Seeds atómicos Vanilla/SVE, parser JSONC (sveParser.js) y textos editoriales ES/EN
├── data/              # (No incluida en git) Archivos .json del juego para los seeds
├── public/            # Interfaz web (index.html, estilos, imágenes Vanilla y assets/img/sve/)
│   └── js/            # idiomas, estado, lectorPartida, apiGranjas, economia, relaciones, centroCivico y app
├── .env.example       # Plantilla de variables de entorno
└── LICENSE            # Licencia ISC
```

---

## 5. Importar una partida

La aplicación incluye una guía interactiva en el botón **¿Dónde está mi partida?** con rutas por sistema operativo:

- **Windows:** `%appdata%\StardewValley\Saves`
- **Mac / Linux:** `~/.config/StardewValley/Saves`
- **Android:** `Android/data/com.chucklefish.stardewvalley/files/Saves` *(con un explorador compatible con almacenamiento de apps o copiando la carpeta al almacenamiento interno)*
- **iOS:** aplicación **Archivos** → **En mi iPhone / iPad** → **Stardew Valley**

Dentro de la carpeta de tu granja (por ejemplo `Granja_123456789`) elige el archivo principal que se llama igual que la carpeta, sin extensión (no `SaveGameInfo`). La app extrae tus datos en el navegador, guarda el resumen en la nube para retomarlo después y permite volver al modo libre con **Quitar partida**.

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
3. *(Opcional, solo para poblar o actualizar catálogos)* Desempaquetar los `.json` del juego con **StardewXnbHack** y colocar en `data/` los archivos necesarios (`Crops`, `Objects`, `Objects.es-ES`, `Shops`, `Characters`, `NPCGiftTastes`, `NPCNames`, `NPCNames.es-ES`, `Bundles`, `Bundles.es-ES`, `BigCraftables`, `BigCraftables.es-ES` y `Fish`). Esa carpeta se ignora en git para no redistribuir archivos del juego. Los tres scripts usan `bulkWrite` atómico (`replaceOne` + `upsert`) para no vaciar colecciones activas. Validar primero con `--dry-run` y luego ejecutar:
   ```bash
   node scripts/seedCrops.js --dry-run
   node scripts/seedVillagers.js --dry-run
   node scripts/seedBundles.js --dry-run

   node scripts/seedCrops.js
   node scripts/seedVillagers.js
   node scripts/seedBundles.js
   ```
   Para poblar o actualizar también el contenido de **Stardew Valley Expanded** (con el mod instalado en tu carpeta de `Mods` o indicando la ruta en `SVE_MOD_DIR`), agrega la bandera `--sve` (también soporta `--dry-run`):
   ```bash
   node scripts/seedCrops.js --sve --dry-run
   node scripts/seedVillagers.js --sve --dry-run
   node scripts/seedBundles.js --sve --dry-run

   node scripts/seedCrops.js --sve
   node scripts/seedVillagers.js --sve
   node scripts/seedBundles.js --sve
   ```
4. Iniciar en local con `npm run dev` (o `npm start`) y abrir http://localhost:3000.

**Despliegue en Vercel:** conectar el repositorio, agregar la variable `MONGODB_URI` en la configuración del proyecto y habilitar el acceso de red en MongoDB Atlas.

---

## 7. Endpoints de la API

| Ruta | Método | Parámetros | Descripción |
|---|---|---|---|
| `/api/health` | `GET` | — | Estado del servidor y MongoDB (`200` conectado, `503` desconectado) |
| `/api/crops` | `GET` | `?edition=vanilla\|sve`, `?season=` (opcionales) | Lista de cultivos (`/:seedId` para uno; Vanilla por defecto) |
| `/api/villagers` | `GET` | `?edition=vanilla\|sve`, `?season=`, `?loves=` (opcionales) | Lista de aldeanos (`/:key` para uno; fusiona `sveOverrides` en servidor cuando `edition=sve`) |
| `/api/bundles` | `GET` | `?edition=vanilla\|sve\|sve-hard`, `?room=` (opcionales) | Lista de lotes del Centro Cívico (`/:bundleId` para uno; Vanilla por defecto) |
| `/api/farms` | `POST` | JSON de la granja | Guarda una partida y devuelve su `accessToken` |
| `/api/farms/:accessToken` | `GET`, `PUT`, `DELETE` | `accessToken` | Consultar, actualizar o eliminar una granja guardada |

---

## 8. Alcance y limitaciones

El proyecto soporta **contenido oficial (vanilla) de Stardew Valley 1.6** y **Stardew Valley Expanded (SVE v1.15.11)**, incluyendo sus cultivos, aldeanos sociales (y cambios de SVE como *Rasmodius* casable y gustos adicionales), así como los lotes del Centro Cívico de **SVE Normal** y **SVE Difícil** con sus notas y dependencias en ES/EN.

Al cargar partidas con otros mods de expansión (por ejemplo *Ridgeside Village* o *East Scarp*) o lotes personalizados fuera de Vanilla/SVE, los aldeanos y objetos no reconocidos se ignoran y se muestra un aviso si el Centro Cívico difiere de las variantes soportadas.

---

## 9. Mejoras futuras

- Enlace al video demo del proyecto.
- Soporte opcional para comparar varias granjas guardadas desde una misma sesión.

---

## 10. Licencia y aviso legal

Distribuido bajo licencia **ISC** (ver [LICENSE](LICENSE)).

*Stardew Valley* es propiedad de **ConcernedApe** y *Stardew Valley Expanded* es creado por **FlashShifter**. JunimoStats es un proyecto estudiantil y de aficionados sin relación oficial con ellos, y este repositorio no redistribuye archivos fuente del juego ni del mod.
