// Aplica el tema del mes según la fecha local del visitante.
function applySeasonalTheme() {
  const themes = [
    'winter', 'valentine', 'spring', 'rain', 'bloom', 'summer',
    'summer', 'ocean', 'autumn', 'halloween', 'harvest', 'christmas'
  ];
  const month = new Date().getMonth();
  const theme = themes[month] || 'winter';
  document.documentElement.dataset.theme = theme;
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) {
    const colors = {
      winter: '#91bde8', valentine: '#e58bb8', spring: '#a6c98d', rain: '#83b8c9',
      bloom: '#d99cbb', summer: '#66c8c3', ocean: '#65aeca',
      autumn: '#c78b58', halloween: '#d88745', harvest: '#c6a15f',
      christmas: '#d66c82'
    };
    themeColor.setAttribute('content', colors[theme] || '#b9a0ff');
  }
}
applySeasonalTheme();
window.addEventListener('focus', applySeasonalTheme);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) applySeasonalTheme();
});

document.getElementById('year').textContent = new Date().getFullYear();

/* Mini Bocchi flotando por la pantalla, estilo salvapantallas DVD. */
(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const mover = document.createElement('div');
  mover.id = 'bocchi-dvd-float';
  mover.className = 'bocchi-dvd-float';
  mover.setAttribute('aria-hidden', 'true');
  const bocchi = document.createElement('img');
  bocchi.src = 'assets/bocchitomato.webp';
  bocchi.alt = '';
  bocchi.draggable = false;
  mover.appendChild(bocchi);
  document.body.appendChild(mover);

  // Control para quitar y volver a mostrar a Bocchi con un efecto de desaparición.
  const poofSound = new Audio('assets/bocchi-poof.wav');
  poofSound.preload = 'auto';
  poofSound.volume = 0.45;

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'bocchi-toggle';
  toggle.textContent = 'Quitar a Bocchi';
  toggle.setAttribute('aria-controls', 'bocchi-dvd-float');
  toggle.setAttribute('aria-pressed', 'true');
  document.body.appendChild(toggle);

  toggle.addEventListener('click', () => {
    if (toggle.disabled) return;

    if (!mover.hidden) {
      try {
        poofSound.currentTime = 0;
        const playback = poofSound.play();
        if (playback && typeof playback.catch === 'function') playback.catch(() => {});
      } catch (_) {}

      mover.classList.add('is-exploding');
      toggle.disabled = true;
      window.setTimeout(() => {
        mover.hidden = true;
        mover.classList.remove('is-exploding');
        toggle.textContent = 'Poner a Bocchi';
        toggle.setAttribute('aria-pressed', 'false');
        toggle.disabled = false;
      }, 560);
    } else {
      mover.hidden = false;
      toggle.textContent = 'Quitar a Bocchi';
      toggle.setAttribute('aria-pressed', 'true');
    }
  });

  // Posición inicial aleatoria dentro de los límites visibles de la ventana.
  const maxStartX = Math.max(0, window.innerWidth - mover.offsetWidth);
  const maxStartY = Math.max(0, window.innerHeight - mover.offsetHeight);
  let x = Math.random() * maxStartX;
  let y = Math.random() * maxStartY;
  let vx = 62;
  let vy = 47;
  let lastTime = 0;
  let hueIndex = 0;
  const hues = [0, 55, 115, 175, 225, 285, 330];

  function changeColor() {
    hueIndex = (hueIndex + 1) % hues.length;
    bocchi.style.setProperty('--bocchi-hue', hues[hueIndex] + 'deg');
  }

  function frame(time) {
    if (!document.hidden) {
      const width = mover.offsetWidth;
      const height = mover.offsetHeight;
      const maxX = Math.max(0, window.innerWidth - width);
      const maxY = Math.max(0, window.innerHeight - height);
      const delta = lastTime ? Math.min((time - lastTime) / 1000, 0.05) : 0;
      x += vx * delta;
      y += vy * delta;

      let collided = false;
      if (x <= 0) { x = 0; vx = Math.abs(vx); collided = true; }
      else if (x >= maxX) { x = maxX; vx = -Math.abs(vx); collided = true; }
      if (y <= 0) { y = 0; vy = Math.abs(vy); collided = true; }
      else if (y >= maxY) { y = maxY; vy = -Math.abs(vy); collided = true; }
      if (collided) changeColor();

      mover.style.left = x + 'px';
      mover.style.top = y + 'px';
    }
    lastTime = time;
    window.requestAnimationFrame(frame);
  }

  window.addEventListener('resize', () => {
    x = Math.min(x, Math.max(0, window.innerWidth - mover.offsetWidth));
    y = Math.min(y, Math.max(0, window.innerHeight - mover.offsetHeight));
  });
  window.requestAnimationFrame(frame);
})();


