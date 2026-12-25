import { DOORS, LANGS, PLAN, ROOMS, UI } from './data.js';
import { Flat, Round, Strip, clamp, ease, loader, mix, near, orbit, project } from './view.js';

const $ = (s) => document.querySelector(s), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches, query = new URLSearchParams(location.search), NS = 'http://www.w3.org/2000/svg';
const [HOUSE, FILES] = await Promise.all(['rooms.json', 'files.json'].map((f) => fetch(`${f}?v=2`).then((r) => { if (!r.ok) throw new Error(f); return r.json(); }))).catch(() => { $('.loader p').textContent = UI.failed.en; return []; });
if (!HOUSE) throw new Error('data');
const BOX = HOUSE.rooms, roomOf = (id) => ROOMS.find((r) => r.id === id);

// ------------------------------------------------------------ language, shared with the portfolio
const KEY = 'ryota.lang'; let lang = 'en';
{ const asked = query.get('lang'); let saved = null; try { saved = localStorage.getItem(KEY); } catch { /* no storage */ } lang = Object.keys(LANGS).find((l) => l === asked || LANGS[l].label.toLowerCase() === asked) ?? (Object.hasOwn(LANGS, saved ?? '') ? saved : 'en'); }
const bound = [], live = (f) => { bound.push(f); f(); }, say = (e, x) => live(() => { e.textContent = x[lang]; }), label = (e, x) => live(() => { e.setAttribute('aria-label', x[lang]); e.title = x[lang]; });
const num = (n, d = 1) => n.toLocaleString({ en: 'en-US', uk: 'uk-UA', ru: 'ru-RU' }[lang], { minimumFractionDigits: d, maximumFractionDigits: d });
const make = (tag, cls, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (tag === 'button') e.type = 'button'; parent?.append(e); return e; }, icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
live(() => { document.documentElement.lang = lang; document.title = UI.title[lang]; $('meta[name=description]').content = UI.about[lang]; });
say($('.name b'), UI.title); say($('.loader p'), UI.loading); label($('.modes'), UI.modes); label($('.floors'), UI.floors);
{ const box = $('.lang'), toggle = $('.lang-toggle'), list = $('.lang-list'), open = (on) => { box.classList.toggle('open', on); toggle.setAttribute('aria-expanded', on); }; open(false); toggle.onclick = () => open(!box.classList.contains('open'));
  live(() => { toggle.textContent = LANGS[lang].label; toggle.setAttribute('aria-label', `${LANGS[lang].label}, ${UI.language[lang]}: ${LANGS[lang].name}`); list.replaceChildren(...Object.keys(LANGS).filter((l) => l !== lang).map((l) => { const b = make('button'); b.lang = l; b.textContent = LANGS[l].label; b.setAttribute('aria-label', `${LANGS[l].label}, ${LANGS[l].name}`); b.onclick = () => { lang = l; try { localStorage.setItem(KEY, l); } catch { /* no storage */ } const u = new URL(location.href); if (u.searchParams.has('lang')) { u.searchParams.delete('lang'); history.replaceState(null, '', u); } bound.forEach((f) => f()); open(false); toggle.focus(); }; return b; })); });
  for (const n of ['pointerdown', 'focusin']) addEventListener(n, (e) => { if (!box.contains(e.target)) open(false); }); addEventListener('keydown', (e) => { if (e.key === 'Escape' && box.classList.contains('open')) { open(false); toggle.focus(); } }); }

// ------------------------------------------------------------ pictures
const tall = innerWidth / innerHeight < 0.8, SET = tall ? 'tall' : 'wide', V = FILES.v, url = (n) => `img/${n}.webp?v=${V}`, ASPECT = tall ? 9 / 16 : 16 / 9;
const strips = Object.fromEntries(['orbit', 'in', 'rise'].map((k) => [k, new Strip(FILES[SET][k].map(([p, n, off, len]) => [p, `pack/${n}.bin?v=${V}`, off, len]))])); strips.orbit.loop = 120;
const one = (n) => ({ src: url(n), img: null, busy: false }), tops = [one(`${SET}/top/ground`), one(`${SET}/top/upper`)], panos = Object.fromEntries(ROOMS.map((r) => [r.id, one(`${tall ? 'pano-s' : 'pano'}/${r.id}`)])), load = loader(24);
const TOPCAM = { ...orbit(-90, tall ? 42 : 30, 86, [8.2, 2.9, 0]), fov: tall ? 62 : 38 }, BACK = 137 / 3, FRONT = 317 / 3, INFOV = tall ? 88.25 : 75; // places on the circle where the way in and the way up begin
const lookOf = (id) => roomOf(id).yaw - (side() ? 8 : 0); // the panel covers the right side
const eyeOf = (id) => { const r = roomOf(id); return { x: r.eye[0], y: r.eye[1], z: (r.floor ? 3.35 : 0.02) + 1.62 + (id === 'stairs' ? 0.1 : 0) }; };

