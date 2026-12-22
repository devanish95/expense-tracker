const express = require("express");

const router = express.Router();

const {
  getTransactions,
  getTransactionSummary,
  addTransaction,
  updateTransaction,
  deleteTransaction
} = require("../controllers/transactionController");

const {
  protect
} = require("../middleware/authMiddleware");

// Authentication required
router.use(protect);

// Dashboard summary
router.get("/summary", getTransactionSummary);

// Get and add transactions
router
  .route("/")
  .get(getTransactions)
  .post(addTransaction);

// Update and delete transactions
router
  .route("/:id")
  .put(updateTransaction)
  .delete(deleteTransaction);

module.exports = router;