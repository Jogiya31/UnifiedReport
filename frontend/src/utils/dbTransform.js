const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function formatDbDate(isoDate) {
  if (!isoDate) return '';
  const parts = String(isoDate).slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  const [y, m, d] = parts;
  const monthIdx = Number(m) - 1;
  const mon = MONTHS[monthIdx] ?? m;
  return `${d}-${mon}-${y}`;
}

export function formatDateRange(fromdate, todate) {
  const f = formatDbDate(fromdate);
  const t = formatDbDate(todate);
  if (f && t) return `${f} to ${t}`;
  return f || t || 'N/A';
}

export function inferKpiKind(ratioNonRatio, unit) {
  const u = (unit || '').trim();
  if ((ratioNonRatio || '').toUpperCase() === 'R' || u === '%') {
    return 'Percent';
  }
  if (/rs\.?|inr|\bcrore\b|us\s*\$|us\s*dollar|₹/i.test(u)) {
    return 'Currency';
  }
  return 'Numerical';
}

export function extractGenderTag(kpiName) {
  const name = kpiName || '';
  if (/transgender/i.test(name)) return 'Transgender';
  if (/\bfemale\b|\bwomen\b|\bgirl\b/i.test(name)) return 'Female';
  if (/\bmale\b|\bmen\b/i.test(name)) return 'Male';
  return 'Other';
}

