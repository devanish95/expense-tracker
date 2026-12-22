const mongoose = require("mongoose");

const budgetSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    amount: {
      type: Number,
      required: [
        true,
        "Please enter your monthly budget"
      ],
      min: [
        0.01,
        "Budget must be greater than zero"
      ]
    },

    month: {
      type: String,
      required: true,
      match: [
        /^\d{4}-(0[1-9]|1[0-2])$/,
        "Month must be in YYYY-MM format"
      ]
    }
  },
  {
    timestamps: true
  }
);

// One budget per user per month
budgetSchema.index(
  { user: 1, month: 1 },
  { unique: true }
);

module.exports = mongoose.model(
  "Budget",
  budgetSchema
);