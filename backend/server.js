import dotenv from 'dotenv';
import express from 'express';
import sql from 'mssql';
import path from 'path';
import { fileURLToPath } from 'url';
import { loadCsvUnifiedRows } from './loadCsvUnifiedRows.js';
import { SAMPLE_UNIFIED_ROWS } from './sampleUnifiedRows.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load backend/.env first if present, then root .env without overriding already-set variables
dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

// Dedicated backend port (defaults to 5000; honors BACKEND_PORT when orchestrated alongside frontend)
const BACKEND_PORT = Number(
  process.env.BACKEND_PORT || process.env.API_PORT || process.env.PORT || 5000
);

let poolPromise = null;

function isMssqlConfigured() {
  return Boolean(
    process.env.MSSQL_SERVER &&
      process.env.MSSQL_DATABASE &&
      process.env.MSSQL_USER &&
      process.env.MSSQL_PASSWORD
  );
}

async function getMssqlPool() {
  if (!poolPromise) {
    const config = {
      server: process.env.MSSQL_SERVER,
      port: Number(process.env.MSSQL_PORT) || 1433,
      database: process.env.MSSQL_DATABASE,
      user: process.env.MSSQL_USER,
      password: process.env.MSSQL_PASSWORD,
      options: {
        encrypt: process.env.MSSQL_ENCRYPT !== 'false',
        trustServerCertificate:
          process.env.MSSQL_TRUST_SERVER_CERTIFICATE !== 'false',
      },
      pool: {
        max: 10,
        min: 0,
        idleTimeoutMillis: 30000,
      },
    };
    poolPromise = new sql.ConnectionPool(config)
      .connect()
      .catch((err) => {
        poolPromise = null;
        throw err;
      });
  }
  return poolPromise;
}

function cleanStr(val) {
  if (val === null || val === undefined) return '';
  const cleaned = String(val).replace(/\s+/g, ' ').trim();
  const upper = cleaned.toUpperCase();
  if (upper === 'NULL' || upper === 'NA') return '';
  return cleaned;
}

function cleanNum(val) {
  if (val === null || val === undefined) return null;
  const str = String(val).trim();
  if (!str || str.toUpperCase() === 'NULL' || str.toUpperCase() === 'NA') {
    return null;
  }
  const num = Number(str);
  return Number.isFinite(num) ? num : null;
}

function cleanDate(val) {
  if (!val) return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  const str = String(val).trim();
  if (!str || str.toUpperCase() === 'NULL' || str.toUpperCase() === 'NA') {
    return '';
  }
  return str.slice(0, 10);
}

function normalizeDbRow(raw) {
  return {
    scheme_name: cleanStr(raw.scheme_name),
    display_kpi_name: cleanStr(raw.display_kpi_name),
    kpi_category: cleanStr(raw.kpi_category),
    dep_name: cleanStr(raw.dep_name),
    Ministry_Name: cleanStr(raw.Ministry_Name),
    sector_name: cleanStr(raw.sector_name),
    fromdate: cleanDate(raw.fromdate),
    todate: cleanDate(raw.todate),
    State_Code: cleanNum(raw.State_Code),
    StateName: cleanStr(raw.StateName),
    District_Code: cleanNum(raw.District_Code),
    DistrictName: cleanStr(raw.DistrictName),
    Critical_KPI: cleanStr(raw.Critical_KPI).toUpperCase() === 'Y',
    Target_Oriented: cleanStr(raw.Target_Oriented).toUpperCase() === 'Y',
    Reset_Frequency: cleanStr(raw.Reset_Frequency),
    Scheme_Granularity: cleanStr(raw.Scheme_Granularity),
    Data_Frequency: cleanStr(raw.Data_Frequency),
    Social_Category_Classification:
      cleanStr(raw.Social_Category_Classification).toUpperCase() === 'Y',
    Gender_Classification:
      cleanStr(raw.Gender_Classification).toUpperCase() === 'Y',
    Sectoral_KPI_Status:
      cleanStr(raw.Sectoral_KPI_Status).toUpperCase() === 'Y',
    Beneficiary_Oriented_Status:
      cleanStr(raw.Beneficiary_Oriented_Status).toUpperCase() === 'Y',
    Ministry_DGQI: cleanNum(raw.Ministry_DGQI),
    Scheme_DGQI_Score: cleanNum(raw.Scheme_DGQI_Score),
    Abs_District_Level_Value: cleanNum(raw.Abs_District_Level_Value),
    Abs_State_Level_Value: cleanNum(raw.Abs_State_Level_Value),
    Abs_National_Level_Value: cleanNum(raw.Abs_National_Level_Value),
    KPI_Type: cleanStr(raw.KPI_Type),
    Abs_District_Level_Unit: cleanStr(raw.Abs_District_Level_Unit),
    Abs_State_Level_Unit: cleanStr(raw.Abs_State_Level_Unit),
    Abs_National_Level_Unit: cleanStr(raw.Abs_National_Level_Unit),
    Ratio_NonRatio: cleanStr(raw['Ratio/NonRatio'] ?? raw.Ratio_NonRatio),
    Value_Geo_Level: cleanStr(raw.Value_Geo_Level),
  };
}

