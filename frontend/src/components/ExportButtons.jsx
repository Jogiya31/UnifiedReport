export function ExportButtons({ onExportExcel, onExportPDF }) {
  return (
    <div className="flex items-center gap-2 shrink-0 no-print">
      <button
        type="button"
        onClick={onExportExcel}
        title="Export to Excel (.xls)"
        aria-label="Export to Excel"
        className="flex items-center justify-center  bg-white hover:bg-slate-50 transition-colors cursor-pointer"
      >
        <svg viewBox="0 0 24 24" className="w-9" aria-hidden="true">
          <rect x="2" y="3" width="14" height="18" rx="1.5" fill="#1d6f42" />
          <rect
            x="13"
            y="5"
            width="9"
            height="14"
            rx="1"
            fill="#ffffff"
            stroke="#1d6f42"
            strokeWidth="1.2"
          />
          <path
            d="M15 8.5h5M15 11.5h5M15 14.5h5"
            stroke="#1d6f42"
            strokeWidth="1.2"
          />
          <path
            d="M5.5 8.5l5 7M10.5 8.5l-5 7"
            stroke="#ffffff"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </button>

      <button
        type="button"
        onClick={onExportPDF}
        title="Export / Print PDF"
        aria-label="Export to PDF"
        className="flex items-center justify-center bg-white hover:bg-slate-50 transition-colors cursor-pointer"
      >
        <svg viewBox="0 0 24 24" className="w-9" aria-hidden="true">
          <path
            d="M6 2h9l5 5v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z"
            fill="#ffffff"
            stroke="#94a3b8"
            strokeWidth="1.3"
          />
          <path
            d="M15 2v5h5"
            fill="#e2e8f0"
            stroke="#94a3b8"
            strokeWidth="1.1"
          />
          <rect x="4" y="12.5" width="16" height="6.5" rx="1" fill="#dc2626" />
          <text
            x="12"
            y="17.3"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="5.2"
            fontWeight="700"
            fontFamily="sans-serif"
          >
            PDF
          </text>
        </svg>
      </button>
    </div>
  );
}
