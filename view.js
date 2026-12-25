// Two ways to show the house: a flat picture with a known camera, and a round picture one can look around in.
const RAD = Math.PI / 180;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * k * (k * (k * 6 - 15) + 10);
export const near = (from, to) => { let d = (to - from) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; return from + d; };
const C = [8.2, 3.4, 2.9];
export function orbit(az, r, el, c = C) { const k = Math.cos(el * RAD); return { x: c[0] + Math.cos(az * RAD) * k * r, y: c[1] + Math.sin(az * RAD) * k * r, z: c[2] + Math.sin(el * RAD) * r, yaw: az + 180, pitch: -el }; }

/** Point of the house in the picture of a camera: [-1..1 to the right, -1..1 up] or null behind it */
export function project(p, cam, aspect) {
  const dx = p[0] - cam.x, dy = p[1] - cam.y, dz = p[2] - cam.z, a = cam.yaw * RAD, b = cam.pitch * RAD, f = dx * Math.cos(a) + dy * Math.sin(a), right = dx * Math.sin(a) - dy * Math.cos(a), depth = f * Math.cos(b) + dz * Math.sin(b), up = dz * Math.cos(b) - f * Math.sin(b);
  if (depth < 0.05) return null; const h = Math.tan(cam.fov * RAD / 2); return [right / depth / h / aspect, up / depth / h];
}

/** Frames of one move. pos: place on the way, file name, loaded picture */
export class Strip {
  constructor(files) { this.items = files.map(([pos, src, off, len]) => ({ pos, src, off, len, img: null, busy: false })).sort((a, b) => a.pos - b.pos); this.loop = 0; }
  nearest(pos) { let best = null, gap = 1e9; for (const it of this.items) { if (!it.img) continue; let d = Math.abs(it.pos - pos); if (this.loop) d = Math.min(d, this.loop - d); if (d < gap) { gap = d; best = it; } } return best && { img: best.img, gap }; }
  get ready() { return this.items.filter((i) => i.img).length / this.items.length; }
}
/** Frames come many to a file; each file is fetched once */
const packs = new Map();
const cut = (it) => { if (!packs.has(it.src)) { const p = fetch(it.src).then((r) => { if (!r.ok) throw new Error(it.src); return r.blob(); }); p.catch(() => packs.delete(it.src)); packs.set(it.src, p); } return packs.get(it.src).then((b) => URL.createObjectURL(b.slice(it.off, it.off + it.len, 'image/webp'))); };
/** Loads in the given order, a few at a time; a failed picture is tried again twice */
export function loader(parallel = 6) {
  const queue = []; let active = 0;
  const pump = () => { while (active < parallel && queue.length) { const job = queue.shift(); if (job.it.img || job.it.busy) { job.done(); continue; } job.it.busy = true; active++; const im = new Image(); im.decoding = 'async'; const end = (ok) => { active--; job.it.busy = false; if (ok) { job.it.img = im; job.done(true); } else if ((job.tries = (job.tries ?? 0) + 1) < 3) queue.push(job); else job.done(false); pump(); }; im.onload = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => end(true)); const fail = () => setTimeout(() => end(false), 400); im.onerror = fail; if (job.it.len) { cut(job.it).then((u) => { im.src = u; }, fail); im.addEventListener('load', () => URL.revokeObjectURL(im.src)); } else im.src = job.it.src; } };
  return { add(items, first = false) { return Promise.all(items.map((it) => new Promise((done) => { const job = { it, done }; first ? queue.unshift(job) : queue.push(job); }))).finally(() => {}) && (pump(), undefined); }, wait(items, onStep) { let n = 0; return Promise.all(items.map((it) => new Promise((done) => queue.push({ it, done: (ok) => { onStep?.(++n / items.length); done(ok); } })))).then((r) => r, pump()); }, pump };
}

