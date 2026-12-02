import { useMemo } from 'react';
import { SearchableSelect } from './SearchableSelect';

export const FILTER_LABEL_CLASS =
  'block font-bold text-slate-800 mb-0.5 truncate';

export const FILTER_SELECT_CLASS =
  'w-full h-6 px-1.5 text-[11px] bg-white border border-slate-700 text-slate-900 focus:outline-none';

export function OverviewFilterStrip({
  filters,
  onUpdateFilters,
  filterOptions,
  leadingFilters,
  totalColumns = 8,
}) {
  const periodicities = filterOptions?.periodicities ?? [];
  const granularities = filterOptions?.granularities ?? [];
  const sectors = filterOptions?.sectors ?? [];
  const toOptions = (values) =>
    [{ value: 'All', label: '(All)' }, ...values.map((value) => ({ value, label: value }))];

  const departments = useMemo(() => {
    if (!filterOptions) return [];
    if (filters.sector === 'All') {
      return filterOptions.departments ?? [];
    }
    return filterOptions.departmentsBySector?.[filters.sector] ?? [];
  }, [filterOptions, filters.sector]);

  const gridColsClass =
    totalColumns === 10
      ? 'grid-cols-2 sm:grid-cols-5 xl:grid-cols-10 gap-1.5'
      : 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2';

  return (
    <div className={`grid ${gridColsClass} text-[11px] no-print`}>
      {leadingFilters}

      <div className="bg-[#D3E7EC] p-1 p-1">
        <label className={FILTER_LABEL_CLASS}>Periodicity</label>
        <SearchableSelect
          aria-label="Periodicity"
          value={filters.periodicity}
          onChange={(value) => onUpdateFilters({ periodicity: value })}
          options={toOptions(periodicities)}
          className={FILTER_SELECT_CLASS}
        />
      </div>

      <div className="bg-[#D3E7EC] p-1">
        <label className={FILTER_LABEL_CLASS}>Select Scheme Granularity</label>
        <SearchableSelect
          aria-label="Select Scheme Granularity"
          value={filters.granularity}
          onChange={(value) => onUpdateFilters({ granularity: value })}
          options={toOptions(granularities)}
          className={FILTER_SELECT_CLASS}
        />
      </div>

      <div className="bg-[#D3E7EC] p-1">
        <label className={FILTER_LABEL_CLASS}>Select Sector</label>
        <SearchableSelect
          aria-label="Select Sector"
          value={filters.sector}
          onChange={(value) =>
            onUpdateFilters({ sector: value, department: 'All' })
          }
          options={toOptions(sectors)}
          className={FILTER_SELECT_CLASS}
        />
      </div>

      <div className="bg-[#D3E7EC] p-1">
        <label className={FILTER_LABEL_CLASS}>Select Department</label>
        <SearchableSelect
          aria-label="Select Department"
          value={filters.department}
          onChange={(value) => onUpdateFilters({ department: value })}
          options={toOptions(departments)}
          className={FILTER_SELECT_CLASS}
        />
      </div>

      <div className="bg-[#D3E7EC] p-1">
        <label className={FILTER_LABEL_CLASS}>Beneficiary KPI</label>
        <SearchableSelect
          aria-label="Beneficiary KPI"
          value={filters.beneficiaryKpi}
          onChange={(value) => onUpdateFilters({ beneficiaryKpi: value })}
          options={[
            { value: 'All', label: '(All)' },
            { value: 'Beneficiary KPIs', label: 'Beneficiary KPIs' },
            { value: 'Non-Beneficiary KPIs', label: 'Non-Beneficiary KPIs' },
          ]}
          className={FILTER_SELECT_CLASS}
        />
      </div>

      <div className="bg-[#D3E7EC] p-1">
        <label className={FILTER_LABEL_CLASS}>Critical KPI</label>
        <SearchableSelect
          aria-label="Critical KPI"
          value={filters.criticalKpi}
          onChange={(value) => onUpdateFilters({ criticalKpi: value })}
          options={[
            { value: 'All', label: '(All)' },
            { value: 'Non-Critical KPIs', label: 'Non-Critical KPIs' },
            { value: 'Critical KPIs', label: 'Critical KPIs' },
          ]}
          className={FILTER_SELECT_CLASS}
        />
      </div>

      <div className="bg-[#D3E7EC] p-1" >
        <label className={FILTER_LABEL_CLASS}>Sectoral KPI</label>
        <SearchableSelect
          aria-label="Sectoral KPI"
          value={filters.sectoralKpi}
          onChange={(value) => onUpdateFilters({ sectoralKpi: value })}
          options={[
            { value: 'All', label: '(All)' },
            { value: 'Sectoral KPIs', label: 'Sectoral KPIs' },
            { value: 'Non-Sectoral KPIs', label: 'Non-Sectoral KPIs' },
          ]}
          className={FILTER_SELECT_CLASS}
        />
      </div>

      <div className="bg-[#D3E7EC] p-1" >
        <label className={FILTER_LABEL_CLASS}>Target KPI</label>
        <SearchableSelect
          aria-label="Target KPI"
          value={filters.targetKpi}
          onChange={(value) => onUpdateFilters({ targetKpi: value })}
          options={[
            { value: 'All', label: '(All)' },
            { value: 'Target KPIs', label: 'Target KPIs' },
            { value: 'Non-Target KPIs', label: 'Non-Target KPIs' },
          ]}
          className={FILTER_SELECT_CLASS}
        />
      </div>
    </div>
  );
}
