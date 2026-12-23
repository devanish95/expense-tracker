const express = require("express");
const path = require("path");
const dotenv = require("dotenv");

// Load environment variables
dotenv.config({
  path: path.join(__dirname, ".env")
});

const security = require("./middleware/security");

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
app.disable("x-powered-by");
app.use(security.headers);
app.use("/api", security.sameOrigin);
app.use(express.json({limit:"32kb"}));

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
        "Check configuration and database availability."
      );

      process.exitCode = 1;
    });
}

// Export for Vercel
module.exports = app;