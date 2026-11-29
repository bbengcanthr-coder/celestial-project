/* ============================================================
   THE CELESTIAL : PROJECT — กาแลคซีมีชีวิต หน้าเพลย์ลิสต์ (index.html)
   ------------------------------------------------------------
   วาดด้วย WebGL ทุกเฟรม (ดาว ~22,000 ดวง + ชั้นก๊าซเนบิวลา) จากสูตรเดียวกับกาแลคซีเดิม
   แล้ว "ฟัง" เพลงผ่าน js/galaxy-sense.js (วิเคราะห์ทั้งเพลงล่วงหน้า จึงรู้ด้วยว่ากำลังจะถึงท่อนดรอป)
     · สเปกตรัม  → ดาวแต่ละรัศมีสว่าง/สั่นตามย่านเสียง (แกนกลาง = เบส → ขอบนอก = เสียงแหลม)
     · ทำนอง      → แถบแสงเลื่อนเข้า-ออกตามระดับเสียงร้อง/ทำนอง (โน้ตสูง = ออกไปทางขอบ)
     · บีต        → แกนกลางเต้นเหมือนหัวใจ (จังหวะแรกของห้องหนักกว่า)
     · กระเดื่อง   → คลื่นแสงแผ่จากแกนออกไปจนสุดแขนกังหัน
     · ไฮแฮต/สแนร์ → ดาวดวงเล็กกะพริบระยิบ
     · ก่อนดรอป    → กาแลคซีหดตัว หมุนช้าลง หรี่แสง (กลั้นหายใจ) แล้วระเบิดแสงตอนดรอป
     · อารมณ์     → พลังสูง: หมุนเร็ว ซูมเข้า เอียงให้เห็นแขนกังหันชัดขึ้น
                     สดใส: สีสด ระยิบระยับ / หม่น: สีจางลง ดาวสั่นไหวเล็กน้อย
   สีตามปกเพลง: สีใหม่ไหลออกจากแกนกลางไปจนสุดขอบ พร้อมย้อมพื้นหลังเนบิวลาและวงแหวนดวงจันทร์ให้เข้ากัน
   ไม่รองรับ WebGL → กลับไปใช้กาแลคซีแบบเดิม (แคนวาสหมุนด้วย CSS) / ตั้งค่าลดการเคลื่อนไหว → ภาพนิ่ง เปลี่ยนแค่สี
   ============================================================ */
