import express from 'express';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import cropRoutes from './routes/cropRoutes.js';
import villagerRoutes from './routes/villagerRoutes.js';
import bundleRoutes from './routes/bundleRoutes.js';
import farmRoutes from './routes/farmRoutes.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.disable('x-powered-by');

const CONTENT_SECURITY_POLICY =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy', CONTENT_SECURITY_POLICY);
  next();
});
// el XML (~7 MB) nunca se sube, solo el JSON extraído de la partida
app.use(express.json({ limit: '512kb' }));
app.use(express.static(path.join(__dirname, 'public')));

let cachedConnection = null;
let cachedPromise = null;

mongoose.connection.on('disconnected', () => {
  cachedConnection = null;
});

// reutiliza la conexión en Vercel y cachea la promesa para no abrir dos en arranque frío
function waitForMongooseEvent(eventName, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const onSuccess = () => { cleanup(); resolve(); };
    const onError = (err) => { cleanup(); reject(err || new Error('Error de conexión con MongoDB')); };
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error(`Tiempo agotado esperando evento ${eventName} de MongoDB`));
    }, timeoutMs);
    const cleanup = () => {
      clearTimeout(timer);
      mongoose.connection.off(eventName, onSuccess);
      mongoose.connection.off('error', onError);
    };
    mongoose.connection.once(eventName, onSuccess);
    mongoose.connection.once('error', onError);
  });
}

async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    cachedConnection = mongoose;
    return cachedConnection;
  }
  if (!cachedPromise) {
    cachedPromise = (async () => {
      if (mongoose.connection.readyState === 2) {
        await waitForMongooseEvent('connected', 5000);
        if (mongoose.connection.readyState === 1) {
          cachedConnection = mongoose;
          return cachedConnection;
        }
      }
      if (mongoose.connection.readyState === 3) {
        await waitForMongooseEvent('disconnected', 5000).catch(() => {});
      }
      if (!process.env.MONGODB_URI) {
        throw new Error('Falta la variable de entorno MONGODB_URI');
      }
      const conn = await mongoose.connect(process.env.MONGODB_URI, {
        dbName: 'junimostats',
        serverSelectionTimeoutMS: 5000,
        maxPoolSize: 10,
        maxIdleTimeMS: 60000,
        bufferCommands: false,
      });
      cachedConnection = conn;
      return conn;
    })().finally(() => {
      cachedPromise = null;
    });
  }
  return cachedPromise;
}

// en Vercel no corre el bloque de app.listen, así que /api abre la conexión si está fría
app.use('/api', async (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    await connectDB();
    next();
  } catch (error) {
    console.error('Error al conectar a la base de datos:', error);
    res.status(500).json({
      ok: false,
      message: 'Error de conexión con MongoDB Atlas',
    });
  }
});

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    message: 'Servidor JunimoStats funcionando correctamente',
    dbEstado: mongoose.connection.readyState === 1 ? 'Conectado' : 'Desconectado',
  });
});

// catálogos estáticos de Stardew 1.6: solo cachea 2xx/304 para no envenenar el CDN con 400/404/500
const CATALOG_CACHE_CONTROL = 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800';
const setCatalogCache = (req, res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD') {
    const origWriteHead = res.writeHead.bind(res);
    res.writeHead = (statusCode, ...args) => {
      if ((statusCode >= 200 && statusCode < 300) || statusCode === 304) {
        res.setHeader('Cache-Control', CATALOG_CACHE_CONTROL);
      } else {
        res.setHeader('Cache-Control', 'no-store');
      }
      return origWriteHead(statusCode, ...args);
    };
  }
  next();
};

app.use('/api/crops', setCatalogCache, cropRoutes);
app.use('/api/villagers', setCatalogCache, villagerRoutes);
app.use('/api/bundles', setCatalogCache, bundleRoutes);
// no-store en /api/farms para que el navegador no guarde en caché el accessToken
app.use('/api/farms', farmRoutes);

// sin esto Express responde un 404 en HTML y fetch(...).json() falla
app.use('/api', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.status(404).json({ message: 'Ruta de API no encontrada' });
});

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  res.setHeader('Cache-Control', 'no-store');
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ message: 'JSON inválido en el cuerpo de la petición' });
  }
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ message: 'El cuerpo JSON supera el tamaño permitido' });
  }
  const rawStatus = err?.status ?? err?.statusCode;
  const status = Number.isInteger(rawStatus) && rawStatus >= 400 && rawStatus < 500 ? rawStatus : 500;
  if (status === 500) {
    console.error('Error no controlado:', err);
  }
  return res.status(status).json({
    message: status === 500 ? 'Error interno del servidor' : 'Petición inválida',
  });
});

// en Vercel no se llama app.listen; usa directo el export default app
if (process.env.NODE_ENV !== 'production') {
  connectDB()
    .then(() => {
      console.log('Conexión a la base de datos establecida correctamente');
      app.listen(PORT, () => {
        console.log(`Servidor JunimoStats escuchando en el puerto ${PORT}`);
      });
    })
    .catch((error) => {
      console.error('Error al conectar a la base de datos:', error);
    });
}


export default app;