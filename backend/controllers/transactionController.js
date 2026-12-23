const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');

// The response middleware writes one event with the request ID and status.
// Keep error messages, query parameters and user data out of the event.
const knownErrors = new Set([
  'CastError', 'ValidationError', 'MongoServerError', 'MongoNetworkError',
  'MongoServerSelectionError', 'MongooseServerSelectionError', 'TypeError'
]);

function recordFailure(res, operation, error) {
  res.locals.transactionFailure = {
    operation,
    errorType: knownErrors.has(error?.name) ? error.name : 'Error'
  };
}

// Accept rupee amounts with at most two decimal places.
function parseAmount(value) {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const text = String(value).trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return null;
  const amount = Number(text);
  const [whole, fraction = ''] = text.split('.');
  const paise = Number(whole + fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(paise) || paise <= 0 || amount.toFixed(2) !==
      (whole.replace(/^0+(?=\d)/, '') + '.' + fraction.padEnd(2, '0'))) return null;
  return amount;
}

const getTransactions = async (req, res) => {
  try {
    const { type, category, search = '', from = '', to = '' } = req.query;
    const query = { user: req.user._id };
    if ([type, category, search, from, to].some(v => v !== undefined && typeof v !== 'string')
        || search.length > 100) {
      return res.status(400).json({ success: false, message: 'Invalid transaction filters.' });
    }
    if (type && ['income', 'expense'].includes(type.toLowerCase())) {
      query.type = type.toLowerCase();
    }
    if (category && category.trim() && category.toLowerCase() !== 'all') {
      query.category = category.trim();
    }

    if (search.trim()) {
      const literal = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const match = new RegExp(literal, 'i');
      query.$or = [{ description: match }, { category: match }];
    }

    // Match the UTC calendar days used by the transaction date input.
    const validDay = value => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
      const date = new Date(value);
      return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
    };
    if ((from && !validDay(from)) || (to && !validDay(to)) || (from && to && from > to)) {
      return res.status(400).json({ success: false, message: 'Check the start and end dates.' });
    }
    if (from || to) {
      query.date = {};
      if (from) query.date.$gte = new Date(from);
      if (to) query.date.$lt = new Date(Date.parse(to) + 86400000);
    }

    const order = { date: -1, createdAt: -1, _id: -1 };
    const { page } = req.query;

    // Keep the original response until the frontend requests a page.
    if (page === undefined) {
      const transactions = await Transaction.find(query).sort(order);
      return res.status(200).json({
        success: true,
        count: transactions.length,
        transactions
      });
    }

    if (typeof page !== 'string' || !/^[1-9][0-9]*$/.test(page) ||
        !Number.isSafeInteger(Number(page))) {
      return res.status(400).json({
        success: false,
        message: 'Page must be a positive integer'
      });
    }

    const limit = 10;
    const total = await Transaction.countDocuments(query);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const currentPage = Math.min(Number(page), totalPages);
    const transactions = await Transaction.find(query)
      .sort(order)
      .skip((currentPage - 1) * limit)
      .limit(limit)
      .lean();

    return res.status(200).json({
      success: true,
      count: transactions.length,
      total,
      page: currentPage,
      totalPages,
      limit,
      transactions
    });
  } catch (error) {
    recordFailure(res, 'list', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching transactions'
    });
  }
};

const addTransaction = async (req, res) => {
  try {
    const {
      type,
      amount,
      category,
      description,
      date
    } = req.body;

    if (!type || !amount || !category || !description) {
      return res.status(400).json({
        success: false,
        message:
          'Please fill in all required fields (type, amount, category, description)'
      });
    }

    const parsedAmount = parseAmount(amount);

    if (parsedAmount === null) {
      return res.status(400).json({
        success: false,
        message: 'Enter a positive amount with up to 2 decimal places'
      });
    }

    if (!['income', 'expense'].includes(type.toLowerCase())) {
      return res.status(400).json({
        success: false,
        message: 'Type must be either "income" or "expense"'
      });
    }

    const transaction = await Transaction.create({
      user: req.user._id,
      type: type.toLowerCase(),
      amount: parsedAmount,
      category: category.trim(),
      description: description.trim(),
      date: date ? new Date(date) : new Date()
    });

    res.status(201).json({
      success: true,
      message: 'Transaction added successfully',
      transaction
    });
  } catch (error) {
    recordFailure(res, 'create', error);
    res.status(500).json({
      success: false,
      message: 'Server error while adding transaction'
    });
  }
};

const updateTransaction = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      type,
      amount,
      category,
      description,
      date
    } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid transaction ID format'
      });
    }

    const transaction = await Transaction.findById(id);

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found'
      });
    }

    if (
      transaction.user.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message:
          'Forbidden: You do not have permission to modify this transaction'
      });
    }

    if (amount !== undefined) {
      const parsedAmount = parseAmount(amount);

      if (parsedAmount === null) {
        return res.status(400).json({
          success: false,
          message: 'Enter a positive amount with up to 2 decimal places'
        });
      }

      transaction.amount = parsedAmount;
    }

    if (type !== undefined) {
      if (!['income', 'expense'].includes(type.toLowerCase())) {
        return res.status(400).json({
          success: false,
          message: 'Type must be either "income" or "expense"'
        });
      }

      transaction.type = type.toLowerCase();
    }

    if (category) {
      transaction.category = category.trim();
    }

    if (description) {
      transaction.description = description.trim();
    }

    if (date) {
      transaction.date = new Date(date);
    }

    const updatedTransaction = await transaction.save();

    res.status(200).json({
      success: true,
      message: 'Transaction updated successfully',
      transaction: updatedTransaction
    });
  } catch (error) {
    recordFailure(res, 'update', error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating transaction'
    });
  }
};

const deleteTransaction = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid transaction ID format'
      });
    }

    const transaction = await Transaction.findById(id);

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found'
      });
    }

    if (
      transaction.user.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message:
          'Forbidden: You do not have permission to delete this transaction'
      });
    }

    await transaction.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Transaction deleted successfully'
    });
  } catch (error) {
    recordFailure(res, 'delete', error);
    res.status(500).json({
      success: false,
      message: 'Server error while deleting transaction'
    });
  }
};

// Dashboard totals stay independent of pagination and list filters.
const getTransactionSummary = async (req, res) => {
  try {
    const summary = await Transaction.aggregate([
      { $match: { user: req.user._id } },
      { $group: {
        _id: {
          month: { $dateToString: { format: '%Y-%m', date: '$date', timezone: 'Asia/Kolkata' } },
          category: '$category',
          type: '$type'
        },
        amount: { $sum: '$amount' }
      } },
      { $project: {
        _id: 0,
        month: '$_id.month',
        type: '$_id.type',
        category: '$_id.category',
        amount: 1
      } }
    ]);
    return res.json({ success: true, summary });
  } catch (error) {
    recordFailure(res, 'summary', error);
    return res.status(500).json({
      success: false,
      message: 'Unable to load dashboard totals'
    });
  }
};

module.exports = {
  getTransactionSummary,
  getTransactions,
  addTransaction,
  updateTransaction,
  deleteTransaction
};