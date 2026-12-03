import { useEffect, useRef, useState } from 'react';
import {
  getPublications, createPublication, updatePublication, deletePublication, uploadPublicationFile, downloadPublicationFile,
} from '../../api/publications';
import { getProfile } from '../../api/profile';
import { departments, publicationSchema, publicationTypes as types, yearOptions } from '../../models/publicationSchema';

const blank = (defaults = {}) => ({
  title: '',
  authors: defaults.authors || '',
  year: new Date().getFullYear(),
  type: 'Статья',
  department: defaults.department || '',
  owner: defaults.owner || '',
});
const noFilters = { q: '', year: '', author: '', type: '', department: '' };
const pageSize = 6;

export default function Catalog({ user }) {
  const [items, setItems] = useState([]);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(0);
  const [profileDefaults, setProfileDefaults] = useState({ authors: '', department: '', owner: user.username });
  const [form, setForm] = useState(() => blank({ owner: user.username }));
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [editing, setEditing] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [filters, setFilters] = useState(noFilters);
  const [applied, setApplied] = useState(noFilters);
  const [message, setMessage] = useState('');
  const formRef = useRef(null);
  const change = e => setForm({ ...form, [e.target.name]: e.target.value });
  const filter = e => setFilters({ ...filters, [e.target.name]: e.target.value });
  const blankFromProfile = () => blank(profileDefaults);
  const reset = () => { setEditing(null); setFormOpen(false); setFile(null); setForm(blankFromProfile()); };
  const openCreate = () => {
    setEditing(null); setFile(null); setForm(blankFromProfile()); setMessage(''); setFormOpen(true);
  };
  const load = async (nextPage = page, nextFilters = applied) => {
    setLoading(true); setLoadError(false);
    try {
      const params = { page: nextPage, size: pageSize };
      if (nextFilters.q.trim()) params.q = nextFilters.q.trim();
      if (nextFilters.year) params.year = nextFilters.year;
      if (nextFilters.author.trim()) params.author = nextFilters.author.trim();
      if (nextFilters.type) params.type = nextFilters.type;
      if (nextFilters.department) params.department = nextFilters.department;
      const { data } = await getPublications(params);
      setItems(data.content || []);
      setTotalPages(data.totalPages || 0);
      setPage(data.page ?? nextPage);
    } catch { setLoadError(true); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(0, applied); }, []);
  useEffect(() => {
    let cancelled = false;
    getProfile()
      .then(({ data }) => {
        if (cancelled) return;
        const fullName = (data.fullName || '').trim();
        const department = departments.includes(data.department) ? data.department : '';
        setProfileDefaults({
          authors: fullName,
          department,
          owner: fullName || user.username,
        });
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [user.username]);
  useEffect(() => {
    if (!formOpen || editing !== null) return;
    setForm(prev => ({
      ...prev,
      authors: prev.authors || profileDefaults.authors,
      department: prev.department || profileDefaults.department,
      owner: profileDefaults.owner,
    }));
  }, [profileDefaults, formOpen, editing]);
  useEffect(() => {
    if (!formOpen || !formRef.current) return;
    formRef.current.scrollIntoView({ behavior: 'smooth' });
    formRef.current.querySelector('input')?.focus({ preventScroll: true });
  }, [formOpen, editing]);
  const applyFilters = () => { setApplied(filters); load(0, filters); };
  const resetFilters = () => { setFilters(noFilters); setApplied(noFilters); load(0, noFilters); };
  const failure = error => {
    const status = error.response?.status;
    setMessage(status === 403 ? 'Нет прав на изменение этой публикации.' : status === 400 ? 'Сервер отклонил данные. Проверьте поля формы.'
      : status === 404 ? 'Публикация больше не существует. Обновите список.' : 'Не удалось выполнить запрос. Проверьте подключение к серверу.');
  };
  const submit = async e => {
    e.preventDefault();
    const payload = editing === null
      ? { ...form, owner: profileDefaults.owner }
      : form;
    const result = publicationSchema.safeParse(payload);
    if (!result.success) {
      setMessage(result.error.issues.map(issue => issue.message).join(' '));
      const firstField = result.error.issues[0].path[0];
      formRef.current.querySelector(`[name="${firstField}"]`)?.focus();
      return;
    }
    setBusy(true);
    try {
      const { data } = await (editing === null ? createPublication(result.data) : updatePublication(editing, result.data));
      if (file) await uploadPublicationFile(data.id, file);
      setMessage('Публикация сохранена.'); reset();
      await load(editing === null ? 0 : page, applied);
    } catch (error) { failure(error); }
    finally { setBusy(false); }
  };
  const edit = item => {
    setEditing(item.id); setFile(null);
    setForm({ title: item.title, authors: item.authors, year: item.year, type: item.type, department: departments.includes(item.department) ? item.department : '', owner: item.owner });
    setMessage(''); setFormOpen(true);
  };
  const remove = async item => {
    if (!window.confirm('Удалить публикацию «' + item.title + '»?')) return;
    setBusy(true);
    try {
      await deletePublication(item.id);
      if (editing === item.id) reset();
      setMessage('Публикация удалена.');
      await load(page, applied);
    } catch (error) { failure(error); }
    finally { setBusy(false); }
  };
  return <main>
    <h1>Каталог публикаций</h1>
    {message && <p role="status" className="message">{message}</p>}
    {formOpen && <section className="panel" ref={formRef}>
      <h2>{editing === null ? 'Новая публикация' : 'Редактирование публикации'}</h2>
      <form onSubmit={submit} noValidate>
        <fieldset disabled={busy} className="form-grid">
          <label>Название<input name="title" placeholder="Например, методы анализа данных" value={form.title} onChange={change} required minLength={3} maxLength={200} /></label>
          <label>Авторы<input name="authors" placeholder="Фамилия И. О." value={form.authors} onChange={change} required /></label>
          <label>Год<select name="year" value={form.year} onChange={change} required>{yearOptions().map(year => <option key={year} value={year}>{year}</option>)}</select></label>
          <label>Тип<select name="type" value={form.type} onChange={change}>{types.map(t => <option key={t}>{t}</option>)}</select></label>
          <label>Подразделение<select name="department" value={form.department} onChange={change} required><option value="" disabled>Выберите подразделение</option>{departments.map(department => <option key={department}>{department}</option>)}</select></label>
          {editing !== null && <label>Сотрудник<input name="owner" value={form.owner} readOnly /></label>}
          <label>Файл публикации<input name="file" type="file" accept=".pdf,.doc,.docx,.txt,.odt" onChange={e => setFile(e.target.files?.[0] || null)} /></label>
        </fieldset>
        <div className="actions"><button disabled={busy} className="primary" type="submit">{editing === null ? 'Добавить публикацию' : 'Сохранить'}</button><button disabled={busy} type="button" onClick={reset}>Отмена</button></div>
      </form>
    </section>}
    <section className="panel">
      {loading && <p role="status">Загрузка публикаций…</p>}
      {loadError && <p role="alert">Не удалось загрузить публикации. <button type="button" onClick={() => load(page, applied)}>Повторить</button></p>}
      <div className="section-heading">
        <h2>Поиск и фильтрация</h2>
        <div className="actions" style={{ marginTop: 0 }}>
          <button type="button" className="primary" onClick={openCreate}>Создать публикацию</button>
        </div>
      </div>
      <div className="filters filters-wide">
        <label>Поиск<input name="q" placeholder="Название, авторы, сотрудник" value={filters.q} onChange={filter} /></label>
        <label>Год<select name="year" value={filters.year} onChange={filter}><option value="">Любой</option>{yearOptions().map(year => <option key={year} value={year}>{year}</option>)}</select></label>
        <label>Автор<input name="author" placeholder="Фамилия автора" value={filters.author} onChange={filter} /></label>
        <label>Тип<select name="type" value={filters.type} onChange={filter}><option value="">Все типы</option>{types.map(t => <option key={t}>{t}</option>)}</select></label>
        <label>Подразделение<select name="department" value={filters.department} onChange={filter}><option value="">Все</option>{departments.map(d => <option key={d}>{d}</option>)}</select></label>
        <div className="filter-actions">
          <span className="filter-actions-label" aria-hidden="true">&nbsp;</span>
          <div className="filter-actions-buttons">
            <button type="button" onClick={applyFilters}>Применить</button>
            <button type="button" onClick={resetFilters}>Сбросить</button>
          </div>
        </div>
      </div>
      <div className="publication-grid">{items.map(p => <article className="publication" key={p.id}>
        <div className="badges"><span className="badge">{p.type} · {p.year}</span></div>
        <h3>{p.title}</h3><p>{p.authors}</p><p className="muted">{p.department} · {p.owner}</p>
        {p.fileName && (
          <button
            type="button"
            className="publication-file"
            title={`Скачать ${p.fileName}`}
            onClick={() => downloadPublicationFile(p.id, p.fileName)}
          >
            <span className="publication-file-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
                <path d="M14 2v6h6" />
                <path d="M9 13h6M9 17h4" />
              </svg>
            </span>
            <span className="publication-file-meta">
              <span className="publication-file-label">Вложение</span>
              <span className="publication-file-name">{p.fileName}</span>
            </span>
            <span className="publication-file-ext" aria-hidden="true">
              {(p.fileName.split('.').pop() || 'file').slice(0, 4).toUpperCase()}
            </span>
          </button>
        )}
        {(user.role === 'ADMIN' || p.ownerId === user.id) && <div className="actions"><button disabled={busy} type="button" onClick={() => edit(p)}>Редактировать</button><button disabled={busy} className="danger" type="button" onClick={() => remove(p)}>Удалить</button></div>}
      </article>)}</div>
      {!loading && !loadError && items.length === 0 && <p className="muted">Публикации не найдены.</p>}
      {totalPages > 1 && <div className="pagination">
        <button type="button" disabled={busy || page <= 0} onClick={() => load(page - 1, applied)}>Назад</button>
        <span className="muted">Страница {page + 1} из {totalPages}</span>
        <button type="button" disabled={busy || page + 1 >= totalPages} onClick={() => load(page + 1, applied)}>Вперёд</button>
      </div>}
    </section>
  </main>;
}
