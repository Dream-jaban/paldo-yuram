// 화면들이 함께 쓰는 것: 글자·분수, 팔도 지도, 윤목, 소리, QR
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const two = n => String(n).padStart(2, '0'), clockText = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${two(s % 60)}`; };
const NUM = '①②③④⑤';
// '2 1/3', '□/20'을 세로 분수로
// 문제 글 끝의 [[그림{…}]]을 그림으로. p 색칠한 도형, b 하얀 도형, o 선, d 점선, r 빨간 선, l 옅은 선, g 모눈, c 빨간 점, a 각, t 글자, m 길이를 잰 곳. 크기를 em으로 정해서 글자와 함께 줄어든다
const FIG = /\n?\[\[그림(\{.*\})\]\]$/;
// 그림의 글자가 선이나 다른 글자와 겹치면 가장 가까운 빈자리로 비켜 놓는다. 선을 건너가지는 않아서 어느 변, 어느 각의 글자인지는 그대로다. 빈자리가 없으면 조금 작게 쓴다(t[3]). h 글자 높이의 절반, g 띄울 틈, hw 글자 너비의 절반
function setText(T, lines, hw, h, g) {
  const S = []; for (const a of lines) for (let i = 0; i + 3 < a.length; i += 2) S.push([a[i], a[i + 1], a[i + 2], a[i + 3]]);
  const side = (a, b, c, d, x, y) => (c - a) * (y - b) - (d - b) * (x - a), cross = (s, x, y, X, Y) => side(...s, x, y) * side(...s, X, Y) < 0 && side(x, y, X, Y, s[0], s[1]) * side(x, y, X, Y, s[2], s[3]) < 0;
  const hit = ([a, b, c, d], x, y, w, h) => { let t0 = 0, t1 = 1; for (const [p, q] of [[a - c, a - x + w], [c - a, x + w - a], [b - d, b - y + h + g], [d - b, y + h + g - b]]) { if (!p) { if (q < 0) return false; } else if (p < 0) t0 = Math.max(t0, q / p); else t1 = Math.min(t1, q / p); } return t0 <= t1; };
  const out = T.map(t => [...t]); if (T.filter(t => /^\d+$/.test(t[2])).length > 11) return out.map(t => [t[0], t[1], t[2], .85]); // 시계의 숫자는 제자리에 둔다
  out.forEach((t, n) => { const [x, y] = t;
    for (const [z, e] of [[1, 1], [.8, 1], [.66, 1], [.66, .4]]) { const w = hw(t[2]) * z + g * e, H = h * z, free = (X, Y) => !S.some(s => hit(s, X, Y, w, H + g * e - g)) && !out.some((o, m) => m !== n && Math.abs(o[0] - X) < hw(o[2]) * (o[3] || 1) + w && Math.abs(o[1] - Y) < h * (o[3] || 1) + H + g * e);
      for (let d = 0; d < h * 5; d += h * .15) for (let i = 0; i < (d ? 32 : 1); i++) { const a = Math.PI * i / 16, X = x + d * Math.cos(a), Y = y + d * Math.sin(a); if (free(X, Y) && !S.some(s => cross(s, x, y, X, Y))) { t[0] = X; t[1] = Y; if (z < 1) t[3] = z; return; } } } });
  return out;
}
// 길이를 잰 곳을 점선 곡선으로 잇고 가운데에 글자를 둔다. m: [x1, y1, x2, y2, 글, 볼록한 쪽(1이면 가는 방향의 오른쪽), 글자 배율]
function bow(M, hw, h, g) {
  const T = [], C = [], O = []; for (const [a, b, c, d, w, e = 1, z = 1] of M) {
    const L = Math.hypot(c - a, d - b) || 1, X = -(d - b) / L * e, Y = (c - a) / L * e, W = hw(String(w)) * z, H = h * z, D = Math.abs(X) * W + Math.abs(Y) * H + g * 2.2, x = (a + c) / 2 + X * D, y = (b + d) / 2 + Y * D; let P = [];
    for (let i = 0; i <= 80; i++) { const t = i / 80, q = D * (4 * t * (1 - t)) ** .65, u = a + (c - a) * t + X * q, v = b + (d - b) * t + Y * q; if (Math.abs(u - x) < W + g * .8 && Math.abs(v - y) < H + g * .8) { if (P.length > 2) C.push(P); P = []; } else P.push(u, v); }
    if (P.length > 2) C.push(P); T.push([x, y, String(w), z]); O.push([x - W, y - H, x + W, y - H, x + W, y + H, x - W, y + H, x - W, y - H]); }
  return { T, C, O };
}
// 각의 크기를 적는 곳에 호를 그린다. a: [꼭짓점 x, y, 한 변 위의 점 x, y, 다른 변 위의 점 x, y, 글]. 글이 90°이면 직각 표시(∟이면 직각 표시만). 글은 호 바깥에 두고, 각이 좁으면 변에서 멀어질 때까지 민다. 자리가 없으면 꼭짓점 바깥쪽에 둔다. 한 점에 각이 여러 개이거나 꼭짓점에 이름이 있으면 안쪽에만 두고, 이웃한 호의 크기를 다르게 한다
const boxHit = ([a, b, c, d], x, y, w, h) => { let t0 = 0, t1 = 1; for (const [p, q] of [[a - c, a - x + w], [c - a, x + w - a], [b - d, b - y + h], [d - b, y + h - b]]) { if (!p) { if (q < 0) return false; } else if (p < 0) t0 = Math.max(t0, q / p); else t1 = Math.min(t1, q / p); } return t0 <= t1; };
function wedge(M, lines, hw, h, g, names = []) {
  const S = [], T = [], C = [], O = []; for (const a of lines) for (let i = 0; i + 3 < a.length; i += 2) S.push([a[i], a[i + 1], a[i + 2], a[i + 3]]);
  for (const [n, [x, y, a, b, c, d, w]] of M.entries()) {
    const s = Math.atan2(b - y, a - x), v = ((Math.atan2(d - y, c - x) - s) * 180 / Math.PI + 540) % 360 - 180, D = v * Math.PI / 180, L = Math.min(Math.hypot(a - x, b - y), Math.hypot(c - x, d - y)), near = M.filter(q => Math.hypot(q[0] - x, q[1] - y) < 1e-6), r = Math.min(h * (Math.abs(v) < 40 ? 2.6 : 1.9) * (w && near.indexOf(M[n]) % 2 ? 1.4 : 1), L * .4), at = (t, l) => [x + l * Math.cos(t), y + l * Math.sin(t)], m = s + D / 2;
    if (w === '90°' || w === '∟') { const e = r * .62; C.push([...at(s, e), ...at(m, e * Math.SQRT2), ...at(s + D, e)]); } else C.push(Array.from({ length: 19 }, (_, i) => at(s + D * i / 18, r)).flat());
    if (!w || w === '∟') continue; let P = null;
    const G = g * .7, ok = (p, W, H, e) => !S.some(q => boxHit(q, p[0], p[1], W + e, H + e)) && !O.some(q => Math.abs((q[0] + q[2]) / 2 - p[0]) < W + (q[2] - q[0]) / 2 + G && Math.abs((q[1] + q[5]) / 2 - p[1]) < H + (q[5] - q[1]) / 2 + G);
    const inside = (z, far) => { const W = hw(w) * z, H = h * z, l0 = r + Math.abs(Math.cos(m)) * W + Math.abs(Math.sin(m)) * H + G; for (let l = l0; l < l0 + far; l += h * .1) if (ok(at(m, l), W, H, G)) return [...at(m, l), w, z]; };
    const outside = () => { for (let k = 0; k < 24; k++) { const t = m + Math.PI + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .13, W = hw(w), p = at(t, Math.abs(Math.cos(t)) * W + Math.abs(Math.sin(t)) * h + g * 1.4); if (ok(p, W, h, g * .5)) return [...p, w, 1]; } };
    P = inside(1, h * 1.6) || inside(.85, h * 1.6) || (near.length > 1 || names.some(q => Math.hypot(q[0] - x, q[1] - y) < h * 4) ? inside(1, L) : inside(.72, h * 1.6) || outside()) || inside(.72, L) || [...at(m, r + hw(w)), w, .72]; T.push(P); const W = hw(w) * P[3], H = h * P[3]; O.push([P[0] - W, P[1] - H, P[0] + W, P[1] - H, P[0] + W, P[1] + H, P[0] - W, P[1] + H, P[0] - W, P[1] - H]); }
  return { T, C, O };
}
function figure(s) {
  let f; try { f = JSON.parse(s); } catch (e) { return ''; } const list = k => (Array.isArray(f[k]) ? f[k] : []).map(p => p.map(Number)), n = v => +(+v).toFixed(2);
  const [gx, gy, gX, gY] = (f.g || []).map(Number), grid = f.g ? [...Array.from({ length: gX - gx + 1 }, (_, i) => [gx + i, gy, gx + i, gY]), ...Array.from({ length: gY - gy + 1 }, (_, i) => [gx, gy + i, gX, gy + i])] : [];
  const L = { l: [...grid, ...list('l')], p: list('p'), b: list('b'), o: list('o'), d: list('d'), r: list('r') }, dot = list('c'), T0 = (f.t || []).map(([x, y, w]) => [+x, +y, String(w)]), P = [...Object.values(L), dot].flat(2); if (!P.length) return '';
  const xs = [], ys = []; for (const p of [...Object.values(L), dot].flat()) p.forEach((v, i) => (i % 2 ? ys : xs).push(v));
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = 1, fs = 1;
  const fit = () => Math.min(12 / (x1 - x0), 5.6 / (y1 - y0), 1.7), len = w => [...w].reduce((a, c) => a + (c.charCodeAt() > 255 ? 1 : c === 'm' ? .84 : c === ' ' ? .3 : .58), 0) / 2; k = fit(); fs = .74 / k;
const B = [x0, x1, y0, y1], edge = [...[...L.p, ...L.b].map(p => [...p, p[0], p[1]]), ...L.o, ...L.d, ...L.r]; let T = T0, C = [], G = []; const as = Array.isArray(f.a) ? f.a : [], ms = Array.isArray(f.m) ? f.m : [];
  for (let i = 0; i < 6; i++) { const hw = w => len(w) * fs, B2 = bow(ms, hw, fs * .46, .13 / k); C = B2.C; const A2 = wedge(as, [...edge, ...C, ...B2.O], hw, fs * .46, .13 / k, T0); G = A2.C; T = [...setText(T0, [...edge, ...C, ...B2.O, ...G, ...A2.O], hw, fs * .46, .13 / k), ...B2.T, ...A2.T]; [x0, x1, y0, y1] = B; for (const [x, y, w] of T) { x0 = Math.min(x0, x - len(w) * fs); x1 = Math.max(x1, x + len(w) * fs); y0 = Math.min(y0, y - fs * .6); y1 = Math.max(y1, y + fs * .6); } for (const p of C) p.forEach((v, i) => { if (i % 2) { y0 = Math.min(y0, v); y1 = Math.max(y1, v); } else { x0 = Math.min(x0, v); x1 = Math.max(x1, v); } }); k = fit(); fs = .74 / k; }
  const u = .045 / k, m = u * 1.5; x0 -= m; y0 -= m; x1 += m; y1 += m;
  const poly = (k2, a) => L[k2].map(p => `<polygon points="${p.map(n).join(' ')}" ${a}/>`).join(''), line = (k2, a) => L[k2].map(p => `<polyline points="${p.map(n).join(' ')}" fill="none" ${a}/>`).join('');
  return `<svg class="fig" viewBox="${n(x0)} ${n(y0)} ${n(x1 - x0)} ${n(y1 - y0)}" style="width:${n((x1 - x0) * k)}em;height:${n((y1 - y0) * k)}em" stroke-width="${u.toFixed(3)}" stroke-linejoin="round" stroke-linecap="round" role="img" aria-label="문제의 그림">${line('l', 'stroke="#d8c6a8"')}${poly('p', 'fill="#ffd97a" stroke="#3d2418"')}${poly('b', 'fill="#fff"')}${line('o', 'stroke="#3d2418"')}${line('d', `stroke="#3d2418" stroke-dasharray="${(u * 4).toFixed(3)} ${(u * 3.4).toFixed(3)}"`)}${C.map(p => `<polyline points="${p.map(n).join(' ')}" fill="none" stroke="#3d2418" stroke-width="${(u * .8).toFixed(3)}" stroke-dasharray="${(u * 3).toFixed(3)} ${(u * 2.6).toFixed(3)}"/>`).join('')}${G.map(p => `<polyline points="${p.map(n).join(' ')}" fill="none" stroke="#3d2418" stroke-width="${(u * .75).toFixed(3)}"/>`).join('')}${L.r.map(p => `<polyline points="${p.map(n).join(' ')}" fill="none" stroke="#cf3a2c" stroke-width="${(u * 1.9).toFixed(3)}"/>`).join('')}${dot.map(([x, y]) => `<circle cx="${n(x)}" cy="${n(y)}" r="${(u * 2.4).toFixed(3)}" fill="#cf3a2c"/>`).join('')}${T.map(([x, y, w, z = 1]) => `<text x="${n(x)}" y="${n(y)}" font-size="${(fs * z).toFixed(3)}" text-anchor="middle" dominant-baseline="central" fill="#3d2418" stroke="none">${esc(w)}</text>`).join('')}</svg>`;
}
const rich = (s, frac = true) => { s = String(s ?? ''); const pic = FIG.exec(s); let h = esc(pic ? s.slice(0, pic.index) : s).replace(/(\d) (?=(?:[cmk]?m|m?L|k?g|t)(?![a-z]))/g, '$1\u00a0'); if (frac) h = h.replace(/(?<![\d/.])(\d{1,3} )?(\d{1,4}|□)\/(\d{1,4}|□)(?![\d/])/g, (_, w, a, b) => `<span class="fr">${w ? `<i>${w.trim()}</i>` : ''}<span><b>${a}</b><b>${b}</b></span></span>`); return tableRows(h).replace(/\n/g, '<br>') + (pic ? figure(pic[1]) : ''); };
// 칸을 |로 나눈 줄이 이어지면 표로 보여 준다. <p>와 <small> 안에도 들어가서 span으로 만든다
const tableRows = h => h.replace(/(?:^|\n)([^\n]*\|[^\n]*(?:\n[^\n]*\|[^\n]*)+)(?:\n|$)/g, (_, t) => { const R = t.split('\n').filter(l => !/^[\s|:-]+$/.test(l)).map(l => l.trim().replace(/^\||\|$/g, '').split('|').map(x => x.trim())), n = Math.max(...R.map(r => r.length)); return `<span class="tb" style="grid-template-columns:repeat(${n},auto)">${R.map((r, y) => Array.from({ length: n }, (_, x) => `<span class="${y && x ? '' : 'th'}">${r[x] ?? ''}</span>`).join('')).join('')}</span>`; });
const COLORS = ['#b8322a', '#2561a8', '#c98a12', '#2f7a4c', '#7b4796', '#3a3532', '#b34f7c', '#2f7f8a'], { nodes: N, X, Y } = Board;
const MARK = ['<circle cx="20" cy="20" r="14"/>', '<path d="M20 5 36 34H4z"/>', '<rect x="7" y="7" width="26" height="26" rx="3"/>', '<path d="M20 35C4 23 4 8 13 7c4 0 6 3 7 5 1-2 3-5 7-5 9 1 9 16-7 28z"/>', '<path d="M20 3 35 20 20 37 5 20z"/>', '<path d="M14 5h12v9h9v12h-9v9H14v-9H5V14h9z"/>', '<path d="M27 5A16 16 0 1 0 35 27 13 13 0 0 1 27 5z"/>', '<path d="M20 3c9 11 12 16 12 21a12 12 0 0 1-24 0c0-5 3-10 12-21z"/>'];
const mark = (t, s = 26) => `<svg class="mk" viewBox="0 0 40 40" width="${s}" height="${s}" fill="#fff" style="--c:${COLORS[t]}" aria-hidden="true">${MARK[t]}</svg>`;
// 도장. v가 2면 한양에 가져와 두 배가 된 것
const stamp = (i, v) => `<span class="st ${v === 2 ? 'in' : ''}" data-st="${i}">${N[i].seal}</span>`, book = got => Object.entries(got).sort((a, b) => b[1] - a[1]).map(([i, v]) => stamp(i, v)).join('');

// 손으로 옮긴 어림 지도 (가로로 조금 늘임)
const COAST = '124.4,40.1 124.8,39.7 125.3,39.5 125.1,38.8 124.8,38.15 125.4,37.75 126.1,37.85 126.55,37.7 126.6,37.3 126.85,37 126.25,36.8 126.5,36.3 126.65,35.95 126.4,35.55 126.4,35.1 126.15,34.7 126.5,34.35 127,34.5 127.5,34.65 127.9,34.8 128.4,34.6 128.75,34.95 129.15,35.1 129.45,35.5 129.6,36 129.45,36.5 129.45,37.1 129.1,37.7 128.65,38.25 128.35,38.7 127.8,39.05 127.45,39.35 127.6,39.75 128.05,40 128.75,40.3 129.3,40.75 129.8,41 129.75,41.6 130.1,42.05 130.65,42.3 130.15,42.65 129.7,42.4 129.2,42.25 128.7,42.05 128.05,42.15 127.4,41.55 126.9,41.75 126.5,41.35 125.9,40.95 125.1,40.5'.split(' ').map(s => { const [a, b] = s.split(',').map(Number); return [X(a), Y(b)]; });
const smooth = P => 'M' + P[0] + P.map((p, i) => { const n = P.length, a = P[(i + n - 1) % n], b = P[(i + 1) % n], c = P[(i + 2) % n]; return `C${(p[0] + (b[0] - a[0]) / 6).toFixed(1)} ${(p[1] + (b[1] - a[1]) / 6).toFixed(1)} ${(b[0] - (c[0] - p[0]) / 6).toFixed(1)} ${(b[1] - (c[1] - p[1]) / 6).toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`; }).join('') + 'z';
const land = smooth(COAST), isle = (lon, lat, rx, ry) => `<ellipse cx="${X(lon)}" cy="${Y(lat)}" rx="${rx}" ry="${ry}"/>`, isles = isle(126.55, 33.38, 60, 25) + isle(130.75, 37.45, 34, 26) + isle(131.86, 37.24, 5, 4) + isle(131.96, 37.22, 4, 5);
// 이름표 자리 [가로, 세로]. 길과 동그라미, 다른 이름표를 되도록 피해 계산으로 고른 값
const LABEL = { gae: [-68, 42], gu: [0, 36], py: [-80, 0], my: [-60, 0], bd: [0, -36], cb: [60, 0], gg: [-60, 0], gn: [44, -36], ul: [0, -36], dy: [88, 0], sr: [-60, -2], gj: [80, 0], hi: [-73, 1, .9], bs: [-80, 0], nw: [-12, 40], ty: [80, 0], jj: [-60, 0] };
const SEA = `<g fill="none" stroke="#3a5b78" stroke-width="30" stroke-linejoin="round"><path d="${land}"/>${isles}</g><g fill="none" stroke="#55778f" stroke-width="13"><path d="${land}"/>${isles}</g><g fill="#efe3c6" stroke="#2b2622" stroke-width="2"><path d="${land}"/>${isles}</g><g fill="#9fb4c4" font-size="26"><text x="${X(130.25)}" y="${Y(39.3)}">동해</text><text x="${X(125.05)}" y="${Y(36.6)}">서해</text><text x="${X(129.3)}" y="${Y(34.05)}">남해</text></g>`
  + N.flatMap((a, i) => a.near.filter(j => j > i).map(j => `<path d="M${a.x} ${a.y}L${N[j].x} ${N[j].y}" stroke="#7d6a50" stroke-width="3"/>`)).join('') + N.map(n => n.name ? '' : `<circle cx="${n.x}" cy="${n.y}" r="7.500" fill="#fffaf0" stroke="#5d4d39" stroke-width="2"/>`).join('');
const place = (n, i, got) => { if (!n.name) return ''; if (!i) return `<g transform="translate(${n.x} ${n.y})"><rect x="-27" y="-20" width="54" height="40" rx="3" fill="#b8322a" stroke="#fff3d6" stroke-width="3"/><text y="9" font-size="25" fill="#fff">한양</text></g>`; const [dx, dy, z = 1] = LABEL[n.key], w = [...n.name].reduce((s, c) => s + (c === ' ' ? 6 : c === '·' ? 9 : 19), 0) + 14, mine = got[i]; return `<g transform="translate(${n.x} ${n.y})"><circle r="19" fill="${mine ? '#b8322a' : ['', '#fffaf0', '#f0cd7c', '#e2a93b'][n.pt]}" stroke="#2b2622" stroke-width="2.200"/><text y="7" font-size="21" fill="${mine ? '#fff' : '#2b2622'}">${n.pt}</text><g transform="translate(${dx} ${dy}) scale(${z})"><rect x="${-w / 2}" y="-14" width="${w}" height="28" rx="4" fill="#fffaf0" stroke="#7d6a50" stroke-width="1.200"/><text y="7" font-size="20" fill="#2b2622">${n.name}</text></g></g>`; };
const HOP = 230; // 한 칸 가는 때(밀리초)
// 움직임 줄이기. 기기 설정은 보지 않고 선생님 화면에서 정한 것만 따른다(game-still, 두 게임이 함께 씀). 학생 기기에는 TV가 방에 적어 보낸다
const still = {
  matches: false, saved() { try { return localStorage.getItem('game-still') === '1'; } catch (e) { return false; } },
  save(x) { try { localStorage.setItem('game-still', x ? '1' : '0'); } catch (e) { } }, use(x) { this.matches = !!x; document.documentElement.classList.toggle('still', this.matches); }
};
// 말: 나무 말판에 놓는 둥글납작한 말. 뛸 때는 그림자를 두고 떠오른다
const piece = (t, s) => `<g class="tok" data-t="${t}"><ellipse class="sh" cy="${11 * s}" rx="${14 * s}" ry="${6 * s}" fill="#0b1a28" opacity=".45"/><g class="jp"><g transform="scale(${s})"><path d="M-14 0V6A14 14 0 0 0 14 6V0z" fill="${COLORS[t]}"/><path d="M-14 0V6A14 14 0 0 0 14 6V0z" fill="#000" opacity=".38"/><circle r="14" fill="${COLORS[t]}" stroke="#fff" stroke-width="2.500"/><g fill="#fff" transform="scale(.38) translate(-20 -20)">${MARK[t]}</g></g></g></g>`;
// 지도를 그린다. 한 번 만든 말은 자리만 바꾼다. me: 내 모둠, can: 갈 수 있는 곳
function drawMap(box, v, { me = -1, can = [] } = {}) {
  const got = me >= 0 ? v.teams[me].got : {}, order = v.teams.map((_, t) => t).reverse(), id = v.gid + '/' + v.teams.length + '/' + me, first = box.dataset.id !== id;
  if (first) { box.dataset.id = id; box.at = {}; box.innerHTML = `<svg id="map" viewBox="0 0 800 900" role="group" aria-label="팔도 지도">${SEA}<g class="pl"></g><g class="tk">${order.map(t => piece(t, t === me ? 1.3 : 1)).join('')}</g><g class="cn"></g><g class="fxl"></g></svg>`; }
  const put = (q, h) => { const e = box.querySelector(q); if (e.h !== h) { e.h = h; e.innerHTML = h; } }, here = {}; put('.pl', N.map((n, i) => place(n, i, got)).join(''));
  v.teams.forEach((m, t) => {
    const n = N[m.pos], k = here[m.pos] = (here[m.pos] || 0) + 1, a = (k - 1) * Math.PI / 4 - Math.PI / 2, d = !m.pos ? 42 : n.name ? 33 : k > 1 ? 17 : 0, x = n.x + Math.cos(a) * d, y = n.y + Math.sin(a) * d, was = box.at[t], e = box.querySelector(`[data-t="${t}"]`), T = (x, y) => `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    box.at[t] = { pos: m.pos, x, y }; e.style.transform = T(x, y); if (!was || was.pos === m.pos || still.matches) return;
    // 길을 따라 한 칸씩 뛰어간다
    const way = hops(was.pos, m), pts = [[was.x, was.y], ...way.slice(0, -1).map(i => [N[i].x, N[i].y]), [x, y]], one = { duration: HOP, iterations: way.length }; e.parentNode.append(e);
    e.animate(pts.map(p => ({ transform: T(...p) })), { duration: HOP * way.length }); e.querySelector('.jp').animate([{ transform: 'translateY(0) scale(1.08,.9)', easing: 'cubic-bezier(.2,.7,.5,1)' }, { transform: 'translateY(-26px) scale(.96,1.06)', offset: .45, easing: 'cubic-bezier(.5,0,.9,.5)' }, { transform: 'translateY(0) scale(1.08,.9)' }], one); e.querySelector('.sh').animate([{ transform: 'none' }, { transform: 'scale(.6)', offset: .45 }, { transform: 'none' }], one);
  });
  put('.cn', can.map(i => `<g class="to" data-to="${i}" role="button" tabindex="0" aria-label="${N[i].name || '길'}로 가기" transform="translate(${N[i].x} ${N[i].y})"><circle class="ring" r="${N[i].name ? 27 : 17}" fill="#b8322a22" stroke="#b8322a" stroke-width="5"/><circle r="26" fill="transparent"/></g>`).join(''));
}
// 지나온 칸들. 진행하는 쪽이 알려 준 길이 지금 자리와 맞지 않으면 가장 짧은 길로 본다
const hops = (from, m) => m.path?.at(-1) === m.pos && N[from].near.includes(m.path[0]) ? m.path : Board.D[from][m.pos] <= 5 ? Board.route(from, m.pos, Board.D[from][m.pos]) : [m.pos];
// 지도 위에 도장을 쿵 찍는다 (교실 TV)
function mapStamp(box, i) {
  if (still.matches) return; const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'), n = N[i]; g.setAttribute('transform', `translate(${n.x} ${n.y})`); g.innerHTML = `<g><rect x="-44" y="-44" width="88" height="88" rx="8" fill="#fffaf0" stroke="#b8322a" stroke-width="7"/><text y="13" font-size="38" fill="#b8322a">${n.seal}</text></g>`; box.querySelector('.fxl').append(g);
  g.firstChild.animate([{ transform: 'scale(2.6) rotate(-14deg)', opacity: 0, easing: 'ease-in' }, { transform: 'scale(.92) rotate(-6deg)', opacity: 1, offset: .11 }, { transform: 'scale(1) rotate(-6deg)', opacity: 1, offset: .17 }, { transform: 'scale(1) rotate(-6deg)', opacity: 1, offset: .75, easing: 'ease-in' }, { transform: 'scale(.3) rotate(0deg)', opacity: 0 }], { duration: 1700 }).onfinish = () => g.remove();
}
// 기회 하나를 나타내는 작은 윤목 (세워 놓은 오각기둥). 굴리는 윤목은 yunmok.js
const yunmok = () => '<svg viewBox="0 0 120 250" aria-hidden="true"><path d="M8 34 38 58V244L8 220z" fill="#a8763c"/><path d="M38 58H82V244H38z" fill="#d6a362"/><path d="M82 58 112 34V220L82 244z" fill="#b98548"/><path d="M60 6 112 34 82 58H38L8 34z" fill="#ecc88f"/></svg>';
// '윤목이란?' 도움말. 내용은 한국민족문화대백과사전의 승경도놀이와 문화체육관광부의 남승도 설명을 따랐다
function yunmokHelp() {
  let d = $('#yunhelp'); if (!d) { d = document.createElement('dialog'); d.id = 'yunhelp'; d.setAttribute('aria-labelledby', 'yunh'); d.innerHTML = `<div><h2 id="yunh">윤목이란?</h2><p><b>오늘날의 주사위 같은 것이에요.</b> 굴려서 나온 수만큼 말을 움직여요.</p><p>한 뼘쯤 되는 나무 막대를 다섯 모가 나게 깎고 1부터 5까지 눈금을 새겼어요. 전국의 명승지를 다니는 옛 놀이 '남승도'에 썼어요.</p><form method="dialog"><button class="btn main" autofocus>알겠어요</button></form></div>`; d.onclick = e => { if (e.target === d) d.close(); }; document.body.append(d); } d.showModal();
}

