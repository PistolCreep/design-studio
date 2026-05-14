let allProjects = [];
let activeRoom = 'Все';

function renderFilters() {
  const root = document.querySelector('#portfolio-filters');
  const rooms = ['Все', ...new Set(allProjects.map((project) => project.room_type))];
  root.innerHTML = rooms.map((room) => `<button class="filter-btn ${room === activeRoom ? 'active' : ''}" data-room="${escapeHtml(room)}">${escapeHtml(room)}</button>`).join('');
}

function renderProjects() {
  const root = document.querySelector('#portfolio-grid');
  const filtered = activeRoom === 'Все' ? allProjects : allProjects.filter((project) => project.room_type === activeRoom);
  root.innerHTML = filtered.map(projectCard).join('');
  revealOnScroll();
}

document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-room]');
  if (!button) return;
  activeRoom = button.dataset.room;
  renderFilters();
  renderProjects();
});

document.addEventListener('DOMContentLoaded', async () => {
  try {
    const { projects } = await api('/api/projects');
    allProjects = projects;
    renderFilters();
    renderProjects();
  } catch (error) {
    toast(error.message, 'error');
  }
});