(() => {
  const panels = [...document.querySelectorAll('main > .page-panel')];
  const tabs = [...document.querySelectorAll('.sidebar-nav a')];
  const validIds = new Set(panels.map(panel => panel.id));

  const sidebar = document.getElementById('site-sidebar');
  const menuToggle = document.getElementById('menu-toggle');
  const backdrop = document.getElementById('sidebar-backdrop');
  const closeButton = document.getElementById('sidebar-close');

  function openSidebar() {
    // El estilo inline importante evita que las reglas antiguas del header fuercen el menú visible.
    sidebar.hidden = false;
    backdrop.hidden = false;
    sidebar.style.setProperty('display', 'flex', 'important');
    backdrop.style.setProperty('display', 'block', 'important');
    sidebar.setAttribute('aria-hidden', 'false');
    menuToggle.setAttribute('aria-expanded', 'true');
    menuToggle.setAttribute('aria-label', 'Cerrar menú de navegación');
    menuToggle.style.setProperty('display', 'none', 'important');
    document.body.classList.add('sidebar-open');
  }
  function closeSidebar() {
    if (!sidebar) return;
    sidebar.hidden = true;
    backdrop.hidden = true;
    sidebar.style.setProperty('display', 'none', 'important');
    backdrop.style.setProperty('display', 'none', 'important');
    sidebar.setAttribute('aria-hidden', 'true');
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', 'Abrir menú de navegación');
    menuToggle.style.setProperty('display', 'grid', 'important');
    document.body.classList.remove('sidebar-open');
  }
  menuToggle?.addEventListener('click', () => {
    if (sidebar.hidden || sidebar.style.display === 'none') openSidebar();
    else closeSidebar();
  });
  closeButton?.addEventListener('click', closeSidebar);
  backdrop?.addEventListener('click', closeSidebar);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeSidebar();
  });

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
    window.scrollTo(0, 0);
    if (id === 'galeria') loadSociableKitFeed();
    if (id === 'anime') loadAnimeWidget();
    if (id === 'streams') { loadTwitchCalendar(); loadTwitchGames(); }
    if (id === 'juegos') { loadTwitchGames(); loadSteamGames(); }
    if (id === 'canales') loadYouTubeStats();
  }

  // Efecto de clic al cambiar de pestaña (también funciona al tocar en móvil).
  const tabClickSound = new Audio('assets/a%20gura.mp3');
  tabClickSound.preload = 'auto';
  tabClickSound.volume = 0.3;

  document.addEventListener('click', event => {
    const link = event.target.closest('.sidebar-nav a[href^="#"]');
    if (link && validIds.has(link.getAttribute('href').slice(1))) {
      // Mini Gura decorativa: no intercepta clics ni modifica el tamaño de la pestaña.
      const gura = document.createElement('img');
      gura.src = 'assets/guraicon.png';
      gura.alt = '';
      gura.setAttribute('aria-hidden', 'true');
      gura.className = 'tab-gura-pop';
      link.appendChild(gura);
      gura.addEventListener('animationend', () => gura.remove(), { once: true });
      window.setTimeout(() => gura.remove(), 650);

      try {
        tabClickSound.currentTime = 0;
        const playback = tabClickSound.play();
        if (playback && typeof playback.catch === 'function') playback.catch(() => {});
      } catch (_) {}
    }
  });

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
  // Conserva la sección seleccionada al recargar o abrir el enlace directamente.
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
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat(navigator.language || 'es-MX', {
      dateStyle: 'medium', timeStyle: 'short'
    }).format(date);
  };

  try {
    const fetchJson = async (path, fallback) => {
      try {
        const response = await fetch(path + '?cache=' + Date.now(), { cache: 'no-store' });
        return response.ok ? await response.json() : fallback;
      } catch { return fallback; }
    };
    const [historyPayload, checkPayload, rssPayload] = await Promise.all([
      fetchJson('data/mal-history.json', { entries: [] }),
      fetchJson('data/mal-check.json', {}),
      fetchJson('data/mal-rss.json', { feeds: {}, checkedAt: null })
    ]);

    const rssItems = Object.entries(rssPayload.feeds || {})
      .filter(([feedKey]) => feedKey === 'rw' || feedKey === 'rm')
      .flatMap(([feedKey, feed]) => (Array.isArray(feed.items) ? feed.items : []).map(item => ({
        ...item,
        feedKey,
        feedTitle: feed.title || ('MyAnimeList · ' + (feed.type || 'RSS'))
      })))
      // No mostrar listas pendientes: Plan to Watch (anime) ni Plan to Read (manga).
      .filter(item => !/^\s*Plan to (?:Watch|Read)\b/i.test(item.description || ''))
      .sort((a, b) => (Date.parse(b.published || '') || 0) - (Date.parse(a.published || '') || 0))
      .slice(0, 12);

    const malResource = item => {
      const match = String(item.link || item.url || '').match(/myanimelist\.net\/(anime|manga)\/(\d+)/i);
      return match ? { kind: match[1].toLowerCase(), id: match[2] } : null;
    };
    const rssRecent = rssItems.map(item => {
      const title = item.title || item.description || 'Actividad de MyAnimeList';
      const url = safeMalLink(item.link || profileUrl);
      const image = safeMalImage(item.image || '');
      const resource = malResource(item);
      const dateText = item.published ? (localDateTime(item.published) || item.published) : 'Fecha no disponible';
      const description = item.description && item.description !== title ? item.description : '';
      const imageTag = image
        ? '<img class="anime-update-image" src="' + image + '" alt="" loading="lazy" referrerpolicy="no-referrer">'
        : '<span class="anime-update-placeholder"' + (resource ? ' data-mal-kind="' + resource.kind + '" data-mal-id="' + resource.id + '"' : '') + ' aria-hidden="true"></span>';
      return '<article class="anime-update">' + imageTag + '<div class="anime-update-info"><small class="anime-update-source">' + safe(item.feedTitle) + '</small><a href="' + url + '" target="_blank" rel="noopener noreferrer">' + safe(title) + '</a>' + (description ? '<small class="anime-update-description">' + safe(description) + '</small>' : '') + '<small class="anime-update-time">' + safe(dateText) + '</small></div></article>';
    }).join('');

    const historyEntries = (Array.isArray(historyPayload.entries) ? historyPayload.entries : []).slice(0, 10).map(item => {
      const entry = item.entry || item;
      const title = entry.name || entry.title || item.title || 'Anime';
      const url = safeMalLink(entry.url || item.url);
      const episodeText = item.episode ? ' - ep. ' + safe(item.episode) : '';
      const dateText = localDateTime(item.date) || 'Fecha no disponible';
      return '<article class="anime-history-update"><div class="anime-history-line"><a href="' + url + '" target="_blank" rel="noopener noreferrer">' + safe(title + episodeText) + '</a><time class="anime-history-time">' + safe(dateText) + '</time></div></article>';
    }).join('');

    const lastCheckedAt = checkPayload.checkedAt ? localDateTime(checkPayload.checkedAt) : (rssPayload.checkedAt ? localDateTime(rssPayload.checkedAt) : '');
    const rssFetchedAt = rssPayload.checkedAt ? localDateTime(rssPayload.checkedAt) : '';
    const historyFetchedAt = historyPayload.fetchedAt ? localDateTime(historyPayload.fetchedAt) : '';
    const syncBanner = '<div class="anime-sync-banner"><span><strong>Última comprobación:</strong> ' + safe(lastCheckedAt || 'Pendiente') + '</span><span><strong>RSS:</strong> ' + safe(rssFetchedAt || 'Sin fecha') + '</span><span><strong>Historial:</strong> ' + safe(historyFetchedAt || 'Sin fecha') + '</span></div>';

    container.innerHTML =
      syncBanner +
      '<div class="anime-widget-heading"><h3>Actividad reciente · RSS</h3><span>Últimas actualizaciones de mis listas</span></div>' +
      (rssRecent ? '<div class="anime-updates">' + rssRecent + '</div>' : '<p class="anime-empty">No hay actividad RSS reciente para mostrar.</p>') +
      '<div class="anime-widget-foot"><span>Actividad obtenida de los feeds públicos de MyAnimeList.</span><a href="' + profileUrl + '" target="_blank" rel="noopener noreferrer">Abrir perfil en MAL ↗</a></div>' +
      '<div class="anime-widget-heading anime-history-heading"><h3>Historial de episodios</h3><span>Últimos 10 registros</span></div>' +
      (historyEntries ? '<div class="anime-updates">' + historyEntries + '</div>' : '<p class="anime-empty">Todavía no hay registros de episodios disponibles para mostrar.</p>') +
      '<div class="anime-widget-foot"><span>' + safe(historyFetchedAt ? 'Historial sincronizado: ' + historyFetchedAt : 'Historial de episodios') + '</span><a href="https://myanimelist.net/history/NekoLiveVT/anime" target="_blank" rel="noopener noreferrer">Ver historial completo ↗</a></div>';

    // El RSS de MAL ya no incluye imágenes: recuperarlas por ID desde Jikan.
    const thumbnailNodes = [...container.querySelectorAll('.anime-update-placeholder[data-mal-id]')];
    const resources = [...new Map(thumbnailNodes.map(node => [node.dataset.malKind + '/' + node.dataset.malId, {
      kind: node.dataset.malKind, id: node.dataset.malId
    }])).values()];
    for (let i = 0; i < resources.length; i++) {
      const resource = resources[i];
      try {
        if (i > 0) await new Promise(resolve => setTimeout(resolve, 400));
        const response = await fetch('https://api.jikan.moe/v4/' + resource.kind + '/' + resource.id, { cache: 'force-cache' });
        if (!response.ok) continue;
        const payload = await response.json();
        const imageUrl = payload?.data?.images?.webp?.large_image_url || payload?.data?.images?.jpg?.large_image_url || '';
        if (!/^https:\/\/cdn\.myanimelist\.net\//i.test(imageUrl)) continue;
        container.querySelectorAll('.anime-update-placeholder[data-mal-kind="' + resource.kind + '"][data-mal-id="' + resource.id + '"]').forEach(placeholder => {
          const image = document.createElement('img');
          image.className = 'anime-update-image';
          image.alt = '';
          image.loading = 'lazy';
          image.referrerPolicy = 'no-referrer';
          image.src = imageUrl;
          placeholder.replaceWith(image);
        });
      } catch { /* Mantener el recuadro de reserva si la API no responde. */ }
    }
  } catch (error) {
    animeWidgetLoaded = false;
    container.innerHTML = '<p class="anime-error">No se pudo cargar el RSS o el historial en este momento. Puedes consultar tu actividad directamente en <a href="https://myanimelist.net/profile/NekoLiveVT" target="_blank" rel="noopener noreferrer">MyAnimeList ↗</a>.</p>';
  }
}

