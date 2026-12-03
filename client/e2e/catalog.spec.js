import { test, expect } from '@playwright/test';

function pageResponse(items, page = 0, size = 6) {
  const totalElements = items.length;
  const totalPages = Math.max(1, Math.ceil(totalElements / size));
  const start = page * size;
  return {
    content: items.slice(start, start + size),
    page,
    size,
    totalElements,
    totalPages: totalElements === 0 ? 0 : totalPages,
  };
}

function matches(item, params) {
  if (params.q && ![item.title, item.authors, item.owner].join(' ').toLowerCase().includes(params.q.toLowerCase())) return false;
  if (params.year && String(item.year) !== String(params.year)) return false;
  if (params.author && !item.authors.toLowerCase().includes(params.author.toLowerCase())) return false;
  if (params.type && item.type !== params.type) return false;
  if (params.department && item.department !== params.department) return false;
  return true;
}

// API fixtures isolate UI tests; PostgreSQL integration is checked by scripts/check_postgres.py.
test.beforeEach(async ({ page }) => {
  const user = { id: 1, username: 'employee', role: 'USER' };
  let items = [
    { id: 1, title: 'Цифровая трансформация университета', authors: 'Иванов И. И.', year: 2025, type: 'Статья' },
    { id: 2, title: 'Методы анализа данных', authors: 'Сидоров П. А.', year: 2024, type: 'Монография' },
    { id: 3, title: 'Облачные платформы в образовании', authors: 'Иванов И. И.', year: 2026, type: 'Доклад' },
  ].map(item => ({ ...item, department: 'Информационные системы', owner: 'employee', ownerId: 1, status: 'На проверке', fileName: null }));
  let nextId = 4;
  await page.addInitScript(() => localStorage.setItem('access_token', 'ui-test-token'));
  await page.route('**/api/auth/me', route => route.fulfill({ json: user }));
  await page.route('**/api/profile', route => route.fulfill({
    json: {
      id: 1,
      username: 'employee',
      role: 'USER',
      fullName: '',
      department: null,
      age: null,
      enabled: true,
      publicationCount: 0,
      hasAvatar: false,
    },
  }));
  await page.route(/\/api\/publications(?:\?|\/|$)/, async route => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/\/$/, '');
    const fileMatch = path.match(/\/publications\/(\d+)\/file$/);
    const idMatch = path.match(/\/publications\/(\d+)$/);
    if (request.method() === 'POST' && fileMatch) {
      const item = items.find(existing => existing.id === Number(fileMatch[1]));
      await route.fulfill({ json: item || {} });
      return;
    }
    if (request.method() === 'POST' && path.endsWith('/publications')) {
      const item = { ...request.postDataJSON(), id: nextId, ownerId: 1, fileName: null };
      nextId += 1;
      items.push(item);
      await route.fulfill({ status: 201, json: item });
      return;
    }
    if (request.method() === 'PUT' && idMatch) {
      const id = Number(idMatch[1]);
      const item = { ...request.postDataJSON(), id, ownerId: 1, fileName: items.find(existing => existing.id === id)?.fileName || null };
      items = items.map(existing => existing.id === id ? item : existing);
      await route.fulfill({ json: item });
      return;
    }
    if (request.method() === 'DELETE' && idMatch) {
      items = items.filter(item => item.id !== Number(idMatch[1]));
      await route.fulfill({ status: 204 });
      return;
    }
    if (request.method() === 'GET' && idMatch) {
      const item = items.find(existing => existing.id === Number(idMatch[1]));
      await route.fulfill({ status: item ? 200 : 404, json: item || {} });
      return;
    }
    const params = Object.fromEntries(url.searchParams.entries());
    const filtered = items.filter(item => matches(item, params));
    await route.fulfill({ json: pageResponse(filtered, Number(params.page || 0), Number(params.size || 6)) });
  });
  await page.goto('/');
  await expect(page.getByRole('article')).toHaveCount(3);
});

