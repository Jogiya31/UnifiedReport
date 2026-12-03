const express = require("express");
const fs = require("fs");
const path = require("path");
const router = express.Router();

const { poolPromise, isDbConfigured } = require("../config/db");

const RESPONSE_FILE_PATH = path.resolve(__dirname, "../../response.js");
let cachedSamplePayload = null;

function loadResponseFilePayload() {
  if (cachedSamplePayload) return cachedSamplePayload;

  const raw = fs.readFileSync(RESPONSE_FILE_PATH, "utf8").trim();
  const arrayStart = raw.indexOf("[");
  if (arrayStart === -1) {
    throw new Error("Invalid response.js format");
  }

  const parsed = JSON.parse(raw.slice(arrayStart));
  const payload = Array.isArray(parsed) ? parsed[0] : parsed;
  const rows = Array.isArray(payload?.data) ? payload.data : [];

  cachedSamplePayload = {
    success: true,
    message: payload?.message || "Records fetched successfully",
    totalRecords: payload?.totalRecords ?? rows.length,
    data: rows,
  };
  return cachedSamplePayload;
}

router.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

// GET all records — uses SQL Server SP dbo.usp_Unified_GetAll when DB env is configured,
// and backend/response.js only when running without DB configuration.
router.get("/", async (req, res) => {
  try {
    if (isDbConfigured()) {
      const pool = await poolPromise;
      const result = await pool
        .request()
        .execute("dbo.usp_Unified_GetAll");

      return res.status(200).json({
        success: true,
        message: "Records fetched successfully",
        totalRecords: result.recordset.length,
        data: result.recordset,
      });
    }

    const fallbackPayload = loadResponseFilePayload();
    return res.status(200).json(fallbackPayload);
  } catch (error) {
    console.error("GET Unified Report Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch records",
    });
  }
});

module.exports = router;