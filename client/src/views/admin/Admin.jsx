import { useEffect, useState } from 'react';
import { createUser, deleteUser, getUsers, updateUser } from '../../api/admin';
import { departments } from '../../models/publicationSchema';

const emptyForm = () => ({
  username: '',
  password: '',
  fullName: '',
  department: '',
  age: '',
  role: 'USER',
  enabled: true,
});

export default function Admin() {
  const [users, setUsers] = useState([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const load = async () => {
    const { data } = await getUsers();
    setUsers(data);
  };

  useEffect(() => { load().catch(() => setMessage('Не удалось загрузить пользователей.')); }, []);

  const setField = (key, value) => setForm(current => ({ ...current, [key]: value }));

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm());
  };

  const startCreate = () => {
    setEditingId(null);
    setForm(emptyForm());
    setShowForm(true);
    setMessage('');
  };

  const startEdit = user => {
    setEditingId(user.id);
    setForm({
      username: user.username,
      password: '',
      fullName: user.fullName || '',
      department: user.department || '',
      age: user.age == null ? '' : String(user.age),
      role: user.role,
      enabled: user.enabled,
    });
    setShowForm(true);
    setMessage('');
  };

  const parsedAge = () => {
    if (form.age === '') return null;
    const value = Number(form.age);
    if (Number.isNaN(value) || value < 14 || value > 100) {
      throw new Error('Укажите возраст от 14 до 100 лет.');
    }
    return value;
  };

  const save = async event => {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const age = parsedAge();
      if (editingId == null) {
        if (!form.password || form.password.length < 8) {
          setMessage('Пароль для нового пользователя: минимум 8 символов.');
          return;
        }
        const { data } = await createUser({
          username: form.username.trim(),
          password: form.password,
          fullName: form.fullName,
          department: form.department || null,
          age,
          role: form.role,
          enabled: form.enabled,
        });
        setUsers(current => [...current, data]);
        setMessage('Пользователь создан.');
        closeForm();
      } else {
        const payload = {
          fullName: form.fullName,
          department: form.department,
          age,
          role: form.role,
          enabled: form.enabled,
        };
        if (form.password) payload.password = form.password;
        const { data } = await updateUser(editingId, payload);
        setUsers(current => current.map(user => user.id === editingId ? data : user));
        setMessage('Пользователь обновлён.');
        closeForm();
      }
    } catch (error) {
      setMessage(error.message || error.response?.data?.message || 'Не удалось сохранить пользователя.');
    } finally { setBusy(false); }
  };

  const toggleEnabled = async user => {
    setBusy(true);
    try {
      const { data } = await updateUser(user.id, { enabled: !user.enabled });
      setUsers(current => current.map(item => item.id === user.id ? data : item));
      if (showForm && editingId === user.id) {
        setForm(current => ({ ...current, enabled: data.enabled }));
      }
      setMessage('Пользователь обновлён.');
    } catch (error) {
      setMessage(error.response?.data?.message || 'Не удалось обновить пользователя.');
    } finally { setBusy(false); }
  };

  const remove = async user => {
    if (!window.confirm(`Удалить пользователя «${user.username}» и все его публикации?`)) return;
    setBusy(true);
    try {
      await deleteUser(user.id);
      setUsers(current => current.filter(item => item.id !== user.id));
      if (editingId === user.id) closeForm();
      setMessage('Пользователь удалён.');
    } catch (error) {
      setMessage(error.response?.data?.message || 'Не удалось удалить пользователя.');
    } finally { setBusy(false); }
  };

  return <main>
    <h1>Админ-панель</h1>
    <p role="status" className="message">{message}</p>

    <section className="panel">
      <div className="section-heading">
        <h2>Пользователи</h2>
        {!showForm && (
          <button className="primary" type="button" disabled={busy} onClick={startCreate}>
            Создать пользователя
          </button>
        )}
      </div>

      {showForm && (
        <form onSubmit={save} noValidate className="admin-user-form">
          <h3>{editingId == null ? 'Новый пользователь' : `Изменить: ${form.username}`}</h3>
          <div className="form-grid">
            <label>Логин
              <input
                value={form.username}
                onChange={e => setField('username', e.target.value)}
                required={editingId == null}
                disabled={editingId != null}
                pattern={'[a-zA-Z0-9_.@+\\-]{3,50}'}
                maxLength={50}
                autoComplete="off"
              />
            </label>
            <label>{editingId == null ? 'Пароль' : 'Новый пароль (необязательно)'}
              <input
                type="password"
                value={form.password}
                onChange={e => setField('password', e.target.value)}
                required={editingId == null}
                minLength={editingId == null ? 8 : undefined}
                maxLength={72}
                autoComplete="new-password"
              />
            </label>
            <label>ФИО
              <input value={form.fullName} onChange={e => setField('fullName', e.target.value)} maxLength={200} placeholder="Фамилия Имя Отчество" />
            </label>
            <label>Возраст
              <input type="number" min="14" max="100" value={form.age} onChange={e => setField('age', e.target.value)} placeholder="Например, 28" />
            </label>
            <label>Подразделение
              <select value={form.department} onChange={e => setField('department', e.target.value)}>
                <option value="">Не указано</option>
                {departments.map(item => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label>Роль
              <select value={form.role} onChange={e => setField('role', e.target.value)}>
                <option value="USER">USER</option>
                <option value="ADMIN">ADMIN</option>
              </select>
            </label>
            <label className="checkbox-label">Статус
              <span>
                <input type="checkbox" checked={form.enabled} onChange={e => setField('enabled', e.target.checked)} />
                {' '}Активен
              </span>
            </label>
          </div>
          <div className="actions">
            <button className="primary" disabled={busy} type="submit">
              {editingId == null ? 'Создать' : 'Сохранить'}
            </button>
            <button type="button" disabled={busy} onClick={closeForm}>Отмена</button>
          </div>
        </form>
      )}

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Логин</th><th>ФИО</th><th>Подразделение</th><th>Возраст</th>
              <th>Роль</th><th>Статус</th><th>Действия</th>
            </tr>
          </thead>
          <tbody>
            {users.map(user => <tr key={user.id}>
              <td>{user.username}</td>
              <td>{user.fullName || '—'}</td>
              <td>{user.department || '—'}</td>
              <td>{user.age ?? '—'}</td>
              <td>{user.role}</td>
              <td>{user.enabled ? 'Активен' : 'Заблокирован'}</td>
              <td>
                <div className="table-actions">
                  <button disabled={busy} type="button" className="table-action" onClick={() => startEdit(user)}>
                    Изменить
                  </button>
                  <button disabled={busy} type="button" className="table-action" onClick={() => toggleEnabled(user)}>
                    {user.enabled ? 'Заблокировать' : 'Разблокировать'}
                  </button>
                  <button
                    disabled={busy}
                    type="button"
                    className="table-action icon-action danger"
                    onClick={() => remove(user)}
                    aria-label={`Удалить пользователя ${user.username}`}
                    title="Удалить"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                      <path fill="currentColor" d="M9 3h6a1 1 0 0 1 1 1v1h4v2H4V5h4V4a1 1 0 0 1 1-1zm1 2v0h4V5h-4zM7 9h2v9H7V9zm4 0h2v9h-2V9zm4 0h2v9h-2V9zM6 21a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V9H6v12z" />
                    </svg>
                  </button>
                </div>
              </td>
            </tr>)}
          </tbody>
        </table>
      </div>
    </section>
  </main>;
}