async function openCreateForm(page) {
  await page.getByRole('button', { name: 'Создать публикацию' }).click();
  return page.locator('form');
}

async function addPublication(page, title = 'Тестовая публикация') {
  const form = await openCreateForm(page);
  await form.getByLabel('Название').fill(title);
  await form.getByLabel('Авторы').fill('Тестов Т. Т.');
  await form.getByLabel('Год', { exact: true }).fill('2025');
  await form.getByRole('button', { name: 'Добавить публикацию' }).click();
  return page.getByRole('article').filter({ has: page.getByRole('heading', { name: title, exact: true }) });
}

test('adds and edits a publication, preserving changes after reload', async ({ page }) => {
  const card = await addPublication(page);
  await expect(card).toBeVisible();
  await page.reload();
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: 'Редактировать' }).click();
  await page.locator('form').getByLabel('Название').fill('Изменённая публикация');
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Публикация сохранена');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Изменённая публикация', exact: true })).toBeVisible();
  await expect(card).toHaveCount(0);
});

test('cancels editing without changing the saved record', async ({ page }) => {
  const card = await addPublication(page);
  await card.getByRole('button', { name: 'Редактировать' }).click();
  await page.locator('form').getByLabel('Название').fill('Несохранённое изменение');
  await page.getByRole('button', { name: 'Отмена', exact: true }).click();
  await page.reload();
  await expect(card).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Несохранённое изменение' })).toHaveCount(0);
});

test('requires confirmation to delete and persists deletion', async ({ page }) => {
  const card = await addPublication(page);
  page.once('dialog', dialog => dialog.dismiss());
  await card.getByRole('button', { name: 'Удалить', exact: true }).click();
  await expect(card).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await card.getByRole('button', { name: 'Удалить', exact: true }).click();
  await expect(card).toHaveCount(0);
  await page.reload();
  await expect(card).toHaveCount(0);
});

test('rejects empty fields and an invalid year without adding records', async ({ page }) => {
  const form = await openCreateForm(page);
  await form.getByRole('button', { name: 'Добавить публикацию' }).click();
  await expect(page.getByRole('status')).toContainText('Укажите авторов');
  await expect(form.getByLabel('Название')).toBeFocused();
  await form.getByLabel('Название').fill('Корректное название');
  await form.getByLabel('Авторы').fill('Тестов Т. Т.');
  await form.getByLabel('Год', { exact: true }).fill('1899');
  await form.getByRole('button', { name: 'Добавить публикацию' }).click();
  await expect(page.getByRole('status')).toContainText('1900');
  await expect(form.getByLabel('Год', { exact: true })).toBeFocused();
  await expect(page.getByRole('article')).toHaveCount(3);
});

test('filters by year, author and type, combines and resets filters', async ({ page }) => {
  const filters = page.locator('.filters');
  const cards = page.getByRole('article');
  await filters.getByLabel('Год', { exact: true }).fill('2025');
  await page.getByRole('button', { name: 'Применить' }).click();
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText('Цифровая трансформация');
  await page.getByRole('button', { name: 'Сбросить' }).click();
  await filters.getByLabel('Автор', { exact: true }).fill('  ИВАНОВ  ');
  await page.getByRole('button', { name: 'Применить' }).click();
  await expect(cards).toHaveCount(2);
  await filters.getByRole('combobox', { name: 'Тип', exact: true }).selectOption('Доклад');
  await page.getByRole('button', { name: 'Применить' }).click();
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText('Облачные платформы');
  await filters.getByLabel('Год', { exact: true }).fill('2024');
  await page.getByRole('button', { name: 'Применить' }).click();
  await expect(cards).toHaveCount(0);
  await expect(page.getByText('Публикации не найдены.')).toBeVisible();
  await page.getByRole('button', { name: 'Сбросить' }).click();
  await expect(cards).toHaveCount(3);
  await filters.getByRole('combobox', { name: 'Тип', exact: true }).selectOption('Монография');
  await page.getByRole('button', { name: 'Применить' }).click();
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText('Методы анализа данных');
});