(function () {
  "use strict";
  const host = document.querySelector(".galaxy"); if (!host) return;
  const wrap = host.parentElement, sky = host.closest(".sky") || document.documentElement, ring = document.querySelector(".ld-moon .ring");
  const SENSE = window.GalaxySense || null;
  const mq = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  let reduce = !!(mq && mq.matches);
  const small = Math.min(innerWidth, innerHeight) < 720 || (navigator.deviceMemory && navigator.deviceMemory <= 2);
  const TAU = 6.283185307;
  const rgb = a => a.map(v => v / 255);
  const DEF = (SENSE && SENSE.DEFAULT) || {
    id: "default", pal: [[255, 244, 236], [255, 214, 210], [249, 170, 190], [214, 120, 170], [150, 150, 230], [120, 210, 228]].map(rgb),
    gas: [[205, 84, 128], [134, 221, 228], [120, 60, 110]].map(rgb), hi: rgb([255, 238, 242]), tint: null, ring: null, hue: null
  };

  /* ---------- 1) สูตรกาแลคซี (seed และรูปทรงเดียวกับเวอร์ชันก่อน) ---------- */
  const S0 = small ? 1200 : 1800, C0 = S0 / 2, R0 = S0 * 0.46;
  let seed = 20570;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); };
  const ARMS = 3, TURN = 3.6;
  function armPoint(t, k, spread) {
    const r = t * R0, th = k * TAU / ARMS + t * TURN + gauss() * spread * (0.28 + 0.5 * (1 - t));
    const j = gauss() * R0 * 0.018 * (0.4 + t);
    return [C0 + Math.cos(th) * r + j, C0 + Math.sin(th) * r + gauss() * R0 * 0.018 * (0.4 + t)];
  }
  const glows = [[], [], []], stars = [[], [], []], dust = [];
  // ชั้นนอก: หมอกจาง + ฝุ่นดาวกระจาย (หมุนช้าสุด)
  glows[0].push({ x: C0, y: C0, rad: R0 * 1.05, rgb: "120,60,110", a: 0.2, ana: 1 }, { x: C0, y: C0, rad: R0 * 0.7, rgb: "196,53,86", a: 0.10, ana: 1 });
  for (let i = 0; i < (small ? 70 : 120); i++) {
    const t = 0.25 + rnd() * 0.8, k = i % ARMS, [px, py] = armPoint(t, k, 0.9);
    const rad = R0 * (0.06 + rnd() * 0.12), c = rnd() < 0.5 ? "123,24,47" : rnd() < 0.5 ? "25,112,116" : "110,80,170";
    glows[0].push({ x: px, y: py, rad, rgb: c, a: 0.05 + rnd() * 0.05 });
  }
  for (let i = 0; i < (small ? 2200 : 4200); i++) {
    const a = rnd() * TAU, r = Math.pow(rnd(), 0.55) * R0 * 1.08, sz = rnd() < 0.97 ? 0.4 + rnd() * 0.7 : 1.2 + rnd();
    stars[0].push({ x: C0 + Math.cos(a) * r, y: C0 + Math.sin(a) * r, r: sz, a: 0.25 + rnd() * 0.45, t: Math.min(1, r / R0) });
  }
  // แขนกังหัน: ดาวหนาแน่น + เนบิวลาตามแนวแขน
  for (let i = 0; i < (small ? 160 : 260); i++) {
    const t = 0.12 + Math.pow(rnd(), 0.8) * 0.85, k = i % ARMS, [px, py] = armPoint(t, k, 0.35);
    const c = t < 0.4 ? "249,170,190" : t < 0.65 ? (rnd() < 0.5 ? "196,53,86" : "214,120,170") : (rnd() < 0.6 ? "134,221,228" : "150,150,230");
    glows[1].push({ x: px, y: py, rad: R0 * (0.025 + rnd() * 0.06), rgb: c, a: 0.10 + rnd() * 0.12, acc: t < 0.4 ? 0 : t < 0.65 ? 0.12 : 1 });
  }
  for (let i = 0; i < (small ? 6500 : 12000); i++) {
    const t = Math.pow(rnd(), 0.7), k = i % ARMS, [px, py] = armPoint(t, k, 0.42), big = rnd() < 0.025;
    stars[1].push({ x: px, y: py, r: big ? 1.3 + rnd() * 1.6 : 0.4 + rnd() * 0.9, a: big ? 1 : 0.45 + rnd() * 0.55, t });
  }
  // แกนกลาง: แสงสว่าง + คานดาว (หมุนเร็วสุด)
  glows[2].push({ x: C0, y: C0, rad: R0 * 0.5, rgb: "255,170,190", a: 0.28, ana: 1 }, { x: C0, y: C0, rad: R0 * 0.2, rgb: "255,228,220", a: 0.55, ana: 1 }, { x: C0, y: C0, rad: R0 * 0.07, rgb: "255,255,250", a: 0.9, ana: 1 });
  for (let i = 0; i < (small ? 1800 : 3200); i++) {
    const along = gauss() * R0 * 0.16, across = gauss() * R0 * 0.045, a = 0.5;
    const px = C0 + Math.cos(a) * along - Math.sin(a) * across, py = C0 + Math.sin(a) * along + Math.cos(a) * across;
    const sz = 0.4 + rnd() * 0.9, g = 215 + Math.round(rnd() * 35), b = 205 + Math.round(rnd() * 40);
    stars[2].push({ x: px, y: py, r: sz, a: 0.3 + rnd() * 0.5, rgb: "255," + g + "," + b, t: (250 - g) / 35 * 0.14 });
  }
  // ฝุ่นมืดเลียบขอบแขนกังหัน (เฉพาะ WebGL) — สุ่มต่อจากชุดเดิม ไม่กระทบตำแหน่งดาวเดิม
  for (let i = 0; i < (small ? 260 : 420); i++) {
    const t = 0.14 + rnd() * 0.75, k = i % ARMS, th = k * TAU / ARMS + t * TURN + 0.13 + gauss() * 0.045, r = t * R0;
    dust.push({ x: C0 + Math.cos(th) * r, y: C0 + Math.sin(th) * r, rad: R0 * (0.018 + rnd() * 0.03), a: 0.16 + rnd() * 0.2 });
  }

  /* ---------- 2) โหมดสำรอง: กาแลคซีแบบเดิม (แคนวาส 3 ชั้น + CSS หมุน) ---------- */
  function legacy() {
    const mix = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t));
    const STOPS = [[0, [255, 244, 236]], [0.18, [255, 214, 210]], [0.38, [249, 170, 190]], [0.58, [214, 120, 170]], [0.78, [150, 150, 230]], [1, [120, 210, 228]]];
    const colorAt = t => { for (let i = 1; i < STOPS.length; i++) if (t <= STOPS[i][0]) { const a = STOPS[i - 1], b = STOPS[i]; return mix(a[1], b[1], (t - a[0]) / (b[0] - a[0])); } return STOPS[STOPS.length - 1][1]; };
    const glow = (x, px, py, r, c, a) => { const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, "rgba(" + c + "," + a + ")"); g.addColorStop(1, "rgba(" + c + ",0)"); x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill(); };
    const star = (x, px, py, r, c, a) => { x.fillStyle = "rgba(" + c + "," + a + ")"; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill(); if (r > 1.1) glow(x, px, py, r * 4.5, c, a * 0.22); };
    ["gx-halo", "gx-arms", "gx-core"].forEach((cls, L) => {
      const c = document.createElement("canvas"); c.width = c.height = S0; c.className = "gx-layer " + cls;
      const x = c.getContext("2d"); x.globalCompositeOperation = "lighter";
      glows[L].forEach(g => glow(x, g.x, g.y, g.rad, g.rgb, g.a));
      stars[L].forEach(s => star(x, s.x, s.y, s.r, s.rgb || colorAt(s.t).join(","), s.a));
      host.appendChild(c);
    });
    host.classList.add("ready");
  }

  /* ---------- 3) ข้อมูลสำหรับ GPU ---------- */
  function starBuffer() {
    const all = stars[0].map(s => [0, s]).concat(stars[1].map(s => [1, s]), stars[2].map(s => [2, s])), d = new Float32Array(all.length * 8);
    all.forEach(([L, s], i) => {
      const gx = (s.x - C0) / R0, gy = -(s.y - C0) / R0, r = Math.hypot(gx, gy);
      const z = L === 0 ? gauss() * 0.05 * (0.35 + r) : L === 1 ? gauss() * 0.014 * (1.2 - Math.min(1, r) * 0.6) : gauss() * 0.045 * Math.exp(-r * r / 0.04);
      d[i * 8] = gx; d[i * 8 + 1] = gy; d[i * 8 + 2] = z; d[i * 8 + 3] = L === 0 ? 240 / 420 : L === 1 ? 1 : 2;
      d[i * 8 + 4] = s.r * 2; d[i * 8 + 5] = s.a * (L === 0 ? 0.85 : 1); d[i * 8 + 6] = s.t; d[i * 8 + 7] = rnd();
    });
    return d;
  }
  // เท็กซ์เจอร์ก๊าซ (ขาวดำ 4 ช่อง): R = ก๊าซแขนกังหัน, G = หมอกชั้นนอก, B = สัดส่วนสีรอง, A = ฝุ่นมืด
  const GAS_T = 1024;
  function gasTexture() {
    const mk = () => { const c = document.createElement("canvas"); c.width = c.height = GAS_T; const x = c.getContext("2d", { willReadFrequently: true }); x.globalCompositeOperation = "lighter"; return x; };
    const xR = mk(), xG = mk(), xB = mk(), xA = mk(), k = GAS_T / 2.4 / R0;
    const blob = (x, ox, oy, rad, a) => {
      const px = ((ox - C0) / R0 / 2.4 + 0.5) * GAS_T, py = (-(oy - C0) / R0 / 2.4 + 0.5) * GAS_T, rr = rad * k;
      if (a < 0.002 || rr < 0.5) return;
      const g = x.createRadialGradient(px, py, 0, px, py, rr); g.addColorStop(0, "rgba(255,255,255," + Math.min(1, a) + ")"); g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g; x.beginPath(); x.arc(px, py, rr, 0, TAU); x.fill();
    };
    glows[0].forEach(g => { if (!g.ana) blob(xG, g.x, g.y, g.rad, g.a * 2.5); });
    glows[1].forEach(g => { blob(xR, g.x, g.y, g.rad, g.a * 0.6); if (g.acc) blob(xB, g.x, g.y, g.rad, g.a * 0.6 * g.acc); });
    dust.forEach(d => blob(xA, d.x, d.y, d.rad, d.a));
    const n = GAS_T * GAS_T, out = new Uint8Array(n * 4), dR = xR.getImageData(0, 0, GAS_T, GAS_T).data, dG = xG.getImageData(0, 0, GAS_T, GAS_T).data, dB = xB.getImageData(0, 0, GAS_T, GAS_T).data, dA = xA.getImageData(0, 0, GAS_T, GAS_T).data;
    for (let j = 3; j < n * 4; j += 4) { out[j - 3] = dR[j]; out[j - 2] = dG[j]; out[j - 1] = dB[j]; out[j] = dA[j]; }
    return out;
  }

  /* ---------- 4) shaders ---------- */
  const PROJ = `
uniform vec2 uView, uCenter, uTilt, uRoll;
uniform float uRpx, uPersp, uScale;`;
  const VS_GAS = `precision highp float;
attribute vec2 aQ;${PROJ}
varying vec2 vP;
void main() {
  vP = aQ;
  vec2 q = aQ * uScale;
  float y1 = q.y * uTilt.x, z1 = -q.y * uTilt.y;
  vec2 s = vec2(q.x * uRoll.x - y1 * uRoll.y, q.x * uRoll.y + y1 * uRoll.x);
  float iw = 1.0 - z1 * uPersp;
  vec2 ndc = (uCenter + s * uRpx / iw) / uView * 2.0 - 1.0;
  gl_Position = vec4(ndc * iw, 0.0, iw);
}`;
  const FS_GAS = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vP;
