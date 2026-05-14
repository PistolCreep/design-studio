const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const DB_PATH = path.join(DATA_DIR, 'studio.sqlite');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  description TEXT NOT NULL,
  price TEXT NOT NULL,
  format TEXT NOT NULL,
  image TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL,
  style TEXT NOT NULL,
  area INTEGER NOT NULL,
  room_type TEXT NOT NULL,
  location TEXT NOT NULL,
  image TEXT NOT NULL,
  year INTEGER NOT NULL,
  details TEXT NOT NULL,
  featured INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  service_id INTEGER,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'Новая',
  source TEXT NOT NULL DEFAULT 'Сайт',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_name TEXT NOT NULL,
  project_title TEXT NOT NULL,
  text TEXT NOT NULL,
  rating INTEGER NOT NULL DEFAULT 5,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`);

const imageAssets = [
  '/assets/images/hero.png',
  '/assets/images/project-living.png',
  '/assets/images/project-bedroom.png',
  '/assets/images/project-kitchen.png',
  '/assets/images/project-bathroom.png',
  '/assets/images/project-office.png',
  '/assets/images/process.png',
  '/assets/images/consultation.png'
];

function passwordHash(password) {
  return crypto.createHash('sha256').update(`nova-home:${password}`).digest('hex');
}

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/ё/g, 'e')
    .replace(/й/g, 'i')
    .replace(/[а-я]/g, (char) => {
      const map = { а:'a', б:'b', в:'v', г:'g', д:'d', е:'e', ж:'zh', з:'z', и:'i', к:'k', л:'l', м:'m', н:'n', о:'o', п:'p', р:'r', с:'s', т:'t', у:'u', ф:'f', х:'h', ц:'c', ч:'ch', ш:'sh', щ:'sch', ы:'y', э:'e', ю:'yu', я:'ya', ь:'', ъ:'' };
      return map[char] || '';
    })
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `project-${Date.now()}`;
}

function seed() {
  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (userCount === 0) {
    db.prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
      .run('Администратор', 'admin@novahome.local', passwordHash('admin123'), 'admin');
  }

  const serviceCount = db.prepare('SELECT COUNT(*) AS count FROM services').get().count;
  if (serviceCount === 0) {
    const insertService = db.prepare(`
      INSERT INTO services (title, subtitle, description, price, format, image, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    [
      ['Дизайн-проект квартиры', 'Полный проект для жилого пространства', 'Планировочные решения, визуальная концепция, подбор материалов, рабочая документация и спецификация мебели для квартиры любого метража.', 'от 4 500 ₽/м²', '4–8 недель', '/assets/images/project-living.png', 1],
      ['Дизайн частного дома', 'Комплексная работа с большим пространством', 'Проектирование интерьера дома с учетом сценариев жизни семьи, инженерных зон, хранения, освещения и единой визуальной концепции.', 'от 5 200 ₽/м²', '6–12 недель', '/assets/images/project-kitchen.png', 2],
      ['Коммерческие интерьеры', 'Кафе, офисы, шоурумы и студии', 'Разработка интерьера, который помогает бренду выглядеть убедительно, создает нужную атмосферу и поддерживает удобные маршруты клиентов.', 'от 5 800 ₽/м²', '5–10 недель', '/assets/images/project-office.png', 3],
      ['3D-визуализация', 'Фотореалистичные изображения будущего интерьера', 'Создаем визуализации помещений, чтобы заранее увидеть пропорции, материалы, свет, мебель и декоративные решения.', 'от 1 500 ₽/м²', '1–3 недели', '/assets/images/project-bedroom.png', 4],
      ['Авторское сопровождение', 'Контроль соответствия проекту', 'Сопровождаем реализацию, консультируем подрядчиков, проверяем ключевые этапы и помогаем сохранить задуманную эстетику.', 'от 45 000 ₽/мес.', 'по договоренности', '/assets/images/consultation.png', 5],
      ['Комплектация интерьера', 'Материалы, мебель, свет и декор', 'Подбираем позиции, согласуем сметы, работаем с поставщиками и формируем финальный образ пространства.', 'от 60 000 ₽', '2–6 недель', '/assets/images/process.png', 6]
    ].forEach((item) => insertService.run(...item));
  }

  const projectCount = db.prepare('SELECT COUNT(*) AS count FROM projects').get().count;
  if (projectCount === 0) {
    const insertProject = db.prepare(`
      INSERT INTO projects (title, slug, description, style, area, room_type, location, image, year, details, featured)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    [
      ['Теплая гостиная с видом на город', 'teplaya-gostinaya-s-vidom-na-gorod', 'Лаконичное пространство для отдыха и встреч, построенное на мягком дневном свете, природных оттенках и выразительной фактуре текстиля.', 'Современный минимализм', 74, 'Гостиная', 'Москва', '/assets/images/project-living.png', 2026, 'В проекте использованы спокойные бежевые оттенки, низкая мебель, скрытое освещение и крупные декоративные акценты. Центральной задачей было сохранить воздух в пространстве и сделать гостиную теплой без перегруза деталями.', 1],
      ['Спальня с мягким вечерним светом', 'spalnya-s-myagkim-vechernim-svetom', 'Интерьер спальни с акцентом на спокойствие, приватность и тактильные материалы.', 'Warm minimal', 32, 'Спальня', 'Санкт-Петербург', '/assets/images/project-bedroom.png', 2026, 'Основой решения стали мягкое изголовье, вертикальные деревянные панели, скрытая подсветка и текстиль в природной гамме. Пространство рассчитано на расслабленный ритм и визуальную тишину.', 1],
      ['Кухня-гостиная с каменным островом', 'kuhnya-gostinaya-s-kamennym-ostrovom', 'Открытое пространство для семьи, где кухня, столовая и зона общения работают как единый сценарий.', 'Contemporary', 86, 'Кухня-гостиная', 'Казань', '/assets/images/project-kitchen.png', 2025, 'Ключевым элементом стал массивный остров из светлого камня. Деревянные фасады, минималистичные светильники и мягкие линии мебели создают ощущение дорогого, но спокойного интерьера.', 1],
      ['Ванная комната в стиле private spa', 'vannaya-komnata-private-spa', 'Спа-пространство с натуральным камнем, стеклом, деревом и мягким рассеянным светом.', 'Spa minimal', 18, 'Ванная', 'Сочи', '/assets/images/project-bathroom.png', 2025, 'В проекте объединены отдельностоящая ванна, душевая зона, подвесная тумба и теплые деревянные панели. Интерьер выглядит чистым и спокойным, но остается функциональным для ежедневного использования.', 0],
      ['Домашний кабинет с библиотекой', 'domashniy-kabinet-s-bibliotekoy', 'Рабочее пространство с библиотекой, мягким креслом и продуманной системой хранения.', 'Soft modern', 24, 'Кабинет', 'Москва', '/assets/images/project-office.png', 2025, 'Кабинет спроектирован как отдельная зона концентрации. Встроенный стеллаж с подсветкой, крупный рабочий стол и нейтральная палитра формируют собранную и спокойную атмосферу.', 1]
    ].forEach((item) => insertProject.run(...item));
  }

  const reviewCount = db.prepare('SELECT COUNT(*) AS count FROM reviews').get().count;
  if (reviewCount === 0) {
    const insertReview = db.prepare('INSERT INTO reviews (client_name, project_title, text, rating) VALUES (?, ?, ?, ?)');
    [
      ['Анна Смирнова', 'Квартира 74 м²', 'Студия очень внимательно отнеслась к нашим привычкам. Получился спокойный, светлый интерьер, в котором действительно удобно жить.', 5],
      ['Илья Морозов', 'Домашний кабинет', 'Понравилось, что решения были не только красивыми, но и практичными. Кабинет стал любимым местом для работы.', 5],
      ['Мария Волкова', 'Кухня-гостиная', 'Проект помог заранее понять, как будет выглядеть пространство. Отдельно хочется отметить подбор материалов и свет.', 5]
    ].forEach((item) => insertReview.run(...item));
  }
}

seed();

db.exec('DELETE FROM sessions WHERE expires_at < ' + Date.now());

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}

function sendText(res, statusCode, text) {
  res.writeHead(statusCode, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(text);
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  return header.split(';').reduce((acc, item) => {
    const index = item.indexOf('=');
    if (index > -1) {
      const key = item.slice(0, index).trim();
      const value = decodeURIComponent(item.slice(index + 1).trim());
      acc[key] = value;
    }
    return acc;
  }, {});
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 1024 * 1024) {
        reject(new Error('Слишком большой объем данных'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try {
        resolve(JSON.parse(data));
      } catch (error) {
        reject(new Error('Некорректный JSON'));
      }
    });
    req.on('error', reject);
  });
}

function cleanString(value, fallback = '') {
  return String(value ?? fallback).trim();
}

function requireFields(payload, fields) {
  const missing = fields.filter((field) => !cleanString(payload[field]));
  if (missing.length) {
    return `Заполните поля: ${missing.join(', ')}`;
  }
  return null;
}

function currentUser(req) {
  const token = parseCookies(req).studio_token;
  if (!token) return null;
  const session = db.prepare(`
    SELECT sessions.token, users.id, users.name, users.email, users.role
    FROM sessions
    JOIN users ON users.id = sessions.user_id
    WHERE sessions.token = ? AND sessions.expires_at > ?
  `).get(token, Date.now());
  return session || null;
}

function ensureAdmin(req, res) {
  const user = currentUser(req);
  if (!user) {
    sendJson(res, 401, { error: 'Требуется вход в админ-панель' });
    return null;
  }
  return user;
}

function listServices() {
  return db.prepare('SELECT * FROM services ORDER BY sort_order ASC, id ASC').all();
}

function listProjects() {
  return db.prepare('SELECT * FROM projects ORDER BY featured DESC, year DESC, id DESC').all();
}

function getRequestRows() {
  return db.prepare(`
    SELECT requests.*, services.title AS service_title
    FROM requests
    LEFT JOIN services ON services.id = requests.service_id
    ORDER BY requests.id DESC
  `).all();
}

function createOrUpdateSlug(title, currentId = null, preferredSlug = '') {
  let base = slugify(preferredSlug || title);
  let slug = base;
  let counter = 2;
  while (true) {
    const existing = db.prepare('SELECT id FROM projects WHERE slug = ?').get(slug);
    if (!existing || existing.id === currentId) return slug;
    slug = `${base}-${counter++}`;
  }
}

async function handleApi(req, res, url) {
  const method = req.method;
  const pathname = url.pathname;
  const segments = pathname.split('/').filter(Boolean);

  if (method === 'GET' && pathname === '/api/assets') {
    return sendJson(res, 200, { assets: imageAssets });
  }

  if (method === 'POST' && pathname === '/api/auth/login') {
    const payload = await readBody(req);
    const email = cleanString(payload.email).toLowerCase();
    const password = cleanString(payload.password);
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user || user.password_hash !== passwordHash(password)) {
      return sendJson(res, 401, { error: 'Неверный email или пароль' });
    }
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = Date.now() + 1000 * 60 * 60 * 24;
    db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, user.id, expiresAt);
    res.setHeader('Set-Cookie', `studio_token=${encodeURIComponent(token)}; HttpOnly; Path=/; Max-Age=86400; SameSite=Lax`);
    return sendJson(res, 200, { user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  }

  if (method === 'POST' && pathname === '/api/auth/logout') {
    const token = parseCookies(req).studio_token;
    if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    res.setHeader('Set-Cookie', 'studio_token=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax');
    return sendJson(res, 200, { ok: true });
  }

  if (method === 'GET' && pathname === '/api/auth/me') {
    const user = currentUser(req);
    return sendJson(res, 200, { user: user ? { id: user.id, name: user.name, email: user.email, role: user.role } : null });
  }

  if (method === 'GET' && pathname === '/api/services') {
    return sendJson(res, 200, { services: listServices() });
  }

  if (method === 'GET' && segments[1] === 'services' && segments[2]) {
    const service = db.prepare('SELECT * FROM services WHERE id = ?').get(Number(segments[2]));
    if (!service) return sendJson(res, 404, { error: 'Услуга не найдена' });
    return sendJson(res, 200, { service });
  }

  if (method === 'POST' && pathname === '/api/services') {
    if (!ensureAdmin(req, res)) return;
    const payload = await readBody(req);
    const error = requireFields(payload, ['title', 'subtitle', 'description', 'price', 'format']);
    if (error) return sendJson(res, 400, { error });
    const result = db.prepare(`
      INSERT INTO services (title, subtitle, description, price, format, image, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      cleanString(payload.title), cleanString(payload.subtitle), cleanString(payload.description),
      cleanString(payload.price), cleanString(payload.format), cleanString(payload.image, '/assets/images/process.png'),
      Number(payload.sort_order || 0)
    );
    return sendJson(res, 201, { service: db.prepare('SELECT * FROM services WHERE id = ?').get(result.lastInsertRowid) });
  }

  if (method === 'PUT' && segments[1] === 'services' && segments[2]) {
    if (!ensureAdmin(req, res)) return;
    const id = Number(segments[2]);
    const existing = db.prepare('SELECT * FROM services WHERE id = ?').get(id);
    if (!existing) return sendJson(res, 404, { error: 'Услуга не найдена' });
    const payload = await readBody(req);
    const error = requireFields(payload, ['title', 'subtitle', 'description', 'price', 'format']);
    if (error) return sendJson(res, 400, { error });
    db.prepare(`
      UPDATE services
      SET title = ?, subtitle = ?, description = ?, price = ?, format = ?, image = ?, sort_order = ?
      WHERE id = ?
    `).run(
      cleanString(payload.title), cleanString(payload.subtitle), cleanString(payload.description),
      cleanString(payload.price), cleanString(payload.format), cleanString(payload.image, existing.image),
      Number(payload.sort_order || 0), id
    );
    return sendJson(res, 200, { service: db.prepare('SELECT * FROM services WHERE id = ?').get(id) });
  }

  if (method === 'DELETE' && segments[1] === 'services' && segments[2]) {
    if (!ensureAdmin(req, res)) return;
    db.prepare('DELETE FROM services WHERE id = ?').run(Number(segments[2]));
    return sendJson(res, 200, { ok: true });
  }

  if (method === 'GET' && pathname === '/api/projects') {
    return sendJson(res, 200, { projects: listProjects() });
  }

  if (method === 'GET' && segments[1] === 'projects' && segments[2]) {
    const key = segments[2];
    const project = /^\d+$/.test(key)
      ? db.prepare('SELECT * FROM projects WHERE id = ?').get(Number(key))
      : db.prepare('SELECT * FROM projects WHERE slug = ?').get(key);
    if (!project) return sendJson(res, 404, { error: 'Проект не найден' });
    return sendJson(res, 200, { project });
  }

  if (method === 'POST' && pathname === '/api/projects') {
    if (!ensureAdmin(req, res)) return;
    const payload = await readBody(req);
    const error = requireFields(payload, ['title', 'description', 'style', 'area', 'room_type', 'location', 'year', 'details']);
    if (error) return sendJson(res, 400, { error });
    const slug = createOrUpdateSlug(payload.title, null, payload.slug);
    const result = db.prepare(`
      INSERT INTO projects (title, slug, description, style, area, room_type, location, image, year, details, featured)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      cleanString(payload.title), slug, cleanString(payload.description), cleanString(payload.style),
      Number(payload.area), cleanString(payload.room_type), cleanString(payload.location),
      cleanString(payload.image, '/assets/images/project-living.png'), Number(payload.year), cleanString(payload.details),
      payload.featured ? 1 : 0
    );
    return sendJson(res, 201, { project: db.prepare('SELECT * FROM projects WHERE id = ?').get(result.lastInsertRowid) });
  }

  if (method === 'PUT' && segments[1] === 'projects' && segments[2]) {
    if (!ensureAdmin(req, res)) return;
    const id = Number(segments[2]);
    const existing = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
    if (!existing) return sendJson(res, 404, { error: 'Проект не найден' });
    const payload = await readBody(req);
    const error = requireFields(payload, ['title', 'description', 'style', 'area', 'room_type', 'location', 'year', 'details']);
    if (error) return sendJson(res, 400, { error });
    const slug = createOrUpdateSlug(payload.title, id, payload.slug || existing.slug);
    db.prepare(`
      UPDATE projects
      SET title = ?, slug = ?, description = ?, style = ?, area = ?, room_type = ?, location = ?, image = ?, year = ?, details = ?, featured = ?
      WHERE id = ?
    `).run(
      cleanString(payload.title), slug, cleanString(payload.description), cleanString(payload.style),
      Number(payload.area), cleanString(payload.room_type), cleanString(payload.location),
      cleanString(payload.image, existing.image), Number(payload.year), cleanString(payload.details),
      payload.featured ? 1 : 0, id
    );
    return sendJson(res, 200, { project: db.prepare('SELECT * FROM projects WHERE id = ?').get(id) });
  }

  if (method === 'DELETE' && segments[1] === 'projects' && segments[2]) {
    if (!ensureAdmin(req, res)) return;
    db.prepare('DELETE FROM projects WHERE id = ?').run(Number(segments[2]));
    return sendJson(res, 200, { ok: true });
  }

  if (method === 'GET' && pathname === '/api/requests') {
    if (!ensureAdmin(req, res)) return;
    return sendJson(res, 200, { requests: getRequestRows() });
  }

  if (method === 'POST' && pathname === '/api/requests') {
    const payload = await readBody(req);
    const error = requireFields(payload, ['name', 'phone']);
    if (error) return sendJson(res, 400, { error });
    const result = db.prepare(`
      INSERT INTO requests (name, phone, email, service_id, message, source)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      cleanString(payload.name), cleanString(payload.phone), cleanString(payload.email),
      payload.service_id ? Number(payload.service_id) : null,
      cleanString(payload.message), cleanString(payload.source, 'Сайт')
    );
    return sendJson(res, 201, { request: db.prepare('SELECT * FROM requests WHERE id = ?').get(result.lastInsertRowid) });
  }

  if (method === 'PATCH' && segments[1] === 'requests' && segments[2] && segments[3] === 'status') {
    if (!ensureAdmin(req, res)) return;
    const payload = await readBody(req);
    const status = cleanString(payload.status, 'Новая');
    const allowed = ['Новая', 'В работе', 'Завершена', 'Отложена'];
    if (!allowed.includes(status)) return sendJson(res, 400, { error: 'Некорректный статус' });
    db.prepare('UPDATE requests SET status = ? WHERE id = ?').run(status, Number(segments[2]));
    return sendJson(res, 200, { request: db.prepare('SELECT * FROM requests WHERE id = ?').get(Number(segments[2])) });
  }

  if (method === 'DELETE' && segments[1] === 'requests' && segments[2]) {
    if (!ensureAdmin(req, res)) return;
    db.prepare('DELETE FROM requests WHERE id = ?').run(Number(segments[2]));
    return sendJson(res, 200, { ok: true });
  }

  if (method === 'GET' && pathname === '/api/reviews') {
    return sendJson(res, 200, { reviews: db.prepare('SELECT * FROM reviews ORDER BY id DESC').all() });
  }

  if (method === 'POST' && pathname === '/api/reviews') {
    if (!ensureAdmin(req, res)) return;
    const payload = await readBody(req);
    const error = requireFields(payload, ['client_name', 'project_title', 'text']);
    if (error) return sendJson(res, 400, { error });
    const result = db.prepare('INSERT INTO reviews (client_name, project_title, text, rating) VALUES (?, ?, ?, ?)')
      .run(cleanString(payload.client_name), cleanString(payload.project_title), cleanString(payload.text), Number(payload.rating || 5));
    return sendJson(res, 201, { review: db.prepare('SELECT * FROM reviews WHERE id = ?').get(result.lastInsertRowid) });
  }

  if (method === 'PUT' && segments[1] === 'reviews' && segments[2]) {
    if (!ensureAdmin(req, res)) return;
    const payload = await readBody(req);
    const error = requireFields(payload, ['client_name', 'project_title', 'text']);
    if (error) return sendJson(res, 400, { error });
    db.prepare('UPDATE reviews SET client_name = ?, project_title = ?, text = ?, rating = ? WHERE id = ?')
      .run(cleanString(payload.client_name), cleanString(payload.project_title), cleanString(payload.text), Number(payload.rating || 5), Number(segments[2]));
    return sendJson(res, 200, { review: db.prepare('SELECT * FROM reviews WHERE id = ?').get(Number(segments[2])) });
  }

  if (method === 'DELETE' && segments[1] === 'reviews' && segments[2]) {
    if (!ensureAdmin(req, res)) return;
    db.prepare('DELETE FROM reviews WHERE id = ?').run(Number(segments[2]));
    return sendJson(res, 200, { ok: true });
  }

  return sendJson(res, 404, { error: 'API-маршрут не найден' });
}

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function serveStatic(req, res, url) {
  let requestedPath = decodeURIComponent(url.pathname);
  if (requestedPath === '/') requestedPath = '/index.html';

  const resolved = path.normalize(path.join(PUBLIC_DIR, requestedPath));
  if (!resolved.startsWith(PUBLIC_DIR)) {
    return sendText(res, 403, 'Forbidden');
  }

  fs.readFile(resolved, (error, data) => {
    if (error) {
      fs.readFile(path.join(PUBLIC_DIR, '404.html'), (notFoundError, notFoundData) => {
        if (notFoundError) return sendText(res, 404, 'Not found');
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(notFoundData);
      });
      return;
    }
    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.pathname.startsWith('/api/')) {
      await handleApi(req, res, url);
      return;
    }
    if (req.method !== 'GET') return sendText(res, 405, 'Method not allowed');
    serveStatic(req, res, url);
  } catch (error) {
    console.error(error);
    if (!res.headersSent) sendJson(res, 500, { error: error.message || 'Ошибка сервера' });
  }
});

server.listen(PORT, () => {
  console.log(`NOVA HOME site is running: http://localhost:${PORT}`);
});
