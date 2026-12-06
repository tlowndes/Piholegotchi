// Desk bar: draws the app's state onto a full-screen dashboard. Picks a layout from the screen's shape.
(function () {
  const DEMO = !window.pg || new URLSearchParams(location.search).has('demo');
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const bar = $('bar');
  let S = DEMO ? window.DEMO_STATE() : null;
  let forced = new URLSearchParams(location.search).get('layout');

  // ---------------------------------------------------------------- Muncher, as pixels
  const SPRITE = ['....XXXXX...', '..XXXXXXXXX.', '.XXXX.XXXXX.', '.XXXXXXXX...', 'XXXXXXX.....', 'XXXXX.......',
    'XXXXXXX.....', '.XXXXXXXX...', '.XXXXXXXXXX.', '..XXXXXXXXX.', '....XXXXX...'];
  $('muncher').innerHTML = SPRITE.flatMap((row, y) => [...row].map((c, x) => (c === 'X' ? `<rect x="${x}" y="${y}" width="1" height="1"/>` : ''))).join('')
    + [13, 16, 19].map((x, i) => `<rect class="crumb" data-i="${i}" x="${x}" y="5" width="1" height="1" fill="#a79fb0"/>`).join('');

  // ---------------------------------------------------------------- layout from the screen's shape
  function layout() {
    const w = innerWidth, h = innerHeight, r = w / h;
    const pick = ['wide', 'tall', 'compact'].includes(forced) ? forced
      : ['wide', 'tall', 'compact'].includes(S && S.barLayout) ? S.barLayout
        : r >= 3.2 ? 'wide' : r >= 2.2 ? 'tall' : 'compact';
    bar.className = `bar ${pick}`;
    // text scales with the screen: matches the mock-ups at 1920×480, 1920×720 and 1024×600
    const base = { wide: Math.min(h / 28, w / 113), tall: Math.min(h / 38, w / 101), compact: Math.min(h / 48, w / 82) }[pick];
    bar.style.setProperty('--base', `${Math.max(9, base).toFixed(2)}px`);
  }
  addEventListener('resize', layout);

  // ---------------------------------------------------------------- helpers
  const pad = (n) => String(n).padStart(2, '0');
  const hm = (t) => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const mmss = (s) => `${Math.floor(s / 60)}:${pad(Math.floor(s % 60))}`;
  const sentence = (t) => { t = String(t || ''); return t ? t.charAt(0) + t.slice(1).toLowerCase() : ''; };
  const set = (id, text) => { const el = $(id); if (el.textContent !== text) el.textContent = text; };
  const html = (el, h) => { if (el.innerHTML !== h) el.innerHTML = h; };
  const gb = (g) => (g >= 1000 ? [(g / 1000).toFixed(g >= 10000 ? 0 : 1), 'TB free'] : [Math.round(g), 'GB free']);

  // ---------------------------------------------------------------- draw
  function draw() {
    const now = new Date();
    set('date', now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }));
    set('clock', hm(now));
    if (!S) return;
    const t = now.getTime();

    // focus, weather, bins
    const f = S.focus;
    $('focus').hidden = !f;
    if (f) {
      const left = f.running && f.ends ? Math.max(0, (f.ends - t) / 1000) : f.remaining || 0;
      set('focusText', `${f.running ? 'Focus' : 'Paused'} · ${left >= 60 ? `${Math.ceil(left / 60)} min left` : `${Math.round(left)}s left`}`);
    }
    const w = S.weather;
    $('weather').hidden = !w;
    if (w) set('weatherText', `${Math.round(w.temp)}° · ${w.outlook ? sentence(w.outlook) : w.desc}`);
    const b = S.bins;
    $('bins').hidden = !b || b.done;
    if (b && !b.done) {
      const names = b.bins.map((x) => x.name).join(' + ');
      set('binsText', `${names}${b.bins.length > 1 ? ' bins' : /bin/i.test(names) ? '' : ' bin'} out ${b.tonight ? 'tonight' : 'today'}`);
    }

    // things that need you
    const need = S.need || [];
    const n = need.length;
    $('need').classList.toggle('clear', !n);
    set('needN', String(n));
    set('needSub', n ? `${n === 1 ? 'thing' : 'things'}\nneed you` : 'all\nclear');
    const room = bar.classList.contains('compact') ? 3 : 4;
    html($('needRows'), (n ? need.slice(0, room) : [{ source: 'Nothing waiting', text: 'Enjoy it' }])
      .map((x) => `<div><b>${esc(x.source)}</b><span>${esc(x.text)}</span></div>`).join(''));

    // ads
    const a = S.ads;
    $('ads').hidden = !a;
    if (a) {
      const paused = a.note === 'BLOCKING PAUSED';
      const st = $('adsState');
      st.className = `state${!a.online ? ' off' : paused ? ' paused' : ''}`;
      set('adsState', !a.online ? 'Asleep' : paused ? 'Paused' : 'Munching');
      $('muncher').classList.toggle('off', !a.online);
      set('adsN', (a.today ?? a.blocked ?? 0).toLocaleString('en-GB'));
      set('adsSub', a.online ? `ads eaten today · ${Math.round(a.percent || 0)}%` : 'AdGuard is down');
      const hrs = (a.hours || []).slice(-24);
      const max = Math.max(1, ...hrs);
      html($('spark'), hrs.map((v) => `<i style="height:${Math.round((v / max) * 100)}%"></i>`).join(''));
    }

    // server
    const sv = S.server;
    $('server').hidden = !sv && !S.home;
    set('uptime', sv ? (sv.online ? `up ${String(sv.uptime || '').toLowerCase()}` : 'down') : '');
    const rows = [];
    const row = (label, v, u, pct, cls = '') => rows.push(`<div class="m"><div class="top"><span>${esc(label)}</span><span><span class="v">${esc(v)}</span> <span class="u">${esc(u)}</span></span></div><div class="meter"><i class="${cls}" style="width:${Math.max(0, Math.min(100, pct))}%"></i></div></div>`);
    const lvl = (p, warn, bad) => (p >= bad ? 'bad' : p >= warn ? 'warn' : '');
    if (sv && sv.online) {
      row('CPU', Math.round(sv.cpu), '%', sv.cpu, lvl(sv.cpu, 70, 90));
      row('Memory', Math.round(sv.ram), '%', sv.ram, lvl(sv.ram, 80, 92));
      const [v, u] = gb(sv.free_gb || 0);
      row('Storage', v, u, sv.disk, lvl(sv.disk, 70, 90));
      if (sv.ms != null) row('Network', sv.ms, 'ms', sv.ms / 3, lvl(sv.ms, 150, 400));
    } else if (sv) row('Server', 'Down', '', 100, 'bad');
    const h = S.home;
    if (h) row('Home Assistant', h.online ? 'Online' : 'Down', h.online && h.items ? `${h.items.length} watched` : '', 100, h.online ? '' : 'bad');
    html($('meters'), rows.join(''));

    // music
    const tr = S.track;
    $('music').classList.toggle('idle', !tr || !tr.playing);
    set('musicLabel', tr ? (tr.playing ? 'Now playing · Spotify' : 'Paused · Spotify') : 'Spotify');
    set('trackTitle', tr ? tr.title : 'Nothing playing');
    set('trackArtist', tr ? tr.artist : '');
    const img = $('artImg');
    img.hidden = !(tr && tr.art);
    if (tr && tr.art && img.getAttribute('src') !== tr.art) img.src = tr.art;
    const pos = tr ? Math.min(tr.duration, tr.progress + (tr.playing ? (t - tr.at) / 1000 : 0)) : 0;
    $('trackBar').style.width = tr && tr.duration ? `${(pos / tr.duration) * 100}%` : '0%';
    set('trackAt', tr ? mmss(pos) : '');
    set('trackLen', tr ? mmss(tr.duration) : '');

    // rest of today (wide screens only)
    const end = new Date(now); end.setHours(23, 59, 59, 999);
    const evs = (S.calendar?.events || []).filter((e) => !e.allDay && e.start > t && e.start <= end.getTime()).slice(0, 3);
    set('agendaN', evs.length ? `${evs.length} left` : '');
    const cols = ['var(--coral)', 'var(--mint)', 'var(--lilac)'];
    html($('events'), evs.length ? evs.map((e, i) => `<div style="--c:${cols[i]}"><div class="t">${hm(e.start)}</div><span>${esc(e.title)}</span></div>`).join('')
      : '<div class="none">Nothing else today.</div>');
  }

  // tap the music card to play or pause
  async function toggle() {
    if (!S || !S.track) return;
    if (DEMO) { S.track.playing = !S.track.playing; S.track.at = Date.now(); draw(); return; }
    const r = await window.pg.act('spotify', { action: S.track.playing ? 'pause' : 'play' });
    if (r && r.error) console.warn(r.error);
  }
  $('music').addEventListener('click', toggle);
  $('music').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });

  if (DEMO) {
    S.need = [{ source: 'Claude', text: '2 threads waiting' }, { source: 'Calendar', text: 'Portfolio review in 40 min' }, { source: 'Flight Deck', text: '4 due today' }];
    S.server.ms = 18;
    S.barLayout = 'auto';
  } else window.pg.onState((s) => { S = s; layout(); draw(); });
  layout();
  draw();
  setInterval(draw, 1000);
})();
