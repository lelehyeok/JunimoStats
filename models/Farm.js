import mongoose from 'mongoose';
import { SEASONS } from './Crop.js';

export const PROCESS_TYPES = ['raw', 'keg', 'jar'];
export const FERTILIZER_TYPES = ['none', 'speed_gro', 'deluxe_speed_gro', 'hyper_speed_gro'];
export const WEATHERS = ['sunny', 'rainy'];

export const PROFESSION_SLUGS = [
  'rancher', 'tiller', 'coopmaster', 'shepherd', 'artisan', 'agriculturist',
  'fisher', 'trapper', 'angler', 'pirate', 'mariner', 'luremaster',
  'forester', 'gatherer', 'lumberjack', 'tapper', 'botanist', 'tracker',
  'miner', 'geologist', 'blacksmith', 'prospector', 'excavator', 'gemologist',
  'fighter', 'scout', 'brute', 'defender', 'acrobat', 'desperado',
];

// Amistad por aldeano del catalogo (solo clave, puntos y estado).
const friendshipEntrySchema = new mongoose.Schema(
  {
    villagerKey: { type: String, required: true, trim: true }, // ej. "Abigail"
    points: { type: Number, required: true, min: 0 },
    status: { type: String, default: null, trim: true }, // Friendly, Dating, Married...
  },
  { _id: false }
);

// Progreso de un lote vanilla del Centro Civico.
const bundleProgressSchema = new mongoose.Schema(
  {
    bundleId: { type: Number, required: true },
    itemsDone: { type: [Boolean], default: [] },
    // Guarda qué ítems ya venían entregados en el XML para mantenerlos bloqueados al recargar.
    itemsLocked: { type: [Boolean], default: [] },
  },
  { _id: false }
);

// Objetos vanilla disponibles en cofres del jugador y nevera, agrupados por id y calidad.
const availableItemSchema = new mongoose.Schema(
  {
    itemId: { type: String, required: true, trim: true },
    quality: { type: Number, enum: [0, 1, 2, 4], default: 0 },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

// Cultivo planeado dentro de la simulacion de Economia.
const plannedCropSchema = new mongoose.Schema(
  {
    seedId: { type: String, required: true, trim: true }, // ej. "472", "CarrotSeeds"
    qty: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const farmSchema = new mongoose.Schema(
  {
    // Queda null hasta que existan cuentas de usuario.
    ownerId: { type: String, default: null, trim: true },
    // Token secreto largo que devuelve el servidor al crear la granja.
    accessToken: { type: String, required: true, unique: true, trim: true },
    // uniqueIDForThisGame del XML, para detectar cuando re-importas la misma partida.
    gameId: { type: String, default: null, trim: true },

    farmName: { type: String, required: true, trim: true },
    playerName: { type: String, default: '', trim: true },
    gameVersion: { type: String, default: null, trim: true },

    season: { type: String, enum: SEASONS, default: 'spring' },
    day: { type: Number, default: 1, min: 1, max: 28 },
    year: { type: Number, default: 1, min: 1 },
    weather: { type: String, enum: WEATHERS, default: 'sunny' },
    money: { type: Number, default: 0, min: 0 },

    professions: {
      type: [String],
      enum: PROFESSION_SLUGS,
      default: [],
    },
    skillLevels: {
      farming: { type: Number, default: 0, min: 0, max: 10 },
      mining: { type: Number, default: 0, min: 0, max: 10 },
      foraging: { type: Number, default: 0, min: 0, max: 10 },
      fishing: { type: Number, default: 0, min: 0, max: 10 },
      combat: { type: Number, default: 0, min: 0, max: 10 },
    },

    friendship: { type: [friendshipEntrySchema], default: [] },

    communityCenter: {
      // Orden oficial: Pantry, Crafts Room, Fish Tank, Boiler Room, Vault, Bulletin Board.
      areasComplete: {
        type: [Boolean],
        default: [],
        validate: {
          validator: (v) => Array.isArray(v) && (v.length === 0 || v.length === 6),
          message: 'areasComplete debe estar vacio o tener exactamente 6 booleanos',
        },
      },
      bundles: { type: [bundleProgressSchema], default: [] },
    },

    // Solo cofres del jugador y nevera (items vanilla).
    availableItems: { type: [availableItemSchema], default: [] },
    // Etiquetas activas del buscador inverso de regalos (permite conservar ediciones manuales).
    chestItems: { type: [String], default: null },
    // true cuando el <bundleData> de la partida difiere del vanilla.
    modsDetected: { type: Boolean, default: false },
    // true cuando el jugador ya leyó el libro "Amistad 101" (+10% puntos de amistad).
    hasFriendshipBook: { type: Boolean, default: false },

    simulations: {
      processType: { type: String, enum: PROCESS_TYPES, default: 'raw' },
      fertilizer: { type: String, enum: FERTILIZER_TYPES, default: 'none' },
      cropsBySeason: {
        spring: { type: [plannedCropSchema], default: [] },
        summer: { type: [plannedCropSchema], default: [] },
        fall: { type: [plannedCropSchema], default: [] },
        winter: { type: [plannedCropSchema], default: [] },
      },
    },
  },
  { collection: 'farms', timestamps: true, versionKey: false }
);

// Listo para futuras consultas por usuario y deteccion de re-importacion por gameId.
farmSchema.index({ ownerId: 1, gameId: 1 });

export default mongoose.model('Farm', farmSchema);