let twitchCalendarLoaded = false;
let twitchCalendarEntries = [];
let twitchCalendarMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let twitchCalendarSelectedDate = '';

function loadTwitchCalendar(force = false) {
  const root = document.getElementById('streams');
  if (!root || (twitchCalendarLoaded && !force)) return;
  twitchCalendarLoaded = true;
  const safe = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const number = value => new Intl.NumberFormat('es-MX', {maximumFractionDigits:1}).format(value);
  const durationText = seconds => { const n=Math.max(0,Math.floor(Number(seconds)||0)),h=Math.floor(n/3600),m=Math.floor((n%3600)/60); return h?h+' h '+m+' min':m+' min'; };
  const dateKey = value => { const d=new Date(value); return Number.isNaN(d.getTime())?'':[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'); };
  const timeText = value => { const d=new Date(value); return Number.isNaN(d.getTime())?'—':new Intl.DateTimeFormat('es-MX',{hour:'2-digit',minute:'2-digit'}).format(d); };
  const monthName = value => new Intl.DateTimeFormat('es-MX',{month:'long',year:'numeric'}).format(value);
  const summary=document.getElementById('twitch-calendar-summary'), title=document.getElementById('twitch-calendar-month'), days=document.getElementById('twitch-calendar-days'), details=document.getElementById('twitch-calendar-details'), updated=document.getElementById('twitch-calendar-updated');

  function renderSummary(){
    const y=twitchCalendarMonth.getFullYear(),m=twitchCalendarMonth.getMonth();
    const monthly=twitchCalendarEntries.filter(x=>{const d=new Date(x.createdAt);return d.getFullYear()===y&&d.getMonth()===m;});
    const yearly=twitchCalendarEntries.filter(x=>new Date(x.createdAt).getFullYear()===y);
    const sum=a=>a.reduce((n,x)=>n+(Number(x.durationSeconds)||0),0);
    summary.innerHTML='<article class="twitch-calendar-stat"><small>HORAS ESTE MES</small><strong>'+number(sum(monthly)/3600)+'</strong></article><article class="twitch-calendar-stat"><small>STREAMS ESTE MES</small><strong>'+monthly.length+'</strong></article><article class="twitch-calendar-stat"><small>HORAS ESTE AÑO</small><strong>'+number(sum(yearly)/3600)+'</strong></article>';
  }
  function renderDetails(key){
    twitchCalendarSelectedDate=key;
    const items=twitchCalendarEntries.filter(x=>dateKey(x.createdAt)===key).sort((a,b)=>new Date(a.createdAt)-new Date(b.createdAt));
    const heading=key?new Intl.DateTimeFormat('es-MX',{dateStyle:'full'}).format(new Date(key+'T12:00:00')):'Registros del día';
    details.innerHTML='<div class="twitch-calendar-details-heading"><h3>'+safe(heading)+'</h3><span>'+items.length+(items.length===1?' transmisión':' transmisiones')+'</span></div>'+(items.length?'<div class="twitch-stream-list">'+items.map(item=>{
      const link=/^https:\/\/www\.twitch\.tv\/videos\//.test(item.url||'')?item.url:'';
      return '<article class="twitch-stream-card"><div class="twitch-stream-card-top"><div><h4>'+safe(item.title||'Transmisión de Twitch')+'</h4>'+(item.gameName?'<small>'+safe(item.gameName)+'</small>':'')+'</div><strong>'+durationText(item.durationSeconds)+'</strong></div><div class="twitch-stream-times"><span>Inicio <b>'+timeText(item.createdAt)+'</b></span><span>Final <b>'+timeText(item.endedAt)+'</b></span></div>'+(link?'<a href="'+safe(link)+'" target="_blank" rel="noopener noreferrer">Ver VOD ↗</a>':'<span class="twitch-stream-no-vod">VOD no disponible</span>')+'</article>';
    }).join('')+'</div>':'<p class="twitch-calendar-empty">No hay transmisiones registradas para este día.</p>');
  }
  function renderStartPattern(){
    const panel=document.getElementById('twitch-start-pattern');
    if(!panel)return;
    const starts=twitchCalendarEntries.map(x=>new Date(x.createdAt)).filter(d=>!Number.isNaN(d.getTime()));
    if(!starts.length){
      panel.innerHTML='<div class="twitch-start-pattern-heading"><h3>¿A qué hora suelo iniciar stream?</h3></div><p class="twitch-calendar-empty">Aún no hay suficientes registros para calcular una tendencia.</p>';
      return;
    }
    const totalMinutes=starts.reduce((sum,d)=>sum+d.getHours()*60+d.getMinutes(),0);
    const average=Math.round(totalMinutes/starts.length);
    const averageText=String(Math.floor(average/60)).padStart(2,'0')+':'+String(average%60).padStart(2,'0');
    const hours=Array(24).fill(0),weekdays=Array(7).fill(0);
    starts.forEach(d=>{hours[d.getHours()]++;weekdays[d.getDay()]++;});
    const peakHours=hours.map((n,i)=>n===Math.max(...hours)?i:-1).filter(i=>i>=0);
    const dayNames=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
    const peakDays=weekdays.map((n,i)=>n===Math.max(...weekdays)?i:-1).filter(i=>i>=0);
    const hourText=peakHours.map(h=>String(h).padStart(2,'0')+':00–'+String(h).padStart(2,'0')+':59').join(' / ');
    const dayText=peakDays.map(d=>dayNames[d].charAt(0).toUpperCase()+dayNames[d].slice(1)).join(', ');
    panel.innerHTML='<div class="twitch-start-pattern-heading"><h3>¿A qué hora suelo iniciar stream?</h3><p>Estadísticas basadas en los registros disponibles.</p></div><div class="twitch-start-pattern-grid"><article class="twitch-start-pattern-stat"><small>HORA PROMEDIO DE INICIO</small><strong>'+averageText+'</strong></article><article class="twitch-start-pattern-stat"><small>FRANJA MÁS FRECUENTE</small><strong>'+hourText+'</strong></article><article class="twitch-start-pattern-stat"><small>DÍA MÁS FRECUENTE</small><strong>'+dayText+'</strong></article></div><p class="twitch-start-pattern-note">Calculado con '+starts.length+' transmisiones registradas. Los horarios se muestran según la hora local de quien visita la página; la tendencia mejorará conforme se acumulen más streams.</p>';
  }

  function renderVodStats(){
    const panel=document.getElementById('twitch-vod-stats');
    if(!panel)return;
    const withViews=twitchCalendarEntries.filter(x=>Number.isFinite(Number(x.viewCount))&&Number(x.viewCount)>0);
    if(!withViews.length){
      panel.innerHTML='<div class="twitch-start-pattern-heading"><h3>Estadísticas de mis directos</h3><p>Datos calculados a partir de las reproducciones de los VOD disponibles.</p></div><p class="twitch-calendar-empty">Las estadísticas de vistas aparecerán después de la próxima sincronización de Twitch.</p>';
      return;
    }
    const total=withViews.reduce((sum,x)=>sum+Number(x.viewCount),0);
    const top=[...withViews].sort((a,b)=>Number(b.viewCount)-Number(a.viewCount))[0];
    const average=Math.round(total/withViews.length);
    const topTitle=safe(top.title||'VOD');
    const topViews=number(top.viewCount)+' vistas';
    panel.innerHTML='<div class="twitch-start-pattern-heading"><h3>Estadísticas de mis directos</h3><p>Datos calculados a partir de las reproducciones de los VOD disponibles.</p></div><div class="twitch-start-pattern-grid"><article class="twitch-start-pattern-stat"><small>VISTAS ACUMULADAS EN VODS</small><strong>'+number(total)+'</strong></article><article class="twitch-start-pattern-stat"><small>VOD MÁS VISTO</small><strong>'+topViews+'</strong><p class="twitch-vod-top-title">'+topTitle+'</p></article><article class="twitch-start-pattern-stat"><small>PROMEDIO DE VISTAS POR VOD</small><strong>'+number(average)+'</strong></article></div><p class="twitch-start-pattern-note">Calculado con '+withViews.length+' VOD'+(withViews.length===1?'':'s')+' que tienen datos de vistas. No representa espectadores simultáneos.</p>';
  }
  function renderMonth(){
    title.textContent=monthName(twitchCalendarMonth);
    const y=twitchCalendarMonth.getFullYear(),m=twitchCalendarMonth.getMonth(),offset=(new Date(y,m,1).getDay()+6)%7,count=new Date(y,m+1,0).getDate(),grouped=new Map();
    twitchCalendarEntries.forEach(x=>{const k=dateKey(x.createdAt);if(k)grouped.set(k,(grouped.get(k)||0)+1);});
    let out='';for(let i=0;i<offset;i++)out+='<span class="twitch-calendar-blank" aria-hidden="true"></span>';
    for(let day=1;day<=count;day++){const k=[y,String(m+1).padStart(2,'0'),String(day).padStart(2,'0')].join('-'),n=grouped.get(k)||0;out+='<button type="button" class="twitch-calendar-day'+(n?' has-stream':'')+(twitchCalendarSelectedDate===k?' is-selected':'')+'" data-date="'+k+'" aria-label="'+day+(n?', '+n+' transmisiones':'')+'">'+day+(n?'<i>'+n+'</i>':'')+'</button>';}
    days.innerHTML=out;days.querySelectorAll('button[data-date]').forEach(b=>b.addEventListener('click',()=>{renderDetails(b.dataset.date);renderMonth();}));renderSummary();
  }
  document.getElementById('twitch-calendar-prev').onclick=()=>{twitchCalendarMonth=new Date(twitchCalendarMonth.getFullYear(),twitchCalendarMonth.getMonth()-1,1);renderMonth();if(twitchCalendarSelectedDate)renderDetails(twitchCalendarSelectedDate);};
  document.getElementById('twitch-calendar-next').onclick=()=>{twitchCalendarMonth=new Date(twitchCalendarMonth.getFullYear(),twitchCalendarMonth.getMonth()+1,1);renderMonth();if(twitchCalendarSelectedDate)renderDetails(twitchCalendarSelectedDate);};
  fetch('data/twitch-streams.json?cache='+Date.now(),{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error('No se encontró el JSON');return r.json();}).then(payload=>{
    twitchCalendarEntries=Array.isArray(payload.streams)?payload.streams:[];
    const stamp=payload.fetchedAt?new Date(payload.fetchedAt):null;
    updated.textContent=stamp&&!Number.isNaN(stamp.getTime())?'Última sincronización: '+new Intl.DateTimeFormat('es-MX',{dateStyle:'medium',timeStyle:'short'}).format(stamp):'';
    renderMonth();renderStartPattern();renderVodStats();const today=dateKey(new Date());renderDetails(twitchCalendarEntries.some(x=>dateKey(x.createdAt)===today)?today:'');
  }).catch(()=>{
    twitchCalendarLoaded=false;title.textContent='Calendario no disponible';days.innerHTML='';
    details.innerHTML='<div class="twitch-calendar-details-heading"><h3>Registros del día</h3></div><p class="twitch-calendar-empty">Todavía no se han podido cargar los registros.</p>';
    summary.innerHTML='<article class="twitch-calendar-stat"><small>HORAS ESTE MES</small><strong>—</strong></article><article class="twitch-calendar-stat"><small>STREAMS ESTE MES</small><strong>—</strong></article><article class="twitch-calendar-stat"><small>HORAS ESTE AÑO</small><strong>—</strong></article>';
    const pattern=document.getElementById('twitch-start-pattern');if(pattern)pattern.innerHTML='<p class="twitch-calendar-empty">No se pudo calcular la tendencia por ahora.</p>';
  });
}



/* Historial de juegos y categorías detectadas en Twitch */
let twitchGamesLoaded = false;
async function loadTwitchGames() {
  const root = document.getElementById('streams');
  if (!root || twitchGamesLoaded) return;
  twitchGamesLoaded = true;
  const summary = document.getElementById('twitch-games-summary');
  const historyBox = document.getElementById('twitch-games-history');
  const listBox = document.getElementById('twitch-games-list');
  const note = document.getElementById('twitch-games-note');
  const safe = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const number = value => new Intl.NumberFormat('es-MX',{maximumFractionDigits:1}).format(value);
  const durationText = seconds => { const n=Math.max(0,Math.round(Number(seconds)||0)),h=Math.floor(n/3600),m=Math.floor((n%3600)/60); return h?h+' h '+m+' min':m+' min'; };
  try {
    const response = await fetch('data/twitch-games.json?cache='+Date.now(),{cache:'no-store'});
    if (!response.ok) throw new Error('No se encontró el historial de juegos.');
    const data = await response.json();
    const streams = Array.isArray(data.streams)?data.streams:[];
    const totals = new Map();
    streams.forEach(stream => {
      (Array.isArray(stream.categoryTotals)?stream.categoryTotals:[]).forEach(item => {
        const name=String(item.name||'').trim(),seconds=Math.max(0,Number(item.seconds)||0);
        if(name&&seconds){const old=totals.get(name)||{seconds:0,estimated:true,count:0};old.seconds+=seconds;old.count+=1;old.estimated=old.estimated&&Boolean(item.estimated);totals.set(name,old);}
      });
    });
    (Array.isArray(data.archiveCategories)?data.archiveCategories:[]).forEach(item=>{const name=String(item.name||'').trim(),count=Math.max(0,Number(item.streams)||0);if(name&&count){const old=totals.get(name)||{seconds:0,estimated:true,count:0};old.count+=count;old.estimated=old.estimated&&Boolean(item.estimated);totals.set(name,old);}});
    const sorted=[...totals.entries()].sort((a,b)=>b[1].seconds-a[1].seconds||b[1].count-a[1].count);
    const totalSeconds=sorted.reduce((sum,item)=>sum+item[1].seconds,0);
    const top=sorted[0];
    if(summary) summary.innerHTML=[
      ['HORAS REGISTRADAS',number(totalSeconds/3600)],
      ['JUEGOS Y CATEGORÍAS',String(sorted.length)],
      ['MÁS JUGADO',top?safe(top[0]):'—']
    ].map(([label,value])=>'<article class="twitch-games-stat"><small>'+label+'</small><strong>'+value+'</strong></article>').join('');
    const recent=[...streams].sort((a,b)=>new Date(b.startedAt||0)-new Date(a.startedAt||0)).slice(0,30);
    historyBox.innerHTML='<h3>Historial de transmisiones</h3>'+(recent.length?'<div class="twitch-games-history-list">'+recent.map(stream=>{
      const categories=(stream.categoryTotals||[]).slice().sort((a,b)=>(b.seconds||0)-(a.seconds||0));
      const categoryText=categories.length?categories.map(x=>safe(x.name)+(x.estimated?' <em>aprox.</em>':'')+' · '+durationText(x.seconds)).join(' / '):'Categoría pendiente de identificar';
      const date=new Date(stream.startedAt||0);
      const dateText=Number.isNaN(date.getTime())?'Fecha no disponible':new Intl.DateTimeFormat('es-MX',{dateStyle:'medium'}).format(date);
      const url=/^https:\/\/www\.twitch\.tv\/videos\//.test(stream.url||'')?stream.url:'';
      return '<article class="twitch-games-history-row"><div><strong>'+safe(stream.title||'Transmisión de Twitch')+'</strong><small>'+safe(dateText)+'</small><p>'+categoryText+'</p></div>'+(url?'<a href="'+safe(url)+'" target="_blank" rel="noopener noreferrer">VOD ↗</a>':'')+'</article>';
    }).join('')+'</div>':'<p class="twitch-calendar-empty">Todavía no hay transmisiones registradas.</p>');
    listBox.innerHTML='<h3>Todos los juegos y categorías</h3>'+(sorted.length?'<div class="twitch-games-ranking">'+sorted.map(([name,item],i)=>'<article class="twitch-games-ranking-row"><span class="twitch-games-rank">'+(i+1)+'</span><div><strong>'+safe(name)+(item.estimated?' <em>aproximado</em>':'')+'</strong><div class="twitch-games-track"><span style="width:'+Math.max(1,item.seconds/Math.max(1,sorted[0][1].seconds)*100)+'%"></span></div></div><b>'+(item.seconds?durationText(item.seconds)+(item.count?' · '+item.count+' VODs':''):item.count+' VODs · tiempo no disponible')+'</b></article>').join('')+'</div>':'<p class="twitch-calendar-empty">Las estadísticas aparecerán cuando se registren categorías.</p>');
    note.textContent='Las transmisiones anteriores al nuevo registro se estiman a partir del título de sus VOD. Desde ahora, Twitch guarda la categoría detectada durante cada directo; el tiempo puede tener un margen de unos minutos por el intervalo de sincronización.';
  } catch(error) {
    twitchGamesLoaded=false;
    if(summary) summary.innerHTML='<article class="twitch-games-stat"><small>ESTADÍSTICAS</small><strong>—</strong></article>';
    historyBox.innerHTML='<h3>Historial de transmisiones</h3><p class="twitch-calendar-empty">El historial aparecerá después de la primera sincronización.</p>';
    listBox.innerHTML='<h3>Todos los juegos y categorías</h3><p class="twitch-calendar-empty">Todavía no hay datos disponibles.</p>';
  }
}

/* Estadísticas públicas de los cuatro canales de YouTube */
let youtubeStatsLoaded = false;
async function loadYouTubeStats() {
  const root = document.getElementById('youtube-stats');
  if (!root || youtubeStatsLoaded) return;
  youtubeStatsLoaded = true;
  const number = value => value == null ? '—' : new Intl.NumberFormat('es-MX').format(value);
  const safe = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const summary = document.getElementById('youtube-stats-summary');
  const channelsBox = document.getElementById('youtube-stats-channels');
  const historyBox = document.getElementById('youtube-history');
  const updated = document.getElementById('youtube-stats-updated');
  try {
    const response = await fetch('data/youtube-stats.json?cache=' + Date.now(), {cache:'no-store'});
    if (!response.ok) throw new Error('No se encontró el archivo de estadísticas.');
    const data = await response.json();
    if (!data.totals || !Array.isArray(data.channels) || !data.channels.length) throw new Error('Aún no hay datos guardados.');
    const history = Array.isArray(data.history) ? data.history : [];
    const latest = history.length ? history[history.length - 1] : null;
    const previous = history.length > 1 ? history[history.length - 2] : null;
    const delta = key => latest && previous ? Number(latest.totals?.[key] || 0) - Number(previous.totals?.[key] || 0) : null;
    const gain = value => value == null ? 'Sin base previa' : (value > 0 ? '+' : '') + number(value);
    summary.innerHTML = [
      ['VISTAS TOTALES',number(data.totals.views)],
      ['SUSCRIPTORES TOTALES',number(data.totals.subscribers)],
      ['VIDEOS PÚBLICOS',number(data.totals.videos)],
      ['VISTAS GANADAS HOY',gain(delta('views'))],
      ['SUBS GANADOS HOY',gain(delta('subscribers'))]
    ].map(([label,value])=>'<article class="youtube-stat"><small>'+label+'</small><strong>'+value+'</strong></article>').join('');
    channelsBox.innerHTML = data.channels.map(channel => {
      const old = previous?.channels?.find(x=>x.id===channel.id);
      const viewsDelta = old ? Number(channel.views||0)-Number(old.views||0) : null;
      const subsDelta = old && channel.subscribers!=null && old.subscribers!=null ? Number(channel.subscribers)-Number(old.subscribers) : null;
      const avatarIds = {'UCNksY1LyJ4ntepqUY5Xw-IQ':'UCNksY1LyJ4ntepqUY5Xw-IQ','UC9g-XYbnYCXE0tQV_qASubA':'UC9g-XYbnYCXE0tQV_qASubA','UCGaDzCRN4rH_X0FVWc4FCOg':'UCGaDzCRN4rH_X0FVWc4FCOg','UCIochNvlA8fFQqcEVkecX0g':'UCIochNvlA8fFQqcEVkecX0g'};
      const avatar = 'https://unavatar.io/youtube/' + (avatarIds[channel.id] || channel.id);
      const descriptions = {
        'UCNksY1LyJ4ntepqUY5Xw-IQ':'Directos, reacciones y videos de la comunidad.',
        'UC9g-XYbnYCXE0tQV_qASubA':'Noticias, temas y acontecimientos del mundo VTuber.',
        'UCGaDzCRN4rH_X0FVWc4FCOg':'Videos largos, gameplays y momentos para volver a ver.',
        'UCIochNvlA8fFQqcEVkecX0g':'Un espacio dedicado al contenido ASMR.'
      };
      return '<a class="youtube-channel-stat" href="'+safe(channel.url)+'" target="_blank" rel="noopener noreferrer" aria-label="Visitar '+safe(channel.name)+' en YouTube"><div class="youtube-channel-stat-top"><div class="youtube-channel-stat-identity"><img class="youtube-channel-avatar" src="'+safe(avatar)+'" alt="" loading="lazy" referrerpolicy="no-referrer"><h4>'+safe(channel.name)+'</h4></div><span class="youtube-channel-stat-link">Visitar canal ↗</span></div><p class="youtube-channel-stat-description">'+(descriptions[channel.id] || 'Visita este canal de NekoliveVT en YouTube.')+'</p><div class="youtube-channel-stat-values"><div><small>VISTAS</small><strong>'+number(channel.views)+'</strong><em>Hoy: '+gain(viewsDelta)+'</em></div><div><small>SUSCRIPTORES</small><strong>'+number(channel.subscribers)+'</strong><em>Hoy: '+gain(subsDelta)+'</em></div><div><small>VIDEOS</small><strong>'+number(channel.videos)+'</strong></div></div></a>';
    }).join('');
    const rows = history.slice(-30).reverse();
    if (rows.length) {
      const max = Math.max(1,...rows.map(x=>Number(x.totals?.views||0)));
      historyBox.innerHTML = '<div class="youtube-history-heading"><h4>Historial de crecimiento</h4><p>Últimos '+rows.length+' días guardados · vistas totales acumuladas.</p></div><div class="youtube-history-list">'+rows.map((item,i)=>'<div class="youtube-history-row"><time>'+safe(item.date)+'</time><div class="youtube-history-track"><span style="width:'+Math.max(1,Number(item.totals?.views||0)/max*100)+'%"></span></div><strong>'+number(item.totals?.views)+'</strong><small>'+(i<rows.length-1?'':'Último registro')+'</small></div>').join('')+'</div>';
    } else {
      historyBox.innerHTML = '<div class="youtube-history-heading"><h4>Historial de crecimiento</h4><p>El historial comenzará con la primera captura diaria.</p></div>';
    }
    const stamp = data.updatedAt ? new Date(data.updatedAt) : null;
    updated.textContent = stamp && !Number.isNaN(stamp.getTime()) ? 'Última actualización: '+new Intl.DateTimeFormat('es-MX',{dateStyle:'medium',timeStyle:'short'}).format(stamp)+'' : '';
  } catch (error) {
    youtubeStatsLoaded = false;
    summary.innerHTML = '<article class="youtube-stat"><small>ESTADÍSTICAS</small><strong>—</strong></article>';
    channelsBox.innerHTML = '<p class="youtube-stats-empty">Todavía no hay estadísticas. La primera captura aparecerá cuando se configure la clave de YouTube y se ejecute la sincronización.</p>';
    historyBox.innerHTML = '<div class="youtube-history-heading"><h4>Historial de crecimiento</h4><p>Los registros diarios aparecerán aquí.</p></div>';
    updated.textContent = 'Pendiente de configuración';
  }
}


// Estado en vivo de Twitch y YouTube (se consulta el JSON público cada minuto).
(() => {
  const root = document.getElementById('live-status');
  if (!root) return;
  const safe = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const validUrl = (value, fallback) => {
    try { const url = new URL(value || fallback); return url.protocol === 'https:' ? url.href : fallback; }
    catch { return fallback; }
  };
  async function refresh() {
    try {
      const response = await fetch('data/live-status.json?cache=' + Date.now(), {cache:'no-store'});
      if (!response.ok) throw new Error('Estado no disponible');
      const data = await response.json();
      const fetchedAt = new Date(data.fetchedAt || 0);
      if (Number.isNaN(fetchedAt.getTime()) || Date.now() - fetchedAt.getTime() > 20 * 60 * 1000) {
        root.hidden = true; root.innerHTML = ''; return;
      }
      const twitch = data.twitch?.isLive ? data.twitch : null;
      const youtube = data.youtube?.isLive ? data.youtube : null;
      const live = [];
      if (twitch) live.push({name:'Twitch',title:twitch.title || 'Directo en Twitch',url:'https://www.twitch.tv/nekolivevt',className:'live-platform-twitch'});
      if (youtube) live.push({name:'YouTube',title:youtube.title || 'Directo en Nekolive Akuma',url:validUrl(youtube.url,'https://www.youtube.com/@nekolivevt/live'),className:'live-platform-youtube'});
      if (!live.length) { root.hidden = true; root.innerHTML = ''; return; }
      root.innerHTML = '<div class="live-status-top"><span class="live-status-dot"></span><strong>¡ESTOY EN VIVO!</strong><span class="live-status-now">AHORA</span></div>' +
        '<div class="live-status-platforms">' + live.map(item =>
          '<article class="live-status-platform ' + item.className + '"><div><small>EN DIRECTO POR ' + safe(item.name.toUpperCase()) + '</small><strong>' + safe(item.title) + '</strong></div><a href="' + safe(item.url) + '" target="_blank" rel="noopener noreferrer">Ver directo ↗</a></article>'
        ).join('') + '</div>';
      root.hidden = false;
    } catch {
      // Si la sincronización falla, no se muestra un estado posiblemente desactualizado.
      root.hidden = true; root.innerHTML = '';
    }
  }
  refresh();
  window.setInterval(refresh, 60 * 1000);
})();


// Copiar el enlace público de la página
(() => {
  const button = document.getElementById('copy-page-link');
  if (!button) return;

  const originalLabel = '↗ Copiar enlace';
  const copiedLabel = '✓ Enlace copiado';

  async function copyPageLink() {
    const pageUrl = window.location.origin + window.location.pathname;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(pageUrl);
      } else {
        const field = document.createElement('textarea');
        field.value = pageUrl;
        field.setAttribute('readonly', '');
        field.style.position = 'fixed';
        field.style.opacity = '0';
        document.body.appendChild(field);
        field.select();
        const copied = document.execCommand('copy');
        field.remove();
        if (!copied) throw new Error('No se pudo copiar el enlace.');
      }
      button.textContent = copiedLabel;
      button.classList.add('is-copied');
      button.setAttribute('aria-label', 'Enlace copiado al portapapeles');
      window.setTimeout(() => {
        button.textContent = originalLabel;
        button.classList.remove('is-copied');
        button.setAttribute('aria-label', originalLabel);
      }, 2200);
    } catch (error) {
      button.textContent = 'No se pudo copiar';
      window.setTimeout(() => { button.textContent = originalLabel; }, 2200);
    }
  }

  button.addEventListener('click', copyPageLink);
})();