uniform sampler2D uTex, uSpecTex;
uniform float uSpin, uSweep;
uniform vec4 uWave[4];
uniform vec4 uFx, uMood;
uniform vec2 uMel;
uniform vec3 uPalA[3], uPalB[3], uGasA[3], uGasB[3], uHiA, uHiB;
vec2 rot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(p.x * c - p.y * s, p.x * s + p.y * c); }
float lin(float r, float R) { return max(0.0, 1.0 - r / R); }
void main() {
  float r = length(vP);
  float k = 1.0 - smoothstep(uSweep - 0.35, uSweep, r);
  vec3 p0 = mix(uPalA[0], uPalB[0], k), p1 = mix(uPalA[1], uPalB[1], k), p2 = mix(uPalA[2], uPalB[2], k);
  vec3 g0 = mix(uGasA[0], uGasB[0], k), g1 = mix(uGasA[1], uGasB[1], k), g2 = mix(uGasA[2], uGasB[2], k);
  float act = uMood.z, aro = uMood.x;
  vec4 T = texture2D(uTex, rot(vP, uSpin) / 2.4 + 0.5);
  float hal = texture2D(uTex, rot(vP, uSpin * 0.5714) / 2.4 + 0.5).g * 0.4;
  float e = texture2D(uSpecTex, vec2(clamp(r / 1.05, 0.0, 1.0) * 0.9583 + 0.0208, 0.5)).r * act * (0.45 + 0.55 * smoothstep(0.05, 0.3, r));
  float w = 0.0;
  for (int i = 0; i < 4; i++) { float d = (r - uWave[i].x) / uWave[i].z; w += uWave[i].y * exp(-d * d); }
  float dm = (r - uMel.x) / 0.09;
  float mel = uMood.w * exp(-dm * dm);
  float gas = T.r / 0.6 * (1.0 - T.a * 0.55);
  float acc = clamp(T.b / max(T.r, 0.004), 0.0, 1.0);
  vec3 gc = mix(mix(p2, g0, smoothstep(0.3, 0.46, r)), g1, acc);
  float boost = 1.0 + e * (0.5 + 0.35 * aro) + w * 1.2 + mel * 0.6 + uFx.z * 0.8 - uFx.w * 0.35;
  vec3 col = gc * gas * boost * (0.9 + 0.12 * aro * act);
  col += g2 * (hal + 0.2 * lin(r, 1.05)) * 0.85 * (0.9 + 0.3 * e);
  col += g0 * 0.085 * lin(r, 0.7);
  float cb = 1.0 + uFx.x * 0.35 + uMel.y * act * 0.35 + uFx.z * 1.3 - uFx.w * 0.4;
  col += (p2 * 0.28 * lin(r, 0.5) + p1 * 0.55 * lin(r, 0.2) + p0 * 0.9 * lin(r, 0.07)) * cb;
  col += mix(uHiA, uHiB, k) * w * 0.1 * (1.0 - smoothstep(0.8, 1.2, r));
  col *= 1.0 - smoothstep(1.12, 1.28, r);
  col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  col = max(col, 0.0);
  gl_FragColor = vec4(col, clamp(max(col.r, max(col.g, col.b)), 0.0, 1.0));
}`;
  const VS_STAR = `precision highp float;
