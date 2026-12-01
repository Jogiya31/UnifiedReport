import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import ChartDataLabels from 'chartjs-plugin-datalabels';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
  ChartDataLabels
);

export const centerTextPlugin = {
  id: 'centerTextPlugin',
  afterDraw(chart) {
    const pluginOpts = chart.options.plugins?.centerText;
    if (!pluginOpts || (!pluginOpts.line1 && !pluginOpts.line2)) return;

    const { ctx, chartArea } = chart;
    if (!chartArea) return;
    const centerX = (chartArea.left + chartArea.right) / 2;
    const centerY = (chartArea.top + chartArea.bottom) / 2;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (pluginOpts.line1 && pluginOpts.line2) {
      ctx.font = '500 10px "DM Sans", system-ui, sans-serif';
      ctx.fillStyle = pluginOpts.color ?? '#374151';
      ctx.fillText(pluginOpts.line1, centerX, centerY - 7);

      ctx.font = '700 11px "DM Sans", system-ui, sans-serif';
      ctx.fillStyle = '#111827';
      ctx.fillText(pluginOpts.line2, centerX, centerY + 7);
    } else if (pluginOpts.line1) {
      ctx.font = '700 11px "DM Sans", system-ui, sans-serif';
      ctx.fillStyle = '#111827';
      ctx.fillText(pluginOpts.line1, centerX, centerY);
    }
    ctx.restore();
  },
};

export const lollipopDotPlugin = {
  id: 'lollipopDotPlugin',
  afterDatasetsDraw(chart) {
    const enabled = chart.options.plugins?.lollipopDot;
    if (!enabled) return;

    const { ctx } = chart;
    const meta = chart.getDatasetMeta(0);
    if (!meta || !meta.data) return;

    const fill = enabled.color ?? '#5a9641';
    const radius = enabled.radius ?? 4.5;

    ctx.save();
    for (const element of meta.data) {
      const { x, y } = element.getProps(['x', 'y'], true);
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }
    ctx.restore();
  },
};

export function formatIndianCompact(value, kind, unit) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '0';
  if (kind === 'Percent') {
    return `${Number(num.toFixed(2))}%`;
  }
  if (kind === 'Currency') {
    const abs = Math.abs(num);
    if (unit === 'Cr. Rs.' || unit === 'Rs. Crore') {
      if (abs >= 1) {
        return `${num.toLocaleString('en-IN', { maximumFractionDigits: 2 })} Cr. Rs.`;
      }
      return num.toFixed(2);
    }
    return `${num.toLocaleString('en-IN', { maximumFractionDigits: 5 })} ${unit || 'Rs. Crore'}`;
  }
  const abs = Math.abs(num);
  if (abs >= 1e7) {
    return `${(num / 1e7).toFixed(2).replace(/\.00$/, '')} Cr.`;
  }
  if (abs >= 1e5) {
    return `${(num / 1e5).toFixed(2).replace(/\.00$/, '')} Lakh`;
  }
  return num.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

export function formatExactValue(value, kind) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '0';
  if (kind === 'Percent') {
    return `${Number(num.toFixed(2))}%`;
  }
  if (kind === 'Currency') {
    return num.toLocaleString('en-IN', { maximumFractionDigits: 5 });
  }
  return num.toLocaleString('en-IN', { maximumFractionDigits: 5 });
}
