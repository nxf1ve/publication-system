# Publication System

Веб-приложение для учёта и управления публикациями сотрудников.

Запуск с PostgreSQL и API: [docs/postgres.md](docs/postgres.md).
Тестирование: [docs/testing.md](docs/testing.md).
Ветки: [docs/git-flow.md](docs/git-flow.md).
План реализации: [docs/implementation-plan.md](docs/implementation-plan.md).

## Возможности

- регистрация и вход (JWT), роли USER/ADMIN, блокировка пользователей;
- каталог публикаций: CRUD, серверный поиск, фильтры, пагинация, загрузка файла;
- личный профиль сотрудника;
- админ-панель: CRUD пользователей, роли и блокировка;
- личная аналитика и аналитика подразделений (Chart.js, Excel, печать/PDF).

## Технологии

- **Frontend:** React, Vite, Axios, Chart.js;
- **Backend:** Java 17, Spring Boot, Spring Security, Spring Data JPA;
- **База данных:** PostgreSQL.

## Быстрый запуск

```powershell
# сервер (из server/)
mvn.cmd spring-boot:run

# клиент (из корня)
npm.cmd --prefix client install
npm.cmd run dev
```

Клиент: http://localhost:5173. API: http://localhost:8080.

Проверки: `npm.cmd --prefix client test`, `npm.cmd --prefix client run build`, `mvn.cmd -f server/pom.xml test`.