attribute vec4 aPos;
attribute vec4 aLook;${PROJ}
uniform vec2 uMel;
uniform float uSpin, uTime, uStarScale, uMaxPt, uSweep;
uniform float uSpec[24];
uniform vec4 uWave[4];
uniform vec4 uFx, uMood;
uniform vec3 uPalA[6], uPalB[6], uHiA, uHiB;
varying vec4 vCol;
varying vec3 vShape;
vec3 grad(vec3 c0, vec3 c1, vec3 c2, vec3 c3, vec3 c4, vec3 c5, float t) {
  vec3 c = mix(c0, c1, clamp(t / 0.18, 0.0, 1.0));
  c = mix(c, c2, clamp((t - 0.18) / 0.2, 0.0, 1.0));
  c = mix(c, c3, clamp((t - 0.38) / 0.2, 0.0, 1.0));
  c = mix(c, c4, clamp((t - 0.58) / 0.2, 0.0, 1.0));
  return mix(c, c5, clamp((t - 0.78) / 0.22, 0.0, 1.0));
}
float spec(float r) {
  float x = clamp(r, 0.0, 1.0) * 23.0, fi = floor(x), a = 0.0, b = 0.0;
  int i = int(fi);
  for (int k = 0; k < 24; k++) { if (k == i) a = uSpec[k]; if (k == i + 1) b = uSpec[k]; }
  return mix(a, b, x - fi);
}
void main() {
  vec2 p = aPos.xy;
  float r = length(p), sd = aLook.w, act = uMood.z, aro = uMood.x, val = uMood.y;
  float e = spec(r / 1.05) * act * (0.45 + 0.55 * smoothstep(0.05, 0.3, r));
  float w = 0.0;
  for (int k = 0; k < 4; k++) { float d = (r - uWave[k].x) / uWave[k].z; w += uWave[k].y * exp(-d * d); }
  float dm = (r - uMel.x) / 0.075;
  float mel = uMood.w * exp(-dm * dm);
  float rs = 1.0 + w * 0.045 + e * 0.014 * (0.4 + sd) - uFx.w * 0.05 * (1.0 - 0.5 * min(r, 1.0));
  float turb = act * aro * max(0.0, 0.7 - val) * 0.05;
  float ang = -uSpin * aPos.w + turb * sin(uTime * 1.7 + sd * 40.0 + r * 9.0);
  float ca = cos(ang), sa = sin(ang);
  vec2 q = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca) * rs * uScale;
  float z = aPos.z * (1.0 + e * 1.2 + w * 2.0) + (sd - 0.5) * (e * 0.05 + w * 0.06 + uFx.z * 0.06);
  float y1 = q.y * uTilt.x + z * uTilt.y, z1 = -q.y * uTilt.y + z * uTilt.x;
  vec2 s = vec2(q.x * uRoll.x - y1 * uRoll.y, q.x * uRoll.y + y1 * uRoll.x);
  float pz = 1.0 / (1.0 - z1 * uPersp);
  gl_Position = vec4((uCenter + s * uRpx * pz) / uView * 2.0 - 1.0, 0.0, 1.0);
  float big = step(2.3, aLook.x);
  float tw = 0.5 + 0.5 * sin(uTime * (0.8 + sd * 2.6) + sd * 61.0);
  float pick = step(0.86, fract(sd * 17.13 + floor(uTime * 7.0 + sd * 5.0) * 0.618034));
  float sp = uFx.y * pick * (1.0 - big * 0.5);
  float glow = e * (0.45 + 0.3 * aro) + w * 1.1 + mel * 0.8 + sp * 1.6 + uFx.z * 0.5 * max(0.0, 1.0 - r) + uFx.x * (aPos.w > 1.5 ? 0.45 : 0.12);
  float a = aLook.y * (1.0 + glow) * mix(1.0, 0.55 + 0.45 * tw, 0.3) * (1.0 - uFx.w * 0.3);
  float sz = aLook.x * uStarScale * pz * (1.0 + e * 0.18 + w * 0.5 + sp * 0.6 + mel * 0.25) * mix(1.0, 4.6, big);
  if (sz < 1.6) { a *= sz * sz / 2.56; sz = 1.6; }
  gl_PointSize = min(sz, uMaxPt);
  float k = 1.0 - smoothstep(uSweep - 0.35, uSweep, r);
  vec3 c = mix(grad(uPalA[0], uPalA[1], uPalA[2], uPalA[3], uPalA[4], uPalA[5], aLook.z), grad(uPalB[0], uPalB[1], uPalB[2], uPalB[3], uPalB[4], uPalB[5], aLook.z), k);
  c = mix(c, mix(uHiA, uHiB, k), clamp(w * 0.55 + mel * 0.45 + sp * 0.6 + uFx.z * 0.3, 0.0, 0.85));
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(lum), c, 0.82 + 0.3 * mix(0.56, val, act));
  vCol = vec4(clamp(c, 0.0, 1.0), min(a, 3.0));
  vShape = vec3(mix(4.0, 30.0, big), big * 0.28, big * step(0.55, sd) * (0.15 + 0.35 * e + 0.5 * w + 0.5 * sp));
}`;
  const FS_STAR = `precision mediump float;
