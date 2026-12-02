const express = require("express");
const cors = require("cors");
require("dotenv").config();

const { poolPromise } = require("./src/config/db");
const unifiedReport = require("./src/routes/unifiedReport");

const app = express();
const PORT = Number(process.env.PORT || 5000);

// CORS configuration
app.use(
  cors({
    origin: process.env.FRONTEND_URL || "*",
    methods: ["GET", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "UnifiedReport API is running",
  });
});

// API routes
app.use("/api/unified-report", unifiedReport);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found",
  });
});

// Start server after database connection
async function startServer() {
  try {
    await poolPromise;

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
}

startServer();