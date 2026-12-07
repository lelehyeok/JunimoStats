import mongoose from 'mongoose';
import { SEASONS } from './Crop.js';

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

// Recompensa del bundle. Es un sub-documento (sin _id propio).
// O = objeto, BO = maquina (big craftable), R = anillo.
const rewardSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['O', 'BO', 'R'], required: true },
    itemId: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    name: localizedName,
  },
  { _id: false }
);

// Un ingrediente del bundle. Hay ids repetidos dentro de un mismo bundle
// (ej. el 388 en Construccion), por eso items es un ARRAY y no un mapa.
const bundleItemSchema = new mongoose.Schema(
  {
    itemId: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    minQuality: { type: Number, enum: [0, 1, 2, 4], default: 0 }, // mismos codigos que el XML
    name: localizedName,
    // Estaciones en las que se puede conseguir. [] = cualquier estacion.
    seasons: { type: [String], enum: SEASONS, default: [] },
    // Capa editorial (escrita a mano en scripts/bundleEditorial.js): nota breve y ruta.
    note: { type: String, default: null, trim: true },
    deps: { type: [String], default: [] },
  },
  { _id: false }
);

const bundleSchema = new mongoose.Schema(
  {
    // Numero despues de "/" en Bundles.json. Es la misma llave que usa el XML de la partida.
    bundleId: { type: Number, required: true, unique: true },
    key: { type: String, required: true, trim: true }, // "Pantry/0"
    room: { type: String, enum: ROOMS, required: true },
    // Nombre de la sala y recompensa que desbloquea (capa editorial).
    roomName: localizedName,
    roomReward: localizedName,
    name: localizedName, // "Spring Crops" / "Cultivos de primavera"

    reward: { type: rewardSchema, default: null }, // null en "The Missing"
    minRequired: { type: Number, default: null, min: 1 }, // null = hay que entregar todos
    goldCost: { type: Number, default: null, min: 1 }, // solo la Caja fuerte; items queda vacio
    // Capa editorial a nivel de lote (usada en los lotes de oro de la Caja fuerte).
    note: { type: String, default: null, trim: true },
    deps: { type: [String], default: [] },

    items: { type: [bundleItemSchema], default: [] },
  },
  { collection: 'bundles', timestamps: true, versionKey: false }
);

// Consulta tipica: "bundles de esta sala"
bundleSchema.index({ room: 1 });

export default mongoose.model('Bundle', bundleSchema);
