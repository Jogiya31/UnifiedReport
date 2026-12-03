const sql = require("mssql");
require("dotenv").config();

function isDbConfigured() {
  return Boolean(
    process.env.DB_USER &&
      process.env.DB_PASSWORD &&
      (process.env.DB_SERVER || process.env.SERVER_IP)
  );
}

const dbConfig = {
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  server: process.env.DB_SERVER || process.env.SERVER_IP || "localhost",
  port: Number(process.env.DB_PORT || 1433),
  database: process.env.DB_DATABASE || "UnifiedReport",

  options: {
    encrypt: process.env.DB_ENCRYPT === "true",
    trustServerCertificate:
      process.env.DB_TRUST_SERVER_CERTIFICATE === "true",
  },

  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000,
  },

  connectionTimeout: 15000,
  requestTimeout: 30000,
};

const poolPromise = isDbConfigured()
  ? new sql.ConnectionPool(dbConfig)
      .connect()
      .then((pool) => {
        console.log("SQL Server connected successfully");
        return pool;
      })
      .catch((error) => {
        console.error("SQL Server connection failed:", error.message);
        throw error;
      })
  : Promise.resolve(null);

module.exports = {
  sql,
  poolPromise,
  isDbConfigured,
};