const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    credentials: 'same-origin',
    ...options
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Ошибка запроса');
  return data;
}

function formatDate(value) {
  if (!value) return '';
  return new Date(value.replace(' ', 'T')).toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function toast(message, type = 'success') {
  let container = $('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  const item = document.createElement('div');
  item.className = `toast toast-${type}`;
  item.textContent = message;
  container.appendChild(item);
  setTimeout(() => item.classList.add('is-visible'), 20);
  setTimeout(() => {
    item.classList.remove('is-visible');
    setTimeout(() => item.remove(), 250);
  }, 3200);
}

async function fillServiceSelects() {
  const selects = $$('select[name="service_id"]');
  if (!selects.length) return;
  try {
    const { services } = await api('/api/services');
    selects.forEach((select) => {
      const current = select.dataset.selected || select.value;
      select.innerHTML = '<option value="">Выберите услугу</option>' + services.map((service) =>
        `<option value="${service.id}" ${String(current) === String(service.id) ? 'selected' : ''}>${escapeHtml(service.title)}</option>`
      ).join('');
    });
  } catch (error) {
    console.warn(error);
  }
}

function setupHeader() {
  const toggle = $('.nav-toggle');
  const nav = $('.site-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', () => nav.classList.toggle('is-open'));
  }

  const current = window.location.pathname.split('/').pop() || 'index.html';
  $$('.site-nav a').forEach((link) => {
    const href = link.getAttribute('href');
    if (href === current || (current === '' && href === 'index.html')) {
      link.classList.add('active');
    }
  });
}

function setupRequestForms() {
  $$('[data-request-form]').forEach((form) => {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const formData = new FormData(form);
      const payload = Object.fromEntries(formData.entries());
      const submit = form.querySelector('button[type="submit"]');
      const originalText = submit?.textContent;
      if (submit) {
        submit.disabled = true;
        submit.textContent = 'Отправляем...';
      }
      try {
        await api('/api/requests', {
          method: 'POST',
          body: JSON.stringify({ ...payload, source: form.dataset.source || 'Сайт' })
        });
        form.reset();
        await fillServiceSelects();
        toast('Заявка отправлена. Мы свяжемся с вами в ближайшее время.');
      } catch (error) {
        toast(error.message, 'error');
      } finally {
        if (submit) {
          submit.disabled = false;
          submit.textContent = originalText;
        }
      }
    });
  });
}

function setRequestService(serviceId, serviceTitle = '') {
  $$('select[name="service_id"]').forEach((select) => {
    select.value = String(serviceId || '');
    select.dataset.selected = String(serviceId || '');
  });
  const form = $('[data-request-form]');
  if (form) {
    form.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const message = form.querySelector('textarea[name="message"]');
    if (message && serviceTitle && !message.value) {
      message.value = `Интересует услуга: ${serviceTitle}. Хотелось бы обсудить проект и получить консультацию.`;
    }
  }
}

function revealOnScroll() {
  const items = $$('.reveal');
  if (!items.length || !('IntersectionObserver' in window)) {
    items.forEach((item) => item.classList.add('is-visible'));
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  items.forEach((item) => observer.observe(item));
}

function projectCard(project) {
  return `
    <article class="project-card reveal" data-style="${escapeHtml(project.style)}" data-room="${escapeHtml(project.room_type)}">
      <a href="project.html?id=${project.id}" class="project-image-link" aria-label="Открыть проект ${escapeHtml(project.title)}">
        <img src="${escapeHtml(project.image)}" alt="${escapeHtml(project.title)}">
      </a>
      <div class="project-card-body">
        <div class="eyebrow">${escapeHtml(project.room_type)} · ${escapeHtml(project.area)} м²</div>
        <h3><a href="project.html?id=${project.id}">${escapeHtml(project.title)}</a></h3>
        <p>${escapeHtml(project.description)}</p>
        <div class="card-meta">
          <span>${escapeHtml(project.style)}</span>
          <span>${escapeHtml(project.location)}</span>
        </div>
      </div>
    </article>
  `;
}

function serviceCard(service) {
  return `
    <article class="service-card reveal">
      <div class="service-thumb"><img src="${escapeHtml(service.image)}" alt="${escapeHtml(service.title)}"></div>
      <div class="service-content">
        <span class="eyebrow">${escapeHtml(service.format)}</span>
        <h3>${escapeHtml(service.title)}</h3>
        <p class="service-subtitle">${escapeHtml(service.subtitle)}</p>
        <p>${escapeHtml(service.description)}</p>
        <div class="service-bottom">
          <strong>${escapeHtml(service.price)}</strong>
          <button class="text-button" data-service-request="${service.id}" data-service-title="${escapeHtml(service.title)}">Обсудить</button>
        </div>
      </div>
    </article>
  `;
}

document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-service-request]');
  if (!button) return;
  setRequestService(button.dataset.serviceRequest, button.dataset.serviceTitle);
});

document.addEventListener('DOMContentLoaded', async () => {
  setupHeader();
  setupRequestForms();
  await fillServiceSelects();
  revealOnScroll();
});
