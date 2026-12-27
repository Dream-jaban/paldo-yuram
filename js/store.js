// 선생님 화면이 쓰는 저장소. 문제 묶음과 설정은 이 브라우저에만 두고, 게임은 TV 화면 창에 맡긴다
// 문제 묶음(relay-data)은 퀴즈 이어달리기와 함께 쓴다. 두 사이트의 주소 앞부분이 같으면 한쪽에서 만든 묶음이 다른 쪽에도 보인다
// yuram-next: 다음에 할 게임 / yuram-status: TV 화면이 알려 주는 지금 상태 / yuram-cmd: TV 화면에 시키는 일
const Store = (() => {
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { throw Error('저장할 자리가 모자라요. 안 쓰는 문제 묶음을 지워 주세요.'); } };
  const load = () => { const d = read('relay-data', {}); return { sets: (d.sets || []).map(Engine.fixSet), opt: Engine.fixOpt(read('yuram-opt', {})) }; }, keepSets = sets => write('relay-data', { ...read('relay-data', {}), sets });
  function state() { const s = read('yuram-status', { phase: 'none' }), open = Date.now() - (s.at || 0) < 70000, next = localStorage.getItem('yuram-next'); if (open) return { phase: s.phase, teams: s.teams, code: s.code, open }; return { phase: next ? 'ready' : localStorage.getItem('yuram-host') ? s.phase === 'run' ? 'pause' : s.phase : 'none', open: false }; }
  return {
    state, data: () => ({ ...load(), gens: Quiz.GENS.map(({ id, name, eg }) => ({ id, name, eg })), state: state() }),
    set(x) { const d = load(), s = Engine.fixSet(x), i = d.sets.findIndex(y => y.id === s.id); if (i < 0) { s.id = 's' + Date.now().toString(36); d.sets.push(s); } else d.sets[i] = s; keepSets(d.sets); return s; },
    delset({ id }) { const d = load(); d.sets = d.sets.filter(s => s.id !== id); keepSets(d.sets); return {}; },
    new(o) { const d = load(); d.opt = Engine.fixOpt(o); let items = []; if (d.opt.source === 'set') { const s = d.sets.find(x => x.id === d.opt.set); if (!s) throw Error('문제 묶음을 골라 주세요.'); items = Engine.playable(s); if (items.length < 3) throw Error('게임에 쓸 문제가 3개보다 적어요. 문제를 더 넣어 주세요.'); } write('yuram-opt', d.opt); write('yuram-next', { id: Date.now(), opt: d.opt, items }); const s = state(); return s.open ? s : { phase: 'ready', open: false }; },
    ctl() { localStorage.removeItem('yuram-next'); if (state().open) write('yuram-cmd', { do: 'close', id: Date.now() }); else localStorage.removeItem('yuram-host'); return { phase: 'none' }; }
  };
})();
