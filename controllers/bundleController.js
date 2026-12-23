import Bundle, { ROOMS, BUNDLE_EDITIONS } from '../models/Bundle.js';

function buildEditionFilter(edition) {
  if (edition === 'vanilla') {
    return { $or: [{ edition: 'vanilla' }, { edition: { $exists: false } }] };
  }
  return { edition };
}

export async function getBundles(req, res) {
  try {
    const { room, edition = 'vanilla' } = req.query || {};

    if (typeof edition !== 'string' || !BUNDLE_EDITIONS.includes(edition)) {
      return res
        .status(400)
        .json({ message: `edition debe ser una de: ${BUNDLE_EDITIONS.join(', ')}` });
    }

    const filter = buildEditionFilter(edition);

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
    const { edition = 'vanilla' } = req.query || {};

    if (typeof edition !== 'string' || !BUNDLE_EDITIONS.includes(edition)) {
      return res
        .status(400)
        .json({ message: `edition debe ser una de: ${BUNDLE_EDITIONS.join(', ')}` });
    }

    const rawId = req.params.bundleId;
    // evita texto, decimales, negativos, ceros a la izquierda ("001") e Infinity
    if (!/^(0|[1-9]\d*)$/.test(rawId)) {
      return res.status(400).json({ message: 'bundleId debe ser un numero entero' });
    }
    const bundleId = Number(rawId);
    if (!Number.isSafeInteger(bundleId)) {
      return res.status(400).json({ message: 'bundleId debe ser un numero entero' });
    }

    const bundle = await Bundle.findOne({
      bundleId,
      ...buildEditionFilter(edition),
    })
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
