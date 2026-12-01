import type { ChartOptions } from 'chart.js';
import { useEffect, useMemo, useState } from 'react';
import { Bar, Doughnut } from 'react-chartjs-2';
import { DISTRICTS_LIST, SCHEMES_DATA, STATES_LIST } from '../../data/unifiedReportData';
import type { KpiItem, SchemeKpiFilterState } from '../../types/unifiedReport';
import {
  centerTextPlugin,
  formatExactValue,
  formatIndianCompact,
} from '../../utils/chartSetup';
import { exportToExcel } from '../../utils/exportUtils';
import { ExportButtons } from '../ExportButtons';

interface DistrictViewProps {
  selectedSchemeId: string;
  onSelectSchemeId: (id: string) => void;
  selectedStateId: string;
  onSelectStateId: (id: string) => void;
  filters: SchemeKpiFilterState;
  onUpdateFilters: (patch: Partial<SchemeKpiFilterState>) => void;
}

function scaleKpiToDistrict(
  kpi: KpiItem,
  stateShare: number,
  districtShare: number,
  perfFactor: number
): KpiItem {
  if (kpi.kind === 'Percent') {
    return {
      ...kpi,
      value: Math.min(99.5, Number((kpi.value * perfFactor).toFixed(2))),
    };
  }
  const combinedShare = stateShare * districtShare;
  const scaled =
    kpi.kind === 'Currency'
      ? Number((kpi.value * combinedShare * perfFactor).toFixed(2))
      : Math.round(kpi.value * combinedShare * perfFactor);
  return { ...kpi, value: scaled };
}

