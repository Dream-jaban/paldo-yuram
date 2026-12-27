// 말판: 명승지, 길, 갈 수 있는 곳. TV와 모둠 기기가 똑같이 계산한다
(function (root) {
  // [이름, 도장 글자, 경도, 위도]
  const SITES = { han: ['한양', '한양', 126.98, 37.57], gae: ['박연폭포', '박연', 126.6, 38.2], gu: ['구월산', '구월', 125.3, 38.5], py: ['평양 부벽루', '부벽', 125.77, 39.15], my: ['묘향산', '묘향', 126.35, 40.1], bd: ['백두산', '백두', 128.05, 41.9], cb: ['칠보산', '칠보', 129.35, 41.1], gg: ['금강산', '금강', 128.0, 38.75], gn: ['강릉 경포대', '경포', 128.8, 37.8], ul: ['울릉도·독도', '울릉', 130.75, 37.45], dy: ['단양 도담삼봉', '도담', 128.3, 37.05], sr: ['속리산', '속리', 127.75, 36.5], gj: ['경주 불국사', '불국', 129.2, 35.85], hi: ['합천 해인사', '해인', 128.25, 35.8], bs: ['변산 채석강', '채석', 126.55, 35.65], nw: ['남원 광한루', '광한', 127.4, 35.3], ty: ['통영 한산도', '한산', 128.4, 34.75], jj: ['한라산', '한라', 126.55, 33.35] };
  const ROADS = 'han-gae2 gae-gu3 gae-py2 gu-py2 py-my3 my-bd4 bd-cb3 cb-gg5 han-gg4 gg-gn3 han-dy3 dy-gn2 gn-ul4 han-sr3 dy-sr2 dy-gj4 sr-hi2 sr-bs3 hi-gj2 hi-nw2 nw-bs2 hi-ty3 nw-ty3 bs-jj5 ty-jj5 ty-gj3 gj-ul4'.split(' ').map(s => { const m = /(\w+)-([a-z]+)(\d)/.exec(s); return [m[1], m[2], +m[3]]; });
  const X = lon => 40 + (lon - 124.1) * 99, Y = lat => 34 + (42.75 - lat) * 87.5;
  const nodes = [], id = {}; for (const [k, [name, seal, lon, lat]] of Object.entries(SITES)) { id[k] = nodes.length; nodes.push({ key: k, name, seal, x: X(lon), y: Y(lat), near: [] }); }
  const link = (a, b) => { nodes[a].near.push(b); nodes[b].near.push(a); }, roads = [];
  ROADS.forEach(([a, b, n]) => { const A = nodes[id[a]], B = nodes[id[b]]; let p = id[a]; roads.push([id[a], id[b]]); for (let i = 1; i < n; i++) { const q = nodes.push({ x: A.x + (B.x - A.x) * i / n, y: A.y + (B.y - A.y) * i / n, near: [] }) - 1; link(p, q); p = q; } link(p, id[b]); });
  const dist = from => { const d = nodes.map(() => 99), q = [from]; d[from] = 0; for (const i of q) for (const j of nodes[i].near) if (d[j] > d[i] + 1) { d[j] = d[i] + 1; q.push(j); } return d; }, D = nodes.map((_, i) => dist(i));
  nodes.forEach((n, i) => { if (n.key && i) n.pt = D[0][i] <= 5 ? 1 : D[0][i] <= 8 ? 2 : 3; }); const PLACES = nodes.map((_, i) => i).filter(i => nodes[i].pt);
  // 윤목 수만큼 가서 닿는 곳. 가는 길에 있는 명승지와 한양에는 멈출 수 있다. 한 번 움직일 때 왔던 길로 돌아서지 않는다
  function reach(from, k) { const out = new Set(), go = (i, left, seen) => { if (i !== from && (left === 0 || nodes[i].key)) out.add(i); if (left) for (const j of nodes[i].near) if (!seen.includes(j)) go(j, left - 1, [...seen, j]); }; go(from, k, [from]); return [...out]; }
  // 말이 지나갈 칸들. 나온 수를 다 써서 가는 길이 있으면 그 길로, 없으면(가는 길에 멈출 때) 가장 짧은 길로 간다
  function route(from, to, k) { let best = null; const go = (i, seen) => { const n = seen.length - 1; if (i === to && n) { if (!best || n === k && best.length !== k || best.length !== k && n < best.length) best = seen.slice(1); return; } if (n < k) for (const j of nodes[i].near) if (!seen.includes(j)) go(j, [...seen, j]); }; go(from, [from]); return best || [to]; }
  root.Board = { nodes, roads, PLACES, D, reach, route, X, Y };
})(typeof window === 'undefined' ? module.exports : window);
