import { useEffect, useState } from 'react';
import { Chart as ChartJS, ArcElement, CategoryScale, LinearScale, PointElement, LineElement, BarElement, Tooltip, Legend } from 'chart.js';
import { Pie, Line, Bar } from 'react-chartjs-2';
import { exportNamedCountExcel, getDepartmentAnalytics, printAnalytics } from '../../api/analytics';
import { departments, publicationTypes } from '../../models/publicationSchema';
import {
  YearSelect, cartesianOptions, emptyFilters, palette, pieOptions, sortByYear, toAnalyticsParams,
} from './analyticsShared.jsx';

ChartJS.register(ArcElement, CategoryScale, LinearScale, PointElement, LineElement, BarElement, Tooltip, Legend);

const REPORTS = {
  summary: { id: 'summary', label: 'Сводка', filters: [] },
  type: {
    id: 'type',
    label: 'Типы публикаций',
    filters: ['fromYear', 'toYear', 'department', 'author'],
    reportId: 'department-type',
    excelName: 'department-by-type.xlsx',
    excelHeader: 'Тип',
    dataKey: 'byType',
  },
  year: {
    id: 'year',
    label: 'Динамика по годам',
    filters: ['type', 'department', 'author'],
    reportId: 'department-year',
    excelName: 'department-by-year.xlsx',
    excelHeader: 'Год',
    dataKey: 'byYear',
  },
  department: {
    id: 'department',
    label: 'Подразделения',
    filters: ['fromYear', 'toYear', 'type', 'author'],
    reportId: 'department-department',
    excelName: 'department-by-department.xlsx',
    excelHeader: 'Подразделение',
    dataKey: 'byDepartment',
  },
  author: {
    id: 'author',
    label: 'Рейтинг авторов',
    filters: ['fromYear', 'toYear', 'type', 'department'],
    reportId: 'department-author',
    excelName: 'department-by-author.xlsx',
    excelHeader: 'Автор',
    dataKey: 'byAuthor',
  },
};

