document.addEventListener('DOMContentLoaded', async () => {
  try {
    const { services } = await api('/api/services');
    const root = document.querySelector('#services-grid');
    root.innerHTML = services.map(serviceCard).join('');
    revealOnScroll();
  } catch (error) {
    toast(error.message, 'error');
  }
});
