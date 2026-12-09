# JunimoStats — Analítica y apoyo a decisiones para Stardew Valley 1.6

**Proyecto Final · Bases de Datos NoSQL**  
Instituto Tecnológico de Tepic

| Integrante | Usuario de GitHub |
|---|---|
| Lilith Moreno Haro | [@lelehyeok](https://github.com/lelehyeok) |
| Valeria Cervantes Pérez | [@vlcrvnts](https://github.com/vlcrvnts) |
| Dessiré Saucedo Dóminguez | [@dsaucedod](https://github.com/dsaucedod) |

- **Despliegue en producción:** https://junimo-stats.vercel.app
- **Video demo:** `[PENDIENTE: enlace al video demo]`

---

## 1. Descripción

**JunimoStats** es una aplicación web de analítica y toma de decisiones para **Stardew Valley (v1.6)**. Permite simular escenarios en modo libre o analizar una partida real para planear siembras rentables, gestionar regalos y amistades, y dar seguimiento al Centro Cívico desde una sola interfaz basada en datos oficiales del juego.

La aplicación se organiza en cuatro módulos principales:

- **Resumen:** panel general con indicadores clave (mejor cultivo por ganancia diaria hoy, próximo cumpleaños y avance global del Centro Cívico), gráfica de dispersión de rentabilidad, alertas de ítems urgentes de la estación y vista rápida del cofre de regalos.
- **Economía y Cultivos:** simulador por estación con cálculo de ganancia neta por día, punto de no retorno (último día útil para sembrar), barra de comparación entre inversión total y fondos disponibles, cultivos multi-estación, procesamiento (venta cruda, barril o tarro de conservas), fertilizantes aceleradores y profesiones de Agricultura.
- **Relaciones:** buscador inverso de regalos vinculado a los cofres de la partida, red de gustos compartidos entre aldeanos, avisos de cumpleaños del día y calculadora de corazones (respetando topes por estado de relación, puntos exactos de la partida, multiplicador de cumpleaños ×8 y bono de *Amistad 101*).
- **Centro Cívico:** progreso por sala y recompensa desbloqueable, filtro por estación o pendientes, cruce automático con cofres y fondos, árbol de dependencias paso a paso para cada ítem y desbloqueo de la tarjeta **Cine** (*El extraviado*) al alcanzar el 100 %.

![Captura de la pestaña Resumen](docs/img/resumen.png)

---

## 2. Arquitectura y tecnologías

```mermaid
flowchart LR
    XML[Archivo de partida XML<br/>solo en el navegador] -- "DOMParser (local)" --> UI[Interfaz web<br/>HTML + CSS + JS puro]
    UI -- "fetch / JSON" --> API[Servidor Express 5<br/>routes → controllers → models]
    API -- Mongoose 9 --> DB[(MongoDB Atlas<br/>db: junimostats)]
    DATA[JSON oficiales en data/<br/>desempaquetados localmente] -- "scripts/seed*.js" --> DB
```

- **Frontend (`public/`):** HTML5, CSS3 y JavaScript clásico sin frameworks ni empaquetadores (`app.js`). Dibuja la gráfica de rentabilidad en `<canvas>` y lee los archivos de partida directamente en el navegador con `DOMParser`, de modo que **el XML original nunca se envía ni se almacena en el servidor**.
- **Backend (`server.js`, `routes/`, `controllers/`, `models/`):** Node.js con ES Modules (`"type": "module"`), Express 5 y Mongoose 9. Gestiona una conexión en caché con reconexión automática pensada para ejecución serverless y responde siempre en JSON (incluidos errores `400` y `404` bajo `/api`).
- **Base de datos:** MongoDB Atlas (`dbName: "junimostats"`), configurada mediante la variable de entorno `MONGODB_URI`.
- **Despliegue:** Vercel (Express sin configuración extra exportando `app` desde `server.js` y sirviendo archivos estáticos desde `public/`).

---

## 3. Diseño de la base de datos

```mermaid
erDiagram
    CROPS {
        string seedId PK
        object name
        string harvestItemId
        number basePrice
        number seedPrice
        array seasons
        number growthDays
        number regrowDays
    }
    VILLAGERS {
        string key PK
        object name
        object birthday
        string socialTab
        bool canBeRomanced
        array loves
    }
    BUNDLES {
        number bundleId PK
        string key
        string room
        object name
        object reward
        number minRequired
        number goldCost
        array items
    }
    FARMS {
        string accessToken PK
        string ownerId
        string gameId
        string farmName
        string season
        number day
        string weather
        number money
        bool hasFriendshipBook
        array friendship
        object communityCenter
        array availableItems
        object simulations
    }

    FARMS }o..o{ CROPS : "referencia seedId en simulations"
    FARMS }o..o{ VILLAGERS : "referencia key en friendship"
    FARMS }o..o{ BUNDLES : "referencia bundleId en communityCenter"
```

**Decisiones de diseño**

- **Catálogos de solo lectura vs. estado del jugador:** `crops` (50 documentos), `villagers` (34 documentos) y `bundles` (31 documentos) son catálogos oficiales cargados desde scripts *seed*. La única colección con escritura de usuarios es `farms`.
- **Documentos desnormalizados:** cada catálogo incluye nombres bilingües `{ en, es }` y los subdocumentos necesarios (`loves`, `reward`, `items`) con `{ _id: false }` para evitar consultas encadenadas.
- **Claves naturales del juego:** las colecciones se relacionan por los identificadores oficiales de Stardew Valley (`seedId`, `itemId`, `key` del aldeano y `bundleId`), no por `ObjectId`.
- **Sin datos derivados ni XML crudo:** métricas como ganancia diaria, corazones o próximo cumpleaños se calculan en el cliente; en `farms` solo se persiste el estado mínimo validado por esquema.
- **Validaciones e índices:** `enum` para estaciones, climas, profesiones, salas y calidades (`0`, `1`, `2`, `4`); índices únicos en `seedId`, `key`, `bundleId` y `accessToken`; índices de consulta en `seasons`, `loves.itemId`, `birthday`, `room` y `{ ownerId, gameId }`; ordenamiento de aldeanos con colación en español (`locale: "es"`).
- **Acceso anónimo por token:** cada granja guardada genera un `accessToken` aleatorio de 48 caracteres hexadecimales (y deja `ownerId: null` preparado para futuras cuentas).

---

## 4. Estructura del proyecto

```text
JunimoStats/
├── server.js                  # Punto de entrada Express, conexión a Atlas, montaje de /api y exportación para Vercel
├── package.json               # Configuración ES Modules, scripts (start, dev) y dependencias
├── .env.example               # Plantilla de variables de entorno sin secretos
├── .gitignore                 # Excluye node_modules/, .env, data/ y archivos locales
├── LICENSE                    # Licencia ISC del proyecto
├── models/                    # Esquemas Mongoose: Crop.js, Villager.js, Bundle.js y Farm.js
├── controllers/               # Lógica de validación y consulta para crops, villagers, bundles y farms
├── routes/                    # Enrutadores Express montados bajo /api/*
├── scripts/                   # Seeds idempotentes (seedCrops.js, seedVillagers.js, seedBundles.js) y capa editorial (bundleEditorial.js)
├── data/                      # (Ignorada en git) Archivos .json desempaquetados del juego para correr los seeds
└── public/                    # Frontend estático servido en local y en Vercel
    ├── index.html             # Estructura de las 4 pestañas, HUD y modal de ayuda
    ├── css/styles.css         # Temas estacionales, diseño pixel-wood y reglas responsivas
    ├── js/app.js              # Consumo de API, parseo XML de partidas, cálculos y renders
    └── assets/img/            # Íconos de pestañas, sprite del Junimo e íconos de habilidades
```

---

## 5. Funcionalidades e importación de partida

| Módulo | Funciones principales | Reglas verificadas de Stardew Valley 1.6 |
|---|---|---|
| **Resumen** | 3 KPIs dinámicos, gráfica de dispersión en Canvas, lista *Peligro Estacional* con botón *Deshacer* y vista rápida de regalos | Resalta cumpleaños del día en HUD/KPI y oculta ítems de lotes ya completados |
| **Economía y Cultivos** | Simulador por estación, barra Fondos vs. Inversión, selector de procesamiento y fertilizante | Truncamientos enteros (`Math.floor`), excepciones de Barril (Trigo, Lúpulo, Café), cultivos multi-estación y apilamiento de Speed-Gro + Agricultor |
| **Relaciones** | Buscador inverso con autocompletado, red de gustos compartidos y calculadora de corazones | Topes por relación (`8/10/14`), puntos enteros por calidad, cumpleaños (×8 solo en su día) y libro *Amistad 101* (+10 %) |
| **Centro Cívico** | Barras por recompensa, filtros, insignia `En cofres`/`Te alcanza`, árbol de dependencias y 7.ª tarjeta *Cine* al 100 % | Respeta `minRequired`, bloquea ítems ya entregados en el XML y separa *El extraviado* (`bundleId: 36`) |

![Captura de la pestaña Economía](docs/img/economia.png)
![Captura de la pestaña Relaciones](docs/img/relaciones.png)
![Captura de la pestaña Centro Cívico](docs/img/centro-civico.png)

### Cómo importar una partida guardada

1. En Windows, las partidas de Stardew Valley se guardan en:
   ```text
   %appdata%\StardewValley\Saves
   ```
   *(La propia app incluye el modal **¿Dónde está mi partida?** con botón para copiar esta ruta.)*
2. Entra a la carpeta de tu granja (por ejemplo `MiGranja_123456789`) y selecciona el archivo principal que se llama igual que la carpeta, **sin extensión** (no elijas `SaveGameInfo`).
3. El navegador lee el XML localmente con `DOMParser` y extrae únicamente los datos necesarios (nombre de granja, fondos, fecha, clima, profesiones, niveles de habilidad, amistades, *Amistad 101*, progreso del Centro Cívico e ítems vanilla de cofres y nevera).
4. Los campos provenientes de la partida quedan bloqueados para evitar incoherencias y el resumen se sincroniza en `/api/farms` mediante un `accessToken` guardado en `localStorage`. En cualquier momento puedes volver al modo libre pulsando **Quitar partida** (lo cual también elimina el registro en Atlas).

---

## 6. Requisitos previos, instalación y datos del juego

### Requisitos previos

- **Node.js `>= 20.19.0`** (requerido por `mongoose 9` y `mongodb 7`; probado con Node.js 24.18.0) y `npm`.
- Una cuenta y clúster en **MongoDB Atlas** con la cadena de conexión.
- *(Solo si vas a regenerar los catálogos en Atlas)* Copia legal de **Stardew Valley 1.6** y **StardewXnbHack** para desempaquetar los archivos `.json` oficiales.

### Instalación

1. Clona el repositorio e instala dependencias:
   ```bash
   git clone https://github.com/lelehyeok/JunimoStats.git
   cd JunimoStats
   npm install
   ```
2. Crea el archivo `.env` en la raíz a partir de `.env.example`:
   ```env
   MONGODB_URI=mongodb+srv://<usuario>:<contraseña>@<cluster>.mongodb.net/?retryWrites=true&w=majority
   PORT=3000
   ```
   *(No es necesario incluir el nombre de la base de datos en la URI: `server.js` y los seeds fijan `dbName: "junimostats"`.)*

### Preparar los datos del juego (`data/`) y ejecutar los seeds

La carpeta `data/` está excluida en `.gitignore` y **no se sube al repositorio** porque contiene archivos de datos extraídos directamente del juego original. Para poblar o actualizar las colecciones de catálogos en tu propio MongoDB Atlas:

1. Desempaqueta el contenido del juego con **StardewXnbHack** (`Content (unpacked)`) y copia en `data/` estos **13 archivos `.json`** con sus nombres exactos:

   | Seed | Archivos requeridos en `data/` | Colección destino |
   |---|---|---|
   | `scripts/seedCrops.js` | `Crops.json`, `Objects.json`, `Objects.es-ES.json`, `Shops.json` | `crops` (50 docs) |
   | `scripts/seedVillagers.js` | `Characters.json`, `NPCGiftTastes.json`, `Objects.json`, `Objects.es-ES.json`, `NPCNames.json`, `NPCNames.es-ES.json` | `villagers` (34 docs) |
   | `scripts/seedBundles.js` | `Bundles.json`, `Bundles.es-ES.json`, `Objects.json`, `Objects.es-ES.json`, `BigCraftables.json`, `BigCraftables.es-ES.json`, `Fish.json`, `Crops.json` *(más `scripts/bundleEditorial.js`)* | `bundles` (31 docs) |

2. Valida primero cada catálogo sin escribir en Atlas usando `--dry-run`:
   ```bash
   node scripts/seedCrops.js --dry-run
   node scripts/seedVillagers.js --dry-run
   node scripts/seedBundles.js --dry-run
   ```
3. Si las validaciones terminan sin errores, inserta los catálogos en MongoDB Atlas:
   ```bash
   node scripts/seedCrops.js
   node scripts/seedVillagers.js
   node scripts/seedBundles.js
   ```

> **Propuesta opcional (no implementada todavía en `package.json`):** si en el futuro deseas acortar estos comandos, podrías agregar scripts como `"seed:crops"`, `"seed:villagers"` y `"seed:bundles"` en `package.json`.

---

## 7. Ejecución local y despliegue en Vercel

### En local

- Modo desarrollo (con recarga automática vía `nodemon`):
  ```bash
  npm run dev
  ```
- Modo estándar:
  ```bash
  npm start
  ```
Abre `http://localhost:3000` en tu navegador. Puedes comprobar la conexión a Atlas en `http://localhost:3000/api/health`.

### Despliegue en Vercel

1. Importa el repositorio de GitHub en **Vercel**. No se requiere configuración extra de build: `server.js` exporta `app` por defecto, no llama a `app.listen` cuando `NODE_ENV === "production"` y Vercel sirve `public/` de forma estática.
2. En **Project Settings → Environment Variables**, agrega `MONGODB_URI` con tu cadena de conexión de MongoDB Atlas (el archivo `.env` nunca se despliega).
3. En **MongoDB Atlas → Network Access**, permite el acceso desde las IPs serverless de Vercel (habitualmente `0.0.0.0/0` junto con un usuario de base de datos con contraseña fuerte y permisos limitados a `junimostats`).
4. Verifica el despliegue entrando a `/api/health`.

---

## 8. Endpoints de la API

Todas las rutas bajo `/api` devuelven JSON directo (sin envoltorio adicional) y responden errores con `{ "message": "..." }` (`400` por parámetros o JSON inválido, `404` si no existe el recurso o ruta, `500` por error interno).

| Método | Ruta | Parámetros | Respuesta exitosa |
|---|---|---|---|
| `GET` | `/api/health` | — | `200` estado del servidor y de MongoDB (`Conectado` / `Desconectado`) |
| `GET` | `/api/crops` | `?season=spring\|summer\|fall\|winter` (opcional) | `200` arreglo de cultivos ordenados por `name.en` |
| `GET` | `/api/crops/:seedId` | `seedId` (ej. `472`, `CarrotSeeds`) | `200` documento del cultivo |
| `GET` | `/api/villagers` | `?season=...` y/o `?loves=id1,id2` (1–200 IDs, opcionales) | `200` arreglo de aldeanos ordenados por `name.es` (colación `es`) |
| `GET` | `/api/villagers/:key` | `key` del juego (ej. `Abigail`, `Wizard`) | `200` documento del aldeano |
| `GET` | `/api/bundles` | `?room=Pantry\|Crafts Room\|Fish Tank\|Boiler Room\|Vault\|Bulletin Board\|Abandoned Joja Mart` (opcional) | `200` arreglo de lotes ordenados por `bundleId` |
| `GET` | `/api/bundles/:bundleId` | `bundleId` entero (ej. `17`) | `200` documento del lote |
| `POST` | `/api/farms` | Cuerpo JSON con campos permitidos de la granja | `201` granja creada con su `accessToken` |
| `GET` | `/api/farms/:accessToken` | `accessToken` hexadecimal de 48 caracteres | `200` documento de la granja guardada |
| `PUT` | `/api/farms/:accessToken` | `accessToken` + campos permitidos en JSON | `200` documento actualizado |
| `DELETE` | `/api/farms/:accessToken` | `accessToken` | `200` `{ "deleted": true, "accessToken": "..." }` |

---

## 9. Alcance y limitaciones

- **Solo contenido vanilla (Stardew Valley 1.6):** aldeanos, objetos de cofres e ingredientes adicionales introducidos por mods (como *Stardew Valley Expanded*) se ignoran al importar la partida. Si el `<bundleData>` del archivo difiere de los lotes estándar, la pestaña *Centro Cívico* muestra un aviso discreto.
- **Cultivos comprables con oro:** el simulador de Economía lista los cultivos cuya semilla se compra con oro; las semillas exclusivas de trueque o recolección se omiten de la inversión en oro.
- **Privacidad de partida:** el archivo XML se procesa únicamente en memoria dentro del navegador y no se transfiere al servidor.

---

## 10. Pendientes

`[PENDIENTE]`

---

## 11. Licencia, créditos y aviso legal

- **Licencia:** este proyecto se distribuye bajo la licencia **ISC** (ver [LICENSE](LICENSE)).
- **Aviso legal:** *Stardew Valley*, sus personajes, nombres, mecánicas y recursos visuales son propiedad de **ConcernedApe**. JunimoStats es un proyecto académico y de aficionados sin afiliación ni respaldo oficial, y este repositorio no incluye ni redistribuye los archivos de datos del juego.