/* El botón flotante devuelve el documento completo al inicio */
document.querySelector('.back-to-top')?.addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: 'smooth' });
});


/* Biblioteca de Steam y horas jugadas */
let steamGamesLoaded = false;
async function loadSteamGames() {
  const summary = document.getElementById('steam-games-summary');
  const list = document.getElementById('steam-games-list');
  const updated = document.getElementById('steam-games-updated');
  if (!summary || !list || steamGamesLoaded) return;
  steamGamesLoaded = true;
  const safe = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const number = value => new Intl.NumberFormat('es-MX',{maximumFractionDigits:1}).format(value);
  const hours = minutes => number((Number(minutes)||0)/60)+' h';
  try {
    const response = await fetch('data/steam-games.json?cache='+Date.now(),{cache:'no-store'});
    if (!response.ok) throw new Error('No se encontró el archivo de Steam.');
    const data = await response.json();
    const games = Array.isArray(data.games) ? data.games : [];
    const totalMinutes = Number(data.totalPlaytimeMinutes)||games.reduce((sum,game)=>sum+(Number(game.playtimeForever)||0),0);
    const top = games[0];
    summary.innerHTML = [
      ['JUEGOS REGISTRADOS',number(games.length)],
      ['HORAS TOTALES',hours(totalMinutes)],
      ['MÁS JUGADO',top?safe(top.name):'—']
    ].map(([label,value])=>'<article><small>'+label+'</small><strong>'+value+'</strong></article>').join('');
    list.innerHTML = games.length ? '<div class="steam-games-ranking">'+games.map((game,index)=>{
      const minutes=Number(game.playtimeForever)||0;
      const recent=Number(game.playtimeTwoWeeks)||0;
      const image=/^https:\/\/(?:cdn|shared)\.akamai\.steamstatic\.com\//.test(game.headerImage||'')?game.headerImage:'';
      return '<article class="steam-games-row">'+(image?'<img src="'+safe(image)+'" alt="" loading="lazy">':'<span class="steam-games-rank">'+(index+1)+'</span>')+'<div class="steam-games-info"><strong>'+safe(game.name||'Juego de Steam')+'</strong>'+(game.familyShared?'<small class="steam-family-badge">Biblioteca familiar</small>':'')+'<div class="steam-games-track"><span style="width:'+Math.max(1,minutes/Math.max(1,Number(top?.playtimeForever)||1)*100)+'%"></span></div><small>'+(recent?'Últimas 2 semanas: '+hours(recent):'Sin actividad reciente registrada')+'</small></div><b>'+hours(minutes)+'</b></article>';
    }).join('')+'</div>' : '<p class="twitch-calendar-empty">No hay juegos con tiempo registrado. Comprueba que los detalles de juegos de tu perfil de Steam sean públicos.</p>';
    const stamp=data.fetchedAt?new Date(data.fetchedAt):null;
    updated.textContent=stamp&&!Number.isNaN(stamp.getTime())?'Última sincronización: '+new Intl.DateTimeFormat('es-MX',{dateStyle:'medium',timeStyle:'short'}).format(stamp)+'':'';
  } catch(error) {
    steamGamesLoaded=false;
    summary.innerHTML='<article><small>BIBLIOTECA DE STEAM</small><strong>—</strong></article>';
    list.innerHTML='<p class="twitch-calendar-empty">No se pudieron cargar las horas jugadas. La sincronización necesita configurarse primero.</p>';
    updated.textContent='Pendiente de configuración.';
  }
}

