import { yearOptions } from '../../models/publicationSchema';

export const palette = ['#117e78', '#3d8bfd', '#f0ad4e', '#ca4242', '#6f42c1', '#20c997'];

export const pieOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } } },
};

export const cartesianOptions = {
  responsive: true,
  maintainAspectRatio: false,
  layout: { padding: { top: 4, right: 8, bottom: 4, left: 4 } },
  plugins: { legend: { position: 'top', labels: { boxWidth: 12, font: { size: 11 } } } },
  scales: {
    x: { ticks: { autoSkip: false, maxRotation: 40, minRotation: 0, font: { size: 10 } } },
    y: { beginAtZero: true, ticks: { precision: 0, font: { size: 10 } } },
  },
};

export const emptyFilters = () => ({
  fromYear: '',
  toYear: '',
  type: '',
  department: '',
  author: '',
});

export function YearSelect({ name, label, value, onChange, disabled }) {
  return (
    <label>{label}
      <select name={name} value={value} onChange={onChange} disabled={disabled}>
        <option value="">Любой</option>
        {yearOptions().map(year => <option key={year} value={year}>{year}</option>)}
      </select>
    </label>
  );
}

export function toAnalyticsParams(filters, keys) {
  const params = {};
  if (keys.includes('fromYear') && filters.fromYear) params.fromYear = Number(filters.fromYear);
  if (keys.includes('toYear') && filters.toYear) params.toYear = Number(filters.toYear);
  if (keys.includes('type') && filters.type) params.type = filters.type;
  if (keys.includes('department') && filters.department) params.department = filters.department;
  if (keys.includes('author') && filters.author.trim()) params.author = filters.author.trim();
  return params;
}

/** Sort year buckets and fill gaps between min/max with zero counts. */
export function sortByYear(items = []) {
  const numeric = [];
  const other = [];
  for (const item of items || []) {
    const year = Number(item.name);
    if (Number.isFinite(year)) numeric.push({ year, count: item.count });
    else other.push(item);
  }
  numeric.sort((a, b) => a.year - b.year);
  if (numeric.length === 0) return other;

  const byYear = new Map(numeric.map(item => [item.year, item.count]));
  const filled = [];
  for (let year = numeric[0].year; year <= numeric[numeric.length - 1].year; year += 1) {
    filled.push({ name: String(year), count: byYear.get(year) ?? 0 });
  }
  return [...filled, ...other];
}
