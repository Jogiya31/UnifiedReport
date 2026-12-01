import type { ReportTab } from '../types/unifiedReport';

interface TabHeaderProps {
  activeTab: ReportTab;
  onSelectTab: (tab: ReportTab) => void;
}

const TABS: Array<{ id: ReportTab; label: string; disabled?: boolean }> = [
  { id: 'overview', label: 'Overview - National' },
  { id: 'national', label: 'National Level View' },
  { id: 'state', label: 'State Level View' },
  { id: 'district', label: 'District', disabled: true },
  { id: 'other', label: 'Other', disabled: true },
];

export function TabHeader({ activeTab, onSelectTab }: TabHeaderProps) {
  const getActiveClasses = (id: ReportTab) => {
    if (id === 'state') {
      return 'bg-[#4c7d36] text-white shadow-xs';
    }
    return 'bg-[#3e7894] text-white shadow-xs';
  };

  return (
    <header className="pt-3 pb-2 px-3 bg-white">
      <nav
        aria-label="Report views"
        className="flex items-center justify-center gap-1.5 flex-wrap no-print"
      >
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              disabled={tab.disabled}
              aria-disabled={tab.disabled}
              onClick={() => {
                if (!tab.disabled) {
                  onSelectTab(tab.id);
                }
              }}
              className={`min-w-[115px] sm:min-w-[136px] h-8 px-4 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                tab.disabled
                  ? 'bg-[#e7e8ea] text-[#aeb3b8] cursor-not-allowed'
                  : isActive
                  ? `${getActiveClasses(tab.id)} cursor-pointer`
                  : 'bg-[#c9cccf] text-[#374151] hover:bg-[#b8bcc0] hover:text-slate-900 cursor-pointer'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      <div className="mt-4 text-center">
        <h1 className="text-xl sm:text-[22px] tracking-tight text-slate-900">
          <span className="font-bold">UNIFIED REPORT</span>{' '}
          <span className="font-normal text-slate-600 text-base sm:text-lg">All KPI</span>
        </h1>
        {activeTab === 'overview' && (
          <div className="text-xs font-semibold text-slate-800 mt-0.5">Overview</div>
        )}
      </div>
    </header>
  );
}
