const mongoose = require("mongoose");

const junctionAssignmentSchema = new mongoose.Schema(
  {
    junctionId: {
      type: String,
      required: true,
      unique: true
    },
    junctionName: {
      type: String,
      required: true
    },
    officerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    officerName: {
      type: String,
      required: true
    },
    location: {
      type: String
    },
    latitude: {
      type: Number
    },
    longitude: {
      type: Number
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model(
  "JunctionAssignment",
  junctionAssignmentSchema
);