// ------------------------------------------------------------ state
const S = { mode: 'exterior', floor: 0, room: null, film: false, stage: 'orbit', az: 0, vel: 0, seq: 0, roof: 1, up: 0, view: { s: 1, x: 0.5, y: 0.5 }, zoom: 1, cam: { yaw: 270, pitch: 0, fov: INFOV }, pano: null, next: null, nextCam: null, k: 0, round: 0, plan: 0, planView: { s: 1, x: 8.2, y: 3.6 }, old: null, oldA: 0, vyaw: 0, vpitch: 0, dims: 0, quiet: true };
const fovNow = () => (innerWidth < innerHeight ? 84 : 74), flat = new Flat($('#flat')), round = new Round($('#round')), over = $('#over');
let token = 0, tweens = [];
class Stop extends Error {}
/** Runs f(0..1) for some milliseconds; a newer move cancels it */
const tween = (ms, f, curve = ease) => new Promise((ok, no) => { if (calm) ms = Math.min(ms, 1); tweens.push({ t: 0, ms, f, curve, ok, no, id: token }); });
const wait = (ms) => tween(ms, () => {});
async function move(script) { const id = ++token; tweens.filter((x) => x.id !== id).forEach((x) => x.no(new Stop())); tweens = []; S.quiet = false; S.vel = S.vyaw = S.vpitch = 0; try { await script(); if (id === token) S.quiet = true; } catch (e) { if (!(e instanceof Stop)) { console.error(e); S.quiet = true; } } finally { if (id === token) document.body.classList.remove('busy'); drawUi(); } }
async function need(...items) { const miss = items.filter((i) => !i.img); if (!miss.length) return; const id = token; document.body.classList.add('busy'); await load.wait(miss); document.body.classList.remove('busy'); if (id !== token) throw new Stop(); if (miss.some((i) => !i.img)) throw new Error('picture'); }

// ------------------------------------------------------------ moves
const keep = () => { S.old = flatNow(); S.oldA = 1; }, melt = (ms = 700) => { const o = S.old; tweens.push({ t: 0, ms: calm ? 1 : ms, f: (k) => { if (S.old === o) { S.oldA = 1 - k; if (k >= 1) S.old = null; } }, curve: ease, ok() {}, no() { S.old = null; }, id: token }); };
const viewTo = (to, ms, f) => { const a = { ...S.view }; return tween(ms, (k) => { S.view = { s: Math.exp(mix(Math.log(a.s), Math.log(to.s), k)), x: mix(a.x, to.x, k), y: mix(a.y, to.y, k) }; f?.(k); }); }, WHOLE = { s: 1, x: 0.5, y: 0.5 };
async function spin(to, pace = 1) { const a = S.az; let d = ((to - a) % 120 + 180) % 120 - 60; if (Math.abs(d) < 0.3) { S.az = to; return; } const v = { ...S.view }; await tween((450 + Math.abs(d) * 42) * pace, (k) => { S.az = a + d * k; S.view = { s: mix(v.s, 1, k), x: mix(v.x, 0.5, k), y: mix(v.y, 0.5, k) }; }); }
const glide = (k) => { const e = 0.12; return k < e ? k * k / (2 * e * (1 - e)) : k > 1 - e ? 1 - (1 - k) ** 2 / (2 * e * (1 - e)) : (k - e / 2) / (1 - e); };
async function goIn(ms) { await need(panos.hall); S.stage = 'in'; await tween(ms, (k) => { S.seq = 59 * k; }, glide); S.pano = 'hall'; S.next = null; S.k = 0; S.cam = { yaw: 270, pitch: 0, fov: INFOV }; await tween(350, (k) => { S.round = k; }); S.stage = 'pano'; S.floor = 0; }
async function goOut(ms) { await turn(270, 0, INFOV, 700); S.stage = 'in'; S.seq = 59; await tween(300, (k) => { S.round = 1 - k; }); await tween(ms, (k) => { S.seq = 59 * (1 - k); }, glide); S.stage = 'orbit'; S.az = BACK; S.pano = null; }
async function turn(yaw, pitch, fov, ms) { const a = { ...S.cam }, y = near(a.yaw, yaw); await tween(Math.max(ms, Math.abs(y - a.yaw) * 9), (k) => { S.cam = { yaw: mix(a.yaw, y, k), pitch: mix(a.pitch, pitch, k), fov: mix(a.fov, fov, k) }; }); }
/** Through a doorway: look at it, step forward, arrive with the same direction */
async function hop(id, door) {
  const e = eyeOf(S.pano), yaw = Math.atan2(door[1] - e.y, door[0] - e.x) * 180 / Math.PI, F = fovNow(); await Promise.all([turn(yaw, -2, F, 650), need(panos[id])]); S.next = id; const y = S.cam.yaw;
  await tween(1050, (k) => { S.cam.fov = mix(F, F * 0.55, k); S.nextCam = { yaw: y, pitch: -2, fov: mix(Math.min(108, F * 1.3), F, k) }; S.k = ease(clamp((k - 0.25) / 0.6, 0, 1)); }); S.pano = id; S.cam = { ...S.nextCam }; S.next = null; S.k = 0; S.room = id; S.floor = roomOf(id).floor;
}
function path(a, b) { const from = { [a]: null }, q = [a]; while (q.length) { const n = q.shift(); if (n === b) break; for (const [p, r, x, y] of DOORS) for (const [u, v] of [[p, r], [r, p]]) if (u === n && !(v in from)) { from[v] = [n, [x, y]]; q.push(v); } } const out = []; for (let n = b; from[n]; n = from[n][0]) out.unshift([n, from[n][1]]); return out; }
async function walk(id) { const w = path(S.pano, id); for (const [r, d] of w) { await hop(r, d); drawPanel(); drawUi(); } await turn(lookOf(id), -5, fovNow(), 700); }
async function jump(id) { await need(panos[id]); const r = roomOf(id), F = fovNow(); S.pano = id; S.next = null; S.k = 0; const look = lookOf(id); S.cam = { yaw: look - 14, pitch: -9, fov: F * 1.12 }; const v = S.cam; await Promise.all([tween(900, (k) => { S.round = k; }), tween(1500, (k) => { S.cam = { yaw: look - 14 * (1 - k), pitch: mix(-9, -5, k), fov: mix(v.fov, F, k) }; })]); S.stage = 'pano'; S.plan = 0; }
async function goUp() { await need(tops[S.floor], tops[1]); await spin(FRONT); S.stage = 'rise'; await tween(2300, (k) => { S.seq = 31 * k; }); S.stage = 'top'; S.roof = 1; S.up = 1; await lift(S.floor); }
/** The roof melts away, then the upper floor if the ground floor was asked for */
async function lift(floor) { await need(tops[0], tops[1]); if (S.roof > 0.01) { const a = S.roof; await tween(900, (k) => { S.roof = a * (1 - k); }); } const u = S.up; if (Math.abs(u - floor) > 0.01) await tween(800, (k) => { S.up = mix(u, floor, k); }); }
async function goDown() { await viewTo(WHOLE, 500); const u = S.up; if (u < 1) await tween(500, (k) => { S.up = mix(u, 1, k); }); await tween(600, (k) => { S.roof = k; }); S.stage = 'rise'; await tween(1900, (k) => { S.seq = 31 * (1 - k); }); S.stage = 'orbit'; S.az = FRONT; }
async function fadeTop() { await need(tops[0], tops[1]); S.stage = 'top'; S.roof = 0; S.up = S.floor; if (S.pano && S.round > 0) S.view = { ...focusOf(S.pano), s: focusOf(S.pano).s * 1.5 }; await Promise.all([tween(800, (k) => { S.round = Math.min(S.round, 1 - k); }), viewTo(S.room ? focusOf(S.room) : WHOLE, 1500)]); S.pano = null; }

