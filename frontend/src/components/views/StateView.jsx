import { useEffect, useMemo, useState } from 'react';
import { Bar, Doughnut } from 'react-chartjs-2';
import {
  centerTextPlugin,
  formatExactValue,
  formatIndianCompact,
  lollipopDotPlugin,
} from '../../utils/chartSetup';
import {
  ALL_KPIS_ID,
  ALL_SCHEMES_ID,
  ALL_SCHEMES_NAME,
  buildAllSchemesOption,
  buildStateKpisFromRows,
} from '../../utils/dbTransform';
import { exportToExcel } from '../../utils/exportUtils';
import { ExportButtons } from '../ExportButtons';
import { SearchableSelect } from '../SearchableSelect';
import {
  FILTER_LABEL_CLASS,
  FILTER_SELECT_CLASS,
} from '../StateFilterStrip';
import { StateFilterStrip } from '../StateFilterStrip';

const GENDER_COLORS = {
  Male: '#4f81bd',
  Female: '#c0507a',
  Transgender: '#b04de5',
  Other: '#849eb8',
};

const GENDER_TAG_ORDER = new Map([
  ['Male', 0],
  ['Female', 1],
  ['Transgender', 2],
  ['Other', 3],
]);

const SOCIAL_COLORS = {
  'SC Category': '#d49a2a',
  'ST Category': '#9e473c',
  'SC/ST': '#97c188',
  'OBC Category': '#7ebc79',
  Minority: '#b497bd',
  Other: '#849eb8',
};

const SOCIAL_TAG_ORDER = new Map([
  ['SC Category', 0],
  ['ST Category', 1],
  ['SC/ST', 2],
  ['OBC Category', 3],
  ['Minority', 4],
  ['Other', 5],
]);

function isRatioDistributionKpi(kpi) {
  return (
    kpi.kind === 'Percent' ||
    /\b(?:ger|parity\s+index)\b/i.test(kpi.name || '')
  );
}

function getNormalizedGenderTag(kpi) {
  if (kpi.genderTag && kpi.genderTag !== 'Other') return kpi.genderTag;
  const name = kpi.name || '';
  if (/\bwoman\b|\bgirls?\b/i.test(name)) return 'Female';
  if (/\bboys?\b|\bman\b/i.test(name)) return 'Male';
  return kpi.genderTag || 'Other';
}

function cleanDistributionMetricName(raw) {
  const original = String(raw ?? '').trim();
  let s = original
    .replace(/\benrolmens?\b/gi, 'Enrolments')
    .replace(/\btransgenders\b/gi, 'Transgender')
    .replace(/\bbeneficiar(?:y|ies)\b/gi, 'Beneficiaries')
    .replace(/\btrained\b/gi, 'Trained')
    .replace(
      /\(\s*(?:(?:SC|ST|OBC|GEN|General|Minority|Male|Female|Transgender|Women|Woman|Men|Girls?|Boys?)\s*[/,&]?\s*)+\)/gi,
      ''
    )
    .replace(
      /\b(?:SC\s*\/\s*ST|SC\s+(?:and|or|&)\s+ST|SCST|SC|ST|OBC|GEN|Minority)\b/gi,
      ''
    )
    .replace(
      /\b(?:Transgender|Females?|Males?|Women|Woman|Men|Girls?|Boys?)\b/gi,
      ''
    )
    .replace(/^\s*(?:Total|No\.?\s*of|Number\s+of|Count\s+for)\s+/i, '')
    .replace(/[\s\-–—,&/]+$/g, '')
    .replace(/^[\s\-–—,&/]+/g, '')
    .replace(/\s+(?:to|for|of|by|with|in|against|out)$/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!s) return original;
  if (/^enrolments?$/i.test(s)) return 'Enrolments';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function getGenderDistributionName(kpiName) {
  const name = String(kpiName ?? '').trim();
  if (/workers\s+against\s+active\s+workers/i.test(name)) {
    return 'Active Workers';
  }
  if (/persondays\s+out\s+of\s+total\s+persondays/i.test(name)) {
    return 'Employment Generated (in PersonDays)';
  }
  return cleanDistributionMetricName(name);
}

function getSocialDistributionName(kpiName) {
  const name = String(kpiName ?? '').trim();
  if (/workers\s+against\s+active\s+workers/i.test(name)) {
    return 'Active Workers';
  }
  if (/persondays\s+out\s+of\s+total\s+persondays/i.test(name)) {
    return 'Employment Generated (in PersonDays)';
  }
  return cleanDistributionMetricName(name);
}

function wrapStateTickLabel(name) {
  const text = String(name ?? '').trim();
  if (text.length <= 24) return text;
  const words = text.split(/\s+/);
  let line1 = '';
  let idx = 0;
  while (idx < words.length) {
    const next = line1 ? `${line1} ${words[idx]}` : words[idx];
    if (next.length > 22 && line1) break;
    line1 = next;
    idx += 1;
  }
  const rest = words.slice(idx).join(' ');
  if (!rest) return line1;
  const line2 = rest.length > 24 ? `${rest.slice(0, 22)}..` : rest;
  return [line1, line2];
}

function getSageGradientColor(value, minVal, maxVal) {
  const t =
    maxVal > minVal
      ? Math.max(0, Math.min(1, (value - minVal) / (maxVal - minVal)))
      : 1;
  const r = Math.round(202 + (115 - 202) * t);
  const g = Math.round(220 + (148 - 220) * t);
  const b = Math.round(190 + (98 - 190) * t);
  return `rgb(${r}, ${g}, ${b})`;
}

export function StateView({
  rawRows,
  schemes,
  filterOptions,
  selectedSchemeId,
  onSelectSchemeId,
  selectedStateName,
  onSelectStateName,
  filters,
  onUpdateFilters,
}) {
  const statesList = filterOptions?.states ?? [];
  const allSchemesSelected = selectedSchemeId === ALL_SCHEMES_ID;

  const matchingSchemes = useMemo(() => {
    const allowedSchemesForState =
      selectedStateName === 'All'
        ? null
        : new Set(
            rawRows
              .filter((r) => r.StateName === selectedStateName)
              .map((r) => r.scheme_name)
          );

    return schemes.filter((s) => {
      if (allowedSchemesForState && !allowedSchemesForState.has(s.name))
        return false;
      if (filters.granularity !== 'All' && s.granularity !== filters.granularity)
        return false;
      if (filters.sector !== 'All' && s.sector !== filters.sector) return false;
      if (filters.department !== 'All' && s.department !== filters.department)
        return false;
      return true;
    });
  }, [
    rawRows,
    schemes,
    selectedStateName,
    filters.granularity,
    filters.sector,
    filters.department,
  ]);

  useEffect(() => {
    if (allSchemesSelected) return;
    if (
      matchingSchemes.length > 0 &&
      !matchingSchemes.some((s) => s.id === selectedSchemeId)
    ) {
      onSelectSchemeId(matchingSchemes[0].id);
    }
  }, [matchingSchemes, selectedSchemeId, onSelectSchemeId]);

  const scheme = useMemo(
    () => {
      if (allSchemesSelected) {
        return matchingSchemes.length > 0
          ? buildAllSchemesOption(matchingSchemes)
          : null;
      }
      return (
        matchingSchemes.find((s) => s.id === selectedSchemeId) ??
        matchingSchemes[0] ??
        null
      );
    },
    [allSchemesSelected, matchingSchemes, selectedSchemeId]
  );

  const stateRows = useMemo(() => {
    if (!allSchemesSelected) return rawRows;
    const schemeNames = new Set(matchingSchemes.map((item) => item.name));
    return rawRows.filter((row) => schemeNames.has(row.scheme_name));
  }, [allSchemesSelected, matchingSchemes, rawRows]);

  const stateDistricts = useMemo(() => {
    if (!filterOptions?.districtsByState || selectedStateName === 'All') {
      return [];
    }
    return filterOptions.districtsByState[selectedStateName] ?? [];
  }, [filterOptions, selectedStateName]);

  const [selectedDistrictName, setSelectedDistrictName] = useState('ALL');

  useEffect(() => {
    setSelectedDistrictName('ALL');
  }, [selectedStateName]);

  const stateKpis = useMemo(() => {
    if (!scheme) return [];
    return buildStateKpisFromRows(
      stateRows,
      scheme.name,
      selectedStateName,
      selectedDistrictName,
      filters
    );
  }, [stateRows, scheme, selectedStateName, selectedDistrictName, filters]);

  const [selectedKpiId, setSelectedKpiId] = useState('');

  useEffect(() => {
    if (selectedKpiId === ALL_KPIS_ID) return;
    if (stateKpis.some((kpi) => kpi.id === selectedKpiId)) return;
    setSelectedKpiId(stateKpis[0]?.id ?? '');
  }, [
    scheme?.id,
    selectedStateName,
    selectedDistrictName,
    selectedKpiId,
    stateKpis,
  ]);

  const [kpiSortAsc, setKpiSortAsc] = useState(true);

  const sortedStateKpis = useMemo(() => {
    const copy = [...stateKpis];
    copy.sort((a, b) =>
      kpiSortAsc
        ? a.name.localeCompare(b.name)
        : b.name.localeCompare(a.name)
    );
    return copy;
  }, [stateKpis, kpiSortAsc]);

  const activeKpi = useMemo(
    () =>
      selectedKpiId === ALL_KPIS_ID
        ? null
        : stateKpis.find((k) => k.id === selectedKpiId) ?? stateKpis[0] ?? null,
    [stateKpis, selectedKpiId]
  );

  const stateWiseDistribution = useMemo(() => {
    if (!activeKpi || !scheme) return [];
    const targetSchemeName = activeKpi.schemeName || scheme.name;
    const byState = new Map();

    for (const r of rawRows) {
      if (r.scheme_name !== targetSchemeName) continue;
      if ((r.display_kpi_name || 'Unnamed KPI') !== activeKpi.name) continue;
      if (
        !r.StateName ||
        r.StateName.toUpperCase() === 'NA' ||
        r.StateName === '-1'
      ) {
        continue;
      }
      if (
        filters.periodicity !== 'All' &&
        r.Data_Frequency !== filters.periodicity
      ) {
        continue;
      }
      if (
        filters.beneficiaryKpi === 'Beneficiary KPIs' &&
        !r.Beneficiary_Oriented_Status
      ) {
        continue;
      }
      if (
        filters.beneficiaryKpi === 'Non-Beneficiary KPIs' &&
        r.Beneficiary_Oriented_Status
      ) {
        continue;
      }
      if (filters.criticalKpi === 'Critical KPIs' && !r.Critical_KPI) {
        continue;
      }
      if (filters.criticalKpi === 'Non-Critical KPIs' && r.Critical_KPI) {
        continue;
      }
      if (
        filters.sectoralKpi === 'Sectoral KPIs' &&
        !r.Sectoral_KPI_Status
      ) {
        continue;
      }
      if (
        filters.sectoralKpi === 'Non-Sectoral KPIs' &&
        r.Sectoral_KPI_Status
      ) {
        continue;
      }
      if (filters.targetKpi === 'Target KPIs' && !r.Target_Oriented) continue;
      if (filters.targetKpi === 'Non-Target KPIs' && r.Target_Oriented) {
        continue;
      }

      const rawVal =
        r.Abs_State_Level_Value ??
        r.Abs_National_Level_Value ??
        r.Abs_District_Level_Value ??
        0;
      const numVal = Number(rawVal) || 0;
      const entry = byState.get(r.StateName) ?? {
        state: r.StateName,
        sum: 0,
        count: 0,
      };
      entry.sum += numVal;
      entry.count += 1;
      byState.set(r.StateName, entry);
    }

    return Array.from(byState.values())
      .map((entry) => ({
        state: entry.state,
        value:
          activeKpi.kind === 'Percent' && entry.count > 1
            ? Number((entry.sum / entry.count).toFixed(2))
            : Number(entry.sum.toFixed(5)),
      }))
      .sort((a, b) => b.value - a.value);
  }, [activeKpi, scheme, rawRows, filters]);

  const stateWiseBounds = useMemo(() => {
    if (stateWiseDistribution.length === 0) return { min: 0, max: 0 };
    const vals = stateWiseDistribution.map((d) => d.value);
    return {
      min: Math.min(0, ...vals),
      max: Math.max(...vals),
    };
  }, [stateWiseDistribution]);

  const counts = useMemo(
    () => ({
      total: stateKpis.length,
      beneficiary: stateKpis.filter((k) => k.isBeneficiary).length,
      critical: stateKpis.filter((k) => k.isCritical).length,
      sectoral: stateKpis.filter((k) => k.isSectoral).length,
      target: stateKpis.filter((k) => k.isTarget).length,
      gender: stateKpis.filter((k) => k.isGender).length,
      social: stateKpis.filter((k) => k.isSocial).length,
    }),
    [stateKpis]
  );

  const hasEmploymentGroups = useMemo(
    () =>
      stateKpis.some(
        (k) => k.stateGroup === 'EmploymentNo' || k.stateGroup === 'EmploymentDays'
      ),
    [stateKpis]
  );

  const numericalKpis = useMemo(
    () =>
      stateKpis
        .filter((k) =>
          hasEmploymentGroups ? k.stateGroup === 'Numerical' : k.kind === 'Numerical'
        )
        .sort((a, b) => b.value - a.value),
    [stateKpis, hasEmploymentGroups]
  );

  const currencyKpis = useMemo(
    () =>
      stateKpis
        .filter((k) =>
          hasEmploymentGroups ? k.stateGroup === 'Currency' : k.kind === 'Currency'
        )
        .sort((a, b) => b.value - a.value),
    [stateKpis, hasEmploymentGroups]
  );

  const percentKpis = useMemo(
    () =>
      stateKpis
        .filter((k) =>
          hasEmploymentGroups ? k.stateGroup === 'Percent' : k.kind === 'Percent'
        )
        .sort((a, b) => b.value - a.value),
    [stateKpis, hasEmploymentGroups]
  );

  const employmentNoKpis = useMemo(
    () =>
      stateKpis
        .filter((k) => k.stateGroup === 'EmploymentNo')
        .sort((a, b) => b.value - a.value),
    [stateKpis]
  );

  const employmentDaysKpis = useMemo(
    () =>
      stateKpis
        .filter((k) => k.stateGroup === 'EmploymentDays')
        .sort((a, b) => b.value - a.value),
    [stateKpis]
  );

  const kpiChartCount = [
    numericalKpis,
    currencyKpis,
    percentKpis,
    ...(hasEmploymentGroups ? [employmentNoKpis, employmentDaysKpis] : []),
  ].filter((items) => items.length > 0).length;

  const kpiChartGridClass =
    kpiChartCount === 1
      ? 'lg:grid-cols-1'
      : kpiChartCount === 2
        ? 'lg:grid-cols-2'
        : kpiChartCount === 4
          ? 'lg:grid-cols-4'
          : kpiChartCount >= 5
            ? 'lg:grid-cols-5'
            : 'lg:grid-cols-3';

  const socialDistributions = useMemo(() => {
    const rawItems = stateKpis.filter((k) => k.isSocial && k.socialTag);
    const nonRatioItems = rawItems.filter((k) => !isRatioDistributionKpi(k));
    const items = nonRatioItems.length > 0 ? nonRatioItems : rawItems;

    const hasSplitCategories = items.some(
      (k) => k.socialTag !== 'SC/ST' && k.socialTag !== 'Other'
    );
    const filteredItems = hasSplitCategories
      ? items.filter((k) => k.socialTag !== 'SC/ST')
      : items;

    const groups = new Map();
    for (const kpi of filteredItems) {
      const groupName = getSocialDistributionName(kpi.name);
      if (!groups.has(groupName)) {
        groups.set(groupName, new Map());
      }
      const byTag = groups.get(groupName);
      const tag = kpi.socialTag ?? 'Other';
      const existing = byTag.get(tag);
      if (!existing) {
        byTag.set(tag, { ...kpi });
      } else {
        existing.value = Number(existing.value || 0) + Number(kpi.value || 0);
      }
    }

    return Array.from(groups, ([name, byTag]) => ({
      name,
      items: Array.from(byTag.values()).sort(
        (a, b) =>
          (SOCIAL_TAG_ORDER.get(a.socialTag) ?? 99) -
          (SOCIAL_TAG_ORDER.get(b.socialTag) ?? 99)
      ),
    }));
  }, [stateKpis]);

  const activeSocialLegendTags = useMemo(() => {
    const seen = new Set();
    for (const group of socialDistributions) {
      for (const item of group.items) {
        if (item.socialTag) seen.add(item.socialTag);
      }
    }
    if (seen.size === 0) return [];
    return [
      'SC Category',
      'ST Category',
      'SC/ST',
      'OBC Category',
      'Minority',
      'Other',
    ].filter((tag) => seen.has(tag));
  }, [socialDistributions]);

  const genderDistributions = useMemo(() => {
    const rawItems = stateKpis.filter((k) => k.isGender && k.genderTag);
    const nonRatioItems = rawItems.filter((k) => !isRatioDistributionKpi(k));
    const items = nonRatioItems.length > 0 ? nonRatioItems : rawItems;

    const groups = new Map();
    for (const kpi of items) {
      const groupName = getGenderDistributionName(kpi.name);
      if (!groups.has(groupName)) {
        groups.set(groupName, new Map());
      }
      const byTag = groups.get(groupName);
      const tag = getNormalizedGenderTag(kpi);
      const existing = byTag.get(tag);
      if (!existing) {
        byTag.set(tag, { ...kpi, genderTag: tag });
      } else {
        existing.value = Number(existing.value || 0) + Number(kpi.value || 0);
      }
    }

    return Array.from(groups, ([name, byTag]) => ({
      name,
      items: Array.from(byTag.values()).sort(
        (a, b) =>
          (GENDER_TAG_ORDER.get(a.genderTag) ?? 99) -
          (GENDER_TAG_ORDER.get(b.genderTag) ?? 99)
      ),
    }));
  }, [stateKpis]);

  const activeGenderLegendTags = useMemo(() => {
    const seen = new Set();
    for (const group of genderDistributions) {
      for (const item of group.items) {
        if (item.genderTag) seen.add(item.genderTag);
      }
    }
    if (seen.size === 0) return [];
    return ['Male', 'Female', 'Transgender', 'Other'].filter((tag) =>
      seen.has(tag)
    );
  }, [genderDistributions]);

  const hasGenderDist = genderDistributions.length > 0;
  const hasSocialDist = socialDistributions.length > 0;
  const distGridCols =
    hasGenderDist && hasSocialDist ? 'lg:grid-cols-2' : 'lg:grid-cols-1';

  const buildGreenBarOptions = (items, kind) => ({
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    onClick: (_evt, elements) => {
      if (elements.length > 0) {
        const item = items[elements[0].index];
        if (item) setSelectedKpiId(item.id);
      }
    },
    layout: { padding: { right: 56 } },
    plugins: {
      legend: { display: false },
      datalabels: {
        anchor: 'end',
        align: 'right',
        offset: 4,
        color: '#111827',
        font: { size: 8.5, weight: 600 },
        formatter: (val, ctx) =>
          formatIndianCompact(val, kind, items[ctx.dataIndex]?.unit),
      },
    },
    scales: {
      x: {
        display: false,
        beginAtZero: true,
        suggestedMax: Math.max(1, ...items.map((i) => i.value)) * 1.24,
      },
      y: {
        grid: { display: false },
        border: { display: false },
        ticks: {
          color: '#1f2937',
          font: { size: 8.5 },
          callback: (_v, idx) => {
            const name = items[idx]?.name ?? '';
            return name.length > 23 ? `${name.slice(0, 21)}..` : name;
          },
        },
      },
    },
  });

  const buildLollipopOptions = (items, kind) => ({
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    onClick: (_evt, elements) => {
      if (elements.length > 0) {
        const item = items[elements[0].index];
        if (item) setSelectedKpiId(item.id);
      }
    },
    layout: { padding: { right: 64 } },
    plugins: {
      legend: { display: false },
      datalabels: {
        anchor: 'end',
        align: 'right',
        offset: 7,
        color: '#111827',
        font: { size: 8.5, weight: 600 },
        formatter: (val, ctx) =>
          formatIndianCompact(val, kind, items[ctx.dataIndex]?.unit),
      },
      lollipopDot: {
        color: '#5a9641',
        radius: 4.5,
      },
    },
    scales: {
      x: {
        display: false,
        beginAtZero: true,
        suggestedMax: Math.max(1, ...items.map((i) => i.value)) * 1.28,
      },
      y: {
        grid: { display: false },
        border: { display: false },
        ticks: {
          color: '#1f2937',
          font: { size: 8.5 },
          callback: (_v, idx) => {
            const name = items[idx]?.name ?? '';
            return name.length > 22 ? `${name.slice(0, 20)}..` : name;
          },
        },
      },
    },
  });

  const buildDoughnutData = (items, colorMap, tagGetter) => ({
    labels: items.map(tagGetter),
    datasets: [
      {
        data: items.map((k) => k.value),
        backgroundColor: items.map(
          (k) => colorMap[tagGetter(k)] ?? '#849eb8'
        ),
        borderColor: '#ffffff',
        borderWidth: 2,
      },
    ],
  });

  const buildDoughnutOptions = (items) => {
    const total = items.reduce((a, b) => a + b.value, 0);
    const kind = items[0]?.kind ?? 'Numerical';
    const unit = items[0]?.unit;
    return {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '72%',
      onClick: (_evt, elements) => {
        if (elements.length > 0) {
          const item = items[elements[0].index];
          if (item) setSelectedKpiId(item.id);
        }
      },
      layout: { padding: { top: 30, bottom: 30, left: 56, right: 56 } },
      plugins: {
        legend: { display: false },
        datalabels: {
          anchor: 'end',
          align: 'end',
          offset: 5,
          color: '#111827',
          font: { size: 9, weight: 600 },
          textAlign: 'center',
          formatter: (val, ctx) => {
            const lbl = ctx.chart.data.labels?.[ctx.dataIndex] ?? '';
            return `${lbl}\n${formatIndianCompact(val, kind, unit)}`;
          },
        },
        centerText: {
          line1: 'All',
          line2: formatIndianCompact(total, kind, unit),
        },
      },
    };
  };

  const stateLabel =
    selectedStateName === 'All' ? 'All states' : `${selectedStateName} state`;
  const districtText =
    selectedDistrictName !== 'ALL'
      ? `${selectedDistrictName} district`
      : 'All districts';

  const handleExportExcel = () => {
    if (!scheme) return;
    const cols = [
      ...(allSchemesSelected
        ? [{ header: 'Scheme', accessor: (r) => r.schemeName }]
        : []),
      { header: 'KPI', accessor: (r) => r.name },
      { header: 'KPI Category', accessor: (r) => r.kpiCategory },
      { header: 'Data Time Range', accessor: (r) => r.dataTimeRange },
      { header: 'Unit (State)', accessor: (r) => r.unit },
      { header: 'Dyn_Dist..', accessor: (r) => r.dynDistLabel ?? '' },
      { header: 'KPI Value (State)', accessor: (r) => r.value },
    ];
    exportToExcel(
      `unified-report-state-${selectedStateName}-${scheme.id}`,
      `UNIFIED REPORT State Level View - ${scheme.name} (${selectedStateName})`,
      [
        ['Scheme', scheme.name],
        ['State', selectedStateName],
        ['District', districtText],
        ['DGQI Scheme Score', String(scheme.dgqiSchemeScore)],
      ],
      cols,
      stateKpis
    );
  };

  return (
    <div className="space-y-2.5 px-2 sm:px-3 pb-4">
      {/* Dark Forest Green Select Scheme Bar + Excel & PDF Export Icons */}
      <div className="flex justify-center items-center gap-5">
        <div className="flex-1 max-w-[660px] bg-[#213A1D] text-white px-3 py-1.5 flex flex-col items-stretch">
          <div className="text-center text-xs font-semibold text-white mb-1">
            Select Scheme
          </div>
          <SearchableSelect
            aria-label="Select Scheme"
            value={
              allSchemesSelected
                ? ALL_SCHEMES_ID
                : matchingSchemes.length === 0 || !scheme
                  ? ''
                  : scheme.id
            }
            onChange={onSelectSchemeId}
            options={[
              ...(matchingSchemes.length > 0
                ? [{ value: ALL_SCHEMES_ID, label: ALL_SCHEMES_NAME }]
                : [{ value: '', label: 'No schemes match filters', disabled: true }]),
              ...matchingSchemes.map((item) => ({
                value: item.id,
                label: item.name,
              })),
            ]}
            className="w-full bg-white text-slate-900 text-xs font-medium border border-slate-300 px-2 py-1 focus:outline-none"
            placeholder="No schemes match filters"
          />
        </div>
        <ExportButtons
          onExportExcel={handleExportExcel}
          onExportPDF={() => window.print()}
        />
      </div>

      {/* Unified Overview Filter Strip + DB-driven State/District selectors */}
      <StateFilterStrip
        filters={filters}
        filterOptions={filterOptions}
        onUpdateFilters={onUpdateFilters}
        totalColumns={10}
        leadingFilters={
          <>
            <div className="bg-[#DBF1D5] p-1.5 w-full">
              <label className={FILTER_LABEL_CLASS}>Select State</label>
              <SearchableSelect
                aria-label="Select State"
                value={selectedStateName}
                onChange={onSelectStateName}
                options={[
                  { value: 'All', label: '(All)' },
                  ...statesList.map((state) => ({
                    value: state,
                    label: state,
                  })),
                ]}
                className={FILTER_SELECT_CLASS}
              />
            </div>

            <div className="bg-[#DBF1D5] p-1.5 w-full">
              <label className={FILTER_LABEL_CLASS}>Select District</label>
              <SearchableSelect
                aria-label="Select District"
                value={selectedDistrictName}
                onChange={setSelectedDistrictName}
                options={[
                  { value: 'ALL', label: '(All)' },
                  ...stateDistricts.map((district) => ({
                    value: district,
                    label: district,
                  })),
                ]}
                className={FILTER_SELECT_CLASS}
              />
            </div>
          </>
        }
      />

      {!scheme ? (
        <div className="py-12 text-center text-xs text-slate-500">
          No schemes match the active filters.
        </div>
      ) : (
        <>
          {/* Centered Scheme + State Metadata Header */}
          <div className="pt-6  pb-1 border-t border-dashed text-center">
            <div className="text-sm font-bold text-[#4c7d36]">
              <span className="font-normal text-lg text-green-800">Selected Scheme:</span>
               <span className="text-green-900 text-lg ml-2">{scheme.name}</span>
            </div>
            <div className="text-[12px] italic font-semibold text-[#4c7d36] mt-0.5">
              (for <span className="font-extrabold">{stateLabel}</span> - <span className="font-bold">{districtText}</span>)
            </div>
            <div className="text-[11px] text-slate-700 mt-1 space-y-0.5">
              <div>
                <span className=" text-[12px]">Sector:</span> 
                <span className="font-bold text-[12px] ml-1">{scheme.sector}</span>
              </div>
              <div>
                <span className=" text-[12px]">Ministry:</span> 
                <span className="font-bold text-[12px] ml-1">{scheme.ministry}</span>
              </div>
              <div>
                <span className=" text-[12px]">Department Name:</span>{' '}
                <span className="font-bold text-[12px] ml-1">{scheme.department}</span>
              </div>
            </div>
            <div className="mt-2 pt-1.5 border-t border-slate-400 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-800">
              <span>
                DGQI Score of selected Scheme:{' '}
                <strong className="tabular-nums">{scheme.dgqiSchemeScore}</strong>
              </span>
              <span>
                DGQI Score of Ministry / Department:{' '}
                <strong className="tabular-nums">{scheme.dgqiMinistryScore}</strong>
              </span>
            </div>
          </div>

          {/* 7-Box Soft Green KPI Count Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5">
            {[
              { label: 'Total no. of KPIs', value: counts.total },
              { label: 'No. of Beneficiary KPIs', value: counts.beneficiary },
              { label: 'No. of Critical KPIs', value: counts.critical },
              { label: 'No. of Sectoral KPIs', value: counts.sectoral },
              { label: 'No. of Target KPIs', value: counts.target },
              { label: 'No. of Gender-wise KPIs', value: counts.gender },
              { label: 'No. of Social Category-wise KPIs', value: counts.social },
            ].map((box) => (
              <div
                key={box.label}
                className="bg-[#f2f6ee] py-4 px-2 text-center flex flex-col justify-center"
              >
                <div className="text-[13px] font-bold text-[#4c7d36] leading-tight">
                  {box.label}
                </div>
                <div className="text-lg font-bold text-[#3d6b29] tabular-nums mt-0.5">
                  {box.value}
                </div>
              </div>
            ))}
          </div>

          {/* KPI Charts Row with Olive-Sage Headers (only sections with data) */}
          {kpiChartCount > 0 && (
            <div className={`grid grid-cols-1 ${kpiChartGridClass} gap-1.5`}>
              {numericalKpis.length > 0 && (
                <div className="border border-slate-200 bg-white flex flex-col">
                  <div className="bg-[#718666] py-1.5 px-2 text-center text-xs font-bold text-white">
                    Numerical KPIs
                  </div>
                  <div className="p-2 h-[310px] overflow-y-auto custom-scrollbar">
                    <div
                      style={{
                        height: Math.max(270, numericalKpis.length * 19),
                      }}
                    >
                      <Bar
                        data={{
                          labels: numericalKpis.map((k) => k.name),
                          datasets: [
                            {
                              data: numericalKpis.map((k) => k.value),
                              backgroundColor: '#5a9641',
                              barThickness: 10,
                            },
                          ],
                        }}
                        options={buildGreenBarOptions(
                          numericalKpis,
                          'Numerical'
                        )}
                      />
                    </div>
                  </div>
                </div>
              )}

              {currencyKpis.length > 0 && (
                <div className="border border-slate-200 bg-white flex flex-col">
                  <div className="bg-[#718666] py-1.5 px-2 text-center text-xs font-bold text-white">
                    Currency KPIs
                  </div>
                  <div className="p-2 h-[310px] overflow-y-auto custom-scrollbar">
                    <div
                      style={{
                        height: Math.max(270, currencyKpis.length * 42),
                      }}
                    >
                      <Bar
                        data={{
                          labels: currencyKpis.map((k) => k.name),
                          datasets: [
                            {
                              data: currencyKpis.map((k) => k.value),
                              backgroundColor: '#94a3b8',
                              barThickness: 1.5,
                            },
                          ],
                        }}
                        options={buildLollipopOptions(currencyKpis, 'Currency')}
                        plugins={[lollipopDotPlugin]}
                      />
                    </div>
                  </div>
                </div>
              )}

              {percentKpis.length > 0 && (
                <div className="border border-slate-200 bg-white flex flex-col">
                  <div className="bg-[#718666] py-1.5 px-2 text-center text-xs font-bold text-white">
                    Percent KPIs
                  </div>
                  <div className="p-2 h-[310px] overflow-y-auto custom-scrollbar">
                    <div
                      style={{ height: Math.max(270, percentKpis.length * 36) }}
                    >
                      <Bar
                        data={{
                          labels: percentKpis.map((k) => k.name),
                          datasets: [
                            {
                              data: percentKpis.map((k) => k.value),
                              backgroundColor: '#5a9641',
                              barThickness: 24,
                            },
                          ],
                        }}
                        options={buildGreenBarOptions(percentKpis, 'Percent')}
                      />
                    </div>
                  </div>
                </div>
              )}

              {hasEmploymentGroups && employmentNoKpis.length > 0 && (
                <div className="border border-slate-200 bg-white flex flex-col">
                  <div className="bg-[#718666] py-1.5 px-2 text-center text-xs font-bold text-white">
                    Employment (no.) KPIs
                  </div>
                  <div className="p-2 h-[310px] overflow-y-auto custom-scrollbar">
                    <div
                      style={{
                        height: Math.max(270, employmentNoKpis.length * 46),
                      }}
                    >
                      <Bar
                        data={{
                          labels: employmentNoKpis.map((k) => k.name),
                          datasets: [
                            {
                              data: employmentNoKpis.map((k) => k.value),
                              backgroundColor: '#94a3b8',
                              barThickness: 1.5,
                            },
                          ],
                        }}
                        options={buildLollipopOptions(
                          employmentNoKpis,
                          'Numerical'
                        )}
                        plugins={[lollipopDotPlugin]}
                      />
                    </div>
                  </div>
                </div>
              )}

              {hasEmploymentGroups && employmentDaysKpis.length > 0 && (
                <div className="border border-slate-200 bg-white flex flex-col">
                  <div className="bg-[#718666] py-1.5 px-2 text-center text-xs font-bold text-white">
                    Employment (Person Days) KPIs
                  </div>
                  <div className="p-2 h-[310px] overflow-y-auto custom-scrollbar">
                    <div
                      style={{
                        height: Math.max(270, employmentDaysKpis.length * 55),
                      }}
                    >
                      <Bar
                        data={{
                          labels: employmentDaysKpis.map((k) => k.name),
                          datasets: [
                            {
                              data: employmentDaysKpis.map((k) => k.value),
                              backgroundColor: '#94a3b8',
                              barThickness: 1.5,
                            },
                          ],
                        }}
                        options={buildLollipopOptions(
                          employmentDaysKpis,
                          'Numerical'
                        )}
                        plugins={[lollipopDotPlugin]}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Gender-wise & Social Category-wise Distribution of KPIs */}
          {(hasGenderDist || hasSocialDist) && (
            <div className={`grid grid-cols-1 ${distGridCols} gap-2`}>
              {hasGenderDist && (
                <div className="border border-slate-200 bg-white flex flex-col">
                  <div className="bg-[#718666] py-1.5 px-3 text-center text-xs font-bold text-white">
                    Gender-wise Distribution of KPIs
                  </div>
                  <div className="bg-[#f7f9f7] flex-1 flex flex-col">
                    <div className="flex flex-wrap items-center gap-5 text-[11px] text-slate-800 px-3 py-2 border-b border-slate-300">
                      {activeGenderLegendTags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1.5"
                        >
                          <span
                            className="w-2.5 h-2.5 inline-block"
                            style={{
                              backgroundColor: GENDER_COLORS[tag] ?? '#849eb8',
                            }}
                          />
                          {tag}
                        </span>
                      ))}
                    </div>
                    <div
                      className={`grid grid-cols-1 ${
                        genderDistributions.length > 1 ? 'sm:grid-cols-2' : ''
                      } gap-3 flex-1`}
                    >
                      {genderDistributions.map(({ name, items }) => (
                        <div
                          key={name}
                          className="flex flex-col items-center justify-between pt-2"
                        >
                          <div className="w-full max-w-[320px] h-[220px]">
                            <Doughnut
                              data={buildDoughnutData(
                                items,
                                GENDER_COLORS,
                                (k) => k.genderTag ?? 'Other'
                              )}
                              options={buildDoughnutOptions(items)}
                              plugins={[centerTextPlugin]}
                            />
                          </div>
                          <div className="w-full border-t border-slate-200 bg-[#f4f7ee] py-1 px-2 text-center text-[11px] font-medium text-[#2f5222]">
                            {name}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {hasSocialDist && (
                <div className="border border-slate-200 bg-white flex flex-col">
                  <div className="bg-[#718666] py-1.5 px-3 text-center text-xs font-bold text-white">
                    Social Category-wise Distribution of KPIs
                  </div>
                  <div className="bg-[#f7f9f7] flex-1 flex flex-col">
                    <div className="flex flex-wrap items-center gap-5 text-[11px] text-slate-800 px-3 py-2 border-b border-slate-300">
                      {activeSocialLegendTags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1.5"
                        >
                          <span
                            className="w-2.5 h-2.5 inline-block"
                            style={{
                              backgroundColor: SOCIAL_COLORS[tag] ?? '#849eb8',
                            }}
                          />
                          {tag}
                        </span>
                      ))}
                    </div>
                    <div
                      className={`grid grid-cols-1 ${
                        socialDistributions.length > 1 ? 'sm:grid-cols-2' : ''
                      } gap-3 flex-1`}
                    >
                      {socialDistributions.map(({ name, items }) => (
                        <div
                          key={name}
                          className="flex flex-col items-center justify-between pt-2"
                        >
                          <div className="w-full max-w-[320px] h-[220px]">
                            <Doughnut
                              data={buildDoughnutData(
                                items,
                                SOCIAL_COLORS,
                                (k) => k.socialTag ?? 'Other'
                              )}
                              options={buildDoughnutOptions(items)}
                              plugins={[centerTextPlugin]}
                            />
                          </div>
                          <div className="w-full border-t border-slate-200 bg-[#f4f7ee] py-1 px-2 text-center text-[11px] font-medium text-[#2f5222]">
                            {name}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* KPIs (All): Information Summary Table */}
          <div className="border border-slate-200 bg-white flex flex-col">
            <div className="bg-[#718666] py-2 px-3 text-center text-xs font-bold text-white">
              KPIs (All): Information Summary Table
            </div>
            <div className="px-3 py-2 text-xs text-slate-900 border-b border-slate-200 bg-white">
              Scheme: <strong>{scheme.name}</strong>{' '}
              <span className="italic">
                (for {stateLabel} - {districtText})
              </span>
            </div>

            <div className="overflow-x-auto max-h-[280px] overflow-y-auto custom-scrollbar">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="sticky top-0 bg-[#b8d49c] border-b border-slate-300 z-10">
                  <tr className="text-slate-900 font-semibold">
                    {allSchemesSelected && (
                      <th className="py-2 px-2.5 border-r border-slate-200/70">
                        Scheme
                      </th>
                    )}
                    <th
                      onClick={() => setKpiSortAsc((prev) => !prev)}
                      title="Click to toggle KPI sort order"
                      className="py-2 px-2.5 border-r border-slate-200/70 cursor-pointer select-none"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span>KPI</span>
                        <span className="text-[10px] font-bold text-slate-700">
                          {kpiSortAsc ? 'A↓' : 'Z↓'}
                        </span>
                      </div>
                    </th>
                    <th className="py-2 px-2 border-r border-slate-200/70">
                      KPI Category
                    </th>
                    <th className="py-2 px-2 border-r border-slate-200/70">
                      Data Time Range
                    </th>
                    <th className="py-2 px-2 border-r border-slate-200/70">
                      Unit (State)
                    </th>
                    <th className="py-2 px-2 border-r border-slate-200/70">
                      Dyn_Dist..
                    </th>
                    <th className="py-2 px-2.5 text-center">KPI Value (State)</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedStateKpis.map((k, idx) => (
                    <tr
                      key={k.id}
                      onClick={() => setSelectedKpiId(k.id)}
                      className={`cursor-pointer border-b border-slate-200 ${
                        activeKpi?.id === k.id
                          ? 'bg-[#e3edd9] font-medium'
                          : idx % 2 === 1
                          ? 'bg-[#f8faf7] hover:bg-[#ebf2e4]'
                          : 'bg-white hover:bg-[#ebf2e4]'
                      }`}
                    >
                      {allSchemesSelected && (
                        <td className="py-1.5 px-2.5 text-slate-700 border-r border-slate-100">
                          {k.schemeName}
                        </td>
                      )}
                      <td className="py-1.5 px-2.5 text-slate-900 border-r border-slate-100">
                        {k.name}
                      </td>
                      <td className="py-1.5 px-2 text-slate-700 border-r border-slate-100">
                        {k.kpiCategory}
                      </td>
                      <td className="py-1.5 px-2 text-slate-600 whitespace-nowrap border-r border-slate-100">
                        {k.dataTimeRange}
                      </td>
                      <td className="py-1.5 px-2 text-slate-700 border-r border-slate-100">
                        {k.unit}
                      </td>
                      <td className="py-1.5 px-2 text-slate-600 border-r border-slate-100">
                        {k.dynDistLabel ?? ''}
                      </td>
                      <td className="py-1.5 px-2.5 text-right tabular-nums text-slate-900">
                        {formatExactValue(k.value, k.kind)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* KPI (per Selection): Information in Detail and State-wise Distribution of Value */}
          <div className="border border-slate-300 bg-white flex flex-col">
            <div className="bg-[#718666] py-2 px-3 text-center text-xs font-bold text-white">
              KPI (per Selection): Information in Detail and State-wise Distribution of Value
            </div>

            <div className="px-3 py-2 bg-[#dbf1d5] border-b border-slate-300">
              <label
                htmlFor="state-kpi-selection"
                className="block text-[11px] font-bold text-slate-900 mb-1"
              >
                Please select at least one KPI ⤵
              </label>
              <SearchableSelect
                id="state-kpi-selection"
                aria-label="Please select at least one KPI"
                value={
                  selectedKpiId === ALL_KPIS_ID
                    ? ALL_KPIS_ID
                    : activeKpi?.id ?? ''
                }
                onChange={setSelectedKpiId}
                options={[
                  ...(sortedStateKpis.length > 0
                    ? [{ value: ALL_KPIS_ID, label: 'All KPIs' }]
                    : []),
                  ...sortedStateKpis.map((kpi) => ({
                    value: kpi.id,
                    label: allSchemesSelected
                      ? `${kpi.name} — ${kpi.schemeName}`
                      : kpi.name,
                  })),
                ]}
                className="w-full h-7 px-2 text-xs bg-white border border-slate-400 text-slate-900 focus:outline-none"
                placeholder="No KPIs available"
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Left Column: Selected KPI Metadata + Classification Badges */}
              <div className="lg:col-span-4 bg-[#f5f6f5] border-b lg:border-b-0 lg:border-r border-slate-200 p-4 flex flex-col justify-between min-h-[360px]">
                {activeKpi ? (
                  <>
                    <div className="my-auto space-y-1.5 text-[12px] text-slate-800">
                      <div className="text-[13px]">
                        <span className="text-slate-600">Selected KPI:</span>{' '}
                        <span className="font-bold text-[#4c7d36]">
                          {activeKpi.name}{' '}
                          <span className="italic">
                            (
                            {selectedStateName === 'All'
                              ? 'for All states'
                              : `for ${selectedStateName}`}
                            )
                          </span>
                        </span>
                      </div>
                      <div>
                        <span>Scheme Name:</span>{' '}
                        <span className="font-semibold text-[#4c7d36]">
                          {activeKpi.schemeName || scheme.name}
                        </span>
                      </div>
                      <div>
                        <span>KPI Category:</span>{' '}
                        <span className="font-semibold text-[#4c7d36]">
                          {activeKpi.kpiCategory}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-6">
                        <span>
                          <span>KPI Value:</span>{' '}
                          <span className="font-semibold text-[#4c7d36] tabular-nums">
                            {formatExactValue(activeKpi.value, activeKpi.kind)}
                          </span>
                        </span>
                        <span>
                          <span>Unit:</span>{' '}
                          <span className="font-semibold text-[#4c7d36]">
                            {activeKpi.unit}
                          </span>
                        </span>
                      </div>
                      <div>
                        <span>KPI Value Type:</span>{' '}
                        <span className="font-semibold text-[#4c7d36]">
                          {activeKpi.valueType}
                        </span>
                      </div>
                      <div>
                        <span>Data Frequency:</span>{' '}
                        <span className="font-semibold text-[#4c7d36]">
                          {activeKpi.frequency}
                        </span>
                      </div>
                    </div>

                    <div className="mt-4">
                      <div className="grid grid-cols-2 gap-1.5">
                        <div
                          className={`py-2.5 px-2 text-center text-[11px] font-bold ${
                            activeKpi.isBeneficiary
                              ? 'bg-[#b6dbb0] text-[#1f4f1c]'
                              : 'bg-[#ecd0d0] text-[#5c2b2b]'
                          }`}
                        >
                          {activeKpi.isBeneficiary
                            ? 'Beneficiary KPIs'
                            : 'Non-Beneficiary KPIs'}
                        </div>
                        <div
                          className={`py-2.5 px-2 text-center text-[11px] font-bold ${
                            activeKpi.isCritical
                              ? 'bg-[#b6dbb0] text-[#1f4f1c]'
                              : 'bg-[#ecd0d0] text-[#5c2b2b]'
                          }`}
                        >
                          {activeKpi.isCritical
                            ? 'Critical KPIs'
                            : 'Non-Critical KPIs'}
                        </div>
                        <div
                          className={`py-2.5 px-2 text-center text-[11px] font-bold ${
                            activeKpi.isSectoral
                              ? 'bg-[#b6dbb0] text-[#1f4f1c]'
                              : 'bg-[#ecd0d0] text-[#5c2b2b]'
                          }`}
                        >
                          {activeKpi.isSectoral
                            ? 'Sectoral KPIs'
                            : 'Non-Sectoral KPIs'}
                        </div>
                        <div
                          className={`py-2.5 px-2 text-center text-[11px] font-bold ${
                            activeKpi.isTarget
                              ? 'bg-[#b6dbb0] text-[#1f4f1c]'
                              : 'bg-[#ecd0d0] text-[#5c2b2b]'
                          }`}
                        >
                          {activeKpi.isTarget
                            ? 'Target KPIs'
                            : 'Non-Target KPIs'}
                        </div>
                      </div>
                      <div className="mt-2 text-[10px] italic text-slate-700">
                        <span className="text-[#3d6b29] font-semibold">
                          ▲ Green color
                        </span>{' '}
                        = KPI belongs to the category;{' '}
                        <span className="text-[#b91c1c] font-semibold">
                          Red Color
                        </span>{' '}
                        = KPI does not belong to the category.
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="my-auto text-center text-xs text-slate-500">
                    {selectedKpiId === ALL_KPIS_ID
                      ? 'Select a specific KPI above to inspect its detail and state-wise distribution.'
                      : 'No KPI selected.'}
                  </div>
                )}
              </div>

              {/* Right Column: State-wise Distribution of Value Bar Chart */}
              <div className="lg:col-span-8 bg-white p-3 flex flex-col">
                {activeKpi && stateWiseDistribution.length > 0 ? (
                  <>
                    <div className="flex items-center gap-2 mb-2 px-1 text-[10px] font-semibold text-slate-700">
                      <span className="tabular-nums">
                        {formatIndianCompact(
                          stateWiseBounds.min,
                          activeKpi.kind,
                          activeKpi.unit
                        )}
                      </span>
                      <div
                        className="flex-1 h-3"
                        style={{
                          background:
                            'linear-gradient(to right, #d7e3cf, #6f8f5f)',
                        }}
                      />
                      <span className="tabular-nums">
                        {formatIndianCompact(
                          stateWiseBounds.max,
                          activeKpi.kind,
                          activeKpi.unit
                        )}
                      </span>
                    </div>

                    <div className="h-[340px] overflow-y-auto custom-scrollbar pr-1">
                      <div
                        style={{
                          height: Math.max(
                            320,
                            stateWiseDistribution.length * 24
                          ),
                        }}
                      >
                        <Bar
                          data={{
                            labels: stateWiseDistribution.map((d) => d.state),
                            datasets: [
                              {
                                data: stateWiseDistribution.map((d) => d.value),
                                backgroundColor: stateWiseDistribution.map(
                                  (d) =>
                                    getSageGradientColor(
                                      d.value,
                                      stateWiseBounds.min,
                                      stateWiseBounds.max
                                    )
                                ),
                                borderColor: stateWiseDistribution.map((d) =>
                                  d.state === selectedStateName
                                    ? '#2f5222'
                                    : 'transparent'
                                ),
                                borderWidth: stateWiseDistribution.map((d) =>
                                  d.state === selectedStateName ? 1.5 : 0
                                ),
                                barThickness: 12,
                              },
                            ],
                          }}
                          options={{
                            indexAxis: 'y',
                            responsive: true,
                            maintainAspectRatio: false,
                            onClick: (_evt, elements) => {
                              if (elements.length > 0) {
                                const picked =
                                  stateWiseDistribution[elements[0].index];
                                if (picked) onSelectStateName(picked.state);
                              }
                            },
                            layout: { padding: { right: 68 } },
                            plugins: {
                              legend: { display: false },
                              datalabels: {
                                anchor: 'end',
                                align: 'right',
                                offset: 4,
                                color: '#374151',
                                font: { size: 9, weight: 600 },
                                formatter: (val) =>
                                  formatIndianCompact(
                                    val,
                                    activeKpi.kind,
                                    activeKpi.unit
                                  ),
                              },
                              tooltip: {
                                callbacks: {
                                  label: (ctx) =>
                                    `${formatExactValue(ctx.parsed.x ?? 0, activeKpi.kind)} ${activeKpi.unit ?? ''}`,
                                },
                              },
                            },
                            scales: {
                              x: {
                                display: false,
                                beginAtZero: true,
                                suggestedMax:
                                  Math.max(1, stateWiseBounds.max) * 1.18,
                              },
                              y: {
                                grid: { display: false },
                                border: { color: '#cbd5e1' },
                                ticks: {
                                  color: '#1f2937',
                                  font: { size: 9 },
                                  autoSkip: false,
                                  callback: (_val, idx) =>
                                    wrapStateTickLabel(
                                      stateWiseDistribution[idx]?.state ?? ''
                                    ),
                                },
                              },
                            },
                          }}
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="h-[340px] flex items-center justify-center text-xs text-slate-500">
                    {activeKpi
                      ? 'No state-wise data available for the selected KPI under current filters.'
                      : 'Select a specific KPI to view its state-wise distribution.'}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
