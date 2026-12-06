// "Things that need you" for the desk bar: anything posted to /api/need (Claude threads, scripts,
// Home Assistant), plus what the app already knows is waiting on Tom.
const MIN = 60e3;

const clean = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

// keep the posted list tidy: one entry per id, newest first, drop expired ones
function addNeed(list, body, now = Date.now()) {
  const id = clean(body.id || `${body.source}:${body.text}`, 80);
  let out = (list || []).filter((n) => n.id !== id && n.until > now);
  if (body.done || body.clear) return out;
  const text = clean(body.text || body.message, 80);
  if (!text) throw new Error('Send some text, like {"source": "Claude", "text": "2 threads waiting"}.');
  const mins = Math.max(1, Math.min(7 * 24 * 60, +body.minutes || 12 * 60));
  out = [{ id, source: clean(body.source, 24) || 'Note', text, at: now, until: now + mins * MIN }, ...out];
  return out.slice(0, 12);
}

function needList(s, now = Date.now()) {
  const out = [];
  const add = (source, text, prio) => out.push({ source, text, prio });
  if (s.door && now - s.door.at < 3 * MIN) add('Front door', 'Someone’s here', 9);
  if (s.message && now < s.message.until) add(s.message.title || 'Home Assistant', s.message.text, 8);
  for (const n of s.needs || []) if (n.until > now) add(n.source, n.text, 7);
  const soon = (s.calendar?.events || []).find((e) => !e.allDay && e.start > now && e.start - now <= 60 * MIN);
  if (soon) {
    const m = Math.ceil((soon.start - now) / MIN);
    add('Calendar', `${soon.title} in ${m} min`, 6);
  }
  if (s.deck && +s.deck.due > 0) add('Flight Deck', `${s.deck.due} due today`, 5);
  for (const r of (s.reminders || []).filter((x) => x.due)) add(r.kind === 'plant' ? 'Plants' : r.kind === 'pet' ? 'Pets' : 'Reminder', r.title, 4);
  if (s.network?.fresh && now - s.network.fresh.at < 60 * MIN) add('Wifi', `New: ${s.network.fresh.name || s.network.fresh.ip}`, 3);
  if (s.update) add('Muncher', `Update ${s.update.version} ready`, 1);
  return out.sort((a, z) => z.prio - a.prio).map(({ source, text }) => ({ source, text }));
}

module.exports = { addNeed, needList };
