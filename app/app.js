{
const KEY = 'treino-xadrez-v1';
let save = {};
try { save = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
for (const k of ['lines', 'puz', 'ends', 'real']) save[k] = save[k] || {};
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clean = s => s.replace(/[+#?!]/g, '');
const pct = (w, d, l) => w + d + l ? Math.round(100 * (w + d / 2) / (w + d + l)) : 0;
const colr = v => v >= 55 ? 'var(--good)' : v < 45 ? 'var(--acc)' : 'var(--dk)';
const TIPO = { pendurou: 'Peça pendurada', ganhe: 'Captura de graça', mate: 'Mate que você não viu', mateado: 'Ameaça de mate', tatica: 'Outros' };
const FASE = { abertura: 'Abertura', meio: 'Meio-jogo', final: 'Final' };
const SHORT = { 'w-e5': '1…e5', 'w-d5': '1…d5', 'w-c6': '1…c6', 'w-e6': '1…e6', 'w-c5': '1…c5', 'w-ot': 'Outras', 'b-e4d4': '1.e4 · 2.d4', 'b-e4nf3': '1.e4 · 2.Nf3', 'b-e4ot': '1.e4 · outras', 'b-d4': '1.d4', 'b-ot': 'Outras', 'b-e4old': '1.e4 sem Francesa' };
const NAME = { 'w-e5': 'Italiana / Petrov', 'w-d5': 'Escandinava', 'w-c6': 'Caro-Kann', 'w-e6': 'Francesa', 'w-c5': 'Siciliana', 'w-ot': '1…Nc6, d6, Nf6, g6', 'b-e4d4': 'Francesa', 'b-e4nf3': 'Francesa', 'b-e4ot': 'Francesa', 'b-d4': 'Gambito / London', 'b-ot': '1.e3, Nf3, c4…' };
const famById = Object.fromEntries(FAM.map(f => [f.id, f]));
[['inicio', 'wn'], ['brancas', 'wk'], ['pretas', 'bk'], ['erros', 'bn'], ['finais', 'wp']].forEach(([t, p]) => $('i-' + t).src = PIECES[p]);

// ---------- board ----------
const boardEl = $('board'), arrowsEl = $('arrows'), panel = $('panel');
let game = new Chess(), flip = false, sel = null, last = null, marks = {}, arrows = [], onMove = null, timer = null;
const later = (fn, ms) => { clearTimeout(timer); timer = setTimeout(fn, ms); };
function key4(g) {
  const p = g.fen().split(' ');
  if (p[3] !== '-' && !g.moves({ verbose: true }).some(m => m.flags.includes('e'))) p[3] = '-';
  return p.slice(0, 4).join(' ');
}
function xy(sq) {
  const f = sq.charCodeAt(0) - 97, r = +sq[1] - 1;
  return flip ? [(7 - f) * 100 + 50, r * 100 + 50] : [f * 100 + 50, (7 - r) * 100 + 50];
}
function drawArrows() {
  arrowsEl.innerHTML = arrows.map(([a, b, c]) => {
    const [x1, y1] = xy(a), [x2, y2] = xy(b), dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
    const ex = x2 - ux * 30, ey = y2 - uy * 30, sx = x1 + ux * 22, sy = y1 + uy * 22;
    const px = -uy, py = ux, hx = x2 - ux * 8, hy = y2 - uy * 8;
    return `<g opacity=".88"><line x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" stroke="${c}" stroke-width="18" stroke-linecap="round"/><polygon points="${hx},${hy} ${ex + px * 26},${ey + py * 26} ${ex - px * 26},${ey - py * 26}" fill="${c}"/></g>`;
  }).join('');
}
function draw() {
  const F = 'abcdefgh'; let h = ''; const dz = dangerMarks();
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const rr = flip ? r : 7 - r, ff = flip ? 7 - f : f, sq = F[ff] + (rr + 1), p = game.get(sq);
    const cls = ['sq', (rr + ff) % 2 ? 'l' : 'd'];
    if (last && (last.from === sq || last.to === sq)) cls.push('last');
    if (sel === sq) cls.push('sel');
    if (marks[sq]) cls.push(marks[sq]); else if (dz[sq]) cls.push(dz[sq]);
    let co = '';
    if (f === 0) co += `<span class="c r">${rr + 1}</span>`;
    if (r === 7) co += `<span class="c f">${F[ff]}</span>`;
    h += `<div class="${cls.join(' ')}" data-sq="${sq}" style='${p ? `background-image:url("${PIECES[p.color + p.type]}")` : ''}'>${co}</div>`;
  }
  boardEl.innerHTML = h; drawArrows(); strip();
}
const clearDots = () => { for (const k in marks) if (marks[k] === 'dot') delete marks[k]; };
boardEl.addEventListener('click', e => {
  const t = e.target.closest('.sq'); if (!t || !onMove) return;
  const sq = t.dataset.sq, p = game.get(sq);
  if (sel) {
    const mv = game.moves({ square: sel, verbose: true }).find(m => m.to === sq);
    if (mv) { const from = sel; sel = null; clearDots(); arrows = []; onMove({ from, to: sq, promotion: 'q' }); return; }
  }
  if (p && p.color === game.turn()) { sel = sq; clearDots(); game.moves({ square: sq, verbose: true }).forEach(m => { if (!marks[m.to]) marks[m.to] = 'dot'; }); }
  else { sel = null; clearDots(); }
  draw();
});
const shake = () => { boardEl.classList.remove('shake'); void boardEl.offsetWidth; boardEl.classList.add('shake'); };
function play(m) { const r = game.move(m); if (r) last = { from: r.from, to: r.to }; return r; }
const sqOf = (fen, san) => new Chess(fen).move(san);
function reset(fen, asBlack) { game = fen ? new Chess(fen) : new Chess(); flip = asBlack; sel = null; last = null; marks = {}; arrows = []; }
const sideName = c => c === 'w' ? 'Brancas' : 'Pretas';
function status(main, sub, cls) { const s = $('st'); if (s) { s.className = 'status ' + (cls || ''); s.innerHTML = `<i></i><div>${main}${sub ? `<small>${sub}</small>` : ''}</div>`; } }
const segHtml = (opts, cur, attr) => opts.map(([v, l]) => `<button data-${attr}="${v}" aria-pressed="${v === cur}">${l}</button>`).join('');

const NOTES = {};
LINES.forEach(l => { const g = new Chess(); l.moves.forEach((m, i) => { const k = key4(g) + '|' + clean(m); if (l.notes[i] && !NOTES[k]) NOTES[k] = l.notes[i]; g.move(m); }); });

// ---------- peças, perigos e placar ----------
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const NM = { p: 'peão', n: 'cavalo', b: 'bispo', r: 'torre', q: 'dama', k: 'rei' };
const ART = { p: 'o', n: 'o', b: 'o', r: 'a', q: 'a', k: 'o' };
const pn = t => `${ART[t]} ${NM[t]}`;
const K8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
function attackers(B, r, c, col) {
  const out = [], at = (rr, cc) => rr >= 0 && rr < 8 && cc >= 0 && cc < 8 ? B[rr][cc] : null;
  const pr = col === 'w' ? r + 1 : r - 1;
  for (const dc of [-1, 1]) { const p = at(pr, c + dc); if (p && p.color === col && p.type === 'p') out.push('p'); }
  for (const [dr, dc] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) { const p = at(r + dr, c + dc); if (p && p.color === col && p.type === 'n') out.push('n'); }
  for (const [dr, dc] of K8) { const p = at(r + dr, c + dc); if (p && p.color === col && p.type === 'k') out.push('k'); }
  for (const [dr, dc] of K8) {
    let rr = r + dr, cc = c + dc;
    while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
      const p = B[rr][cc];
      if (p) { const diag = dr && dc; if (p.color === col && (p.type === 'q' || (diag && p.type === 'b') || (!diag && p.type === 'r'))) out.push(p.type); break; }
      rr += dr; cc += dc;
    }
  }
  return out;
}
// peças de "col" que estão em perigo (atacadas sem defesa, ou atacadas por peça mais barata)
function hanging(g, col) {
  const B = g.board(), enemy = col === 'w' ? 'b' : 'w', out = [];
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = B[r][c]; if (!p || p.color !== col || p.type === 'k') continue;
    const att = attackers(B, r, c, enemy); if (!att.length) continue;
    const def = attackers(B, r, c, col);
    if (!def.length || Math.min(...att.map(t => VAL[t] || 100)) < VAL[p.type]) out.push({ sq: 'abcdefgh'[c] + (8 - r), t: p.type });
  }
  return out;
}
function dangerMarks() {
  if (!save.danger) return {};
  const me = flip ? 'b' : 'w', them = me === 'w' ? 'b' : 'w', m = {};
  hanging(game, them).forEach(x => m[x.sq] = 'fr');
  hanging(game, me).forEach(x => m[x.sq] = 'dz');
  return m;
}
function matPhrase(d) {
  const a = Math.abs(d);
  if (!a) return 'Material igual';
  const w = a === 1 ? 'um peão' : a === 2 ? 'dois peões' : a === 3 ? 'uma peça' : a === 4 ? 'uma peça e um peão' : a === 5 ? 'uma torre' : a < 9 ? 'uma torre e mais' : 'uma dama ou mais';
  return (d > 0 ? 'Você está ganhando por ' : 'Você está perdendo por ') + w;
}
function strip() {
  const el = $('mat'); if (!el) return;
  const me = flip ? 'b' : 'w', them = me === 'w' ? 'b' : 'w', cnt = { w: {}, b: {} };
  game.board().flat().forEach(p => { if (p) cnt[p.color][p.type] = (cnt[p.color][p.type] || 0) + 1; });
  const init = { q: 1, r: 2, b: 2, n: 2, p: 8 };
  const took = col => { const o = col === 'w' ? 'b' : 'w', a = []; for (const t in init) for (let i = 0; i < Math.max(0, init[t] - (cnt[o][t] || 0)); i++) a.push(o + t); return a; };
  const mat = c => Object.entries(cnt[c]).reduce((s, [t, n]) => s + VAL[t] * n, 0);
  const d = mat(me) - mat(them), icons = a => a.map(k => `<img src="${PIECES[k]}" alt="">`).join('');
  const tm = took(me), tt = took(them);
  el.innerHTML = `<b style="color:${d > 0 ? 'var(--good)' : d < 0 ? 'var(--bad)' : 'inherit'}">${matPhrase(d)}</b>
    <div class="cap">${tm.length ? icons(tm) + '<span>você pegou</span>' : ''}</div>
    <div class="cap">${tt.length ? icons(tt) + '<span>ele pegou</span>' : ''}</div>`;
}

// ---------- Stockfish no navegador ----------
let SF = null, sfQ = Promise.resolve();
function sfStart() {
  if (SF) return SF;
  SF = new Promise(res => {
    const tryW = (f, next) => {
      let w; try { w = new Worker(f); } catch (e) { return next ? next() : res(null); }
      const to = setTimeout(() => { w.terminate(); next ? next() : res(null); }, 8000);
      w.onmessage = e => { if (e.data === 'uciok') { clearTimeout(to); res(w); } };
      w.onerror = () => { clearTimeout(to); w.terminate(); next ? next() : res(null); };
      w.postMessage('uci');
    };
    tryW('stockfish.js', () => tryW('stockfish.asm.js', null));
  });
  return SF;
}
function sfGo(fen, depth, only) {
  const job = sfQ.then(async () => {
    const w = await sfStart(); if (!w) return null;
    return new Promise(res => {
      const info = { cp: 0, mate: null, pv: [] };
      w.onmessage = e => {
        const d = String(e.data);
        if (d.startsWith('info') && d.includes(' pv ')) {
          const m = d.match(/score (cp|mate) (-?\d+)/);
          if (m) { if (m[1] === 'cp') { info.cp = +m[2]; info.mate = null; } else info.mate = +m[2]; }
          info.pv = d.split(' pv ')[1].trim().split(' ');
        } else if (d.startsWith('bestmove')) {
          const b = d.split(' ')[1]; if (!info.pv.length && b && b !== '(none)') info.pv = [b]; res(info);
        }
      };
      w.postMessage('position fen ' + fen); w.postMessage(`go depth ${depth} movetime 2500${only ? ' searchmoves ' + only : ''}`);
    });
  });
  sfQ = job.catch(() => {}); return job;
}
const uci = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
const myScore = (info, myTurn) => { if (!info) return 0; const s = info.mate !== null ? (info.mate > 0 ? 100000 - info.mate : -100000 - info.mate) : info.cp; return myTurn ? s : -s; };

// ---------- "E se...?" ----------
let sb = null;
function whatIf(startFen) {
  if (sb) return;
  sb = { fen: game.fen(), last, marks: { ...marks }, arrows: [...arrows], onMove, flip, stack: [] };
  clearTimeout(timer);
  [...panel.children].forEach(c => c.style.display = 'none');
  const d = document.createElement('div'); d.id = 'sb'; d.className = 'panel';
  d.innerHTML = `<div class="box" style="display:grid;gap:10px"><span class="tag a" style="justify-self:start">Modo E se…?</span><div class="status" id="sbst"></div><div id="sbout"></div></div>
    <div class="acts"><button class="btn" id="sbback">Voltar</button><button class="btn p" id="sbexit">Sair</button></div>`;
  panel.prepend(d);
  if (startFen) { game = new Chess(startFen); last = null; }
  sb.me = game.turn(); marks = {}; arrows = []; onMove = sbMove; draw();
  sbStatus('Faça o lance que você quiser.', 'O Stockfish responde como o melhor adversário possível. Depois você pode continuar jogando.');
  $('sbback').onclick = sbBack; $('sbexit').onclick = sbExit;
  sfStart().then(w => { if (!w) sbStatus('Não deu para carregar o Stockfish neste aparelho.', 'Tente de novo mais tarde.', 'no'); });
}
function sbStatus(main, sub, cls) { const s = $('sbst'); if (s) { s.className = 'status ' + (cls || ''); s.innerHTML = `<i></i><div>${main}${sub ? `<small>${sub}</small>` : ''}</div>`; } }
function sbExit() {
  if (!sb) return;
  $('sb').remove(); [...panel.children].forEach(c => c.style.display = '');
  game = new Chess(sb.fen); last = sb.last; marks = sb.marks; arrows = sb.arrows; onMove = sb.onMove; flip = sb.flip; sb = null; sfQ = Promise.resolve(); draw();
}
function sbBack() {
  if (!sb || !sb.stack.length) return;
  const f = sb.stack.pop(); game = new Chess(f); last = null; arrows = []; marks = {}; onMove = sbMove; $('sbout').innerHTML = '';
  sbStatus('Sua vez de novo.', 'Tente outro lance.'); draw();
}
let sbBusy = false;
async function sbMove(m) {
  if (!sb || sbBusy || game.turn() !== sb.me) return;
  sbBusy = true;
  const before = game.fen(); const mine = play(m); sb.stack.push(before); marks = {}; draw();
  $('sbout').innerHTML = '';
  if (game.game_over()) { sbBusy = false; return sbStatus(game.in_checkmate() ? 'Xeque-mate! Você ganhou.' : 'Empate.', '', game.in_checkmate() ? 'ok' : ''); }
  sbStatus(`Você jogou ${esc(mine.san)}. Stockfish pensando…`, '', 'them');
  const myU = mine.from + mine.to + (mine.promotion || '');
  const best = await sfGo(before, 13);
  const isBest = best && best.pv[0] === myU;
  const mineA = isBest ? best : await sfGo(before, 13, myU);
  const fenAfter = game.fen();
  if (!sb) { sbBusy = false; return; }
  if (!best || !mineA || mineA.pv.length < 2) { sbBusy = false; return sbStatus('Não deu para analisar.', '', 'no'); }
  // mesma raiz e mesma profundidade: comparação justa entre o seu lance e o melhor
  const a = { cp: -mineA.cp, mate: mineA.mate === null ? null : -mineA.mate, pv: mineA.pv.slice(1) };
  const preS = myScore(best, true), postS = myScore(mineA, true);
  // sequência e peças perdidas
  const g = new Chess(fenAfter), sans = [], lost = { me: [], him: [] };
  for (const u of a.pv.slice(0, 6)) {
    const r = g.move(uci(u)); if (!r) break; sans.push(r.san);
    if (r.captured) (r.color === sb.me ? lost.him : lost.me).push(r.captured);
  }
  const g1 = new Chess(fenAfter), rep = g1.move(uci(a.pv[0]));
  // texto do que ele faz
  let what = `Ele responde <b>${esc(rep.san)}</b>`;
  if (rep.captured) {
    const recap = g1.moves({ verbose: true }).some(x => x.to === rep.to);
    what += ` e captura ${pn(rep.captured)} em ${rep.to}${recap ? '' : ', e você não consegue recapturar'}.`;
  } else if (hanging(g1, sb.me).filter(x => VAL[x.t] >= 3).length >= 2) what += ' e agora ataca duas peças suas ao mesmo tempo.';
  else if (g1.in_check()) what += ' com xeque.';
  else what += '.';
  const net = lost.me.reduce((s, t) => s + VAL[t], 0) - lost.him.reduce((s, t) => s + VAL[t], 0);
  let verdict, cls;
  if (a.mate !== null && a.mate > 0) { verdict = `Não funciona: ele tem mate em ${a.mate}.`; cls = 'no'; }
  else if (a.mate !== null && a.mate < 0) { verdict = 'Ótimo: você tem mate!'; cls = 'ok'; }
  else if (isBest) { verdict = 'Funciona! É o melhor lance.'; cls = 'ok'; }
  else if (preS - postS <= 60) { verdict = 'Funciona! Seu lance é bom.'; cls = 'ok'; }
  else if (preS - postS <= 200 && net <= 0) { verdict = 'Mais ou menos: não perde nada, mas tinha lance melhor.'; cls = ''; }
  else { verdict = net > 0 ? 'Não funciona: você perde material.' : 'Não funciona: ele fica bem melhor.'; cls = 'no'; }
  // mostra a resposta com seta e joga
  arrows = [[rep.from, rep.to, 'var(--bad)']]; draw();
  later(() => {
    if (!sb) return;
    play(uci(a.pv[0])); arrows = [[rep.from, rep.to, 'var(--bad)']];
    if (rep.captured) marks = { [rep.to]: 'hang' };
    draw(); onMove = sbMove; sbBusy = false;
    const icons = (arr, col) => arr.length ? arr.map(t => `<img src="${PIECES[col + t]}" alt="${NM[t]}">`).join('') : '<em>nada</em>';
    const meC = sb.me, hiC = meC === 'w' ? 'b' : 'w';
    sbStatus(verdict, what, cls);
    $('sbout').innerHTML = `<div class="lose"><span>Nos próximos lances você perde: ${icons(lost.me, meC)}</span><span>Ele perde: ${icons(lost.him, hiC)}</span></div>
      <p class="small" style="margin:6px 0 0">Sequência do Stockfish: ${sans.map(esc).join(' ')}. Pode continuar jogando daqui, ou tocar em Voltar.</p>`;
  }, 650);
}

// ---------- aberturas ----------
let fam = null, omode = 'real', li = 0, learn = true;
function openingTab(side) {
  sb = null; sbBusy = false;
  const S = side === 'w' ? 'W' : 'B';
  if (!fam || fam.side !== side) fam = FAM.find(f => f.side === side);
  $('fam' + S).innerHTML = FAM.filter(f => f.side === side && !f.hide).map(f => {
    const n = f.rec[0] + f.rec[1] + f.rec[2], v = pct(...f.rec);
    return `<button class="chip" data-f="${f.id}" aria-pressed="${f.id === fam.id}"><b>${SHORT[f.id]}</b><small>${NAME[f.id]}${n >= 5 ? ` · <span style="color:${colr(v)}">${v}%</span>` : ''}</small></button>`;
  }).join('');
  $('fam' + S).querySelectorAll('[data-f]').forEach(b => b.onclick = () => { fam = famById[b.dataset.f]; li = fam.lines[0]; openingTab(side); });
  const n = fam.rec[0] + fam.rec[1] + fam.rec[2], ne = PUZ.filter(p => p.fam === fam.id).length;
  $('info' + S).innerHTML = `<span>Sua faixa joga isso: <b>${fam.pct}%</b></span><span>Você: <b style="color:${colr(pct(...fam.rec))}">${n ? pct(...fam.rec) + '%' : '—'}</b> em ${n} jogos</span>`;
  $('seg' + S).innerHTML = segHtml([['real', 'Treinar'], ['lines', 'Linhas'], ['err', `Erros (${ne})`]], omode, 'o');
  $('seg' + S).querySelectorAll('[data-o]').forEach(b => b.onclick = () => { omode = b.dataset.o; openingTab(side); });
  if (omode === 'real') realStart();
  else if (omode === 'lines') linesStart();
  else puzzleStart(() => PUZ.filter(p => p.fam === fam.id));
}

// treino realista
let hist = [], errs = 0, hintN = 0, lastNote = '';
const mySide = () => fam.side;
const node = () => TREE[mySide() + ':' + key4(game)];
function exHtml(k, chosen) {
  const N = TREE[mySide() + ':' + k]; if (!N) return '';
  const mine = Object.fromEntries(N.h.map(([s, n]) => [clean(s), n]));
  const rows = N.b.slice(0, 5).map(([s, p]) => `<div class="r ${clean(s) === clean(chosen) ? 'hl' : ''}"><span>${esc(s)}</span><span class="t"><i style="width:${p}%"></i></span><span>${Math.round(p)}%</span><span class="v">${mine[clean(s)] ? mine[clean(s)] + '×' : '—'}</span></div>`).join('');
  return `<div class="box ex"><h4>O que ele podia jogar</h4><div class="r hd"><span>Lance</span><span>Sua faixa</span><span></span><span class="v">vs você</span></div>${rows}</div>`;
}
function realPanel(exK, exM) {
  panel.innerHTML = `<div class="box"><div class="status" id="st"></div></div>
    <div class="acts"><button class="btn" id="hint">Dica</button><button class="btn w" id="wi">E se…?</button><button class="btn p" id="again">Nova partida</button></div>
    <div id="ex">${exK ? exHtml(exK, exM) : ''}</div><div class="moves" id="mv"></div>`;
  $('again').onclick = realStart; $('hint').onclick = realHint;
  $('wi').onclick = () => { if (node() && 'm' in node()) whatIf(); else status('Espere a sua vez.', '', ''); };
}
function showHist() { $('mv').innerHTML = hist.map((s, i) => (i % 2 ? '' : `${i / 2 + 1}. `) + `<b>${esc(s)}</b>`).join(' '); }
function realStart() {
  reset(null, fam.side === 'b'); hist = []; errs = 0; lastNote = ''; onMove = realMove;
  let k0 = null, m0 = null;
  fam.pre.forEach(m => { const mine = game.turn() === fam.side; const k = key4(game); const r = play(m); hist.push(r.san); if (!mine) { k0 = k; m0 = r.san; } });
  realPanel(k0, m0); showHist(); draw();
  status('Sua vez', 'O adversário joga o que jogadores da sua faixa jogam de verdade.', 'me');
  realStep(true);
}
function realStep(first) {
  const N = node(); hintN = 0;
  if (!N || game.game_over()) return realEnd();
  if ('m' in N) { draw(); return; }
  const opts = N.c.filter(s => !(first && fam.ex.includes(s)));
  if (!opts.length) return realEnd();
  const w = opts.map(s => (N.b.find(x => x[0] === s) || [0, 1])[1]);
  let r = Math.random() * w.reduce((a, b) => a + b, 0), pick = opts[0];
  for (let i = 0; i < opts.length; i++) { r -= w[i]; if (r <= 0) { pick = opts[i]; break; } }
  const k = key4(game);
  status('Ele está pensando…', lastNote, 'them');
  later(() => {
    const res = play(pick); hist.push(res.san); draw(); showHist();
    $('ex').innerHTML = exHtml(k, res.san);
    const M = node();
    if (M && M.punir) status(`Ele jogou ${esc(res.san)}. Isso é um erro!`, 'Ache o lance que pune.', 'no');
    else status(`Ele jogou ${esc(res.san)}. Sua vez.`, lastNote, 'me');
    lastNote = '';
    realStep(false);
  }, 550);
}
function realMove(m) {
  const N = node(), r = new Chess(game.fen()).move(m);
  if (!N || !r || !('m' in N)) return;
  if (clean(r.san) === clean(N.m)) {
    const k = key4(game); play(m); hist.push(r.san); marks = {}; draw(); showHist();
    const note = NOTES[k + '|' + clean(r.san)];
    lastNote = `✓ ${esc(r.san)}${note ? ' — ' + esc(note) : ''}`;
    realStep(false);
  } else if (N.alt.some(a => clean(a) === clean(r.san))) {
    status(`${esc(r.san)} também é bom.`, 'Mas aqui treinamos outro lance. A peça está marcada.', '');
    marks = { [sqOf(game.fen(), N.m).from]: 'hint' }; draw();
  } else {
    errs++; shake();
    const g = new Chess(game.fen()); g.move(m);
    const hung = r.piece !== 'p' && g.moves({ verbose: true }).some(x => x.to === r.to);
    status(`${esc(r.san)} não.`, hung ? `Em ${r.to} a peça pode ser capturada.` : 'Tente outro lance ou peça uma dica.', 'no');
  }
}
function realHint() {
  const N = node(); if (!N || !('m' in N)) return;
  const c = sqOf(game.fen(), N.m); hintN++;
  if (hintN > 1) { arrows = [[c.from, c.to, 'var(--good)']]; status(`O lance é ${esc(N.m)}.`, '', ''); } else marks = { [c.from]: 'hint' };
  draw();
}
function realEnd() {
  onMove = null; save.real[fam.id] = (save.real[fam.id] || 0) + 1; store();
  status(errs ? `Fim da abertura · ${errs} erro(s)` : 'Fim da abertura · sem erros!', 'Daqui pra frente cada um joga uma coisa. Termine o desenvolvimento e faça o roque.', errs ? '' : 'ok');
}

// linhas
let L = null, idx = 0;
function linesStart() {
  if (!fam.lines.length) { reset(null, fam.side === 'b'); onMove = null; draw(); panel.innerHTML = '<div class="box">Sem linha explicada para esta abertura. Use <b>Treinar</b>.</div>'; return; }
  if (!fam.lines.includes(li)) li = fam.lines[0];
  panel.innerHTML = `<div class="chips wrapr">${fam.lines.map(i => `<button class="chip" data-l="${i}" aria-pressed="${i === li}"><b>${esc(LINES[i].name.replace(/\s*\(.*?\)\s*/g, ' ').trim())}</b>${save.lines[i] ? '<small>✓ feita</small>' : ''}</button>`).join('')}</div>
    <div class="box"><div class="status" id="st"></div></div>
    <label class="toggle"><input type="checkbox" id="learn" ${learn ? 'checked' : ''}> Mostrar o lance certo</label>
    <div class="acts"><button class="btn w" id="wi">E se…?</button><button class="btn p" id="rs">Recomeçar</button></div><div class="moves" id="mv"></div>`;
  $('wi').onclick = () => { if (L && game.turn() === L.side) whatIf(); };
  panel.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { li = +b.dataset.l; linesStart(); });
  $('learn').onchange = e => { learn = e.target.checked; lineGo(); };
  $('rs').onclick = lineGo; lineGo();
}
function lineGo() { L = LINES[li]; idx = 0; errs = 0; reset(null, L.side === 'b'); onMove = lineMove; status('Sua vez', learn ? 'A seta mostra o lance.' : 'Jogue de memória.', 'me'); lineStep(); }
const lineMoves = () => L.moves.map((m, i) => (i % 2 ? '' : `${i / 2 + 1}. `) + (i < idx ? `<b>${esc(m)}</b>` : i === idx ? '<b>…</b>' : '')).join(' ');
function lineStep() {
  marks = {}; arrows = [];
  $('mv').innerHTML = lineMoves();
  if (idx >= L.moves.length) {
    draw(); if (!learn && !errs) { save.lines[li] = 1; store(); }
    return status(errs ? `Linha completa · ${errs} erro(s)` : 'Linha completa!', learn ? 'Agora desligue "Mostrar o lance certo" e jogue de memória.' : '', errs ? '' : 'ok');
  }
  if (game.turn() !== L.side) { draw(); later(() => { play(L.moves[idx]); lineNote(idx); idx++; lineStep(); }, 450); return; }
  if (learn) { const m = sqOf(game.fen(), L.moves[idx]); arrows = [[m.from, m.to, 'var(--good)']]; }
  draw();
}
function lineNote(i) { const n = L.notes[String(i)]; if (n) status(`${Math.floor(i / 2) + 1}.${i % 2 ? '..' : ''} ${esc(L.moves[i])}`, esc(n), ''); }
function lineMove(m) {
  const r = new Chess(game.fen()).move(m);
  if (r && clean(r.san) === clean(L.moves[idx])) { play(m); const i = idx; idx++; if (L.notes[String(i)]) lineNote(i); else status(`✓ ${esc(r.san)}`, '', 'ok'); lineStep(); }
  else { errs++; shake(); const c = sqOf(game.fen(), L.moves[idx]); marks = { [c.from]: 'hint' }; status(`${r ? esc(r.san) + ' não' : 'Não'} é o lance.`, 'A peça certa está marcada.', 'no'); draw(); }
}

