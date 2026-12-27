// 윤목 굴리기: 누운 오각기둥을 입체로 계산해 캔버스에 그린다. 면마다 1~5의 눈금이 있고, 멈추면 나온 면이 앞을 본다
//   길이의 단위는 오각형의 반지름(가운데에서 모서리까지). x: 막대의 길이 쪽, y: 위, z: 보는 사람 쪽
const Yunmok = (() => {
  const W = 600, H = 380, MS = 1500, U = Math.PI / 180, L = 3.2, STEPS = 5, SIDE = 2 * Math.sin(36 * U), APO = Math.cos(36 * U), EYE = 47 * U, SCALE = 53, FAR = 20;
  const TOTAL = STEPS * 72, LAND = .86; // LAND: 마지막 면이 바닥에 닿는 때. 그 뒤로는 까딱이다 멈춘다
  // 구른 각도. 처음에는 빠르고 갈수록 느려지며, 모서리로 설 때 느리고 넘어갈 때 빠르다
  const turn = p => { if (p >= 1) return TOTAL; if (p < LAND) { const q = p / LAND, u = TOTAL * (1.55 * q - .55 * q * q); return u - 5.5 * q * Math.sin(u / 72 * 2 * Math.PI); } const q = (p - LAND) / (1 - LAND); return TOTAL + 7 * Math.sin(q * 2.5 * Math.PI) * (1 - q) ** 2; };
  // 바닥에 닿은 모서리를 축으로 넘어갈 때 막대 가운데의 자리
  function center(deg) { const k = Math.floor(deg / 72), a = (126 - (deg - k * 72)) * U; return { z: (k + .5 - STEPS) * SIDE + Math.cos(a), y: Math.sin(a) }; }
  function paint(cv, n, p = 1) {
    const c = cv.getContext('2d'), r = cv.width / W; c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, W, H);
    const deg = turn(p), o = center(deg), left = (TOTAL - deg) * U, yaw = (-27 - 12 * (1 - Math.min(1, p / LAND)) ** 1.5) * U, cy = Math.cos(yaw), sy = Math.sin(yaw), hop = p < .3 ? .45 * Math.sin(p / .3 * Math.PI) : 0;
    const eye = ([x, y, z]) => { const X = x * cy + (z - o.z * .7) * sy, Z = -x * sy + z * cy; return [X, y * Math.cos(EYE) - Z * Math.sin(EYE), y * Math.sin(EYE) + Z * Math.cos(EYE)]; };
    const at = q => { const [x, y, d] = eye(q), f = SCALE * FAR / (FAR - d); return [W / 2 + x * f, H * .68 - y * f]; };
    const path = l => { c.beginPath(); l.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](...at(q))); c.closePath(); };
    const edge = i => { const a = (90 + 72 * i) * U + left; return [o.y + hop + Math.sin(a), o.z + Math.cos(a)]; }, E = [0, 1, 2, 3, 4].map(edge); // 모서리 i와 i+1 사이가 면 i
    c.globalAlpha = Math.min(1, p / .08);
    // 그림자: 빛은 왼쪽 위 뒤에서 온다
    const sh = []; for (const x of [-L, L]) for (const [y, z] of E) sh.push(at([x + y * .35, 0, z + y * .3])); c.save(); c.shadowColor = `rgba(60,38,16,${.3 - hop * .16})`; c.shadowBlur = (14 + hop * 16) * r; c.shadowOffsetX = 2000 * r; c.fillStyle = '#000'; hull(sh).forEach(([x, y], i) => i ? c.lineTo(x - 2000, y) : (c.beginPath(), c.moveTo(x - 2000, y))); c.fill(); c.restore(); // 흐린 그림자만 남긴다. filter는 사파리에서 안 될 수 있다
    const face = (q, nx, ny, nz) => { const v = eye([nx, ny, nz])[2]; if (v <= .02) return 0; const l = Math.max(0, -.3 * nx + .8 * ny + .5 * nz); return .5 + .5 * l; }, tint = (l, a = [214, 163, 98]) => `rgb(${a.map(x => Math.round(Math.min(255, x * l * 1.08))).join()})`;
    // 양 끝의 오각형
    for (const s of [-1, 1]) { const l = face(0, s, 0, 0); if (!l) continue; path(E.map(([y, z]) => [s * L, y, z])); c.fillStyle = tint(l + .27, [226, 180, 122]); c.fill(); for (const k of [.72, .46, .22]) { path(E.map(([y, z]) => [s * L, o.y + hop + (y - o.y - hop) * k, o.z + (z - o.z) * k])); c.strokeStyle = 'rgba(110,66,24,.35)'; c.lineWidth = 1; c.stroke(); } path(E.map(([y, z]) => [s * L, y, z])); c.strokeStyle = 'rgba(70,40,14,.8)'; c.lineWidth = 1.6; c.lineJoin = 'round'; c.stroke(); }
    // 옆면 다섯
    for (let i = 0; i < 5; i++) {
      const a = (126 + 72 * i) * U + left, l = face(0, 0, Math.sin(a), Math.cos(a)); if (!l) continue; const A = E[i], B = E[(i + 1) % 5], on = (x, t) => [x, A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t], num = (i - 4 + 5 + n - 1) % 5 + 1; // 면 4가 멈췄을 때 앞을 본다
      path([on(-L, 0), on(L, 0), on(L, 1), on(-L, 1)]); c.fillStyle = tint(l); c.fill(); c.save(); c.clip();
      for (let g = 0; g < 7; g++) { const t = (g + .5 + .25 * Math.sin(i * 7 + g * 3)) / 7; c.beginPath(); for (let j = 0; j <= 24; j++) { const x = -L + 2 * L * j / 24, q = at(on(x, t + .018 * Math.sin(x * 1.3 + g * 2 + i) + .012 * Math.sin(x * 3.1 + g))); c[j ? 'lineTo' : 'moveTo'](...q); } c.strokeStyle = `rgba(112,66,22,${.16 + .12 * ((g * 5 + i) % 3)})`; c.lineWidth = 1 + (g + i) % 2 * .7; c.stroke(); }
      c.restore();
      for (let k = 0; k < num; k++) { const x0 = (k - (num - 1) / 2) * 1.02, dot = (R, dt) => { path(Array.from({ length: 22 }, (_, j) => on(x0 + R * Math.cos(j / 11 * Math.PI), .5 + dt + R / SIDE * Math.sin(j / 11 * Math.PI)))); c.fill(); }; c.fillStyle = 'rgba(255,232,190,.6)'; dot(.3, .025); c.fillStyle = '#33200f'; dot(.27, 0); }
      path([on(-L, 0), on(L, 0), on(L, 1), on(-L, 1)]); c.strokeStyle = 'rgba(70,40,14,.8)'; c.lineWidth = 1.6; c.lineJoin = 'round'; c.stroke();
    }
    c.globalAlpha = 1;
  }
  function hull(l) { l = l.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = l => { const h = []; for (const p of l) { while (h.length > 1 && cr(h.at(-2), h.at(-1), p) <= 0) h.pop(); h.push(p); } h.pop(); return h; }; return [...half(l), ...half(l.slice().reverse())]; }
  const html = n => `<canvas class="yun" width="${W * 2}" height="${H * 2}" role="img" aria-label="윤목 ${n}" data-n="${n}"></canvas>`;
  // t0: 굴리기 시작한 때(performance.now). 움직임 줄이기를 켠 기기에서는 멈춘 모습만 보인다
  function play(cv, t0) { const n = +cv.dataset.n, still = matchMedia('(prefers-reduced-motion: reduce)').matches; if (cv.busy) return; cv.busy = true; (function f() { const p = still ? 1 : Math.min(1, Math.max(0, (performance.now() - t0) / MS)); paint(cv, n, p); if (p < 1 && cv.isConnected) requestAnimationFrame(f); })(); }
  // 면이 바닥에 닿는 때(초). 소리를 여기에 맞춘다
  const lands = () => { const l = []; let k = 1; for (let i = 1; i <= 400 && k <= STEPS; i++) if (turn(i / 400 * LAND - 1e-9) >= k * 72 - .5) { l.push(i / 400 * LAND * MS / 1000); k++; } return l; };
  return { MS, html, paint, play, lands };
})();
