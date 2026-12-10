import mongoose from 'mongoose';
import { SEASONS } from './Crop.js';

export const PROCESS_TYPES = ['raw', 'keg', 'jar'];
export const FERTILIZER_TYPES = [
  'none',
  'speed_gro',
  'deluxe_speed_gro',
  'hyper_speed_gro',
  'basic_fertilizer',
  'quality_fertilizer',
  'deluxe_fertilizer',
];
export const WEATHERS = ['sunny', 'rainy'];

export const PROFESSION_SLUGS = [
  'rancher', 'tiller', 'coopmaster', 'shepherd', 'artisan', 'agriculturist',
  'fisher', 'trapper', 'angler', 'pirate', 'mariner', 'luremaster',
  'forester', 'gatherer', 'lumberjack', 'tapper', 'botanist', 'tracker',
  'miner', 'geologist', 'blacksmith', 'prospector', 'excavator', 'gemologist',
  'fighter', 'scout', 'brute', 'defender', 'acrobat', 'desperado',
];

const maxArray = (limit, field) => ({
  validator: (v) => Array.isArray(v) && v.length <= limit,
  message: `${field} no puede superar ${limit} elementos`,
});

// Amistad por aldeano del catalogo (solo clave, puntos y estado).
const friendshipEntrySchema = new mongoose.Schema(
  {
    villagerKey: { type: String, required: true, trim: true, maxlength: 64 }, // ej. "Abigail"
    points: { type: Number, required: true, min: 0 },
    status: { type: String, default: null, trim: true, maxlength: 32 }, // Friendly, Dating, Married...
  },
  { _id: false }
);

// Progreso de un lote vanilla del Centro Civico.
const bundleProgressSchema = new mongoose.Schema(
  {
    bundleId: { type: Number, required: true },
    itemsDone: { type: [Boolean], default: [], validate: maxArray(16, 'itemsDone') },
    // Guarda qué ítems ya venían entregados en el XML para mantenerlos bloqueados al recargar.
    itemsLocked: { type: [Boolean], default: [], validate: maxArray(16, 'itemsLocked') },
  },
  { _id: false }
);

// Objetos vanilla disponibles en cofres del jugador y nevera, agrupados por id y calidad.
const availableItemSchema = new mongoose.Schema(
  {
    itemId: { type: String, required: true, trim: true, maxlength: 64 },
    quality: { type: Number, enum: [0, 1, 2, 4], default: 0 },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

// Cultivo planeado dentro de la simulacion de Economia.
const plannedCropSchema = new mongoose.Schema(
  {
    seedId: { type: String, required: true, trim: true, maxlength: 64 }, // ej. "472", "CarrotSeeds"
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
    gameId: { type: String, default: null, trim: true, maxlength: 64 },

    farmName: { type: String, required: true, trim: true, maxlength: 80 },
    playerName: { type: String, default: '', trim: true, maxlength: 80 },
    gameVersion: { type: String, default: null, trim: true, maxlength: 32 },

    season: { type: String, enum: SEASONS, default: 'spring' },
    day: { type: Number, default: 1, min: 1, max: 28 },
    year: { type: Number, default: 1, min: 1 },
    weather: { type: String, enum: WEATHERS, default: 'sunny' },
    money: { type: Number, default: 0, min: 0 },

    professions: {
      type: [String],
      enum: PROFESSION_SLUGS,
      default: [],
      validate: maxArray(10, 'professions'),
    },
    skillLevels: {
      farming: { type: Number, default: 0, min: 0, max: 10 },
      mining: { type: Number, default: 0, min: 0, max: 10 },
      foraging: { type: Number, default: 0, min: 0, max: 10 },
      fishing: { type: Number, default: 0, min: 0, max: 10 },
      combat: { type: Number, default: 0, min: 0, max: 10 },
    },

    friendship: { type: [friendshipEntrySchema], default: [], validate: maxArray(60, 'friendship') },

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
      bundles: { type: [bundleProgressSchema], default: [], validate: maxArray(40, 'bundles') },
    },

    // Solo cofres del jugador y nevera (items vanilla).
    availableItems: { type: [availableItemSchema], default: [], validate: maxArray(2000, 'availableItems') },
    // Etiquetas activas del buscador inverso de regalos (permite conservar ediciones manuales).
    chestItems: {
      type: [String],
      default: null,
      validate: {
        validator: (v) =>
          v === null ||
          (Array.isArray(v) && v.length <= 300 && v.every((item) => typeof item === 'string' && item.length <= 80)),
        message: 'chestItems supera el límite permitido',
      },
    },
    // true cuando el <bundleData> de la partida difiere del vanilla.
    modsDetected: { type: Boolean, default: false },
    // true cuando el jugador ya leyó el libro "Amistad 101" (+10% puntos de amistad).
    hasFriendshipBook: { type: Boolean, default: false },

    simulations: {
      processType: { type: String, enum: PROCESS_TYPES, default: 'raw' },
      fertilizer: { type: String, enum: FERTILIZER_TYPES, default: 'none' },
      cropsBySeason: {
        spring: { type: [plannedCropSchema], default: [], validate: maxArray(100, 'cropsBySeason.spring') },
        summer: { type: [plannedCropSchema], default: [], validate: maxArray(100, 'cropsBySeason.summer') },
        fall: { type: [plannedCropSchema], default: [], validate: maxArray(100, 'cropsBySeason.fall') },
        winter: { type: [plannedCropSchema], default: [], validate: maxArray(100, 'cropsBySeason.winter') },
      },
    },
  },
  { collection: 'farms', timestamps: true, versionKey: false }
);

// Listo para futuras consultas por usuario y deteccion de re-importacion por gameId.
farmSchema.index({ ownerId: 1, gameId: 1 });

export default mongoose.model('Farm', farmSchema);