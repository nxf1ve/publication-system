# Порядок реализации

Основание: приоритеты раздела 4 Лаб3; объём прототипа — Лаб6; релиз функций — Лаб8.

| Задача | Состояние |
| --- | --- |
| 1.1 БД и API | PostgreSQL, JPA, REST API каталога и пользователей |
| 1.2 Макеты | Реализованный UI каталога, профиля, админки и аналитики |
| 2 Авторизация | Регистрация, BCrypt, JWT, вход/выход, восстановление сессии, USER/ADMIN, блокировка |
| 3.1 Форма и валидация | Клиентская и серверная валидация, загрузка файла публикации |
| 3.2 CRUD | PostgreSQL, REST API, права владельца/ADMIN |
| 4.1 Каталог | Поиск, пагинация, серверные фильтры |
| 4.2 Фильтрация | Query-параметры API |
| 5 Профиль | ФИО, подразделение, счётчик публикаций, аватар |
| 6 Админ-панель | CRUD пользователей, роли, блокировка |
| 7 Личная аналитика | Chart.js, фильтры периода/типа, Excel и печать/PDF |
| 8 Аналитика подразделений | Агрегации, фильтры, Chart.js, Excel и печать/PDF |

## API

- Auth: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- Publications: `GET /api/publications?q&year&author&type&department&page&size`, CRUD, `POST/GET /api/publications/{id}/file`
- Profile: `GET/PUT /api/profile`, `POST/GET/DELETE /api/profile/avatar`
- Admin: `GET/POST /api/admin/users`, `PUT/DELETE /api/admin/users/{id}`
- Analytics: `GET /api/analytics/personal?fromYear&toYear&type`, `GET /api/analytics/departments?fromYear&toYear&type&department&author` (ADMIN)

Инструкция запуска — [postgres.md](postgres.md).