test('reports API failure without displaying an unsaved record', async ({ page }) => {
  await page.route('**/api/publications', route => route.request().method() === 'POST'
    ? route.fulfill({ status: 503, json: {} }) : route.fallback());
  await addPublication(page);
  await expect(page.getByRole('status')).toContainText('Не удалось выполнить запрос');
  await expect(page.getByRole('article')).toHaveCount(3);
  await page.reload();
  await expect(page.getByRole('article')).toHaveCount(3);
});

test('retries a failed initial load', async ({ page }) => {
  let fail = true;
  await page.route(/\/api\/publications(?:\?|\/|$)/, route => {
    if (route.request().method() === 'GET' && !/\/publications\/\d+/.test(new URL(route.request().url()).pathname) && fail) {
      return route.fulfill({ status: 503, json: {} });
    }
    return route.fallback();
  });
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('Не удалось загрузить публикации');
  await expect(page.getByText('Публикации не найдены.')).toHaveCount(0);
  fail = false;
  await page.getByRole('button', { name: 'Повторить' }).click();
  await expect(page.getByRole('article')).toHaveCount(3);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

[[400, 'Сервер отклонил данные'], [403, 'Нет прав'], [404, 'Публикация больше не существует']].forEach(([status, message]) => {
  test(`preserves records and form when update or deletion returns ${status}`, async ({ page }) => {
    const card = page.getByRole('article').first();
    await card.getByRole('button', { name: 'Редактировать' }).click();
    await page.locator('form').getByLabel('Название').fill('Не сохранено');
    await page.route('**/api/publications/1', route => route.fulfill({ status, json: {} }));
    await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
    await expect(page.getByRole('status')).toContainText(message);
    await expect(card.getByRole('heading')).toHaveText('Цифровая трансформация университета');
    await expect(page.locator('form').getByLabel('Название')).toHaveValue('Не сохранено');
    await expect(page.getByRole('button', { name: 'Сохранить', exact: true })).toBeEnabled();
    page.once('dialog', dialog => dialog.accept());
    await card.getByRole('button', { name: 'Удалить', exact: true }).click();
    await expect(page.getByRole('status')).toContainText(message);
    await expect(page.getByRole('article')).toHaveCount(3);
    await expect(card.getByRole('button', { name: 'Удалить', exact: true })).toBeEnabled();
  });
});

test('hides foreign record actions for USER and shows them for ADMIN', async ({ page }) => {
  await page.route('**/api/auth/me', route => route.fulfill({ json: { id: 2, username: 'other', role: 'USER' } }));
  await page.reload();
  await expect(page.getByRole('article')).toHaveCount(3);
  await expect(page.getByRole('button', { name: 'Редактировать' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Удалить', exact: true })).toHaveCount(0);
  await page.route('**/api/auth/me', route => route.fulfill({ json: { id: 3, username: 'admin', role: 'ADMIN' } }));
  await page.reload();
  await expect(page.getByRole('button', { name: 'Редактировать' })).toHaveCount(3);
  await expect(page.getByRole('button', { name: 'Удалить', exact: true })).toHaveCount(3);
  await expect(page.getByRole('link', { name: 'Администрирование' })).toBeVisible();
});

test('expires the session when the catalog API returns 401', async ({ page }) => {
  await page.route(/\/api\/publications(?:\?|\/|$)/, route => {
    if (route.request().method() === 'GET' && !/\/publications\/\d+/.test(new URL(route.request().url()).pathname)) {
      return route.fulfill({ status: 401, json: {} });
    }
    return route.fallback();
  });
  await page.reload();
  await expect(page).toHaveURL(/\/login$/);
  expect(await page.evaluate(() => localStorage.getItem('access_token'))).toBeNull();
});
