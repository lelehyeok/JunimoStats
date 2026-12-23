import crypto from 'node:crypto';
import Farm from '../models/Farm.js';

const ACCESS_TOKEN_PATTERN = /^[a-f0-9]{48}$/;

// lista blanca: bloquea que el cliente inyecte ownerId o cambie accessToken
const ALLOWED_FIELDS = [
  'gameId',
  'farmName',
  'playerName',
  'gameVersion',
  'season',
  'day',
  'year',
  'weather',
  'money',
  'professions',
  'skillLevels',
  'friendship',
  'communityCenter',
  'availableItems',
  'chestItems',
  'modsDetected',
  'edition',
  'bundleVariant',
  'hasFriendshipBook',
  'simulations',
];

// rutas que el esquema permite explicitamente en null; cualquier otro null (incluso en arreglos) se rechaza
const NULLABLE_PATHS = new Set(['gameId', 'gameVersion', 'chestItems', 'friendship[].status']);

// campos de Farm que deben llegar como Array para evitar que Mongoose envuelva escalares solos
const ARRAY_PATHS = new Set([
  'professions',
  'friendship',
  'availableItems',
  'chestItems',
  'communityCenter.areasComplete',
  'communityCenter.bundles',
  'communityCenter.bundles[].itemsDone',
  'communityCenter.bundles[].itemsLocked',
  'simulations.cropsBySeason.spring',
  'simulations.cropsBySeason.summer',
  'simulations.cropsBySeason.fall',
  'simulations.cropsBySeason.winter',
]);

// rutas numericas y booleanas que deben llegar con tipo JSON estricto (evita coerciones como "" -> null, "   " -> 0, true -> 1, "true" -> true)
const NUMERIC_PATHS = new Set([
  'day',
  'year',
  'money',
  'skillLevels.farming',
  'skillLevels.mining',
  'skillLevels.foraging',
  'skillLevels.fishing',
  'skillLevels.combat',
  'friendship[].points',
  'communityCenter.bundles[].bundleId',
  'availableItems[].quality',
  'availableItems[].quantity',
  'simulations.cropsBySeason.spring[].qty',
  'simulations.cropsBySeason.summer[].qty',
  'simulations.cropsBySeason.fall[].qty',
  'simulations.cropsBySeason.winter[].qty',
]);

const BOOLEAN_PATHS = new Set([
  'modsDetected',
  'hasFriendshipBook',
  'communityCenter.areasComplete[]',
  'communityCenter.bundles[].itemsDone[]',
  'communityCenter.bundles[].itemsLocked[]',
]);

// profundidad maxima legitima de Farm es 5 (simulations.cropsBySeason.<estacion>[i].seedId); 8 deja margen sin riesgo de stack overflow
const MAX_PAYLOAD_DEPTH = 8;

// contenedores planos de Farm: en PUT se aplanan con dot-notation para no pisar campos hermanos
const NESTED_CONTAINER_SCHEMAS = {
  skillLevels: ['farming', 'mining', 'foraging', 'fishing', 'combat'],
  communityCenter: ['areasComplete', 'bundles'],
  simulations: {
    processType: true,
    fertilizer: true,
    cropsBySeason: ['spring', 'summer', 'fall', 'winter'],
  },
};

