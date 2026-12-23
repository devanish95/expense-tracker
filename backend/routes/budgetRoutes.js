const express = require("express");

const router = express.Router();

const {
  getBudget,
  saveBudget,
  deleteBudget
} = require("../controllers/budgetController");

const {
  protect
} = require("../middleware/authMiddleware");

// Authentication required for all budget routes
router.use(protect);
router.use("/planner",require("../controllers/planner").router);
const goals = require("../controllers/savingsGoals");
router.route("/goals").get(goals).post(goals);
router.route("/goals/:id").put(goals).delete(goals);
const categoryBudget = require("../controllers/categoryBudgetController");
router.route("/categories").get(categoryBudget).put(categoryBudget).delete(categoryBudget);

// Budget routes
router
  .route("/")
  .get(getBudget)
  .put(saveBudget)
  .delete(deleteBudget);

module.exports = router;