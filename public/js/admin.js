let state = {
  services: [],
  projects: [],
  requests: [],
  reviews: [],
  assets: []
};

function showLogin() {
  document.querySelector('#login-view').classList.remove('hidden');
  document.querySelector('#admin-view').classList.add('hidden');
}

function showAdmin() {
  document.querySelector('#login-view').classList.add('hidden');
  document.querySelector('#admin-view').classList.remove('hidden');
}

function badge(status) {
  const cls = status === 'В работе' ? 'work' : status === 'Завершена' ? 'done' : status === 'Отложена' ? 'hold' : '';
  return `<span class="badge ${cls}">${escapeHtml(status)}</span>`;
}

async function loadAll() {
  const [servicesData, projectsData, requestsData, reviewsData, assetsData] = await Promise.all([
    api('/api/services'),
    api('/api/projects'),
    api('/api/requests'),
    api('/api/reviews'),
    api('/api/assets')
  ]);
  state.services = servicesData.services;
  state.projects = projectsData.projects;
  state.requests = requestsData.requests;
  state.reviews = reviewsData.reviews;
  state.assets = assetsData.assets;
  renderAssets();
  renderDashboard();
  renderRequests();
  renderServices();
  renderProjects();
  renderReviews();
}

function renderAssets() {
  document.querySelectorAll('[data-asset-select]').forEach((select) => {
    const current = select.value;
    select.innerHTML = state.assets.map((asset) => `<option value="${asset}" ${current === asset ? 'selected' : ''}>${asset.split('/').pop()}</option>`).join('');
  });
}

function renderDashboard() {
  const newRequests = state.requests.filter((item) => item.status === 'Новая').length;
  const activeRequests = state.requests.filter((item) => item.status === 'В работе').length;
  document.querySelector('#stats-grid').innerHTML = `
    <div class="stat-card"><strong>${state.requests.length}</strong><span>заявок всего</span></div>
    <div class="stat-card"><strong>${newRequests}</strong><span>новых заявок</span></div>
    <div class="stat-card"><strong>${state.projects.length}</strong><span>проектов</span></div>
    <div class="stat-card"><strong>${state.services.length}</strong><span>услуг</span></div>
  `;
  document.querySelector('#dashboard-requests').innerHTML = state.requests.slice(0, 5).map((request) => `
    <tr>
      <td><strong>${escapeHtml(request.name)}</strong></td>
      <td>${escapeHtml(request.phone)}<br>${escapeHtml(request.email || '')}</td>
      <td>${escapeHtml(request.service_title || 'Не выбрана')}</td>
      <td>${badge(request.status)}</td>
      <td>${formatDate(request.created_at)}</td>
    </tr>
  `).join('') || '<tr><td colspan="5">Заявок пока нет</td></tr>';
}

function renderRequests() {
  document.querySelector('#requests-table').innerHTML = state.requests.map((request) => `
    <tr>
      <td>${request.id}</td>
      <td><strong>${escapeHtml(request.name)}</strong><br><span>${formatDate(request.created_at)}</span></td>
      <td>${escapeHtml(request.phone)}<br>${escapeHtml(request.email || '')}</td>
      <td>${escapeHtml(request.service_title || 'Не выбрана')}</td>
      <td>${escapeHtml(request.message || '—')}</td>
      <td>${badge(request.status)}</td>
      <td>
        <div class="admin-actions">
          <button class="small-btn" data-status="В работе" data-request-id="${request.id}">В работу</button>
          <button class="small-btn" data-status="Завершена" data-request-id="${request.id}">Завершить</button>
          <button class="small-btn" data-status="Отложена" data-request-id="${request.id}">Отложить</button>
          <button class="small-btn danger" data-delete-request="${request.id}">Удалить</button>
        </div>
      </td>
    </tr>
  `).join('') || '<tr><td colspan="7">Заявок пока нет</td></tr>';
}

function renderServices() {
  document.querySelector('#services-table').innerHTML = state.services.map((service) => `
    <tr>
      <td>${service.id}</td>
      <td><strong>${escapeHtml(service.title)}</strong><br>${escapeHtml(service.subtitle)}</td>
      <td>${escapeHtml(service.price)}</td>
      <td>${escapeHtml(service.format)}</td>
      <td><div class="admin-actions"><button class="small-btn primary" data-edit-service="${service.id}">Редактировать</button><button class="small-btn danger" data-delete-service="${service.id}">Удалить</button></div></td>
    </tr>
  `).join('') || '<tr><td colspan="5">Услуг пока нет</td></tr>';
}

function renderProjects() {
  document.querySelector('#projects-table').innerHTML = state.projects.map((project) => `
    <tr>
      <td>${project.id}</td>
      <td><strong>${escapeHtml(project.title)}</strong><br><a href="project.html?id=${project.id}" target="_blank">Открыть</a></td>
      <td>${escapeHtml(project.room_type)}<br>${escapeHtml(project.style)}</td>
      <td>${escapeHtml(project.area)} м²</td>
      <td>${project.year}</td>
      <td><div class="admin-actions"><button class="small-btn primary" data-edit-project="${project.id}">Редактировать</button><button class="small-btn danger" data-delete-project="${project.id}">Удалить</button></div></td>
    </tr>
  `).join('') || '<tr><td colspan="6">Проектов пока нет</td></tr>';
}

function renderReviews() {
  document.querySelector('#reviews-table').innerHTML = state.reviews.map((review) => `
    <tr>
      <td>${review.id}</td>
      <td><strong>${escapeHtml(review.client_name)}</strong></td>
      <td>${escapeHtml(review.project_title)}</td>
      <td>${'★'.repeat(review.rating)}</td>
      <td><div class="admin-actions"><button class="small-btn primary" data-edit-review="${review.id}">Редактировать</button><button class="small-btn danger" data-delete-review="${review.id}">Удалить</button></div></td>
    </tr>
  `).join('') || '<tr><td colspan="5">Отзывов пока нет</td></tr>';
}

