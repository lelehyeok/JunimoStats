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

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});
// el XML (~7 MB) nunca se sube, solo el JSON extraído de la partida
app.use(express.json({ limit: '512kb' }));
app.use(express.static(path.join(__dirname, 'public')));

let cachedConnection = null;
let cachedPromise = null;

// reutiliza la conexión en Vercel y cachea la promesa para no abrir dos en arranque frío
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

// en Vercel no corre el bloque de app.listen, así que /api abre la conexión si está fría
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

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    message: 'Servidor JunimoStats funcionando correctamente',
    dbEstado: mongoose.connection.readyState === 1 ? 'Conectado' : 'Desconectado',
  });
});

app.use('/api/crops', cropRoutes);
app.use('/api/villagers', villagerRoutes);
app.use('/api/bundles', bundleRoutes);
// no-store en /api/farms para que el navegador no guarde en caché el accessToken
app.use('/api/farms', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
}, farmRoutes);

// sin esto Express responde un 404 en HTML y fetch(...).json() falla
app.use('/api', (req, res) => {
  res.status(404).json({ message: 'Ruta de API no encontrada' });
});

app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ message: 'JSON inválido en el cuerpo de la petición' });
  }
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ message: 'El cuerpo JSON supera el tamaño permitido' });
  }
  next(err);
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