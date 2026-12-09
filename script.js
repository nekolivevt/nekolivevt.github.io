document.getElementById('year').textContent = new Date().getFullYear();

(() => {
  const panels = [...document.querySelectorAll('main > .page-panel')];
  const tabs = [...document.querySelectorAll('.topbar nav a')];
  const validIds = new Set(panels.map(panel => panel.id));

  function showPanel(id, updateHash = true) {
    if (!validIds.has(id)) id = 'inicio';
    panels.forEach(panel => {
      const active = panel.id === id;
      panel.classList.toggle('is-active', active);
      panel.setAttribute('aria-hidden', String(!active));
    });
    tabs.forEach(tab => {
      const active = tab.getAttribute('href') === '#' + id;
      if (active) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });
    if (updateHash && location.hash !== '#' + id) history.pushState(null, '', '#' + id);
    const activePanel = document.getElementById(id);
    if (activePanel) activePanel.scrollTop = 0;
    if (id === 'galeria') loadSociableKitFeed();
  }

  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    const id = link.getAttribute('href').slice(1);
    if (!validIds.has(id)) return;
    event.preventDefault();
    showPanel(id);
  });

  window.addEventListener('popstate', () => showPanel(location.hash.slice(1), false));
  window.addEventListener('hashchange', () => showPanel(location.hash.slice(1), false));
  showPanel(location.hash.slice(1) || 'inicio', false);
})();


function loadSociableKitFeed() {
  const feed = document.querySelector('.sk-ww-twitter-feed');
  if (!feed || feed.dataset.loaderAdded === 'true') return;
  feed.dataset.loaderAdded = 'true';
  const script = document.createElement('script');
  script.src = 'https://widgets.sociablekit.com/twitter-feed/widget.js';
  script.async = true;
  script.onerror = () => { feed.dataset.loaderAdded = 'false'; };
  document.body.appendChild(script);
}