let ac;
function tone(list) { if (!Sound.vol) return; try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); list.forEach(([f, at, len = .16, v = .16]) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(Sound.sink()); o.start(t); o.stop(t + len + .02); }); } catch (e) { } }
const BEEP = { move: () => tone([[392, 0], [494, .08], [587, .16, .25]]), roll: () => tone([...Yunmok.lands().map((t, i) => [i % 2 ? 250 : 290, t, .04, .1]), [523, Yunmok.MS / 1000, .25]]), stamp: () => tone([[165, 0, .12, .3], [659, .1, .3]]), home: () => tone([[523, 0], [659, .09], [784, .18], [1047, .27, .4]]), no: () => tone([[262, 0, .2], [208, .16, .35]]), tick: () => tone([[880, 0, .06, .08]]), start: () => tone([[523, 0], [784, .15, .5]]), end: () => tone([[523, 0], [523, .15], [659, .3], [784, .45], [1047, .6, .8]]) };
// 소리 파일을 틀고, 아직 못 받았으면 짧은 소리로 대신한다
const SND = Object.fromEntries(['roll', 'step', 'move', 'stamp', 'chance', 'home', 'tick', 'start', 'no', 'end'].map(k => [k, () => { if (!Sound.play('y_' + k)) (BEEP[k] || BEEP.tick)(); }]));
// 학생에게 나눌 주소를 복사한다. 누르면 방 번호를 쓰지 않고 바로 들어온다
async function copyLink(url) {
  let ok = true; try { await navigator.clipboard.writeText(url); } catch (e) { const t = document.createElement('textarea'); t.value = url; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select(); ok = document.execCommand('copy'); t.remove(); }
  say(ok ? '학생에게 보낼 링크를 복사했어요.' : '복사하지 못했어요. 방 번호를 알려 주세요.');
}
let sayT; function say(m) { const e = $('#say'); e.textContent = m; e.hidden = false; clearTimeout(sayT); sayT = setTimeout(() => e.hidden = true, 3000); }

