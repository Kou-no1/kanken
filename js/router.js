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
  let renderController = null;

  async function render() {
    if (renderController) renderController.abort();
    const currentController = new AbortController();
    renderController = currentController;
    const routeName = routeNameFromHash();
    const route = routes[routeName] || fallback;
    if (typeof cleanup === 'function') cleanup();
    cleanup = null;
    updateNavigation(routeName);
    outlet.setAttribute('aria-busy', 'true');

    try {
      const result = await route({ outlet, routeName, signal: currentController.signal });
      if (currentController.signal.aborted) {
        if (typeof result === 'function') result();
        return;
      }
      cleanup = typeof result === 'function' ? result : null;
    } catch (_error) {
      if (currentController.signal.aborted) return;
      outlet.innerHTML = `
        <section class="empty-state" role="alert">
          <div><h1>画面を開けませんでした</h1><p>もう一度ホームから開いてください。</p></div>
        </section>`;
    } finally {
      if (currentController.signal.aborted) return;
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