function extractDistinctFilters(rows) {
  const uniqueSorted = (getter) =>
    Array.from(new Set(rows.map(getter).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b)
    );

  const departmentsBySector = {};
  const districtsByState = {};

  for (const r of rows) {
    if (r.sector_name && r.dep_name) {
      if (!departmentsBySector[r.sector_name]) {
        departmentsBySector[r.sector_name] = new Set();
      }
      departmentsBySector[r.sector_name].add(r.dep_name);
    }
    if (r.StateName && r.DistrictName) {
      if (!districtsByState[r.StateName]) {
        districtsByState[r.StateName] = new Set();
      }
      districtsByState[r.StateName].add(r.DistrictName);
    }
  }

  return {
    periodicities: uniqueSorted((r) => r.Data_Frequency),
    granularities: uniqueSorted((r) => r.Scheme_Granularity),
    sectors: uniqueSorted((r) => r.sector_name),
    departments: uniqueSorted((r) => r.dep_name),
    departmentsBySector: Object.fromEntries(
      Object.entries(departmentsBySector).map(([k, set]) => [
        k,
        Array.from(set).sort((a, b) => a.localeCompare(b)),
      ])
    ),
    schemes: uniqueSorted((r) => r.scheme_name),
    states: uniqueSorted((r) => r.StateName),
    districtsByState: Object.fromEntries(
      Object.entries(districtsByState).map(([k, set]) => [
        k,
        Array.from(set).sort((a, b) => a.localeCompare(b)),
      ])
    ),
    kpiCategories: uniqueSorted((r) => r.kpi_category),
    kpiTypes: uniqueSorted((r) => r.KPI_Type),
    geoLevels: uniqueSorted((r) => r.Value_Geo_Level),
  };
}

async function fetchUnifiedRowsFromMssql(queryParams) {
  const pool = await getMssqlPool();
  const request = pool.request();

  const clauses = [];
  const addStringFilter = (paramName, columnSql, val) => {
    if (typeof val === 'string' && val.trim() && val.trim() !== 'All') {
      request.input(paramName, sql.VarChar(1000), val.trim());
      clauses.push(`LTRIM(RTRIM(${columnSql})) = @${paramName}`);
    }
  };

  addStringFilter('scheme', '[scheme_name]', queryParams.scheme);
  addStringFilter('sector', '[sector_name]', queryParams.sector);
  addStringFilter('department', '[dep_name]', queryParams.department);
  addStringFilter('granularity', '[Scheme_Granularity]', queryParams.granularity);
  addStringFilter('periodicity', '[Data_Frequency]', queryParams.periodicity);
  addStringFilter('state', '[StateName]', queryParams.state);
  addStringFilter('district', '[DistrictName]', queryParams.district);

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';

  const result = await request.query(`
    SELECT
      [scheme_name],
      [display_kpi_name],
      [kpi_category],
      [dep_name],
      [Ministry_Name],
      [sector_name],
      [fromdate],
      [todate],
      [State_Code],
      [StateName],
      [District_Code],
      [DistrictName],
      [Critical_KPI],
      [Target_Oriented],
      [Reset_Frequency],
      [Scheme_Granularity],
      [Data_Frequency],
      [Social_Category_Classification],
      [Gender_Classification],
      [Sectoral_KPI_Status],
      [Beneficiary_Oriented_Status],
      [Ministry_DGQI],
      [Scheme_DGQI_Score],
      [Abs_District_Level_Value],
      [Abs_State_Level_Value],
      [Abs_National_Level_Value],
      [KPI_Type],
      [Abs_District_Level_Unit],
      [Abs_State_Level_Unit],
      [Abs_National_Level_Unit],
      [Ratio/NonRatio],
      [Value_Geo_Level]
    FROM [dbo].[Unified_sample]
    ${whereSql}
  `);

  return result.recordset.map(normalizeDbRow);
}

