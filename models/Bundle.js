import mongoose from 'mongoose';
import { SEASONS } from './Crop.js';

export const BUNDLE_EDITIONS = ['vanilla', 'sve', 'sve-hard'];

export const ROOMS = [
  'Pantry',
  'Crafts Room',
  'Fish Tank',
  'Boiler Room',
  'Vault',
  'Bulletin Board',
  'Abandoned Joja Mart',
];

const localizedName = {
  en: { type: String, required: true, trim: true },
  es: { type: String, required: true, trim: true },
};

// O = objeto, BO = big craftable, R = anillo
const rewardSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['O', 'BO', 'R'], required: true },
    itemId: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    name: localizedName,
  },
  { _id: false }
);

// array y no mapa porque un lote puede repetir itemId (ej. madera 388 en Construccion)
const bundleItemSchema = new mongoose.Schema(
  {
    itemId: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    minQuality: { type: Number, enum: [0, 1, 2, 4], default: 0 }, // codigos del XML: 0 normal, 1 plata, 2 oro, 4 iridio
    name: localizedName,
    seasons: { type: [String], enum: SEASONS, default: [] }, // [] = cualquier estacion
    // textos escritos a mano en scripts/bundleEditorial.js y scripts/bundleEditorialSve.js
    note: { type: String, default: null, trim: true },
    deps: { type: [String], default: [] },
    noteEn: { type: String, default: null, trim: true },
    depsEn: { type: [String], default: [] },
  },
  { _id: false }
);

const bundleSchema = new mongoose.Schema(
  {
    // numero tras "/" en Bundles.json, misma clave que usa el XML
    bundleId: { type: Number, required: true },
    edition: { type: String, enum: BUNDLE_EDITIONS, default: 'vanilla' },
    key: { type: String, required: true, trim: true },
    room: { type: String, enum: ROOMS, required: true },
    roomName: localizedName,
    roomReward: localizedName,
    name: localizedName,

    reward: { type: rewardSchema, default: null }, // null en "The Missing" (bundleId 36)
    minRequired: { type: Number, default: null, min: 1 }, // null = hay que entregar todos
    goldCost: { type: Number, default: null, min: 1 }, // solo la Caja fuerte; items queda vacio
    note: { type: String, default: null, trim: true },
    deps: { type: [String], default: [] },
    noteEn: { type: String, default: null, trim: true },
    depsEn: { type: [String], default: [] },

    items: { type: [bundleItemSchema], default: [] },
  },
  { collection: 'bundles', timestamps: true, versionKey: false }
);

bundleSchema.index({ edition: 1, bundleId: 1 }, { unique: true });
bundleSchema.index({ room: 1 });

export default mongoose.model('Bundle', bundleSchema);