function setMode(mode, room) {
  if (mode === S.mode && !room && !S.film) return; const from = S.mode, stage = S.stage; S.film = false; S.mode = mode;
  if (mode === 'interior') { const id = room ?? S.room ?? (S.floor ? 'landing' : 'hall'); S.room = id; S.floor = roomOf(id).floor; move(async () => { if (S.stage === 'pano') { await walk(id); return; } if ((S.stage === 'orbit' || S.stage === 'in') && !S.floor) { if (S.stage === 'orbit') await spin(BACK); await goIn(5600 * (1 - (S.stage === 'in' ? S.seq / 59 : 0))); drawPanel(); await walk(id); return; } if (S.stage === 'rise') S.stage = 'orbit'; await jump(id); }); }
  if (mode === 'exterior') { S.room = null; move(async () => { if (S.plan > 0) { const p = S.plan; await tween(500, (k) => { S.plan = p * (1 - k); }); } if (S.stage === 'pano') { if (roomOf(S.pano).floor === 0 && path(S.pano, 'hall').length <= 1) { for (const [r, d] of path(S.pano, 'hall')) await hop(r, d); S.room = null; await goOut(4600); } else { S.stage = 'orbit'; S.az = 0; await tween(900, (k) => { S.round = 1 - k; }); S.pano = null; } } else if (S.stage === 'top') await goDown(); else if (S.stage === 'in') { const q = S.seq; S.round = 0; await tween(300 + q * 40, (k) => { S.seq = q * (1 - k); }); S.stage = 'orbit'; S.az = BACK; } else if (S.stage === 'rise') { const q = S.seq; await tween(300 + q * 40, (k) => { S.seq = q * (1 - k); }); S.stage = 'orbit'; S.az = FRONT; } await viewTo(WHOLE, 300); if (room === 'start') await spin(0); }); }
  if (mode === 'top') move(async () => { if (S.plan > 0) { S.stage = 'top'; S.roof = 0; S.up = S.floor; const p = S.plan; await Promise.all([need(tops[S.floor]), tween(700, (k) => { S.plan = p * (1 - k); }), viewTo(S.room ? focusOf(S.room) : WHOLE, 900)]); } else if (stage === 'orbit' || stage === 'in' || stage === 'rise') { if (S.stage === 'in') { S.stage = 'orbit'; S.az = BACK; S.round = 0; } await goUp(); if (S.room) await viewTo(focusOf(S.room), 900); } else if (stage === 'pano') await fadeTop(); else await viewTo(WHOLE, 500); });
  if (mode === 'plan') move(async () => { S.planView = S.room ? planFocus(S.room) : planWhole(); if (S.stage === 'orbit' || S.stage === 'in' || S.stage === 'rise') { S.stage = 'orbit'; S.round = 0; await goUp(); } else if (S.stage === 'pano') { const p = S.plan; await tween(900, (k) => { S.plan = mix(p, 1, k); }); S.round = 0; S.pano = null; S.stage = 'top'; S.roof = 0; S.up = S.floor; S.view = { ...WHOLE }; return; } const p = S.plan; await tween(900, (k) => { S.plan = mix(p, 1, k); }); });
  drawPanel(); drawUi();
}
function setFloor(f) { if (f === S.floor) return; if (S.mode === 'interior') { choose(f ? 'landing' : 'hall'); return; } S.floor = f; S.room = null; move(async () => { if (S.mode === 'plan') { S.planView = planWhole(); S.up = f; return; } await Promise.all([viewTo(WHOLE, 600), lift(f)]); }); drawPanel(); drawUi(); }
function choose(id) {
  if (S.film) S.film = false; if (S.mode === 'interior') { if (id) setMode('interior', id); else { S.room = null; drawPanel(); drawUi(); } return; }
  const f = id ? roomOf(id).floor : S.floor, other = f !== S.floor; S.room = id; S.floor = f;
  if (S.mode === 'plan') move(async () => { const a = { ...S.planView }, b = id ? planFocus(id) : planWhole(); S.up = f; await tween(800, (k) => { S.planView = { s: mix(a.s, b.s, k), x: mix(a.x, b.x, k), y: mix(a.y, b.y, k) }; }); });
  else move(async () => { await Promise.all([viewTo(id ? focusOf(id) : WHOLE, 1000), other || S.roof > 0 ? lift(f) : null]); });
  $('.panel').classList.remove('open'); $('.grab').setAttribute('aria-expanded', 'false'); drawPanel(); drawUi();
}
function home() { const was = S.mode; S.film = false; if (was !== 'exterior') { setMode('exterior', 'start'); return; } move(async () => { if (S.stage !== 'orbit') { S.stage = 'orbit'; S.round = 0; } await spin(0); await viewTo(WHOLE, 400); S.zoom = 1; }); drawUi(); }