function switchTab(tab) {
  document.querySelectorAll('.admin-tab').forEach((button) => button.classList.toggle('active', button.dataset.tab === tab));
  document.querySelectorAll('.admin-panel').forEach((panel) => panel.classList.add('hidden'));
  document.querySelector(`#tab-${tab}`).classList.remove('hidden');
}

function formPayload(form) {
  const data = Object.fromEntries(new FormData(form).entries());
  form.querySelectorAll('input[type="checkbox"]').forEach((checkbox) => {
    data[checkbox.name] = checkbox.checked;
  });
  return data;
}

function resetForm(type) {
  const form = document.querySelector(`#${type}-form`);
  form.reset();
  form.querySelector('input[name="id"]').value = '';
  const title = document.querySelector(`#${type}-form-title`);
  if (type === 'service') title.textContent = 'Добавить услугу';
  if (type === 'project') title.textContent = 'Добавить проект';
  if (type === 'review') title.textContent = 'Добавить отзыв';
}

function fillForm(form, item) {
  Object.entries(item).forEach(([key, value]) => {
    const field = form.querySelector(`[name="${key}"]`);
    if (!field) return;
    if (field.type === 'checkbox') field.checked = Boolean(value);
    else field.value = value ?? '';
  });
}

async function saveEntity(type, endpoint, form) {
  const payload = formPayload(form);
  const id = payload.id;
  const method = id ? 'PUT' : 'POST';
  const url = id ? `${endpoint}/${id}` : endpoint;
  await api(url, { method, body: JSON.stringify(payload) });
  toast('Данные сохранены');
  resetForm(type);
  await loadAll();
}

document.addEventListener('DOMContentLoaded', async () => {
  try {
    const { user } = await api('/api/auth/me');
    if (user) {
      showAdmin();
      await loadAll();
    } else {
      showLogin();
    }
  } catch (error) {
    showLogin();
  }
});

document.querySelector('#login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    await api('/api/auth/login', { method: 'POST', body: JSON.stringify(formPayload(event.target)) });
    showAdmin();
    await loadAll();
    toast('Вход выполнен');
  } catch (error) {
    toast(error.message, 'error');
  }
});

document.querySelector('#logout-btn').addEventListener('click', async () => {
  await api('/api/auth/logout', { method: 'POST', body: '{}' });
  showLogin();
});

document.addEventListener('click', async (event) => {
  const tab = event.target.closest('[data-tab]');
  if (tab) return switchTab(tab.dataset.tab);

  const reset = event.target.closest('[data-reset-form]');
  if (reset) return resetForm(reset.dataset.resetForm);

  const status = event.target.closest('[data-status]');
  if (status) {
    await api(`/api/requests/${status.dataset.requestId}/status`, { method: 'PATCH', body: JSON.stringify({ status: status.dataset.status }) });
    toast('Статус обновлен');
    return loadAll();
  }

  const deleteRequest = event.target.closest('[data-delete-request]');
  if (deleteRequest && confirm('Удалить заявку?')) {
    await api(`/api/requests/${deleteRequest.dataset.deleteRequest}`, { method: 'DELETE' });
    toast('Заявка удалена');
    return loadAll();
  }

  const editService = event.target.closest('[data-edit-service]');
  if (editService) {
    const service = state.services.find((item) => item.id === Number(editService.dataset.editService));
    document.querySelector('#service-form-title').textContent = 'Редактировать услугу';
    fillForm(document.querySelector('#service-form'), service);
    document.querySelector('#service-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }

  const deleteService = event.target.closest('[data-delete-service]');
  if (deleteService && confirm('Удалить услугу?')) {
    await api(`/api/services/${deleteService.dataset.deleteService}`, { method: 'DELETE' });
    toast('Услуга удалена');
    return loadAll();
  }

  const editProject = event.target.closest('[data-edit-project]');
  if (editProject) {
    const project = state.projects.find((item) => item.id === Number(editProject.dataset.editProject));
    document.querySelector('#project-form-title').textContent = 'Редактировать проект';
    fillForm(document.querySelector('#project-form'), project);
    document.querySelector('#project-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }

  const deleteProject = event.target.closest('[data-delete-project]');
  if (deleteProject && confirm('Удалить проект?')) {
    await api(`/api/projects/${deleteProject.dataset.deleteProject}`, { method: 'DELETE' });
    toast('Проект удален');
    return loadAll();
  }

  const editReview = event.target.closest('[data-edit-review]');
  if (editReview) {
    const review = state.reviews.find((item) => item.id === Number(editReview.dataset.editReview));
    document.querySelector('#review-form-title').textContent = 'Редактировать отзыв';
    fillForm(document.querySelector('#review-form'), review);
    document.querySelector('#review-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }

  const deleteReview = event.target.closest('[data-delete-review]');
  if (deleteReview && confirm('Удалить отзыв?')) {
    await api(`/api/reviews/${deleteReview.dataset.deleteReview}`, { method: 'DELETE' });
    toast('Отзыв удален');
    return loadAll();
  }
});

document.querySelector('#service-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  try { await saveEntity('service', '/api/services', event.target); }
  catch (error) { toast(error.message, 'error'); }
});

document.querySelector('#project-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  try { await saveEntity('project', '/api/projects', event.target); }
  catch (error) { toast(error.message, 'error'); }
});

document.querySelector('#review-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  try { await saveEntity('review', '/api/reviews', event.target); }
  catch (error) { toast(error.message, 'error'); }
});
