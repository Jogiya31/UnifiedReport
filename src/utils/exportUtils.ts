export interface ExportColumn<T> {
  header: string;
  accessor: (row: T) => string | number;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportToCSV<T>(
  filename: string,
  columns: ExportColumn<T>[],
  rows: T[]
) {
  const headers = columns.map((c) => escapeCsvCell(c.header)).join(',');
  const body = rows
    .map((row) => columns.map((c) => escapeCsvCell(c.accessor(row))).join(','))
    .join('\n');
  // UTF-8 BOM ensures Excel parses Rupee symbols and unicode properly
  const csvContent = '\uFEFF' + headers + '\n' + body;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
}

function escapeHtml(value: string | number): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function exportToExcel<T>(
  filename: string,
  reportTitle: string,
  metadataPairs: Array<[string, string]>,
  columns: ExportColumn<T>[],
  rows: T[]
) {
  const metaRows = metadataPairs
    .map(
      ([k, v]) =>
        `<tr><td style="font-weight:bold;background:#f1f5f9;">${escapeHtml(k)}</td><td colspan="${Math.max(1, columns.length - 1)}">${escapeHtml(v)}</td></tr>`
    )
    .join('');

  const headerCells = columns
    .map(
      (c) =>
        `<th style="background:#0f294a;color:#ffffff;font-weight:bold;padding:8px;border:1px solid #cbd5e1;text-align:left;">${escapeHtml(c.header)}</th>`
    )
    .join('');

  const dataRows = rows
    .map((row, idx) => {
      const bg = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
      const cells = columns
        .map((c) => {
          const val = c.accessor(row);
          const align = typeof val === 'number' ? 'right' : 'left';
          return `<td style="background:${bg};padding:6px 8px;border:1px solid #cbd5e1;text-align:${align};">${escapeHtml(val)}</td>`;
        })
        .join('');
      return `<tr>${cells}</tr>`;
    })
    .join('');

  const html = `
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8" /></head>
<body>
  <table>
    <tr><th colspan="${columns.length}" style="font-size:16px;font-weight:bold;text-align:left;padding:10px;background:#e2e8f0;color:#0f172a;">${escapeHtml(reportTitle)}</th></tr>
    ${metaRows}
    <tr><td colspan="${columns.length}"></td></tr>
    <tr>${headerCells}</tr>
    ${dataRows}
  </table>
</body>
</html>`.trim();

  const blob = new Blob(['\uFEFF' + html], {
    type: 'application/vnd.ms-excel;charset=utf-8;',
  });
  triggerDownload(blob, filename.endsWith('.xls') ? filename : `${filename}.xls`);
}

export function exportToJSON(filename: string, payload: unknown) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  triggerDownload(blob, filename.endsWith('.json') ? filename : `${filename}.json`);
}

export function exportSvgElementToSvg(svgElement: SVGSVGElement, filename: string) {
  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const serializer = new XMLSerializer();
  const source = '<?xml version="1.0" standalone="no"?>\r\n' + serializer.serializeToString(clone);
  const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, filename.endsWith('.svg') ? filename : `${filename}.svg`);
}

export function exportSvgElementToPng(
  svgElement: SVGSVGElement,
  filename: string,
  caption?: string
) {
  const rect = svgElement.getBoundingClientRect();
  const width = Math.max(800, Math.round(rect.width * 2));
  const height = Math.max(500, Math.round(rect.height * 2));
  const paddingTop = caption ? 56 : 24;

  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));

  const serializer = new XMLSerializer();
  const svgStr = serializer.serializeToString(clone);
  const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = width + 48;
    canvas.height = height + paddingTop + 24;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (caption) {
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 24px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(caption, 24, 38);
    }

    ctx.drawImage(img, 24, paddingTop, width, height);
    URL.revokeObjectURL(url);

    canvas.toBlob((pngBlob) => {
      if (pngBlob) {
        triggerDownload(
          pngBlob,
          filename.endsWith('.png') ? filename : `${filename}.png`
        );
      }
    }, 'image/png');
  };
  img.src = url;
}