export default function DepartmentAnalytics() {
  const [report, setReport] = useState('summary');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState(() => emptyFilters());

  const current = REPORTS[report];

  const load = async (reportId, nextFilters) => {
    setLoading(true);
    setError('');
    try {
      const keys = REPORTS[reportId].filters;
      const response = await getDepartmentAnalytics(toAnalyticsParams(nextFilters, keys));
      setData(response.data);
    } catch {
      setError('Не удалось загрузить аналитику подразделений.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load('summary', emptyFilters()); }, []);

  const selectReport = id => {
    setReport(id);
    setFilters(emptyFilters());
    load(id, emptyFilters());
  };

  const change = e => setFilters(currentFilters => ({ ...currentFilters, [e.target.name]: e.target.value }));
  const applyFilters = () => load(report, filters);
  const resetFilters = () => {
    const cleared = emptyFilters();
    setFilters(cleared);
    load(report, cleared);
  };

  if (error && !data) return <main><h1>Аналитика подразделений</h1><p role="alert">{error}</p></main>;

  const pie = {
    labels: data?.byType.map(item => item.name) || [],
    datasets: [{ data: data?.byType.map(item => item.count) || [], backgroundColor: palette }],
  };
  const years = sortByYear(data?.byYear);
  const line = {
    labels: years.map(item => item.name),
    datasets: [{ label: 'Публикации', data: years.map(item => item.count), borderColor: '#117e78', tension: 0.2 }],
  };
  const authorBars = {
    labels: data?.byAuthor.slice(0, 10).map(item => item.name) || [],
    datasets: [{ label: 'Рейтинг авторов', data: data?.byAuthor.slice(0, 10).map(item => item.count) || [], backgroundColor: '#f0ad4e' }],
  };
  const departmentBars = {
    labels: data?.byDepartment.map(item => item.name) || [],
    datasets: [{ label: 'Подразделения', data: data?.byDepartment.map(item => item.count) || [], backgroundColor: '#3d8bfd' }],
  };

  const series = current.dataKey === 'byYear'
    ? years
    : (current.dataKey ? data?.[current.dataKey] || [] : []);

  return <main>
    <h1>Аналитика подразделений</h1>
    <section className="panel">
      <div className="section-heading">
        <div>
          <h2>{current.label}</h2>
          <p className="muted">{loading ? 'Загрузка…' : `Всего публикаций: ${data?.total ?? 0}`}</p>
        </div>
        {report === 'summary' ? (
          <div className="actions" style={{ marginTop: 0 }}>
            <button type="button" onClick={() => printAnalytics()} disabled={loading || !data}>Сводный PDF</button>
          </div>
        ) : (
          <div className="actions" style={{ marginTop: 0 }}>
            <button type="button" disabled={loading || !data} onClick={() => exportNamedCountExcel(current.excelName, current.excelHeader, series)}>Excel</button>
            <button type="button" disabled={loading || !data} onClick={() => printAnalytics(current.reportId)}>PDF</button>
          </div>
        )}
      </div>

      <div className="report-tabs" role="tablist" aria-label="Выбор отчёта">
        {Object.values(REPORTS).map(item => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={report === item.id}
            className={report === item.id ? 'active' : undefined}
            onClick={() => selectReport(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {report !== 'summary' && (
        <div className="filters filters-wide">
          {current.filters.includes('fromYear') && (
            <YearSelect name="fromYear" label="Год с" value={filters.fromYear} onChange={change} disabled={loading} />
          )}
          {current.filters.includes('toYear') && (
            <YearSelect name="toYear" label="Год по" value={filters.toYear} onChange={change} disabled={loading} />
          )}
          {current.filters.includes('type') && (
            <label>Тип
              <select name="type" value={filters.type} onChange={change}>
                <option value="">Все типы</option>
                {publicationTypes.map(type => <option key={type}>{type}</option>)}
              </select>
            </label>
          )}
          {current.filters.includes('department') && (
            <label>Подразделение
              <select name="department" value={filters.department} onChange={change}>
                <option value="">Все</option>
                {departments.map(item => <option key={item}>{item}</option>)}
              </select>
            </label>
          )}
          {current.filters.includes('author') && (
            <label>Автор
              <input name="author" placeholder="Фамилия автора" value={filters.author} onChange={change} />
            </label>
          )}
          <div className="filter-actions">
            <span className="filter-actions-label" aria-hidden="true">&nbsp;</span>
            <div className="filter-actions-buttons">
              <button type="button" onClick={applyFilters} disabled={loading}>Применить</button>
              <button type="button" onClick={resetFilters} disabled={loading}>Сбросить</button>
            </div>
          </div>
        </div>
      )}

      {error && <p role="alert">{error}</p>}
      {!loading && data?.total === 0 && <p role="status" className="muted">Нет публикаций для выбранных условий.</p>}

      {data && report === 'summary' && (
        <div className="charts-grid">
          <div className="chart-card" data-report="department-type">
            <div className="section-heading">
              <h3>Типы публикаций</h3>
              <button type="button" onClick={() => selectReport('type')}>Открыть отчёт</button>
            </div>
            <div className="chart-canvas-wrap"><Pie data={pie} options={pieOptions} /></div>
          </div>
          <div className="chart-card" data-report="department-year">
            <div className="section-heading">
              <h3>Динамика по годам</h3>
              <button type="button" onClick={() => selectReport('year')}>Открыть отчёт</button>
            </div>
            <div className="chart-canvas-wrap"><Line data={line} options={cartesianOptions} /></div>
          </div>
          <div className="chart-card" data-report="department-department">
            <div className="section-heading">
              <h3>Подразделения</h3>
              <button type="button" onClick={() => selectReport('department')}>Открыть отчёт</button>
            </div>
            <div className="chart-canvas-wrap"><Bar data={departmentBars} options={cartesianOptions} /></div>
          </div>
          <div className="chart-card" data-report="department-author">
            <div className="section-heading">
              <h3>Рейтинг авторов</h3>
              <button type="button" onClick={() => selectReport('author')}>Открыть отчёт</button>
            </div>
            <div className="chart-canvas-wrap"><Bar data={authorBars} options={cartesianOptions} /></div>
          </div>
        </div>
      )}

      {data && report === 'type' && (
        <div className="chart-card" data-report="department-type">
          <div className="chart-canvas-wrap chart-canvas-large" key={`department-type-${data.total}-${pie.labels.join('|')}`}>
            <Pie data={pie} options={pieOptions} />
          </div>
        </div>
      )}
      {data && report === 'year' && (
        <div className="chart-card" data-report="department-year">
          <div className="chart-canvas-wrap chart-canvas-large" key={`department-year-${data.total}-${line.labels.join('|')}`}>
            <Line data={line} options={cartesianOptions} />
          </div>
        </div>
      )}
      {data && report === 'department' && (
        <div className="chart-card" data-report="department-department">
          <div className="chart-canvas-wrap chart-canvas-large" key={`department-department-${data.total}-${departmentBars.labels.join('|')}`}>
            <Bar data={departmentBars} options={cartesianOptions} />
          </div>
        </div>
      )}
      {data && report === 'author' && (
        <div className="chart-card" data-report="department-author">
          <div className="chart-canvas-wrap chart-canvas-large" key={`department-author-${data.total}-${authorBars.labels.join('|')}`}>
            <Bar data={authorBars} options={cartesianOptions} />
          </div>
        </div>
      )}
    </section>
  </main>;
}