// ------------------------------------------------------------ the tour
const TOUR = 47; let tourT = 0;
function startFilm() {
  S.film = true; S.mode = 'exterior'; S.room = null; S.floor = 0; tourT = 0; $('.panel').classList.remove('open'); drawPanel(); drawUi();
  move(async () => {
    if (S.stage !== 'orbit' || S.plan > 0) { const p = S.plan, r = S.round; keep(); S.stage = 'orbit'; S.az = 0; S.view = { ...WHOLE }; melt(900); await tween(900, (k) => { S.plan = p * (1 - k); S.round = r * (1 - k); }); S.pano = null; } else if (Math.abs(S.az % 120) > 0.5) await spin(0, 0.6);
    S.az = 0; S.view = { ...WHOLE }; await tween(17500, (k) => { S.az = (120 + BACK) * k; }, glide); S.az = BACK;
    await goIn(9000); S.mode = 'interior'; S.room = 'hall'; drawUi(); await wait(250); await hop('living', [4.95, 4.95]); await turn(108, -6, fovNow(), 4200); await wait(400); await hop('hall', [4.95, 4.95]); await hop('kitchen', [8.4, 4.8]); await turn(62, -6, fovNow(), 3600); await wait(500);
    S.mode = 'top'; S.floor = 0; S.room = 'kitchen'; await need(...tops); S.stage = 'top'; S.roof = 0; S.up = 0; const f = focusOf('kitchen'); S.view = { ...f, s: f.s * 1.6 }; S.room = null; drawUi(); await Promise.all([tween(900, (k) => { S.round = 1 - k; }), viewTo(WHOLE, 2600)]); S.pano = null; S.film = false; drawPanel();
  });
}
/** Taking over in the middle: the picture stays where it is */
function takeOver() {
  if (!S.film) return; S.film = false; const st = S.stage;
  if (st === 'pano') { S.mode = 'interior'; S.room = S.k > 0.5 && S.next ? S.next : S.pano; if (S.next) { if (S.k > 0.5) { S.pano = S.next; S.cam = { ...S.nextCam }; } S.next = null; S.k = 0; } S.round = 1; move(async () => { await turn(S.cam.yaw, S.cam.pitch, fovNow(), 300); }); }
  else if (st === 'in') { if (S.seq > 40) { S.mode = 'interior'; S.room = 'hall'; const q = S.seq; move(async () => { await need(panos.hall); await tween(40 + (59 - q) * 60, (k) => { S.seq = mix(q, 59, k); }); await goInEnd(); drawPanel(); }); } else { S.mode = 'plan'; setMode('exterior'); return; } }
  else if (st === 'top') { S.mode = 'top'; S.round = 0; move(async () => { await viewTo(WHOLE, 500); }); } else { S.mode = 'exterior'; move(async () => {}); }
  drawPanel(); drawUi();
}
async function goInEnd() { S.pano = 'hall'; S.cam = { yaw: 270, pitch: 0, fov: INFOV }; await tween(300, (k) => { S.round = k; }); S.stage = 'pano'; await turn(270, -2, fovNow(), 400); }

