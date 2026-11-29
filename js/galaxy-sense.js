/* ============================================================
   THE CELESTIAL : PROJECT — "ประสาทสัมผัส" ของกาแลคซี (ใช้คู่กับ js/galaxy.js)
   ------------------------------------------------------------
   ฟังเพลง  : โหลดไฟล์เสียงของเพลงมาถอดรหัสแยกอีกชุด แล้ววิเคราะห์ทั้งเพลงใน Web Worker
              (ไม่แตะเสียงที่กำลังเล่นเลย — เล่นต่อได้ตอนล็อกจอ/เปิดสวิตช์เงียบบน iPhone เหมือนเดิม)
              ได้ข้อมูลรายเฟรม (~23 ms): สเปกตรัม 24 ย่าน · ความดัง · ความสว่างของเสียง · ระดับเสียงทำนอง
              · อารมณ์ (พลัง arousal / สดใส-หม่น valence) · ช่วงบิลด์ก่อนดรอป
              และเหตุการณ์: บีต (+ จังหวะแรกของห้อง) · กระเดื่อง · ไฮแฮต/สแนร์ · ดรอป
   ดูปกเพลง : ย่อปกเหลือ 40×40 จับกลุ่มสีใน OKLab (k-means) เลือกสีเด่น/สีรอง แล้วแปลงเป็นชุดสีของกาแลคซี
   ============================================================ */