function isPlainObject(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function flattenNestedObject(value, schema, prefix, target) {
  if (!isPlainObject(value)) return false;
  for (const key of Object.keys(value)) {
    const val = value[key];
    if (val === undefined) continue;
    if (val === null) return false;
    if (Array.isArray(schema)) {
      if (!schema.includes(key)) return false;
      target[`${prefix}.${key}`] = val;
    } else {
      if (!Object.hasOwn(schema, key)) return false;
      if (schema[key] === true) {
        target[`${prefix}.${key}`] = val;
      } else if (!flattenNestedObject(val, schema[key], `${prefix}.${key}`, target)) {
        return false;
      }
    }
  }
  return true;
}

function isValidToken(token) {
  return typeof token === 'string' && ACCESS_TOKEN_PATTERN.test(token);
}

function pickFarmFields(body) {
  if (!isPlainObject(body)) return null;
  const data = {};
  for (const field of ALLOWED_FIELDS) {
    if (body[field] !== undefined) data[field] = body[field];
  }
  return data;
}

// recorrido iterativo: rechaza profundidad >8, nulls no permitidos, escalares en arrays y tipos JSON no numericos/booleanos
function hasInvalidPayloadStructure(data) {
  const stack = [{ value: data, fieldPath: '', depth: 0 }];
  while (stack.length > 0) {
    const { value, fieldPath, depth } = stack.pop();
    if (depth > MAX_PAYLOAD_DEPTH) return true;
    if (value === null) {
      if (!NULLABLE_PATHS.has(fieldPath)) return true;
      continue;
    }
    if (ARRAY_PATHS.has(fieldPath) && !Array.isArray(value)) {
      return true;
    }
    if (NUMERIC_PATHS.has(fieldPath) && (typeof value !== 'number' || !Number.isFinite(value))) {
      return true;
    }
    if (BOOLEAN_PATHS.has(fieldPath) && typeof value !== 'boolean') {
      return true;
    }
    if (Array.isArray(value)) {
      const itemPath = `${fieldPath}[]`;
      for (let i = 0; i < value.length; i += 1) {
        const item = value[i];
        if (item === undefined) continue;
        stack.push({ value: item, fieldPath: itemPath, depth: depth + 1 });
      }
      continue;
    }
    if (isPlainObject(value)) {
      for (const [k, v] of Object.entries(value)) {
        if (v === undefined) continue;
        stack.push({
          value: v,
          fieldPath: fieldPath ? `${fieldPath}.${k}` : k,
          depth: depth + 1,
        });
      }
    }
  }
  return false;
}

function validateNestedContainers(data) {
  for (const [field, schema] of Object.entries(NESTED_CONTAINER_SCHEMAS)) {
    if (data[field] === undefined) continue;
    if (!flattenNestedObject(data[field], schema, field, {})) return false;
  }
  return true;
}

function buildUpdateSet(body) {
  const picked = pickFarmFields(body);
  if (!picked) return { error: 'El cuerpo debe ser un objeto JSON valido' };
  if (hasInvalidPayloadStructure(picked)) return { error: 'Datos de granja inválidos' };
  const updates = {};
  for (const [field, value] of Object.entries(picked)) {
    if (Object.hasOwn(NESTED_CONTAINER_SCHEMAS, field)) {
      if (!flattenNestedObject(value, NESTED_CONTAINER_SCHEMAS[field], field, updates)) {
        return { error: 'Datos de granja inválidos' };
      }
    } else {
      updates[field] = value;
    }
  }
  return { updates };
}

export async function createFarm(req, res) {
  try {
    const data = pickFarmFields(req.body);
    if (!data) {
      return res.status(400).json({ message: 'El cuerpo debe ser un objeto JSON valido' });
    }
    if (hasInvalidPayloadStructure(data) || !validateNestedContainers(data)) {
      return res.status(400).json({ message: 'Datos de granja inválidos' });
    }

    const accessToken = crypto.randomBytes(24).toString('hex');
    const farm = new Farm({ ...data, ownerId: null, accessToken });
    const saved = await farm.save();
    // save() devuelve el doc completo; se quitan _id y ownerId para igualar GET y PUT
    const { _id, ownerId, ...publicFarm } = saved.toObject();

    res.status(201).json(publicFarm);
  } catch (error) {
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      console.error('Validación rechazada al crear granja:', error.message);
      return res.status(400).json({ message: 'Datos de granja inválidos' });
    }
    console.error('Error al crear la granja:', error);
    res.status(500).json({ message: 'Error al crear la granja' });
  }
}

export async function getFarmByToken(req, res) {
  try {
    const { accessToken } = req.params;
    if (!isValidToken(accessToken)) {
      return res.status(400).json({ message: 'Token de granja invalido' });
    }

    const farm = await Farm.findOne({ accessToken })
      .select('-_id -ownerId')
      .lean();
    if (!farm) {
      return res.status(404).json({ message: 'Granja no encontrada' });
    }

    res.json(farm);
  } catch (error) {
    console.error('Error al obtener la granja:', error);
    res.status(500).json({ message: 'Error al obtener la granja' });
  }
}

export async function updateFarmByToken(req, res) {
  try {
    const { accessToken } = req.params;
    if (!isValidToken(accessToken)) {
      return res.status(400).json({ message: 'Token de granja invalido' });
    }

    const { updates, error: buildError } = buildUpdateSet(req.body);
    if (buildError) {
      return res.status(400).json({ message: buildError });
    }
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: 'Debes enviar al menos un campo valido para actualizar' });
    }

    const updated = await Farm.findOneAndUpdate(
      { accessToken },
      { $set: updates },
      // findOneAndUpdate no corre validadores del esquema por defecto
      { returnDocument: 'after', runValidators: true }
    )
      .select('-_id -ownerId')
      .lean();

    if (!updated) {
      return res.status(404).json({ message: 'Granja no encontrada' });
    }

    res.json(updated);
  } catch (error) {
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      console.error('Validación rechazada al actualizar granja:', error.message);
      return res.status(400).json({ message: 'Datos de granja inválidos' });
    }
    console.error('Error al actualizar la granja:', error);
    res.status(500).json({ message: 'Error al actualizar la granja' });
  }
}

export async function deleteFarmByToken(req, res) {
  try {
    const { accessToken } = req.params;
    if (!isValidToken(accessToken)) {
      return res.status(400).json({ message: 'Token de granja invalido' });
    }

    const deleted = await Farm.findOneAndDelete({ accessToken }).select('_id').lean();
    if (!deleted) {
      return res.status(404).json({ message: 'Granja no encontrada' });
    }

    res.json({ deleted: true, accessToken });
  } catch (error) {
    console.error('Error al eliminar la granja:', error);
    res.status(500).json({ message: 'Error al eliminar la granja' });
  }
}