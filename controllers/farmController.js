import crypto from 'node:crypto';
import Farm from '../models/Farm.js';

// Token hexadecimal de 48 caracteres (24 bytes aleatorios).
const ACCESS_TOKEN_PATTERN = /^[a-f0-9]{48}$/;

// Lista blanca de campos que el cliente puede enviar. Impide inyectar ownerId o cambiar accessToken.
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
  'hasFriendshipBook',
  'simulations',
];

function isValidToken(token) {
  return typeof token === 'string' && ACCESS_TOKEN_PATTERN.test(token);
}

function pickFarmFields(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const data = {};
  for (const field of ALLOWED_FIELDS) {
    if (body[field] !== undefined) data[field] = body[field];
  }
  return data;
}

// POST /api/farms -> crea una granja nueva y devuelve el documento con su accessToken
export async function createFarm(req, res) {
  try {
    const data = pickFarmFields(req.body);
    if (!data) {
      return res.status(400).json({ message: 'El cuerpo debe ser un objeto JSON valido' });
    }

    const accessToken = crypto.randomBytes(24).toString('hex');
    const farm = new Farm({ ...data, ownerId: null, accessToken });
    await farm.validate();
    const saved = await farm.save();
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

// GET /api/farms/:accessToken -> obtiene una granja por su token secreto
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

// PUT /api/farms/:accessToken -> actualiza la granja (re-importacion o cambios en simulaciones)
export async function updateFarmByToken(req, res) {
  try {
    const { accessToken } = req.params;
    if (!isValidToken(accessToken)) {
      return res.status(400).json({ message: 'Token de granja invalido' });
    }

    const updates = pickFarmFields(req.body);
    if (!updates || Object.keys(updates).length === 0) {
      return res.status(400).json({ message: 'Debes enviar al menos un campo valido para actualizar' });
    }

    const updated = await Farm.findOneAndUpdate(
      { accessToken },
      { $set: updates },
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

// DELETE /api/farms/:accessToken -> elimina una granja guardada
export async function deleteFarmByToken(req, res) {
  try {
    const { accessToken } = req.params;
    if (!isValidToken(accessToken)) {
      return res.status(400).json({ message: 'Token de granja invalido' });
    }

    const deleted = await Farm.findOneAndDelete({ accessToken }).lean();
    if (!deleted) {
      return res.status(404).json({ message: 'Granja no encontrada' });
    }

    res.json({ deleted: true, accessToken });
  } catch (error) {
    console.error('Error al eliminar la granja:', error);
    res.status(500).json({ message: 'Error al eliminar la granja' });
  }
}