// ---------- quebra-cabeças ----------
let P = null, tries = 0, pool = [];
function puzzleStart(fn) {
  pool = fn(); P = null;
  if (!pool.length) { reset(); onMove = null; draw(); panel.innerHTML = '<div class="box">Nenhum erro seu com esse filtro.</div>'; return; }
  panel.innerHTML = `<div class="box" style="display:grid;gap:10px"><div class="tags" id="tg"></div><div class="status" id="st"></div></div>
    <div class="acts"><button class="btn" id="hint">Dica</button><button class="btn" id="show">Resposta</button><button class="btn p" id="next">Próximo</button></div>
    <div id="out" style="display:grid;gap:10px"></div>
    <div class="prog"><span><i id="pb"></i></span><b id="pc"></b></div>`;
  $('next').onclick = nextPuzzle;
  $('hint').onclick = () => { marks = { [P.ba[0]]: 'hint' }; draw(); status('A peça certa está marcada.', '', ''); };
  $('show').onclick = () => finish(false, true);
  nextPuzzle();
}
function prog() { const s = pool.filter(p => save.puz[p.id] === 1).length; $('pb').style.width = 100 * s / pool.length + '%'; $('pc').textContent = `${s}/${pool.length}`; }
function nextPuzzle() {
  const todo = pool.filter(p => save.puz[p.id] === undefined), src = todo.length ? todo : pool;
  const i = P ? src.indexOf(P) : -1; P = src[(i + 1) % src.length];
  const me = new Chess(P.fen).turn();
  reset(P.fen, me === 'b'); tries = 0; onMove = puzzleMove;
  const [y, mo, d] = P.date.split('-');
  $('tg').innerHTML = `<span class="tag a">${TIPO[P.tag]}</span><span class="tag">${FASE[P.phase]}</span>${SHORT[P.fam] ? `<span class="tag">${SHORT[P.fam]}</span>` : ''}<span class="tag">${d}/${mo}/${y}</span>`;
  status(`${sideName(me)} jogam. Ache o melhor lance.`, '', me === 'w' ? 'me' : 'them');
  $('out').innerHTML = ''; prog(); draw();
}
function puzzleMove(m) {
  const r = new Chess(game.fen()).move(m); if (!r) return;
  if (P.ok.some(s => clean(s) === clean(r.san))) { play(m); marks = {}; if (save.puz[P.id] === undefined) save.puz[P.id] = tries ? 0 : 1; store(); finish(true); }
  else {
    tries++; shake(); if (save.puz[P.id] === undefined) { save.puz[P.id] = 0; store(); }
    marks = { [r.from]: 'bad', [r.to]: 'bad' }; draw(); later(() => { marks = {}; draw(); }, 700);
    status(`${esc(r.san)} não.`, clean(r.san) === clean(P.played) ? 'Foi o que você jogou na partida!' : 'Olhe xeques, capturas e ameaças.', 'no');
  }
}
function showErr() {
  reset(P.fen, flip); const a = game.move(P.played); last = { from: a.from, to: a.to };
  marks = P.hang ? { [P.hang]: 'hang' } : {};
  arrows = P.oa ? [[P.oa[0], P.oa[1], 'var(--bad)']] : []; onMove = null; draw();
}
function showFix() { reset(P.fen, flip); arrows = [[P.ba[0], P.ba[1], 'var(--good)']]; onMove = null; draw(); }
function finish(won, gaveUp) {
  if (gaveUp && save.puz[P.id] === undefined) { save.puz[P.id] = 0; store(); }
  onMove = null; prog();
  if (won) status('Isso!', '', 'ok'); else status(`A resposta era ${esc(P.best)}.`, '', '');
  $('out').innerHTML = `
    <div class="res x"><b>✗ Na partida: <em>${esc(P.played)}</em></b><p>${esc(P.why)}</p><button id="be">Ver no tabuleiro</button></div>
    <div class="res v"><b>✓ Certo: <em>${esc(P.best)}</em></b><p>${esc(P.fix)}${/forte/.test(P.fix) ? ` Sequência: ${P.pv.slice(0, 4).map(esc).join(' ')}` : ''}</p><button id="bf">Ver no tabuleiro</button></div>
    <button class="btn w" id="wi">E se eu jogar outro lance?</button>
    <a class="small" href="${esc(P.url)}" target="_blank" rel="noopener">Abrir a partida no chess.com</a>`;
  $('be').onclick = showErr; $('bf').onclick = showFix; $('wi').onclick = () => whatIf(P.fen);
  if (won) { arrows = [[P.ba[0], P.ba[1], 'var(--good)']]; draw(); } else showFix();
}

