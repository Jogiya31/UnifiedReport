import { useEffect, useMemo, useState } from 'react';
import { TabHeader } from './components/TabHeader';
import { NationalView } from './components/views/NationalView';
import { OverviewView } from './components/views/OverviewView';
import { StateView } from './components/views/StateView';
import {
  buildFilterOptionsFromRows,
  buildNationalSchemesFromRows,
  isValidUnifiedRow,
  normalizeUnifiedReportRow,
} from './utils/dbTransform';

const DEFAULT_FILTERS = {
  periodicity: 'All',
  granularity: 'All',
  sector: 'All',
  department: 'All',
  beneficiaryKpi: 'All',
  criticalKpi: 'All',
  sectoralKpi: 'All',
  targetKpi: 'All',
};

export default function App() {
  const [activeTab, setActiveTab] = useState('overview');
  const [overviewFilters, setOverviewFilters] = useState(DEFAULT_FILTERS);
  const [nationalFilters, setNationalFilters] = useState(DEFAULT_FILTERS);
  const [stateFilters, setStateFilters] = useState(DEFAULT_FILTERS);

  const [rawRows, setRawRows] = useState([]);
  const [filterOptions, setFilterOptions] = useState({
    periodicities: [],
    granularities: [],
    sectors: [],
    departments: [],
    departmentsBySector: {},
    schemes: [],
    states: [],
    districtsByState: {},
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [nationalSchemeId, setNationalSchemeId] = useState('');
  const [stateSchemeId, setStateSchemeId] = useState('');
  const [selectedStateName, setSelectedStateName] = useState('All');

  useEffect(() => {
    let active = true;
    async function loadUnifiedData() {
      setLoading(true);
      setLoadError('');
      try {
        const apiBase = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
        const res = await fetch(`${apiBase}/api/unified-report`, {
          cache: 'no-store',
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const payload = await res.json();
        if (!active) return;
        if (payload.success === false) {
          throw new Error(payload.message || 'The API reported a failure.');
        }

        const responseRows = Array.isArray(payload.data)
          ? payload.data
          : Array.isArray(payload.rows)
            ? payload.rows
            : null;
        if (!responseRows) {
          throw new Error('The API response did not contain a data array.');
        }

        const rows = responseRows
          .map(normalizeUnifiedReportRow)
          .filter(isValidUnifiedRow);
        setRawRows(rows);
        setFilterOptions(payload.filters || buildFilterOptionsFromRows(rows));

        const builtSchemes = buildNationalSchemesFromRows(rows);
        if (builtSchemes.length > 0) {
          setNationalSchemeId((prev) => prev || builtSchemes[0].id);
          setStateSchemeId((prev) => prev || builtSchemes[0].id);
        }
      } catch (err) {
        if (!active) return;
        setLoadError('Failed to load unified report records from backend API.');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadUnifiedData();
    return () => {
      active = false;
    };
  }, []);

  const schemes = useMemo(() => buildNationalSchemesFromRows(rawRows), [rawRows]);

  const handleSelectTab = (tab) => {
    if (tab === 'district' || tab === 'other') return;
    setActiveTab(tab);
  };

  const handleOpenSchemeInNational = (schemeId) => {
    setNationalSchemeId(schemeId);
    setNationalFilters(DEFAULT_FILTERS);
    setActiveTab('national');
  };

  return (
    <div className="min-h-screen bg-white py-2 px-1 sm:px-3">
      <div className="max-w-[1440px] mx-auto border border-slate-500 bg-white print-container">
        <TabHeader activeTab={activeTab} onSelectTab={handleSelectTab} />

        <main>
          {loading ? (
            <div className="py-16 text-center text-xs text-slate-600">
              Loading report data from database...
            </div>
          ) : loadError ? (
            <div className="py-12 text-center text-xs text-red-700">
              {loadError}
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewView
                  schemes={schemes}
                  filterOptions={filterOptions}
                  filters={overviewFilters}
                  onUpdateFilters={(patch) =>
                    setOverviewFilters((prev) => ({ ...prev, ...patch }))
                  }
                  onOpenSchemeInNational={handleOpenSchemeInNational}
                />
              )}

              {activeTab === 'national' && (
                <NationalView
                  schemes={schemes}
                  filterOptions={filterOptions}
                  selectedSchemeId={nationalSchemeId}
                  onSelectSchemeId={setNationalSchemeId}
                  filters={nationalFilters}
                  onUpdateFilters={(patch) =>
                    setNationalFilters((prev) => ({ ...prev, ...patch }))
                  }
                />
              )}

              {activeTab === 'state' && (
                <StateView
                  rawRows={rawRows}
                  schemes={schemes}
                  filterOptions={filterOptions}
                  selectedSchemeId={stateSchemeId}
                  onSelectSchemeId={setStateSchemeId}
                  selectedStateName={selectedStateName}
                  onSelectStateName={setSelectedStateName}
                  filters={stateFilters}
                  onUpdateFilters={(patch) =>
                    setStateFilters((prev) => ({ ...prev, ...patch }))
                  }
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
