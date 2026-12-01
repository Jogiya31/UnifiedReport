import { useEffect, useMemo, useState } from 'react';
import { Bar, Doughnut } from 'react-chartjs-2';
import {
  centerTextPlugin,
  formatExactValue,
  formatIndianCompact,
} from '../../utils/chartSetup';
import { exportToExcel } from '../../utils/exportUtils';
import { ExportButtons } from '../ExportButtons';
import { OverviewFilterStrip } from '../OverviewFilterStrip';

const GENDER_COLORS = {
  Male: '#5086a7',
  Female: '#e28b3b',
  Transgender: '#da5853',
  Other: '#849eb8',
};

const SOCIAL_COLORS = {
  'SC Category': '#e28b3b',
  'ST Category': '#5086a7',
  'SC/ST': '#97c188',
  'OBC Category': '#7ebc79',
  Minority: '#b497bd',
  Other: '#849eb8',
};

export function NationalView({
  schemes,
  filterOptions,
  selectedSchemeId,
  onSelectSchemeId,
  filters,
  onUpdateFilters,
}) {
  const matchingSchemes = useMemo(() => {
    return schemes.filter((s) => {
      if (filters.granularity !== 'All' && s.granularity !== filters.granularity)
        return false;
      if (filters.sector !== 'All' && s.sector !== filters.sector) return false;
      if (filters.department !== 'All' && s.department !== filters.department)
        return false;
      return true;
    });
  }, [schemes, filters.granularity, filters.sector, filters.department]);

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
      schemes[0] ??
      null,
    [matchingSchemes, selectedSchemeId, schemes]
  );

  const filteredKpis = useMemo(() => {
    if (!scheme || matchingSchemes.length === 0) return [];
    return scheme.kpis.filter((k) => {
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
    });
  }, [scheme, matchingSchemes.length, filters]);

  const [selectedKpiId, setSelectedKpiId] = useState('');

  useEffect(() => {
    const defaultKpi =
      filteredKpis.find((k) => k.name.includes('Completed Houses-Female')) ??
      filteredKpis[0];
    setSelectedKpiId(defaultKpi?.id ?? '');
  }, [scheme?.id, filteredKpis]);

  const activeKpi = useMemo(() => {
    return (
      filteredKpis.find((k) => k.id === selectedKpiId) ??
      filteredKpis[0] ??
      null
    );
  }, [filteredKpis, selectedKpiId]);

  const counts = useMemo(() => {
    return {
      total: filteredKpis.length,
      beneficiary: filteredKpis.filter((k) => k.isBeneficiary).length,
      critical: filteredKpis.filter((k) => k.isCritical).length,
      sectoral: filteredKpis.filter((k) => k.isSectoral).length,
      target: filteredKpis.filter((k) => k.isTarget).length,
      gender: filteredKpis.filter((k) => k.isGender).length,
      social: filteredKpis.filter((k) => k.isSocial).length,
    };
  }, [filteredKpis]);

  const numericalKpis = useMemo(
    () =>
      filteredKpis
        .filter((k) => k.kind === 'Numerical')
        .sort((a, b) => b.value - a.value),
    [filteredKpis]
  );

  const currencyKpis = useMemo(
    () =>
      filteredKpis
        .filter((k) => k.kind === 'Currency')
        .sort((a, b) => b.value - a.value),
    [filteredKpis]
  );

  const percentKpis = useMemo(
    () =>
      filteredKpis
        .filter((k) => k.kind === 'Percent')
        .sort((a, b) => b.value - a.value),
    [filteredKpis]
  );

  const buildHorizBarOptions = (items, kind) => ({
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    onClick: (_evt, elements) => {
      if (elements.length > 0) {
        const item = items[elements[0].index];
        if (item) setSelectedKpiId(item.id);
      }
    },
    layout: { padding: { right: kind === 'Currency' ? 110 : 62 } },
    plugins: {
      legend: { display: false },
      datalabels: {
        anchor: 'end',
        align: 'right',
        offset: 4,
        color: '#111827',
        font: { size: 9, weight: 600 },
        formatter: (val, ctx) => {
          const item = items[ctx.dataIndex];
          return formatIndianCompact(val, kind, item?.unit);
        },
      },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const item = items[ctx.dataIndex];
            return `${formatExactValue(ctx.parsed.x ?? 0, kind)} ${item?.unit ?? ''}`;
          },
        },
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
          callback: (_val, idx) => {
            const name = items[idx]?.name ?? '';
            return name.length > 26 ? `${name.slice(0, 24)}..` : name;
          },
        },
      },
    },
  });

  const genderCompleted = useMemo(() => {
    return filteredKpis.filter(
      (k) => k.isGender && (k.genderGroup === 'Completed Houses' || !k.genderGroup)
    );
  }, [filteredKpis]);

  const genderSanctioned = useMemo(() => {
    return filteredKpis.filter(
      (k) => k.isGender && k.genderGroup === 'Sanctioned Houses'
    );
  }, [filteredKpis]);

  const socialItems = useMemo(() => {
    return filteredKpis.filter((k) => k.isSocial && k.socialTag);
  }, [filteredKpis]);

  const buildDoughnutData = (items, colorMap, tagExtractor) => ({
    labels: items.map(tagExtractor),
    datasets: [
      {
        data: items.map((k) => k.value),
        backgroundColor: items.map(
          (k) => colorMap[tagExtractor(k)] ?? '#6baed6'
        ),
        borderColor: '#ffffff',
        borderWidth: 2,
      },
    ],
  });

  const buildDoughnutOptions = (items) => {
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
          formatter: (val, ctx) => {
            const lbl = ctx.chart.data.labels?.[ctx.dataIndex] ?? '';
            return `${lbl}\n${formatIndianCompact(val, 'Numerical')}`;
          },
        },
        centerText: {
          line1: 'All',
          line2: formatIndianCompact(total, 'Numerical'),
        },
      },
    };
  };

  const handleExportExcel = () => {
    if (!scheme) return;
    const cols = [
      { header: 'KPI', accessor: (r) => r.name },
      { header: 'KPI Category', accessor: (r) => r.kpiCategory },
      { header: 'Data Time Range', accessor: (r) => r.dataTimeRange },
      { header: 'Unit (National)', accessor: (r) => r.unit },
      { header: 'KPI Value (National)', accessor: (r) => r.value },
      { header: 'Frequency', accessor: (r) => r.frequency },
      { header: 'Beneficiary KPI', accessor: (r) => (r.isBeneficiary ? 'Yes' : 'No') },
      { header: 'Critical KPI', accessor: (r) => (r.isCritical ? 'Yes' : 'No') },
      { header: 'Sectoral KPI', accessor: (r) => (r.isSectoral ? 'Yes' : 'No') },
      { header: 'Target KPI', accessor: (r) => (r.isTarget ? 'Yes' : 'No') },
    ];
    exportToExcel(
      `unified-report-${scheme.id}`,
      `UNIFIED REPORT - ${scheme.name}`,
      [
        ['Sector', scheme.sector],
        ['Ministry', scheme.ministry],
        ['Department', scheme.department],
        ['DGQI Scheme Score', String(scheme.dgqiSchemeScore)],
      ],
      cols,
      filteredKpis
    );
  };

  return (
    <div className="space-y-2.5 px-2 sm:px-3 pb-4">
      {/* Dark Charcoal Select Scheme Bar + Export Icons */}
      <div className="flex items-center gap-2">
        <div className="flex-1 bg-[#333333] text-white px-3 py-1.5 flex flex-col items-stretch">
          <div className="text-center text-xs font-semibold text-white mb-1">
            Select Scheme
          </div>
          <select
            aria-label="Select Scheme"
            value={matchingSchemes.length === 0 || !scheme ? '' : scheme.id}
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

      {/* 8-Column Filter Strip matching Overview */}
      <OverviewFilterStrip
        filters={filters}
        filterOptions={filterOptions}
        onUpdateFilters={onUpdateFilters}
      />

      {!scheme ? (
        <div className="py-12 text-center text-xs text-slate-500">
          No scheme records available.
        </div>
      ) : (
        <>

      {/* Selected Scheme Metadata Header */}
      <div className="pt-2 pb-1 text-center">
        <div className="text-sm font-bold text-slate-900 underline">
          Selected Scheme: {scheme.name}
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
        <div className="mt-2 pt-1.5 border-t border-slate-300 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-800">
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

      {/* 7-Box KPI Count Row */}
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
            className="bg-[#f4f6f8] py-2.5 px-2 text-center flex flex-col justify-center"
          >
            <div className="text-[11px] text-slate-700 leading-tight">
              {box.label}
            </div>
            <div className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
              {box.value}
            </div>
          </div>
        ))}
      </div>

      {/* 3-Column KPI Charts Row: Numerical | Currency | Percent */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
        <div className="border border-slate-200 bg-[#f4f6f8] flex flex-col">
          <div className="bg-[#d6e6eb] py-1.5 px-3 text-center text-xs font-bold text-slate-900">
            Numerical KPIs
          </div>
          <div className="p-2.5 h-[290px] overflow-y-auto custom-scrollbar">
            {numericalKpis.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                No numerical KPIs match filters
              </div>
            ) : (
              <div style={{ height: Math.max(250, numericalKpis.length * 22) }}>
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
            )}
          </div>
        </div>

        <div className="border border-slate-200 bg-[#f4f6f8] flex flex-col">
          <div className="bg-[#d6e6eb] py-1.5 px-3 text-center text-xs font-bold text-slate-900">
            Currency KPIs
          </div>
          <div className="p-2.5 h-[290px] overflow-y-auto custom-scrollbar">
            {currencyKpis.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                No currency KPIs match filters
              </div>
            ) : (
              <div style={{ height: Math.max(250, currencyKpis.length * 28) }}>
                <Bar
                  data={{
                    labels: currencyKpis.map((k) => k.name),
                    datasets: [
                      {
                        data: currencyKpis.map((k) => k.value),
                        backgroundColor: '#467da0',
                        barThickness: 18,
                      },
                    ],
                  }}
                  options={buildHorizBarOptions(currencyKpis, 'Currency')}
                />
              </div>
            )}
          </div>
        </div>

        <div className="border border-slate-200 bg-[#f4f6f8] flex flex-col">
          <div className="bg-[#d6e6eb] py-1.5 px-3 text-center text-xs font-bold text-slate-900">
            Percent KPIs
          </div>
          <div className="p-2.5 h-[290px] overflow-y-auto custom-scrollbar">
            {percentKpis.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                No percent KPIs match filters
              </div>
            ) : (
              <div style={{ height: Math.max(250, percentKpis.length * 36) }}>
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

      {/* 2-Column Distribution Row: Gender & Social Category */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
        <div className="border border-slate-200 bg-[#f4f6f8] flex flex-col">
          <div className="bg-[#d6e6eb] py-1.5 px-3 text-center text-xs font-bold text-slate-900">
            Gender wise Distribution of KPIs
          </div>
          <div className="p-3">
            <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-700 mb-2">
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
              {[...genderCompleted, ...genderSanctioned].some(
                (k) => !k.genderTag || k.genderTag === 'Other'
              ) && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-[#849eb8] inline-block" />
                  Other
                </span>
              )}
            </div>

            {genderCompleted.length === 0 && genderSanctioned.length === 0 ? (
              <div className="h-[190px] flex items-center justify-center text-xs text-slate-500">
                No gender-classified KPIs under current filters
              </div>
            ) : (
              <div
                className={`grid grid-cols-1 ${
                  genderSanctioned.length > 0 ? 'sm:grid-cols-2' : ''
                } gap-3`}
              >
                {genderCompleted.length > 0 && (
                  <div className="flex flex-col items-center">
                    <div className="w-full max-w-[220px] h-[185px]">
                      <Doughnut
                        data={buildDoughnutData(
                          genderCompleted,
                          GENDER_COLORS,
                          (k) => k.genderTag ?? 'Other'
                        )}
                        options={buildDoughnutOptions(genderCompleted)}
                        plugins={[centerTextPlugin]}
                      />
                    </div>
                    <div className="text-[11px] text-slate-700 mt-1">
                      {scheme.name.includes('Awaas')
                        ? 'Completed Houses'
                        : 'Gender Distribution'}
                    </div>
                  </div>
                )}

                {genderSanctioned.length > 0 && (
                  <div className="flex flex-col items-center">
                    <div className="w-full max-w-[220px] h-[185px]">
                      <Doughnut
                        data={buildDoughnutData(
                          genderSanctioned,
                          GENDER_COLORS,
                          (k) => k.genderTag ?? 'Other'
                        )}
                        options={buildDoughnutOptions(genderSanctioned)}
                        plugins={[centerTextPlugin]}
                      />
                    </div>
                    <div className="text-[11px] text-slate-700 mt-1">
                      Sanctioned Houses
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="border border-slate-200 bg-[#f4f6f8] flex flex-col">
          <div className="bg-[#d6e6eb] py-1.5 px-3 text-center text-xs font-bold text-slate-900">
            Social Category wise Distribution of KPIs
          </div>
          <div className="p-3">
            <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-700 mb-2">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-[#e28b3b] inline-block" />
                SC Category
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-[#5086a7] inline-block" />
                ST Category
              </span>
              {socialItems.some((k) => k.socialTag === 'SC/ST') && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-[#97c188] inline-block" />
                  SC/ST
                </span>
              )}
              {socialItems.some((k) => k.socialTag === 'OBC Category') && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-[#7ebc79] inline-block" />
                  OBC Category
                </span>
              )}
              {socialItems.some((k) => k.socialTag === 'Minority') && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-[#b497bd] inline-block" />
                  Minority
                </span>
              )}
              {socialItems.some((k) => k.socialTag === 'Other') && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-[#849eb8] inline-block" />
                  Other
                </span>
              )}
            </div>

            {socialItems.length === 0 ? (
              <div className="h-[190px] flex items-center justify-center text-xs text-slate-500">
                No social category KPIs under current filters
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <div className="w-full max-w-[250px] h-[185px]">
                  <Doughnut
                    data={buildDoughnutData(
                      socialItems,
                      SOCIAL_COLORS,
                      (k) => k.socialTag ?? 'Other'
                    )}
                    options={buildDoughnutOptions(socialItems)}
                    plugins={[centerTextPlugin]}
                  />
                </div>
                <div className="text-[11px] text-slate-700 mt-1">
                  {scheme.name.includes('Awaas')
                    ? 'Completed Houses'
                    : 'Social Category Distribution'}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom 2-Column Row: Summary Table & Selected KPI Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2">
        <div className="lg:col-span-7 border border-slate-200 bg-[#f4f6f8] flex flex-col">
          <div className="bg-[#d6e6eb] py-1.5 px-3 text-center text-xs font-bold text-slate-900">
            KPIs (All): Information Summary Table
          </div>
          <div className="px-3 py-2 text-xs text-slate-900 border-b border-slate-200 bg-white">
            Scheme: <strong>{scheme.name}</strong>
          </div>
          <div className="overflow-x-auto max-h-[290px] overflow-y-auto custom-scrollbar bg-white">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead className="sticky top-0 bg-white border-b border-slate-300">
                <tr className="text-slate-700 font-semibold">
                  <th className="py-1.5 px-2.5">KPI</th>
                  <th className="py-1.5 px-2">KPI Category</th>
                  <th className="py-1.5 px-2">Data Time Range</th>
                  <th className="py-1.5 px-2">Unit (National)</th>
                  <th className="py-1.5 px-2.5 text-right">KPI Value (National)</th>
                </tr>
              </thead>
              <tbody>
                {filteredKpis.map((k, idx) => {
                  const isSelected = activeKpi?.id === k.id;
                  return (
                    <tr
                      key={k.id}
                      onClick={() => setSelectedKpiId(k.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#dcecf2] font-medium'
                          : idx % 2 === 1
                          ? 'bg-[#f4f6f8] hover:bg-[#e8f1f5]'
                          : 'bg-white hover:bg-[#e8f1f5]'
                      }`}
                    >
                      <td className="py-1.5 px-2.5 text-slate-900">{k.name}</td>
                      <td className="py-1.5 px-2 text-slate-700">{k.kpiCategory}</td>
                      <td className="py-1.5 px-2 text-slate-600 whitespace-nowrap">
                        {k.dataTimeRange}
                      </td>
                      <td className="py-1.5 px-2 text-slate-700">{k.unit}</td>
                      <td className="py-1.5 px-2.5 text-right tabular-nums text-slate-900">
                        {formatExactValue(k.value, k.kind)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 border border-slate-200 bg-[#f4f6f8] flex flex-col">
          <div className="bg-[#d6e6eb] py-1.5 px-3 text-center text-xs font-bold text-slate-900">
            KPI (per Selection): Information in Detail
          </div>
          <div className="p-3 flex-1 flex flex-col justify-between bg-[#f4f6f8]">
            <div>
              <div className="text-[11px] font-semibold text-slate-700 mb-1">
                Please select at least one KPI ⤵
              </div>
              <select
                aria-label="Select KPI for detail inspection"
                value={activeKpi?.id ?? ''}
                onChange={(e) => setSelectedKpiId(e.target.value)}
                className="w-full h-7 px-2 text-xs bg-white border border-slate-300 text-slate-900 focus:outline-none"
              >
                {filteredKpis.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.name}
                  </option>
                ))}
              </select>

              {activeKpi ? (
                <div className="mt-4 space-y-1.5 text-xs text-slate-800">
                  <div className="font-bold text-sm text-slate-900">
                    Selected KPI: {activeKpi.name}
                  </div>
                  <div>
                    <span className="font-medium">Scheme Name:</span> {scheme.name}
                  </div>
                  <div>
                    <span className="font-medium">KPI Category:</span> {activeKpi.kpiCategory}
                  </div>
                  <div className="flex flex-wrap gap-6">
                    <span>
                      <span className="font-medium">KPI Value:</span>{' '}
                      <strong className="tabular-nums">
                        {formatExactValue(activeKpi.value, activeKpi.kind)}
                      </strong>
                    </span>
                    <span>
                      <span className="font-medium">Unit:</span> {activeKpi.unit}
                    </span>
                  </div>
                  <div>
                    <span className="font-medium">KPI Value Type:</span> {activeKpi.valueType}
                  </div>
                  <div>
                    <span className="font-medium">Data Frequency:</span> {activeKpi.frequency}
                  </div>
                </div>
              ) : (
                <div className="mt-6 text-xs text-slate-500">
                  No KPI available for the active filter selection.
                </div>
              )}
            </div>

            {activeKpi && (
              <div className="mt-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  <div
                    className={`py-2 px-1.5 text-center text-[11px] font-semibold text-slate-900 ${
                      activeKpi.isBeneficiary ? 'bg-[#7ebc79]' : 'bg-[#e08b89]'
                    }`}
                  >
                    {activeKpi.isBeneficiary
                      ? 'Beneficiary KPIs'
                      : 'Non-Beneficiary KPIs'}
                  </div>
                  <div
                    className={`py-2 px-1.5 text-center text-[11px] font-semibold text-slate-900 ${
                      activeKpi.isCritical ? 'bg-[#7ebc79]' : 'bg-[#e08b89]'
                    }`}
                  >
                    {activeKpi.isCritical ? 'Critical KPIs' : 'Non-Critical KPIs'}
                  </div>
                  <div
                    className={`py-2 px-1.5 text-center text-[11px] font-semibold text-slate-900 ${
                      activeKpi.isSectoral ? 'bg-[#7ebc79]' : 'bg-[#e08b89]'
                    }`}
                  >
                    {activeKpi.isSectoral ? 'Sectoral KPIs' : 'Non-Sectoral KPIs'}
                  </div>
                  <div
                    className={`py-2 px-1.5 text-center text-[11px] font-semibold text-slate-900 ${
                      activeKpi.isTarget ? 'bg-[#7ebc79]' : 'bg-[#e08b89]'
                    }`}
                  >
                    {activeKpi.isTarget ? 'Target KPIs' : 'Non-Target KPIs'}
                  </div>
                </div>
                <div className="mt-2 text-[10px] text-slate-600 flex items-center gap-1">
                  <span className="text-amber-600">▲</span>
                  <span>
                    Green color = KPI belongs to the category; Red Color = KPI does not belong to the category.
                  </span>
                </div>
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