// ------------------------------------------------------------ panel
const body = $('.panel-in'), grab = $('.grab'); let hover = null; live(() => { grab.textContent = UI.details[lang]; }); grab.setAttribute('aria-expanded', 'false'); grab.onclick = () => grab.setAttribute('aria-expanded', $('.panel').classList.toggle('open'));
const counting = new WeakMap(); function count(el, to, d) { const from = 0, t0 = performance.now(); cancelAnimationFrame(counting.get(el) ?? 0); if (calm) { el.textContent = num(to, d); return; } const f = () => { const k = clamp((performance.now() - t0) / 750, 0, 1); el.textContent = num(mix(from, to, 1 - (1 - k) ** 4), d); if (k < 1) counting.set(el, requestAnimationFrame(f)); }; f(); }
function line(list, text, values, unit, d = 1) { const r = make('div', 'row', list); make('dt', '', r).textContent = text[lang]; const dd = make('dd', '', r); values.forEach((v, i) => { if (i) dd.append(' × '); count(make('span', '', dd), v, d); }); if (unit) make('small', '', dd).textContent = unit[lang]; }
let shown = '';
function drawPanel(force) {
  const key = [S.room, S.mode, S.floor, lang].join(); if (key === shown && !force) return; shown = key; body.replaceChildren(); body.classList.remove('in'); void body.offsetWidth; body.classList.add('in'); const r = S.room && roomOf(S.room);
  if (r) { const b = BOX[r.id], back = make('button', 'back', body); back.innerHTML = icon('M14.5 6l-6 6 6 6'); make('span', '', back).textContent = UI.back[lang]; back.onclick = () => choose(null); make('h2', '', body).textContent = r.name[lang]; const big = make('p', 'big', body); count(make('span', '', big), b.area, 1); make('small', '', big).textContent = UI.m2[lang]; const dl = make('dl', '', body); line(dl, UI.outer, [Math.max(b.w, b.d), Math.min(b.w, b.d)], UI.m, 2); line(dl, UI.ceiling, [b.h], UI.m, 2); if (S.mode !== 'interior') { const go = make('button', 'go', body); go.textContent = UI.enter[lang]; go.onclick = () => setMode('interior', r.id); } }
  else { const big = make('p', 'big', body); count(make('span', '', big), ROOMS.reduce((s, x) => s + BOX[x.id].area, 0), 1); make('small', '', big).textContent = UI.m2[lang]; make('p', 'cap', body).textContent = UI.area[lang]; const dl = make('dl', '', body), z = HOUSE.size; line(dl, UI.outer, [z.length, z.width], UI.m); line(dl, UI.height, [z.height], UI.m); line(dl, UI.ceiling, [BOX.living.h], UI.m, 2); line(dl, UI.rooms, [ROOMS.length], null, 0); line(dl, UI.storeys, [2], null, 0); if (S.mode === 'exterior') { make('p', 'cap note', body).textContent = UI.note[lang]; return; } }
  const list = make('ul', '', body); for (const x of ROOMS.filter((q) => q.floor === S.floor)) { const b = make('button', '', make('li', '', list)); if (x.id === S.room) b.setAttribute('aria-current', 'true'); make('span', '', b).textContent = x.name[lang]; make('small', '', b).textContent = `${num(BOX[x.id].area)} ${UI.m2[lang]}`; b.onclick = () => choose(x.id); b.onpointerenter = () => { hover = x.id; }; b.onpointerleave = () => { hover = null; }; }
}
const MODES = [['exterior', 'M3 11l9-7 9 7M5.5 9.5V20h13V9.5M10 20v-5.5h4V20'], ['interior', 'M5 21V3.5h9V21M14 5.5l5 2V21M3 21h18M11 12.5v.01'], ['top', 'M12 4l9 4.5-9 4.5-9-4.5zM3 13l9 4.5 9-4.5'], ['plan', 'M4 4h16v16H4zM4 12h7M11 4v5M11 15v5M15 12h5']];
const modeB = MODES.map(([m, d]) => { const b = make('button', '', $('.modes')); b.innerHTML = icon(d); say(make('span', '', b), UI[m]); b.onclick = () => setMode(m); return b; }), floorB = [0, 1].map((f) => { const b = make('button', '', $('.floors')); say(b, f ? UI.upper : UI.ground); b.onclick = () => setFloor(f); return b; });
const tool = (d, text, run) => { const b = make('button', 'glass', $('.tools')); b.innerHTML = icon(d); label(b, text); b.onclick = run; return b; }, PLAY = 'M8 5.5v13l11-6.5z', HALT = 'M7 7h10v10H7z', filmB = tool(PLAY, UI.film, () => (S.film ? takeOver() : startFilm())); tool('M12 5.5v13M5.5 12h13', UI.zoomIn, () => zoom(1.3)); tool('M5.5 12h13', UI.zoomOut, () => zoom(1 / 1.3)); tool('M4 12a8 8 0 1 0 2.6-5.9M4 4.5V9h4.5', UI.home, home);
function drawUi() {
  const i = MODES.findIndex(([m]) => m === S.mode), b = modeB[i], mark = $('.modes > i'); modeB.forEach((x, k) => x.setAttribute('aria-pressed', k === i)); mark.style.width = `${b.offsetWidth}px`; mark.style.transform = `translateX(${b.offsetLeft}px)`; floorB.forEach((x, f) => x.setAttribute('aria-pressed', f === S.floor)); document.body.dataset.mode = S.mode; document.body.classList.toggle('film', S.film);
  $('.hint').textContent = (S.mode === 'exterior' ? UI.hintOrbit : S.mode === 'interior' ? UI.hintLook : UI.hintPick)[lang]; $('.hint').style.opacity = used.has(S.mode) || (S.room && (S.mode === 'plan' || S.mode === 'top')) ? 0 : ''; const x = (S.film ? UI.stop : UI.film)[lang]; filmB.innerHTML = icon(S.film ? HALT : PLAY); filmB.setAttribute('aria-label', x); filmB.title = x;
}
bound.push(() => { drawPanel(true); requestAnimationFrame(drawUi); });

// ------------------------------------------------------------ hands
function zoom(k) { if (S.film) takeOver(); if (!S.quiet) return; if (S.mode === 'interior') { const a = S.cam.fov; move(() => tween(260, (q) => { S.cam.fov = mix(a, clamp(a / k, 34, 92), q); })); } else if (S.mode === 'plan') { const a = S.planView.s; move(() => tween(260, (q) => { S.planView.s = mix(a, clamp(a * k, 0.8, 4), q); })); } else { const s = clamp(S.view.s * k, 1, 3); move(() => viewTo({ ...S.view, s }, 260)); } }
const wheel = (k) => { if (!S.quiet) return; if (S.mode === 'interior') S.cam.fov = clamp(S.cam.fov / k, 34, 92); else if (S.mode === 'plan') S.planView.s = clamp(S.planView.s * k, 0.8, 4); else S.view = { ...S.view, s: clamp(S.view.s * k, 1, 3) }; };
const used = new Set(); // no hint for what the visitor already does
function drag(dx, dy) {
  if (!S.quiet) return; used.add(S.mode); $('.hint').style.opacity = 0; if (S.mode === 'interior') { const k = S.cam.fov / innerHeight; S.cam.yaw += dx * k; S.cam.pitch = clamp(S.cam.pitch + dy * k, -80, 80); S.vyaw = clamp(dx * k, -1.2, 1.2); S.vpitch = clamp(dy * k, -0.8, 0.8); return; }
  if (S.mode === 'exterior') { const d = -dx * 62 / innerWidth * (tall ? 0.6 : 1) / S.view.s; S.az += d; S.vel = clamp(d, -0.5, 0.5); if (S.view.s > 1) S.view.y = clamp(S.view.y - dy / (flat.rect[3] || 1), 0, 1); return; }
  if (S.mode === 'plan') { const s = planScale(); S.planView.x = clamp(S.planView.x - dx / s, 0, 16.5); S.planView.y = clamp(S.planView.y + dy / s, -2, 9); return; } S.view = { ...S.view, x: clamp(S.view.x - dx / flat.rect[2], 0, 1), y: clamp(S.view.y - dy / flat.rect[3], 0, 1) };
}
const stage = $('.stage'), fingers = new Map(); let moved = 0, mouse = null; const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
stage.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fingers.size === 1) moved = 0; S.vel = S.vyaw = S.vpitch = 0; stage.setPointerCapture(e.pointerId); });
stage.addEventListener('pointermove', (e) => { const was = fingers.get(e.pointerId); if (!was) { mouse = e.pointerType === 'mouse' ? [e.clientX, e.clientY] : null; return; } const dx = e.clientX - was.x, dy = e.clientY - was.y; if (fingers.size === 2) { const a = spread(); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (S.film) takeOver(); wheel(Math.max(20, spread()) / Math.max(20, a)); moved = 99; return; } fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved += Math.abs(dx) + Math.abs(dy); if (moved > 6) { if (S.film) takeOver(); drag(dx, dy); } });
stage.addEventListener('pointerup', (e) => { if (fingers.size === 1 && moved <= 6 && fingers.has(e.pointerId)) { const id = pick(e.clientX, e.clientY); if (id && !S.film) choose(id); } fingers.delete(e.pointerId); }); stage.addEventListener('pointercancel', (e) => fingers.delete(e.pointerId)); stage.addEventListener('wheel', (e) => { e.preventDefault(); if (S.film) takeOver(); wheel(Math.exp(-clamp(e.deltaY, -120, 120) * 0.0014)); }, { passive: false });
addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'Escape' && S.film) { takeOver(); return; } const x = e.key === 'ArrowLeft' ? 60 : e.key === 'ArrowRight' ? -60 : 0, y = e.key === 'ArrowUp' ? 50 : e.key === 'ArrowDown' ? -50 : 0; if (x || y) { if (S.film) takeOver(); drag(x, y); S.vel *= 0.4; e.preventDefault(); } });

