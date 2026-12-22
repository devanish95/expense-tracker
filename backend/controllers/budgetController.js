const Budget = require("../models/Budget");

// Validate month format
const isValidMonth = (month) => {
  return (
    typeof month === "string" &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(month)
  );
};

// Get monthly budget
const getBudget = async (req, res) => {
  try {
    const { month } = req.query;

    if (!isValidMonth(month)) {
      return res.status(400).json({
        success: false,
        message: "Invalid month format. Use YYYY-MM"
      });
    }

    const budget = await Budget.findOne({
      user: req.user._id,
      month
    });

    return res.status(200).json({
      success: true,
      month,
      amount: budget ? budget.amount : 0
    });

  } catch (error) {
    console.error("Get budget error:", error);

    return res.status(500).json({
      success: false,
      message: "Error fetching budget"
    });
  }
};

// Create or update monthly budget
const saveBudget = async (req, res) => {
  try {
    const { amount, month, migrate } = req.body;

    if (!isValidMonth(month)) {
      return res.status(400).json({
        success: false,
        message: "Invalid month format. Use YYYY-MM"
      });
    }

    if (
      typeof amount !== "number" ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      Math.round(amount * 100) / 100 !== amount
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter a positive budget with up to 2 decimal places"
      });
    }

    const budget = await Budget.findOneAndUpdate(
      {
        user: req.user._id,
        month
      },
      migrate === true
        ? {
            $setOnInsert: { amount }
          }
        : {
            $set: { amount }
          },
      {
        returnDocument: "after",
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true
      }
    );

    return res.status(200).json({
      success: true,
      message: "Budget saved successfully",
      month: budget.month,
      amount: budget.amount
    });

  } catch (error) {
    console.error("Save budget error:", error);

    return res.status(500).json({
      success: false,
      message: "Error saving budget"
    });
  }
};

// Delete monthly budget
const deleteBudget = async (req, res) => {
  try {
    const { month } = req.query;

    if (!isValidMonth(month)) {
      return res.status(400).json({
        success: false,
        message: "Invalid month format. Use YYYY-MM"
      });
    }

    const budget = await Budget.findOneAndDelete({
      user: req.user._id,
      month
    });

    if (!budget) {
      return res.status(404).json({
        success: false,
        message: "Budget not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Budget deleted successfully",
      amount: 0
    });

  } catch (error) {
    console.error("Delete budget error:", error);

    return res.status(500).json({
      success: false,
      message: "Error deleting budget"
    });
  }
};

module.exports = {
  getBudget,
  saveBudget,
  deleteBudget
};