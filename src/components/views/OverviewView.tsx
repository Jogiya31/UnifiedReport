import type { ChartData, ChartOptions } from 'chart.js';
import { useMemo, useState } from 'react';
import { Bar, Doughnut } from 'react-chartjs-2';
import { SCHEMES_DATA } from '../../data/unifiedReportData';
import type {
  GranularityType,
  KpiItem,
  OverviewFilterState,
  PeriodicityType,
  SchemeEntry,
} from '../../types/unifiedReport';
import { centerTextPlugin, formatExactValue } from '../../utils/chartSetup';
import { exportToCSV, exportToExcel } from '../../utils/exportUtils';
import { ExportButtons } from '../ExportButtons';
import { OverviewFilterStrip } from '../OverviewFilterStrip';

interface OverviewViewProps {
  filters: OverviewFilterState;
  onUpdateFilters: (patch: Partial<OverviewFilterState>) => void;
  onOpenSchemeInNational: (schemeId: string) => void;
}

const SECTOR_PALETTE: Record<string, string> = {
  'Foreign & Security': '#b0988a',
  'Finance & Economy': '#a6cee3',
  'Infrastructure & Resources': '#fdcda0',
  'Social & Welfare': '#d9b8d4',
  'Technology & Governance': '#8cb3c9',
  'Agriculture & Rural': '#b2df8a',
};

const DEPT_PALETTE = [
  '#a6cee3',
  '#b2df8a',
  '#fdcda0',
  '#b0988a',
  '#e7969c',
  '#8cb3c9',
  '#fdbf6f',
  '#cab2d6',
  '#a1d99b',
  '#9ecae1',
  '#f4cae4',
];

const PERIODICITY_COLORS: Record<PeriodicityType, string> = {
  Monthly: '#849eb8',
  Quarterly: '#dc807b',
  Yearly: '#97c188',
  Daily: '#e7c677',
  'Half Yearly': '#e29d5e',
  Weekly: '#b497bd',
};

function filterKpisForScheme(
  kpis: KpiItem[],
  filters: OverviewFilterState
): KpiItem[] {
  return kpis.filter((k) => {
    if (filters.beneficiaryKpi === 'Beneficiary KPIs' && !k.isBeneficiary)
      return false;
    if (filters.beneficiaryKpi === 'Non-Beneficiary KPIs' && k.isBeneficiary)
      return false;
    if (filters.criticalKpi === 'Critical KPIs' && !k.isCritical) return false;
    if (filters.criticalKpi === 'Non-Critical KPIs' && k.isCritical)
      return false;
    if (filters.sectoralKpi === 'Sectoral KPIs' && !k.isSectoral) return false;
    if (filters.sectoralKpi === 'Non-Sectoral KPIs' && k.isSectoral)
      return false;
    if (filters.targetKpi === 'Target KPIs' && !k.isTarget) return false;
    if (filters.targetKpi === 'Non-Target KPIs' && k.isTarget) return false;
    return true;
  });
}

interface GroupedKpiRow {
  schemeId: string;
  sector: string;
  department: string;
  granularity: GranularityType;
  schemeName: string;
  dataTimeRange: string;
  kpi: KpiItem;
  sectorSpan: number;
  deptSpan: number;
  granSpan: number;
  schemeSpan: number;
}

