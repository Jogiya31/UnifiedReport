import type { ChartData, ChartOptions } from 'chart.js';
import { useEffect, useMemo, useState } from 'react';
import { Bar, Doughnut } from 'react-chartjs-2';
import {
  DISTRICTS_LIST,
  SCHEMES_DATA,
  STATES_LIST,
} from '../../data/unifiedReportData';
import type { KpiItem, OverviewFilterState } from '../../types/unifiedReport';
import {
  centerTextPlugin,
  formatExactValue,
  formatIndianCompact,
  lollipopDotPlugin,
} from '../../utils/chartSetup';
import { exportToExcel } from '../../utils/exportUtils';
import { ExportButtons } from '../ExportButtons';
import {
  FILTER_LABEL_CLASS,
  FILTER_SELECT_CLASS,
  OverviewFilterStrip,
} from '../OverviewFilterStrip';

interface StateViewProps {
  selectedSchemeId: string;
  onSelectSchemeId: (id: string) => void;
  selectedStateId: string;
  onSelectStateId: (id: string) => void;
  filters: OverviewFilterState;
  onUpdateFilters: (patch: Partial<OverviewFilterState>) => void;
}

function scaleKpi(
  kpi: KpiItem,
  shareFactor: number,
  perfFactor: number,
  districtShareFactor?: number
): KpiItem {
  if (kpi.kind === 'Percent') {
    const val = Math.min(99.8, Number((kpi.value * perfFactor).toFixed(2)));
    return { ...kpi, value: val };
  }
  const factor = districtShareFactor ? shareFactor * districtShareFactor : shareFactor;
  const scaled =
    kpi.kind === 'Currency'
      ? Number((kpi.value * factor * perfFactor).toFixed(2))
      : Math.round(kpi.value * factor * perfFactor);
  return { ...kpi, value: scaled };
}

