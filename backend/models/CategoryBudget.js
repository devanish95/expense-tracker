const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  month: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
  category: {
    type: String, required: true,
    enum: ["Food", "Shopping", "Transport", "Bills", "Entertainment", "Other"]
  },
  paise: { type: Number, required: true, min: 1, max: 99999999999, validate: Number.isSafeInteger }
}, { timestamps: true });

schema.index({ user: 1, month: 1, category: 1 }, { unique: true });
module.exports = mongoose.model("CategoryBudget", schema);
