import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { deleteAvatar, fetchAvatarObjectUrl, getProfile, updateProfile, uploadAvatar } from '../../api/profile';
import { departments } from '../../models/publicationSchema';

function initials(fullName, username) {
  const parts = (fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (username || '?').slice(0, 2).toUpperCase();
}

function roleLabel(role) {
  return role === 'ADMIN' ? 'Администратор' : 'Сотрудник';
}

export default function Profile({ user }) {
  const [profile, setProfile] = useState(null);
  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState('');
  const [age, setAge] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState(null);
  const fileInputRef = useRef(null);
  const avatarUrlRef = useRef(null);

  const applyProfile = data => {
    setProfile(data);
    setFullName(data.fullName || '');
    setDepartment(data.department || '');
    setAge(data.age == null ? '' : String(data.age));
  };

  const replaceAvatarUrl = url => {
    if (avatarUrlRef.current) URL.revokeObjectURL(avatarUrlRef.current);
    avatarUrlRef.current = url;
    setAvatarUrl(url);
  };

  const loadAvatar = async hasAvatar => {
    if (!hasAvatar) {
      replaceAvatarUrl(null);
      return;
    }
    try {
      replaceAvatarUrl(await fetchAvatarObjectUrl());
    } catch {
      replaceAvatarUrl(null);
    }
  };

  const load = async () => {
    const { data } = await getProfile();
    applyProfile(data);
    await loadAvatar(data.hasAvatar);
  };

  useEffect(() => {
    load().catch(() => setMessage('Не удалось загрузить профиль.'));
    return () => {
      if (avatarUrlRef.current) URL.revokeObjectURL(avatarUrlRef.current);
    };
  }, []);

  const save = async e => {
    e.preventDefault();
    const parsedAge = age === '' ? null : Number(age);
    if (parsedAge != null && (Number.isNaN(parsedAge) || parsedAge < 14 || parsedAge > 100)) {
      setMessage('Укажите возраст от 14 до 100 лет.');
      return;
    }
    setBusy(true);
    try {
      const { data } = await updateProfile({
        fullName,
        department: department || null,
        age: parsedAge,
      });
      applyProfile(data);
      setMessage('Профиль сохранён.');
    } catch (error) {
      setMessage(error.response?.data?.message || 'Не удалось сохранить профиль.');
    } finally { setBusy(false); }
  };

  const onAvatarSelected = async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const { data } = await uploadAvatar(file);
      applyProfile(data);
      await loadAvatar(data.hasAvatar);
      setMessage('Аватар обновлён.');
    } catch (error) {
      const status = error.response?.status;
      setMessage(status === 400
        ? 'Загрузите изображение JPG, PNG, WEBP или GIF до 2 МБ.'
        : (error.response?.data?.message || 'Не удалось загрузить аватар.'));
    } finally { setBusy(false); }
  };

  const removeAvatar = async () => {
    if (!profile?.hasAvatar) return;
    if (!window.confirm('Удалить аватар?')) return;
    setBusy(true);
    try {
      const { data } = await deleteAvatar();
      applyProfile(data);
      await loadAvatar(false);
      setMessage('Аватар удалён.');
    } catch (error) {
      setMessage(error.response?.data?.message || 'Не удалось удалить аватар.');
    } finally { setBusy(false); }
  };

  const displayName = profile?.fullName || fullName || user.username;
  const shownAge = profile?.age ?? (age === '' ? null : Number(age));

  return <main className="profile-page">
    <h1>Профиль</h1>
    {message && <p role="status" className="message">{message}</p>}
    <section className="panel profile-card">
      <div className="profile-hero">
        <div className="profile-avatar-wrap">
          {avatarUrl
            ? <img className="profile-avatar" src={avatarUrl} alt={`Аватар ${displayName}`} />
            : <div className="profile-avatar" aria-hidden="true">{initials(displayName, user.username)}</div>}
          <div className="profile-avatar-actions">
            <button type="button" disabled={busy} onClick={() => fileInputRef.current?.click()}>
              {profile?.hasAvatar ? 'Сменить фото' : 'Загрузить фото'}
            </button>
            {profile?.hasAvatar && (
              <button type="button" className="danger" disabled={busy} onClick={removeAvatar}>Удалить</button>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,.gif,image/jpeg,image/png,image/webp,image/gif"
            hidden
            onChange={onAvatarSelected}
          />
        </div>
        <div className="profile-identity">
          <h2>{displayName}</h2>
          <p className="profile-username">@{user.username}</p>
          <span className="badge">{roleLabel(user.role)}</span>
        </div>
      </div>

      <div className="profile-stats">
        <div className="profile-stat">
          <span className="profile-stat-label">Возраст</span>
          <strong>{shownAge != null && !Number.isNaN(shownAge) ? shownAge : '—'}</strong>
        </div>
        <div className="profile-stat">
          <span className="profile-stat-label">Подразделение</span>
          <strong>{profile?.department || department || 'Не указано'}</strong>
        </div>
        <div className="profile-stat">
          <span className="profile-stat-label">Публикаций</span>
          <strong>{profile ? profile.publicationCount : '—'}</strong>
        </div>
      </div>

      <div className="profile-links">
        <Link to="/analytics">Открыть мою аналитику</Link>
      </div>

      <form onSubmit={save} className="profile-form" noValidate>
        <h3>Редактирование</h3>
        <div className="form-grid">
          <label>ФИО<input value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Фамилия Имя Отчество" maxLength={200} /></label>
          <label>Возраст<input type="number" min="14" max="100" value={age} onChange={e => setAge(e.target.value)} placeholder="Например, 28" /></label>
          <label>Подразделение<select value={department} onChange={e => setDepartment(e.target.value)}>
            <option value="">Не указано</option>
            {departments.map(item => <option key={item}>{item}</option>)}
          </select></label>
        </div>
        <div className="actions"><button className="primary" disabled={busy} type="submit">Сохранить</button></div>
      </form>
    </section>
  </main>;
}
