import mongoose from 'mongoose';

export const SEASONS = ['spring', 'summer', 'fall', 'winter'];
export const SOURCES = ['vanilla', 'sve'];

const localizedName = {
  en: { type: String, required: true, trim: true },
  es: { type: String, required: true, trim: true },
};

const cropSchema = new mongoose.Schema(
  {
    // clave de Crops.json: numeros vanilla ("472"), nombres 1.6 (CarrotSeeds...) o IDs SVE con prefijo FlashShifter.StardewValleyExpandedCP_
    seedId: { type: String, required: true, unique: true, trim: true },
    source: { type: String, enum: SOURCES, default: 'vanilla' },
    seedName: localizedName,
    name: localizedName,

    harvestItemId: { type: String, required: true, trim: true },
    harvestCategory: { type: Number, required: true }, // Category de Objects.json (-75 verdura, -79 fruta, -80 flor)
    basePrice: { type: Number, required: true, min: 0 },

    // null cuando la semilla solo se consigue por trueque o no se vende en tiendas
    seedPrice: { type: Number, default: null, min: 1 },
    seedSource: { type: String, default: null },

    seasons: {
      type: [String],
      enum: SEASONS,
      validate: {
        validator: (v) => Array.isArray(v) && v.length > 0,
        message: 'Un cultivo necesita al menos una estacion',
      },
    },

    growthDays: { type: Number, required: true, min: 1 }, // suma de DaysInPhase de Crops.json
    regrowDays: { type: Number, required: true }, // -1 = una sola cosecha

    harvestMinStack: { type: Number, required: true, min: 1 },
    harvestMaxStack: { type: Number, required: true, min: 1 },
    extraHarvestChance: { type: Number, default: 0, min: 0, max: 1 },

    isRaised: { type: Boolean, default: false }, // cultivo de enrejado
    isPaddyCrop: { type: Boolean, default: false },
    harvestMethod: { type: String, enum: ['Grab', 'Scythe'], default: 'Grab' },
  },
  { collection: 'crops', timestamps: true, versionKey: false }
);

cropSchema.index({ source: 1, seasons: 1 });

export default mongoose.model('Crop', cropSchema);