// ------------------------------------------------------------ geometry on the screen
const side = () => (innerWidth > 900 && !S.film ? 300 : 0), floorZ = (f) => (f ? 3.35 : 0.02), topAt = (p) => project(p, TOPCAM, ASPECT);
function focusOf(id) { const b = BOX[id], z = floorZ(roomOf(id).floor), p = [[b.x[0], b.y[0]], [b.x[1], b.y[0]], [b.x[1], b.y[1]], [b.x[0], b.y[1]]].map(([x, y]) => topAt([x, y, z])), xs = p.map((q) => (q[0] + 1) / 2), ys = p.map((q) => (1 - q[1]) / 2), w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys), base = Math.max(innerWidth / ASPECT, innerHeight), s = Math.min((innerWidth - side()) * 0.62 / (w * base * ASPECT), innerHeight * 0.46 / (h * base)); return { s: clamp(s, 1, 3), x: (Math.max(...xs) + Math.min(...xs)) / 2, y: (Math.max(...ys) + Math.min(...ys)) / 2 }; }
const planBase = () => Math.min((innerWidth - side() - (innerWidth > 900 ? 150 : 40)) / 18.2, (innerHeight - (innerWidth > 900 ? 270 : 330)) / 13), planScale = () => planBase() * S.planView.s, planWhole = () => ({ s: 1, x: 8.25, y: 3.4 }), planFocus = (id) => { const b = BOX[id], k = planBase(); return { s: clamp(Math.min((innerWidth - side()) * 0.55 / (b.w * k), innerHeight * 0.42 / (b.d * k)), 1, 1.45), x: (b.x[0] + b.x[1]) / 2, y: (b.y[0] + b.y[1]) / 2 }; };
const planAt = (p) => { const s = planScale(); return [(innerWidth - side()) / 2 + (p[0] - S.planView.x) * s, innerHeight * 0.47 - (p[1] - S.planView.y) * s]; };
const panoAt = (p) => { const e = eyeOf(S.pano), q = project(p, { ...e, ...S.cam }, innerWidth / innerHeight); return q && [(q[0] + 1) / 2 * innerWidth, (1 - q[1]) / 2 * innerHeight]; };
const toScreen = (p) => (S.mode === 'plan' ? planAt(p) : S.stage === 'pano' ? panoAt(p) : flat.screen(topAt(p)));
const poly = (id) => { const b = BOX[id], z = floorZ(roomOf(id).floor); return [[b.x[0], b.y[0]], [b.x[1], b.y[0]], [b.x[1], b.y[1]], [b.x[0], b.y[1]]].map(([x, y]) => toScreen([x, y, z])); };
const inPoly = (x, y, q) => { let on = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > y) !== (q[j][1] > y) && x < (q[j][0] - q[i][0]) * (y - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) on = !on; return on; };
const above = () => (S.mode === 'plan' && S.plan > 0.9) || (S.mode === 'top' && S.stage === 'top' && S.roof < 0.05 && S.round < 0.05);
const pick = (x, y) => (above() ? ROOMS.find((r) => r.floor === S.floor && inPoly(x, y, poly(r.id)))?.id ?? null : null);

