import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const LOCAL_CSV_PATH = path.join(__dirname, 'data', 'Unified_sample.csv');
const PUBLIC_CSV_PATH = path.resolve(
  __dirname,
  '../public/assets/aistudio/Untitled_spreadsheet_-_Sheet1_d5e6f18b.csv'
);
const CSV_FILE_PATH = fs.existsSync(LOCAL_CSV_PATH)
  ? LOCAL_CSV_PATH
  : PUBLIC_CSV_PATH;

const COLUMNS = [
  'scheme_name',
  'display_kpi_name',
  'kpi_category',
  'dep_name',
  'Ministry_Name',
  'sector_name',
  'fromdate',
  'todate',
  'State_Code',
  'StateName',
  'District_Code',
  'DistrictName',
  'Critical_KPI',
  'Target_Oriented',
  'Reset_Frequency',
  'Scheme_Granularity',
  'Data_Frequency',
  'Social_Category_Classification',
  'Gender_Classification',
  'Sectoral_KPI_Status',
  'Beneficiary_Oriented_Status',
  'Ministry_DGQI',
  'Scheme_DGQI_Score',
  'Abs_District_Level_Value',
  'Abs_State_Level_Value',
  'Abs_National_Level_Value',
  'KPI_Type',
  'Abs_District_Level_Unit',
  'Abs_State_Level_Unit',
  'Abs_National_Level_Unit',
  'Ratio_NonRatio',
  'Value_Geo_Level',
];

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

let cachedRawRows = null;

export function loadCsvUnifiedRows() {
  if (cachedRawRows) return cachedRawRows;

  if (!fs.existsSync(CSV_FILE_PATH)) {
    return [];
  }

  const text = fs.readFileSync(CSV_FILE_PATH, 'utf8');
  const lines = text.split(/\r?\n/).filter((l) => l.length > 0);
  const rows = [];

  for (let i = 0; i < lines.length; i++) {
    let cols = parseCsvLine(lines[i]);

    // Merge wrapped rows where columns 0..11 appear on line i and columns 12..31 continue on line i+1
    if (
      cols.length === 32 &&
      cols[0] !== '' &&
      cols[12] === '' &&
      cols[31] === '' &&
      i + 1 < lines.length
    ) {
      const nextCols = parseCsvLine(lines[i + 1]);
      if (nextCols[0] === '' && nextCols[1] !== '') {
        cols = [...cols.slice(0, 12), ...nextCols.slice(1, 21)];
        i++;
      }
    }

    if (cols.length !== COLUMNS.length) continue;

    const record = {};
    for (let c = 0; c < COLUMNS.length; c++) {
      record[COLUMNS[c]] = cols[c];
    }
    rows.push(record);
  }

  cachedRawRows = rows;
  return cachedRawRows;
}
