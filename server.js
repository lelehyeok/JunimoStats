// =============================================================================
// server.js — Servidor Express y conexión a MongoDB Atlas (local y Vercel)
// =============================================================================
import express from 'express';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import cropRoutes from './routes/cropRoutes.js';
import villagerRoutes from './routes/villagerRoutes.js';
import bundleRoutes from './routes/bundleRoutes.js';
import farmRoutes from './routes/farmRoutes.js';

// Carga las variables de entorno desde .env (MONGODB_URI, PORT)
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Oculta la cabecera X-Powered-By para no exponer Express ni su versión
app.disable('x-powered-by');

// Middlewares globales: cabeceras básicas de seguridad, parseo JSON acotado y archivos estáticos
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});
app.use(express.json({ limit: '512kb' }));
app.use(express.static(path.join(__dirname, 'public')));

let cachedConnection = null;
let cachedPromise = null;

// Reconecta si MongoDB cerró la conexión inactiva y evita múltiples conexiones simultáneas en arranque frío.
async function connectDB() {
  if (cachedConnection && mongoose.connection.readyState === 1) {
    return cachedConnection;
  }
  if (!cachedPromise) {
    cachedPromise = mongoose
      .connect(process.env.MONGODB_URI, {
        dbName: 'junimostats',
        serverSelectionTimeoutMS: 5000,
      })
      .then((conn) => {
        cachedConnection = conn;
        return conn;
      })
      .finally(() => {
        cachedPromise = null;
      });
  }
  return cachedPromise;
}

// Garantiza conexión activa a MongoDB Atlas antes de atender cualquier ruta /api
app.use('/api', async (req, res, next) => {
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

// Endpoint de verificación de salud del servidor y estado de MongoDB
app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    message: 'Servidor JunimoStats funcionando correctamente',
    dbEstado: mongoose.connection.readyState === 1 ? 'Conectado' : 'Desconectado',
  });
});

// Montaje de rutas REST de catálogos y partidas guardadas
app.use('/api/crops', cropRoutes);
app.use('/api/villagers', villagerRoutes);
app.use('/api/bundles', bundleRoutes);
// Evita que navegadores o proxies almacenen en caché respuestas que incluyen el accessToken
app.use('/api/farms', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
}, farmRoutes);

// Devuelve JSON en vez de HTML si se consulta una ruta /api inexistente o llega un JSON malformado.
app.use('/api', (req, res) => {
  res.status(404).json({ message: 'Ruta de API no encontrada' });
});

// Middleware de manejo de errores para JSON malformado o cuerpos que exceden el límite
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ message: 'JSON inválido en el cuerpo de la petición' });
  }
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ message: 'El cuerpo JSON supera el tamaño permitido' });
  }
  next(err);
});

// En local inicia el servidor HTTP; en Vercel se exporta la app como función serverless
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