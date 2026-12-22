const express = require("express");
const cors = require("cors");
const path = require("path");
const dotenv = require("dotenv");

// Load environment variables
dotenv.config({
  path: path.join(__dirname, ".env")
});

// Import routes
const authRoutes = require("./routes/authRoutes");

const transactionRoutes = require(
  "./routes/transactionRoutes"
);

const budgetRoutes = require(
  "./routes/budgetRoutes"
);

// Initialize Express
const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Authentication routes
app.use("/api/auth", authRoutes);

// Transaction routes
app.use("/api/transactions", transactionRoutes);

// Budget routes
app.use("/api/budget", budgetRoutes);

// Frontend directory
const frontendPath = path.join(
  __dirname,
  "../frontend"
);

// Serve static files
app.use(express.static(frontendPath));

// Home page
app.get("/", (req, res) => {
  res.sendFile(
    path.join(frontendPath, "index.html")
  );
});

// Serve HTML pages
app.get("/*.html", (req, res) => {
  const fileName = path.basename(req.path);

  const filePath = path.join(
    frontendPath,
    fileName
  );

  res.sendFile(filePath, (error) => {
    if (error) {
      res.status(404).send("Page not found");
    }
  });
});

// Handle unknown API routes
app.use("/api/*", (req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found"
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error("Server error:", err.stack);

  if (res.headersSent) {
    return next(err);
  }

  res.status(err.status || 500).json({
    success: false,
    message: "Something went wrong. Please try again."
  });
});

// Server port
const PORT = process.env.PORT || 5000;

// Start server when executed directly
if (require.main === module) {
  const connectDB = require("./config/db");

  connectDB()
    .then(() => {
      app.listen(PORT, () => {
        console.log(
          `Expense Tracker Server is running on port ${PORT}`
        );

        console.log(
          `Local URL: http://localhost:${PORT}`
        );
      });
    })
    .catch((error) => {
      console.error(
        "Failed to connect to MongoDB:",
        error.message
      );

      process.exitCode = 1;
    });
}

// Export for Vercel
module.exports = app;