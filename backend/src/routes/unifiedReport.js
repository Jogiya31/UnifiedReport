const express = require("express");
const router = express.Router();

const { poolPromise } = require("../config/db");

router.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

// GET all records
router.get("/", async (req, res) => {
  try {
    const pool = await poolPromise;

    const result = await pool
      .request()
      .execute("dbo.usp_Unified_GetAll");

    res.status(200).json({
      success: true,
      message: "Records fetched successfully",
      totalRecords: result.recordset.length,
      data: result.recordset,
    });
  } catch (error) {
    console.error("GET Unified Report Error:", error.message);

    res.status(500).json({
      success: false,
      message: "Unable to fetch records",
    });
  }
});

module.exports = router;