export function extractSocialTag(kpiName) {
  const name = kpiName || '';
  if (/sc\s*\/\s*st|\bsc\s+(?:and|or|&)?\s*st\b|\bscst\b/i.test(name)) {
    return 'SC/ST';
  }
  if (/\(SC\b|\bSC\b|-SC\b/i.test(name)) return 'SC Category';
  if (/\(ST\b|\bST\b|-ST\b/i.test(name)) return 'ST Category';
  if (/\(OBC\b|\bOBC\b|-OBC\b/i.test(name)) return 'OBC Category';
  if (/minority/i.test(name)) return 'Minority';
  return 'Other';
}

export function inferStateGroup(kpiName, kind) {
  if (kind === 'Currency') return 'Currency';
  if (kind === 'Percent') return 'Percent';
  const name = (kpiName || '').toLowerCase();
  if (name.includes('personday')) return 'EmploymentDays';
  if (name.includes('employment') && !name.includes('personday')) return 'EmploymentNo';
  return 'Numerical';
}

function makeSafeId(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

export const ALL_SCHEMES_ID = '__all_schemes__';
export const ALL_KPIS_ID = '__all_kpis__';
export const ALL_SCHEMES_NAME = 'All Schemes';

export function buildAllSchemesOption(schemes) {
  return {
    id: ALL_SCHEMES_ID,
    name: ALL_SCHEMES_NAME,
    sector: 'All',
    ministry: 'All',
    department: 'All',
    granularity: 'All',
    periodicity: 'All',
    dgqiSchemeScore: 'N/A',
    dgqiMinistryScore: 'N/A',
    kpis: schemes.flatMap((scheme) =>
      scheme.kpis.map((kpi) => ({ ...kpi, schemeName: scheme.name }))
    ),
  };
}

const BOOLEAN_ROW_FIELDS = [
  'Critical_KPI',
  'Target_Oriented',
  'Social_Category_Classification',
  'Gender_Classification',
  'Sectoral_KPI_Status',
  'Beneficiary_Oriented_Status',
];

const NUMERIC_ROW_FIELDS = [
  'State_Code',
  'District_Code',
  'Ministry_DGQI',
  'Scheme_DGQI_Score',
  'Abs_District_Level_Value',
  'Abs_State_Level_Value',
  'Abs_National_Level_Value',
];

function cleanNormalizedString(value) {
  if (value === null || value === undefined) return '';
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  const text = String(value).replace(/\s+/g, ' ').trim();
  const upper = text.toUpperCase();
  if (upper === 'NULL' || upper === 'NA') return '';
  return text;
}

function cleanNormalizedNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const text = String(value).trim();
  if (!text || text.toUpperCase() === 'NULL' || text.toUpperCase() === 'NA') {
    return null;
  }
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : null;
}

export function isValidUnifiedRow(row) {
  return Boolean(
    row &&
      row.scheme_name &&
      row.sector_name &&
      row.dep_name &&
      row.dep_name !== '-1'
  );
}

export function normalizeUnifiedReportRow(row) {
  const normalized = {};

  for (const [key, value] of Object.entries(row || {})) {
    if (NUMERIC_ROW_FIELDS.includes(key)) {
      normalized[key] = cleanNormalizedNumber(value);
    } else if (typeof value === 'boolean') {
      normalized[key] = value;
    } else {
      normalized[key] = cleanNormalizedString(value);
    }
  }

  for (const field of BOOLEAN_ROW_FIELDS) {
    normalized[field] =
      typeof normalized[field] === 'boolean'
        ? normalized[field]
        : String(normalized[field] ?? '').trim().toUpperCase() === 'Y';
  }

  normalized.Ratio_NonRatio = cleanNormalizedString(
    row?.['Ratio/NonRatio'] ?? normalized.Ratio_NonRatio
  );

  return normalized;
}

export function buildFilterOptionsFromRows(rows) {
  const isFilterValue = (value) => {
    const text = String(value ?? '').trim();
    return text !== '' && text.toUpperCase() !== 'NA' && text !== '-1';
  };
  const uniqueSorted = (getValue) =>
    Array.from(
      new Set(
        rows
          .map(getValue)
          .filter(isFilterValue)
          .map((value) => String(value).trim())
      )
    ).sort((a, b) => a.localeCompare(b));
  const departmentsBySector = {};
  const districtsByState = {};

  for (const row of rows) {
    if (isFilterValue(row.sector_name) && isFilterValue(row.dep_name)) {
      (departmentsBySector[row.sector_name] ??= new Set()).add(row.dep_name);
    }
    if (isFilterValue(row.StateName) && isFilterValue(row.DistrictName)) {
      (districtsByState[row.StateName] ??= new Set()).add(row.DistrictName);
    }
  }

  const sortedValues = (values) =>
    Array.from(values).sort((a, b) => a.localeCompare(b));

  return {
    periodicities: uniqueSorted((row) => row.Data_Frequency),
    granularities: uniqueSorted((row) => row.Scheme_Granularity),
    sectors: uniqueSorted((row) => row.sector_name),
    departments: uniqueSorted((row) => row.dep_name),
    departmentsBySector: Object.fromEntries(
      Object.entries(departmentsBySector).map(([sector, departments]) => [
        sector,
        sortedValues(departments),
      ])
    ),
    schemes: uniqueSorted((row) => row.scheme_name),
    states: uniqueSorted((row) => row.StateName),
    districtsByState: Object.fromEntries(
      Object.entries(districtsByState).map(([state, districts]) => [
        state,
        sortedValues(districts),
      ])
    ),
    kpiCategories: uniqueSorted((row) => row.kpi_category),
    kpiTypes: uniqueSorted((row) => row.KPI_Type),
    geoLevels: uniqueSorted((row) => row.Value_Geo_Level),
  };
}

function pickValueAndUnit(row, level) {
  if (level === 'district') {
    const val =
      row.Abs_District_Level_Value ??
      row.Abs_State_Level_Value ??
      row.Abs_National_Level_Value ??
      0;
    const unit =
      row.Abs_District_Level_Unit ||
      row.Abs_State_Level_Unit ||
      row.Abs_National_Level_Unit ||
      (row.Ratio_NonRatio === 'R' ? '%' : 'No.');
    return { val, unit };
  }
  if (level === 'state') {
    const val =
      row.Abs_State_Level_Value ??
      row.Abs_National_Level_Value ??
      row.Abs_District_Level_Value ??
      0;
    const unit =
      row.Abs_State_Level_Unit ||
      row.Abs_National_Level_Unit ||
      row.Abs_District_Level_Unit ||
      (row.Ratio_NonRatio === 'R' ? '%' : 'No.');
    return { val, unit };
  }
  const val =
    row.Abs_National_Level_Value ??
    row.Abs_State_Level_Value ??
    row.Abs_District_Level_Value ??
    0;
  const unit =
    row.Abs_National_Level_Unit ||
    row.Abs_State_Level_Unit ||
    row.Abs_District_Level_Unit ||
    (row.Ratio_NonRatio === 'R' ? '%' : 'No.');
  return { val, unit };
}

export function buildNationalSchemesFromRows(rows) {
  const schemeMap = new Map();

  for (const row of rows) {
    const schemeName = row.scheme_name || 'Unnamed Scheme';
    const schemeId = makeSafeId(schemeName);

    if (!schemeMap.has(schemeId)) {
      schemeMap.set(schemeId, {
        id: schemeId,
        name: schemeName,
        sector: row.sector_name || 'Other',
        ministry: row.Ministry_Name || row.dep_name || 'N/A',
        department: row.dep_name || row.Ministry_Name || 'N/A',
        granularity: row.Scheme_Granularity || 'Others',
        periodicity: row.Data_Frequency || 'Monthly',
        dgqiSchemeScore: row.Scheme_DGQI_Score ?? 'N/A',
        dgqiMinistryScore: row.Ministry_DGQI ?? 'N/A',
        kpiMap: new Map(),
      });
    }

    const scheme = schemeMap.get(schemeId);
    if (scheme.dgqiSchemeScore === 'N/A' && row.Scheme_DGQI_Score !== null) {
      scheme.dgqiSchemeScore = row.Scheme_DGQI_Score;
    }
    if (scheme.dgqiMinistryScore === 'N/A' && row.Ministry_DGQI !== null) {
      scheme.dgqiMinistryScore = row.Ministry_DGQI;
    }

    const kpiName = row.display_kpi_name || 'Unnamed KPI';
    const kpiKey = kpiName.toLowerCase();
    const { val, unit } = pickValueAndUnit(row, 'national');
    const kind = inferKpiKind(row.Ratio_NonRatio, unit);

    if (!scheme.kpiMap.has(kpiKey)) {
      scheme.kpiMap.set(kpiKey, {
        id: `${schemeId}__${makeSafeId(kpiName)}`,
        name: kpiName,
        kpiCategory: row.kpi_category || 'P',
        dataTimeRange: formatDateRange(row.fromdate, row.todate),
        unit,
        value: Number(val) || 0,
        kind,
        valueType: row.KPI_Type || 'Cumulative',
        frequency: row.Data_Frequency || scheme.periodicity,
        isBeneficiary: Boolean(row.Beneficiary_Oriented_Status),
        isCritical: Boolean(row.Critical_KPI),
        isSectoral: Boolean(row.Sectoral_KPI_Status),
        isTarget: Boolean(row.Target_Oriented),
        isGender: Boolean(row.Gender_Classification),
        genderGroup: /sanctioned/i.test(kpiName)
          ? 'Sanctioned Houses'
          : 'Completed Houses',
        genderTag: row.Gender_Classification ? extractGenderTag(kpiName) : undefined,
        isSocial: Boolean(row.Social_Category_Classification),
        socialGroup: 'Completed Houses',
        socialTag: row.Social_Category_Classification
          ? extractSocialTag(kpiName)
          : undefined,
      });
    } else {
      // If multiple rows share the same national KPI, prefer National geo-level or non-zero value
      const existing = scheme.kpiMap.get(kpiKey);
      if (
        (row.Value_Geo_Level === 'National' && val !== null && val !== undefined) ||
        ((existing.value === 0 || existing.value === null) && val)
      ) {
        existing.value = Number(val) || 0;
      }
    }
  }

  return Array.from(schemeMap.values())
    .map(({ kpiMap, ...rest }) => ({
      ...rest,
      kpis: Array.from(kpiMap.values()),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function buildStateKpisFromRows(
  rows,
  schemeName,
  selectedStateName,
  selectedDistrictName,
  filters
) {
  const allSchemes = schemeName === ALL_SCHEMES_NAME;
  const matching = rows.filter((r) => {
    if (!allSchemes && r.scheme_name !== schemeName) return false;
    if (selectedStateName && selectedStateName !== 'All' && r.StateName !== selectedStateName) {
      return false;
    }
    if (
      selectedDistrictName &&
      selectedDistrictName !== 'ALL' &&
      r.DistrictName !== selectedDistrictName
    ) {
      return false;
    }
    if (filters.periodicity !== 'All' && r.Data_Frequency !== filters.periodicity) {
      return false;
    }
    if (
      filters.beneficiaryKpi === 'Beneficiary KPIs' &&
      !r.Beneficiary_Oriented_Status
    ) {
      return false;
    }
    if (
      filters.beneficiaryKpi === 'Non-Beneficiary KPIs' &&
      r.Beneficiary_Oriented_Status
    ) {
      return false;
    }
    if (filters.criticalKpi === 'Critical KPIs' && !r.Critical_KPI) return false;
    if (filters.criticalKpi === 'Non-Critical KPIs' && r.Critical_KPI) return false;
    if (filters.sectoralKpi === 'Sectoral KPIs' && !r.Sectoral_KPI_Status) {
      return false;
    }
    if (filters.sectoralKpi === 'Non-Sectoral KPIs' && r.Sectoral_KPI_Status) {
      return false;
    }
    if (filters.targetKpi === 'Target KPIs' && !r.Target_Oriented) return false;
    if (filters.targetKpi === 'Non-Target KPIs' && r.Target_Oriented) return false;
    return true;
  });

  const level =
    selectedDistrictName && selectedDistrictName !== 'ALL' ? 'district' : 'state';

  const kpiAgg = new Map();

  for (const row of matching) {
    const kpiName = row.display_kpi_name || 'Unnamed KPI';
    const key = `${allSchemes ? `${row.scheme_name}::` : ''}${kpiName.toLowerCase()}`;
    const { val, unit } = pickValueAndUnit(row, level);
    const kind = inferKpiKind(row.Ratio_NonRatio, unit);

    if (!kpiAgg.has(key)) {
      kpiAgg.set(key, {
        id: `${makeSafeId(allSchemes ? row.scheme_name : schemeName)}__${makeSafeId(kpiName)}`,
        schemeName: row.scheme_name,
        name: kpiName,
        kpiCategory: row.kpi_category || 'P',
        dataTimeRange: formatDateRange(row.fromdate, row.todate),
        unit,
        dynDistLabel: row.DistrictName || row.StateName || '',
        sumVal: Number(val) || 0,
        count: 1,
        kind,
        stateGroup: inferStateGroup(kpiName, kind),
        valueType: row.KPI_Type || 'Cumulative',
        frequency: row.Data_Frequency || 'Monthly',
        isBeneficiary: Boolean(row.Beneficiary_Oriented_Status),
        isCritical: Boolean(row.Critical_KPI),
        isSectoral: Boolean(row.Sectoral_KPI_Status),
        isTarget: Boolean(row.Target_Oriented),
        isGender: Boolean(row.Gender_Classification),
        genderTag: row.Gender_Classification ? extractGenderTag(kpiName) : undefined,
        isSocial: Boolean(row.Social_Category_Classification),
        socialTag: row.Social_Category_Classification
          ? extractSocialTag(kpiName)
          : undefined,
      });
    } else {
      const entry = kpiAgg.get(key);
      entry.sumVal += Number(val) || 0;
      entry.count += 1;
    }
  }

  return Array.from(kpiAgg.values()).map((item) => ({
    ...item,
    value:
      item.kind === 'Percent' && item.count > 1
        ? Number((item.sumVal / item.count).toFixed(2))
        : Number(item.sumVal.toFixed(5)),
  }));
}