// ------------------------------------------------------------ drawing
const el = (tag, at, parent) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); parent?.append(e); return e; };
const planG = [0, 1].map((f) => { const g = el('g', { class: 'plan' }, $('#plan')), r = ([a, b, c, d], cls) => el('rect', { x: a, y: -d, width: b - a, height: d - c, class: cls }, g); PLAN[f].balconies.forEach((b) => r(b, 'p-balcony')); r([.3, 16.2, f ? .3 : 1.9, 8.7], 'p-floor'); if (!f) { r([0, 5, 1.4, 8.7], 'p-floor'); } r([5.06, 8.34, -1.6, 3], 'p-floor'); if (f) r([.3, 5.3, .2, 1.4], 'p-hole'); el('path', { class: 'p-thin', d: Array.from({ length: 8 }, (_, i) => `M${5.61 + i * .265} -.2V.95`).join('') + Array.from({ length: 8 }, (_, i) => `M${7.68 - i * .265} -.35V-1.5`).join('') }, g); PLAN[f].glass.forEach(([a, b, y]) => el('path', { class: 'p-thin', d: `M${a} ${-y - .05}H${b}M${a} ${-y + .05}H${b}` }, g)); PLAN[f].walls.forEach((w) => r(w, 'p-wall')); if (PLAN[f].entry) el('path', { class: 'p-thin', d: 'M7.24 -8.86V-7.72A1.1 1.1 0 0 1 6.16 -8.86' }, g); return g; });
const polyE = ROOMS.map(() => el('polygon', { class: 'zone' }, over)), dimE = [0, 1, 2].map(() => el('path', { class: 'dim' }, over)), marks = [0, 1, 2].map(() => make('span', 'mark', $('.tags'))), tags = ROOMS.map((r) => { const b = make('button', 'tag', $('.tags')); say(make('b', '', b), r.name); live(() => { (b.querySelector('small') ?? make('small', '', b)).textContent = `${num(BOX[r.id].area)} ${UI.m2[lang]}`; }); b.onclick = () => choose(r.id); b.onpointerenter = () => { hover = r.id; }; b.onpointerleave = () => { hover = null; }; return b; }), gates = [0, 1, 2, 3, 4, 5].map(() => { const b = make('button', 'gate', $('.tags')); b.innerHTML = `<span></span>${icon('M9.5 6l6 6-6 6')}`; b.onclick = () => choose(b.dataset.id); return b; });
const put = (e, p, on) => { const ok = on && p && p[0] > -40 && p[0] < innerWidth + 40 && p[1] > 40 && p[1] < innerHeight; e.classList.toggle('on', !!ok); if (ok) e.style.transform = `translate(${p[0]}px, ${p[1]}px) translate(-50%, -50%)`; };
/** Straight segment in the house, cut into pieces so that it bends right in the round picture */
const seg = (a, b) => { let d = '', pen = false; for (let i = 0; i <= 14; i++) { const p = toScreen(a.map((v, n) => mix(v, b[n], i / 14))); if (!p || Math.abs(p[0]) > 6000 || Math.abs(p[1]) > 6000) { pen = false; continue; } d += `${pen ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`; pen = true; } return d; };
let dimRoom = null, grow = 0;
function flatNow() { const pic = (s, p) => strips[s].nearest(p)?.img; if (S.stage === 'orbit') return [[pic('orbit', ((S.az % 120) + 120) % 120), 1]]; if (S.stage === 'in') return [[S.seq < 0.6 ? pic('in', 0) ?? pic('orbit', BACK) : pic('in', S.seq), 1]]; if (S.stage === 'rise') return [[pic('rise', S.seq), 1]]; if (S.stage === 'top') { const l = [[tops[0].img, 1]]; if (S.up > 0.003) l.push([tops[1].img, S.up]); if (S.roof > 0.003) l.push([pic('rise', 31), S.roof]); return l; } return S.last ?? []; }
let lastT = 0, key = '';
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(60, now - lastT); lastT = now; if (document.hidden) return; step(dt);
}
function step(dt) {
  if (S.film) tourT += dt / 1000; const run = tweens; tweens = []; for (const x of run) { if (x.id !== token) { x.no(new Stop()); continue; } x.t += dt; const k = Math.min(1, x.t / x.ms); x.f(k >= 1 ? 1 : x.curve(k)); if (k < 1) tweens.push(x); else x.ok(); }
  if (S.quiet && !fingers.size) { const d = Math.exp(-dt / 260); if (Math.abs(S.vel) > 0.004) { S.az += S.vel; S.vel *= d; } if (Math.abs(S.vyaw) + Math.abs(S.vpitch) > 0.01) { S.cam.yaw += S.vyaw; S.cam.pitch = clamp(S.cam.pitch + S.vpitch, -80, 80); S.vyaw *= d; S.vpitch *= d; } }
  const W = innerWidth, H = innerHeight, q = Math.min(devicePixelRatio, 2), hidden = S.round >= 1 && S.stage === 'pano', layers = hidden ? null : flatNow(); if (layers) { S.last = layers; if (S.old) layers.push(...S.old.map(([i, a]) => [i, a * S.oldA])); }
  if (layers && S.plan < 1) { const k = [layers.map(([i, a]) => `${i?.src}${a.toFixed(3)}`), S.view.s, S.view.x, S.view.y, W, H, side()].join(); if (k !== key) { key = k; flat.size(W, H, q); flat.draw(layers, ASPECT, S.view, S.stage === 'top' ? -side() / 2 : 0); } }
  const rc = round.c; rc.style.opacity = S.round; rc.style.visibility = S.round > 0 ? 'visible' : 'hidden'; if (S.round > 0 && S.pano && panos[S.pano].img) { round.size(W, H, Math.min(q, 1.5)); round.draw(panos[S.pano].img, S.cam, S.next && panos[S.next].img, S.nextCam, S.next ? S.k : 0); }
  const ps = $('#plan'); ps.style.opacity = S.plan; ps.style.visibility = S.plan > 0 ? 'visible' : 'hidden'; if (S.plan > 0) { const s = planScale(), o = planAt([0, 0]); planG.forEach((g, f) => { g.style.display = f === S.floor ? '' : 'none'; g.setAttribute('transform', `translate(${o[0]} ${o[1]}) scale(${s})`); }); }
  // rooms, sizes, doorways
  const ab = above(), hov = ab ? hover ?? (mouse && !fingers.size ? pick(...mouse) : null) : null; stage.style.cursor = hov ? 'pointer' : ''; ROOMS.forEach((r, i) => { const on = ab && r.floor === S.floor, sel = r.id === S.room, z = polyE[i]; z.classList.toggle('on', on && (sel || r.id === hov)); z.classList.toggle('sel', sel); if (on) z.setAttribute('points', poly(r.id).map((p) => p.map((v) => v.toFixed(1)).join()).join(' ')); const b = BOX[r.id]; const at = on ? toScreen([(b.x[0] + b.x[1]) / 2, (b.y[0] + b.y[1]) / 2, floorZ(r.floor)]) : null; if (at && tall && r.id === 'storage' && !sel) at[1] += 17; put(tags[i], at, on); tags[i].classList.toggle('sel', sel); });
  const inside = S.mode === 'interior' && S.stage === 'pano' && S.quiet, want = !S.film && S.quiet && S.room && (ab || inside) ? S.room : null; if (want !== dimRoom && grow <= 0) dimRoom = want; grow = clamp(grow + (want && want === dimRoom ? dt / 700 : -dt / 160), 0, 1);
  if (dimRoom && grow > 0) { const b = BOX[dimRoom], r = roomOf(dimRoom), g = 1 - (1 - grow) ** 3, o = 0.14, z = b.z[0] + (inside ? 0.03 : 0), a = r.yaw * Math.PI / 180, Y = inside ? (Math.sin(a) > 0 ? b.y[1] - o : b.y[0] + o) : b.y[0] + o * 2, X = inside ? (Math.cos(a) > 0 ? b.x[1] - o : b.x[0] + o) : b.x[0] + o * 2, cx = (b.x[0] + b.x[1]) / 2, cy = (b.y[0] + b.y[1]) / 2, hw = b.w / 2 * g, hd = b.d / 2 * g, tk = 0.09, top = mix(b.z[0], b.z[0] + Math.min(b.h, dimRoom === 'stairs' ? 5.6 : 9), g);
    dimE[0].setAttribute('d', seg([cx - hw, Y, z], [cx + hw, Y, z]) + seg([cx - hw, Y - tk, z], [cx - hw, Y + tk, z]) + seg([cx + hw, Y - tk, z], [cx + hw, Y + tk, z])); dimE[1].setAttribute('d', seg([X, cy - hd, z], [X, cy + hd, z]) + seg([X - tk, cy - hd, z], [X + tk, cy - hd, z]) + seg([X - tk, cy + hd, z], [X + tk, cy + hd, z])); dimE[2].setAttribute('d', inside ? seg([X, Y, b.z[0]], [X, Y, top]) + seg([X - tk, Y, top], [X + tk, Y, top]) : '');
    [b.w, b.d, b.h].forEach((v, i) => { const s = `${num(v, 2)} ${UI.m[lang]}`; if (marks[i].textContent !== s) marks[i].textContent = s; }); const on = grow > 0.6; put(marks[0], toScreen([cx, Y, z]), on); put(marks[1], toScreen([X, cy, z]), on); put(marks[2], inside ? toScreen([X, Y, b.z[0] + 1.45]) : null, on && inside); } else { dimE.forEach((d) => d.setAttribute('d', '')); marks.forEach((m) => m.classList.remove('on')); }
  over.classList.toggle('light', S.stage === 'pano' && S.mode !== 'plan'); const ds = inside ? DOORS.filter(([p, r]) => p === S.pano || r === S.pano) : []; gates.forEach((b, i) => { const d = ds[i]; if (!d) { b.classList.remove('on'); return; } const id = d[0] === S.pano ? d[1] : d[0]; if (b.dataset.id !== id || b.dataset.l !== lang) { b.dataset.id = id; b.dataset.l = lang; b.firstChild.textContent = roomOf(id).name[lang]; } put(b, toScreen([d[2], d[3], floorZ(roomOf(S.pano).floor) + (d[0] === 'stairs' && S.pano === 'stairs' ? 3.6 : 1.25)]), true); });
  $('.film-bar i').style.transform = `scaleX(${S.film ? Math.min(1, tourT / TOUR) : 0})`;
}