// ---------- erros ----------
let fT = 'pendurou', fC = '', fF = '';
function errosTab() {
  sb = null; sbBusy = false;
  const base = PUZ.filter(p => (!fC || p.side === fC) && (!fF || p.phase === fF));
  $('fTipo').innerHTML = [['', 'Todos']].concat(Object.entries(TIPO)).map(([k, l]) => `<button class="chip" data-t="${k}" aria-pressed="${k === fT}"><b>${l}</b><small>${base.filter(p => !k || p.tag === k).length} erros</small></button>`).join('');
  $('fCor').innerHTML = segHtml([['', 'As duas'], ['white', 'Brancas'], ['black', 'Pretas']], fC, 'c');
  $('fFase').innerHTML = segHtml([['', 'Tudo'], ['abertura', 'Abertura'], ['meio', 'Meio'], ['final', 'Final']], fF, 'f');
  $('fTipo').querySelectorAll('[data-t]').forEach(b => b.onclick = () => { fT = b.dataset.t; errosTab(); });
  $('fCor').querySelectorAll('[data-c]').forEach(b => b.onclick = () => { fC = b.dataset.c; errosTab(); });
  $('fFase').querySelectorAll('[data-f]').forEach(b => b.onclick = () => { fF = b.dataset.f; errosTab(); });
  puzzleStart(() => base.filter(p => !fT || p.tag === fT));
}

