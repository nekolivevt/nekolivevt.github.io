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
    if (id === 'anime') loadAnimeWidget();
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


let animeWidgetLoaded = false;

async function loadAnimeWidget() {
  const container = document.getElementById('anime-widget');
  if (!container || animeWidgetLoaded) return;
  animeWidgetLoaded = true;

  const base = 'https://jikan.lucashdo.com/v1/users/NekoLiveVT';
  const profileUrl = 'https://myanimelist.net/profile/NekoLiveVT';
  const number = value => value == null ? '—' : new Intl.NumberFormat('es-MX', { maximumFractionDigits: 1 }).format(value);
  const safe = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const safeMalLink = value => {
    try {
      const url = new URL(value || profileUrl, profileUrl);
      return url.protocol === 'https:' && (url.hostname === 'myanimelist.net' || url.hostname === 'www.myanimelist.net') ? url.href : profileUrl;
    } catch { return profileUrl; }
  };
  const safeMalImage = value => {
    try {
      const url = new URL(value || '');
      return url.protocol === 'https:' && url.hostname === 'cdn.myanimelist.net' ? url.href : '';
    } catch { return ''; }
  };
  const localDateTime = value => {
    if (value == null || value === '') return '';
    let date;
    if (typeof value === 'number' || /^\d{10,13}$/.test(String(value))) {
      const numeric = Number(value);
      date = new Date(numeric < 100000000000 ? numeric * 1000 : numeric);
    } else {
      date = new Date(value);
    }
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat(navigator.language || 'es-MX', {
      dateStyle: 'medium', timeStyle: 'short'
    }).format(date);
  };

  try {
    const [statsResponse, updatesResponse] = await Promise.all([
      fetch(base + '/statistics'),
      fetch(base + '/userupdates')
    ]);
    if (!statsResponse.ok || !updatesResponse.ok) throw new Error('No se pudo consultar MyAnimeList.');
    const [statsPayload, updatesPayload] = await Promise.all([statsResponse.json(), updatesResponse.json()]);
    const statsRoot = statsPayload.data || {};
    const stats = statsRoot.anime || statsRoot.statistics?.anime || statsRoot;
    const updateRoot = updatesPayload.data || {};
    const updates = Array.isArray(updateRoot) ? updateRoot : (updateRoot.anime || updateRoot.updates?.anime || updateRoot.data?.anime || []);
    const statCards = [
      ['ANIME EN LISTA', stats.totalEntries],
      ['COMPLETADOS', stats.completed],
      ['VIENDO', stats.watching],
      ['POR VER', stats.planToWatch],
      ['EPISODIOS VISTOS', stats.episodesWatched],
      ['DÍAS VIENDO', stats.daysWatched],
      ['PROMEDIO', stats.meanScore]
    ];
    const cards = statCards.map(([label,value]) => '<div class="anime-stat"><small>' + label + '</small><strong>' + number(value) + '</strong></div>').join('');
    const recent = updates.slice(0,10).map(item => {
      const entry = item.entry || item.anime || item;
      const title = entry.title || entry.titleEnglish || 'Anime';
      const url = safeMalLink(entry.url || (entry.malId ? 'https://myanimelist.net/anime/' + encodeURIComponent(entry.malId) : profileUrl));
      const image = safeMalImage(entry.imageUrl || entry.images?.large || entry.images?.medium || entry.images?.jpg?.image_url || '');
      const progress = item.progress ?? item.episodesSeen ?? item.episodes_seen;
      const total = item.total ?? item.episodesTotal ?? item.episodes_total;
      const status = item.status || 'Actualizado';
      const progressText = progress == null ? status : 'Progreso: ' + number(progress) + (total == null ? ' episodios' : ' / ' + number(total) + ' episodios');
      const score = item.score && item.score > 0 ? '★ ' + number(item.score) : '';
      const timestamp = item.updatedAt ?? item.updated_at ?? item.date ?? item.timestamp ?? item.updated;
      const localTime = localDateTime(timestamp);
      const timeText = localTime ? 'Actualizado: ' + localTime : 'MAL no publica la hora de esta actualización';
      const imageTag = image ? '<img src="' + image + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '<span class="anime-update-placeholder" aria-hidden="true"></span>';
      return '<article class="anime-update">' + imageTag + '<div class="anime-update-info"><a href="' + url + '" target="_blank" rel="noopener noreferrer">' + safe(title) + '</a><small>' + safe(progressText) + '</small><small class="anime-update-time">' + safe(timeText) + '</small></div><span class="anime-update-score">' + safe(score) + '</span></article>';
    }).join('');
    let historyPayload = { entries: [] };
    try {
      const historyResponse = await fetch('data/mal-history.json?cache=' + Date.now(), { cache: 'no-store' });
      if (historyResponse.ok) historyPayload = await historyResponse.json();
    } catch (_) {}

    const historyEntries = (Array.isArray(historyPayload.entries) ? historyPayload.entries : []).slice(0, 10).map(item => {
      const entry = item.entry || item;
      const title = entry.name || entry.title || item.title || 'Anime';
      const url = safeMalLink(entry.url || item.url || (entry.mal_id ? 'https://myanimelist.net/anime/' + encodeURIComponent(entry.mal_id) : profileUrl));
      const increment = Number(item.increment || 0);
      const watchedText = (item.episode ? 'Episodio ' + safe(item.episode) + ' · ' : '') + (increment === 1 ? 'Vio 1 episodio' : 'Vio ' + number(increment) + ' episodios');
      const dateText = localDateTime(item.date) || 'Fecha no disponible';
      return '<article class="anime-update"><span class="anime-update-placeholder" aria-hidden="true"></span><div class="anime-update-info"><a href="' + url + '" target="_blank" rel="noopener noreferrer">' + safe(title) + '</a><small>' + safe(watchedText) + '</small><small class="anime-update-time">' + safe(dateText) + '</small></div></article>';
    }).join('');
    const historyFetchedAt = historyPayload.fetchedAt ? localDateTime(historyPayload.fetchedAt) : '';
    const fetchedAt = statsPayload.meta?.fetchedAt || updatesPayload.meta?.fetchedAt;
    const refreshed = fetchedAt ? 'Datos consultados: ' + (localDateTime(fetchedAt) || safe(fetchedAt)) : 'Datos públicos de MyAnimeList';
    const historyRefresh = historyFetchedAt ? 'Historial sincronizado: ' + historyFetchedAt : 'Historial de los últimos 30 días';
    container.innerHTML = '<div class="anime-stats-grid">' + cards + '</div><div class="anime-widget-heading"><h3>Historial de episodios</h3><span>Últimos 10 registros</span></div>' + (historyEntries ? '<div class="anime-updates">' + historyEntries + '</div>' : '<p class="anime-empty">Todavía no hay registros de episodios disponibles para mostrar.</p>') + '<div class="anime-widget-foot"><span>' + safe(historyRefresh) + '</span><a href="https://myanimelist.net/history/NekoLiveVT/anime" target="_blank" rel="noopener noreferrer">Ver historial completo ↗</a></div><div class="anime-widget-heading" style="margin-top:28px"><h3>Actividad reciente</h3><span>Últimas actualizaciones de MAL</span></div>' + (recent ? '<div class="anime-updates">' + recent + '</div>' : '<p class="anime-empty">No hay actualizaciones públicas para mostrar.</p>') + '<div class="anime-widget-foot"><span>' + safe(refreshed) + '</span><a href="' + profileUrl + '" target="_blank" rel="noopener noreferrer">Abrir perfil completo ↗</a></div>';
  } catch (error) {
    animeWidgetLoaded = false;
    container.innerHTML = '<p class="anime-error">No se pudo cargar la actividad en este momento. Puedes consultar mi perfil directamente en <a href="' + profileUrl + '" target="_blank" rel="noopener noreferrer">MyAnimeList ↗</a>.</p>';
  }
}