// ------------------------------------------------------------ start: a rough circle first, everything else while the visitor looks
addEventListener('resize', () => { drawUi(); if (S.quiet && S.mode === 'plan') S.planView = S.room ? planFocus(S.room) : planWhole(); });
try {
  const O = strips.orbit.items, rough = O.filter((_, i) => i % Math.ceil(O.length / 20) === 0), bar = $('.loader i'); await load.wait([O[0], ...rough], (k) => { bar.style.transform = `scaleX(${k})`; }); if (!O.some((i) => i.img)) throw new Error('no pictures');
  bound.forEach((f) => f()); drawPanel(); requestAnimationFrame(frame); document.body.classList.add('ready'); $('.loader').classList.add('done'); setTimeout(() => $('.loader').remove(), 1400);
  const every = (list, n) => list.filter((_, i) => i % n === 0), I = strips.in.items; load.add([...every(O, 4), ...every(I, 4), panos.hall, ...every(O, 2), ...every(I, 2), panos.living, panos.kitchen, ...tops, ...O, ...I, ...strips.rise.items, ...ROOMS.map((r) => panos[r.id])]);
  if (!calm && !query.has('still')) setTimeout(() => { if (S.mode === 'exterior' && S.quiet && !fingers.size) startFilm(); }, 900);
} catch (e) { console.error(e); $('.loader p').textContent = UI.failed[lang]; $('.loader div')?.remove(); }
if (query.has('debug')) window.app = { S, step, setMode, choose, setFloor, startFilm, takeOver, home, strips, panos, run(ms) { for (let i = 0; i < ms; i += 25) step(25); } };