// ---------- finais ----------
let E = 0;
function finaisTab() {
  sb = null; sbBusy = false;
  $('fEnd').innerHTML = ENDS.map((e, i) => `<button class="chip" data-e="${i}" aria-pressed="${i === E}"><b>${esc(e.title)}</b>${save.ends[e.id] === 1 ? '<small>✓ feito</small>' : ''}</button>`).join('');
  $('fEnd').querySelectorAll('[data-e]').forEach(b => b.onclick = () => { E = +b.dataset.e; finaisTab(); });
  const e = ENDS[E]; reset(e.fen, false); tries = 0;
  panel.innerHTML = '<div class="box"><div class="status" id="st"></div></div><div class="acts"><button class="btn" id="es">Resposta</button><button class="btn w" id="wi">E se…?</button><button class="btn p" id="en">Próximo</button></div>';
  $('wi').onclick = () => whatIf(e.fen);
  status(e.id === 'e3' ? 'Brancas jogam e salvam o empate.' : 'Brancas jogam e ganham.', '', 'me');
  $('en').onclick = () => { E = (E + 1) % ENDS.length; finaisTab(); };
  $('es').onclick = () => { const m = sqOf(e.fen, e.ok[0]); arrows = [[m.from, m.to, 'var(--good)']]; draw(); status(`A resposta é ${esc(e.ok[0])}.`, esc(e.tip), ''); };
  onMove = m => {
    const r = new Chess(game.fen()).move(m); if (!r) return;
    if (e.ok.some(s => clean(s) === clean(r.san))) { play(m); draw(); onMove = null; if (save.ends[e.id] === undefined) { save.ends[e.id] = tries ? 0 : 1; store(); } status('Isso!', esc(e.tip), 'ok'); }
    else { tries++; shake(); status(`${esc(r.san)} não.`, 'Pense de novo.', 'no'); }
  };
  draw();
}