function createCorsMiddleware() {
  const configuredOrigins = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  return (req, res, next) => {
    const reqOrigin = req.headers.origin;
    if (configuredOrigins.length > 0) {
      if (reqOrigin && configuredOrigins.includes(reqOrigin)) {
        res.setHeader('Access-Control-Allow-Origin', reqOrigin);
      }
    } else if (reqOrigin) {
      res.setHeader('Access-Control-Allow-Origin', reqOrigin);
    } else {
      res.setHeader('Access-Control-Allow-Origin', '*');
    }
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  };
}

function startBackendServer() {
  const app = express();
  app.use(express.json());
  app.use(createCorsMiddleware());

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      port: BACKEND_PORT,
      dbMode: isMssqlConfigured() ? 'mssql' : 'csv-db',
    });
  });

  app.get('/api/unified-data', async (req, res) => {
    try {
      let rows;
      let source = 'sample';

      if (isMssqlConfigured()) {
        rows = await fetchUnifiedRowsFromMssql(req.query);
        source = 'mssql';
      } else {
        const csvRows = loadCsvUnifiedRows();
        const sourceRows = csvRows.length > 0 ? csvRows : SAMPLE_UNIFIED_ROWS;
        const allNormalized = sourceRows.map(normalizeDbRow);
        const q = req.query || {};
        rows = allNormalized.filter((r) => {
          if (q.scheme && q.scheme !== 'All' && r.scheme_name !== String(q.scheme).trim()) return false;
          if (q.sector && q.sector !== 'All' && r.sector_name !== String(q.sector).trim()) return false;
          if (q.department && q.department !== 'All' && r.dep_name !== String(q.department).trim()) return false;
          if (q.granularity && q.granularity !== 'All' && r.Scheme_Granularity !== String(q.granularity).trim()) return false;
          if (q.periodicity && q.periodicity !== 'All' && r.Data_Frequency !== String(q.periodicity).trim()) return false;
          if (q.state && q.state !== 'All' && r.StateName !== String(q.state).trim()) return false;
          if (q.district && q.district !== 'All' && r.DistrictName !== String(q.district).trim()) return false;
          return true;
        });
        source = csvRows.length > 0 ? 'csv-db' : 'sample';
      }

      // Exclude unmapped placeholder records lacking sector/department metadata & metrics
      rows = rows.filter(
        (r) => r.scheme_name && r.sector_name && r.dep_name && r.dep_name !== '-1'
      );

      const filters = extractDistinctFilters(rows);

      res.json({
        source,
        count: rows.length,
        filters,
        rows,
      });
    } catch (err) {
      console.error('Error querying Unified_sample:', err?.message || err);
      res.status(500).json({
        error: 'Unable to fetch records from database',
      });
    }
  });

  app.listen(BACKEND_PORT, '0.0.0.0', () => {
    console.log(
      `Backend API server running on http://0.0.0.0:${BACKEND_PORT} (DB mode: ${
        isMssqlConfigured() ? 'mssql' : 'csv-db'
      })`
    );
  });
}

startBackendServer();