export function DistrictView({
  selectedSchemeId,
  onSelectSchemeId,
  selectedStateId,
  onSelectStateId,
  filters,
  onUpdateFilters,
}: DistrictViewProps) {
  const scheme = useMemo(
    () => SCHEMES_DATA.find((s) => s.id === selectedSchemeId) ?? SCHEMES_DATA[0],
    [selectedSchemeId]
  );

  const statesWithDistricts = useMemo(() => {
    const ids = new Set(DISTRICTS_LIST.map((d) => d.stateId));
    return STATES_LIST.filter((s) => ids.has(s.id));
  }, []);

  const activeState = useMemo(
    () =>
      statesWithDistricts.find((s) => s.id === selectedStateId) ??
      statesWithDistricts[0],
    [statesWithDistricts, selectedStateId]
  );

  const stateDistricts = useMemo(
    () => DISTRICTS_LIST.filter((d) => d.stateId === activeState.id),
    [activeState.id]
  );

  const [selectedDistrictId, setSelectedDistrictId] = useState<string>(
    stateDistricts[0]?.id ?? ''
  );

  useEffect(() => {
    if (!stateDistricts.some((d) => d.id === selectedDistrictId)) {
      setSelectedDistrictId(stateDistricts[0]?.id ?? '');
    }
  }, [stateDistricts, selectedDistrictId]);

  const activeDistrict = useMemo(
    () =>
      stateDistricts.find((d) => d.id === selectedDistrictId) ?? stateDistricts[0],
    [stateDistricts, selectedDistrictId]
  );

  const districtKpis = useMemo(() => {
    if (!activeDistrict) return [];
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
        scaleKpiToDistrict(
          k,
          activeState.shareFactor,
          activeDistrict.shareFactor,
          activeDistrict.performanceFactor
        )
      );
  }, [scheme, activeState, activeDistrict, filters]);

  const [selectedKpiId, setSelectedKpiId] = useState<string>('');

  useEffect(() => {
    setSelectedKpiId(
      (districtKpis.find((k) => k.kind === 'Numerical') ?? districtKpis[0])?.id ?? ''
    );
  }, [scheme.id, activeDistrict?.id, districtKpis]);

  const activeKpi = useMemo(
    () =>
      districtKpis.find((k) => k.id === selectedKpiId) ?? districtKpis[0] ?? null,
    [districtKpis, selectedKpiId]
  );

  const numericalKpis = useMemo(
    () =>
      districtKpis
        .filter((k) => k.kind === 'Numerical')
        .sort((a, b) => b.value - a.value),
    [districtKpis]
  );

  const percentKpis = useMemo(
    () =>
      districtKpis
        .filter((k) => k.kind === 'Percent')
        .sort((a, b) => b.value - a.value),
    [districtKpis]
  );

  const referenceKpi = useMemo(
    () =>
      scheme.kpis.find((k) => k.id === activeKpi?.id) ??
      scheme.kpis.find((k) => k.kind === 'Numerical') ??
      scheme.kpis[0],
    [scheme, activeKpi]
  );

  const districtComparison = useMemo(() => {
    return stateDistricts
      .map((d) => ({
        district: d,
        val: referenceKpi
          ? scaleKpiToDistrict(
              referenceKpi,
              activeState.shareFactor,
              d.shareFactor,
              d.performanceFactor
            ).value
          : 0,
      }))
      .sort((a, b) => b.val - a.val);
  }, [stateDistricts, activeState, referenceKpi]);

  const genderCompleted = useMemo(
    () =>
      districtKpis.filter(
        (k) => k.isGender && (k.genderGroup === 'Completed Houses' || !k.genderGroup)
      ),
    [districtKpis]
  );

  const socialItems = useMemo(
    () => districtKpis.filter((k) => k.isSocial && k.socialTag),
    [districtKpis]
  );

  const buildHorizBarOptions = (
    items: KpiItem[],
    kind: 'Numerical' | 'Percent'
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
    layout: { padding: { right: 62 } },
    plugins: {
      legend: { display: false },
      datalabels: {
        anchor: 'end',
        align: 'right',
        offset: 4,
        color: '#111827',
        font: { size: 9, weight: 600 },
        formatter: (val: number, ctx) =>
          formatIndianCompact(val, kind, items[ctx.dataIndex]?.unit),
      },
    },
    scales: {
      x: {
        display: false,
        beginAtZero: true,
        suggestedMax: Math.max(1, ...items.map((i) => i.value)) * 1.18,
      },
      y: {
        grid: { display: false },
        border: { display: false },
        ticks: {
          color: '#1f2937',
          font: { size: 9 },
          callback: (_v, idx) => {
            const name = items[idx]?.name ?? '';
            return name.length > 26 ? `${name.slice(0, 24)}..` : name;
          },
        },
      },
    },
  });

  const comparisonOptions: ChartOptions<'bar'> = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    onClick: (_evt, elements) => {
      if (elements.length > 0) {
        const d = districtComparison[elements[0].index]?.district;
        if (d) setSelectedDistrictId(d.id);
      }
    },
    layout: { padding: { right: 62 } },
    plugins: {
      legend: { display: false },
      datalabels: {
        anchor: 'end',
        align: 'right',
        offset: 4,
        color: '#111827',
        font: { size: 9.5, weight: 600 },
        formatter: (val: number) =>
          formatIndianCompact(
            val,
            referenceKpi?.kind ?? 'Numerical',
            referenceKpi?.unit
          ),
      },
    },
    scales: {
      x: {
        display: false,
        beginAtZero: true,
        suggestedMax:
          Math.max(1, ...districtComparison.map((d) => d.val)) * 1.2,
      },
      y: {
        grid: { display: false },
        border: { display: false },
        ticks: { color: '#1f2937', font: { size: 10 } },
      },
    },
  };

  const buildDoughnutOptions = (items: KpiItem[]): ChartOptions<'doughnut'> => {
    const total = items.reduce((a, b) => a + b.value, 0);
    return {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '62%',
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
          line1: 'District All',
          line2: formatIndianCompact(total, 'Numerical'),
        },
      },
    };
  };

  const handleExportExcel = () => {
    const cols = [
      { header: 'KPI', accessor: (r: KpiItem) => r.name },
      { header: 'KPI Category', accessor: (r: KpiItem) => r.kpiCategory },
      { header: 'Unit', accessor: (r: KpiItem) => r.unit },
      {
        header: `KPI Value (${activeDistrict?.name ?? ''})`,
        accessor: (r: KpiItem) => r.value,
      },
    ];
    exportToExcel(
      `unified-report-district-${activeDistrict?.id ?? 'all'}`,
      `UNIFIED REPORT District View - ${activeDistrict?.name ?? ''}`,
      [
        ['Scheme', scheme.name],
        ['State', activeState.name],
        ['District', activeDistrict?.name ?? ''],
      ],
      cols,
      districtKpis
    );
  };

  return (
    <div className="space-y-2.5 px-2 sm:px-3 pb-4">
      {/* Dark Charcoal Selector Bar */}
      <div className="flex items-center gap-2">
        <div className="flex-1 bg-[#333333] text-white px-3 py-1.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select Scheme"
              value={scheme.id}
              onChange={(e) => onSelectSchemeId(e.target.value)}
              className="bg-[#333333] text-white text-xs font-medium border border-slate-500 px-2 py-1 min-w-[200px] focus:outline-none"
            >
              {SCHEMES_DATA.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Select State"
              value={activeState.id}
              onChange={(e) => onSelectStateId(e.target.value)}
              className="bg-[#333333] text-white text-xs font-medium border border-slate-500 px-2 py-1 min-w-[150px] focus:outline-none"
            >
              {statesWithDistricts.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Select District"
              value={activeDistrict?.id ?? ''}
              onChange={(e) => setSelectedDistrictId(e.target.value)}
              className="bg-[#333333] text-white text-xs font-medium border border-slate-500 px-2 py-1 min-w-[150px] focus:outline-none"
            >
              {stateDistricts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} {d.isAspirational ? '(Aspirational)' : ''}
                </option>
              ))}
            </select>
          </div>
          <span className="hidden lg:inline text-xs font-semibold text-white">
            District Level Drill-Down
          </span>
        </div>
        <ExportButtons
          onExportExcel={handleExportExcel}
          onExportPDF={() => window.print()}
        />
      </div>

      {/* 5-Column Filter Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-1.5 no-print">
        <div className="bg-[#f4f6f8] px-2.5 py-1.5">
          <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
            Periodicity
          </label>
          <select
            aria-label="Periodicity"
            value={filters.periodicity}
            onChange={(e) =>
              onUpdateFilters({
                periodicity: e.target.value as SchemeKpiFilterState['periodicity'],
              })
            }
            className="w-full text-[11px] font-medium text-slate-900 bg-transparent focus:outline-none"
          >
            <option value="All">All</option>
            {(['Daily', 'Weekly', 'Monthly', 'Quarterly', 'Half Yearly', 'Yearly'] as const).map(
              (p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              )
            )}
          </select>
        </div>

        <div className="bg-[#f4f6f8] px-2.5 py-1.5">
          <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
            Beneficiary / Non-Beneficiary KPIs
          </label>
          <select
            aria-label="Beneficiary KPIs"
            value={filters.beneficiaryKpi}
            onChange={(e) =>
              onUpdateFilters({
                beneficiaryKpi: e.target.value as SchemeKpiFilterState['beneficiaryKpi'],
              })
            }
            className="w-full text-[11px] font-medium text-slate-900 bg-transparent focus:outline-none"
          >
            <option value="All">All</option>
            <option value="Beneficiary KPIs">Beneficiary KPIs</option>
            <option value="Non-Beneficiary KPIs">Non-Beneficiary KPIs</option>
          </select>
        </div>

        <div className="bg-[#f4f6f8] px-2.5 py-1.5">
          <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
            Critical / Non-Critical KPIs
          </label>
          <select
            aria-label="Critical KPIs"
            value={filters.criticalKpi}
            onChange={(e) =>
              onUpdateFilters({
                criticalKpi: e.target.value as SchemeKpiFilterState['criticalKpi'],
              })
            }
            className="w-full text-[11px] font-medium text-slate-900 bg-transparent focus:outline-none"
          >
            <option value="All">All</option>
            <option value="Critical KPIs">Critical KPIs</option>
            <option value="Non-Critical KPIs">Non-Critical KPIs</option>
          </select>
        </div>

        <div className="bg-[#f4f6f8] px-2.5 py-1.5">
          <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
            Sectoral / Non-Sectoral KPIs
          </label>
          <select
            aria-label="Sectoral KPIs"
            value={filters.sectoralKpi}
            onChange={(e) =>
              onUpdateFilters({
                sectoralKpi: e.target.value as SchemeKpiFilterState['sectoralKpi'],
              })
            }
            className="w-full text-[11px] font-medium text-slate-900 bg-transparent focus:outline-none"
          >
            <option value="All">All</option>
            <option value="Sectoral KPIs">Sectoral KPIs</option>
            <option value="Non-Sectoral KPIs">Non-Sectoral KPIs</option>
          </select>
        </div>

        <div className="bg-[#f4f6f8] px-2.5 py-1.5">
          <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
            Target / Non-Target KPIs
          </label>
          <select
            aria-label="Target KPIs"
            value={filters.targetKpi}
            onChange={(e) =>
              onUpdateFilters({
                targetKpi: e.target.value as SchemeKpiFilterState['targetKpi'],
              })
            }
            className="w-full text-[11px] font-medium text-slate-900 bg-transparent focus:outline-none"
          >
            <option value="All">All</option>
            <option value="Target KPIs">Target KPIs</option>
            <option value="Non-Target KPIs">Non-Target KPIs</option>
          </select>
        </div>
      </div>

      {/* District Context Header */}
      <div className="pt-2 pb-1 text-center">
        <div className="text-sm font-bold text-slate-900 underline">
          District View: {activeDistrict?.name} ({activeState.name}) — {scheme.name}
        </div>
        <div className="text-[11px] text-slate-700 mt-1">
          <span className="font-semibold">Classification:</span>{' '}
          {activeDistrict?.isAspirational ? 'Aspirational District' : 'Standard LGD District'} ·{' '}
          <span className="font-semibold">Sector:</span> {scheme.sector} ·{' '}
          <span className="font-semibold">Ministry:</span> {scheme.ministry}
        </div>
      </div>

      {/* 3-Column Chart.js Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
        <div className="border border-slate-200 bg-[#f4f6f8] flex flex-col">
          <div className="bg-[#d6e6eb] py-1.5 px-3 text-center text-xs font-bold text-slate-900">
            Districts in {activeState.name} ({referenceKpi?.name ?? 'KPI'})
          </div>
          <div className="p-2.5 h-[270px] flex items-center">
            <div className="w-full" style={{ height: Math.max(180, districtComparison.length * 46) }}>
              <Bar
                data={{
                  labels: districtComparison.map((d) => d.district.name),
                  datasets: [
                    {
                      data: districtComparison.map((d) => d.val),
                      backgroundColor: districtComparison.map((d) =>
                        d.district.id === activeDistrict?.id ? '#e28b3b' : '#467da0'
                      ),
                      barThickness: 18,
                    },
                  ],
                }}
                options={comparisonOptions}
              />
            </div>
          </div>
        </div>

        <div className="border border-slate-200 bg-[#f4f6f8] flex flex-col">
          <div className="bg-[#d6e6eb] py-1.5 px-3 text-center text-xs font-bold text-slate-900">
            Numerical KPIs ({activeDistrict?.name})
          </div>
          <div className="p-2.5 h-[270px] overflow-y-auto custom-scrollbar">
            <div style={{ height: Math.max(240, numericalKpis.length * 22) }}>
              <Bar
                data={{
                  labels: numericalKpis.map((k) => k.name),
                  datasets: [
                    {
                      data: numericalKpis.map((k) => k.value),
                      backgroundColor: '#467da0',
                      barThickness: 12,
                    },
                  ],
                }}
                options={buildHorizBarOptions(numericalKpis, 'Numerical')}
              />
            </div>
          </div>
        </div>

        <div className="border border-slate-200 bg-[#f4f6f8] flex flex-col">
          <div className="bg-[#d6e6eb] py-1.5 px-3 text-center text-xs font-bold text-slate-900">
            Percent KPIs ({activeDistrict?.name})
          </div>
          <div className="p-2.5 h-[270px] flex items-center">
            {percentKpis.length === 0 ? (
              <div className="w-full text-center text-xs text-slate-500">
                No percent KPIs match filters
              </div>
            ) : (
              <div className="w-full" style={{ height: Math.max(190, percentKpis.length * 42) }}>
                <Bar
                  data={{
                    labels: percentKpis.map((k) => k.name),
                    datasets: [
                      {
                        data: percentKpis.map((k) => k.value),
                        backgroundColor: '#467da0',
                        barThickness: 22,
                      },
                    ],
                  }}
                  options={buildHorizBarOptions(percentKpis, 'Percent')}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Gender & Social Doughnuts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
        <div className="border border-slate-200 bg-[#f4f6f8] flex flex-col">
          <div className="bg-[#d6e6eb] py-1.5 px-3 text-center text-xs font-bold text-slate-900">
            Gender wise Distribution ({activeDistrict?.name})
          </div>
          <div className="p-3 flex justify-center">
            {genderCompleted.length === 0 ? (
              <div className="h-[180px] flex items-center text-xs text-slate-500">
                No gender-classified KPIs under current filters
              </div>
            ) : (
              <div className="w-full max-w-[260px] h-[180px]">
                <Doughnut
                  data={{
                    labels: genderCompleted.map((k) => k.genderTag ?? 'Other'),
                    datasets: [
                      {
                        data: genderCompleted.map((k) => k.value),
                        backgroundColor: genderCompleted.map((k) =>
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
                  options={buildDoughnutOptions(genderCompleted)}
                  plugins={[centerTextPlugin]}
                />
              </div>
            )}
          </div>
        </div>

        <div className="border border-slate-200 bg-[#f4f6f8] flex flex-col">
          <div className="bg-[#d6e6eb] py-1.5 px-3 text-center text-xs font-bold text-slate-900">
            Social Category wise Distribution ({activeDistrict?.name})
          </div>
          <div className="p-3 flex justify-center">
            {socialItems.length === 0 ? (
              <div className="h-[180px] flex items-center text-xs text-slate-500">
                No social category KPIs under current filters
              </div>
            ) : (
              <div className="w-full max-w-[260px] h-[180px]">
                <Doughnut
                  data={{
                    labels: socialItems.map((k) => k.socialTag ?? 'Other'),
                    datasets: [
                      {
                        data: socialItems.map((k) => k.value),
                        backgroundColor: socialItems.map((k) =>
                          k.socialTag === 'SC Category' ? '#e28b3b' : '#5086a7'
                        ),
                        borderColor: '#ffffff',
                        borderWidth: 2,
                      },
                    ],
                  }}
                  options={buildDoughnutOptions(socialItems)}
                  plugins={[centerTextPlugin]}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* District Summary Table */}
      <div className="border border-slate-200 bg-[#f4f6f8] flex flex-col">
        <div className="bg-[#d6e6eb] py-1.5 px-3 text-center text-xs font-bold text-slate-900">
          KPIs (All): Information Summary Table ({activeDistrict?.name}, {activeState.name})
        </div>
        <div className="overflow-x-auto max-h-[260px] overflow-y-auto custom-scrollbar bg-white">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead className="sticky top-0 bg-white border-b border-slate-300">
              <tr className="text-slate-700 font-semibold">
                <th className="py-1.5 px-2.5">KPI</th>
                <th className="py-1.5 px-2">KPI Category</th>
                <th className="py-1.5 px-2">Data Frequency</th>
                <th className="py-1.5 px-2">Unit</th>
                <th className="py-1.5 px-2.5 text-right">
                  KPI Value ({activeDistrict?.name})
                </th>
              </tr>
            </thead>
            <tbody>
              {districtKpis.map((k, idx) => (
                <tr
                  key={k.id}
                  onClick={() => setSelectedKpiId(k.id)}
                  className={`cursor-pointer ${
                    activeKpi?.id === k.id
                      ? 'bg-[#dcecf2] font-medium'
                      : idx % 2 === 1
                      ? 'bg-[#f4f6f8] hover:bg-[#e8f1f5]'
                      : 'bg-white hover:bg-[#e8f1f5]'
                  }`}
                >
                  <td className="py-1.5 px-2.5 text-slate-900">{k.name}</td>
                  <td className="py-1.5 px-2 text-slate-700">{k.kpiCategory}</td>
                  <td className="py-1.5 px-2 text-slate-600">{k.frequency}</td>
                  <td className="py-1.5 px-2 text-slate-700">{k.unit}</td>
                  <td className="py-1.5 px-2.5 text-right tabular-nums text-slate-900">
                    {formatExactValue(k.value, k.kind)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