export function StateView({
  selectedSchemeId,
  onSelectSchemeId,
  selectedStateId,
  onSelectStateId,
  filters,
  onUpdateFilters,
}: StateViewProps) {
  const matchingSchemes = useMemo(() => {
    return SCHEMES_DATA.filter((s) => {
      if (filters.granularity !== 'All' && s.granularity !== filters.granularity)
        return false;
      if (filters.sector !== 'All' && s.sector !== filters.sector) return false;
      if (filters.department !== 'All' && s.department !== filters.department)
        return false;
      return true;
    });
  }, [filters.granularity, filters.sector, filters.department]);

  useEffect(() => {
    if (
      matchingSchemes.length > 0 &&
      !matchingSchemes.some((s) => s.id === selectedSchemeId)
    ) {
      onSelectSchemeId(matchingSchemes[0].id);
    }
  }, [matchingSchemes, selectedSchemeId, onSelectSchemeId]);

  const scheme = useMemo(
    () =>
      matchingSchemes.find((s) => s.id === selectedSchemeId) ??
      matchingSchemes[0] ??
      SCHEMES_DATA[0],
    [matchingSchemes, selectedSchemeId]
  );

  const selectedState = useMemo(
    () => STATES_LIST.find((st) => st.id === selectedStateId) ?? STATES_LIST[0],
    [selectedStateId]
  );

  const stateDistricts = useMemo(
    () => DISTRICTS_LIST.filter((d) => d.stateId === selectedState.id),
    [selectedState.id]
  );

  const [selectedDistrictId, setSelectedDistrictId] = useState<string>('ALL');

  useEffect(() => {
    setSelectedDistrictId('ALL');
  }, [selectedState.id]);

  const activeDistrict = useMemo(
    () =>
      selectedDistrictId === 'ALL'
        ? null
        : stateDistricts.find((d) => d.id === selectedDistrictId) ?? null,
    [stateDistricts, selectedDistrictId]
  );

  const stateKpis = useMemo(() => {
    if (matchingSchemes.length === 0) return [];
    return scheme.kpis
      .filter((k) => {
        if (filters.periodicity !== 'All' && k.frequency !== filters.periodicity)
          return false;
        if (filters.beneficiaryKpi === 'Beneficiary KPIs' && !k.isBeneficiary)
          return false;
        if (filters.beneficiaryKpi === 'Non-Beneficiary KPIs' && k.isBeneficiary)
          return false;
        if (filters.criticalKpi === 'Critical KPIs' && !k.isCritical)
          return false;
        if (filters.criticalKpi === 'Non-Critical KPIs' && k.isCritical)
          return false;
        if (filters.sectoralKpi === 'Sectoral KPIs' && !k.isSectoral)
          return false;
        if (filters.sectoralKpi === 'Non-Sectoral KPIs' && k.isSectoral)
          return false;
        if (filters.targetKpi === 'Target KPIs' && !k.isTarget) return false;
        if (filters.targetKpi === 'Non-Target KPIs' && k.isTarget) return false;
        return true;
      })
      .map((k) =>
        scaleKpi(
          k,
          selectedState.shareFactor,
          activeDistrict
            ? activeDistrict.performanceFactor
            : selectedState.performanceFactor,
          activeDistrict?.shareFactor
        )
      );
  }, [scheme, matchingSchemes.length, selectedState, activeDistrict, filters]);

  const [selectedKpiId, setSelectedKpiId] = useState<string>('');

  useEffect(() => {
    setSelectedKpiId(stateKpis[0]?.id ?? '');
  }, [scheme.id, selectedState.id, selectedDistrictId, stateKpis]);

  const activeKpi = useMemo(
    () => stateKpis.find((k) => k.id === selectedKpiId) ?? stateKpis[0] ?? null,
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

  // Social Category Doughnuts
  const socialGroups = useMemo(() => {
    const activeWorkers = stateKpis.filter(
      (k) => k.socialGroup === 'Active Workers' && k.socialTag
    );
    const empDays = stateKpis.filter(
      (k) => k.socialGroup === 'Employment Generated (in PersonDays)' && k.socialTag
    );
    const completed = stateKpis.filter(
      (k) =>
        k.isSocial &&
        k.socialTag &&
        k.socialGroup !== 'Active Workers' &&
        k.socialGroup !== 'Employment Generated (in PersonDays)'
    );
    return { activeWorkers, empDays, completed };
  }, [stateKpis]);

  const genderGroups = useMemo(() => {
    return stateKpis.filter((k) => k.isGender && k.genderTag);
  }, [stateKpis]);

  const buildGreenBarOptions = (
    items: KpiItem[],
    kind: 'Numerical' | 'Currency' | 'Percent'
  ): ChartOptions<'bar'> => ({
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
        formatter: (val: number, ctx) =>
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

  const buildLollipopOptions = (
    items: KpiItem[],
    kind: 'Numerical' | 'Currency'
  ): ChartOptions<'bar'> => ({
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
        formatter: (val: number, ctx) =>
          formatIndianCompact(val, kind, items[ctx.dataIndex]?.unit),
      },
      // @ts-expect-error custom lollipop dot plugin option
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

  const buildSocialDoughnutData = (
    items: KpiItem[]
  ): ChartData<'doughnut'> => ({
    labels: items.map((k) => k.socialTag ?? 'Other'),
    datasets: [
      {
        data: items.map((k) => k.value),
        backgroundColor: items.map((k) =>
          k.socialTag === 'SC Category' ? '#d49a2a' : '#9e473c'
        ),
        borderColor: '#ffffff',
        borderWidth: 2,
      },
    ],
  });

  const buildDoughnutOptions = (items: KpiItem[]): ChartOptions<'doughnut'> => {
    const total = items.reduce((a, b) => a + b.value, 0);
    return {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '62%',
      onClick: (_evt, elements) => {
        if (elements.length > 0) {
          const item = items[elements[0].index];
          if (item) setSelectedKpiId(item.id);
        }
      },
      layout: { padding: 26 },
      plugins: {
        legend: { display: false },
        datalabels: {
          anchor: 'end',
          align: 'end',
          offset: 4,
          color: '#111827',
          font: { size: 9, weight: 600 },
          formatter: (val: number, ctx) => {
            const lbl = ctx.chart.data.labels?.[ctx.dataIndex] ?? '';
            return `${lbl}\n${formatIndianCompact(val, 'Numerical')}`;
          },
        },
        // @ts-expect-error custom plugin option
        centerText: {
          line1: 'All',
          line2: formatIndianCompact(total, 'Numerical'),
        },
      },
    };
  };

  const districtText = activeDistrict
    ? `${activeDistrict.name} district`
    : 'All districts';

  const handleExportExcel = () => {
    const cols = [
      { header: 'KPI', accessor: (r: KpiItem) => r.name },
      { header: 'KPI Category', accessor: (r: KpiItem) => r.kpiCategory },
      { header: 'Data Time Range', accessor: (r: KpiItem) => r.dataTimeRange },
      { header: 'Unit (State)', accessor: (r: KpiItem) => r.unit },
      { header: 'Dyn_Dist..', accessor: (r: KpiItem) => r.dynDistLabel ?? '' },
      { header: 'KPI Value (State)', accessor: (r: KpiItem) => r.value },
    ];
    exportToExcel(
      `unified-report-state-${selectedState.id}-${scheme.id}`,
      `UNIFIED REPORT State Level View - ${scheme.name} (${selectedState.name})`,
      [
        ['Scheme', scheme.name],
        ['State', selectedState.name],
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
      <div className="flex items-center gap-2">
        <div className="flex-1 bg-[#1e3116] text-white px-3 py-1.5 flex flex-col items-stretch">
          <div className="text-center text-xs font-semibold text-white mb-1">
            Select Scheme
          </div>
          <select
            aria-label="Select Scheme"
            value={scheme.id}
            onChange={(e) => onSelectSchemeId(e.target.value)}
            className="w-full bg-white text-slate-900 text-xs font-medium border border-slate-300 px-2 py-1 focus:outline-none"
          >
            {matchingSchemes.length === 0 ? (
              <option value="">No schemes match filters</option>
            ) : (
              matchingSchemes.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))
            )}
          </select>
        </div>
        <ExportButtons
          onExportExcel={handleExportExcel}
          onExportPDF={() => window.print()}
        />
      </div>

      {/* Unified Overview Filter Strip + State/District selectors */}
      <OverviewFilterStrip
        filters={filters}
        onUpdateFilters={onUpdateFilters}
        totalColumns={10}
        leadingFilters={
          <>
            <div>
              <label className={FILTER_LABEL_CLASS}>Select State</label>
              <select
                aria-label="Select State"
                value={selectedState.id}
                onChange={(e) => onSelectStateId(e.target.value)}
                className={FILTER_SELECT_CLASS}
              >
                {STATES_LIST.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={FILTER_LABEL_CLASS}>Select District</label>
              <select
                aria-label="Select District"
                value={activeDistrict ? activeDistrict.id : 'ALL'}
                onChange={(e) => setSelectedDistrictId(e.target.value)}
                className={FILTER_SELECT_CLASS}
              >
                <option value="ALL">(All)</option>
                {stateDistricts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </>
        }
      />

      {/* Centered Scheme + State Metadata Header */}
      <div className="pt-2 pb-1 text-center">
        <div className="text-sm font-bold text-[#4c7d36]">
          Selected Scheme: {scheme.name}
        </div>
        <div className="text-[11px] italic font-semibold text-[#4c7d36] mt-0.5">
          (for {selectedState.name} state - {districtText})
        </div>
        <div className="text-[11px] text-slate-700 mt-1 space-y-0.5">
          <div>
            <span className="font-semibold">Sector:</span> {scheme.sector}
          </div>
          <div>
            <span className="font-semibold">Ministry:</span> {scheme.ministry}
          </div>
          <div>
            <span className="font-semibold">Department Name:</span> {scheme.department}
          </div>
        </div>
        <div className="mt-2 pt-1.5 border-t border-slate-400 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-800">
          <span>
            DGQI Score of selected Scheme:{' '}
            <strong className="tabular-nums">{scheme.dgqiSchemeScore}</strong>
          </span>
          <span>
            DGQI Score of Ministry / Department:{' '}
            <strong className="tabular-nums">{selectedState.dgqiScore}</strong>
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
            className="bg-[#f2f6ee] py-2.5 px-2 text-center flex flex-col justify-center"
          >
            <div className="text-[11px] text-[#4c7d36] leading-tight">
              {box.label}
            </div>
            <div className="text-sm font-bold text-[#3d6b29] tabular-nums mt-0.5">
              {box.value}
            </div>
          </div>
        ))}
      </div>

      {/* 5-Column (or 3-Column) KPI Charts Row with Olive-Sage Headers */}
      <div
        className={`grid grid-cols-1 gap-1.5 ${
          hasEmploymentGroups ? 'lg:grid-cols-5' : 'lg:grid-cols-3'
        }`}
      >
        {/* 1. Numerical KPIs */}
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

        {/* 2. Currency KPIs (Lollipop Chart) */}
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

        {/* 3. Percent KPIs */}
        <div className="border border-slate-200 bg-white flex flex-col">
          <div className="bg-[#718666] py-1.5 px-2 text-center text-xs font-bold text-white">
            Percent KPIs
          </div>
          <div className="p-2 h-[310px] flex items-center">
            {percentKpis.length === 0 ? (
              <div className="w-full text-center text-xs text-slate-500">
                No percent KPIs
              </div>
            ) : (
              <div className="w-full h-[250px]">
                <Bar
                  data={{
                    labels: percentKpis.map((k) => k.name),
                    datasets: [
                      {
                        data: percentKpis.map((k) => k.value),
                        backgroundColor: '#5a9641',
                        barThickness: 28,
                      },
                    ],
                  }}
                  options={buildGreenBarOptions(percentKpis, 'Percent')}
                />
              </div>
            )}
          </div>
        </div>

        {/* 4. Employment (no.) KPIs (Lollipop Chart) */}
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

        {/* 5. Employment (Person Days) KPIs (Lollipop Chart) */}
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

      {/* Social Category-wise Distribution of KPIs */}
      <div className="border border-slate-200 bg-white flex flex-col">
        <div className="bg-[#718666] py-1.5 px-3 text-center text-xs font-bold text-white">
          Social Category-wise Distribution of KPIs
        </div>
        <div className="p-3">
          <div className="flex items-center gap-4 text-[11px] text-slate-700 mb-2">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-[#d49a2a] inline-block" />
              SC Category
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-[#9e473c] inline-block" />
              ST Category
            </span>
          </div>

          {socialGroups.activeWorkers.length > 0 || socialGroups.empDays.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {socialGroups.activeWorkers.length > 0 && (
                <div className="flex flex-col items-center">
                  <div className="w-full max-w-[260px] h-[195px]">
                    <Doughnut
                      data={buildSocialDoughnutData(socialGroups.activeWorkers)}
                      options={buildDoughnutOptions(socialGroups.activeWorkers)}
                      plugins={[centerTextPlugin]}
                    />
                  </div>
                  <div className="text-[11px] text-slate-700 mt-1">
                    Active Workers
                  </div>
                </div>
              )}
              {socialGroups.empDays.length > 0 && (
                <div className="flex flex-col items-center">
                  <div className="w-full max-w-[260px] h-[195px]">
                    <Doughnut
                      data={buildSocialDoughnutData(socialGroups.empDays)}
                      options={buildDoughnutOptions(socialGroups.empDays)}
                      plugins={[centerTextPlugin]}
                    />
                  </div>
                  <div className="text-[11px] text-slate-700 mt-1">
                    Employment Generated (in PersonDays)
                  </div>
                </div>
              )}
            </div>
          ) : socialGroups.completed.length > 0 ? (
            <div className="flex flex-col items-center">
              <div className="w-full max-w-[260px] h-[195px]">
                <Doughnut
                  data={buildSocialDoughnutData(socialGroups.completed)}
                  options={buildDoughnutOptions(socialGroups.completed)}
                  plugins={[centerTextPlugin]}
                />
              </div>
              <div className="text-[11px] text-slate-700 mt-1">
                Social Category Distribution
              </div>
            </div>
          ) : genderGroups.length > 0 ? (
            <div className="flex flex-col items-center">
              <div className="w-full max-w-[260px] h-[195px]">
                <Doughnut
                  data={{
                    labels: genderGroups.map((k) => k.genderTag ?? 'Other'),
                    datasets: [
                      {
                        data: genderGroups.map((k) => k.value),
                        backgroundColor: ['#5086a7', '#e28b3b', '#da5853'],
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
            (for {selectedState.name} state - {districtText})
          </span>
        </div>

        <div className="overflow-x-auto max-h-[300px] overflow-y-auto custom-scrollbar">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead className="sticky top-0 bg-[#c8d6bd] border-b border-slate-300">
              <tr className="text-slate-900 font-semibold">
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

        {/* Selected KPI Detail Footer */}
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
                {activeKpi.isBeneficiary ? 'Beneficiary KPIs' : 'Non-Beneficiary KPIs'}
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
    </div>
  );
}