varying vec4 vCol;
varying vec3 vShape;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float d = dot(p, p);
  if (d > 1.0) discard;
  float f = exp(-d * vShape.x) * (1.0 - d * 0.2) + vShape.y * exp(-d * 3.2) * (1.0 - d);
  if (vShape.z > 0.0) { vec2 ap = abs(p); f += vShape.z * 0.55 * (max(0.0, 1.0 - ap.x * 10.0) * (1.0 - ap.y) + max(0.0, 1.0 - ap.y * 10.0) * (1.0 - ap.x)); }
  float a = f * vCol.a;
  gl_FragColor = vec4(vCol.rgb * a, min(a, 1.0));
}`;

  /* ---------- 5) WebGL ---------- */
  let gl = null, cv = null, P1 = null, P2 = null, bStar = null, bQuad = null, tGas = null, tSpec = null, nStar = 0, maxPt = 64, starData = null, gasData = null;
  const G = { cx: 0, cy: 0, rpx: 1, star: 1 };
  function prog(vs, fs, attrs) {
    const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i), name = info.name.replace(/\[0\]$/, ""); u[name] = { loc: gl.getUniformLocation(p, name), size: info.size }; }
    return { p, u };
  }
  function initGL() {
    try {
      P1 = prog(VS_GAS, FS_GAS, ["aQ"]); P2 = prog(VS_STAR, FS_STAR, ["aPos", "aLook"]);
      bQuad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bQuad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1.3, -1.3, 1.3, -1.3, -1.3, 1.3, 1.3, 1.3]), gl.STATIC_DRAW);
      bStar = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bStar); gl.bufferData(gl.ARRAY_BUFFER, starData, gl.STATIC_DRAW); nStar = starData.length / 8;
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      tGas = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tGas);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, GAS_T, GAS_T, 0, gl.RGBA, gl.UNSIGNED_BYTE, gasData); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      tSpec = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tSpec);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, NB, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, specU8);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const pr = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE); maxPt = pr && pr[1] ? pr[1] : 64;
      return true;
    } catch (e) { console.warn("[Galaxy] WebGL ใช้ไม่ได้ กลับไปใช้แบบเดิม:", e && e.message || e); return false; }
  }
  let qual = 1;
  function resize() {
    if (!cv) return;
    const W = Math.max(1, sky.clientWidth || innerWidth), H = Math.max(1, sky.clientHeight || innerHeight);
    let dpr = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2) * qual;
    const maxPx = small ? 2.4e6 : 6e6; if (W * H * dpr * dpr > maxPx) dpr = Math.sqrt(maxPx / (W * H));
    cv.width = Math.max(1, Math.round(W * dpr)); cv.height = Math.max(1, Math.round(H * dpr));
    const wpx = Math.min(1.75 * Math.max(W, H), 2600); // เท่ากับ .gx-wrap เดิม: min(175vmax, 2600px) วางที่ 50% / 44%
    G.rpx = wpx * 0.46 * dpr; G.star = wpx / S0 * dpr; G.cx = W * 0.5 * dpr; G.cy = H * 0.56 * dpr;
    schedule(true);
  }
  function common(P) {
    const u = P.u;
    const f1 = (n, a) => { if (u[n]) gl.uniform1f(u[n].loc, a); }, f2 = (n, a, b) => { if (u[n]) gl.uniform2f(u[n].loc, a, b); }, f4 = (n, a, b, c, d) => { if (u[n]) gl.uniform4f(u[n].loc, a, b, c, d); };
    const v3 = (n, arr) => { if (u[n]) gl.uniform3fv(u[n].loc, arr.subarray(0, u[n].size * 3)); };
    f2("uView", cv.width, cv.height); f2("uCenter", G.cx, G.cy); f1("uRpx", G.rpx); f1("uPersp", 0.12); f1("uScale", V.scale);
    f2("uTilt", Math.cos(V.tilt), Math.sin(V.tilt)); f2("uRoll", Math.cos(V.roll), Math.sin(V.roll));
    f1("uSpin", M.spin); f1("uTime", time); f1("uSweep", sweep); f1("uStarScale", G.star); f1("uMaxPt", maxPt);
    if (u.uWave) gl.uniform4fv(u.uWave.loc, waveU);
    f4("uFx", M.beat, M.spark, M.bloom, M.ten * M.act); f4("uMood", M.aro, M.val, M.act, M.melA); f2("uMel", M.melR, M.bass);
    const a = packPal(palA), b = packPal(palB);
    v3("uPalA", a.pal); v3("uPalB", b.pal); v3("uGasA", a.gas); v3("uGasB", b.gas); v3("uHiA", a.hi); v3("uHiB", b.hi);
  }
  function draw() {
    if (!gl || gl.isContextLost()) return;
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(P1.p); common(P1);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tGas); if (P1.u.uTex) gl.uniform1i(P1.u.uTex.loc, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tSpec); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NB, 1, gl.LUMINANCE, gl.UNSIGNED_BYTE, specU8); if (P1.u.uSpecTex) gl.uniform1i(P1.u.uSpecTex.loc, 1);
    gl.bindBuffer(gl.ARRAY_BUFFER, bQuad); gl.disableVertexAttribArray(1); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.useProgram(P2.p); common(P2); if (P2.u.uSpec) gl.uniform1fv(P2.u.uSpec.loc, specF);
    gl.bindBuffer(gl.ARRAY_BUFFER, bStar); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
    gl.drawArrays(gl.POINTS, 0, nStar);
  }

  /* ---------- 6) เครื่องยนต์อารมณ์: เพลง → การเคลื่อนไหว ---------- */
  const NB = 24, specF = new Float32Array(NB), specU8 = new Uint8Array(NB), specT = new Float32Array(NB);
  const M = { act: 0, aro: 0.32, val: 0.56, ten: 0, beat: 0, spark: 0, bloom: 0, melR: 0.5, melA: 0, bass: 0, spinV: 0, spin: 0, scaleS: 1 };
  const V = { tilt: Math.acos(0.52), roll: 22 * Math.PI / 180, scale: 1 }, TILT0 = V.tilt, ROLL0 = V.roll, BASE = TAU / 240;
  const waves = [0, 1, 2, 3].map(() => ({ t0: -99, s0: 0, sp: 1, w: 0.06, dec: 1.3 })), waveU = new Float32Array(16);
  let time = 0, audio = null, A = null, aSrc = "", aTok = 0, prevT = 0, evReset = true;
  const idx = { b: 0, k: 0, h: 0, d: 0 };
  const approach = (c, t, dt, tau) => c + (t - c) * (1 - Math.exp(-dt / tau));
  const sstep = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const wAmp = w => { const age = time - w.t0; return (age * w.sp > 1.3) ? 0 : w.s0 * Math.exp(-Math.max(0, age) * w.dec); };
  function addWave(s0, sp, w, dec, t0) { let o = waves[0]; waves.forEach(x => { if (wAmp(x) < wAmp(o)) o = x; }); o.t0 = t0 == null ? time : t0; o.s0 = s0; o.sp = sp; o.w = w; o.dec = dec; }
  const curSrc = () => audio ? (audio.currentSrc || audio.getAttribute("src") || "") : "";
  const isPlaying = () => !!audio && !audio.paused && !audio.ended && audio.readyState >= 3 && !/^data:/.test(curSrc());
  function ensureAnalysis() {
    const src = curSrc(); if (!src || /^data:/.test(src) || !SENSE || src === aSrc) return;
    aSrc = src; A = null; const tok = ++aTok;
    SENSE.analyze(src).then(r => { if (tok !== aTok) return; A = r; evReset = true; schedule(); },
      e => { if (tok === aTok) console.info("[Galaxy] วิเคราะห์เพลงนี้ไม่ได้ จะขยับเบา ๆ แทน:", e && e.message || e); });
  }
  // นาฬิกาเพลงแบบลื่น: currentTime ของ <audio> อัปเดตเป็นช่วง ๆ จึงประมาณระหว่างเฟรมแล้วค่อย ๆ ดึงเข้าหาค่าจริง
  const ck = { t: 0, at: 0, last: -1 };
  function clock(now) {
    const ct = audio.currentTime || 0;
    if (audio.paused || audio.seeking) { ck.t = ct; ck.at = now; ck.last = ct; return ct; }
    const pred = ck.t + (now - ck.at) / 1000 * (audio.playbackRate || 1);
    if (ct !== ck.last) {
      ck.last = ct; const err = ct - pred;
      if (Math.abs(err) > 0.25) { ck.t = ct; ck.at = now; return ct; }
      ck.t = pred + err * 0.3; ck.at = now; return ck.t;
    }
    return Math.min(pred, ct + 0.3);
  }
  const lb = (arr, st, t) => { let lo = 0, hi = arr.length / st; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m * st] <= t) lo = m + 1; else hi = m; } return lo; };
  function run(arr, st, key, t, fn) { let i = idx[key]; const n = arr.length / st; while (i < n && arr[i * st] <= t) { fn(i * st); i++; } idx[key] = i; }
  const onBeat = (s, down) => { M.beat = Math.max(M.beat, (down ? 1 : 0.62) * (0.4 + 0.6 * s) * (0.35 + 0.65 * M.aro)); };
  const onKick = s => { const k = s * (0.3 + 0.7 * M.aro); addWave(0.35 + 0.75 * k, 1.05 + 0.5 * M.aro, 0.055, 1.3); M.beat = Math.max(M.beat, 0.45 * k); };
  const onHit = s => { M.spark = Math.max(M.spark, (0.35 + 0.65 * s) * (0.3 + 0.7 * M.aro)); };
  const onDrop = () => { M.bloom = 1; addWave(1.4, 0.85, 0.13, 0.9); };
  function events(t) {
    if (evReset || t < prevT - 0.05 || t - prevT > 0.6) { // เริ่มใหม่/กรอเพลง: ข้ามเหตุการณ์ระหว่างทาง
      idx.b = lb(A.beats, 3, t); idx.k = lb(A.kicks, 2, t); idx.h = lb(A.hits, 2, t); idx.d = lb(A.drops, 1, t);
      evReset = false; prevT = t; return;
    }
    run(A.beats, 3, "b", t, i => onBeat(A.beats[i + 1], A.beats[i + 2] > 0.5));
    run(A.kicks, 2, "k", t, i => onKick(A.kicks[i + 1]));
    run(A.hits, 2, "h", t, i => onHit(A.hits[i + 1]));
    run(A.drops, 1, "d", t, onDrop);
    prevT = t;
  }
  function update(dt, now) {
    if (!reduce) time += dt;
    const playing = !reduce && isPlaying();
    M.act = approach(M.act, playing ? 1 : 0, dt, playing ? 0.45 : 1.1);
    let aro = 0.32, val = 0.56, ten = 0, melA = 0;
    if (playing && A) {
      const t = clock(now), F = A.frames, fi = (t - A.t0) / A.hop;
      const i0 = Math.max(0, Math.min(F - 1, Math.floor(fi))), i1 = Math.min(F - 1, i0 + 1), fr = Math.max(0, Math.min(1, fi - i0));
      const g = a => (a[i0] + (a[i1] - a[i0]) * fr) / 255, B = A.bands, o0 = i0 * NB, o1 = i1 * NB;
      aro = g(A.arousal); val = g(A.valence); ten = g(A.tension);
      for (let b = 0; b < NB; b++) specT[b] = Math.pow(sstep(0.2, 1, (B[o0 + b] + (B[o1 + b] - B[o0 + b]) * fr) / 255), 1.25);
      let mid = 0; for (let b = 8; b < 16; b++) mid += specT[b];
      const conf = g(A.conf); melA = conf * Math.min(1, mid / 8 * 1.5 + 0.2);
      if (conf > 0.18) M.melR = approach(M.melR, 0.2 + g(A.pitch) * 0.72, dt, 0.09);
      events(t);
    } else {
      evReset = true;
      if (playing) { aro = 0.42; for (let b = 0; b < NB; b++) specT[b] = 0.16 + 0.2 * (0.5 + 0.5 * Math.sin(time * 0.9 + b * 0.55)) * (0.5 + 0.5 * Math.sin(time * 0.37 + b * 1.3)); }
      else specT.fill(0);
    }
    for (let b = 0; b < NB; b++) { const v = specF[b], tg = specT[b] * M.act; specF[b] = approach(v, tg, dt, tg > v ? 0.035 : 0.2); specU8[b] = Math.round(Math.min(1, specF[b]) * 255); }
    M.bass = (specF[0] + specF[1] + specF[2] + specF[3]) / 4;
    M.aro = approach(M.aro, 0.32 + (aro - 0.32) * M.act, dt, 1.2);
    M.val = approach(M.val, 0.56 + (val - 0.56) * M.act, dt, 2.0);
    M.ten = approach(M.ten, ten, dt, 0.15);
    M.melA = approach(M.melA, melA * M.act, dt, 0.1);
    const bt = A ? Math.max(0.09, Math.min(0.24, 18 / (A.bpm || 120))) : 0.18;
    M.beat *= Math.exp(-dt / bt); M.spark *= Math.exp(-dt / 0.11); M.bloom *= Math.exp(-dt / 1.5);
    const sp = BASE * Math.max(0.25, 1 + M.act * (1.6 * M.aro + 0.4 * (M.val - 0.5) - 0.8 * M.ten) + 3 * M.bloom);
    M.spinV = approach(M.spinV || BASE, sp, dt, 0.9);
    if (!reduce) M.spin += M.spinV * dt;
    M.scaleS = approach(M.scaleS, 1 + M.act * (0.045 * M.aro - 0.05 * M.ten) + 0.035 * M.bloom, dt, 0.6);
    V.scale = M.scaleS + M.beat * 0.012 * (0.3 + M.aro);
    V.tilt = TILT0 + (reduce ? 0 : 0.021 * Math.sin(time * 0.11) - 0.087 * M.act * M.aro - 0.035 * M.bloom);
    V.roll = ROLL0 + (reduce ? 0 : 0.016 * Math.sin(time * 0.07 + 1));
    for (let i = 0; i < 4; i++) { const w = waves[i]; waveU[i * 4] = (time - w.t0) * w.sp; waveU[i * 4 + 1] = wAmp(w); waveU[i * 4 + 2] = w.w; }
    if (sweeping) {
      sweep = reduce ? SW1 : Math.min(SW1, sweep + dt * SWS);
      if (sweep >= SW1) { sweeping = false; palA = palB; }
      cssPalette(sweeping ? sweepProg() : 1);
    }
    if (ring) { const s = 1 + M.beat * 0.022 + M.bloom * 0.03 + M.act * M.aro * 0.008; if (Math.abs(s - ringS) > 0.0008) { ringS = s; ring.style.setProperty("--gx-ring-s", s.toFixed(4)); } }
  }
  let ringS = 1;
  const waveLive = () => waves.some(w => wAmp(w) > 0.01);

  /* ---------- 7) สีจากปกเพลง: ไหลจากแกนกลางออกไป ---------- */
  const SW0 = -0.15, SW1 = 1.7, SWS = 0.8, TINT_O = 0.6, BLUSH = rgb([249, 204, 203]);
  let palA = DEF, palB = DEF, sweep = SW1, sweeping = false, palKey, palTok = 0;
  let tintNow = { a: null, b: null, o: 0 }, tintFrom = tintNow, ringNow = BLUSH, ringFrom = BLUSH;
  const sweepProg = () => Math.min(1, Math.max(0, (sweep - SW0) / (1.15 - SW0)));
  const lerp3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const css3 = c => c.map(v => Math.round(Math.min(1, Math.max(0, v)) * 255)).join(",");
  function packPal(p) {
    if (!p._u) Object.defineProperty(p, "_u", { value: { pal: new Float32Array([].concat(...p.pal)), gas: new Float32Array([].concat(...p.gas)), hi: new Float32Array(p.hi) } });
    return p._u;
  }
  function lerpPal(a, b, t) { return { id: "mix", pal: a.pal.map((c, i) => lerp3(c, b.pal[i], t)), gas: a.gas.map((c, i) => lerp3(c, b.gas[i], t)), hi: lerp3(a.hi, b.hi, t), tint: b.tint, ring: b.ring, hue: b.hue, mono: b.mono }; }
  function cssPalette(p) {
    const tb = palB.tint, fa = tintFrom.a || (tb && tb[0]), fb = tintFrom.b || (tb && tb[1]);
    if (tb || fa) {
      const a = tb ? tb[0] : fa, b = tb ? tb[1] : fb;
      tintNow = { a: lerp3(fa || a, a, p), b: lerp3(fb || b, b, p), o: tintFrom.o + ((tb ? TINT_O : 0) - tintFrom.o) * p };
      sky.style.setProperty("--gx-tint-a", css3(tintNow.a)); sky.style.setProperty("--gx-tint-b", css3(tintNow.b)); sky.style.setProperty("--gx-tint-o", tintNow.o.toFixed(3));
    }
    ringNow = lerp3(ringFrom, palB.ring || BLUSH, p);
    if (ring) ring.style.setProperty("--gx-ring", css3(ringNow));
    if (!gl && started) host.style.filter = palB.hue == null ? "" : "hue-rotate(" + Math.round(palB.hue - 350) + "deg)" + (palB.mono ? " saturate(0.25)" : "");
  }
  function applyPalette(p) {
    if (!p || p === palB) return;
    palA = sweeping ? lerpPal(palA, palB, sweepProg()) : palB;
    palB = p; tintFrom = tintNow; ringFrom = ringNow; sweep = SW0; sweeping = true;
    if (!reduce && gl) addWave(0.5, SWS, 0.1, 0.4, time - SW0 / SWS); // คลื่นแสงนำสีใหม่ออกไป
    schedule(true);
  }
  function setTrack(info) {
    const cover = info && info.cover ? String(info.cover).trim() : "";
    if (cover === palKey) return; palKey = cover; const tok = ++palTok;
    if (!cover || !SENSE) { applyPalette(DEF); return; }
    SENSE.palette(cover).then(p => { if (tok === palTok) applyPalette(p || DEF); }, () => { if (tok === palTok) applyPalette(DEF); });
  }
  function attach(el) {
    if (!el || audio === el) return; audio = el;
    const go = () => { ensureAnalysis(); schedule(true); };
    el.addEventListener("play", go); el.addEventListener("playing", go);
    ["pause", "ended", "seeking", "seeked", "waiting"].forEach(ev => el.addEventListener(ev, () => { evReset = true; schedule(true); }));
    el.addEventListener("loadstart", () => { if (curSrc() !== aSrc) { A = null; aSrc = ""; aTok++; } evReset = true; });
    if (!el.paused) go();
  }

  /* ---------- 8) ลูปภาพ ---------- */
  let raf = 0, last = 0, started = false, shown = false, perfN = 0, perfS = 0, perfBad = 0, scaleCss = 1, force = false;
  function schedule() { if (!raf && started && !document.hidden) raf = requestAnimationFrame(loop); }
  function loop(now) {
    raf = 0;
    if (!last) last = now - 16;
    const dtRaw = (now - last) / 1000, busy = M.act > 0.004 || sweeping || M.bloom > 0.01 || waveLive();
    if (gl && !busy && !reduce && dtRaw < 0.031) { raf = requestAnimationFrame(loop); return; } // ตอนไม่มีเพลง วาด ~30 fps พอ ประหยัดแบต
    const dt = Math.min(0.1, Math.max(0, dtRaw)); last = now;
    update(dt, now);
    if (gl) {
      draw();
      if (!shown) { shown = true; requestAnimationFrame(() => host.classList.add("ready")); }
      if (busy && !reduce && dt > 0) { // เครื่องช้า → ลดความละเอียดลงทีละขั้น
        perfS += dt; perfN++;
        if (perfN >= 120) { const avg = perfS / perfN; perfS = perfN = 0; perfBad = avg > 0.026 && time > 4 ? perfBad + 1 : 0; if (perfBad >= 2 && qual > 0.5 && !force) { perfBad = 0; qual *= 0.82; resize(); } }
      }
    } else {
      const s = V.scale; if (Math.abs(s - scaleCss) > 0.0005) { scaleCss = s; host.style.transform = "scale(" + s.toFixed(4) + ")"; }
    }
    const keep = gl ? (!reduce || sweeping) : (busy || sweeping || Math.abs(V.scale - 1) > 0.001);
    if (keep) schedule();
  }
  function start() {
    started = true;
    cv = document.createElement("canvas"); cv.className = "gx-gl"; cv.setAttribute("aria-hidden", "true");
    force = /[?&]gx=webgl\b/.test(location.search); const opts = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: !force };
    if (!/[?&]gx=canvas\b/.test(location.search)) { try { gl = cv.getContext("webgl", opts) || cv.getContext("experimental-webgl", opts); } catch (e) { gl = null; } }
    if (gl) {
      starData = starBuffer(); gasData = gasTexture();
      if (!initGL()) gl = null;
    }
    if (!gl) { cv = null; legacy(); host.style.transition = "opacity 2.2s ease, filter 2s ease"; host.style.transformOrigin = "50% 50%"; cssPalette(1); schedule(); return; }
    wrap.classList.add("gl"); host.appendChild(cv);
    cv.addEventListener("webglcontextlost", e => { e.preventDefault(); if (raf) cancelAnimationFrame(raf); raf = 0; });
    cv.addEventListener("webglcontextrestored", () => { if (initGL()) { resize(); schedule(true); } });
    let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(resize, 120); });
    resize(); schedule(true);
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) { if (raf) cancelAnimationFrame(raf); raf = 0; } else { last = 0; schedule(true); } });
  if (mq && mq.addEventListener) mq.addEventListener("change", e => { reduce = e.matches; schedule(true); });
  setTimeout(start, 0); // ให้หน้าเว็บขึ้นก่อน แล้วค่อยสร้างกาแลคซี

  window.CelestialGalaxy = {
    attach, setTrack,
    get mode() { return gl ? "webgl" : started ? "canvas" : "starting"; },
    _state: () => ({ mode: gl ? "webgl" : "canvas", analysed: !!A, bpm: A ? Math.round(A.bpm) : 0, act: +M.act.toFixed(2), arousal: +M.aro.toFixed(2), valence: +M.val.toFixed(2), tension: +M.ten.toFixed(2), beat: +M.beat.toFixed(2), bloom: +M.bloom.toFixed(2), palette: palB.id, sweeping, dprQuality: +qual.toFixed(2) })
  };
})();
