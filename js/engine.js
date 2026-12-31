// 게임 규칙. 교실 TV 화면에서만 돌고, 정답도 이 안에만 있다. 화면이나 인터넷과는 상관없다
//   첫째 마당(solve): 저마다 자기 기기로 문제를 푼다. 모둠이 맞힌 수를 더해 윤목 기회를 얻는다
//   둘째 마당(tour): 모둠이 기기 한 대(lead)에 모여 기회를 써서 유람한다. 명승지에서 도장 문제를 맞히면 도장을 찍고, 한양에 돌아오면 두 배가 된다
//   - 도장 문제(묶음의 '어려움')는 첫째 마당에 나오지 않는다. 미리 풀어 보면 답을 알게 된다
//   - 시간은 모두 '게임 시계'(ms)로 잰다. 마당마다 0부터 다시 간다
(function (root) {
  const Quiz = root.Quiz || require('./quiz.js').Quiz, Board = root.Board || require('./board.js').Board, { nodes, reach } = Board;
  const COUNT = 4000, RETRY = 3, BASE = 8, MAX = 20, REST = 3000, MINE = 15;
  const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const shuffle = (a, R) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } return a; };
  const cut = (s, n) => [...String(s ?? '').trim()].slice(0, n).join(''), oneOf = (v, def, list) => list.includes(v) ? v : def;

  function fixOpt(o) {
    o ||= {}; const teams = oneOf(o.teams, 6, [2, 3, 4, 5, 6, 7, 8]), gens = Quiz.pickGens(o.gens);
    return { teams, names: Array.from({ length: teams }, (_, i) => cut(o.names?.[i], 8) || `${i + 1}모둠`), sizes: Array.from({ length: teams }, (_, i) => oneOf(o.sizes?.[i], 4, [1, 2, 3, 4, 5, 6, 7, 8])), solve: oneOf(o.solve, 10, [3, 5, 7, 10, 12, 15]), tour: oneOf(o.tour, 10, [5, 8, 10, 12, 15]), per: oneOf(o.per, 5, [1, 2, 3, 4, 5, 6, 8, 10]), source: o.source === 'set' ? 'set' : 'gen', gens: gens.length ? gens : ['reduce', 'compare', 'add'], set: String(o.set || '') };
  }
  function fixSet(s) { return { id: String(s.id || ''), name: cut(s.name, 40) || '이름 없는 묶음', frac: s.frac !== false, items: (s.items || []).map(x => ({ q: cut(x.q, 400), a: cut(x.a, 100), opts: (x.opts || []).map(o => cut(o, 100)).filter(Boolean).slice(0, 5), note: cut(x.note, 300), hard: !!x.hard })).filter(x => x.q && x.a).slice(0, 300) }; }
  const playable = s => s.items.filter(x => !x.opts.length || x.opts.includes(x.a)).map(x => ({ ...x, frac: s.frac })); // 정답이 보기에 없으면 아무도 맞힐 수 없으니 내지 않는다

  class Game {
    constructor(opt, items, seed, now = Date.now) {
      this.now = now; this.R = rng(seed); if (!opt) return; const o = this.opt = fixOpt(opt); this.items = items || []; // 나온 문제는 pool에 모으고 번호로 가리킨다 (그대로 저장했다가 되살릴 수 있게)
      this.pool = []; this.phase = 'lobby'; this.stage = 'solve'; this.paused = false; this.base = 0; this.from = 0; this.stat = {}; this.news = ''; this.newsNo = 0; this.players = {};
      // step: roll(굴리기) → move(갈 곳) → seal(도장 문제를 풀지) → ask(풀기) → miss(틀림). got: 명승지 번호 → 1(들고 있음) 또는 2(한양에 가져옴)
      this.teams = o.names.map((name, i) => ({ name, size: o.sizes[i], solved: 0, left: 0, lead: '', pos: 0, got: {}, step: 'roll', hold: null, k: 0, rolls: 0, n: 0, deck: [], misses: [] }));
    }
    save() { const { now, R, ...x } = this; return JSON.stringify({ ...x, base: this.el(), seed: Math.floor(R() * 2 ** 31) }); }
    // 되살리면 멈춘 채로 시작한다. 선생님이 '다시 시작'을 눌러야 시계가 간다
    static load(s, now = Date.now) { const j = JSON.parse(s), g = new Game(null, null, j.seed, now); delete j.seed; Object.assign(g, j); if (g.phase === 'run') g.paused = true; return g; }
    r(a, b) { return a + Math.floor(this.R() * (b - a + 1)); }
    el() { return this.phase !== 'run' || this.paused ? this.base : this.base + this.now() - this.from; } // 시작 전 셋을 세는 동안은 음수
    dur() { return this.opt[this.stage] * 60000; }
    // 기다리는 방(lobby)에서는 문제 풀기를, 모이는 시간(gather)에는 유람을 시작한다
    start() { if (this.phase === 'lobby' || this.phase === 'gather') { this.stage = this.phase === 'gather' ? 'tour' : 'solve'; this.phase = 'run'; this.base = -COUNT; this.from = this.now(); } }
    pause(on) { if (this.phase === 'run' && on !== this.paused) { this.base = this.el(); this.paused = on; this.from = this.now(); } }
    tick() { if (this.phase === 'run' && (this.el() >= this.dur() || this.stage === 'tour' && this.teams.every(m => this.done(m)))) this.finish(); }
    // 지금 마당을 끝낸다. 첫째 마당이 끝나면 기회를 나눠 주고 모둠이 모이기를 기다린다
    finish() {
      if (this.phase === 'over' || this.phase === 'gather') return; this.paused = false;
      if (this.stage === 'solve') { this.phase = 'gather'; this.base = 0; Object.values(this.players).forEach(p => p.hold = null); this.teams.forEach((m, t) => m.left = this.chance(t)); }
      else { this.base = Math.min(this.el(), this.dur()); this.phase = 'over'; this.teams.forEach(m => { m.step = 'roll'; m.hold = null; }); }
    }
    live(stage) { return this.phase === 'over' ? '게임이 끝났어요' : this.phase !== 'run' || this.el() < 0 ? '아직 시작하지 않았어요' : this.paused ? '선생님이 잠깐 멈췄어요' : this.stage !== stage ? '지금은 할 수 없어요' : ''; }
    done(m) { return !m.left && m.step === 'roll'; }
    tell(s) { this.newsNo++; this.news = s; }
    // 기회 k번을 더 얻는 데 모둠이 맞혀야 하는 수. 가장 큰 모둠이 per문제이고, 인원이 적으면 그만큼 덜 풀어도 된다
    need(t, k) { return Math.ceil(k * this.opt.per * this.teams[t].size / Math.max(...this.teams.map(m => m.size)) - 1e-9); }
    chance(t) { let k = 0; while (BASE + k < MAX && this.need(t, k + 1) <= this.teams[t].solved) k++; return BASE + k; }
    score(t) { return Object.entries(this.teams[t].got).reduce((s, [i, v]) => s + nodes[i].pt * v, 0); }
    carry(t) { return Object.values(this.teams[t].got).filter(v => v === 1).length; }
    canSeal(m) { return !!nodes[m.pos].pt && !m.got[m.pos]; }
    join(id, t) { const p = this.players[id]; if (p) p.team = t; else this.players[id] = { team: t, right: 0, n: 0, until: 0, hold: null, retry: [], deck: [], misses: [] }; }
    // m: 푸는 사람 또는 모둠, seal: 도장 문제인지
    draw(m, seal) {
      m.n++; const k = seal ? -1 : m.retry.findIndex(a => a.due <= m.n); if (k >= 0) return m.retry.splice(k, 1)[0]; const last = m.hold?.it ?? m.last;
      if (this.opt.source === 'gen') { const g = this.opt.gens.filter(id => !seal || !Quiz.GENS.find(x => x.id === id).pick), l = g.length ? g : this.opt.gens, past = m.past ||= []; let x; // 이미 낸 문제는 다시 내지 않는다. 남은 것이 거의 없을 때만 다시 나온다
        for (let i = 0; i < 40; i++) { x = Quiz.gen(l[this.r(0, l.length - 1)], (a, b) => this.r(a, b), seal || m.right >= MINE && i < 25, seal); if (!(seal && x.opts.length) && !past.some(j => Quiz.text(this.pool[j]) === Quiz.text(x) && String(this.pool[j].opts) === String(x.opts))) break; }
        past.push(this.pool.push(x) - 1); return { it: this.pool.length - 1, tries: 0 }; } // 보기에서 고르는 유형은 찍기 쉬워 도장 문제로 내지 않는다
      if (!m.deck.length) { const all = this.items.map((_, i) => i), l = all.filter(i => !!this.items[i].hard === seal); m.deck = shuffle(l.length ? l : all, this.R); if (m.deck.length > 1 && this.pool[last]?.src === m.deck[0]) m.deck.push(m.deck.shift()); }
      const i = m.deck.shift(); let p = this.pool.findIndex(x => x.src === i); if (p < 0) { this.pool.push({ ...this.items[i], src: i }); p = this.pool.length - 1; } m.last = p; return { it: p, tries: 0 };
    }
    // 채점. 거의 맞은 답은 문제마다 한 번만 봐준다
    mark(m, text) {
      const a = m.hold, it = this.pool[a.it], ok = Quiz.check(it, text); if (!ok && !a.near && Quiz.near(it, text)) { a.near = true; return null; }
      const key = it.kind || '=' + it.q, s = this.stat[key] ??= { it: a.it, try: 0, wrong: 0 }; s.try++; if (!ok) s.wrong++;
      const x = m.misses.find(x => x.it === a.it); if (ok) { if (x) x.fixed = true; } else if (!x) m.misses.push({ it: a.it }); return { ok, a, it };
    }
    // ----- 첫째 마당 -----
    // 풀 문제를 미리 준비해 둔다
    ready(id) { const p = this.players[id]; if (p && !p.hold && !this.live('solve')) p.hold = this.draw(p, false); }
    answer(id, text, n) {
      const e = this.live('solve'), p = this.players[id]; if (e) return { msg: e }; this.ready(id); if (n !== p.n) return { msg: '다음 문제가 나왔어요' }; if (this.el() < p.until - 400) return { msg: '조금만 기다려요' };
      const z = this.mark(p, text); if (!z) return { msg: '거의 맞았어요! 글자를 다시 살펴보세요.' }; const v = { ok: z.ok };
      if (z.ok) { const c = this.chance(p.team); p.right++; this.teams[p.team].solved++; if (this.chance(p.team) > c) v.chance = c + 1; }
      else { p.until = this.el() + REST; if (!z.a.tries) { p.retry.push({ it: z.a.it, tries: 1, due: p.n + RETRY + 1 }); v.again = true; } else { p.until += 3000; Object.assign(v, { answer: z.it.a, note: z.it.note, q: Quiz.text(z.it), frac: z.it.frac }); } }
      p.hold = this.draw(p, false); return v;
    }
    // ----- 둘째 마당 -----
    // 유람할 기기를 정한다. 다른 기기가 넘겨받을 수도 있다
    lead(id) { const p = this.players[id]; if (this.phase !== 'gather' && this.stage !== 'tour') return '지금은 할 수 없어요'; this.teams[p.team].lead = id; return ''; }
    turn(id, ...steps) { const e = this.live('tour'), m = this.teams[this.players[id].team]; return e || (m.lead !== id ? '다른 기기로 유람하고 있어요' : steps.includes(m.step) ? '' : '지금은 할 수 없어요'); }
    roll(id) { const e = this.turn(id, 'roll'), m = this.teams[this.players[id].team]; if (e) return { msg: e }; if (!m.left) return { msg: '기회를 다 썼어요' }; m.left--; m.rolls++; m.k = this.r(1, 5); m.step = 'move'; return { dice: m.k }; }
    go(id, to) {
      const e = this.turn(id, 'move'), t = this.players[id].team, m = this.teams[t]; if (e) return { msg: e }; if (!reach(m.pos, m.k).includes(to)) return { msg: '갈 수 없는 곳이에요' };
      m.path = Board.route(m.pos, to, m.k); m.pos = to; m.step = this.canSeal(m) ? 'seal' : 'roll'; const n = to ? 0 : this.carry(t), was = this.score(t); if (n) { for (const i in m.got) m.got[i] = 2; this.tell(`${m.name}: 한양에 돌아와 도장 ${n}개가 두 배!`); } return { home: n, points: this.score(t) - was };
    }
    // 도장 문제를 연다. 한 번 틀린 뒤에는 기회 1번을 써야 한다
    seal(id) { const e = this.turn(id, 'seal', 'miss'), m = this.teams[this.players[id].team]; if (e) return e; if (m.step === 'miss') m.left--; m.hold = this.draw(m, true); m.step = 'ask'; return ''; }
    pass(id) { const e = this.turn(id, 'seal', 'miss'); if (!e) this.teams[this.players[id].team].step = 'roll'; return e; }
    stamp(id, text, n) {
      const e = this.turn(id, 'ask'), m = this.teams[this.players[id].team]; if (e) return { msg: e }; if (n !== m.n) return { msg: '다음 문제가 나왔어요' }; const z = this.mark(m, text); if (!z) return { msg: '거의 맞았어요! 글자를 다시 살펴보세요.' };
      m.hold = null; if (z.ok) { m.got[m.pos] = 1; m.step = 'roll'; this.tell(`${m.name}: ${nodes[m.pos].name} 도장을 찍었어요`); return { ok: true, seal: m.pos }; } m.step = m.left ? 'miss' : 'roll'; return { ok: false };
    }
    // ----- 화면에 보낼 모습 -----
    map() { return { mode: 'yuram', solve: this.opt.solve * 60000, tour: this.opt.tour * 60000, per: this.opt.per, base: BASE, max: MAX, mine: this.opt.source === 'gen' ? MINE : 0 }; }
    // 첫째 마당에는 기회가 늘 때만 바뀐다. 한 문제마다 모든 기기에 보내면 사용량이 늘어난다
    view(on = () => 0) {
      const s = this.stage === 'solve' && this.phase !== 'over', v = { phase: this.paused ? 'pause' : this.phase, stage: this.stage, news: this.news, newsNo: this.newsNo, teams: this.teams.map((m, i) => ({ name: m.name, size: m.size, on: on(i), chance: s ? this.chance(i) : m.left, score: this.score(i), pos: m.pos, path: m.path, got: m.got, done: this.stage === 'tour' && this.done(m) })) };
      if (this.phase === 'over') { this.teams.forEach((m, i) => v.teams[i].right = m.solved); v.review = Object.values(this.stat).filter(s => s.wrong).sort((a, b) => b.wrong / b.try - a.wrong / a.try).slice(0, 8).map(s => { const it = this.pool[s.it]; return { try: s.try, wrong: s.wrong, ...(it.kind ? { kind: it.kind } : { q: it.q, a: it.a, frac: it.frac }) }; }); } // 누가 틀렸는지는 넣지 않는다
      return v;
    }
    show(m) { const it = this.pool[m.hold.it], [mode, unit] = Quiz.mode(it); return { n: m.n, q: it.q, opts: it.opts, tap: it.tap, L: it.L, B: it.B, mode, unit, frac: !!it.frac, retry: m.hold.tries > 0 }; }
    // 한 기기에만 보내는 것. 내가 맞힌 수는 여기에만 있다
    mine(id) {
      const p = this.players[id], t = p.team, m = this.teams[t], v = { team: t, right: p.right, lead: m.lead ? m.lead === id ? 1 : 2 : 0 };
      if (this.phase === 'run' && this.stage === 'solve') { this.ready(id); if (p.hold) v.ask = this.show(p); v.until = p.until; const k = this.chance(t) - BASE; if (BASE + k < MAX) { v.from = m.solved - this.need(t, k); v.need = this.need(t, k + 1) - this.need(t, k); } }
      if (this.stage === 'tour' && this.phase === 'run') { v.step = m.step; v.carry = this.carry(t); v.who = m.rolls % m.size + 1; if (m.step === 'move') { v.k = m.k; v.can = m.lead === id ? reach(m.pos, m.k) : []; } if (m.step === 'ask' && m.lead === id) v.ask = this.show(m); }
      if (this.phase === 'over') { const all = [...p.misses, ...m.misses.filter(x => !p.misses.some(y => y.it === x.it)).map(x => ({ ...x, seal: true }))]; v.misses = all.map(x => { const it = this.pool[x.it]; return { q: Quiz.text(it), a: it.a, note: it.note, frac: !!it.frac, fixed: !!x.fixed, seal: !!x.seal }; }); } return v;
    }
  }
  root.Engine = { Game, fixOpt, fixSet, playable, rng, COUNT, BASE, MAX };
})(typeof window === 'undefined' ? module.exports : window);