// ---------- início ----------
{
  const row = f => { const n = f.rec[0] + f.rec[1] + f.rec[2], v = pct(...f.rec); return `<div class="r"><span>${SHORT[f.id]} <small>${n} jogos</small></span><span class="t"><i style="width:${v}%;background:${colr(v)}"></i></span><b>${v}%</b></div>`; };
  const ok = f => f.rec[0] + f.rec[1] + f.rec[2] >= 8 && SHORT[f.id];
  $('sumW').innerHTML = FAM.filter(f => f.side === 'w' && ok(f)).map(row).join('');
  $('sumB').innerHTML = FAM.filter(f => f.side === 'b' && ok(f)).map(row).join('');
  document.querySelectorAll('[data-fam]').forEach(a => a.addEventListener('click', () => { fam = famById[a.dataset.fam]; omode = 'real'; }));
}

// ---------- abas ----------
const trainer = $('trainer'), slots = { brancas: 'slotW', pretas: 'slotB', erros: 'slotE', finais: 'slotF' };
function route() {
  let t = location.hash.slice(1); if (!$('tab-' + t)) t = 'inicio';
  document.querySelectorAll('section.tab').forEach(s => s.classList.toggle('on', s.id === 'tab-' + t));
  document.querySelectorAll('#nav a').forEach(a => a.dataset.t === t ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  sb = null; sbBusy = false; clearTimeout(timer); scrollTo(0, 0);
  if (!slots[t]) { trainer.hidden = true; return; }
  $(slots[t]).appendChild(trainer); trainer.hidden = false;
  if (t === 'brancas') openingTab('w'); else if (t === 'pretas') openingTab('b'); else if (t === 'erros') errosTab(); else finaisTab();
}
addEventListener('hashchange', route);
$('danger').checked = !!save.danger;
$('danger').onchange = e => { save.danger = e.target.checked; store(); draw(); };
route();
}
