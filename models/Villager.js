import mongoose from 'mongoose';
import { SEASONS, SOURCES } from './Crop.js';

const localizedName = {
  en: { type: String, required: true, trim: true },
  es: { type: String, required: true, trim: true },
};

const lovedItemSchema = new mongoose.Schema(
  {
    itemId: { type: String, required: true, trim: true },
    name: localizedName,
  },
  { _id: false }
);

const birthdaySchema = new mongoose.Schema(
  {
    season: { type: String, enum: SEASONS, required: true },
    day: { type: Number, required: true, min: 1, max: 28 },
  },
  { _id: false }
);

const villagerSchema = new mongoose.Schema(
  {
    // misma clave que el XML de la partida ("Abigail", "Wizard")
    key: { type: String, required: true, unique: true, trim: true },
    source: { type: String, enum: SOURCES, default: 'vanilla' },
    name: localizedName,

    // null en NPCs sin cumpleaños definido (ej. Apples, SVE_Henchman)
    birthday: { type: birthdaySchema, default: null },

    // controla si aparece antes de conocerlo en la pestana social
    socialTab: {
      type: String,
      enum: ['AlwaysShown', 'UnknownUntilMet', 'HiddenUntilMet'],
      required: true,
    },
    canBeRomanced: { type: Boolean, default: false },
    homeRegion: { type: String, default: null },

    // propios + amores universales, salvo excepciones por aldeano (Penny y Haley)
    loves: {
      type: [lovedItemSchema],
      validate: {
        validator: (v) => Array.isArray(v) && v.length > 0,
        message: 'Un aldeano necesita al menos un regalo que ame',
      },
    },

    // etiquetas que no estan en Objects.json ("book_item", "FrogEgg"), el front las ignora
    loveTags: { type: [String], default: [] },

    sveOverrides: {
      type: {
        canBeRomanced: { type: Boolean, default: null },
        extraLoves: { type: [lovedItemSchema], default: [] },
      },
      default: null,
      _id: false,
    },
  },
  { collection: 'villagers', timestamps: true, versionKey: false }
);

villagerSchema.index({ source: 1 });
villagerSchema.index({ 'loves.itemId': 1 });
villagerSchema.index({ 'sveOverrides.extraLoves.itemId': 1 });
villagerSchema.index({ 'birthday.season': 1, 'birthday.day': 1 });

export default mongoose.model('Villager', villagerSchema);