(function () {
  "use strict";

  /* ---------- 1) ตัววิเคราะห์เสียง — ต้องอยู่ได้ด้วยตัวเอง (ถูกคัดลอกไปรันใน Worker) ---------- */
  function ANALYZE(pcm, sr) {
    var i, j, k, b, f, n, L, v, s;
    function clamp(x, a, z) { return x < a ? a : x > z ? z : x; }
    function pct(arr, q) { var c = Float32Array.from(arr).sort(); return c.length ? c[Math.round(clamp(q, 0, 1) * (c.length - 1))] : 0; }
    function blur(src, r) { // กล่อง 3 รอบ ≈ เกาส์เซียน σ≈r
      r = Math.max(1, Math.round(r)); var nn = src.length, a = Float32Array.from(src), t = new Float32Array(nn), w = 2 * r + 1;
      for (var pass = 0; pass < 3; pass++) {
        var sum = 0, x;
        for (x = -r; x <= r; x++) sum += a[clamp(x, 0, nn - 1)];
        for (x = 0; x < nn; x++) { t[x] = sum / w; sum += a[Math.min(nn - 1, x + r + 1)] - a[Math.max(0, x - r)]; }
        var tmp = a; a = t; t = tmp;
      }
      return a;
    }
    function u8(arr) { var o = new Uint8Array(arr.length); for (var q = 0; q < arr.length; q++) o[q] = Math.round(clamp(arr[q], 0, 1) * 255); return o; }

    // ลดอัตราสุ่มให้เหลือ ~22 kHz (พอสำหรับภาพ และเร็วขึ้นเท่าตัว)
    var step = sr > 32000 ? Math.round(sr / 22050) : 1;
    if (step > 1) {
      n = Math.floor(pcm.length / step); var dec = new Float32Array(n);
      for (i = 0, j = 0; i < n; i++) { s = 0; for (k = 0; k < step; k++) s += pcm[j++]; dec[i] = s / step; }
      pcm = dec; sr = sr / step;
    }
    var N = 1024, H = 512, HALF = 512, binHz = sr / N, hop = H / sr, t0 = N / 2 / sr;
    if (pcm.length < N + H) { var pad = new Float32Array(N + H); pad.set(pcm); pcm = pad; }
    var F = Math.max(2, Math.floor((pcm.length - N) / H) + 1);

    // FFT radix-2
    var rev = new Uint16Array(N); for (i = 0; i < N; i++) { var x0 = i, y0 = 0; for (k = 0; k < 10; k++) { y0 = (y0 << 1) | (x0 & 1); x0 >>= 1; } rev[i] = y0; }
    var cosT = new Float32Array(HALF), sinT = new Float32Array(HALF);
    for (i = 0; i < HALF; i++) { cosT[i] = Math.cos(2 * Math.PI * i / N); sinT[i] = -Math.sin(2 * Math.PI * i / N); }
    var win = new Float32Array(N); for (i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1));
    var re = new Float32Array(N), im = new Float32Array(N), mag = new Float32Array(HALF), plm = new Float32Array(HALF);
    function fft() {
      for (var a = 0; a < N; a++) { var z = rev[a]; if (z > a) { var tr = re[a]; re[a] = re[z]; re[z] = tr; tr = im[a]; im[a] = im[z]; im[z] = tr; } }
      for (var size = 2; size <= N; size <<= 1) {
        var half = size >> 1, ts = N / size;
        for (var st = 0; st < N; st += size) for (var q = 0, tw = 0; q < half; q++, tw += ts) {
          var p1 = st + q, p2 = p1 + half, c = cosT[tw], sn = sinT[tw];
          var xr = re[p2] * c - im[p2] * sn, xi = re[p2] * sn + im[p2] * c;
          re[p2] = re[p1] - xr; im[p2] = im[p1] - xi; re[p1] += xr; im[p1] += xi;
        }
      }
    }

    // ย่านความถี่แบบ log 40 Hz – 11 kHz
    var NB = 24, fLo = 40, fHi = Math.min(11000, sr * 0.48), bLo = new Uint16Array(NB), bHi = new Uint16Array(NB);
    for (b = 0; b < NB; b++) {
      var e0 = fLo * Math.pow(fHi / fLo, b / NB), e1 = fLo * Math.pow(fHi / fLo, (b + 1) / NB);
      var k0 = Math.max(1, Math.round(e0 / binHz)), k1 = Math.max(k0 + 1, Math.round(e1 / binHz));
      bLo[b] = Math.min(HALF - 1, k0); bHi[b] = Math.min(HALF, k1);
    }
    var kLo = Math.round(170 / binHz), kHi = Math.round(2600 / binHz), kP0 = Math.round(110 / binHz), kP1 = Math.round(1400 / binHz);
    var kC0 = Math.round(60 / binHz), kC1 = Math.min(HALF - 1, Math.round(2200 / binHz)), pc = new Int8Array(HALF);
    for (k = 0; k < HALF; k++) pc[k] = k < kC0 || k > kC1 ? -1 : (((Math.round(12 * Math.log2(k * binHz / 440) + 69)) % 12) + 12) % 12;

    var bandDB = new Float32Array(F * NB), rmsDB = new Float32Array(F), flux = new Float32Array(F), fluxLo = new Float32Array(F), fluxHi = new Float32Array(F);
    var cent = new Float32Array(F), pitch = new Float32Array(F), conf = new Float32Array(F), chroma = new Float32Array(F * 12), norm = 4 / N;
    for (f = 0; f < F; f++) {
      var off = f * H, ss = 0;
      for (i = 0; i < N; i++) { v = pcm[off + i]; ss += v * v; re[i] = v * win[i]; im[i] = 0; }
      rmsDB[f] = 10 * Math.log10(ss / N + 1e-10);
      fft();
      var sm = 0, sk = 0, fl = 0, flo = 0, fhi = 0;
      for (k = 1; k < HALF; k++) {
        var mg = Math.sqrt(re[k] * re[k] + im[k] * im[k]) * norm; mag[k] = mg;
        var lm = Math.log(1 + 1000 * mg), dd = lm - plm[k];
        if (dd > 0 && f > 0) { fl += dd; if (k <= kLo) flo += dd; else if (k >= kHi) fhi += dd; }
        plm[k] = lm; sm += mg; sk += mg * k;
      }
      flux[f] = fl; fluxLo[f] = flo; fluxHi[f] = fhi; cent[f] = sm > 1e-7 ? sk / sm * binHz : 0;
      for (b = 0; b < NB; b++) { var pw = 0; for (k = bLo[b]; k < bHi[b]; k++) pw += mag[k] * mag[k]; bandDB[f * NB + b] = 10 * Math.log10(pw / (bHi[b] - bLo[b]) + 1e-10); }
      for (k = kC0; k <= kC1; k++) if (pc[k] >= 0) chroma[f * 12 + pc[k]] += mag[k] * mag[k];
      // ทำนอง: ยอดสเปกตรัมที่มีฮาร์มอนิกหนุน ช่วง 110–1400 Hz
      var best = 0, bk = kP0, tot = 0;
      for (k = kP0; k <= kP1; k++) {
        var hs = mag[k] + 0.6 * (2 * k < HALF ? mag[2 * k] : 0) + 0.35 * (3 * k < HALF ? mag[3 * k] : 0);
        tot += mag[k]; if (hs > best) { best = hs; bk = k; }
      }
      var kk = bk;
      if (bk > kP0 && bk < kP1) { var a1 = mag[bk - 1], a2 = mag[bk], a3 = mag[bk + 1], den = a1 - 2 * a2 + a3; if (den < 0) kk = bk + 0.5 * (a1 - a3) / den; }
      pitch[f] = kk * binHz; conf[f] = mag[bk] / (tot / (kP1 - kP0 + 1) + 1e-9);
    }

    // สเปกตรัม: ปรับตามเพลงนี้เอง (60%) + ภาพรวมทั้งเพลง (40%)
    var bands = new Uint8Array(F * NB), col = new Float32Array(F), gLo = pct(bandDB, 0.3), gHi = pct(bandDB, 0.995);
    for (b = 0; b < NB; b++) {
      for (f = 0; f < F; f++) col[f] = bandDB[f * NB + b];
      var lo = pct(col, 0.2), hi = pct(col, 0.985); if (hi - lo < 9) lo = hi - 9;
      for (f = 0; f < F; f++) { v = col[f]; bands[f * NB + b] = Math.round(clamp(0.62 * (v - lo) / (hi - lo) + 0.38 * (v - gLo) / Math.max(9, gHi - gLo), 0, 1) * 255); }
    }
    // ความดัง (เทียบในเพลง + ค่าจริง dBFS) — เฉลี่ยพลังงาน ~0.15 วิ ก่อน ให้ใกล้ความดังที่หูรับรู้
    var pwr = new Float32Array(F); for (f = 0; f < F; f++) pwr[f] = Math.pow(10, rmsDB[f] / 10);
    pwr = blur(pwr, 0.15 / hop); for (f = 0; f < F; f++) rmsDB[f] = 10 * Math.log10(pwr[f] + 1e-10);
    var lLo = pct(rmsDB, 0.06), lHi = pct(rmsDB, 0.985); if (lHi - lLo < 8) lLo = lHi - 8;
    var loud = new Float32Array(F), loudAbs = new Float32Array(F);
    for (f = 0; f < F; f++) { loud[f] = clamp((rmsDB[f] - lLo) / (lHi - lLo), 0, 1); loudAbs[f] = clamp((rmsDB[f] + 34) / 26, 0, 1); }

    // onset envelopes
    function normP(a, q) { var p = pct(a, q) || 1e-6, o = new Float32Array(a.length); for (var z = 0; z < a.length; z++) o[z] = a[z] / p; return o; }
    var fx = normP(flux, 0.98), fL = normP(fluxLo, 0.98), fH = normP(fluxHi, 0.98), env = new Float32Array(F);
    for (f = 0; f < F; f++) env[f] = 0.6 * fx[f] + 0.4 * fL[f];
    var evT = function (fi) { return Math.max(0, (fi - 0.5) * hop + t0); };
    function pick(e, mul, add, gapS) {
      var out = [], nn = e.length, cs = new Float64Array(nn + 1), last = -1e9, gap = Math.round(gapS / hop), w = Math.round(0.35 / hop);
      for (var z = 0; z < nn; z++) cs[z + 1] = cs[z] + e[z];
      for (z = 2; z < nn - 2; z++) {
        if (loud[z] < 0.06) continue;
        var a = Math.max(0, z - w), c = Math.min(nn, z + w + 1), thr = (cs[c] - cs[a]) / (c - a) * mul + add, val = e[z];
        if (val > thr && val >= e[z - 1] && val > e[z + 1] && val >= e[z - 2] && val >= e[z + 2] && z - last >= gap) {
          out.push(evT(z), clamp((val - thr) / (thr + 0.35), 0.08, 1)); last = z;
        }
      }
      return new Float32Array(out);
    }
    var kicks = pick(fL, 1.45, 0.12, 0.17), hits = pick(fH, 1.35, 0.1, 0.07);

    // จังหวะ (BPM) จาก autocorrelation แล้วหาตำแหน่งบีตด้วย dynamic programming (Ellis 2007)
    // ใช้ย่านต่ำ (กระเดื่อง/เบส) เป็นหลัก กันไม่ให้ไปล็อกกับไฮแฮตที่ตีครึ่งจังหวะ
    var envB = new Float32Array(F); for (f = 0; f < F; f++) envB[f] = 0.35 * fx[f] + 0.65 * fL[f];
    var mu = 0, sd = 0; for (f = 0; f < F; f++) mu += envB[f]; mu /= F;
    for (f = 0; f < F; f++) sd += (envB[f] - mu) * (envB[f] - mu); sd = Math.sqrt(sd / F) || 1;
    var oe = new Float32Array(F); for (f = 0; f < F; f++) oe[f] = (envB[f] - mu) / sd;
    var minL = Math.max(2, Math.floor(60 / 200 / hop)), maxL = Math.ceil(60 / 58 / hop), ac = new Float32Array(maxL + 2);
    for (L = minL - 1; L <= maxL + 1; L++) { s = 0; for (f = 0; f + L < F; f++) s += oe[f] * oe[f + L]; ac[L] = s / Math.max(1, F - L); }
    var bestL = Math.round(60 / 120 / hop), bestS = -1e9;
    for (L = minL; L <= maxL; L++) {
      var bpmL = 60 / (L * hop), wgt = Math.exp(-0.5 * Math.pow(Math.log2(bpmL / 118) / 0.85, 2)), sc = ac[L] * wgt;
      if (sc > bestS && ac[L] >= ac[L - 1] && ac[L] >= ac[L + 1]) { bestS = sc; bestL = L; }
    }
    var period = bestL; { var q1 = ac[bestL - 1], q2 = ac[bestL], q3 = ac[bestL + 1], dn = q1 - 2 * q2 + q3; if (dn < 0) period = bestL + clamp(0.5 * (q1 - q3) / dn, -0.5, 0.5); }
    var bpm = 60 / (period * hop);
    var lsc = blur(oe, Math.max(1, period / 16)), cum = new Float32Array(F), back = new Int32Array(F);
    var pLo = Math.max(1, Math.round(period / 2)), pHi = Math.round(period * 2), txw = new Float32Array(pHi + 1);
    for (L = pLo; L <= pHi; L++) { var lr = Math.log(L / period); txw[L] = -100 * lr * lr; }
    for (f = 0; f < F; f++) {
      var bb = -1e9, bi = -1;
      for (L = pLo; L <= pHi && f - L >= 0; L++) { v = cum[f - L] + txw[L]; if (v > bb) { bb = v; bi = f - L; } }
      if (bi >= 0 && bb > 0) { cum[f] = lsc[f] + bb; back[f] = bi; } else { cum[f] = lsc[f]; back[f] = -1; }
    }
    var end = F - 1, endV = -1e9; for (f = Math.max(0, F - Math.round(period * 1.5)); f < F; f++) if (cum[f] > endV) { endV = cum[f]; end = f; }
    var bf = []; for (var cur = end; cur >= 0; cur = back[cur]) bf.push(cur); bf.reverse();
    var loudS = blur(loud, 1.1 / hop), keep = [];
    for (i = 0; i < bf.length; i++) if (loudS[bf[i]] > 0.05) keep.push(bf[i]);
    var phase = 0, phS = -1;
    for (var ph = 0; ph < 4; ph++) { s = 0; for (i = ph; i < keep.length; i += 4) s += fL[keep[i]] + 0.5 * loud[keep[i]]; if (s > phS) { phS = s; phase = ph; } }
    var beats = new Float32Array(keep.length * 3);
    for (i = 0; i < keep.length; i++) {
      var fb = keep[i], pk = Math.max(env[Math.max(0, fb - 1)], env[fb], env[Math.min(F - 1, fb + 1)]);
      beats[i * 3] = evT(fb); beats[i * 3 + 1] = clamp(0.3 + 0.35 * Math.min(1, pk) + 0.35 * loud[fb], 0, 1); beats[i * 3 + 2] = (i - phase) % 4 === 0 ? 1 : 0;
    }

    // ความสว่างของเสียง (spectral centroid)
    var lc = new Float32Array(F), lastC = Math.log2(1500);
    for (f = 0; f < F; f++) { if (cent[f] > 40 && loud[f] > 0.05) lastC = Math.log2(cent[f]); lc[f] = lastC; }
    var cLo = pct(lc, 0.1), cHi = pct(lc, 0.95), bright = new Float32Array(F);
    for (f = 0; f < F; f++) bright[f] = clamp((lc[f] - cLo) / (cHi - cLo + 1e-6), 0, 1);
    var brS = blur(bright, 2 / hop);

    // ทำนอง: ระดับเสียง (0 ต่ำ → 1 สูง) + ความชัดของโน้ต
    var pN = new Float32Array(F), cN = new Float32Array(F);
    for (f = 0; f < F; f++) { pN[f] = clamp(Math.log2(Math.max(110, pitch[f]) / 110) / Math.log2(1400 / 110), 0, 1); cN[f] = loud[f] > 0.1 ? clamp((conf[f] - 2.5) / 9, 0, 1) : 0; }
    var pM = new Float32Array(F);
    for (f = 0; f < F; f++) { var a0 = pN[Math.max(0, f - 1)], b0 = pN[f], c0 = pN[Math.min(F - 1, f + 1)]; pM[f] = Math.max(Math.min(a0, b0), Math.min(Math.max(a0, b0), c0)); }
    cN = blur(cN, 1);

    // พลัง (arousal): ความดัง + ความถี่ของจังหวะ + ความเร็วเพลง
    var dens = blur(env, 1.6 / hop), dHi = pct(dens, 0.97) || 1, absS = blur(loudAbs, 1.1 / hop), tempoF = clamp((bpm - 72) / 70, 0, 1), aro = new Float32Array(F);
    for (f = 0; f < F; f++) aro[f] = clamp(0.62 * (0.65 * loudS[f] + 0.35 * clamp(dens[f] / dHi, 0, 1)) + 0.38 * (0.6 * absS[f] + 0.4 * tempoF), 0, 1);

    // สดใส-หม่น (valence): โหมดเมเจอร์/ไมเนอร์จาก chroma + ความสว่างของเสียง + ความเร็ว
    var KMAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], KMIN = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
    function prep(p) { var m = 0, z; for (z = 0; z < 12; z++) m += p[z]; m /= 12; var o = [], nr = 0; for (z = 0; z < 12; z++) { o.push(p[z] - m); nr += (p[z] - m) * (p[z] - m); } nr = Math.sqrt(nr); for (z = 0; z < 12; z++) o[z] /= nr; return o; }
    var PMAJ = prep(KMAJ), PMIN = prep(KMIN), chS = [];
    for (k = 0; k < 12; k++) { var tr12 = new Float32Array(F); for (f = 0; f < F; f++) tr12[f] = Math.sqrt(chroma[f * 12 + k]); chS.push(blur(tr12, 4 / hop)); }
    var mode = new Float32Array(F), lastM = 0, xs = new Array(12);
    for (f = 0; f < F; f++) {
      if (f % 4 === 0) {
        var m0 = 0; for (k = 0; k < 12; k++) { xs[k] = chS[k][f]; m0 += xs[k]; } m0 /= 12;
        var nx = 0; for (k = 0; k < 12; k++) { xs[k] -= m0; nx += xs[k] * xs[k]; } nx = Math.sqrt(nx);
        if (nx > 1e-6) {
          var rMaj = -2, rMin = -2;
          for (var key = 0; key < 12; key++) { var sM = 0, sN = 0; for (k = 0; k < 12; k++) { var idx = (k - key + 12) % 12; sM += xs[k] * PMAJ[idx]; sN += xs[k] * PMIN[idx]; } if (sM > rMaj) rMaj = sM; if (sN > rMin) rMin = sN; }
          lastM = clamp((rMaj - rMin) / nx * 3.5, -1, 1);
        }
      }
      mode[f] = lastM;
    }
    var modeS = blur(mode, 3 / hop), val = new Float32Array(F);
    for (f = 0; f < F; f++) val[f] = clamp(0.5 + 0.3 * modeS[f] + 0.32 * (brS[f] - 0.5) + 0.2 * (tempoF - 0.5), 0, 1);

    // ดรอป: พลังพุ่งขึ้นทันที หลังช่วงเงียบ/บิลด์ → ช่วงก่อนหน้า 2.6 วินาทีเป็น "แรงตึง" (tension)
    var fast = blur(loud, 0.3 / hop), csF = new Float64Array(F + 1); for (f = 0; f < F; f++) csF[f + 1] = csF[f] + fast[f];
    var wBefore = Math.round(2.4 / hop), wGap = Math.round(0.4 / hop), wAfter = Math.round(0.9 / hop), rise = new Float32Array(F), aft = new Float32Array(F);
    for (f = wBefore; f < F - wAfter; f++) {
      var m1 = (csF[f + wAfter] - csF[f]) / wAfter, m2 = (csF[f - wGap] - csF[f - wBefore]) / (wBefore - wGap);
      rise[f] = m1 - m2; aft[f] = m1;
    }
    var drops = [], lastD = -1e9, nb3 = Math.round(3 / hop);
    for (f = 0; f < F; f++) {
      if (rise[f] < 0.28 || aft[f] < 0.5 || f - lastD < Math.round(8 / hop)) continue;
      var isMax = true; for (j = Math.max(0, f - nb3); j < Math.min(F, f + nb3); j++) if (rise[j] > rise[f]) { isMax = false; break; }
      if (!isMax) continue;
      var snap = f, sv = -1, sw = Math.round(0.2 / hop); for (j = Math.max(0, f - sw); j < Math.min(F, f + sw); j++) if (fL[j] > sv) { sv = fL[j]; snap = j; }
      drops.push(evT(snap)); lastD = f;
    }
    var ten = new Float32Array(F), wT = Math.round(2.6 / hop);
    for (i = 0; i < drops.length; i++) {
      var df = Math.round((drops[i] - t0) / hop + 0.5);
      for (f = Math.max(0, df - wT); f < Math.min(F, df); f++) { var xT = (f - (df - wT)) / wT; ten[f] = Math.max(ten[f], Math.pow(xT, 2.2)); }
    }

    return {
      hop: hop, t0: t0, frames: F, nb: NB, bpm: bpm, duration: pcm.length / sr,
      bands: bands, loud: u8(loud), bright: u8(brS), pitch: u8(pM), conf: u8(cN), arousal: u8(aro), valence: u8(val), tension: u8(ten),
      beats: beats, kicks: kicks, hits: hits, drops: new Float32Array(drops)
    };
  }

  /* ---------- 2) เรียกใช้: Worker (ถ้าได้) ไม่งั้นรันในหน้าเว็บ ---------- */
  let worker = null, wid = 0; const pending = new Map();
  function getWorker() {
    if (worker !== null) return worker;
    try {
      const code = "\"use strict\";\n" + ANALYZE.toString() +
        "\nself.onmessage=function(e){try{var r=ANALYZE(e.data.pcm,e.data.sr),tr=[];for(var k in r)if(r[k]&&r[k].buffer)tr.push(r[k].buffer);self.postMessage({id:e.data.id,r:r},tr)}catch(err){self.postMessage({id:e.data.id,err:String(err&&err.message||err)})}};";
      worker = new Worker(URL.createObjectURL(new Blob([code], { type: "text/javascript" })));
      worker.onmessage = e => { const p = pending.get(e.data.id); if (!p) return; pending.delete(e.data.id); e.data.err ? p.rej(new Error(e.data.err)) : p.res(e.data.r); };
      worker.onerror = e => { if (e && e.preventDefault) e.preventDefault(); worker = false; pending.forEach(p => p.rej(new Error("worker failed"))); pending.clear(); };
    } catch (e) { worker = false; }
    return worker;
  }
  function runAnalysis(pcm, sr) {
    const w = getWorker();
    if (!w) return new Promise((res, rej) => setTimeout(() => { try { res(ANALYZE(pcm, sr)); } catch (e) { rej(e); } }, 30));
    return new Promise((res, rej) => { const id = ++wid; pending.set(id, { res, rej }); w.postMessage({ id, pcm, sr }, [pcm.buffer]); });
  }
  async function decode(ab) {
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!OAC) throw new Error("เบราว์เซอร์ไม่รองรับ OfflineAudioContext");
    let ctx; try { ctx = new OAC(1, 1, 22050); } catch (e) { ctx = new OAC(1, 1, 44100); } // ถอดรหัสแล้ว resample เหลือ 22.05 kHz ประหยัดหน่วยความจำ
    const buf = await new Promise((res, rej) => { try { const p = ctx.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); } catch (e) { rej(e); } });
    const n = buf.length, ch = buf.numberOfChannels, out = new Float32Array(n);
    for (let c = 0; c < ch; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) out[i] += d[i]; }
    if (ch > 1) for (let i = 0; i < n; i++) out[i] /= ch;
    return { pcm: out, sr: buf.sampleRate };
  }
  const audioCache = new Map();
  function analyze(src) {
    if (audioCache.has(src)) return audioCache.get(src);
    const job = (async () => {
      const r = await fetch(src); if (!r.ok) throw new Error("HTTP " + r.status);
      const ab = await r.arrayBuffer(); if (ab.byteLength > 80e6) throw new Error("ไฟล์ใหญ่เกินไปสำหรับการวิเคราะห์");
      const d = await decode(ab);
      return runAnalysis(d.pcm, d.sr);
    })();
    audioCache.set(src, job);
    if (audioCache.size > 8) audioCache.delete(audioCache.keys().next().value);
    return job;
  }

  /* ---------- 3) สีจากปกเพลง ---------- */
  const s2l = c => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  const l2s = c => c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  function rgb2lab(r, g, b) {
    r = s2l(r); g = s2l(g); b = s2l(b);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
  }
  function lab2lin(L, a, b) {
    const l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3), m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3), s = Math.pow(L - 0.0894841775 * a - 1.2914855480 * b, 3);
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
  }
  function lchRGB(L, C, h) { // OKLCH → sRGB 0..1 (ลดความสดจนอยู่ในขอบเขตสีจอ)
    let a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180), c = lab2lin(L, a, b);
    for (let i = 0; i < 18 && c.some(x => x < -1e-4 || x > 1.0001); i++) { a *= 0.9; b *= 0.9; c = lab2lin(L, a, b); }
    return c.map(x => Math.round(l2s(Math.min(1, Math.max(0, x))) * 1000) / 1000);
  }
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const hueDist = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
  const mixHue = (a, b, t) => { let d = ((b - a) % 360 + 540) % 360 - 180; return (a + d * t + 360) % 360; };
  const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
  const rgb = a => a.map(v => v / 255);
  // ชุดสีเดิมของเว็บ (ใช้เมื่อเพลงไม่มีปก) — ตรงกับกาแลคซีเวอร์ชันก่อน
  const DEFAULT = {
    id: "default", mono: false,
    pal: [[255, 244, 236], [255, 214, 210], [249, 170, 190], [214, 120, 170], [150, 150, 230], [120, 210, 228]].map(rgb),
    gas: [[205, 84, 128], [134, 221, 228], [120, 60, 110]].map(rgb),
    hi: rgb([255, 238, 242]), tint: null, ring: null, hue: null
  };
  function build(D, A, Lt, mono, id) {
    const cD = mono ? 0.02 : clamp(D.C * 1.05, 0.07, 0.19), cA = mono ? 0.016 : clamp(A.C, 0.05, 0.17);
    const hD = D.h, hA = mono ? (D.h + 20) % 360 : A.h, hL = Lt && !mono ? Lt.h : hD, hM = mixHue(hD, hA, 0.55);
    return {
      id, mono,
      pal: [lchRGB(0.97, Math.min(0.028, cD * 0.22), hL), lchRGB(0.9, cD * 0.42, hD), lchRGB(0.8, cD * 0.75, hD), lchRGB(0.68, cD, hD), lchRGB(0.68, (cD + cA) * 0.48, hM), lchRGB(0.8, cA * 0.85, hA)],
      gas: [lchRGB(0.58, cD * 1.15, hD), lchRGB(0.74, cA * 0.95, hA), lchRGB(0.42, (cD + cA) * 0.45, mixHue(hD, hA, 0.3))],
      hi: lchRGB(0.95, mono ? 0.012 : Math.min(0.07, cD * 0.5), hL),
      tint: [lchRGB(0.62, mono ? 0 : cD * 1.1, hD), lchRGB(0.6, mono ? 0 : cA, hA)],
      ring: lchRGB(0.88, mono ? 0.01 : cD * 0.45, hD),
      hue: hD
    };
  }
  function fromPixels(px, id) {
    const pts = [];
    for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 127) pts.push(rgb2lab(px[i] / 255, px[i + 1] / 255, px[i + 2] / 255));
    if (pts.length < 16) return null;
    const K = 6, d2 = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
    const mean = [0, 0, 0]; pts.forEach(p => { mean[0] += p[0]; mean[1] += p[1]; mean[2] += p[2]; }); mean.forEach((v, i) => mean[i] = v / pts.length);
    const cents = [mean.slice()];
    while (cents.length < K) { let bi = 0, bd = -1; pts.forEach((p, i) => { let m = Infinity; cents.forEach(c => { m = Math.min(m, d2(p, c)); }); if (m > bd) { bd = m; bi = i; } }); cents.push(pts[bi].slice()); }
    const asg = new Int8Array(pts.length), cnt = new Array(K).fill(0);
    for (let it = 0; it < 14; it++) {
      const sum = cents.map(() => [0, 0, 0]); cnt.fill(0);
      pts.forEach((p, i) => { let bk = 0, bd = Infinity; cents.forEach((c, k) => { const d = d2(p, c); if (d < bd) { bd = d; bk = k; } }); asg[i] = bk; cnt[bk]++; sum[bk][0] += p[0]; sum[bk][1] += p[1]; sum[bk][2] += p[2]; });
      cents.forEach((c, k) => { if (cnt[k]) { c[0] = sum[k][0] / cnt[k]; c[1] = sum[k][1] / cnt[k]; c[2] = sum[k][2] / cnt[k]; } });
    }
    const cl = cents.map((c, k) => ({ L: c[0], C: Math.hypot(c[1], c[2]), h: (Math.atan2(c[2], c[1]) * 180 / Math.PI + 360) % 360, n: cnt[k] / pts.length })).filter(c => c.n > 0.01);
    const score = c => c.n * (0.12 + Math.min(c.C, 0.25) * 7) * (c.L < 0.14 ? 0.25 : c.L > 0.96 ? 0.4 : 1);
    const D = cl.reduce((a, c) => score(c) > score(a) ? c : a, cl[0]);
    const maxC = cl.reduce((m, c) => c.n > 0.03 ? Math.max(m, c.C) : m, 0), mono = maxC < 0.035;
    let A = null, aS = -1;
    cl.forEach(c => { if (c === D || c.n < 0.02 || c.C < 0.03) return; const s = score(c) * (0.25 + smooth(12, 55, hueDist(c.h, D.h))); if (s > aS) { aS = s; A = c; } });
    if (!A || hueDist(A.h, D.h) < 8) A = { h: (D.h + 24) % 360, C: D.C * 0.8 }; // สีเดียวทั้งปก → ใช้สีข้างเคียงให้มีมิติ
    const Lt = cl.filter(c => c.n > 0.02 && c.L > 0.55).sort((a, b) => (b.L + b.C * 1.5) - (a.L + a.C * 1.5))[0] || null;
    return build(D, A, Lt, mono, id);
  }
  function loadImg(url, cors) {
    return new Promise((res, rej) => {
      const im = new Image(); if (cors) im.crossOrigin = "anonymous";
      const to = setTimeout(() => rej(new Error("timeout")), 9000);
      im.onload = () => { clearTimeout(to); res(im); }; im.onerror = () => { clearTimeout(to); rej(new Error("img")); };
      im.src = url;
    });
  }
  function readPixels(im) {
    const S = 40, c = document.createElement("canvas"); c.width = c.height = S;
    const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0, S, S);
    return x.getImageData(0, 0, S, S).data; // ปกจากเว็บที่ไม่อนุญาต CORS จะ throw ตรงนี้
  }
  function sameOrigin(u) { try { const p = new URL(u, location.href); return p.protocol === "blob:" || p.protocol === "data:" || p.origin === location.origin; } catch (e) { return false; } }
  async function pixelsOf(src, id) {
    const C = window.Celestial || {}, tries = [];
    if (sameOrigin(src)) tries.push(() => loadImg(src, false));
    else if (id) {
      tries.push(() => loadImg("https://lh3.googleusercontent.com/d/" + id + "=w128", true));
      if (C.LIVE && C.proxyImg) tries.push(() => C.proxyImg(id).then(u => loadImg(u, false))); // ผ่าน Apps Script (ใช้แคชเดียวกับรูปบนหน้า)
    } else tries.push(() => loadImg(src, true));
    for (const t of tries) { try { return readPixels(await t()); } catch (e) { } }
    return null;
  }
  const palCache = new Map();
  function palette(src) {
    src = String(src || "").trim(); if (!src) return Promise.resolve(DEFAULT);
    const C = window.Celestial || {}, id = C.driveImgId ? C.driveImgId(src) : "", key = id || src;
    if (palCache.has(key)) return palCache.get(key);
    const job = pixelsOf(src, id).then(px => (px && fromPixels(px, key)) || DEFAULT, () => DEFAULT);
    palCache.set(key, job); return job;
  }

  window.GalaxySense = { analyze, palette, DEFAULT, _analyzePCM: ANALYZE, _fromPixels: fromPixels };
})();
