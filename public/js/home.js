document.addEventListener('DOMContentLoaded', async () => {
  try {
    const [{ services }, { projects }, { reviews }] = await Promise.all([
      api('/api/services'),
      api('/api/projects'),
      api('/api/reviews')
    ]);

    const servicesRoot = document.querySelector('#home-services');
    if (servicesRoot) servicesRoot.innerHTML = services.slice(0, 3).map(serviceCard).join('');

    const projectsRoot = document.querySelector('#home-projects');
    if (projectsRoot) projectsRoot.innerHTML = projects.filter((project) => project.featured).slice(0, 3).map(projectCard).join('');

    const reviewsRoot = document.querySelector('#home-reviews');
    if (reviewsRoot) {
      reviewsRoot.innerHTML = reviews.slice(0, 3).map((review) => `
        <article class="review-card reveal">
          <div class="stars">${'★'.repeat(review.rating)}</div>
          <p>«${escapeHtml(review.text)}»</p>
          <div class="review-author"><strong>${escapeHtml(review.client_name)}</strong><span>${escapeHtml(review.project_title)}</span></div>
        </article>
      `).join('');
    }
    revealOnScroll();
  } catch (error) {
    toast(error.message, 'error');
  }
});
