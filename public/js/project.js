document.addEventListener('DOMContentLoaded', async () => {
  try {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('id') || params.get('slug');
    if (!id) throw new Error('Проект не выбран');

    const [{ project }, { projects }] = await Promise.all([
      api(`/api/projects/${encodeURIComponent(id)}`),
      api('/api/projects')
    ]);

    document.title = `${project.title} — NOVA HOME`;
    document.querySelector('#project-hero').style.setProperty('--page-image', `url('${project.image}')`);
    document.querySelector('#project-type').textContent = `${project.room_type} · ${project.area} м²`;
    document.querySelector('#project-title').textContent = project.title;
    document.querySelector('#project-description').textContent = project.description;
    document.querySelector('#project-image').src = project.image;
    document.querySelector('#project-image').alt = project.title;
    document.querySelector('#project-details').textContent = project.details;
    document.querySelector('#project-specs').innerHTML = `
      <div class="spec-row"><span>Тип помещения</span><strong>${escapeHtml(project.room_type)}</strong></div>
      <div class="spec-row"><span>Площадь</span><strong>${escapeHtml(project.area)} м²</strong></div>
      <div class="spec-row"><span>Стиль</span><strong>${escapeHtml(project.style)}</strong></div>
      <div class="spec-row"><span>Город</span><strong>${escapeHtml(project.location)}</strong></div>
      <div class="spec-row"><span>Год</span><strong>${escapeHtml(project.year)}</strong></div>
    `;

    const related = projects.filter((item) => item.id !== project.id).slice(0, 3);
    document.querySelector('#related-projects').innerHTML = related.map(projectCard).join('');
    revealOnScroll();
  } catch (error) {
    document.querySelector('#project-title').textContent = 'Проект не найден';
    document.querySelector('#project-description').textContent = error.message;
  }
});