/** Flat picture, always covering the screen; view = { s: zoom, x, y: point of the picture kept at the screen centre, 0..1 } */
export class Flat {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.rect = [0, 0, 1, 1]; }
  size(w, h, k) { if (this.c.width !== Math.round(w * k) || this.c.height !== Math.round(h * k)) { this.c.width = Math.round(w * k); this.c.height = Math.round(h * k); } this.w = w; this.h = h; this.k = k; }
  place(aspect, view, shift = 0) { const s = Math.max(this.w / aspect, this.h) * view.s, W = s * aspect, H = s, x = clamp(this.w / 2 - view.x * W + shift, this.w - W, 0), y = clamp(this.h / 2 - view.y * H, this.h - H, 0); return [x, y, W, H]; }
  draw(layers, aspect, view, shift) { const g = this.g; this.rect = this.place(aspect, view, shift); const [x, y, w, h] = this.rect.map((v) => v * this.k); g.imageSmoothingQuality = 'high'; for (const [img, a] of layers) { if (!img || a <= 0.003) continue; g.globalAlpha = a; g.drawImage(img, x, y, w, h); } g.globalAlpha = 1; }
  screen(p) { const [x, y, w, h] = this.rect; return p && [x + (p[0] + 1) / 2 * w, y + (1 - p[1]) / 2 * h]; }
}

const VERT = 'attribute vec2 p; varying vec2 v; void main(){ v = p; gl_Position = vec4(p, 0., 1.); }';
const FRAG = `precision highp float; varying vec2 v; uniform sampler2D A, B; uniform float k, aspect; uniform vec3 ca, cb;
vec3 look(sampler2D t, vec3 c){ float h = tan(c.z / 2.); vec3 d = normalize(vec3(v.x * h * aspect, 1., v.y * h)); float cp = cos(c.y), sp = sin(c.y); d = vec3(d.x, d.y * cp - d.z * sp, d.y * sp + d.z * cp);
  float cy = cos(c.x), sy = sin(c.x); vec3 w = vec3(d.x * sy + d.y * cy, d.y * sy - d.x * cy, d.z); return texture2D(t, vec2(.5 + atan(w.x, w.y) / 6.28318531, .5 - asin(clamp(w.z, -1., 1.)) / 3.14159265)).rgb; }
void main(){ vec3 a = look(A, ca); gl_FragColor = vec4(k > .001 ? mix(a, look(B, cb), k) : a, 1.); }`;
export class Round {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'default' }); this.c = canvas; if (!gl) return; const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }, p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p); gl.useProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(p, 'p'), 2, gl.FLOAT, false, 0, 0); this.u = Object.fromEntries(['A', 'B', 'k', 'aspect', 'ca', 'cb'].map((n) => [n, gl.getUniformLocation(p, n)])); gl.uniform1i(this.u.A, 0); gl.uniform1i(this.u.B, 1); this.tex = new Map(); this.max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  }
  size(w, h, k) { const W = Math.round(w * k), H = Math.round(h * k); if (this.c.width !== W || this.c.height !== H) { this.c.width = W; this.c.height = H; } }
  texture(img) {
    let t = this.tex.get(img); const gl = this.gl; if (t) { this.tex.delete(img); this.tex.set(img, t); return t; }
    let src = img; if (img.naturalWidth > this.max) { src = document.createElement('canvas'); src.width = this.max; src.height = this.max / 2; src.getContext('2d').drawImage(img, 0, 0, src.width, src.height); }
    t = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src); for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b); this.tex.set(img, t);
    if (this.tex.size > 4) { const [old, x] = this.tex.entries().next().value; gl.deleteTexture(x); this.tex.delete(old); } return t;
  }
  draw(imgA, camA, imgB, camB, k) { const gl = this.gl, a = this.texture(imgA), b = imgB ? this.texture(imgB) : a, v = (c) => [c.yaw * RAD, c.pitch * RAD, c.fov * RAD]; gl.viewport(0, 0, this.c.width, this.c.height); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b); gl.uniform1f(this.u.k, k); gl.uniform1f(this.u.aspect, this.c.width / this.c.height); gl.uniform3fv(this.u.ca, v(camA)); gl.uniform3fv(this.u.cb, v(camB ?? camA)); gl.drawArrays(gl.TRIANGLES, 0, 3); }
}
