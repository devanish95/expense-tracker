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

// Budget routes
router
  .route("/")
  .get(getBudget)
  .put(saveBudget)
  .delete(deleteBudget);

module.exports = router;