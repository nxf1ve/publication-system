# Тестовые файлы (test-assets)

Готовые файлы для ручного тестирования загрузки в publication-system.

## publications/

Форматы сервера: `pdf`, `doc`, `docx`, `txt`, `odt` (лимит **10 MB**).

| Файл | Назначение |
|------|------------|
| `статья-нейронные-сети.pdf` | PDF-статья |
| `отчёт-аналитика.pdf` | PDF-отчёт |
| `монография-базы-данных.docx` | DOCX-монография |
| `учебное-пособие.docx` | DOCX-учебник |
| `статья-legacy.doc` | DOC (legacy) |
| `статья-opendocument.odt` | ODT |
| `статья-машинное-обучение.txt` | TXT-статья |
| `тезисы-конференция.txt` | TXT-тезисы |

## avatars/

Форматы: `jpg`/`jpeg`, `png`, `webp`, `gif` (лимит **2 MB**).

| Файл | Формат |
|------|--------|
| `avatar-ivanov.jpg` | JPEG |
| `avatar-admin.jpeg` | JPEG |
| `avatar-petrova.png` | PNG |
| `avatar-smirnov.webp` | WEBP |
| `avatar-kozlova.gif` | GIF |

## Как использовать

1. Запустите клиент и сервер.
2. В профиле загрузите любой файл из `avatars/`.
3. При создании/редактировании публикации приложите файл из `publications/`.

Пересоздать файлы: `python _generate.py`
