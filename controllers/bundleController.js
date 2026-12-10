import Bundle, { ROOMS } from '../models/Bundle.js';

export async function getBundles(req, res) {
  try {
    const { room } = req.query;
    const filter = {};

    if (room !== undefined) {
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

export async function getBundleById(req, res) {
  try {
    // evita que Number(bundleId) reciba texto, decimales o negativos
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
