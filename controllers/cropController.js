import Crop, { SEASONS } from '../models/Crop.js';

export async function getCrops(req, res) {
  try {
    const { season } = req.query;
    const filter = {};

    if (season !== undefined) {
      if (!SEASONS.includes(season)) {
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
    const crop = await Crop.findOne({ seedId: req.params.seedId })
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