// QR 코드 그림 (lib/qrcode.js)
function qrSvg(text) { const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(); let d = ''; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + 2} ${r + 2}h1v1h-1z`; return `<svg viewBox="0 0 ${n + 4} ${n + 4}" width="100%" height="100%" shape-rendering="crispEdges" role="img" aria-label="들어오는 QR 코드"><path fill="#fff" d="M0 0h${n + 4}v${n + 4}H0z"/><path d="${d}"/></svg>`; }
function fitStage() { const s = Math.min(innerWidth / 1600, innerHeight / 900); $('#stage').style.transform = `scale(${s}) translate(-50%,-50%)`; }
// 눌러서 답하는 문제. s는 누른 자리의 번호이고 box에서는 차례로 고른 상자의 번호다 (두 게임이 같다)
const TAP = {
  toggle: (a, s, i) => a.tap === 'box' ? s.length < a.L.length ? [...s, i] : s : s.includes(i) ? s.filter(x => x !== i) : [...s, i],
  left: (a, s) => a.tap === 'all' ? s.length ? '' : '알맞은 것을 모두 눌러 주세요.' : s.length < TAP.count(a) ? { box: '남은 것도 상자에 넣어 주세요.', op: '남은 기호도 차례로 눌러 주세요.', seq: '남은 것도 차례로 눌러 주세요.' }[a.tap] : '',
  count: a => a.tap === 'op' ? a.L.filter(x => '+-×÷'.includes(x)).length : a.L.length,
  html(a, s) {
    const pic = a.L[0].startsWith('[[그림'), JA = '㉠㉡㉢㉣㉤㉥', no = i => s.includes(i) ? `<i>${a.tap === 'all' ? '✓' : s.indexOf(i) + 1}</i>` : '', on = i => `class="tp ${s.includes(i) ? 'on' : ''}" data-tap="${i}" aria-pressed="${s.includes(i)}"`, face = i => `${pic || a.tap === 'box' ? `<em>${JA[i]}</em>` : ''}${rich(a.L[i])}`;
    if (a.tap === 'op') { let n = 0; return `<div class="ex">${a.L.map(x => '+-×÷'.includes(x) ? (i => `<button ${on(i)}>${x}${no(i)}</button>`)(n++) : `<span>${esc(x)}</span>`).join('')}</div>`; }
    if (a.tap === 'box') return `<div class="now">${s.length < a.L.length ? `<div class="tp">${face(s.length)}</div>` : ''}</div><div class="bx">${a.B.map((b, j) => `<button class="${s.length < a.L.length ? 'w' : ''}" data-tap="${j}"><b>${esc(b)}</b><span>${s.map((x, i) => x === j ? `<span class="tp">${face(i)}</span>` : '').join('')}</span></button>`).join('')}</div>`;
    return `<div class="g n${a.L.length} ${pic ? 'pic' : ''}">${a.L.map((_, i) => `<button ${on(i)}>${face(i)}${no(i)}</button>`).join('')}</div>`;
  }
};
function fitText(box, max, min = 22) { let s = max; box.style.fontSize = s + 'px'; while (s > min && (box.scrollHeight > box.clientHeight + 1 || box.scrollWidth > box.clientWidth + 1)) box.style.fontSize = (s -= 2) + 'px'; }
const full = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => { });
