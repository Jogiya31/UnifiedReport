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

function getSocialDistributionName(kpiName) {
  const name = String(kpiName ?? '').trim();
  if (/workers\s+against\s+active\s+workers/i.test(name)) {
    return 'Active Workers';
  }
  if (/persondays\s+out\s+of\s+total\s+persondays/i.test(name)) {
    return 'Employment Generated (in PersonDays)';
  }
  const baseName = name
    .replace(
      /\(\s*(?:SC|ST|OBC|GEN|General|Minority)\s*(?:\/\s*(?:SC|ST|OBC))?\s*\)/gi,
      ''
    )
    .replace(/^(?:SC|ST|OBC|Minority)\s+/i, '')
    .replace(/\s*[-–—]\s*(?:SC|ST|OBC|Minority)\b/gi, '')
    .replace(/\b(?:SC|ST|OBC|Minority)\b/gi, '')
    .replace(/[\s\-–—()]+/g, ' ')
    .trim();
  return baseName || name;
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

  const activeKpi = useMemo(
    () =>
      selectedKpiId === ALL_KPIS_ID
        ? null
        : stateKpis.find((k) => k.id === selectedKpiId) ?? stateKpis[0] ?? null,
    [stateKpis, selectedKpiId]
  );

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

  const socialDistributions = useMemo(() => {
    const items = stateKpis.filter((k) => k.isSocial && k.socialTag);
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
    const ordered = ['SC Category', 'ST Category', 'SC/ST', 'OBC Category', 'Minority', 'Other']
      .filter((tag) => seen.has(tag));
    return ordered;
  }, [socialDistributions]);

  const genderGroups = useMemo(() => {
    return stateKpis.filter((k) => k.isGender && k.genderTag);
  }, [stateKpis]);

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

  const buildSocialDoughnutData = (items) => ({
    labels: items.map((k) => k.socialTag ?? 'Other'),
    datasets: [
      {
        data: items.map((k) => k.value),
        backgroundColor: items.map(
          (k) => SOCIAL_COLORS[k.socialTag] ?? '#849eb8'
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
      layout: { padding: { top: 28, bottom: 28, left: 48, right: 48 } },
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

          {/* KPI Charts Row with Olive-Sage Headers */}
          <div
            className={`grid grid-cols-1 gap-1.5 ${
              hasEmploymentGroups ? 'lg:grid-cols-5' : 'lg:grid-cols-3'
            }`}
          >
            <div className="border border-slate-200 bg-white flex flex-col">
              <div className="bg-[#718666] py-1.5 px-2 text-center text-xs font-bold text-white">
                Numerical KPIs
              </div>
              <div className="p-2 h-[310px] overflow-y-auto custom-scrollbar">
                {numericalKpis.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500">
                    No numerical KPIs
                  </div>
                ) : (
                  <div style={{ height: Math.max(270, numericalKpis.length * 19) }}>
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
                      options={buildGreenBarOptions(numericalKpis, 'Numerical')}
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="border border-slate-200 bg-white flex flex-col">
              <div className="bg-[#718666] py-1.5 px-2 text-center text-xs font-bold text-white">
                Currency KPIs
              </div>
              <div className="p-2 h-[310px] overflow-y-auto custom-scrollbar">
                {currencyKpis.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500">
                    No currency KPIs
                  </div>
                ) : (
                  <div style={{ height: Math.max(270, currencyKpis.length * 42) }}>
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
                )}
              </div>
            </div>

            <div className="border border-slate-200 bg-white flex flex-col">
              <div className="bg-[#718666] py-1.5 px-2 text-center text-xs font-bold text-white">
                Percent KPIs
              </div>
              <div className="p-2 h-[310px] overflow-y-auto custom-scrollbar">
                {percentKpis.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500">
                    No percent KPIs
                  </div>
                ) : (
                  <div style={{ height: Math.max(270, percentKpis.length * 36) }}>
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
                )}
              </div>
            </div>

            {hasEmploymentGroups && (
              <div className="border border-slate-200 bg-white flex flex-col">
                <div className="bg-[#718666] py-1.5 px-2 text-center text-xs font-bold text-white">
                  Employment (no.) KPIs
                </div>
                <div className="p-2 h-[310px] overflow-y-auto custom-scrollbar">
                  {employmentNoKpis.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-slate-500">
                      No employment count KPIs
                    </div>
                  ) : (
                    <div style={{ height: Math.max(270, employmentNoKpis.length * 46) }}>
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
                        options={buildLollipopOptions(employmentNoKpis, 'Numerical')}
                        plugins={[lollipopDotPlugin]}
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            {hasEmploymentGroups && (
              <div className="border border-slate-200 bg-white flex flex-col">
                <div className="bg-[#718666] py-1.5 px-2 text-center text-xs font-bold text-white">
                  Employment (Person Days) KPIs
                </div>
                <div className="p-2 h-[310px] overflow-y-auto custom-scrollbar">
                  {employmentDaysKpis.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-slate-500">
                      No person-day KPIs
                    </div>
                  ) : (
                    <div style={{ height: Math.max(270, employmentDaysKpis.length * 55) }}>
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
                        options={buildLollipopOptions(employmentDaysKpis, 'Numerical')}
                        plugins={[lollipopDotPlugin]}
                      />
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Social Category / Gender Distribution of KPIs */}
          <div className="border border-slate-200 bg-white flex flex-col">
            <div className="bg-[#718666] py-1.5 px-3 text-center text-xs font-bold text-white">
              Social Category-wise Distribution of KPIs
            </div>
            <div className="p-3 bg-[#f7f9f7]">
              {socialDistributions.length > 0 ? (
                <>
                  <div className="flex flex-wrap items-center gap-5 text-[11px] text-slate-800 mb-3">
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
                      socialDistributions.length > 1
                        ? 'sm:grid-cols-2'
                        : ''
                    } gap-4 pb-1`}
                  >
                    {socialDistributions.map(({ name, items }) => (
                      <div
                        key={name}
                        className="flex flex-col items-center"
                      >
                        <div className="w-full max-w-[320px] h-[220px]">
                          <Doughnut
                            data={buildSocialDoughnutData(items)}
                            options={buildDoughnutOptions(items)}
                            plugins={[centerTextPlugin]}
                          />
                        </div>
                        <div className="text-[11px] font-medium text-slate-700 mt-1 text-center">
                          {name}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : genderGroups.length > 0 ? (
                <>
                  <div className="flex items-center gap-4 text-[11px] text-slate-700 mb-2">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 bg-[#5086a7] inline-block" />
                      Male
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 bg-[#e28b3b] inline-block" />
                      Female
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 bg-[#da5853] inline-block" />
                      Transgender
                    </span>
                  </div>
                  <div className="flex flex-col items-center">
                    <div className="w-full max-w-[320px] h-[220px]">
                      <Doughnut
                        data={{
                          labels: genderGroups.map((k) => k.genderTag ?? 'Other'),
                          datasets: [
                            {
                              data: genderGroups.map((k) => k.value),
                              backgroundColor: genderGroups.map((k) =>
                                k.genderTag === 'Male'
                                  ? '#5086a7'
                                  : k.genderTag === 'Female'
                                  ? '#e28b3b'
                                  : '#da5853'
                              ),
                              borderColor: '#ffffff',
                              borderWidth: 2,
                            },
                          ],
                        }}
                        options={buildDoughnutOptions(genderGroups)}
                        plugins={[centerTextPlugin]}
                      />
                    </div>
                    <div className="text-[11px] text-slate-700 mt-1">
                      Gender Distribution
                    </div>
                  </div>
                </>
              ) : (
                <div className="h-[140px] flex items-center justify-center text-xs text-slate-500">
                  No social category or gender breakdown KPIs under current filters
                </div>
              )}
            </div>
          </div>

          {/* KPIs (All): Information Summary Table + Selected KPI Detail */}
          <div className="border border-slate-200 bg-white flex flex-col">
            <div className="bg-[#718666] py-1.5 px-3 text-center text-xs font-bold text-white">
              KPIs (All): Information Summary Table
            </div>
            <div className="px-3 py-2 text-xs text-slate-900 border-b border-slate-200 bg-white">
              <strong>Scheme: {scheme.name}</strong>{' '}
              <span className="italic">
                (for {stateLabel} - {districtText})
              </span>
            </div>
            <div className="px-3 py-2 border-b border-slate-200 bg-white">
              <label
                htmlFor="state-kpi-selection"
                className="block text-[11px] font-semibold text-slate-700 mb-1"
              >
                Select KPI for detail inspection
              </label>
              <SearchableSelect
                id="state-kpi-selection"
                aria-label="Select KPI for detail inspection"
                value={
                  selectedKpiId === ALL_KPIS_ID
                    ? ALL_KPIS_ID
                    : activeKpi?.id ?? ''
                }
                onChange={setSelectedKpiId}
                options={[
                  ...(stateKpis.length > 0
                    ? [{ value: ALL_KPIS_ID, label: 'All KPIs' }]
                    : []),
                  ...stateKpis.map((kpi) => ({
                    value: kpi.id,
                    label: allSchemesSelected
                      ? `${kpi.name} — ${kpi.schemeName}`
                      : kpi.name,
                  })),
                ]}
                className="w-full h-7 px-2 text-xs bg-white border border-slate-300 text-slate-900 focus:outline-none"
                placeholder="No KPIs available"
              />
              {selectedKpiId === ALL_KPIS_ID && (
                <div className="mt-1 text-[11px] text-slate-500">
                  All KPIs are included in the summary; no single KPI is selected.
                </div>
              )}
            </div>

            <div className="overflow-x-auto max-h-[300px] overflow-y-auto custom-scrollbar">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="sticky top-0 bg-[#c8d6bd] border-b border-slate-300">
                  <tr className="text-slate-900 font-semibold">
                    {allSchemesSelected && (
                      <th className="py-1.5 px-2.5">Scheme</th>
                    )}
                    <th className="py-1.5 px-2.5">KPI</th>
                    <th className="py-1.5 px-2">KPI Category</th>
                    <th className="py-1.5 px-2">Data Time Range</th>
                    <th className="py-1.5 px-2">Unit (State)</th>
                    <th className="py-1.5 px-2">Dyn_Dist..</th>
                    <th className="py-1.5 px-2.5 text-right">KPI Value (State)</th>
                  </tr>
                </thead>
                <tbody>
                  {stateKpis.map((k, idx) => (
                    <tr
                      key={k.id}
                      onClick={() => setSelectedKpiId(k.id)}
                      className={`cursor-pointer border-b border-slate-200 ${
                        activeKpi?.id === k.id
                          ? 'bg-[#e3edd9] font-medium'
                          : idx % 2 === 1
                          ? 'bg-[#f4f6f8] hover:bg-[#ebf2e4]'
                          : 'bg-white hover:bg-[#ebf2e4]'
                      }`}
                    >
                      {allSchemesSelected && (
                        <td className="py-1.5 px-2.5 text-slate-700">
                          {k.schemeName}
                        </td>
                      )}
                      <td className="py-1.5 px-2.5 text-slate-900">{k.name}</td>
                      <td className="py-1.5 px-2 text-slate-700">{k.kpiCategory}</td>
                      <td className="py-1.5 px-2 text-slate-600 whitespace-nowrap">
                        {k.dataTimeRange}
                      </td>
                      <td className="py-1.5 px-2 text-slate-700">{k.unit}</td>
                      <td className="py-1.5 px-2 text-slate-600">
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

            {activeKpi && (
              <div className="p-3 bg-[#f2f6ee] border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <span className="font-bold text-slate-900">
                    Selected KPI: {activeKpi.name}
                  </span>
                  <span className="text-slate-600 ml-3">
                    Value:{' '}
                    <strong className="tabular-nums text-slate-900">
                      {formatExactValue(activeKpi.value, activeKpi.kind)}
                    </strong>{' '}
                    {activeKpi.unit} · {activeKpi.kpiCategory} · {activeKpi.frequency}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                  <span
                    className={`px-2 py-1 ${
                      activeKpi.isBeneficiary ? 'bg-[#7ebc79]' : 'bg-[#e08b89]'
                    }`}
                  >
                    {activeKpi.isBeneficiary
                      ? 'Beneficiary KPIs'
                      : 'Non-Beneficiary KPIs'}
                  </span>
                  <span
                    className={`px-2 py-1 ${
                      activeKpi.isCritical ? 'bg-[#7ebc79]' : 'bg-[#e08b89]'
                    }`}
                  >
                    {activeKpi.isCritical ? 'Critical KPIs' : 'Non-Critical KPIs'}
                  </span>
                  <span
                    className={`px-2 py-1 ${
                      activeKpi.isSectoral ? 'bg-[#7ebc79]' : 'bg-[#e08b89]'
                    }`}
                  >
                    {activeKpi.isSectoral ? 'Sectoral KPIs' : 'Non-Sectoral KPIs'}
                  </span>
                  <span
                    className={`px-2 py-1 ${
                      activeKpi.isTarget ? 'bg-[#7ebc79]' : 'bg-[#e08b89]'
                    }`}
                  >
                    {activeKpi.isTarget ? 'Target KPIs' : 'Non-Target KPIs'}
                  </span>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
