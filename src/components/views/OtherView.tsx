import type { ChartOptions } from 'chart.js';
import { useMemo, useState } from 'react';
import { Bar, Doughnut } from 'react-chartjs-2';
import { SCHEMES_DATA } from '../../data/unifiedReportData';
import type { KpiItem } from '../../types/unifiedReport';
import { centerTextPlugin, formatExactValue } from '../../utils/chartSetup';
import { exportToCSV, exportToExcel } from '../../utils/exportUtils';
import { ExportButtons } from '../ExportButtons';

interface OtherViewProps {
  onOpenSchemeInNational: (schemeId: string) => void;
}

interface CatalogRow {
  schemeId: string;
  schemeName: string;
  sector: string;
  department: string;
  kpi: KpiItem;
}

export function OtherView({ onOpenSchemeInNational }: OtherViewProps) {
  const [sectorFilter, setSectorFilter] = useState<string>('All');
  const [categoryFilter, setCategoryFilter] = useState<'All' | 'Base KPI' | 'Derived KPI'>('All');
  const [valueTypeFilter, setValueTypeFilter] = useState<'All' | 'Cumulative' | 'Incremental' | 'Snapshot'>('All');
  const [searchText, setSearchText] = useState<string>('');

  const allCatalogRows: CatalogRow[] = useMemo(() => {
    return SCHEMES_DATA.flatMap((sch) =>
      sch.kpis.map((kpi) => ({
        schemeId: sch.id,
        schemeName: sch.name,
        sector: sch.sector,
        department: sch.department,
        kpi,
      }))
    );
  }, []);

  const sectors = useMemo(
    () => Array.from(new Set(SCHEMES_DATA.map((s) => s.sector))),
    []
  );

  const filteredRows = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return allCatalogRows.filter((row) => {
      if (sectorFilter !== 'All' && row.sector !== sectorFilter) return false;
      if (categoryFilter !== 'All' && row.kpi.kpiCategory !== categoryFilter)
        return false;
      if (valueTypeFilter !== 'All' && row.kpi.valueType !== valueTypeFilter)
        return false;
      if (q) {
        const hay = `${row.schemeName} ${row.kpi.name} ${row.sector} ${row.department}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allCatalogRows, sectorFilter, categoryFilter, valueTypeFilter, searchText]);

  const categoryCounts = useMemo(() => {
    const base = filteredRows.filter((r) => r.kpi.kpiCategory === 'Base KPI').length;
    const derived = filteredRows.filter((r) => r.kpi.kpiCategory === 'Derived KPI').length;
    return [base, derived];
  }, [filteredRows]);

  const valueTypeCounts = useMemo(() => {
    const cum = filteredRows.filter((r) => r.kpi.valueType === 'Cumulative').length;
    const snap = filteredRows.filter((r) => r.kpi.valueType === 'Snapshot').length;
    const inc = filteredRows.filter((r) => r.kpi.valueType === 'Incremental').length;
    return [cum, snap, inc];
  }, [filteredRows]);

  const kindCounts = useMemo(() => {
    const num = filteredRows.filter((r) => r.kpi.kind === 'Numerical').length;
    const cur = filteredRows.filter((r) => r.kpi.kind === 'Currency').length;
    const pct = filteredRows.filter((r) => r.kpi.kind === 'Percent').length;
    return [num, cur, pct];
  }, [filteredRows]);

  const barOptions: ChartOptions<'bar'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      datalabels: {
        anchor: 'end',
        align: 'top',
        offset: 2,
        color: '#111827',
        font: { size: 10, weight: 600 },
      },
    },
    scales: {
      x: { grid: { display: false }, ticks: { color: '#1f2937', font: { size: 10 } } },
      y: {
        display: false,
        beginAtZero: true,
        suggestedMax: Math.max(10, ...categoryCounts, ...kindCounts) + 18,
      },
    },
  };

  const doughnutOptions: ChartOptions<'doughnut'> = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '62%',
    layout: { padding: 24 },
    plugins: {
      legend: { display: false },
      datalabels: {
        anchor: 'end',
        align: 'end',
        offset: 4,
        color: '#111827',
        font: { size: 9.5, weight: 600 },
        formatter: (val, ctx) => {
          const lbl = ctx.chart.data.labels?.[ctx.dataIndex] ?? '';
          return val > 0 ? `${lbl}\n${val}` : '';
        },
      },
      // @ts-expect-error custom plugin option
      centerText: {
        line1: 'Total KPIs',
        line2: String(filteredRows.length),
      },
    },
  };

  const handleExportExcel = () => {
    const cols = [
      { header: 'Scheme Name', accessor: (r: CatalogRow) => r.schemeName },
      { header: 'Sector', accessor: (r: CatalogRow) => r.sector },
      { header: 'Department', accessor: (r: CatalogRow) => r.department },
      { header: 'KPI Name', accessor: (r: CatalogRow) => r.kpi.name },
      { header: 'KPI Category', accessor: (r: CatalogRow) => r.kpi.kpiCategory },
      { header: 'Value Type', accessor: (r: CatalogRow) => r.kpi.valueType },
      { header: 'Kind', accessor: (r: CatalogRow) => r.kpi.kind },
      { header: 'Frequency', accessor: (r: CatalogRow) => r.kpi.frequency },
      { header: 'Unit', accessor: (r: CatalogRow) => r.kpi.unit },
      { header: 'National Value', accessor: (r: CatalogRow) => r.kpi.value },
    ];
    exportToExcel(
      'unified-report-all-kpi-catalog',
      'UNIFIED REPORT - Complete KPI Classification Catalog',
      [
        ['Sector Filter', sectorFilter],
        ['KPI Category', categoryFilter],
        ['Total KPIs', String(filteredRows.length)],
      ],
      cols,
      filteredRows
    );
  };

  const handleExportCSV = () => {
    exportToCSV(
      'unified-report-all-kpi-catalog',
      [
        { header: 'Scheme', accessor: (r: CatalogRow) => r.schemeName },
        { header: 'Sector', accessor: (r: CatalogRow) => r.sector },
        { header: 'Department', accessor: (r: CatalogRow) => r.department },
        { header: 'KPI', accessor: (r: CatalogRow) => r.kpi.name },
        { header: 'KPI Category', accessor: (r: CatalogRow) => r.kpi.kpiCategory },
        { header: 'Value Type', accessor: (r: CatalogRow) => r.kpi.valueType },
        { header: 'Unit', accessor: (r: CatalogRow) => r.kpi.unit },
        { header: 'Value', accessor: (r: CatalogRow) => r.kpi.value },
      ],
      filteredRows
    );
  };

  return (
    <div className="space-y-2.5 px-2 sm:px-3 pb-4">
      {/* Dark Charcoal Header Bar */}
      <div className="flex items-center gap-2">
        <div className="flex-1 bg-[#333333] text-white px-3 py-1.5 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold">
            Other — KPI Classification, Metadata & Bulk Export
          </span>
          <button
            type="button"
            onClick={handleExportCSV}
            className="text-[11px] px-2.5 py-0.5 bg-[#3e7894] hover:bg-[#34667e] text-white font-medium cursor-pointer no-print"
          >
            Download CSV ({filteredRows.length} KPIs)
          </button>
        </div>
        <ExportButtons
          onExportExcel={handleExportExcel}
          onExportPDF={() => window.print()}
        />
      </div>

      {/* Filter Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1.5 no-print">
        <div className="bg-[#f4f6f8] px-2.5 py-1.5">
          <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
            Select Sector
          </label>
          <select
            aria-label="Select Sector"
            value={sectorFilter}
            onChange={(e) => setSectorFilter(e.target.value)}
            className="w-full text-[11px] font-medium text-slate-900 bg-transparent focus:outline-none"
          >
            <option value="All">All</option>
            {sectors.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="bg-[#f4f6f8] px-2.5 py-1.5">
          <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
            KPI Category
          </label>
          <select
            aria-label="KPI Category"
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as 'All' | 'Base KPI' | 'Derived KPI')
            }
            className="w-full text-[11px] font-medium text-slate-900 bg-transparent focus:outline-none"
          >
            <option value="All">All</option>
            <option value="Base KPI">Base KPI</option>
            <option value="Derived KPI">Derived KPI</option>
          </select>
        </div>

        <div className="bg-[#f4f6f8] px-2.5 py-1.5">
          <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
            KPI Value Type
          </label>
          <select
            aria-label="KPI Value Type"
            value={valueTypeFilter}
            onChange={(e) =>
              setValueTypeFilter(
                e.target.value as 'All' | 'Cumulative' | 'Incremental' | 'Snapshot'
              )
            }
            className="w-full text-[11px] font-medium text-slate-900 bg-transparent focus:outline-none"
          >
            <option value="All">All</option>
            <option value="Cumulative">Cumulative</option>
            <option value="Snapshot">Snapshot</option>
            <option value="Incremental">Incremental</option>
          </select>
        </div>

        <div className="bg-[#f4f6f8] px-2.5 py-1.5">
          <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
            Search KPI or Scheme
          </label>
          <input
            type="search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Type keyword..."
            className="w-full text-[11px] font-medium text-slate-900 bg-transparent focus:outline-none placeholder:text-slate-400"
          />
        </div>
      </div>

      {/* 3 Chart.js Distribution Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
        <div className="border border-slate-200 bg-[#f4f6f8] flex flex-col">
          <div className="bg-[#d6e6eb] py-1.5 px-3 text-center text-xs font-bold text-slate-900">
            KPI Category Breakdown
          </div>
          <div className="p-3 h-[210px]">
            <Bar
              data={{
                labels: ['Base KPI', 'Derived KPI'],
                datasets: [
                  {
                    data: categoryCounts,
                    backgroundColor: ['#467da0', '#e28b3b'],
                    barPercentage: 0.45,
                  },
                ],
              }}
              options={barOptions}
            />
          </div>
        </div>

        <div className="border border-slate-200 bg-[#f4f6f8] flex flex-col">
          <div className="bg-[#d6e6eb] py-1.5 px-3 text-center text-xs font-bold text-slate-900">
            KPI Value Type Distribution
          </div>
          <div className="p-3 h-[210px] flex justify-center">
            <div className="w-full max-w-[260px] h-full">
              <Doughnut
                data={{
                  labels: ['Cumulative', 'Snapshot', 'Incremental'],
                  datasets: [
                    {
                      data: valueTypeCounts,
                      backgroundColor: ['#5086a7', '#e28b3b', '#7ebc79'],
                      borderColor: '#ffffff',
                      borderWidth: 2,
                    },
                  ],
                }}
                options={doughnutOptions}
                plugins={[centerTextPlugin]}
              />
            </div>
          </div>
        </div>

        <div className="border border-slate-200 bg-[#f4f6f8] flex flex-col">
          <div className="bg-[#d6e6eb] py-1.5 px-3 text-center text-xs font-bold text-slate-900">
            KPI Data Unit Type
          </div>
          <div className="p-3 h-[210px]">
            <Bar
              data={{
                labels: ['Numerical', 'Currency', 'Percent'],
                datasets: [
                  {
                    data: kindCounts,
                    backgroundColor: ['#467da0', '#849eb8', '#97c188'],
                    barPercentage: 0.48,
                  },
                ],
              }}
              options={barOptions}
            />
          </div>
        </div>
      </div>

      {/* Unified Catalog Table */}
      <div className="border border-slate-200 bg-[#f4f6f8] flex flex-col">
        <div className="bg-[#d6e6eb] py-1.5 px-3 text-center text-xs font-bold text-slate-900">
          Master Unified KPI Catalog ({filteredRows.length} KPIs)
        </div>
        <div className="overflow-x-auto max-h-[340px] overflow-y-auto custom-scrollbar bg-white">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead className="sticky top-0 bg-white border-b border-slate-300">
              <tr className="text-slate-700 font-semibold">
                <th className="py-1.5 px-2.5">Scheme</th>
                <th className="py-1.5 px-2">Sector</th>
                <th className="py-1.5 px-2">KPI Name</th>
                <th className="py-1.5 px-2">Category</th>
                <th className="py-1.5 px-2">Value Type</th>
                <th className="py-1.5 px-2">Frequency</th>
                <th className="py-1.5 px-2">Unit</th>
                <th className="py-1.5 px-2.5 text-right">National Value</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((row, idx) => (
                <tr
                  key={`${row.schemeId}_${row.kpi.id}`}
                  onClick={() => onOpenSchemeInNational(row.schemeId)}
                  className={`cursor-pointer ${
                    idx % 2 === 1
                      ? 'bg-[#f4f6f8] hover:bg-[#e8f1f5]'
                      : 'bg-white hover:bg-[#e8f1f5]'
                  }`}
                >
                  <td className="py-1.5 px-2.5 font-medium text-[#2c5d76] underline">
                    {row.schemeName}
                  </td>
                  <td className="py-1.5 px-2 text-slate-600">{row.sector}</td>
                  <td className="py-1.5 px-2 text-slate-900">{row.kpi.name}</td>
                  <td className="py-1.5 px-2 text-slate-700">{row.kpi.kpiCategory}</td>
                  <td className="py-1.5 px-2 text-slate-700">{row.kpi.valueType}</td>
                  <td className="py-1.5 px-2 text-slate-600">{row.kpi.frequency}</td>
                  <td className="py-1.5 px-2 text-slate-700">{row.kpi.unit}</td>
                  <td className="py-1.5 px-2.5 text-right tabular-nums text-slate-900">
                    {formatExactValue(row.kpi.value, row.kpi.kind)}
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
