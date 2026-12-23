import Villager from '../models/Villager.js';
import { SEASONS, SOURCES } from '../models/Crop.js';

const MAX_LOVES_FILTER = 200; // hay 143 regalos distintos en el catalogo; tope de 200 evita queries gigantes
const ES_COLLATOR = new Intl.Collator('es'); // ordena acentos y Ñ en Node para no inutilizar los indices de MongoDB

function buildSourceFilter(isSve) {
  if (isSve) {
    return { $or: [{ source: { $in: ['vanilla', 'sve'] } }, { source: { $exists: false } }] };
  }
  return { source: { $ne: 'sve' } };
}

/**
 * Devuelve una copia limpia del aldeano sin `sveOverrides` y, cuando `isSve` es true,
 * aplica en servidor los overrides SVE (`canBeRomanced` y `extraLoves` deduplicados por `itemId`).
 */
export function applySveVillagerView(doc, isSve) {
  if (!doc) return doc;
  const { sveOverrides, ...clean } = doc;
  if (!isSve || !sveOverrides) {
    return clean;
  }

  if (typeof sveOverrides.canBeRomanced === 'boolean') {
    clean.canBeRomanced = sveOverrides.canBeRomanced;
  }

  if (Array.isArray(sveOverrides.extraLoves) && sveOverrides.extraLoves.length > 0) {
    const baseLoves = Array.isArray(clean.loves) ? clean.loves : [];
    const seen = new Set(baseLoves.map((gift) => String(gift.itemId)));
    const mergedLoves = [...baseLoves];
    for (const gift of sveOverrides.extraLoves) {
      const id = String(gift.itemId);
      if (!seen.has(id)) {
        seen.add(id);
        mergedLoves.push(gift);
      }
    }
    clean.loves = mergedLoves;
  }

  return clean;
}

export async function getVillagers(req, res) {
  try {
    const { season, loves, edition = 'vanilla' } = req.query || {};

    if (typeof edition !== 'string' || !SOURCES.includes(edition)) {
      return res
        .status(400)
        .json({ message: `edition debe ser una de: ${SOURCES.join(', ')}` });
    }
    const isSve = edition === 'sve';

    const filter = {};

    if (season !== undefined) {
      if (typeof season !== 'string' || !SEASONS.includes(season)) {
        return res
          .status(400)
          .json({ message: `season debe ser una de: ${SEASONS.join(', ')}` });
      }
      filter['birthday.season'] = season;
    }

    let itemIds = null;
    if (loves !== undefined) {
      // Express parsea ?loves=66&loves=395 como array; solo aceptamos un string separado por comas
      if (typeof loves !== 'string') {
        return res.status(400).json({ message: 'loves debe ser una lista de IDs separados por comas' });
      }

      itemIds = loves.split(',').map((id) => id.trim()).filter(Boolean);
      if (itemIds.length === 0 || itemIds.length > MAX_LOVES_FILTER) {
        return res
          .status(400)
          .json({ message: `loves necesita entre 1 y ${MAX_LOVES_FILTER} IDs separados por comas` });
      }
    }

    const sourceFilter = buildSourceFilter(isSve);
    if (isSve && itemIds) {
      filter.$and = [
        sourceFilter,
        {
          $or: [
            { 'loves.itemId': { $in: itemIds } },
            { 'sveOverrides.extraLoves.itemId': { $in: itemIds } },
          ],
        },
      ];
    } else {
      Object.assign(filter, sourceFilter);
      if (itemIds) {
        filter['loves.itemId'] = { $in: itemIds };
      }
    }

    const projection = isSve
      ? '-_id -createdAt -updatedAt -loveTags'
      : '-_id -createdAt -updatedAt -loveTags -sveOverrides';

    const villagers = await Villager.find(filter)
      .select(projection)
      .lean();
    const result = villagers
      .map((villager) => applySveVillagerView(villager, isSve))
      .sort((a, b) => ES_COLLATOR.compare(a.name?.es ?? '', b.name?.es ?? ''));
    res.json(result);
  } catch (error) {
    console.error('Error al obtener los aldeanos:', error);
    res.status(500).json({ message: 'Error al obtener los aldeanos' });
  }
}

export async function getVillagerByKey(req, res) {
  try {
    const { edition = 'vanilla' } = req.query || {};

    if (typeof edition !== 'string' || !SOURCES.includes(edition)) {
      return res
        .status(400)
        .json({ message: `edition debe ser una de: ${SOURCES.join(', ')}` });
    }
    const isSve = edition === 'sve';
    const projection = isSve
      ? '-_id -createdAt -updatedAt -loveTags'
      : '-_id -createdAt -updatedAt -loveTags -sveOverrides';

    const villager = await Villager.findOne({
      key: req.params.key,
      ...buildSourceFilter(isSve),
    })
      .select(projection)
      .lean();

    if (!villager) {
      return res.status(404).json({ message: 'Aldeano no encontrado' });
    }

    res.json(applySveVillagerView(villager, isSve));
  } catch (error) {
    console.error('Error al obtener el aldeano:', error);
    res.status(500).json({ message: 'Error al obtener el aldeano' });
  }
}