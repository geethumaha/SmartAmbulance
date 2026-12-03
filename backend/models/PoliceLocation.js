const mongoose = require("mongoose");

const policeLocationSchema = new mongoose.Schema(
  {
    officerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true
    },

    latitude: {
      type: Number,
      required: true,
      min: -90,
      max: 90
    },

    longitude: {
      type: Number,
      required: true,
      min: -180,
      max: 180
    },

    isAvailable: {
      type: Boolean,
      default: true
    },

    lastUpdated: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

policeLocationSchema.index({
  latitude: 1,
  longitude: 1
});

module.exports = mongoose.model(
  "PoliceLocation",
  policeLocationSchema
);