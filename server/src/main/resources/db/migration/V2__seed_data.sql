-- Пароли (BCrypt):
--   demo_admin / admin12345
--   ivanov, petrova, sidorov / password123
INSERT INTO users (username, password, role, full_name, department, enabled)
VALUES
    ('demo_admin',
     '$2a$10$bsXVy0JfwrE86nSySL.M2eHh4hDr0IYG92d1m3/.vR/LLI7oKkWKi',
     'ADMIN', 'Администратор Системы', 'Программная инженерия', TRUE),
    ('ivanov',
     '$2a$10$c.uAeIa4JHgRTL.Evq0LhuwcANJ9bRovBLEbIxjrECASyjP5ejdiS',
     'USER', 'Иванов И. И.', 'Информационные системы', TRUE),
    ('petrova',
     '$2a$10$c.uAeIa4JHgRTL.Evq0LhuwcANJ9bRovBLEbIxjrECASyjP5ejdiS',
     'USER', 'Петрова А. С.', 'Программная инженерия', TRUE),
    ('sidorov',
     '$2a$10$c.uAeIa4JHgRTL.Evq0LhuwcANJ9bRovBLEbIxjrECASyjP5ejdiS',
     'USER', 'Сидоров П. А.', 'Прикладная математика', TRUE)
ON CONFLICT (username) DO NOTHING;

INSERT INTO publication (
    title, authors, publication_year, type, department, owner, status,
    content, author_id, created_at, updated_at
)
SELECT
    seed.title,
    seed.authors,
    seed.publication_year,
    seed.type,
    seed.department,
    seed.owner,
    seed.status,
    seed.content,
    u.id,
    seed.created_at,
    seed.updated_at
FROM (
    VALUES
        ('Цифровая трансформация университета',
         'Иванов И. И., Петрова А. С.', 2025, 'Статья', 'Информационные системы',
         'Иванов И. И.', 'На проверке',
         'Обзор подходов к цифровой трансформации вузов.',
         'ivanov'::text,
         TIMESTAMPTZ '2025-09-01 10:00:00+00', NULL::timestamptz),
        ('Облачные платформы в образовании',
         'Иванов И. И.', 2026, 'Доклад', 'Информационные системы',
         'Иванов И. И.', 'Одобрена',
         'Доклад о применении облачных сервисов в учебном процессе.',
         'ivanov',
         TIMESTAMPTZ '2025-10-12 14:30:00+00', TIMESTAMPTZ '2025-11-01 09:00:00+00'),
        ('Архитектура микросервисных систем',
         'Петрова А. С.', 2024, 'Монография', 'Программная инженерия',
         'Петрова А. С.', 'Одобрена',
         'Практическое руководство по проектированию микросервисов.',
         'petrova',
         TIMESTAMPTZ '2024-05-20 08:15:00+00', TIMESTAMPTZ '2024-06-10 11:00:00+00'),
        ('CI/CD для студенческих проектов',
         'Петрова А. С., Иванов И. И.', 2025, 'Статья', 'Программная инженерия',
         'Петрова А. С.', 'На проверке',
         'Опыт внедрения непрерывной интеграции в учебных репозиториях.',
         'petrova',
         TIMESTAMPTZ '2025-11-05 16:45:00+00', NULL::timestamptz),
        ('Методы анализа данных',
         'Сидоров П. А.', 2024, 'Монография', 'Прикладная математика',
         'Сидоров П. А.', 'Одобрена',
         'Базовые и продвинутые методы статистического анализа.',
         'sidorov',
         TIMESTAMPTZ '2024-03-18 12:00:00+00', TIMESTAMPTZ '2024-04-02 12:00:00+00'),
        ('Машинное обучение в научных расчётах',
         'Сидоров П. А., Петрова А. С.', 2025, 'Доклад', 'Вычислительная техника',
         'Сидоров П. А.', 'На проверке',
         'Применение ML-моделей в инженерных вычислениях.',
         'sidorov',
         TIMESTAMPTZ '2025-08-22 09:20:00+00', NULL::timestamptz)
) AS seed(title, authors, publication_year, type, department, owner, status, content, username, created_at, updated_at)
JOIN users u ON u.username = seed.username
WHERE NOT EXISTS (
    SELECT 1
    FROM publication p
    WHERE p.title = seed.title
      AND p.author_id = u.id
);
