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
  if (/rs\.?|inr|\bcrore\b|million\s*us\$|₹/i.test(u)) {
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
  if (/sc\s*\/\s*st|\bsc\s+st\b|\bscst\b|sc\s*&\s*st/i.test(name)) return 'SC/ST';
  if (/\(SC\)|\bSC\b|-SC\b/i.test(name)) return 'SC Category';
  if (/\(ST\)|\bST\b|-ST\b/i.test(name)) return 'ST Category';
  if (/\(OBC\)|\bOBC\b/i.test(name)) return 'OBC Category';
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
  const matching = rows.filter((r) => {
    if (r.scheme_name !== schemeName) return false;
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
    const key = kpiName.toLowerCase();
    const { val, unit } = pickValueAndUnit(row, level);
    const kind = inferKpiKind(row.Ratio_NonRatio, unit);

    if (!kpiAgg.has(key)) {
      kpiAgg.set(key, {
        id: `${makeSafeId(schemeName)}__${makeSafeId(kpiName)}`,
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
