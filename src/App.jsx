import { useState } from 'react';
import { TabHeader } from './components/TabHeader';
import { NationalView } from './components/views/NationalView';
import { OverviewView } from './components/views/OverviewView';
import { StateView } from './components/views/StateView';

const DEFAULT_OVERVIEW_FILTERS = {
  periodicity: 'All',
  granularity: 'National',
  sector: 'All',
  department: 'All',
  beneficiaryKpi: 'All',
  criticalKpi: 'All',
  sectoralKpi: 'All',
  targetKpi: 'All',
};

const DEFAULT_PAGE_FILTERS = {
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
  const [overviewFilters, setOverviewFilters] = useState(DEFAULT_OVERVIEW_FILTERS);
  const [nationalFilters, setNationalFilters] = useState(DEFAULT_PAGE_FILTERS);
  const [stateFilters, setStateFilters] = useState(DEFAULT_PAGE_FILTERS);
  const [nationalSchemeId, setNationalSchemeId] = useState('pmay_g');
  const [stateSchemeId, setStateSchemeId] = useState('mgnrega');
  const [selectedStateId, setSelectedStateId] = useState('ap');

  const handleSelectTab = (tab) => {
    if (tab === 'district' || tab === 'other') return;
    setActiveTab(tab);
  };

  const handleOpenSchemeInNational = (schemeId) => {
    setNationalSchemeId(schemeId);
    setNationalFilters(DEFAULT_PAGE_FILTERS);
    setActiveTab('national');
  };

  return (
    <div className="min-h-screen bg-white py-2 px-1 sm:px-3">
      <div className="max-w-[1440px] mx-auto border border-slate-500 bg-white print-container">
        <TabHeader activeTab={activeTab} onSelectTab={handleSelectTab} />

        <main>
          {activeTab === 'overview' && (
            <OverviewView
              filters={overviewFilters}
              onUpdateFilters={(patch) =>
                setOverviewFilters((prev) => ({ ...prev, ...patch }))
              }
              onOpenSchemeInNational={handleOpenSchemeInNational}
            />
          )}

          {activeTab === 'national' && (
            <NationalView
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
              selectedSchemeId={stateSchemeId}
              onSelectSchemeId={setStateSchemeId}
              selectedStateId={selectedStateId}
              onSelectStateId={setSelectedStateId}
              filters={stateFilters}
              onUpdateFilters={(patch) =>
                setStateFilters((prev) => ({ ...prev, ...patch }))
              }
            />
          )}
        </main>
      </div>
    </div>
  );
}
