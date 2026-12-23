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
export const FARM_EDITIONS = ['vanilla', 'sve'];
export const BUNDLE_VARIANTS = ['vanilla', 'sve', 'sve-hard', 'custom'];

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

const isInteger = (field) => ({
  validator: Number.isInteger,
  message: `${field} debe ser un numero entero`,
});

const friendshipEntrySchema = new mongoose.Schema(
  {
    villagerKey: { type: String, required: true, trim: true, maxlength: 64 },
    points: { type: Number, required: true, min: 0, validate: isInteger('points') },
    status: { type: String, default: null, trim: true, maxlength: 32 }, // Friendly, Dating, Married...
  },
  { _id: false }
);

const bundleProgressSchema = new mongoose.Schema(
  {
    bundleId: { type: Number, required: true, min: 0, validate: isInteger('bundleId') },
    itemsDone: { type: [Boolean], default: [], validate: maxArray(16, 'itemsDone') },
    // items que ya venian entregados en el XML para mantenerlos bloqueados al recargar
    itemsLocked: { type: [Boolean], default: [], validate: maxArray(16, 'itemsLocked') },
  },
  { _id: false }
);

const availableItemSchema = new mongoose.Schema(
  {
    itemId: { type: String, required: true, trim: true, maxlength: 128 },
    quality: { type: Number, required: true, enum: [0, 1, 2, 4], default: 0 },
    quantity: { type: Number, required: true, min: 1, validate: isInteger('quantity') },
  },
  { _id: false }
);

const plannedCropSchema = new mongoose.Schema(
  {
    seedId: { type: String, required: true, trim: true, maxlength: 128 },
    qty: { type: Number, required: true, min: 1, validate: isInteger('qty') },
  },
  { _id: false }
);

const farmSchema = new mongoose.Schema(
  {
    // null mientras no haya cuentas de usuario
    ownerId: { type: String, default: null, trim: true },
    accessToken: { type: String, required: true, unique: true, trim: true },
    // uniqueIDForThisGame del XML para detectar re-importaciones de la misma granja
    gameId: { type: String, default: null, trim: true, maxlength: 64 },

    farmName: { type: String, required: true, trim: true, maxlength: 80 },
    playerName: { type: String, default: '', trim: true, maxlength: 80 },
    gameVersion: { type: String, default: null, trim: true, maxlength: 32 },

    season: { type: String, required: true, enum: SEASONS, default: 'spring' },
    day: { type: Number, required: true, default: 1, min: 1, max: 28, validate: isInteger('day') },
    year: { type: Number, required: true, default: 1, min: 1, validate: isInteger('year') },
    weather: { type: String, required: true, enum: WEATHERS, default: 'sunny' },
    money: { type: Number, required: true, default: 0, min: 0, validate: isInteger('money') },

    professions: {
      type: [String],
      enum: PROFESSION_SLUGS,
      default: [],
      validate: {
        validator: (v) => Array.isArray(v) && v.length <= 10 && new Set(v).size === v.length,
        message: 'professions no puede superar 10 elementos ni contener duplicados',
      },
    },
    skillLevels: {
      farming: { type: Number, required: true, default: 0, min: 0, max: 10, validate: isInteger('skillLevels.farming') },
      mining: { type: Number, required: true, default: 0, min: 0, max: 10, validate: isInteger('skillLevels.mining') },
      foraging: { type: Number, required: true, default: 0, min: 0, max: 10, validate: isInteger('skillLevels.foraging') },
      fishing: { type: Number, required: true, default: 0, min: 0, max: 10, validate: isInteger('skillLevels.fishing') },
      combat: { type: Number, required: true, default: 0, min: 0, max: 10, validate: isInteger('skillLevels.combat') },
    },

    friendship: { type: [friendshipEntrySchema], default: [], validate: maxArray(100, 'friendship') },

    communityCenter: {
      // orden del XML: Pantry, Crafts Room, Fish Tank, Boiler Room, Vault, Bulletin Board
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

    // solo cofres del jugador y nevera, agrupados por itemId y calidad
    availableItems: { type: [availableItemSchema], default: [], validate: maxArray(2000, 'availableItems') },
    // etiquetas del buscador de regalos; null = aun no editado, se rellena con los cofres
    chestItems: {
      type: [String],
      default: null,
      validate: {
        validator: (v) =>
          v === null ||
          (Array.isArray(v) &&
            v.length <= 300 &&
            v.every((item) => typeof item === 'string' && item.trim().length > 0 && item.length <= 80)),
        message: 'chestItems supera el límite permitido o contiene etiquetas vacías',
      },
    },
    // true si <bundleData> del XML no coincide con el catalogo vanilla ni SVE
    modsDetected: { type: Boolean, required: true, default: false },
    edition: { type: String, required: true, enum: FARM_EDITIONS, default: 'vanilla' },
    bundleVariant: { type: String, required: true, enum: BUNDLE_VARIANTS, default: 'vanilla' },
    // libro "Amistad 101" leido (+10% pts de amistad)
    hasFriendshipBook: { type: Boolean, required: true, default: false },

    simulations: {
      processType: { type: String, required: true, enum: PROCESS_TYPES, default: 'raw' },
      fertilizer: { type: String, required: true, enum: FERTILIZER_TYPES, default: 'none' },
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

farmSchema.index({ ownerId: 1, gameId: 1 });

export default mongoose.model('Farm', farmSchema);