export function OverviewView({
  filters,
  onUpdateFilters,
  onOpenSchemeInNational,
}: OverviewViewProps) {
  const [listViewOpen, setListViewOpen] = useState(false);

  const filteredSchemes = useMemo(() => {
    return SCHEMES_DATA.map((sch) => ({
      ...sch,
      filteredKpis: filterKpisForScheme(sch.kpis, filters),
    })).filter((sch) => {
      if (filters.periodicity !== 'All' && sch.periodicity !== filters.periodicity)
        return false;
      if (filters.granularity !== 'All' && sch.granularity !== filters.granularity)
        return false;
      if (filters.sector !== 'All' && sch.sector !== filters.sector) return false;
      if (filters.department !== 'All' && sch.department !== filters.department)
        return false;
      return sch.filteredKpis.length > 0;
    });
  }, [filters]);

  // All schemes matching filters when in List View (or sorted by Sector -> Dept -> Granularity -> Scheme)
  const groupedListRows: GroupedKpiRow[] = useMemo(() => {
    const sortedSchemes = [...filteredSchemes].sort((a, b) => {
      const sCmp = a.sector.localeCompare(b.sector);
      if (sCmp !== 0) return sCmp;
      const dCmp = a.department.localeCompare(b.department);
      if (dCmp !== 0) return dCmp;
      const gCmp = a.granularity.localeCompare(b.granularity);
      if (gCmp !== 0) return gCmp;
      return a.name.localeCompare(b.name);
    });

    const flat: GroupedKpiRow[] = [];
    for (const sch of sortedSchemes) {
      const sortedKpis = [...sch.filteredKpis].sort((a, b) =>
        a.name.localeCompare(b.name)
      );
      for (const kpi of sortedKpis) {
        flat.push({
          schemeId: sch.id,
          sector: sch.sector,
          department: sch.department,
          granularity: sch.granularity,
          schemeName: sch.name,
          dataTimeRange: kpi.dataTimeRange,
          kpi,
          sectorSpan: 0,
          deptSpan: 0,
          granSpan: 0,
          schemeSpan: 0,
        });
      }
    }

    // Compute exact rowSpan values for Sector, Department, Granularity, and Scheme
    let i = 0;
    while (i < flat.length) {
      let sEnd = i + 1;
      while (sEnd < flat.length && flat[sEnd].sector === flat[i].sector) sEnd++;
      flat[i].sectorSpan = sEnd - i;

      let j = i;
      while (j < sEnd) {
        let dEnd = j + 1;
        while (dEnd < sEnd && flat[dEnd].department === flat[j].department) dEnd++;
        flat[j].deptSpan = dEnd - j;

        let g = j;
        while (g < dEnd) {
          let gEnd = g + 1;
          while (gEnd < dEnd && flat[gEnd].granularity === flat[g].granularity)
            gEnd++;
          flat[g].granSpan = gEnd - g;

          let k = g;
          while (k < gEnd) {
            let kEnd = k + 1;
            while (kEnd < gEnd && flat[kEnd].schemeId === flat[k].schemeId) kEnd++;
            flat[k].schemeSpan = kEnd - k;
            k = kEnd;
          }
          g = gEnd;
        }
        j = dEnd;
      }
      i = sEnd;
    }

    return flat;
  }, [filteredSchemes]);

  const summary = useMemo(() => {
    const schemesCount = filteredSchemes.length;
    const deptCount = new Set(filteredSchemes.map((s) => s.department)).size;
    const sectorCount = new Set(filteredSchemes.map((s) => s.sector)).size;

    const allFilteredKpis = filteredSchemes.flatMap((s) => s.filteredKpis);
    const totalKpis = allFilteredKpis.length;
    const criticalCount = allFilteredKpis.filter((k) => k.isCritical).length;
    const sectoralCount = allFilteredKpis.filter((k) => k.isSectoral).length;
    const beneficiaryCount = allFilteredKpis.filter((k) => k.isBeneficiary).length;
    const targetCount = allFilteredKpis.filter((k) => k.isTarget).length;
    const genderCount = allFilteredKpis.filter((k) => k.isGender).length;
    const socialCount = allFilteredKpis.filter((k) => k.isSocial).length;

    return {
      schemesCount,
      deptCount,
      sectorCount,
      totalKpis,
      criticalCount,
      sectoralCount,
      beneficiaryCount,
      targetCount,
      genderCount,
      socialCount,
    };
  }, [filteredSchemes]);

  // 1. Sector-wise Scheme count
  const sectorStats = useMemo(() => {
    const map = new Map<string, number>();
    for (const sch of filteredSchemes) {
      map.set(sch.sector, (map.get(sch.sector) ?? 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [filteredSchemes]);

  const sectorChartData: ChartData<'bar'> = {
    labels: sectorStats.map(([sec]) => {
      const parts = sec.split(' & ');
      return parts.length === 2 ? [`${parts[0]} &`, parts[1]] : sec;
    }),
    datasets: [
      {
        label: 'Schemes',
        data: sectorStats.map(([, c]) => c),
        backgroundColor: sectorStats.map(
          ([sec]) => SECTOR_PALETTE[sec] ?? '#8cb3c9'
        ),
        borderRadius: 1,
        barPercentage: 0.45,
      },
    ],
  };

  const sectorChartOptions: ChartOptions<'bar'> = {
    responsive: true,
    maintainAspectRatio: false,
    onClick: (_evt, elements) => {
      if (elements.length > 0) {
        const idx = elements[0].index;
        const clickedSector = sectorStats[idx]?.[0];
        if (clickedSector) {
          onUpdateFilters({
            sector: filters.sector === clickedSector ? 'All' : clickedSector,
            department: 'All',
          });
        }
      }
    },
    plugins: {
      legend: { display: false },
      datalabels: {
        anchor: 'end',
        align: 'top',
        offset: 2,
        color: '#111827',
        font: { size: 10, weight: 600 },
      },
      tooltip: {
        callbacks: {
          title: (items) => sectorStats[items[0]?.dataIndex ?? 0]?.[0] ?? '',
          label: (ctx) => `Schemes: ${ctx.parsed.y}`,
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        border: { color: '#cbd5e1' },
        ticks: { color: '#1f2937', font: { size: 9 } },
      },
      y: {
        display: false,
        beginAtZero: true,
        suggestedMax: Math.max(10, ...sectorStats.map((s) => s[1])) + 2,
      },
    },
  };

  // 2. Department-wise Scheme count
  const deptStats = useMemo(() => {
    const map = new Map<string, number>();
    for (const sch of filteredSchemes) {
      map.set(sch.department, (map.get(sch.department) ?? 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [filteredSchemes]);

  const deptChartData: ChartData<'bar'> = {
    labels: deptStats.map(([d]) => d),
    datasets: [
      {
        label: 'Schemes',
        data: deptStats.map(([, c]) => c),
        backgroundColor: deptStats.map(
          (_, i) => DEPT_PALETTE[i % DEPT_PALETTE.length]
        ),
        barThickness: 12,
      },
    ],
  };

  const deptChartOptions: ChartOptions<'bar'> = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    onClick: (_evt, elements) => {
      if (elements.length > 0) {
        const idx = elements[0].index;
        const clickedDept = deptStats[idx]?.[0];
        if (clickedDept) {
          onUpdateFilters({
            department: filters.department === clickedDept ? 'All' : clickedDept,
          });
        }
      }
    },
    layout: { padding: { right: 24 } },
    plugins: {
      legend: { display: false },
      datalabels: {
        anchor: 'end',
        align: 'right',
        offset: 4,
        color: '#111827',
        font: { size: 9.5, weight: 600 },
      },
    },
    scales: {
      x: {
        display: false,
        beginAtZero: true,
        suggestedMax: Math.max(8, ...deptStats.map((d) => d[1])) + 2,
      },
      y: {
        grid: { display: false },
        border: { display: false },
        ticks: { color: '#1f2937', font: { size: 9.5 } },
      },
    },
  };

  // 3. Scheme Granularity-wise Scheme count
  const granularityStats = useMemo(() => {
    const map = new Map<GranularityType, number>();
    for (const sch of filteredSchemes) {
      map.set(sch.granularity, (map.get(sch.granularity) ?? 0) + 1);
    }
    return Array.from(map.entries());
  }, [filteredSchemes]);

  const granularityChartData: ChartData<'doughnut'> = {
    labels: granularityStats.map(([g]) => g),
    datasets: [
      {
        data: granularityStats.map(([, c]) => c),
        backgroundColor: ['#f5b864', '#6baed6', '#74c476'],
        borderColor: '#ffffff',
        borderWidth: 2,
      },
    ],
  };

  const granularityOptions: ChartOptions<'doughnut'> = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '64%',
    onClick: (_evt, elements) => {
      if (elements.length > 0) {
        const g = granularityStats[elements[0].index]?.[0];
        if (g) {
          onUpdateFilters({
            granularity: filters.granularity === g ? 'All' : g,
          });
        }
      }
    },
    layout: { padding: 26 },
    plugins: {
      legend: { display: false },
      datalabels: {
        anchor: 'end',
        align: 'end',
        offset: 6,
        color: '#111827',
        font: { size: 9.5, weight: 600 },
        formatter: (val, ctx) => {
          const label = ctx.chart.data.labels?.[ctx.dataIndex] ?? '';
          return `${label}\n${val}`;
        },
      },
      // @ts-expect-error custom plugin option
      centerText: {
        line1:
          granularityStats.length === 1
            ? granularityStats[0][0]
            : 'Total Schemes',
        line2: String(summary.schemesCount),
      },
    },
  };

  // 4. Periodicity-wise Scheme count
  const periodicityStats = useMemo(() => {
    const map = new Map<PeriodicityType, number>();
    for (const sch of filteredSchemes) {
      map.set(sch.periodicity, (map.get(sch.periodicity) ?? 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [filteredSchemes]);

  const periodicityChartData: ChartData<'doughnut'> = {
    labels: periodicityStats.map(([p]) => p),
    datasets: [
      {
        data: periodicityStats.map(([, c]) => c),
        backgroundColor: periodicityStats.map(
          ([p]) => PERIODICITY_COLORS[p] ?? '#849eb8'
        ),
        borderColor: '#ffffff',
        borderWidth: 2,
      },
    ],
  };

  const periodicityOptions: ChartOptions<'doughnut'> = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '62%',
    onClick: (_evt, elements) => {
      if (elements.length > 0) {
        const p = periodicityStats[elements[0].index]?.[0];
        if (p) {
          onUpdateFilters({
            periodicity: filters.periodicity === p ? 'All' : p,
          });
        }
      }
    },
    layout: { padding: 28 },
    plugins: {
      legend: { display: false },
      datalabels: {
        anchor: 'end',
        align: 'end',
        offset: 5,
        color: '#111827',
        font: { size: 9.5, weight: 600 },
        formatter: (val, ctx) => {
          const label = ctx.chart.data.labels?.[ctx.dataIndex] ?? '';
          return `${label}\n${val}`;
        },
      },
      // @ts-expect-error custom plugin option
      centerText: {
        line1: 'Total Schemes',
        line2: String(summary.schemesCount),
      },
    },
  };

  // 5. Scheme-wise KPIs count
  const schemeKpiSorted = useMemo(() => {
    return [...filteredSchemes].sort(
      (a, b) => b.filteredKpis.length - a.filteredKpis.length
    );
  }, [filteredSchemes]);

  const schemeKpiChartData: ChartData<'bar'> = {
    labels: schemeKpiSorted.map((s) => s.name),
    datasets: [
      {
        label: 'KPIs Count',
        data: schemeKpiSorted.map((s) => s.filteredKpis.length),
        backgroundColor: schemeKpiSorted.map(
          (s, i) => SECTOR_PALETTE[s.sector] ?? DEPT_PALETTE[i % DEPT_PALETTE.length]
        ),
        barPercentage: 0.58,
      },
    ],
  };

  const schemeKpiOptions: ChartOptions<'bar'> = {
    responsive: true,
    maintainAspectRatio: false,
    onClick: (_evt, elements) => {
      if (elements.length > 0) {
        const sch = schemeKpiSorted[elements[0].index];
        if (sch) onOpenSchemeInNational(sch.id);
      }
    },
    layout: { padding: { top: 18 } },
    plugins: {
      legend: { display: false },
      datalabels: {
        anchor: 'end',
        align: 'top',
        offset: 2,
        color: '#111827',
        font: { size: 9, weight: 600 },
        rotation: -90,
      },
      tooltip: {
        callbacks: {
          afterLabel: () => 'Click bar to open in National View',
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        border: { color: '#cbd5e1' },
        ticks: {
          color: '#1f2937',
          font: { size: 8.5 },
          maxRotation: 90,
          minRotation: 90,
          autoSkip: false,
        },
      },
      y: {
        display: false,
        beginAtZero: true,
        suggestedMax:
          Math.max(10, ...schemeKpiSorted.map((s) => s.filteredKpis.length)) + 5,
      },
    },
  };

  const handleExportOverviewExcel = () => {
    if (listViewOpen) {
      exportToExcel(
        'unified-report-schemes-kpis-list',
        'UNIFIED REPORT - Sector, Ministry & KPI List',
        [
          ['Granularity', filters.granularity],
          ['Schemes', String(summary.schemesCount)],
          ['KPIs', String(groupedListRows.length)],
        ],
        [
          { header: 'Sector Name', accessor: (r: GroupedKpiRow) => r.sector },
          { header: 'Department Name', accessor: (r: GroupedKpiRow) => r.department },
          { header: 'Scheme Granularity', accessor: (r: GroupedKpiRow) => r.granularity },
          { header: 'Scheme Name', accessor: (r: GroupedKpiRow) => r.schemeName },
          { header: 'Data Time Range', accessor: (r: GroupedKpiRow) => r.dataTimeRange },
          { header: 'KPI', accessor: (r: GroupedKpiRow) => r.kpi.name },
          { header: 'Unit (National)', accessor: (r: GroupedKpiRow) => r.kpi.unit },
          { header: 'KPI Value (National)', accessor: (r: GroupedKpiRow) => r.kpi.value },
        ],
        groupedListRows
      );
      return;
    }

    const cols = [
      { header: 'Scheme Name', accessor: (r: SchemeEntry & { filteredKpis: KpiItem[] }) => r.name },
      { header: 'Sector', accessor: (r: SchemeEntry & { filteredKpis: KpiItem[] }) => r.sector },
      { header: 'Ministry', accessor: (r: SchemeEntry & { filteredKpis: KpiItem[] }) => r.ministry },
      { header: 'Department', accessor: (r: SchemeEntry & { filteredKpis: KpiItem[] }) => r.department },
      { header: 'Granularity', accessor: (r: SchemeEntry & { filteredKpis: KpiItem[] }) => r.granularity },
      { header: 'Periodicity', accessor: (r: SchemeEntry & { filteredKpis: KpiItem[] }) => r.periodicity },
      { header: 'KPIs Count', accessor: (r: SchemeEntry & { filteredKpis: KpiItem[] }) => r.filteredKpis.length },
      { header: 'DGQI Score', accessor: (r: SchemeEntry & { filteredKpis: KpiItem[] }) => r.dgqiSchemeScore },
    ];
    exportToExcel(
      'unified-report-overview',
      'UNIFIED REPORT All KPI - Overview',
      [
        ['Schemes', String(summary.schemesCount)],
        ['Ministries & Depts', String(summary.deptCount)],
        ['Sectors', String(summary.sectorCount)],
        ['Total KPIs', String(summary.totalKpis)],
      ],
      cols,
      schemeKpiSorted
    );
  };

  // Exact List View matching image_b8f0fa4d.png when banner is clicked
  if (listViewOpen) {
    return (
      <div className="px-2 sm:px-3 pb-4 space-y-2">
        <div className="border-t border-slate-700 pt-2 flex items-center gap-2">
          <div className="flex-1 flex justify-center">
            <button
              type="button"
              onClick={() => setListViewOpen(false)}
              className="w-full max-w-[660px] bg-[#6b6461] hover:bg-[#595350] text-white text-xs font-semibold py-1 px-4 text-center transition-colors cursor-pointer"
            >
              Click here to collapse the list
            </button>
          </div>
          <div className="flex items-center gap-1.5 no-print">
            <button
              type="button"
              onClick={() =>
                exportToCSV(
                  'unified-report-schemes-kpis-list',
                  [
                    { header: 'Sector Name', accessor: (r) => r.sector },
                    { header: 'Department Name', accessor: (r) => r.department },
                    { header: 'Scheme Granularity', accessor: (r) => r.granularity },
                    { header: 'Scheme Name', accessor: (r) => r.schemeName },
                    { header: 'Data Time Range', accessor: (r) => r.dataTimeRange },
                    { header: 'KPI', accessor: (r) => r.kpi.name },
                    { header: 'Unit (National)', accessor: (r) => r.kpi.unit },
                    { header: 'KPI Value (National)', accessor: (r) => r.kpi.value },
                  ],
                  groupedListRows
                )
              }
              className="h-7 px-2 text-[11px] font-medium border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer"
            >
              CSV
            </button>
            <ExportButtons
              onExportExcel={handleExportOverviewExcel}
              onExportPDF={() => window.print()}
            />
          </div>
        </div>

        <OverviewFilterStrip filters={filters} onUpdateFilters={onUpdateFilters} />

        {/* Exact Grouped 8-Column Hierarchical List Table */}
        <div className="border border-slate-300 bg-white overflow-x-auto max-h-[78vh] overflow-y-auto custom-scrollbar">
          <table className="w-full border-collapse text-[11px] text-slate-900">
            <thead className="sticky top-0 z-10 bg-[#dce8ee] border-b border-slate-300">
              <tr className="text-center font-bold text-slate-800">
                <th className="py-2 px-2.5 border-r border-slate-300">Sector Name</th>
                <th className="py-2 px-2.5 border-r border-slate-300">Department Name</th>
                <th className="py-2 px-2.5 border-r border-slate-300">Scheme Granularity</th>
                <th className="py-2 px-2.5 border-r border-slate-300">Scheme Name</th>
                <th className="py-2 px-2.5 border-r border-slate-300">Data Time Range</th>
                <th className="py-2 px-2.5 border-r border-slate-300">KPI</th>
                <th className="py-2 px-2.5 border-r border-slate-300">Unit (National)</th>
                <th className="py-2 px-2.5 text-right">KPI Value (National)</th>
              </tr>
            </thead>
            <tbody>
              {groupedListRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    No schemes or KPIs match the active filter criteria.
                  </td>
                </tr>
              ) : (
                groupedListRows.map((row) => (
                  <tr
                    key={`${row.schemeId}_${row.kpi.id}`}
                    className="border-b border-slate-200 hover:bg-[#f4f9fb]"
                  >
                    {row.sectorSpan > 0 && (
                      <td
                        rowSpan={row.sectorSpan}
                        className="py-2 px-2.5 align-top text-center border-r border-slate-300 bg-white font-medium"
                      >
                        {row.sector}
                      </td>
                    )}
                    {row.deptSpan > 0 && (
                      <td
                        rowSpan={row.deptSpan}
                        className="py-2 px-2.5 align-top text-center border-r border-slate-300 bg-white"
                      >
                        {row.department}
                      </td>
                    )}
                    {row.granSpan > 0 && (
                      <td
                        rowSpan={row.granSpan}
                        className="py-2 px-2.5 align-top text-center border-r border-slate-300 bg-white"
                      >
                        {row.granularity}
                      </td>
                    )}
                    {row.schemeSpan > 0 && (
                      <td
                        rowSpan={row.schemeSpan}
                        className="py-2 px-2.5 align-top text-center border-r border-slate-300 bg-white"
                      >
                        <button
                          type="button"
                          onClick={() => onOpenSchemeInNational(row.schemeId)}
                          className="text-slate-900 hover:text-[#3e7894] hover:underline font-medium cursor-pointer"
                        >
                          {row.schemeName}
                        </button>
                      </td>
                    )}
                    <td className="py-1.5 px-2.5 border-r border-slate-200 whitespace-nowrap text-center text-slate-700">
                      {row.dataTimeRange}
                    </td>
                    <td className="py-1.5 px-2.5 border-r border-slate-200 text-slate-900">
                      {row.kpi.name}
                    </td>
                    <td className="py-1.5 px-2.5 border-r border-slate-200 text-center text-slate-700 whitespace-nowrap">
                      {row.kpi.unit}
                    </td>
                    <td className="py-1.5 px-2.5 text-right tabular-nums text-slate-900 whitespace-nowrap">
                      {formatExactValue(row.kpi.value, row.kpi.kind)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2.5 px-2 sm:px-3 pb-4">
      {/* Teal clickable bar + Export icons */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setListViewOpen(true)}
          className="flex-1 bg-[#3e7894] hover:bg-[#356982] text-white text-xs font-semibold py-1.5 px-3 text-center transition-colors cursor-pointer"
        >
          Click to view Sector-wise, Ministry/Department-wise and list of Schemes and KPIs
        </button>
        <ExportButtons
          onExportExcel={handleExportOverviewExcel}
          onExportPDF={() => window.print()}
        />
      </div>

      {/* 8-Column Filter Strip */}
      <OverviewFilterStrip filters={filters} onUpdateFilters={onUpdateFilters} />

      {/* KPI Tiles Row */}
      <div className="grid grid-cols-2 md:grid-cols-12 gap-1.5">
        <div className="md:col-span-2 bg-[#f4f6f8] py-4 px-2 text-center flex flex-col justify-center">
          <div className="text-[11px] text-slate-600">#Schemes</div>
          <div className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
            {summary.schemesCount}
          </div>
        </div>
        <div className="md:col-span-2 bg-[#f4f6f8] py-4 px-2 text-center flex flex-col justify-center">
          <div className="text-[11px] text-slate-600">#Min. & Dept</div>
          <div className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
            {summary.deptCount}
          </div>
        </div>
        <div className="md:col-span-2 bg-[#f4f6f8] py-4 px-2 text-center flex flex-col justify-center">
          <div className="text-[11px] text-slate-600">#Sectors</div>
          <div className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
            {summary.sectorCount}
          </div>
        </div>
        <div className="md:col-span-2 bg-[#f4f6f8] py-4 px-2 text-center flex flex-col justify-center">
          <div className="text-[11px] text-slate-600">#KPIs</div>
          <div className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
            {summary.totalKpis}
          </div>
        </div>
        <div className="col-span-2 md:col-span-4 flex flex-col gap-1.5">
          <div className="flex-1 bg-[#f4f6f8] py-2 px-3 text-center flex flex-col justify-center">
            <div className="text-[10px] text-slate-600">
              #Critical KPIs | #Sectoral KPIs | #Beneficiary KPIs | #Target KPIs
            </div>
            <div className="text-xs font-bold text-slate-900 tabular-nums mt-0.5">
              {summary.criticalCount} | {summary.sectoralCount} |{' '}
              {summary.beneficiaryCount} | {summary.targetCount}
            </div>
          </div>
          <div className="flex-1 bg-[#f4f6f8] py-2 px-3 text-center flex flex-col justify-center">
            <div className="text-[10px] text-slate-600">
              #Gender Classification KPIs | #Social Classification KPIs
            </div>
            <div className="text-xs font-bold text-slate-900 tabular-nums mt-0.5">
              {summary.genderCount} | {summary.socialCount}
            </div>
          </div>
        </div>
      </div>

      {/* 2x2 Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
        <div className="border border-slate-200 bg-[#f4f6f8] flex flex-col">
          <div className="bg-[#d6e6eb] py-1.5 px-3 text-center text-xs font-bold text-slate-900">
            Sector-wise Scheme count
          </div>
          <div className="p-3 h-[265px]">
            <Bar data={sectorChartData} options={sectorChartOptions} />
          </div>
        </div>

        <div className="border border-slate-200 bg-[#f4f6f8] flex flex-col">
          <div className="bg-[#d6e6eb] py-1.5 px-3 text-center text-xs font-bold text-slate-900">
            Department-wise Scheme count
          </div>
          <div className="p-2.5 h-[265px] overflow-y-auto custom-scrollbar">
            <div style={{ height: Math.max(240, deptStats.length * 24) }}>
              <Bar data={deptChartData} options={deptChartOptions} />
            </div>
          </div>
        </div>

        <div className="border border-slate-200 bg-[#f4f6f8] flex flex-col">
          <div className="bg-[#d6e6eb] py-1.5 px-3 text-center text-xs font-bold text-slate-900">
            Scheme Granularity-wise Scheme count
          </div>
          <div className="p-3 h-[250px] flex items-center justify-center">
            <div className="w-full max-w-[300px] h-full">
              <Doughnut
                data={granularityChartData}
                options={granularityOptions}
                plugins={[centerTextPlugin]}
              />
            </div>
          </div>
        </div>

        <div className="border border-slate-200 bg-[#f4f6f8] flex flex-col">
          <div className="bg-[#d6e6eb] py-1.5 px-3 text-center text-xs font-bold text-slate-900">
            Periodicity-wise Scheme count
          </div>
          <div className="p-3 h-[250px] flex items-center justify-center">
            <div className="w-full max-w-[320px] h-full">
              <Doughnut
                data={periodicityChartData}
                options={periodicityOptions}
                plugins={[centerTextPlugin]}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Full-Width Chart */}
      <div className="border border-slate-200 bg-[#f4f6f8] flex flex-col">
        <div className="bg-[#d6e6eb] py-1.5 px-3 text-center text-xs font-bold text-slate-900">
          Scheme-wise KPIs count
        </div>
        <div className="p-3 h-[270px] overflow-x-auto custom-scrollbar">
          <div style={{ minWidth: Math.max(720, schemeKpiSorted.length * 32), height: '100%' }}>
            <Bar data={schemeKpiChartData} options={schemeKpiOptions} />
          </div>
        </div>
      </div>
    </div>
  );
}
