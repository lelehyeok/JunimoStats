import Villager from '../models/Villager.js';
import { SEASONS } from '../models/Crop.js';

const MAX_LOVES_FILTER = 200; // hay 143 regalos distintos; mas que eso es un pedido raro

// GET /api/villagers                     -> los 34 aldeanos
// GET /api/villagers?season=fall         -> los que cumplen anos en esa estacion
// GET /api/villagers?loves=66,395        -> los que aman al menos uno de esos IDs de objeto
export async function getVillagers(req, res) {
  try {
    const { season, loves } = req.query;
    const filter = {};

    if (season !== undefined) {
      if (!SEASONS.includes(season)) {
        return res
          .status(400)
          .json({ message: `season debe ser una de: ${SEASONS.join(', ')}` });
      }
      filter['birthday.season'] = season;
    }

    if (loves !== undefined) {
      // Debe llegar como un solo texto con IDs separados por comas ("66,395").
      // Si llega repetido o como objeto, no es un texto y se rechaza.
      if (typeof loves !== 'string') {
        return res.status(400).json({ message: 'loves debe ser una lista de IDs separados por comas' });
      }

      const itemIds = loves.split(',').map((id) => id.trim()).filter(Boolean);
      if (itemIds.length === 0 || itemIds.length > MAX_LOVES_FILTER) {
        return res
          .status(400)
          .json({ message: `loves necesita entre 1 y ${MAX_LOVES_FILTER} IDs separados por comas` });
      }
      filter['loves.itemId'] = { $in: itemIds }; // "alguno de estos IDs"
    }

    const villagers = await Villager.find(filter)
      .select('-_id -createdAt -updatedAt -loveTags')
      .sort({ 'name.es': 1 })
      .collation({ locale: 'es' }) // ordena con las reglas del espanol (Ñ, acentos)
      .lean();
    res.json(villagers);
  } catch (error) {
    console.error('Error al obtener los aldeanos:', error);
    res.status(500).json({ message: 'Error al obtener los aldeanos' });
  }
}

// GET /api/villagers/:key -> un aldeano por su clave del juego (ej. /api/villagers/Abigail)
export async function getVillagerByKey(req, res) {
  try {
    const villager = await Villager.findOne({ key: req.params.key })
      .select('-_id -createdAt -updatedAt -loveTags')
      .lean();

    if (!villager) {
      return res.status(404).json({ message: 'Aldeano no encontrado' });
    }

    res.json(villager);
  } catch (error) {
    console.error('Error al obtener el aldeano:', error);
    res.status(500).json({ message: 'Error al obtener el aldeano' });
  }
}