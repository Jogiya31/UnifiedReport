const express = require("express");
const cors = require("cors");
require("dotenv").config();

const { poolPromise, isDbConfigured } = require("./src/config/db");
const unifiedReport = require("./src/routes/unifiedReport");

const app = express();
const PORT = Number(process.env.BACKEND_PORT || process.env.PORT || 5000);

const allowedOrigins = (process.env.CORS_ORIGIN || process.env.FRONTEND_URL || "")
  .split(",")
  .map((item) => item.trim())
  .filter(Boolean);

// CORS configuration
app.use(
  cors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : "*",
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
    mode: isDbConfigured() ? "mssql" : "response-file",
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

// Start server after database connection (or directly in response-file preview mode)
async function startServer() {
  try {
    if (isDbConfigured()) {
      await poolPromise;
    } else {
      console.log("DB credentials not configured; serving API from backend/response.js");
    }

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
}

startServer();