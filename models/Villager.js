import mongoose from 'mongoose';
import { SEASONS } from './Crop.js';

const localizedName = {
  en: { type: String, required: true, trim: true },
  es: { type: String, required: true, trim: true },
};

// Un regalo que el aldeano ama. Es un "sub-documento": vive dentro del aldeano,
// no tiene colección propia. Con _id: false evitamos que Mongo le ponga un ID
// interno a cada regalo, que aqui no sirve para nada.
const lovedItemSchema = new mongoose.Schema(
  {
    itemId: { type: String, required: true, trim: true }, // ID del objeto en el juego ("66")
    name: localizedName, // "Amethyst" / "Amatista"
  },
  { _id: false }
);

const villagerSchema = new mongoose.Schema(
  {
    // Clave del juego ("Abigail", "Wizard"...). Es la misma que usa el XML de la partida.
    key: { type: String, required: true, unique: true, trim: true },
    name: localizedName, // "Wizard" / "Rasmodius"

    birthday: {
      season: { type: String, enum: SEASONS, required: true },
      day: { type: Number, required: true, min: 1, max: 28 },
    },

    // Cuando aparece en la pestaña social del juego. Sirve para el filtro de conocidos.
    socialTab: {
      type: String,
      enum: ['AlwaysShown', 'UnknownUntilMet', 'HiddenUntilMet'],
      required: true,
    },
    canBeRomanced: { type: Boolean, default: false },
    homeRegion: { type: String, default: null },

    // Regalos que ama: los propios del aldeano mas los universales (salvo que
    // el aldeano los tenga en otro nivel de gusto, como Penny y Haley).
    loves: {
      type: [lovedItemSchema],
      validate: {
        validator: (v) => Array.isArray(v) && v.length > 0,
        message: 'Un aldeano necesita al menos un regalo que ame',
      },
    },

    // Etiquetas y IDs de texto que no son objetos de Objects.json
    // (ej. "book_item", "FrogEgg"). El front las ignora por ahora.
    loveTags: { type: [String], default: [] },
  },
  { collection: 'villagers', timestamps: true, versionKey: false }
);

// Buscador inverso: "que aldeanos aman este objeto"
villagerSchema.index({ 'loves.itemId': 1 });
// Proximo cumpleanos: filtrar por estacion y dia
villagerSchema.index({ 'birthday.season': 1, 'birthday.day': 1 });

export default mongoose.model('Villager', villagerSchema);