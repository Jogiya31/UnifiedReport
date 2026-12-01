import type { ReactNode } from 'react';
import { useMemo } from 'react';
import { SCHEMES_DATA } from '../data/unifiedReportData';
import type { OverviewFilterState } from '../types/unifiedReport';

export const FILTER_LABEL_CLASS =
  'block font-semibold text-slate-800 mb-0.5 truncate';

export const FILTER_SELECT_CLASS =
  'w-full h-6 px-1.5 text-[11px] bg-white border border-slate-700 text-slate-900 focus:outline-none';

interface OverviewFilterStripProps {
  filters: OverviewFilterState;
  onUpdateFilters: (patch: Partial<OverviewFilterState>) => void;
  leadingFilters?: ReactNode;
  totalColumns?: 8 | 10;
}

export function OverviewFilterStrip({
  filters,
  onUpdateFilters,
  leadingFilters,
  totalColumns = 8,
}: OverviewFilterStripProps) {
  const allSectors = useMemo(
    () => Array.from(new Set(SCHEMES_DATA.map((s) => s.sector))),
    []
  );

  const allDepartments = useMemo(() => {
    const pool =
      filters.sector === 'All'
        ? SCHEMES_DATA
        : SCHEMES_DATA.filter((s) => s.sector === filters.sector);
    return Array.from(new Set(pool.map((s) => s.department))).sort();
  }, [filters.sector]);

  const gridColsClass =
    totalColumns === 10
      ? 'grid-cols-2 sm:grid-cols-5 xl:grid-cols-10 gap-1.5'
      : 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2';

  return (
    <div className={`grid ${gridColsClass} text-[11px] no-print`}>
      {leadingFilters}

      <div>
        <label className={FILTER_LABEL_CLASS}>Periodicity</label>
        <select
          aria-label="Periodicity"
          value={filters.periodicity}
          onChange={(e) =>
            onUpdateFilters({
              periodicity: e.target.value as OverviewFilterState['periodicity'],
            })
          }
          className={FILTER_SELECT_CLASS}
        >
          <option value="All">(All)</option>
          {(
            ['Daily', 'Weekly', 'Monthly', 'Quarterly', 'Half Yearly', 'Yearly'] as const
          ).map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className={FILTER_LABEL_CLASS}>Select Scheme Granularity</label>
        <select
          aria-label="Select Scheme Granularity"
          value={filters.granularity}
          onChange={(e) =>
            onUpdateFilters({
              granularity: e.target.value as OverviewFilterState['granularity'],
            })
          }
          className={FILTER_SELECT_CLASS}
        >
          <option value="All">(All)</option>
          <option value="National">National</option>
          <option value="State">State</option>
          <option value="District">District</option>
        </select>
      </div>

      <div>
        <label className={FILTER_LABEL_CLASS}>Select Sector</label>
        <select
          aria-label="Select Sector"
          value={filters.sector}
          onChange={(e) =>
            onUpdateFilters({ sector: e.target.value, department: 'All' })
          }
          className={FILTER_SELECT_CLASS}
        >
          <option value="All">(All)</option>
          {allSectors.map((sec) => (
            <option key={sec} value={sec}>
              {sec}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className={FILTER_LABEL_CLASS}>Select Department</label>
        <select
          aria-label="Select Department"
          value={filters.department}
          onChange={(e) => onUpdateFilters({ department: e.target.value })}
          className={FILTER_SELECT_CLASS}
        >
          <option value="All">(All)</option>
          {allDepartments.map((dept) => (
            <option key={dept} value={dept}>
              {dept}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className={FILTER_LABEL_CLASS}>Beneficiary KPI</label>
        <select
          aria-label="Beneficiary KPI"
          value={filters.beneficiaryKpi}
          onChange={(e) =>
            onUpdateFilters({
              beneficiaryKpi: e.target.value as OverviewFilterState['beneficiaryKpi'],
            })
          }
          className={FILTER_SELECT_CLASS}
        >
          <option value="All">(All)</option>
          <option value="Beneficiary KPIs">Beneficiary KPIs</option>
          <option value="Non-Beneficiary KPIs">Non-Beneficiary KPIs</option>
        </select>
      </div>

      <div>
        <label className={FILTER_LABEL_CLASS}>Critical KPI</label>
        <select
          aria-label="Critical KPI"
          value={filters.criticalKpi}
          onChange={(e) =>
            onUpdateFilters({
              criticalKpi: e.target.value as OverviewFilterState['criticalKpi'],
            })
          }
          className={FILTER_SELECT_CLASS}
        >
          <option value="All">(All)</option>
          <option value="Non-Critical KPIs">Non-Critical KPIs</option>
          <option value="Critical KPIs">Critical KPIs</option>
        </select>
      </div>

      <div>
        <label className={FILTER_LABEL_CLASS}>Sectoral KPI</label>
        <select
          aria-label="Sectoral KPI"
          value={filters.sectoralKpi}
          onChange={(e) =>
            onUpdateFilters({
              sectoralKpi: e.target.value as OverviewFilterState['sectoralKpi'],
            })
          }
          className={FILTER_SELECT_CLASS}
        >
          <option value="All">(All)</option>
          <option value="Sectoral KPIs">Sectoral KPIs</option>
          <option value="Non-Sectoral KPIs">Non-Sectoral KPIs</option>
        </select>
      </div>

      <div>
        <label className={FILTER_LABEL_CLASS}>Target KPI</label>
        <select
          aria-label="Target KPI"
          value={filters.targetKpi}
          onChange={(e) =>
            onUpdateFilters({
              targetKpi: e.target.value as OverviewFilterState['targetKpi'],
            })
          }
          className={FILTER_SELECT_CLASS}
        >
          <option value="All">(All)</option>
          <option value="Target KPIs">Target KPIs</option>
          <option value="Non-Target KPIs">Non-Target KPIs</option>
        </select>
      </div>
    </div>
  );
}
