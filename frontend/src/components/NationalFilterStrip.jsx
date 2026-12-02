import { SearchableSelect } from './SearchableSelect';

export const FILTER_LABEL_CLASS =
  'block font-bold text-slate-800 mb-0.5 truncate';

export const FILTER_SELECT_CLASS =
  'w-full h-6 px-1.5 text-[11px] bg-white border border-slate-700 text-slate-900 focus:outline-none';

export function NationalFilterStrip({
  filters,
  onUpdateFilters,
  filterOptions,
  leadingFilters,
}) {
  const periodicities = filterOptions?.periodicities ?? [];
  const toOptions = (values) =>
    [
      { value: 'All', label: '(All)' },
      ...values.map((value) => ({ value, label: value })),
    ];

  return (
    <div className="grid grid-cols-2 gap-2 text-[11px] no-print sm:grid-cols-3 lg:grid-cols-5">
      {leadingFilters}

      <div className="bg-[#D3E7EC] p-1.5">
        <label className={FILTER_LABEL_CLASS}>Periodicity</label>
        <SearchableSelect
          aria-label="Periodicity"
          value={filters.periodicity}
          onChange={(value) => onUpdateFilters({ periodicity: value })}
          options={toOptions(periodicities)}
          className={FILTER_SELECT_CLASS}
        />
      </div>

      <div className="bg-[#D3E7EC] p-1.5">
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

      <div className="bg-[#D3E7EC] p-1.5">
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

      <div className="bg-[#D3E7EC] p-1.5">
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

      <div className="bg-[#D3E7EC] p-1.5">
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