document.getElementById('steam-friend-copy')?.addEventListener('click', async () => {
  const button = document.getElementById('steam-friend-copy');
  try {
    await navigator.clipboard.writeText('797991948');
    if (button) {
      button.textContent = '¡Copiado!';
      window.setTimeout(() => button.textContent = 'Copiar código', 1800);
    }
  } catch (error) {
    if (button) button.textContent = '797991948';
  }
});


/* Contador público: consulta el total público de GoatCounter mediante JSON. */
(() => {
  const target = document.getElementById('goatcounter-total');
  if (!target) return;

  target.textContent = 'Cargando…';
  target.classList.remove('site-visitor-count-error');

  fetch('https://nekolivevt.goatcounter.com/counter/TOTAL.json?cache=' + Date.now(), {
    method: 'GET',
    mode: 'cors',
    cache: 'no-store',
    headers: { 'Accept': 'application/json' }
  })
    .then(response => {
      if (!response.ok) throw new Error('GoatCounter respondió con HTTP ' + response.status);
      return response.json();
    })
    .then(data => {
      if (!data || data.count == null || data.count === '') {
        throw new Error('GoatCounter no devolvió el total.');
      }
      target.textContent = data.count;
      target.classList.add('site-visitor-count-value');
    })
    .catch(error => {
      console.error('No se pudo cargar el contador público de GoatCounter:', error);
      target.textContent = 'No disponible';
      target.classList.add('site-visitor-count-error');
    });
})();
