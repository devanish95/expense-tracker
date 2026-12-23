const app = require("../backend/server");
const connectDB = require("../backend/config/db");

module.exports = async (req, res) => {
  try {
    await connectDB();

    return app(req, res);
  } catch (error) {
    console.error("API startup failed");
    res.setHeader("Cache-Control", "no-store");

    return res.status(500).json({
      success: false,
      message: "Service temporarily unavailable. Please try again."
    });
  }
};