import Crop, { SEASONS, SOURCES } from '../models/Crop.js';

function buildSourceFilter(edition) {
  if (edition === 'vanilla') {
    return { source: { $ne: 'sve' } };
  }
  return { $or: [{ source: { $in: ['vanilla', 'sve'] } }, { source: { $exists: false } }] };
}

export async function getCrops(req, res) {
  try {
    const { season, edition = 'vanilla' } = req.query || {};

    if (typeof edition !== 'string' || !SOURCES.includes(edition)) {
      return res
        .status(400)
        .json({ message: `edition debe ser una de: ${SOURCES.join(', ')}` });
    }

    const filter = buildSourceFilter(edition);

    if (season !== undefined) {
      if (typeof season !== 'string' || !SEASONS.includes(season)) {
        return res
          .status(400)
          .json({ message: `season debe ser una de: ${SEASONS.join(', ')}` });
      }
      filter.seasons = season;
    }

    const crops = await Crop.find(filter)
      .select('-_id -createdAt -updatedAt')
      .sort({ 'name.en': 1 })
      .lean();
    res.json(crops);
  } catch (error) {
    console.error('Error al obtener los cultivos:', error);
    res.status(500).json({ message: 'Error al obtener los cultivos' });
  }
}

export async function getCropBySeedId(req, res) {
  try {
    const { edition = 'vanilla' } = req.query || {};

    if (typeof edition !== 'string' || !SOURCES.includes(edition)) {
      return res
        .status(400)
        .json({ message: `edition debe ser una de: ${SOURCES.join(', ')}` });
    }

    const crop = await Crop.findOne({
      seedId: req.params.seedId,
      ...buildSourceFilter(edition),
    })
      .select('-_id -createdAt -updatedAt')
      .lean();

    if (!crop) {
      return res.status(404).json({ message: 'Cultivo no encontrado' });
    }

    res.json(crop);
  } catch (error) {
    console.error('Error al obtener el cultivo:', error);
    res.status(500).json({ message: 'Error al obtener el cultivo' });
  }
}