import Bundle, { ROOMS } from '../models/Bundle.js';

// GET /api/bundles                  -> todos los bundles
// GET /api/bundles?room=Fish%20Tank -> solo los de esa sala
export async function getBundles(req, res) {
  try {
    const { room } = req.query;
    const filter = {};

    if (room !== undefined) {
      // Solo se aceptan las salas conocidas; cualquier otra cosa es un pedido mal hecho.
      if (typeof room !== 'string' || !ROOMS.includes(room)) {
        return res.status(400).json({ message: `room debe ser una de: ${ROOMS.join(', ')}` });
      }
      filter.room = room;
    }

    const bundles = await Bundle.find(filter)
      .select('-_id -createdAt -updatedAt')
      .sort({ bundleId: 1 })
      .lean();
    res.json(bundles);
  } catch (error) {
    console.error('Error al obtener los bundles:', error);
    res.status(500).json({ message: 'Error al obtener los bundles' });
  }
}

// GET /api/bundles/:bundleId -> un bundle por su numero (ej. /api/bundles/17)
export async function getBundleById(req, res) {
  try {
    // El numero debe ser un entero; asi nunca llega texto raro a la consulta.
    if (!/^\d+$/.test(req.params.bundleId)) {
      return res.status(400).json({ message: 'bundleId debe ser un numero entero' });
    }

    const bundle = await Bundle.findOne({ bundleId: Number(req.params.bundleId) })
      .select('-_id -createdAt -updatedAt')
      .lean();

    if (!bundle) {
      return res.status(404).json({ message: 'Bundle no encontrado' });
    }

    res.json(bundle);
  } catch (error) {
    console.error('Error al obtener el bundle:', error);
    res.status(500).json({ message: 'Error al obtener el bundle' });
  }
}
