// 漢検4級アプリ — location.hashを使った軽量ルーター
function routeNameFromHash() {
  const value = window.location.hash.replace(/^#\/?/, '').split(/[?\/]/)[0];
  return value || 'home';
}

function updateNavigation(routeName) {
  document.querySelectorAll('[data-route]').forEach((link) => {
    const active = link.dataset.route === routeName;
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}

export function createRouter({ outlet, routes, fallback }) {
  let cleanup = null;

  async function render() {
    const routeName = routeNameFromHash();
    const route = routes[routeName] || fallback;
    if (typeof cleanup === 'function') cleanup();
    cleanup = null;
    updateNavigation(routeName);
    outlet.setAttribute('aria-busy', 'true');

    try {
      const result = await route({ outlet, routeName });
      cleanup = typeof result === 'function' ? result : null;
    } catch (_error) {
      outlet.innerHTML = `
        <section class="empty-state" role="alert">
          <div><h1>画面を開けませんでした</h1><p>もう一度ホームから開いてください。</p></div>
        </section>`;
    } finally {
      outlet.removeAttribute('aria-busy');
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }

  window.addEventListener('hashchange', render);
  return {
    start() {
      if (!window.location.hash) window.location.replace('#/home');
      else render();
    },
    render
  };
}

