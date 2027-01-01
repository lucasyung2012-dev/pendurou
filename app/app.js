{
const KEY = 'treino-xadrez-v1';
let save = {};
try { save = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
for (const k of ['lines', 'puz', 'ends', 'real', 'learn', 'srs']) save[k] = save[k] || {};
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };
// lances errados nas partidas contra o robô também viram exercícios na aba Erros
if (save.robo && save.robo.pz) PUZ.push(...save.robo.pz);

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clean = s => s.replace(/[+#?!]/g, '');
const pct = (w, d, l) => w + d + l ? Math.round(100 * (w + d / 2) / (w + d + l)) : 0;
const colr = v => v >= 55 ? 'var(--good)' : v < 45 ? 'var(--acc)' : 'var(--dk)';
const TIPO = { pendurou: 'Peça pendurada', ganhe: 'Captura de graça', mate: 'Mate que você não viu', mateado: 'Ameaça de mate', tatica: 'Outros' };
const FASE = { abertura: 'Abertura', meio: 'Meio-jogo', final: 'Final' };
const opById = Object.fromEntries(OPEN.map(o => [o.id, o]));
const opName = id => opById[id] ? opById[id].name : '';
// mini-tabuleiro (ícone das aberturas): uma classe CSS por peça
{ const st = document.createElement('style'); st.textContent = Object.entries(PIECES).map(([k, u]) => `.mb i.${k}{background-image:url("${u}")}`).join(''); document.head.appendChild(st); }
function mini(boardFen, asBlack) {
  const rows = boardFen.split('/').map(r => r.replace(/\d/g, d => '.'.repeat(+d)).split(''));
  let h = '';
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const rr = asBlack ? 7 - r : r, ff = asBlack ? 7 - f : f, c = rows[rr][ff];
    const k = c === '.' ? '' : (c === c.toUpperCase() ? 'w' : 'b') + c.toLowerCase();
    h += `<i class="${(rr + ff) % 2 ? 'd' : 'l'} ${k}"></i>`;
  }
  return `<span class="mb" aria-hidden="true">${h}</span>`;
}


// ---------- board ----------
const boardEl = $('board'), arrowsEl = $('arrows'), panel = $('panel');
let badge = null;  // [casa, símbolo, cor] do selo do lance
let game = new Chess(), flip = false, sel = null, last = null, marks = {}, arrows = [], onMove = null, onSq = null, timer = null;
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
  }).join('') + (badge ? (([x, y]) => `<g class="bdg" style="transform-origin:${x + 38}px ${y - 38}px"><circle cx="${x + 38}" cy="${y - 38}" r="25" fill="${badge[2]}" stroke="#fff" stroke-width="5"/><text x="${x + 38}" y="${y - 29}" text-anchor="middle" font-family="Sora,sans-serif" font-weight="800" font-size="${badge[1].length > 1 ? 24 : 28}" fill="#fff">${badge[1]}</text></g>`)(xy(badge[0])) : '');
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
  document.querySelectorAll('.ghost').forEach(g => g.remove());
  boardEl.innerHTML = h; drawArrows(); strip(); runAnim();
}
const clearDots = () => { for (const k in marks) if (marks[k] === 'dot') delete marks[k]; };
boardEl.addEventListener('click', e => {
  const t = e.target.closest('.sq'); if (!t) return;
  if (onSq) return onSq(t.dataset.sq);
  if (!onMove) return;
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
let anim = null;
function play(m) { const r = game.move(m); if (r) { last = { from: r.from, to: r.to }; anim = { from: r.from, to: r.to, p: r.color + (r.promotion || r.piece), cap: r.captured ? (r.color === 'w' ? 'b' : 'w') + r.captured : null, ep: r.flags.includes('e') }; } return r; }
// desliza a peça da casa de origem até a de destino
function runAnim() {
  const a = anim; anim = null;
  if (!a || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const to = boardEl.querySelector(`[data-sq="${a.to}"]`); if (!to) return;
  const [x1, y1] = xy(a.from), [x2, y2] = xy(a.to);
  const g = document.createElement('div'); g.className = 'ghost';
  g.style.backgroundImage = `url("${PIECES[a.p]}")`;
  g.style.left = (x1 - 50) / 8 + '%'; g.style.top = (y1 - 50) / 8 + '%';
  const bg = to.style.backgroundImage; to.style.backgroundImage = 'none';
  if (a.cap && !a.ep) {  // a peça capturada encolhe e some
    const c = document.createElement('div'); c.className = 'ghost cap'; c.style.backgroundImage = `url("${PIECES[a.cap]}")`;
    c.style.left = (x2 - 50) / 8 + '%'; c.style.top = (y2 - 50) / 8 + '%'; boardEl.parentNode.appendChild(c);
    requestAnimationFrame(() => requestAnimationFrame(() => c.classList.add('go'))); setTimeout(() => c.remove(), 320);
  }
  boardEl.parentNode.appendChild(g);
  requestAnimationFrame(() => requestAnimationFrame(() => { g.style.transform = `translate(${(x2 - x1)}%, ${(y2 - y1)}%)`; }));
  let fin = false;
  const done = () => { if (fin) return; fin = true; g.remove(); if (to.isConnected) { to.style.backgroundImage = bg; to.classList.add('land'); setTimeout(() => to.classList.remove('land'), 240); } };
  g.addEventListener('transitionend', done, { once: true }); setTimeout(done, 400);
}
const sqOf = (fen, san) => new Chess(fen).move(san);
function reset(fen, asBlack) { game = fen ? new Chess(fen) : new Chess(); flip = asBlack; sel = null; last = null; marks = {}; arrows = []; anim = null; badge = null; }
const sideName = c => c === 'w' ? 'Brancas' : 'Pretas';
function status(main, sub, cls) { const s = $('st'); if (s) { s.className = 'status ' + (cls || ''); s.innerHTML = `<i></i><div>${main}${sub ? `<small>${sub}</small>` : ''}</div>`; } }
// folha que sobe de baixo, para escolher uma opção sem ocupar a tela
function sheet(title, opts, cur, pick) {
  const sh = $('sheet');
  $('shT').textContent = title;
  $('shO').innerHTML = opts.map((o, i) => `<button class="sopt" data-i="${i}" aria-pressed="${o.v === cur}"><span>${o.k ? `<i class="k k-${o.k}">${esc(o.kl)}</i>` : ''}<b>${esc(o.l)}</b>${o.s ? `<small>${esc(o.s)}</small>` : ''}</span>${o.v === cur ? '✓' : ''}</button>`).join('');
  const close = () => { sh.classList.add('out'); setTimeout(() => { sh.hidden = true; sh.classList.remove('out'); }, 220); };
  $('shO').querySelectorAll('.sopt').forEach(b => b.onclick = () => { close(); pick(opts[+b.dataset.i].v); });
  $('sbk').onclick = close; sh.hidden = false;
}
const fbtn = (id, label, sub, on) => `<button class="fbtn ${on ? 'on' : ''}" id="${id}">${esc(label)}${sub ? ` <small>${esc(sub)}</small>` : ''}</button>`;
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
  if (document.body.dataset.tab === 'analisar') return (d > 0 ? 'Brancas' : 'Pretas') + ' com ' + w + ' a mais';
  return (d > 0 ? 'Você está ganhando por ' : 'Você está perdendo por ') + w;
}
function strip() {
  const el = $('mat'); if (!el) return;
  const me = flip ? 'b' : 'w', them = me === 'w' ? 'b' : 'w', cnt = { w: {}, b: {} };
  game.board().flat().forEach(p => { if (p) cnt[p.color][p.type] = (cnt[p.color][p.type] || 0) + 1; });
  const init = { q: 1, r: 2, b: 2, n: 2, p: 8 };
  const took = col => { const o = col === 'w' ? 'b' : 'w', a = []; for (const t in init) for (let i = 0; i < Math.max(0, init[t] - (cnt[o][t] || 0)); i++) a.push(o + t); return a; };
  const mat = c => Object.entries(cnt[c]).reduce((s, [t, n]) => s + VAL[t] * n, 0);
  const d = document.body.dataset.tab === 'analisar' ? mat('w') - mat('b') : mat(me) - mat(them), icons = a => a.map(k => `<img src="${PIECES[k]}" alt="">`).join('');
  let tm = took(me), tt = took(them); if (tm.length + tt.length > 10) { tm = []; tt = []; }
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
      w.onmessage = e => { if (e.data === 'uciok') { clearTimeout(to); w.postMessage('setoption name Contempt value 0'); w.postMessage('setoption name Hash value 64'); res(w); } };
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
        if (d.startsWith('info') && d.includes(' pv ') && !/lowerbound|upperbound/.test(d)) {
          const m = d.match(/score (cp|mate) (-?\d+)/);
          if (m) { if (m[1] === 'cp') { info.cp = +m[2]; info.mate = null; } else info.mate = +m[2]; }
          info.pv = d.split(' pv ')[1].trim().split(' ');
        } else if (d.startsWith('bestmove')) {
          const b = d.split(' ')[1]; if (!info.pv.length && b && b !== '(none)') info.pv = [b]; res(info);
        }
      };
      w.postMessage('setoption name MultiPV value 1'); w.postMessage('position fen ' + fen); w.postMessage(`go depth ${depth} movetime 2500${only ? ' searchmoves ' + only : ''}`);
    });
  });
  sfQ = job.catch(() => {}); return job;
}
const uci = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
const myScore = (info, myTurn) => { if (!info) return 0; const s = info.mate !== null ? (info.mate > 0 ? 100000 - info.mate : -100000 - info.mate) : info.cp; return myTurn ? s : -s; };

const moverScore = info => !info ? 0 : info.mate !== null ? (info.mate > 0 ? 100000 - info.mate : -100000 - info.mate) : info.cp;

// ---------- "E se...?" ----------
// O Stockfish analisa o lance de quem mexeu. No modo "Eu mexo os dois", você também move as peças dele
// e vê se o lance dele é bom ou um erro, e qual seria a sua melhor resposta.
let sb = null, sbBusy = false;
function whatIf(startFen, me) {
  if (sb) return;
  sb = { fen: game.fen(), last, marks: { ...marks }, arrows: [...arrows], onMove, flip, stack: [] };
  clearTimeout(timer);
  [...panel.children].forEach(c => c.style.display = 'none');
  const d = document.createElement('div'); d.id = 'sb'; d.className = 'panel';
  d.innerHTML = `<div class="box sbx"><div class="sbhd"><span class="tag a">E se…?</span><span class="small">Quem mexe as peças dele?</span></div>
    <div class="seg sm" id="sbmode"></div><div class="status" id="sbst"></div><div id="sbout"></div></div>
    <div class="acts"><button class="btn" id="sbback">◀ Voltar</button><button class="btn p" id="sbexit">Sair</button></div>`;
  panel.prepend(d);
  if (startFen) { game = new Chess(startFen); last = null; }
  sb.me = me || game.turn();
  sb.both = game.turn() !== sb.me ? true : !!save.both;
  marks = {}; arrows = []; onMove = sbMove; draw();
  sbModeUi(); sbIntro();
  $('sbback').onclick = sbBack; $('sbexit').onclick = sbExit;
  sfStart().then(w => { if (!w) sbStatus('Não deu para carregar o Stockfish neste aparelho.', 'Tente de novo mais tarde.', 'no'); });
}
function sbModeUi() {
  $('sbmode').innerHTML = segHtml([['sf', 'Stockfish'], ['eu', 'Eu mexo os dois']], sb.both ? 'eu' : 'sf', 'm');
  $('sbmode').querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
    if (sbBusy) return;
    sb.both = b.dataset.m === 'eu'; save.both = sb.both; store(); sbModeUi(); sbIntro();
    if (!sb.both && game.turn() !== sb.me) sbEngineMove();
  });
}
function sbIntro() {
  if (game.turn() === sb.me) sbStatus('Sua vez: faça o lance que você quiser.', sb.both ? 'Depois você mexe as peças dele também.' : 'O Stockfish responde como o melhor adversário possível.');
  else sbStatus('Vez dele: mexa uma peça dele.', 'Eu digo se o lance dele é bom ou um erro, e qual é a sua melhor resposta.', 'them');
}
function sbStatus(main, sub, cls) { const s = $('sbst'); if (s) { s.className = 'status ' + (cls || ''); s.innerHTML = `<i></i><div>${main}${sub ? `<small>${sub}</small>` : ''}</div>`; } }
function sbExit() {
  if (!sb) return;
  $('sb').remove(); [...panel.children].forEach(c => c.style.display = '');
  game = new Chess(sb.fen); last = sb.last; marks = sb.marks; arrows = sb.arrows; onMove = sb.onMove; flip = sb.flip; sb = null; sbBusy = false; sfQ = Promise.resolve(); anim = null; draw();
}
function sbBack() {
  if (!sb || sbBusy || !sb.stack.length) return;
  clearTimeout(timer);
  const f = sb.stack.pop(); game = new Chess(f); last = null; arrows = []; marks = {}; anim = null; onMove = sbMove; $('sbout').innerHTML = '';
  draw(); sbIntro();
  if (!sb.both && game.turn() !== sb.me) sbEngineMove();
}
async function sbEngineMove() {
  sbBusy = true; sbStatus('Stockfish pensando…', '', 'them');
  const r = await sfGo(game.fen(), 13); sbBusy = false;
  if (!sb || !r || !r.pv[0]) return;
  play(uci(r.pv[0])); draw(); sbIntro();
}
const icons = (arr, col) => arr.length ? arr.map(t => `<img src="${PIECES[col + t]}" alt="${NM[t]}">`).join('') : '<em>nada</em>';
async function sbMove(m) {
  if (!sb || sbBusy) return;
  const who = game.turn(), mine = who === sb.me, other = who === 'w' ? 'b' : 'w';
  if (!mine && !sb.both) return;
  sbBusy = true;
  const before = game.fen(), mv = play(m); if (!mv) { sbBusy = false; return; }
  sb.stack.push(before); marks = {}; arrows = []; draw();
  $('sbout').innerHTML = '';
  if (game.game_over()) {
    sbBusy = false;
    if (game.in_checkmate()) return sbStatus(mine ? 'Xeque-mate! Você ganhou.' : 'Xeque-mate. Ele ganhou.', '', mine ? 'ok' : 'no');
    return sbStatus('Empate.', '');
  }
  sbStatus(`${mine ? 'Você' : 'Ele'} jogou ${esc(mv.san)}. Stockfish pensando…`, '', mine ? 'me' : 'them');
  const u = mv.from + mv.to + (mv.promotion || '');
  const best = await sfGo(before, 13);
  const isBest = best && best.pv[0] === u;
  const mA = isBest ? best : await sfGo(before, 13, u);
  const fenAfter = game.fen();
  if (!sb) { sbBusy = false; return; }
  if (!best || !mA || mA.pv.length < 2) { sbBusy = false; return sbStatus('Não deu para analisar.', '', 'no'); }
  // mesma raiz e mesma profundidade: comparação justa entre o lance jogado e o melhor (ponto de vista de quem mexeu)
  const diff = moverScore(best) - moverScore(mA);
  const g = new Chess(fenAfter), sans = [], lost = { [who]: [], [other]: [] };
  for (const x of mA.pv.slice(1, 7)) { const r = g.move(uci(x)); if (!r) break; sans.push(r.san); if (r.captured) lost[r.color === who ? other : who].push(r.captured); }
  const val = a => a.reduce((s, t) => s + VAL[t], 0);
  const net = val(lost[who]) - val(lost[other]);          // quanto quem mexeu perde a mais
  const g1 = new Chess(fenAfter), rep = g1.move(uci(mA.pv[1]));
  const recap = rep && rep.captured && g1.moves({ verbose: true }).some(x => x.to === rep.to);
  let verdict, cls, what;
  if (mine) {
    what = `Ele responde <b>${esc(rep.san)}</b>`;
    if (rep.captured) what += ` e captura ${pn(rep.captured)} em ${rep.to}${recap ? '' : ', e você não consegue recapturar'}.`;
    else if (hanging(g1, sb.me).filter(x => VAL[x.t] >= 3).length >= 2) what += ' e ataca duas peças suas ao mesmo tempo.';
    else if (g1.in_check()) what += ' com xeque.'; else what += '.';
    if (mA.mate !== null && mA.mate < 0) { verdict = `Não funciona: ele tem mate em ${-mA.mate}.`; cls = 'no'; }
    else if (mA.mate !== null && mA.mate > 0) { verdict = 'Ótimo: você tem mate!'; cls = 'ok'; }
    else if (isBest) { verdict = 'Funciona! É o melhor lance.'; cls = 'ok'; }
    else if (diff <= 60) { verdict = 'Funciona! Seu lance é bom.'; cls = 'ok'; }
    else if (diff <= 200 && net <= 0) { verdict = 'Mais ou menos: não perde nada, mas tinha lance melhor.'; cls = ''; }
    else { verdict = net > 0 ? 'Não funciona: você perde material.' : 'Não funciona: ele fica bem melhor.'; cls = 'no'; }
  } else {
    what = `Sua melhor resposta: <b>${esc(rep.san)}</b>`;
    if (rep.captured) what += ` captura ${pn(rep.captured)} em ${rep.to}${recap ? '' : ' de graça'}.`;
    else if (g1.in_check()) what += ', com xeque.'; else what += '.';
    if (mA.mate !== null && mA.mate > 0) { verdict = `Cuidado: com esse lance ele tem mate em ${mA.mate}.`; cls = 'no'; }
    else if (mA.mate !== null && mA.mate < 0) { verdict = 'Erro dele: você tem mate!'; cls = 'ok'; }
    else if (isBest || diff <= 60) { verdict = `${esc(mv.san)} é um lance bom dele.`; cls = ''; }
    else if (diff <= 200 && net <= 0) { verdict = `${esc(mv.san)} é um lance fraco dele.`; cls = 'ok'; what = 'Você fica um pouco melhor. ' + what; }
    else { verdict = `${esc(mv.san)} é um erro dele! Dá para punir.`; cls = 'ok'; }
  }
  const meC = sb.me, hiC = meC === 'w' ? 'b' : 'w';
  const out = () => `<div class="lose"><span>Nos próximos lances você perde: ${icons(lost[meC], meC)}</span><span>Ele perde: ${icons(lost[hiC], hiC)}</span></div>
      <p class="small" style="margin:6px 0 0">Sequência do Stockfish: ${sans.map(esc).join(' ')}.</p>`;
  if (mine && !sb.both) {
    // modo Stockfish: mostra a resposta com seta e joga
    arrows = [[rep.from, rep.to, 'var(--bad)']]; draw();
    later(() => {
      if (!sb) return;
      play(uci(mA.pv[1])); arrows = [[rep.from, rep.to, 'var(--bad)']];
      if (rep.captured) marks = { [rep.to]: 'hang' };
      draw(); sbBusy = false;
      sbStatus(verdict, what + ' Pode continuar jogando daqui, ou tocar em Voltar.', cls);
      $('sbout').innerHTML = out();
    }, 650);
  } else {
    // modo "Eu mexo os dois": só mostra a seta, quem joga é você
    arrows = [[rep.from, rep.to, mine ? 'var(--bad)' : 'var(--good)']]; draw(); sbBusy = false;
    sbStatus(verdict, what + (mine ? ' Agora mexa uma peça dele: a seta é o melhor lance dele, mas você pode testar outro.' : ' A seta mostra. Agora é a sua vez.'), cls);
    $('sbout').innerHTML = out();
  }
}

// ---------- aberturas ----------
const LINE_OP = LINES.map(l => {
  let best = null;
  for (const o of OPEN) if (o.side === l.side && o.pre.every((m, i) => l.moves[i] === m) && (!best || o.pre.length > best.pre.length)) best = o;
  return best ? best.id : null;
});
const opRec = o => { const n = o.rec[0] + o.rec[1] + o.rec[2]; return { n, v: n ? pct(...o.rec) : null }; };
const isFocus = o => { const { n, v } = opRec(o); return n >= 5 && (v < 50 || o.errs >= 20); };
const opErrs = o => PUZ.filter(p => OPZ[p.url] === o.id);
function opCard(o, i) {
  const { n, v } = opRec(o), done = save.real[o.id] || 0;
  return `<a class="opc" href="#aberturas/${o.id}" style="--i:${i}">${mini(o.icon, o.side === 'b')}<span class="tx"><b>${esc(o.name)}</b><small>${esc(o.sub)}</small>
    <span class="bd">${n ? `<em style="color:${colr(v)}">${v}%</em> em ${n} jogos` : '<em class="nw">nova</em>'}${o.errs ? ` · ${o.errs} erros` : ''}${done ? ` · ✓ ${done}×` : ''}</span></span></a>`;
}
let libSide = 'w', op = null, omode = 'learn';
function libView() {
  $('lib').hidden = false; $('opv').hidden = true; trainer.hidden = true;
  $('libSeg').innerHTML = segHtml([['w', 'Eu de brancas'], ['b', 'Eu de pretas']], libSide, 's');
  $('libSeg').querySelectorAll('[data-s]').forEach(b => b.onclick = () => { libSide = b.dataset.s; libView(); });
  revCard($('libRev'));
  const list = OPEN.filter(o => o.side === libSide);
  const focus = list.filter(isFocus).sort((a, b) => b.errs - a.errs);
  const played = list.filter(o => !isFocus(o) && opRec(o).n).sort((a, b) => opRec(b).n - opRec(a).n);
  const fresh = list.filter(o => !opRec(o).n);
  let i = 0; const grp = a => `<div class="grp">${a.map(o => opCard(o, i++)).join('')}</div>`;
  $('libBody').innerHTML =
    (focus.length ? `<h3 class="sec"><span class="sdot r"></span>Foco: onde você mais erra</h3>${grp(focus)}` : '') +
    (played.length ? `<details class="more"><summary><h3 class="sec"><span class="sdot g"></span>Você também joga (${played.length})</h3></summary>${grp(played)}</details>` : '') +
    (fresh.length ? `<details class="more"><summary><h3 class="sec"><span class="sdot b"></span>Para aprender (${fresh.length})</h3></summary>${grp(fresh)}</details>` : '');
}
function opView(id, keepQueue) {
  if (!keepQueue) queue = null;
  if (!op || op.id !== id) { if (!keepQueue) { omode = 'aula'; chi = 0; } }
  op = opById[id]; libSide = op.side;
  $('lib').hidden = true; $('opv').hidden = false;
  const { n, v } = opRec(op), ne = opErrs(op).length, K = COURSE[op.id];
  $('opHead').innerHTML = `<a class="obk" href="${queue ? '#inicio' : '#aberturas'}" aria-label="Voltar">‹</a>${mini(op.icon, op.side === 'b')}<div><h2>${esc(op.name)}</h2>
    <p>${queue ? 'Revisão de hoje · ' : ''}${op.side === 'w' ? 'Brancas' : 'Pretas'} · ${n ? `<b style="color:${colr(v)}">${v}%</b> em ${n} jogos` : 'nova para você'}</p></div>`;
  const modes = [['aula', 'Aula'], ['prat', 'Praticar'], ['expl', 'Explorar']];
  if (ne) modes.push(['err', `Erros (${ne})`]);
  if (queue) omode = 'prat';
  const segMode = omode === 'train' ? 'expl' : omode;
  if (!modes.some(m => m[0] === segMode)) omode = 'aula';
  $('opSeg').style.display = queue ? 'none' : '';
  $('opSeg').innerHTML = segHtml(modes, segMode, 'o');
  $('opSeg').querySelectorAll('[data-o]').forEach(b => b.onclick = () => { omode = b.dataset.o; opView(op.id); });
  $('opHint').textContent = queue ? '' : { aula: 'Primeiro entenda: veja a linha lance por lance, com a explicação.', prat: 'Agora de memória. Errou? Tente de novo, sem pressa.', expl: 'Todos os lances que ele pode jogar e a sua resposta para cada um.', train: 'Ele joga o que a sua faixa joga de verdade. Você responde de memória.', err: 'Posições das suas partidas onde você errou.' }[omode];
  $('opTip').hidden = !(omode === 'aula' && K && !queue);
  const seen = chapters(op).some(c => save.srs[c.id]);
  $('opTip').innerHTML = K ? `<details ${seen ? '' : 'open'}><summary><b>A ideia da abertura</b></summary>${esc(K.idea)}<ul>${K.plan.map(x => `<li>${esc(x)}</li>`).join('')}</ul>${op.tip ? `<p><b>Dica</b> ${esc(op.tip)}</p>` : ''}</details>` : '';
  $('slotO').appendChild(trainer); trainer.hidden = false; sb = null; sbBusy = false;
  if (omode === 'aula') aulaStart(); else if (omode === 'prat') pratStart(); else if (omode === 'expl') learnStart(); else if (omode === 'train') trainStart();
  else puzzleStart(() => opErrs(op));
}
function startReview() {
  const d = dueList(); if (!d.length) { location.hash = '#aberturas'; return; }
  queue = d; chi = 0; omode = 'prat'; op = queue[0].o; opView(op.id, true);
}
const T = () => OT[op.id] || {};
const lnode = () => T()[key4(game)];
const moveList = (all, from) => all.map((m, i) => (i % 2 ? '' : `${i / 2 + 1}. `) + (i < from ? `<span>${esc(m)}</span>` : `<b>${esc(m)}</b>`)).join(' ');

// Aprender: a árvore de ramos
let lp = [], lnote = '';
function learnStart() { lp = []; lnote = ''; learnGo(true); }
function learnGo(fresh) {
  reset(null, op.side === 'b'); onMove = learnMove;
  op.pre.concat(lp).forEach(m => play(m)); if (!fresh) anim = null;
  learnShow();
}
function learnShow() {
  const N = lnode(); arrows = []; marks = {};
  let body;
  if (!N) body = `<div class="status ok"><i></i><div>Fim da teoria aqui.<small>Daqui pra frente: termine o desenvolvimento, faça o roque e, antes de cada lance, veja se alguma peça sua está pendurada.</small></div></div>`;
  else if ('m' in N) {
    const c = sqOf(game.fen(), N.m); arrows = [[c.from, c.to, 'var(--good)']];
    body = `<div class="status me"><i></i><div>Você joga <b class="mv">${esc(N.m)}</b><small>${esc(N.w)}</small></div></div>
      ${N.a ? `<p class="small" style="margin:0">Também serve: ${N.a.map(esc).join(', ')}.</p>` : ''}
      <button class="btn p" id="lgo">Jogar ${esc(N.m)} ▶</button>`;
  } else {
    const kids = N.c.map(([s, p]) => {
      const g = new Chess(game.fen()), r = g.move(s), R = T()[key4(g)], h = (N.h || []).find(x => clean(x[0]) === clean(s));
      return `<button class="brn" data-s="${esc(r.san)}"><b>${esc(r.san)}</b><span class="pc">${p >= 1 ? Math.round(p) + '% da sua faixa' : p > 0 ? 'raro na sua faixa' : h ? 'lance estranho' : 'lance de teoria'}${h ? ` · ${h[1]}× contra você` : ''}</span>
        ${R && R.p ? '<span class="tag bad">erro dele</span>' : ''}<span class="ans">${R && R.m ? 'você: ' + esc(R.m) : ''}</span></button>`;
    }).join('');
    body = `<div class="status them"><i></i><div>Vez dele. O que ele pode jogar aqui?<small>Toque num lance (ou mexa a peça dele) para ver a sua resposta.</small></div></div><div class="brs">${kids}</div>`;
    if (!lp.length) body += `<button class="btn p" id="lvs">Jogar contra a sua faixa ▶</button>`;
  }
  panel.innerHTML = `${lnote ? `<div class="note">${lnote}</div>` : ''}<div class="box lrn">${body}</div>
    <div class="acts"><button class="btn" id="lbk" ${lp.length ? '' : 'disabled'}>◀ Voltar</button><button class="btn" id="lrs">Recomeçar</button><button class="btn w" id="wi">E se…?</button></div>
    <div class="moves" id="mv">${moveList(op.pre.concat(lp), op.pre.length)}</div>`;
  lnote = '';
  if ($('lgo')) $('lgo').onclick = () => learnPlay(N.m);
  if ($('lvs')) $('lvs').onclick = () => { omode = 'train'; opView(op.id); };
  panel.querySelectorAll('.brn').forEach(b => b.onclick = () => learnPlay(b.dataset.s));
  $('lbk').onclick = () => { lp.pop(); learnGo(false); };
  $('lrs').onclick = learnStart;
  $('wi').onclick = () => whatIf(null, op.side);
  draw();
}
function learnPlay(s) { const r = play(s); if (!r) return; lp.push(r.san); learnShow(); }
function learnMove(m) {
  const N = lnode(), r = new Chess(game.fen()).move(m); if (!r) return;
  if (N && 'm' in N) {
    if (clean(r.san) === clean(N.m)) return learnPlay(r.san);
    lnote = `Aqui a teoria é <b>${esc(N.m)}</b> (seta verde). Para ver o que acontece com <b>${esc(r.san)}</b>, use <b>E se…?</b>`; learnShow();
  } else if (N && N.c.some(([s]) => clean(s) === clean(r.san))) learnPlay(r.san);
  else if (N) { lnote = `${esc(r.san)} quase ninguém joga aqui. Para ver o que acontece, use <b>E se…?</b>`; learnShow(); }
}

// Treinar: ele joga o que a sua faixa joga
let hist = [], terrs = 0, hintN = 0, lastNote = '';
function exHtml(N, chosen) {
  if (!N || !N.b || !N.b.length) return '';
  const mine = Object.fromEntries((N.h || []).map(([s, n]) => [clean(s), n]));
  const rows = N.b.slice(0, 5).map(([s, p]) => `<div class="r ${clean(s) === clean(chosen) ? 'hl' : ''}"><span>${esc(s)}</span><span class="t"><i style="width:${p}%"></i></span><span>${Math.round(p)}%</span><span class="v">${mine[clean(s)] ? mine[clean(s)] + '×' : '—'}</span></div>`).join('');
  return `<div class="box ex"><h4>O que ele podia jogar</h4><div class="r hd"><span>Lance</span><span>Sua faixa</span><span></span><span class="v">vs você</span></div>${rows}</div>`;
}
function showHist() { $('mv').innerHTML = moveList(hist, op.pre.length); }
function trainStart() {
  reset(null, op.side === 'b'); hist = []; terrs = 0; lastNote = ''; onMove = trainMove;
  op.pre.forEach(m => hist.push(play(m).san));
  panel.innerHTML = `<div class="box"><div class="status" id="st"></div></div>
    <div class="acts"><button class="btn" id="hint">Dica</button><button class="btn w" id="wi">E se…?</button><button class="btn p" id="again">Recomeçar</button></div>
    <div id="ex"></div><div class="moves" id="mv"></div>`;
  $('again').onclick = trainStart; $('hint').onclick = trainHint; $('wi').onclick = () => whatIf(null, op.side);
  showHist(); draw();
  status('Sua vez', 'Jogue de memória. Errou? Toque em Dica.', 'me');
  trainStep();
}
function trainStep() {
  const N = lnode(); hintN = 0;
  if (!N || game.game_over()) return trainEnd();
  if ('m' in N) { draw(); return; }
  if (!N.c.length) return trainEnd();
  const w = N.c.map(([, p]) => p || 100 / N.c.length);
  let r = Math.random() * w.reduce((a, b) => a + b, 0), pick = N.c[0][0];
  for (let i = 0; i < N.c.length; i++) { r -= w[i]; if (r <= 0) { pick = N.c[i][0]; break; } }
  status('Ele está pensando…', lastNote, 'them');
  later(() => {
    const res = play(pick); hist.push(res.san); draw(); showHist();
    $('ex').innerHTML = exHtml(N, res.san);
    const M = lnode();
    if (M && M.p) status(`Ele jogou ${esc(res.san)}. Isso é um erro!`, 'Ache o lance que pune.', 'no');
    else status(`Ele jogou ${esc(res.san)}. Sua vez.`, lastNote, 'me');
    lastNote = ''; trainStep();
  }, 550);
}
function trainMove(m) {
  const N = lnode(), r = new Chess(game.fen()).move(m);
  if (!N || !r || !('m' in N)) return;
  if (clean(r.san) === clean(N.m)) {
    play(m); hist.push(r.san); marks = {}; draw(); showHist();
    lastNote = `✓ ${esc(r.san)}: ${esc(N.w)}`; trainStep();
  } else if ((N.a || []).some(a => clean(a) === clean(r.san))) {
    status(`${esc(r.san)} também é bom.`, 'Mas aqui treinamos outro lance. A peça está marcada.', '');
    marks = { [sqOf(game.fen(), N.m).from]: 'hint' }; draw();
  } else {
    terrs++;
    const g = new Chess(game.fen()); g.move(m);
    const hung = r.piece !== 'p' && g.moves({ verbose: true }).some(x => x.to === r.to);
    status(`${esc(r.san)} não.`, hung ? `Em ${r.to} a peça pode ser capturada.` : 'Tente outro lance ou peça uma dica.', 'no');
  }
}
function trainHint() {
  const N = lnode(); if (!N || !('m' in N)) return;
  const c = sqOf(game.fen(), N.m); hintN++;
  if (hintN > 1) { arrows = [[c.from, c.to, 'var(--good)']]; status(`O lance é ${esc(N.m)}.`, esc(N.w), ''); } else { marks = { [c.from]: 'hint' }; status('A peça certa está marcada.', 'Toque de novo em Dica para ver o lance.', ''); }
  draw();
}
function trainEnd() {
  onMove = null; if (!terrs) { save.real[op.id] = (save.real[op.id] || 0) + 1; store(); }
  status(terrs ? `Fim da teoria · ${terrs} erro(s)` : 'Fim da teoria · sem erros!', 'Daqui pra frente cada um joga uma coisa. Termine o desenvolvimento e faça o roque.', terrs ? '' : 'ok');
}

// ---------- aulas (teoria) e revisão espaçada ----------
const KIND = { principal: 'Linha principal', variante: 'Variante', armadilha: 'Armadilha', estranho: 'Lance estranho', partida: 'Das suas partidas' };
const INT = [0, 1, 3, 7, 14, 30];
const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
function chapters(o) {
  const c = (COURSE[o.id] || { ch: [] }).ch.slice();
  LINES.forEach((l, i) => { if (LINE_OP[i] === o.id) c.push({ id: 'L' + i, name: l.name, kind: 'partida', moves: l.moves, notes: l.notes, bad: [] }); });
  return c;
}
const ALLCH = OPEN.flatMap(o => chapters(o).map(c => ({ o, c })));
const dueList = () => ALLCH.filter(({ c }) => save.srs[c.id] && save.srs[c.id].due <= today());
function srsTag(c) {
  const s = save.srs[c.id]; if (!s) return 'nova';
  if (s.due <= today()) return 'revisar hoje';
  const d = s.due - today(); return `nível ${s.lv} · revisar em ${d} dia${d > 1 ? 's' : ''}`;
}
function revCard(el) {
  const n = dueList().length;
  if (n) { el.innerHTML = `<a class="revc due" href="#aberturas/revisao"><span class="rn">${n}</span><span><strong>Revisão de hoje</strong><small>${n} linha${n > 1 ? 's' : ''} para jogar de memória</small></span><em>Começar ▶</em></a>`; return; }
  if (el.id === 'libRev') { el.innerHTML = ''; return; }
  // nada para revisar: sugere a próxima aula (abertura onde mais erra que ainda tem linha nova)
  const o = OPEN.filter(isFocus).sort((a, b) => b.errs - a.errs).find(o => chapters(o).some(c => !save.srs[c.id])) || OPEN[0];
  const c = chapters(o).find(c => !save.srs[c.id]) || chapters(o)[0];
  el.innerHTML = `<a class="revc due nxt" href="#aberturas/${o.id}"><span class="rn ok">▶</span><span><strong>Próxima aula: ${esc(o.name)}</strong><small>${esc(c.name)}</small></span><em>Começar</em></a>`;
}

let C = null, ai = 0, chi = 0, queue = null;
function chPicker(list) {
  const c = list[chi];
  return `<button class="chb" id="chB"><span><small><i class="k k-${c.kind}">${KIND[c.kind]}</i> Linha ${chi + 1} de ${list.length} · ${srsTag(c)}</small><b>${esc(c.name)}</b></span></button>`;
}
function chBind(list, go) {
  const b = $('chB'); if (!b) return;
  b.onclick = () => sheet('Escolha a linha', list.map((c, i) => ({ v: i, l: c.name, s: srsTag(c), k: c.kind, kl: KIND[c.kind] })), chi, i => { chi = i; go(); });
}
const plyName = i => `${Math.floor(i / 2) + 1}.${i % 2 ? '..' : ''} ${esc(C.moves[i])}`;
const mine = i => (i % 2 === 0) === (op.side === 'w');
function chMoves(upto, cur, hide) {
  const n = hide ? Math.min(upto + 1, C.moves.length) : C.moves.length;
  return C.moves.slice(0, n).map((m, i) => (i % 2 ? '' : `${i / 2 + 1}. `) + (i < upto ? `<button class="pl ${i === cur ? 'on' : ''}" data-p="${i + 1}">${esc(m)}</button>` : hide ? '…' : `<span class="fut">${esc(m)}</span>`)).join(' ');
}

// Aula: mostra cada lance com a explicação, sem cobrar nada
function aulaStart() {
  const list = chapters(op); if (chi >= list.length) chi = 0; C = list[chi]; ai = 0; aulaGo();
}
function aulaGo(animate) {
  reset(null, op.side === 'b'); onMove = aulaMove;
  for (let i = 0; i < ai; i++) play(C.moves[i]);
  if (!animate) anim = null;
  const list = chapters(op), end = ai >= C.moves.length;
  arrows = [];
  let head;
  if (ai === 0) head = `<div class="mvh"><b style="font-size:19px">${esc(C.name)}</b></div><p class="txt">Toque em ▶ para ver a linha lance por lance. Cada lance tem a explicação.</p>`;
  else {
    const i = ai - 1, who = mine(i) ? 'você' : 'ele', bad = (C.bad || []).includes(i);
    head = `<div class="mvh"><b>${plyName(i)}</b><span class="who">${who}</span>${bad ? '<span class="tag bad">erro dele</span>' : ''}</div><p class="txt">${esc(C.notes[String(i)] || '')}</p>`;
  }
  let next = '';
  if (!end) {
    const c = sqOf(game.fen(), C.moves[ai]);
    if (mine(ai)) { arrows = [[c.from, c.to, 'var(--good)']]; next = `<p class="nx">Próximo: <b>você</b> joga <b>${esc(C.moves[ai])}</b> (seta verde). Toque ▶ ou mexa a peça.</p>`; }
    else next = `<p class="nx">Próximo: lance <b>dele</b>. Toque ▶.</p>`;
  } else {
    next = `<div class="endc"><b>Fim da aula!</b><span>Agora jogue esta linha de memória.</span><button class="btn p" id="goPr">Praticar esta linha ▶</button></div>`;
    if (!save.srs[C.id]) { save.srs[C.id] = { lv: 0, due: today() }; store(); }
  }
  panel.innerHTML = `${chPicker(list)}<div class="box lesson"><div class="lp"><i style="width:${100 * ai / C.moves.length}%"></i></div>${head}${next}</div>
    <div class="nav3"><button class="btn" id="aPrev" ${ai ? '' : 'disabled'} aria-label="Lance anterior">◀</button><button class="btn p" id="aNext" ${end ? 'disabled' : ''} aria-label="Próximo lance">▶</button><button class="btn w" id="wi">E se…?</button></div>
    <div class="moves cm" id="mv">${chMoves(ai, ai - 1)}</div>`;
  chBind(list, aulaStart);
  panel.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { ai = +b.dataset.p; aulaGo(); });
  $('aPrev').onclick = () => { ai--; aulaGo(); };
  $('aNext').onclick = () => { ai++; aulaGo(true); };
  $('wi').onclick = () => whatIf(null, op.side);
  if ($('goPr')) $('goPr').onclick = () => { omode = 'prat'; opView(op.id); };
  draw();
}
function aulaMove(m) {
  if (ai >= C.moves.length) return;
  const r = new Chess(game.fen()).move(m); if (!r) return;
  if (clean(r.san) === clean(C.moves[ai])) { ai++; return aulaGo(true); }
  const s = panel.querySelector('.nx');
  if (s) s.innerHTML = `Na aula a linha segue com <b>${esc(C.moves[ai])}</b>. Quer ver o que acontece com <b>${esc(r.san)}</b>? Use <b>E se…?</b>`;
}

// Praticar: de memória, com ajuda gentil, e revisão espaçada
let miss = 0, tries2 = 0;
function pratStart() {
  const list = queue ? queue.map(x => x.c) : chapters(op); if (chi >= list.length) chi = 0; C = list[chi];
  ai = 0; miss = 0; tries2 = 0;
  reset(null, op.side === 'b'); onMove = pratMove;
  panel.innerHTML = `${queue ? `<div class="qbar"><b>Revisão</b> ${chi + 1} de ${queue.length}<span class="prog"><span><i style="width:${100 * chi / queue.length}%"></i></span></span></div>` : chPicker(list)}
    <div class="box"><div class="status" id="st"></div></div>
    <div class="acts"><button class="btn" id="hint">Dica</button><button class="btn w" id="wi">E se…?</button><button class="btn" id="rs">Recomeçar</button></div>
    <div class="moves cm" id="mv"></div>`;
  if (!queue) chBind(list, pratStart);
  $('hint').onclick = pratHint; $('rs').onclick = pratStart; $('wi').onclick = () => whatIf(null, op.side);
  status(esc(C.name), 'Jogue os seus lances de memória. Ele responde sozinho.', 'me');
  pratStep();
}
function pratStep() {
  marks = {}; arrows = []; tries2 = 0;
  $('mv').innerHTML = chMoves(ai, -1, true);
  if (ai >= C.moves.length) return pratEnd();
  draw();
  if (!mine(ai)) later(() => { play(C.moves[ai]); ai++; pratStep(); }, 500);
}
function pratMove(m) {
  if (ai >= C.moves.length || !mine(ai)) return;
  const r = new Chess(game.fen()).move(m); if (!r) return;
  const note = C.notes[String(ai)] || '';
  if (clean(r.san) === clean(C.moves[ai])) {
    play(m); status(`✓ ${plyName(ai)}`, esc(note), 'ok'); ai++; return pratStep();
  }
  tries2++; if (tries2 === 1) miss++;
  const c = sqOf(game.fen(), C.moves[ai]);
  if (tries2 === 1) { marks = { [c.from]: 'hint' }; status(`Quase! ${esc(r.san)} não é o lance da linha.`, 'Tente de novo: a peça certa está marcada.', ''); }
  else { marks = { [c.from]: 'hint' }; arrows = [[c.from, c.to, 'var(--good)']]; status(`O lance é ${esc(C.moves[ai])}.`, esc(note) + ' Jogue a seta.', ''); }
  draw();
}
function pratHint() {
  if (ai >= C.moves.length || !mine(ai)) return;
  if (!tries2) miss++;
  tries2 = 2; const c = sqOf(game.fen(), C.moves[ai]);
  marks = { [c.from]: 'hint' }; arrows = [[c.from, c.to, 'var(--good)']];
  status(`O lance é ${esc(C.moves[ai])}.`, esc(C.notes[String(ai)] || '') + ' Jogue a seta.', ''); draw();
}
window.__pr = () => ({ moves: C.moves, ai, me: ai < C.moves.length && mine(ai), next: ai < C.moves.length ? sqOf(game.fen(), C.moves[ai]) : null });
function pratEnd() {
  onMove = null; draw();
  const s = save.srs[C.id] || { lv: 0, due: today() };
  s.lv = miss ? 1 : Math.min(s.lv + 1, INT.length - 1); s.due = today() + INT[s.lv]; save.srs[C.id] = s;
  if (!miss) save.real[op.id] = (save.real[op.id] || 0) + 1;
  store();
  const cl = $('chB'); if (cl) { cl.outerHTML = chPicker(chapters(op)); chBind(chapters(op), pratStart); }
  const more = queue && chi + 1 < queue.length;
  const msg = miss ? `Linha completa · ${miss} lance(s) com ajuda` : 'Linha completa, sem ajuda!';
  status(msg, `Ela volta para revisão ${INT[s.lv] === 1 ? 'amanhã' : `em ${INT[s.lv]} dias`}.`, miss ? '' : 'ok');
  const b = document.createElement('div'); b.className = 'acts';
  b.innerHTML = more ? `<button class="btn p" id="nxt">Próxima revisão ▶</button>` : queue ? `<a class="btn p" href="#inicio">Revisão terminada ✓</a>` : `<button class="btn p" id="nxt">Próxima linha ▶</button>`;
  panel.insertBefore(b, $('mv'));
  if ($('nxt')) $('nxt').onclick = () => {
    if (queue) { chi++; op = queue[chi].o; opView(op.id, true); }
    else { chi = (chi + 1) % chapters(op).length; pratStart(); }
  };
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
  $('tg').innerHTML = `${P.robo ? '<span class="tag">🤖 Robô</span>' : ''}<span class="tag a">${TIPO[P.tag]}</span><span class="tag">${FASE[P.phase]}</span>${OPZ[P.url] ? `<span class="tag">${esc(opName(OPZ[P.url]))}</span>` : ''}<span class="tag">${d}/${mo}/${y}</span>`;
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
    ${P.url ? `<a class="small" href="${esc(P.url)}" target="_blank" rel="noopener">Abrir a partida no ${P.url.includes('lichess') ? 'Lichess' : 'chess.com'}</a>` : ''}`;
  $('be').onclick = showErr; $('bf').onclick = showFix; $('wi').onclick = () => whatIf(P.fen);
  if (won) { arrows = [[P.ba[0], P.ba[1], 'var(--good)']]; draw(); } else showFix();
}

// ---------- erros ----------
let fT = 'pendurou', fC = '', fF = '';
function errosTab() {
  sb = null; sbBusy = false;
  const base = PUZ.filter(p => (!fC || p.side === fC) && (!fF || p.phase === fF));
  const tipos = [['', 'Todos os erros']].concat(Object.entries(TIPO));
  const cores = [['', 'As duas cores'], ['white', 'De brancas'], ['black', 'De pretas']], fases = [['', 'Todas as fases'], ['abertura', 'Abertura'], ['meio', 'Meio-jogo'], ['final', 'Final']];
  const lab = (arr, v) => arr.find(x => x[0] === v)[1];
  const list = base.filter(p => !fT || p.tag === fT);
  $('fBar').innerHTML = fbtn('fT', lab(tipos, fT), String(list.length), fT) + fbtn('fC', lab(cores, fC), '', fC) + fbtn('fF', lab(fases, fF), '', fF);
  $('fT').onclick = () => sheet('Tipo de erro', tipos.map(([k, l]) => ({ v: k, l, s: `${base.filter(p => !k || p.tag === k).length} posições` })), fT, v => { fT = v; errosTab(); });
  $('fC').onclick = () => sheet('Cor', cores.map(([k, l]) => ({ v: k, l })), fC, v => { fC = v; errosTab(); });
  $('fF').onclick = () => sheet('Fase da partida', fases.map(([k, l]) => ({ v: k, l })), fF, v => { fF = v; errosTab(); });
  puzzleStart(() => list);
}

// ---------- finais ----------
let E = 0;
function finaisTab() {
  sb = null; sbBusy = false;
  const okN = ENDS.filter(e => save.ends[e.id] === 1).length;
  $('fEnd').innerHTML = fbtn('fE', `${E + 1}. ${ENDS[E].title}`, '', true) + `<span class="fbtn plain">✓ ${okN} de ${ENDS.length}</span>`;
  $('fE').onclick = () => sheet('Escolha o final', ENDS.map((e, i) => ({ v: i, l: `${i + 1}. ${e.title}`, s: save.ends[e.id] === 1 ? '✓ feito' : '' })), E, v => { E = v; finaisTab(); });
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
// duas fontes de rating: chess.com (rating.js, gerado pelo pipeline) e Lichess (buscado ao vivo)
const LIUSER = 'LucasYung2012', LIKEY = 'pendurou-lichess-' + LIUSER.toLowerCase();  // conta nova (a LucasYung12 foi banida)
let LI = []; try { LI = JSON.parse(localStorage.getItem(LIKEY) || '[]'); } catch (e) {}
// chess.com: conta nova (a lucasyung12 foi fechada). Sem partidas ainda, o gráfico mostra o histórico da antiga.
const CCUSER = 'LucasYungChess', CCKEY = 'pendurou-chesscom-' + CCUSER.toLowerCase();
let CC = []; try { CC = JSON.parse(localStorage.getItem(CCKEY) || '[]'); } catch (e) {}
let RT, R_NOW, R_MAX;
const src = () => save.src || 'li';
function setSeries() {
  RT = src() === 'li' ? LI : (CC.length ? CC : RATING);
  if (!RT.length) { R_NOW = R_MAX = null; return; }
  R_NOW = RT[RT.length - 1]; R_MAX = RT.reduce((a, b) => b[1] > a[1] ? b : a);
}
setSeries();
const dfmt = (t, y) => { const d = new Date(t * 1000); return d.toLocaleDateString('pt-BR', y ? { day: '2-digit', month: '2-digit', year: '2-digit' } : { day: '2-digit', month: '2-digit' }); };
let rRange = 90;
function chart() {
  const box = $('chart'); if (!box || !box.clientWidth || !R_NOW) return;
  const t1 = R_NOW[0], from = rRange ? t1 - rRange * 86400 : 0;
  let pts = RT.filter(p => p[0] >= from); if (pts.length < 2) pts = RT.slice(-2); if (!pts.length) { box.innerHTML = ''; $('rStats').innerHTML = ''; return; }
  // no Lichess, o gráfico começa no 1500 inicial
  if (src() === 'li' && pts[0] === RT[0]) pts = [[RT[0][0] - 900, 1500, null], ...pts];
  const W = box.clientWidth, H = 210, pl = 38, pr = 14, pt = 18, pb = 26;
  const t0 = pts[0][0], lo0 = Math.min(...pts.map(p => p[1])), hi0 = Math.max(...pts.map(p => p[1]));
  const span = Math.max(40, hi0 - lo0), step = span > 400 ? 200 : span > 160 ? 100 : 50;
  const lo = Math.floor((lo0 - 5) / step) * step, hi = Math.ceil((hi0 + 5) / step) * step;
  const X = t => pl + (t - t0) / Math.max(1, t1 - t0) * (W - pl - pr), Y = r => pt + (hi - r) / (hi - lo) * (H - pt - pb);
  let g = '';
  for (let v = lo; v <= hi; v += step) g += `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" class="gl"/><text x="${pl - 6}" y="${Y(v) + 4}" class="ax" text-anchor="end">${v}</text>`;
  const nT = W < 420 ? 3 : 5;
  for (let i = 0; i < nT; i++) { const t = t0 + (t1 - t0) * i / (nT - 1); g += `<text x="${X(t)}" y="${H - 6}" class="ax" text-anchor="${i === 0 ? 'start' : i === nT - 1 ? 'end' : 'middle'}">${dfmt(t, rRange === 0 || rRange > 200)}</text>`; }
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('');
  const area = `${line}L${X(pts[pts.length - 1][0]).toFixed(1)},${H - pb}L${X(pts[0][0]).toFixed(1)},${H - pb}Z`;
  const top = pts.filter(p => p[2]).reduce((a, b) => b[1] > a[1] ? b : a, R_NOW), lx = X(top[0]);
  const lab = (x, y, txt, cls) => `<text x="${Math.min(Math.max(x, pl + 30), W - pr - 30)}" y="${y}" text-anchor="middle" class="${cls}">${txt}</text>`;
  box.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Seu rating nas partidas rápidas">
    <defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--acc)" stop-opacity=".28"/><stop offset="1" stop-color="var(--acc)" stop-opacity="0"/></linearGradient></defs>
    ${g}<path d="${area}" fill="url(#ag)"/><path d="${line}" class="ln" pathLength="1"/>
    <circle cx="${lx}" cy="${Y(top[1])}" r="5" class="pk"/>${lab(lx, Y(top[1]) - 10, 'recorde ' + top[1], 'lb')}
    <circle cx="${X(R_NOW[0])}" cy="${Y(R_NOW[1])}" r="5" class="nw"/>
    <line id="cx" y1="${pt}" y2="${H - pb}" class="cx" style="display:none"/><circle id="cd" r="5" class="pk" style="display:none"/>
    <rect x="${pl}" y="0" width="${W - pl - pr}" height="${H}" fill="transparent" id="hit"/></svg><div class="tip" id="tip" hidden></div>`;
  const hit = $('hit'), tip = $('tip'), cx = $('cx'), cd = $('cd');
  const near = e => { const r = hit.getBoundingClientRect(), x = e.clientX - r.left + pl; let b = pts[0]; for (const p of pts) if (Math.abs(X(p[0]) - x) < Math.abs(X(b[0]) - x)) b = p; return b; };
  const show = e => {
    const p = near(e), x = X(p[0]), y = Y(p[1]);
    cx.setAttribute('x1', x); cx.setAttribute('x2', x); cx.style.display = ''; cd.setAttribute('cx', x); cd.setAttribute('cy', y); cd.style.display = '';
    tip.hidden = false; tip.innerHTML = `<b>${p[1]}</b> · ${dfmt(p[0], true)}<br><span>${{ w: 'vitória', l: 'derrota', d: 'empate' }[p[2]] || 'início'}</span>`;
    tip.style.left = Math.min(Math.max(x - 60, 0), W - 124) + 'px'; tip.style.top = Math.max(y - 62, 0) + 'px';
  };
  const hide = () => { tip.hidden = true; cx.style.display = 'none'; cd.style.display = 'none'; };
  hit.addEventListener('pointermove', show); hit.addEventListener('pointerdown', show); hit.addEventListener('pointerleave', hide);
  // números do período
  const first = pts[0][1], d = R_NOW[1] - first, real = pts.filter(p => p[2]), rs = real.reduce((a, p) => (a[p[2]]++, a), { w: 0, l: 0, d: 0 });
  $('rStats').innerHTML = `<div><b>${R_NOW[1]}</b><span>hoje</span></div>
    <div><b style="color:${d >= 0 ? 'var(--good)' : 'var(--bad)'}">${d >= 0 ? '+' : ''}${d}</b><span>no período</span></div>
    <div><b>${R_MAX[1]}</b><span>recorde · ${dfmt(R_MAX[0], true)}</span></div>
    <div><b>${rs.w}<i>V</i> ${rs.l}<i>D</i></b><span>${real.length} partida${real.length === 1 ? '' : 's'}</span></div>`;
}
let liveR = null;
function inicio() {
  const li = src() === 'li';
  $('hSrc').querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.s === src()); b.onclick = () => { save.src = b.dataset.s; store(); setSeries(); inicio(); }; });
  $('hLab').textContent = li ? 'Seu rating · rápidas · Lichess' : 'Seu rating · rápidas · chess.com';
  $('chNote').textContent = li ? 'Partidas rápidas valendo rating no Lichess. No Lichess todo mundo começa com 1500, então os números são diferentes do chess.com.' : (CC.length ? `Partidas rápidas valendo rating na conta nova do chess.com (${CCUSER}). Toque no gráfico para ver cada partida.` : 'Conta nova do chess.com ainda sem partidas rápidas: mostrando o histórico da conta antiga.');
  const live = li ? null : liveR;
  if (!R_NOW) {
    $('hR').innerHTML = `<span class="none">Jogue uma partida de Rápida no Lichess (${LIUSER})</span>`; $('hD').textContent = ''; $('spark').innerHTML = '';
    $('gTxt').textContent = ''; $('gFill').style.width = '0'; $('rPill').textContent = '–';
  } else {
    const now = live || R_NOW[1], best = Math.max(R_MAX[1], live || 0);
    $('hR').textContent = now; $('rPill').textContent = now;
    // variação nas últimas 2 semanas
    const t14 = Date.now() / 1000 - 14 * 86400, first = RT.find(p => p[0] >= t14) || R_NOW;
    const old = li && first === RT[0] ? 1500 : first[1], d = now - old;
    $('hD').textContent = `${d >= 0 ? '▲ +' : '▼ '}${d} em 2 semanas`; $('hD').className = d >= 0 ? 'up' : 'dn';
    // mini gráfico dos últimos 40 jogos
    const pts = RT.slice(-40).map(p => p[1]); if (live && live !== pts[pts.length - 1]) pts.push(live);
    if (li && RT.length < 40) pts.unshift(1500);
    if (pts.length < 2) pts.unshift(pts[0]);
    const lo = Math.min(...pts) - 5, hi = Math.max(...pts) + 5, X = i => i / (pts.length - 1) * 120, Y = r => 40 - (r - lo) / (hi - lo) * 36;
    const dl = pts.map((r, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(r).toFixed(1)}`).join('');
    $('spark').innerHTML = `<defs><linearGradient id="sg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ff6b4a" stop-opacity=".45"/><stop offset="1" stop-color="#ff6b4a" stop-opacity="0"/></linearGradient></defs><path class="a" d="${dl}L120 44L0 44Z"/><path class="l" d="${dl}"/>`;
    // meta: no chess.com, voltar ao recorde; no Lichess, chegar a 1500 (onde todo mundo começa)
    const goal = li ? Math.max(1500, best) : Math.max(1000, best), lo0 = Math.min(...RT.slice(-60).map(p => p[1]), li ? 1500 : 1e9) - (li ? 100 : 0), need = goal - now;
    $('gLab').textContent = li ? (goal > 1500 ? 'Meta: voltar ao recorde' : 'Meta: chegar a 1500') : (goal > 1000 ? 'Meta: voltar ao recorde' : 'Meta: chegar a 1000');
    $('gTxt').textContent = need > 0 ? `faltam ${need} para ${goal}` : `recorde! ${now}`;
    requestAnimationFrame(() => $('gFill').style.width = Math.max(4, Math.min(100, 100 * (now - lo0) / Math.max(1, goal - lo0))) + '%');
  }
  const hc = $('hChart'), cc = $('chartCard');
  hc.hidden = !R_NOW; if (!R_NOW) cc.hidden = true;
  hc.onclick = () => { cc.hidden = !cc.hidden; hc.setAttribute('aria-expanded', !cc.hidden); if (!cc.hidden) chart(); };
  $('rSeg').innerHTML = segHtml([['30', '1 mês'], ['90', '3 meses'], ['365', '1 ano'], ['0', 'Tudo']], String(rRange), 'r');
  $('rSeg').querySelectorAll('[data-r]').forEach(b => b.onclick = () => { rRange = +b.dataset.r; inicio(); });
  if (!cc.hidden) chart();
  const focus = OPEN.filter(isFocus).sort((a, b) => b.errs - a.errs).slice(0, 6);
  $('focusOps').innerHTML = focus.map((o, i) => opCard(o, i)).join('');
  const left = PUZ.filter(p => save.puz[p.id] === undefined).length;
  $('tErr').textContent = `${left} posições para treinar`;
  revCard($('revHome'));
}
// rating de agora, direto do chess.com (se tiver internet)
fetch(`https://api.chess.com/pub/player/${CCUSER.toLowerCase()}/stats`).then(r => r.json()).then(d => {
  const r = d && d.chess_rapid && d.chess_rapid.last && d.chess_rapid.last.rating;
  if (r) { liveR = r; if (src() === 'cc') $('rPill').textContent = r; if (document.body.dataset.tab === 'inicio') inicio(); }
}).catch(() => {});
// partidas rápidas valendo rating da conta nova do chess.com (últimos 3 meses)
fetch(`https://api.chess.com/pub/player/${CCUSER.toLowerCase()}/games/archives`).then(r => r.json()).then(async a => {
  const me = CCUSER.toLowerCase(), pts = [];
  for (const u of (a.archives || []).slice(-3)) {
    const d = await (await fetch(u)).json();
    for (const g of d.games || []) {
      if (g.time_class !== 'rapid' || !g.rated || g.rules !== 'chess') continue;
      const c = g.white.username.toLowerCase() === me ? 'white' : 'black', res = g[c].result;
      pts.push([g.end_time, g[c].rating, res === 'win' ? 'w' : ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'].includes(res) ? 'd' : 'l']);
    }
  }
  pts.sort((x, y) => x[0] - y[0]); CC = pts;
  try { localStorage.setItem(CCKEY, JSON.stringify(pts)); } catch (e) {}
  setSeries(); if (document.body.dataset.tab === 'inicio') inicio();
}).catch(() => {});
// partidas rápidas do Lichess (a API do Lichess permite ler direto do navegador)
fetch(`https://lichess.org/api/games/user/${LIUSER}?perfType=rapid&rated=true&max=500&moves=false`, { headers: { Accept: 'application/x-ndjson' } })
  .then(r => r.ok ? r.text() : Promise.reject(r.status)).then(t => {
    const me = LIUSER.toLowerCase(), pts = [];
    for (const ln of t.split('\n')) {
      if (!ln.trim()) continue;
      let g; try { g = JSON.parse(ln); } catch (e) { continue; }
      const c = ((g.players.white.user || {}).id === me) ? 'white' : 'black', p = g.players[c];
      if (p.rating == null) continue;
      pts.push([Math.round((g.lastMoveAt || g.createdAt) / 1000), p.rating + (p.ratingDiff || 0), g.winner ? (g.winner === c ? 'w' : 'l') : 'd']);
    }
    pts.sort((a, b) => a[0] - b[0]); LI = pts;
    try { localStorage.setItem(LIKEY, JSON.stringify(pts)); } catch (e) {}
    setSeries(); if (document.body.dataset.tab === 'inicio') inicio(); else if (src() === 'li' && R_NOW) $('rPill').textContent = R_NOW ? R_NOW[1] : '–';
  }).catch(() => {});
addEventListener('resize', () => { if (location.hash.slice(1) === 'inicio' || !location.hash) chart(); });
$('rPill').textContent = R_NOW ? R_NOW[1] : '–';
$('rPill').parentNode.onclick = () => { location.hash = '#inicio'; };

// ---------- Analisar: qualquer posição, Stockfish forte, nome da abertura ----------
const AN_DEPTH = 22;
// uma busca de cada vez: para mudar de posição, manda "stop" e espera o "bestmove"
const LV = { run: null, want: null, stopping: false, idle: [] };
async function sfLive(fen, cb) {
  const w = await sfStart(); if (!w) return cb(null);
  LV.want = { fen, cb };
  await sfQ;
  if (LV.want && LV.want.fen === fen && LV.want.cb === cb) lvPump(w);
}
function lvPump(w) {
  if (LV.run) {
    if (!LV.stopping) { LV.stopping = true; w.postMessage('stop'); const t = setInterval(() => LV.run ? w.postMessage('stop') : clearInterval(t), 400); }
    return;
  }
  const job = LV.want; LV.want = null;
  if (!job) { LV.idle.splice(0).forEach(f => f()); return; }
  LV.run = job; LV.stopping = false; const lines = [];
  w.onmessage = e => {
    const d = String(e.data);
    if (d.startsWith('bestmove')) { const j = LV.run, stopped = LV.stopping; LV.run = null; LV.stopping = false; if (j && !stopped) j.cb({ lines, done: true }); lvPump(w); return; }
    if (LV.stopping || !d.startsWith('info') || !d.includes(' pv ')) return;
    const dp = +(d.match(/ depth (\d+)/) || [])[1], k = +(d.match(/ multipv (\d+)/) || [0, 1])[1], m = d.match(/score (cp|mate) (-?\d+)/);
    if (!m || /lowerbound|upperbound/.test(d)) return;
    lines[k - 1] = { depth: dp, cp: m[1] === 'cp' ? +m[2] : null, mate: m[1] === 'mate' ? +m[2] : null, pv: d.split(' pv ')[1].trim().split(' ') };
    job.cb({ lines, done: false });
  };
  w.postMessage('setoption name MultiPV value 3'); w.postMessage('position fen ' + job.fen); w.postMessage(`go depth ${AN_DEPTH}`);
}
function sfStopLive() {
  if (!SF) return;
  LV.want = null;
  const p = SF.then(w => new Promise(res => {
    if (!w) return res();
    const fin = () => { w.postMessage('setoption name MultiPV value 1'); res(); };
    if (!LV.run) return fin();
    LV.idle.push(fin); lvPump(w);
  }));
  sfQ = sfQ.then(() => p);
}

const wp = cp => 1 / (1 + Math.exp(-0.00368208 * cp));
const asCp = l => l.mate !== null ? (l.mate > 0 ? 10000 - l.mate : -10000 - l.mate) : l.cp;  // do lado que joga
const fmtEv = (l, white) => {  // texto da avaliação do ponto de vista das brancas
  if (!l) return '…';
  if (l.mate !== null) { const m = white ? l.mate : -l.mate; return (m > 0 ? '#' : '#-') + Math.abs(m); }
  const c = (white ? l.cp : -l.cp) / 100; return (c > 0 ? '+' : '') + c.toFixed(1);
};
const CLS = { best: ['Melhor lance', '★', 'b'], good: ['Bom lance', '✓', 'g'], inacc: ['Imprecisão', '?!', 'i'], mist: ['Erro', '?', 'm'], blun: ['Erro grave', '??', 'x'], book: ['Lance de teoria', '📖', 'k'] };
let A = { start: null, moves: [], i: 0, cache: {}, editing: false, pal: 'wq', turn: 'w', full: null, flipped: false };
// a partida é calculada uma vez só por mudança (antes era recalculada a cada linha do Stockfish, e travava)
let HC = { key: null };
function anHist() {
  const key = (A.start || '') + '|' + A.moves.join(' ');
  if (HC.key === key) return HC;
  const g = new Chess(A.start || undefined), fens = [g.fen()], vb = [];
  for (const m of A.moves) { const r = g.move(m); if (!r) break; vb.push(r); fens.push(g.fen()); }
  let book = 0;
  if (!A.start && typeof ECO !== 'undefined') fens.forEach((f, k) => { if (k && ECO[fenKey(f)]) book = k; });
  HC = { key, fens, vb, book, cls: {} };
  return HC;
}
const anFen = () => new Chess(anHist().fens[A.i]);
const fenKey = f => f.split(' ').slice(0, 3).join(' ');
function ecoName() {
  if (typeof ECO === 'undefined') return null;
  const f = anHist().fens;
  for (let k = A.i; k >= 0; k--) { const e = ECO[fenKey(f[k])]; if (e) return { eco: e[0], name: e[1], book: k === A.i }; }
  return null;
}
function ourOpening() {
  if (A.start) return null;
  let best = null;
  for (const o of OPEN) if (o.pre.length <= A.i && o.pre.every((m, k) => clean(A.moves[k]) === clean(m)) && (!best || o.pre.length > best.pre.length)) best = o;
  return best;
}
window.__an = () => A;
function classify(k) {  // lance k (0 = primeiro), usando a análise de antes e de depois
  const H = anHist(), before = A.cache[H.fens[k]], after = A.cache[H.fens[k + 1]], mv = H.vb[k];
  if (!before || !before.lines[0] || !mv) return null;
  const ck = k + ':' + before.depth + ':' + (after ? after.depth : -1);
  if (ck in H.cls) return H.cls[ck];
  return H.cls[ck] = classify0(k, before, after, mv, H);
}
function classify0(k, before, after, mv, H) {
  if (mv.san.endsWith('#')) return 'best';
  if (!after || before.depth < 12 || after.depth < 12) return null;
  if (!A.start && k < H.book) return 'book';
  const bestU = before.lines[0].pv[0], u = mv.from + mv.to + (mv.promotion || '');
  if (u === bestU || u === bestU.slice(0, 4) && !mv.promotion) return 'best';
  if (!after.lines[0]) return null;
  const loss = wp(asCp(before.lines[0])) - wp(-asCp(after.lines[0]));
  const cpl = asCp(before.lines[0]) + asCp(after.lines[0]);  // quanto o lance perdeu, em centésimos de peão
  return loss < 0.02 ? 'best' : loss < 0.05 ? 'good' : loss < 0.1 ? 'inacc' : loss < 0.2 || cpl < 200 ? 'mist' : 'blun';
}
function anTab() {
  sb = null; sbBusy = false; onSq = null; A.editing = false;
  $('slotA').appendChild(trainer); trainer.hidden = false;
  if (typeof ECO === 'undefined' && !document.getElementById('ecoJs')) {
    const s = document.createElement('script'); s.id = 'ecoJs'; s.src = 'eco.js'; s.onload = () => { if (location.hash.startsWith('#analisar')) anShow(); }; document.head.appendChild(s);
  }
  anShow();
}
function anShow() {
  if (A.editing) return anEditor();
  game = anFen(); flip = A.flipped; sel = null; marks = {}; arrows = [];
  last = null; if (A.i) { const l = anHist().vb[A.i - 1]; last = { from: l.from, to: l.to }; }
  onMove = m => { const r = new Chess(game.fen()).move(m); if (!r) return; A.moves = A.moves.slice(0, A.i).concat(r.san); A.i++; anim = { from: r.from, to: r.to, p: r.color + (r.promotion || r.piece) }; const a = anim; anShow(); };
  const e = ecoName(), o = ourOpening(), white = game.turn() === 'w';
  const over = game.game_over();
  panel.innerHTML = `<div class="anbar"><div class="evb"><i id="evFill"></i></div><b id="evTxt">…</b><small id="evDep"></small></div>
    <div class="box anop">${e ? `<span class="eco">${esc(e.eco)}</span><b>${esc(e.name)}</b>` : `<b>${A.start ? 'Posição montada' : A.i ? 'Fora do livro de aberturas' : 'Posição inicial'}</b>`}
      ${o ? `<a class="btn sm" href="#aberturas/${o.id}">Aula: ${esc(o.name)} ▶</a>` : ''}</div>
    <div id="anCls"></div>
    <div class="box anl" id="anLines">${over ? `<b>${game.in_checkmate() ? 'Xeque-mate.' : 'Empate.'}</b>` : '<small>Stockfish pensando…</small>'}</div>
    <div class="nav4"><button class="btn" id="a0" aria-label="Início">⏮</button><button class="btn" id="aP" aria-label="Voltar">◀</button><button class="btn" id="aN" aria-label="Avançar">▶</button><button class="btn" id="aE" aria-label="Fim">⏭</button></div>
    <div class="moves cm" id="anMv"></div>
    <div class="acts"><button class="btn" id="aFl">Virar</button><button class="btn" id="aEd">Montar posição</button><button class="btn" id="aPg">Colar PGN/FEN</button><button class="btn w" id="aAll">Analisar tudo</button><button class="btn" id="aNw">Nova</button></div>
    <div id="anPaste"></div>
    <p class="small fair">Use a análise <b>depois</b> da partida. Durante uma partida é trapaça, e o chess.com bane a conta.</p>`;
  $('a0').onclick = () => { A.i = 0; anShow(); }; $('aP').onclick = () => { if (A.i) { A.i--; anShow(); } };
  $('aN').onclick = () => { if (A.i < A.moves.length) { const r = anHist().vb[A.i]; anim = { from: r.from, to: r.to, p: r.color + (r.promotion || r.piece) }; A.i++; anShow(); } };
  $('aE').onclick = () => { A.i = A.moves.length; anShow(); };
  $('aFl').onclick = () => { A.flipped = !A.flipped; anShow(); };
  $('aEd').onclick = () => { sfStopLive(); A.editing = true; A.edit = new Chess(game.fen()); A.turn = game.turn(); anShow(); };
  $('aNw').onclick = () => { A.start = null; A.moves = []; A.i = 0; anShow(); };
  $('aPg').onclick = anPaste; $('aAll').onclick = anAll;
  anMoves(); draw();
  const fen = game.fen();
  if (over) { sfStopLive(); setEval(game.in_checkmate() ? { mate: 0, cp: null, winner: game.turn() === 'w' ? 'b' : 'w' } : { cp: 0, mate: null }, white); return; }
  const c = A.cache[fen]; if (c) anRender(c, white);
  if (!c || c.depth < AN_DEPTH) sfLive(fen, r => {
    if (!r || game.fen() !== fen) return;
    const prev = A.cache[fen];
    if (r.lines[0] && (!prev || r.lines[0].depth >= prev.depth || r.done)) A.cache[fen] = { depth: Math.max(r.lines[0].depth, prev ? prev.depth : 0), lines: r.lines.slice() };
    anThrottle(() => anRender(A.cache[fen] || r, white, r.done), r.done);
  });
}
let anT = 0, anPend = null;
function anThrottle(fn, now) {  // no máximo 4 atualizações por segundo
  anPend = fn; const t = performance.now();
  if (now || t - anT > 250) { anT = t; const f = anPend; anPend = null; f(); }
  else if (!anThrottle.tm) anThrottle.tm = setTimeout(() => { anThrottle.tm = null; anT = performance.now(); if (anPend) { const f = anPend; anPend = null; f(); } }, 260);
}
function setEval(l, white) {
  let p, txt;
  if (l.winner) { p = l.winner === 'w' ? 100 : 0; txt = l.winner === 'w' ? '1-0' : '0-1'; }
  else { const w = white ? asCp(l) : -asCp(l); p = 100 * wp(w); txt = fmtEv(l, white); }
  $('evFill').style.width = p + '%'; $('evTxt').textContent = txt;
}
function anRender(c, white, done) {
  if (!c.lines || !c.lines[0] || !$('anLines')) return;
  setEval(c.lines[0], white);
  $('evDep').textContent = done || c.depth >= AN_DEPTH ? `profundidade ${c.depth}` : `pensando… profundidade ${c.depth}`;
  const g0 = game.fen();
  $('anLines').innerHTML = c.lines.filter(Boolean).map((l, k) => {
    const g = new Chess(g0), sans = [];
    for (const u of l.pv.slice(0, 8)) { const r = g.move(uci(u)); if (!r) break; sans.push(r.san); }
    const n0 = +g0.split(' ')[5], b0 = g0.split(' ')[1] === 'b';
    const txt = sans.map((s, j) => { const ply = j + (b0 ? 1 : 0), n = n0 + Math.floor(ply / 2); return ply % 2 === 0 ? `${n}. ${s}` : j === 0 ? `${n}... ${s}` : s; }).join(' ');
    return `<button class="anr" data-u="${l.pv[0]}"><b class="${(white ? asCp(l) : -asCp(l)) >= 0 ? 'pw' : 'pb'}">${fmtEv(l, white)}</b><span>${esc(txt)}</span></button>`;
  }).join('');
  $('anLines').querySelectorAll('.anr').forEach(b => b.onclick = () => onMove(uci(b.dataset.u)));
  const u = c.lines[0].pv[0]; arrows = [[u.slice(0, 2), u.slice(2, 4), 'var(--good)']]; drawArrows();
  // como foi o último lance
  if (A.i) {
    const k = A.i - 1, cl = classify(k);
    if (cl) {
      const [nm, sy, cs] = CLS[cl], f0 = anHist().fens[k];
      const bef = A.cache[f0]; let bestSan = '';
      if (bef && ['inacc', 'mist', 'blun'].includes(cl)) { const r = new Chess(f0).move(uci(bef.lines[0].pv[0])); if (r) bestSan = r.san; }
      $('anCls').innerHTML = `<div class="box ancl c-${cs}"><span class="sy">${sy}</span><div><b>${esc(A.moves[k])}: ${nm}</b>${bestSan ? `<small>O melhor era <b>${esc(bestSan)}</b>.</small>` : ''}</div></div>`;
    } else $('anCls').innerHTML = '';
  }
  anMoves();
}
function anMoves() {
  const b0 = A.start && A.start.split(' ')[1] === 'b', n0 = A.start ? +A.start.split(' ')[5] : 1;
  $('anMv').innerHTML = A.moves.length ? A.moves.map((m, k) => {
    const ply = k + (b0 ? 1 : 0), n = n0 + Math.floor(ply / 2), cl = classify(k), s = cl && cl !== 'best' && cl !== 'good' && cl !== 'book' ? CLS[cl] : null;
    return (ply % 2 === 0 ? `${n}. ` : k === 0 ? `${n}... ` : '') + `<button class="pl ${k === A.i - 1 ? 'on' : ''} ${s ? 'c-' + s[2] : ''}" data-k="${k + 1}">${esc(m)}${s ? s[1] : ''}</button>`;
  }).join(' ') : '<span class="small">Mexa as peças dos dois lados, cole uma partida ou monte uma posição.</span>';
  $('anMv').querySelectorAll('[data-k]').forEach(b => b.onclick = () => { A.i = +b.dataset.k; anShow(); });
}
function anPaste() {
  const box = $('anPaste');
  if (box.innerHTML) { box.innerHTML = ''; return; }
  box.innerHTML = `<div class="box"><p class="small" style="margin:0 0 6px">No chess.com: abra a partida, toque em <b>Compartilhar → PGN</b> (ou FEN) e cole aqui.</p>
    <textarea id="anTx" rows="5" placeholder="1. e4 e5 2. Nf3 Nc6 3. c3 …"></textarea><div class="acts"><button class="btn p" id="anLoad">Carregar</button></div><p class="small" id="anErr"></p></div>`;
  $('anLoad').onclick = () => {
    const t = $('anTx').value.trim(); if (!t) return;
    const f = new Chess();
    if (t.split('/').length === 8 && f.load(t)) { A.start = f.fen(); A.moves = []; A.i = 0; return anShow(); }
    const g = new Chess(), fm = t.match(/\[FEN "([^"]+)"\]/);
    if (fm && !g.load(fm[1])) return $('anErr').textContent = 'Não consegui ler o FEN da partida.';
    const body = t.replace(/\[[^\]]*\]/g, ' ').replace(/\{[^}]*\}/g, ' ').replace(/\([^)]*\)/g, ' ').replace(/\$\d+/g, ' ');
    const toks = body.split(/\s+/).filter(x => x && !/^\d+\.+$/.test(x) && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(x)).map(x => x.replace(/^\d+\.+/, ''));
    const start = g.fen(), ms = [];
    for (const x of toks) { const r = g.move(x.replace(/[?!]+$/, ''), { sloppy: true }); if (!r) return $('anErr').textContent = `Não entendi o lance "${x}".`; ms.push(r.san); }
    if (!ms.length) return $('anErr').textContent = 'Não achei lances nem FEN.';
    A.start = fm ? start : null; A.moves = ms; A.i = ms.length; anShow();
  };
}
let anAllRun = false;
async function anAll() {
  if (anAllRun || !A.moves.length) return;
  anAllRun = true; sfStopLive();
  const fens = anHist().fens.slice();
  const btn = $('aAll');
  for (let k = 0; k < fens.length; k++) {
    if (!location.hash.startsWith('#analisar')) break;
    if (btn && btn.isConnected) btn.textContent = `Analisando ${k + 1}/${fens.length}`;
    if (A.cache[fens[k]] && A.cache[fens[k]].depth >= 14) continue;
    if (new Chess(fens[k]).game_over()) continue;
    const r = await sfGo(fens[k], 14);
    if (r && (!A.cache[fens[k]] || A.cache[fens[k]].depth < 14)) A.cache[fens[k]] = { depth: 14, lines: [{ depth: 14, cp: r.mate === null ? r.cp : null, mate: r.mate, pv: r.pv }] };
  }
  anAllRun = false;
  if (location.hash.startsWith('#analisar')) anShow();
}
// montar posição
function anEditor() {
  onMove = null; game = A.edit; flip = A.flipped; marks = {}; arrows = []; last = null; sel = null;
  onSq = sq => { const p = A.pal; if (p === 'x') game.remove(sq); else { const cur = game.get(sq); if (cur && cur.color === p[0] && cur.type === p[1]) game.remove(sq); else game.put({ color: p[0], type: p[1] }, sq); } draw(); };
  const pal = ['wk', 'wq', 'wr', 'wb', 'wn', 'wp', 'bk', 'bq', 'br', 'bb', 'bn', 'bp'];
  panel.innerHTML = `<div class="box"><b>Montar posição</b><p class="small" style="margin:4px 0 8px">Escolha uma peça e toque nas casas. Tocar de novo na mesma peça tira ela.</p>
    <div class="pal">${pal.map(p => `<button data-p="${p}" aria-pressed="${A.pal === p}"><img src="${PIECES[p]}" alt=""></button>`).join('')}<button data-p="x" aria-pressed="${A.pal === 'x'}" class="er">Apagar</button></div>
    <div class="seg sm" id="edT">${segHtml([['w', 'Vez das brancas'], ['b', 'Vez das pretas']], A.turn, 't')}</div></div>
    <div class="acts"><button class="btn" id="edC">Limpar</button><button class="btn" id="edI">Inicial</button><button class="btn" id="edF">Virar</button><button class="btn p" id="edOk">Pronto ✓</button></div><p class="small" id="edErr"></p>`;
  panel.querySelectorAll('.pal [data-p]').forEach(b => b.onclick = () => { A.pal = b.dataset.p; panel.querySelectorAll('.pal [data-p]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
  panel.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { A.turn = b.dataset.t; panel.querySelectorAll('[data-t]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
  $('edC').onclick = () => { game.clear(); draw(); };
  $('edI').onclick = () => { A.edit = game = new Chess(); draw(); };
  $('edF').onclick = () => { A.flipped = flip = !flip; draw(); };
  $('edOk').onclick = () => {
    const board = game.fen().split(' ')[0], cnt = c => (board.match(new RegExp(c, 'g')) || []).length;
    const err = m => $('edErr').textContent = m;
    if (cnt('K') !== 1 || cnt('k') !== 1) return err('Precisa ter exatamente um rei de cada cor.');
    const rows = board.split('/'); if (/[pP]/.test(rows[0] + rows[7])) return err('Peão não pode ficar na primeira nem na última fileira.');
    let cs = ''; const at = (s, p) => { const q = game.get(s); return q && q.color + q.type === p; };
    if (at('e1', 'wk')) { if (at('h1', 'wr')) cs += 'K'; if (at('a1', 'wr')) cs += 'Q'; }
    if (at('e8', 'bk')) { if (at('h8', 'br')) cs += 'k'; if (at('a8', 'br')) cs += 'q'; }
    const fen = `${board} ${A.turn} ${cs || '-'} - 0 1`, t = new Chess();
    if (!t.load(fen)) return err('Essa posição não é válida.');
    const o = new Chess(`${board} ${A.turn === 'w' ? 'b' : 'w'} - - 0 1`); if (o.in_check()) return err('O rei de quem não tem a vez está em xeque. Troque de quem é a vez.');
    A.start = fen; A.moves = []; A.i = 0; A.editing = false; onSq = null; anShow();
  };
  draw();
}

// ---------- Robô: Contra-Lucas, Robô Lucas (clone) e o Coach depois da partida ----------
// Usa o mesmo Stockfish do app (worker) e o livro app/robo.js, gerado por scripts/robo.py
// a partir das partidas do Lucas. Nada de IA: só o motor e regras simples.
const RLV = [300, 240, 190, 150, 115, 85, 60, 40, 20, 0];  // margem (centésimos de peão) por nível do Contra-Lucas
const BOTS = {
  contra: { name: 'Contra-Lucas', icon: '🎯', desc: 'Joga as aberturas que seus adversários usam contra você e procura os lances que você costuma não ver. Peça pendurada, ele captura.' },
  clone: { name: 'Robô Lucas', icon: '🪞', desc: 'Joga as suas aberturas e erra mais ou menos como você. Veja os seus erros do outro lado do tabuleiro.' },
};
const robo = () => (save.robo = save.robo || { lvl: 3, bot: 'contra', color: 'w', hist: [], pz: [] });
let R = null;  // partida em andamento (R.g é o tabuleiro dela; as outras abas usam outro)
const here = () => R && game === R.g && location.hash.startsWith('#robo');

// Stockfish com várias linhas (MultiPV), na mesma fila do resto do app
function sfMulti(fen, depth, n, ms) {
  const job = sfQ.then(async () => {
    const w = await sfStart(); if (!w) return null;
    return new Promise(res => {
      const lines = [];
      w.onmessage = e => {
        const d = String(e.data);
        if (d.startsWith('info') && d.includes(' pv ') && !/lowerbound|upperbound/.test(d)) {
          const k = +(d.match(/ multipv (\d+)/) || [0, 1])[1], m = d.match(/score (cp|mate) (-?\d+)/);
          if (m) lines[k - 1] = { cp: m[1] === 'cp' ? +m[2] : null, mate: m[1] === 'mate' ? +m[2] : null, pv: d.split(' pv ')[1].trim().split(' ') };
        } else if (d.startsWith('bestmove')) {
          const b = d.split(' ')[1];
          if (!lines.length && b && b !== '(none)') lines.push({ cp: 0, mate: null, pv: [b] });
          res(lines.filter(Boolean));
        }
      };
      w.postMessage(`setoption name MultiPV value ${n}`); w.postMessage('position fen ' + fen); w.postMessage(`go depth ${depth} movetime ${ms || 1500}`);
    });
  });
  sfQ = job.catch(() => {}); return job;
}

const pick = items => { const t = items.reduce((s, x) => s + x.w, 0); let r = Math.random() * t; for (const x of items) if ((r -= x.w) <= 0) return x; return items[items.length - 1]; };
const sanOf = (fen, u) => { const m = new Chess(fen).move(uci(u)); return m ? m.san : u; };
const pvSan = (fen, pv, n) => { const g = new Chess(fen), out = []; for (const u of pv.slice(0, n)) { const m = g.move(uci(u)); if (!m) break; out.push(m.san); } return out; };
const ME = () => R.me, BOT = () => (R.me === 'w' ? 'b' : 'w');
const bigHang = (g, col) => hanging(g, col).filter(x => VAL[x.t] >= 3);

// ---------- tela inicial do Robô ----------
function roboTab() {
  sb = null; sbBusy = false; onSq = null;
  $('slotR').appendChild(trainer); trainer.hidden = false;
  if (typeof ROBO === 'undefined') {
    panel.innerHTML = '<div class="box">Carregando o robô…</div>'; reset(); onMove = null; draw();
    if (!document.getElementById('roboJs')) { const s = document.createElement('script'); s.id = 'roboJs'; s.src = 'robo.js'; s.onload = () => { if (location.hash.startsWith('#robo')) roboTab(); }; document.head.appendChild(s); }
    return;
  }
  if (R && !R.over) return roboShow();
  if (R && R.over && R.moms) return coachShow();
  roboSetup();
}
function roboSetup() {
  const s = robo(); R = null;
  reset(null, s.color === 'b'); onMove = null; draw();
  const h = s.hist, n = b => h.filter(x => x.bot === b), wdl = b => { const a = n(b); return [a.filter(x => x.res === 'w').length, a.filter(x => x.res === 'd').length, a.filter(x => x.res === 'l').length]; };
  const card = b => { const [w, d, l] = wdl(b); return `<button class="rb-card ${s.bot === b ? 'on' : ''}" data-b="${b}"><span class="rb-ic">${BOTS[b].icon}</span><span><b>${BOTS[b].name}</b><small>${BOTS[b].desc}</small>${w + d + l ? `<em>Você: ${w}V ${d}E ${l}D</em>` : ''}</span></button>`; };
  const last = h.slice(-5), hangs = last.reduce((t, x) => t + (x.tags.pendurou || 0), 0);
  panel.innerHTML = `
    <div class="rb-cards">${card('contra')}${card('clone')}</div>
    <div class="box rb-opts">
      <div class="rb-row"><span>Suas peças</span><div class="seg sm" id="rbC">${segHtml([['w', 'Brancas'], ['b', 'Pretas'], ['r', 'Sorteio']], s.color, 'c')}</div></div>
      ${s.bot === 'contra' ? `<div class="rb-row"><span>Nível</span><div class="rb-lvl"><button id="lvM" aria-label="Diminuir">−</button><b>${s.lvl}</b><button id="lvP" aria-label="Aumentar">+</button></div></div><p class="small">O nível sobe 1 quando você ganha e desce 1 quando perde.</p>` : '<p class="small">O Robô Lucas joga com a sua taxa de erros: mais ou menos 1 erro grave por partida, como você.</p>'}
      <p class="small">Dica de treino: ligue <b>Perigos</b> embaixo do tabuleiro para ver as peças penduradas. Isso vale só aqui, contra o robô.</p>
    </div>
    <button class="btn p big" id="rbGo">Jogar</button>
    ${h.length ? `<div class="box rb-sum"><b>Suas últimas ${last.length} partidas contra os robôs</b><p>${last.map(x => ({ w: '✅', l: '❌', d: '➖' }[x.res])).join(' ')} · ${hangs} peça${hangs === 1 ? '' : 's'} pendurada${hangs === 1 ? '' : 's'}</p></div>` : ''}`;
  panel.querySelectorAll('[data-b]').forEach(b => b.onclick = () => { s.bot = b.dataset.b; store(); roboSetup(); });
  panel.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { s.color = b.dataset.c; store(); roboSetup(); });
  if ($('lvM')) { $('lvM').onclick = () => { s.lvl = Math.max(1, s.lvl - 1); store(); roboSetup(); }; $('lvP').onclick = () => { s.lvl = Math.min(10, s.lvl + 1); store(); roboSetup(); }; }
  $('rbGo').onclick = roboStart;
}

// ---------- partida ----------
function roboStart() {
  const s = robo(), me = s.color === 'r' ? (Math.random() < .5 ? 'w' : 'b') : s.color;
  R = { bot: s.bot, lvl: s.lvl, me, sans: [], fens: [new Chess().fen()], an: [], book: [], note: '', over: false, gen: (R && R.gen || 0) + 1 };
  reset(null, me === 'b'); R.g = game; roboShow(); roboNext();
}
function roboShow() {
  game = R.g; flip = R.me === 'b'; sel = null; marks = {}; arrows = [];
  const h = R.g.history({ verbose: true }), lm = h[h.length - 1]; last = lm ? { from: lm.from, to: lm.to } : null;
  onMove = !R.over && R.g.turn() === R.me ? roboMove : null;
  panel.innerHTML = `<div class="box" style="display:grid;gap:8px"><div class="tags"><span class="tag a">${BOTS[R.bot].icon} ${BOTS[R.bot].name}</span>${R.bot === 'contra' ? `<span class="tag">Nível ${R.lvl}</span>` : ''}<span class="tag">Você: ${sideName(R.me)}</span></div><div class="status" id="st"></div><div class="rb-note" id="rbN"></div></div>
    <div class="mvl" id="rbM"></div>
    <div class="acts"><button class="btn" id="rbRes">Desistir</button><button class="btn" id="rbNew">Nova partida</button></div>`;
  $('rbRes').onclick = () => { if (!R.over && confirm('Desistir desta partida?')) roboEnd('l', 'Você desistiu.'); };
  $('rbNew').onclick = () => { if (R.over || R.sans.length < 2 || confirm('Começar outra partida? Esta não vai contar.')) { R = null; roboSetup(); } };
  roboUi(); draw();
}
function roboUi() {
  if (!here()) return;
  const m = $('rbM'); if (m) m.innerHTML = R.sans.map((s, i) => (i % 2 ? '' : `<i>${i / 2 + 1}.</i>`) + `<span class="${(i % 2 === 0) === (R.me === 'w') ? 'me' : ''}">${esc(s)}</span>`).join(' ');
  const n = $('rbN'); if (n) n.innerHTML = R.note;
  if (R.over) return;
  if (game.turn() === R.me) status('Sua vez.', game.in_check() ? 'Você está em xeque!' : '', 'me'); else status('O robô está pensando…', '', 'them');
}
// analisa a posição atual (depois de cada lance) e, se for a vez do robô, escolhe o lance
function roboNext() {
  const gen = R.gen, k = R.sans.length, fen = R.g.fen();
  if (roboOver()) return;
  const botTurn = R.g.turn() !== R.me;
  if (here()) onMove = botTurn ? null : roboMove; roboUi();
  const t0 = Date.now();
  sfMulti(fen, 10, botTurn ? 4 : 2, 1500).then(lines => {
    if (!R || R.gen !== gen) return;
    R.an[k] = lines && lines.length ? lines : null;
    if (!botTurn) return;
    const mv = roboChoose(fen, lines || []);
    setTimeout(() => {
      if (!R || R.gen !== gen || R.sans.length !== k) return;
      roboPlay(mv);
    }, Math.max(0, 600 - (Date.now() - t0)));
  });
}
function roboMove(m) {
  if (!here() || R.g.turn() !== R.me) return;
  const r = play(m); if (!r) return;
  sel = null; marks = {}; arrows = []; R.note = '';
  R.sans.push(r.san); R.fens.push(game.fen()); draw(); roboNext();
}
function roboPlay(u) {
  const on = here(), before = new Chess(R.g.fen()), r = on ? play(uci(u)) : R.g.move(uci(u)); if (!r) return;
  // ele capturou algo que estava pendurado? avisa na hora
  if (r.captured && VAL[r.captured] >= 3 && hanging(before, R.me).some(x => x.sq === r.to))
    R.note = `<b>Peça pendurada!</b> Ele capturou ${pn(r.captured)} em ${r.to}.`;
  R.sans.push(r.san); R.fens.push(R.g.fen()); if (on) draw(); roboNext();
}
function roboOver() {
  const game = R.g;
  if (!game.game_over()) return false;
  if (game.in_checkmate()) roboEnd(game.turn() === R.me ? 'l' : 'w', game.turn() === R.me ? 'Xeque-mate. O robô ganhou.' : 'Xeque-mate! Você ganhou.');
  else roboEnd('d', game.in_stalemate() ? 'Afogamento: empate.' : game.in_threefold_repetition() ? 'Repetição de posição: empate.' : game.insufficient_material() ? 'Material insuficiente: empate.' : 'Empate.');
  return true;
}

// ---------- como o robô escolhe o lance ----------
function roboChoose(fen, lines) {
  const g = new Chess(fen), key = key4(g), ply = R.sans.length, legal = g.moves({ verbose: true });
  const toU = san => { const m = legal.find(x => x.san === san); return m ? m.from + m.to + (m.promotion || '') : null; };
  const L = lines.filter(l => l.pv && l.pv.length), sc = l => asCp(l);
  // 1) livro: o que seus adversários (ou você) jogaram nesta posição
  const bk = ply < 20 && (R.bot === 'contra' ? ROBO.opp[key] : ROBO.me[key]);
  if (bk) {
    const opts = bk.map(e => ({ u: toU(e[0]), san: e[0], n: e[1], s: e[2], w: R.bot === 'contra' ? e[1] * (1.6 - e[2]) : e[1] })).filter(x => x.u);
    if (opts.length) {
      const c = pick(opts), bad = L.length && L.every(l => l.pv[0] !== c.u) && sc(L[0]) > 250 && R.bot === 'contra' && R.lvl >= 6;
      if (!bad) {
        R.book[ply] = true;
        R.note = R.bot === 'contra' ? `📖 ${esc(c.san)}: seus adversários jogaram isso contra você ${c.n} ${c.n === 1 ? 'vez' : 'vezes'}.` : `📖 ${esc(c.san)}: você jogou isso ${c.n} ${c.n === 1 ? 'vez' : 'vezes'} nesta posição.`;
        return c.u;
      }
    }
  }
  if (!L.length) return legal.length ? legal[0].from + legal[0].to + (legal[0].promotion || '') : null;
  const best = sc(L[0]);
  if (L[0].mate !== null && L[0].mate > 0) return L[0].pv[0];
  if (R.bot === 'contra') {
    // seu último lance foi um erro grande? ele pune sempre
    const lp = ply - 1, pre = R.an[lp], loss = pre && pre[0] && lp >= 0 ? wp(asCp(pre[0])) - wp(-best) : 0;
    if (loss >= .15) return L[0].pv[0];
    const M = RLV[R.lvl - 1], cand = L.filter(l => best - sc(l) <= M);
    return pick(cand.map(l => {
      const t = new Chess(fen); const m = t.move(uci(l.pv[0]));
      const trick = (t.in_check() ? 1 : 0) + bigHang(t, R.me).length + (m && m.captured ? 0 : 0);
      return { u: l.pv[0], w: Math.exp(-(best - sc(l)) / (M / 2 + 25)) * (1 + .8 * trick) };
    })).u;
  }
  // Robô Lucas: erra com a mesma frequência que você
  const P = ROBO.prof, r = Math.random();
  if (r < P.pBlun) {
    const mine = R.me === 'w' ? 'b' : 'w', now = bigHang(g, mine).length;
    const hang = legal.filter(m => { const t = new Chess(fen); t.move(m); return !t.in_checkmate() && bigHang(t, mine).length > now && !m.captured; });
    if (hang.length) { const m = hang[Math.floor(Math.random() * hang.length)]; return m.from + m.to + (m.promotion || ''); }
    return L[L.length - 1].pv[0];
  }
  if (r < P.pBlun + P.pMist && L.length > 1) { const m = L.slice(1).find(l => best - sc(l) >= 60) || L[1]; return m.pv[0]; }
  return L.length > 1 && best - sc(L[1]) < 30 && Math.random() < .4 ? L[1].pv[0] : L[0].pv[0];
}

// ---------- fim da partida + Coach ----------
function roboEnd(res, msg) {
  if (R.over) return;
  R.over = true; R.res = res; R.msg = msg; onMove = null;
  const s = robo(); R.lvlFrom = s.lvl;
  if (R.bot === 'contra') { if (res === 'w') s.lvl = Math.min(10, s.lvl + 1); if (res === 'l') s.lvl = Math.max(1, s.lvl - 1); }
  R.lvlTo = s.lvl; store();
  if (here()) status(msg, 'O coach está revendo a partida…', res === 'w' ? 'ok' : res === 'l' ? 'no' : '');
  // espera a análise da última posição (se ainda estiver rodando) e faz a revisão
  sfQ.then(() => setTimeout(coach, 50));
}
const PH = (fen, ply) => { const n = fen.split(' ')[0].replace(/[^a-zA-Z]/g, '').length; return ply < 20 ? 'abertura' : n <= 12 ? 'final' : 'meio'; };
function grade(loss, cpl, isBest) { return isBest || loss < .02 ? 'best' : loss < .05 ? 'good' : loss < .1 ? 'inacc' : loss < .2 || cpl < 200 ? 'mist' : 'blun'; }
function coach() {
  const myMoves = [], cnt = { best: 0, good: 0, inacc: 0, mist: 0, blun: 0 };
  for (let k = 0; k < R.sans.length; k++) {
    const fen = R.fens[k]; if (new Chess(fen).turn() !== R.me) continue;
    const pre = R.an[k], post = R.an[k + 1];
    if (!pre || !pre[0]) continue;
    const before = asCp(pre[0]);
    let after;
    if (post && post[0]) after = -asCp(post[0]);
    else { const g = new Chess(R.fens[k + 1]); after = g.in_checkmate() ? 10000 : g.game_over() ? 0 : null; }
    if (after === null) continue;
    const loss = Math.max(0, wp(before) - wp(after)), mv = new Chess(fen).move(R.sans[k]), u = mv.from + mv.to + (mv.promotion || '');
    const c = grade(loss, before - after, u === pre[0].pv[0]); cnt[c]++;
    myMoves.push({ k, fen, loss, c, mv, pre, post });
  }
  const key = myMoves.filter(x => x.c === 'mist' || x.c === 'blun').sort((a, b) => b.loss - a.loss).slice(0, 3).sort((a, b) => a.k - b.k);
  const moms = key.map(explain);
  // guarda no histórico e manda os momentos para a aba Erros
  const s = robo(), tags = {}; moms.forEach(m => tags[m.tag] = (tags[m.tag] || 0) + 1);
  s.hist.push({ t: Math.floor(Date.now() / 1000), bot: R.bot, lvl: R.lvlFrom, res: R.res, n: R.sans.length, tags, cnt });
  if (s.hist.length > 60) s.hist = s.hist.slice(-60);
  const d = new Date(), date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  moms.forEach((m, i) => { const p = Object.assign(m.pz, { id: `r${Date.now()}_${i}`, date }); s.pz.push(p); PUZ.push(p); });
  if (s.pz.length > 150) s.pz = s.pz.slice(-150);
  store(); R.moms = moms; R.cnt = cnt; if (here()) coachShow();
}
// explica um erro em português simples: o que aconteceu e o que era melhor
function explain(x) {
  const { fen, mv, pre, post, k } = x, me = x.me || R.me, who = x.who || 'o robô';
  const g1 = new Chess(fen); g1.move(mv);
  const best = pre[0].pv[0], bestSan = sanOf(fen, best), bm = new Chess(fen).move(uci(best));
  const rep = post && post[0] ? post[0].pv[0] : null, repSan = rep ? sanOf(g1.fen(), rep) : null, rm = rep ? new Chess(g1.fen()).move(uci(rep)) : null;
  const hangNow = hanging(g1, me), hb = hanging(new Chess(fen), me);
  let tag = 'tatica', why, fix, hang;
  if (post && post[0] && post[0].mate !== null && post[0].mate > 0) {
    tag = 'mateado'; why = `Depois de ${mv.san}, ele tem mate em ${post[0].mate}, começando com ${repSan}. Olhe sempre as ameaças contra o seu rei antes de jogar.`;
  } else if (rm && rm.captured && VAL[rm.captured] >= 3 && (hangNow.some(h => h.sq === rm.to) || rm.to === mv.to)) {
    tag = 'pendurou'; hang = rm.to;
    why = rm.to === mv.to ? `Você levou ${pn(mv.piece)} para ${mv.to}, uma casa atacada. Ele captura com ${repSan}.` : `${mv.san} deixou ${pn(rm.captured)} em ${rm.to} pendurad${ART[rm.captured]}. Ele captura com ${repSan}.`;
  } else if (rm) {
    const g2 = new Chess(g1.fen()); g2.move(uci(rep)); const two = bigHang(g2, me);
    if (two.length >= 2 || (g2.in_check() && two.length >= 1)) { tag = 'tatica'; why = `Depois de ${mv.san}, ele joga ${repSan} e ataca ${g2.in_check() ? 'o seu rei e ' : ''}${two.slice(0, 2).map(h => `${pn(h.t)} em ${h.sq}`).join(' e ')} ao mesmo tempo. É um garfo: você não salva tudo.`; }
  }
  if (!why && pre[0].mate !== null && pre[0].mate > 0) { tag = 'mate'; why = `Você tinha mate em ${pre[0].mate}, começando com ${bestSan}, e jogou ${mv.san}.`; }
  if (!why && bm && bm.captured && VAL[bm.captured] >= 3) { tag = 'ganhe'; why = `${bestSan} capturava ${pn(bm.captured)} em ${bm.to}. Você jogou ${mv.san} e deixou passar.`; }
  if (!why && bm && bm.captured && !mv.captured) { tag = 'ganhe'; why = `${bestSan} capturava ${pn(bm.captured)} em ${bm.to} de graça. Você jogou ${mv.san} e deixou passar.`; }
  if (!why && rm && rm.captured && VAL[rm.captured] >= 3) tag = 'pendurou';
  if (!why && rm && rm.captured) why = `Depois de ${mv.san}, ele ganha ${pn(rm.captured)} em ${rm.to} com ${repSan}.`;
  if (!why && rm && rm.san.includes('+')) why = `Depois de ${mv.san}, ele dá xeque com ${repSan} e a posição dele melhora muito.`;
  if (!why) why = `${mv.san} deu a vantagem para ${who}${rep ? `: agora ele joga ${repSan}` : ''}. Antes de jogar, pergunte: o que ele ameaça?`;
  if (bm && bm.captured && (VAL[bm.captured] >= 3 || !mv.captured)) fix = `${bestSan} captura ${pn(bm.captured)} em ${bm.to}.`;
  else if (bm && hb.some(h => h.sq === bm.from)) fix = `${bestSan} tira ${pn(bm.piece)} de ${bm.from}, onde ${ART[bm.piece] === 'a' ? 'ela seria capturada' : 'ele seria capturado'}.`;
  else if (pre[0].mate !== null && pre[0].mate > 0) fix = `${bestSan} começa o mate.`;
  else fix = `${bestSan} era o lance mais forte. Sequência: ${pvSan(fen, pre[0].pv, 4).join(' ')}.`;
  const pz = { fen, side: me === 'w' ? 'white' : 'black', phase: PH(fen, k), played: mv.san, ok: [bestSan], best: bestSan, pv: pvSan(fen, pre[0].pv, 6), tag, opp: repSan || '', url: '', robo: true, why, fix, pa: [mv.from, mv.to], oa: rm ? [rm.from, rm.to] : null, ba: bm ? [bm.from, bm.to] : [mv.from, mv.to], hang };
  return { k, n: `${Math.floor(k / 2) + 1}.${k % 2 ? '..' : ''} ${mv.san}`, tag, why, fix, bestSan, pz, loss: x.loss, c: x.c };
}
function coachShow() {
  const c = R.cnt, tot = Object.values(c).reduce((a, b) => a + b, 0) || 1, acc = Math.round(100 * (c.best + c.good * .8 + c.inacc * .5 + c.mist * .2) / tot);
  const lv = R.bot === 'contra' && R.lvlTo !== R.lvlFrom ? `<span class="tag">Nível ${R.lvlFrom} → ${R.lvlTo}</span>` : '';
  const gr = [['best', '★', 'Ótimos'], ['good', '✓', 'Bons'], ['inacc', '?!', 'Imprecisões'], ['mist', '?', 'Erros'], ['blun', '??', 'Graves']];
  panel.innerHTML = `
    <div class="box rb-end ${R.res}"><b>${{ w: 'Vitória! 🎉', l: 'Derrota', d: 'Empate' }[R.res]}</b><p>${esc(R.msg)}</p><div class="tags"><span class="tag a">${BOTS[R.bot].icon} ${BOTS[R.bot].name}</span>${lv}<span class="tag">${R.sans.length} lances</span></div></div>
    <div class="box"><div class="rb-acc"><b>${acc}%</b><span>qualidade dos seus lances</span></div><div class="rb-gr">${gr.map(([k, s, l]) => `<div class="g-${k}"><b>${c[k]}</b><i>${s}</i><span>${l}</span></div>`).join('')}</div></div>
    <h3 class="sec">${R.moms.length ? `Os ${R.moms.length === 1 ? 'momento que decidiu' : R.moms.length + ' momentos que decidiram'}` : 'Coach'}</h3>
    ${R.moms.length ? R.moms.map((m, i) => `<div class="res x rb-mom"><b>${esc(m.n)} <span class="tag a">${TIPO[m.tag]}</span></b><p>${esc(m.why)}</p><p class="ok">✓ ${esc(m.fix)}</p><button data-m="${i}">Ver no tabuleiro</button></div>`).join('') : '<div class="box">Nenhum erro grande nesta partida. Muito bem! 👏</div>'}
    <div class="acts">${R.moms.length ? '<button class="btn p" id="rbTr">Treinar esses lances</button>' : ''}<button class="btn" id="rbAn">Analisar a partida</button><button class="btn ${R.moms.length ? '' : 'p'}" id="rbAg">Jogar de novo</button></div>
    ${R.moms.length ? '<p class="small">Esses lances também foram para a aba <b>Erros</b>, com a etiqueta Robô.</p>' : ''}`;
  panel.querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
    const m = R.moms[+b.dataset.m], p = m.pz; reset(p.fen, R.me === 'b'); const a = game.move(p.played); last = { from: a.from, to: a.to };
    arrows = [[p.ba[0], p.ba[1], 'var(--good)']].concat(p.oa ? [[p.oa[0], p.oa[1], 'var(--bad)']] : []); marks = p.hang ? { [p.hang]: 'hang' } : {}; draw();
    boardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  if ($('rbTr')) $('rbTr').onclick = () => { const list = R.moms.map(m => m.pz); puzzleStart(() => list); };
  $('rbAn').onclick = () => { A.start = null; A.moves = R.sans.slice(); A.i = A.moves.length; A.cache = {}; A.flipped = R.me === 'b'; A.editing = false; location.hash = '#analisar'; };
  $('rbAg').onclick = () => { R = null; roboSetup(); };
  game = R.g; flip = R.me === 'b'; sel = null; marks = {}; arrows = []; onMove = null;
  const h = R.g.history({ verbose: true }), lm = h[h.length - 1]; last = lm ? { from: lm.from, to: lm.to } : null; draw();
}

// ---------- Minha última partida: baixa do Lichess e revisa lance a lance ----------
// Se o Lichess já analisou a partida, usa a precisão, os erros e as avaliações dele. Se não, o Stockfish do app analisa aqui.
const UKEY = 'pendurou-ultima-' + LIUSER.toLowerCase();
let U = null, uBusy = false, uI = 0;
const wcp = l => l.mate != null ? (l.mate > 0 ? 1000 : -1000) : Math.max(-1000, Math.min(1000, l.cp));  // centésimos, limite de 1000 como o Lichess
const movAcc = d => Math.max(0, Math.min(100, 103.1668100711649 * Math.exp(-0.04354415386753951 * d) - 3.166924740191411 + 1));
function gameAcc(list) { if (!list.length) return null; const m = list.reduce((a, b) => a + b, 0) / list.length, h = list.length / list.reduce((a, b) => a + 1 / Math.max(b, 1), 0); return Math.round((m + h) / 2); }
// tipos de lance, do melhor para o pior
const UC = {
  book: ['Teoria', '📖', '#a88865'], best: ['Melhor', '★', '#22b07d'], exc: ['Excelente', '👍', '#5fb35f'], good: ['Bom', '✓', '#5fa3c9'],
  inacc: ['Imprecisão', '?!', '#e6b422'], mist: ['Erro', '?', '#ff8a3d'], blun: ['Erro grave', '??', '#e5483a'],
};
async function ultimaTab(force) {
  sb = null; sbBusy = false; onSq = null;
  if (!force && U && !uBusy) return ultimaShow();
  if (uBusy) return;
  reset(); onMove = null; draw();
  panel.innerHTML = '<div class="box">Buscando sua última partida no Lichess…</div>';
  let g;
  try {
    const r = await fetch(`https://lichess.org/api/games/user/${LIUSER}?max=1&evals=true&accuracy=true&opening=true&clocks=false`, { headers: { Accept: 'application/x-ndjson' } });
    if (!r.ok) throw r.status;
    g = JSON.parse((await r.text()).split('\n').find(l => l.trim()));
  } catch (e) {
    let old = null; try { old = JSON.parse(localStorage.getItem(UKEY) || 'null'); } catch (e2) {}
    if (old) { U = old; uI = U.sans.length; return ultimaShow('Sem internet agora: mostrando a última análise salva.'); }
    panel.innerHTML = '<div class="box">Não consegui falar com o Lichess. Confira a internet e tente de novo.</div><div class="acts"><button class="btn p" id="uAg">Tentar de novo</button></div>';
    $('uAg').onclick = () => ultimaTab(true); return;
  }
  if (!g) { panel.innerHTML = `<div class="box">Nenhuma partida encontrada no Lichess (${LIUSER}).</div>`; return; }
  let old = null; try { old = JSON.parse(localStorage.getItem(UKEY) || 'null'); } catch (e) {}
  if (!force && old && old.id === g.id && (old.src === 'li' || !g.analysis)) { U = old; uI = U.sans.length; return ultimaShow(); }
  uBusy = true;
  try { await ultimaBuild(g); } finally { uBusy = false; }
  try { localStorage.setItem(UKEY, JSON.stringify(U)); } catch (e) {}
  uI = U.sans.length;
  if (location.hash.startsWith('#ultima')) ultimaShow();
}
async function ultimaBuild(g) {
  const me = ((g.players.white.user || {}).id === LIUSER.toLowerCase()) ? 'w' : 'b', opc = me === 'w' ? 'black' : 'white', myc = me === 'w' ? 'white' : 'black';
  const sans = (g.moves || '').split(' ').filter(Boolean), c = new Chess(), fens = [c.fen()];
  for (const m of sans) { if (!c.move(m)) break; fens.push(c.fen()); }
  sans.length = fens.length - 1;
  const n = sans.length, ev = new Array(n + 1);  // avaliação de cada posição, do ponto de vista das brancas
  const end = f => { const x = new Chess(f); return x.in_checkmate() ? (x.turn() === 'w' ? { cp: null, mate: -0.5 } : { cp: null, mate: 0.5 }) : x.game_over() ? { cp: 0, mate: null } : null; };
  const an = [];  // linhas do Stockfish (do lado que joga)
  const src = g.analysis && g.analysis.length >= n - 1 ? 'li' : 'app';
  if (src === 'li') {
    ev[0] = { cp: 20, mate: null };
    for (let i = 1; i <= n; i++) { const a = g.analysis[i - 1] || {}; ev[i] = end(fens[i]) || (a.mate != null ? { cp: null, mate: a.mate } : { cp: a.eval || 0, mate: null }); }
  } else {
    panel.innerHTML = `<div class="box"><b>O Lichess ainda não analisou essa partida.</b><p class="small">O Stockfish do app está analisando agora, lance por lance.</p><div class="u-bar"><i id="uProg"></i></div></div>`;
    for (let i = 0; i <= n; i++) {
      const e = end(fens[i]);
      if (e) ev[i] = e;
      else { const info = await sfGo(fens[i], 12); const s = new Chess(fens[i]).turn() === 'w' ? 1 : -1; an[i] = info ? [info] : null; ev[i] = info ? (info.mate != null ? { cp: null, mate: info.mate * s } : { cp: info.cp * s, mate: null }) : { cp: 0, mate: null }; }
      const b = $('uProg'); if (b) b.style.width = Math.round(100 * (i + 1) / (n + 1)) + '%';
    }
  }
  // cada lance: quanto perdeu (em % de chance de ganhar), tipo e melhor lance
  const pov = (i, col) => { const v = wcp(ev[i]); return col === 'w' ? v : -v; };
  const book = (g.opening && g.opening.ply) || 0, plies = [], acc = { w: [], b: [] }, cnt = { w: {}, b: {} };
  for (let k = 0; k < n; k++) {
    const col = k % 2 ? 'b' : 'w', before = 100 * wp(pov(k, col)), after = 100 * wp(pov(k + 1, col)), d = Math.max(0, before - after);
    acc[col].push(movAcc(d));
    const mv = new Chess(fens[k]).move(sans[k]);
    let best = null;
    if (src === 'li' && g.analysis[k] && g.analysis[k].best) best = g.analysis[k].best;
    else if (an[k] && an[k][0] && an[k][0].pv.length) best = an[k][0].pv[0];
    const isBest = best && best === mv.from + mv.to + (mv.promotion || '');
    const j = src === 'li' ? (g.analysis[k] && g.analysis[k].judgment ? { Inaccuracy: 'inacc', Mistake: 'mist', Blunder: 'blun' }[g.analysis[k].judgment.name] : null)
      : (d >= 15 ? 'blun' : d >= 10 ? 'mist' : d >= 5 ? 'inacc' : null);
    const t = k < book && !j ? 'book' : j || (isBest || d < 1 || new Chess(fens[k + 1]).in_checkmate() ? 'best' : d < 2.5 ? 'exc' : 'good');
    cnt[col][t] = (cnt[col][t] || 0) + 1;
    plies.push({ t, d: Math.round(d * 10) / 10, best: best && !isBest ? sanOf(fens[k], best) : null, ba: best && !isBest ? [best.slice(0, 2), best.slice(2, 4)] : null });
  }
  const P = g.players, liAcc = c2 => P[c2].analysis && P[c2].analysis.accuracy != null ? P[c2].analysis.accuracy : null;
  const myAcc = src === 'li' && liAcc(myc) != null ? liAcc(myc) : gameAcc(acc[me]), opAcc = src === 'li' && liAcc(opc) != null ? liAcc(opc) : gameAcc(acc[me === 'w' ? 'b' : 'w']);
  // os erros que mais custaram (até 3): explicação em português simples
  const key = plies.map((p, k) => ({ k, ...p })).filter(x => (x.k % 2 ? 'b' : 'w') === me && (x.t === 'mist' || x.t === 'blun')).sort((a, b) => b.d - a.d).slice(0, 3).sort((a, b) => a.k - b.k);
  if (src === 'li' && key.length) panel.innerHTML = '<div class="box">Preparando a explicação dos seus erros…<div class="u-bar"><i style="width:40%"></i></div></div>';
  const moms = {};
  for (const x of key) {
    for (const i of [x.k, x.k + 1]) if (!an[i] && !end(fens[i])) { const info = await sfGo(fens[i], 14); an[i] = info ? [info] : null; }
    const pre = an[x.k]; if (!pre || !pre[0] || !pre[0].pv.length) continue;
    const mv = new Chess(fens[x.k]).move(sans[x.k]);
    const m = explain({ k: x.k, fen: fens[x.k], mv, pre, post: an[x.k + 1], loss: x.d / 100, c: x.t, me, who: 'ele' });
    const dt = new Date(g.createdAt || Date.now());
    Object.assign(m.pz, { url: 'https://lichess.org/' + g.id, robo: false, date: `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}` });
    moms[x.k] = { n: m.n, tag: m.tag, why: m.why, fix: m.fix, pz: m.pz };
  }
  const res = g.winner ? (g.winner === myc ? 'w' : 'l') : 'd';
  const why = { mate: 'xeque-mate', resign: 'desistência', outoftime: 'tempo', timeout: 'abandono', draw: 'acordo', stalemate: 'afogamento', repetition: 'repetição' }[g.status] || '';
  U = { id: g.id, src, me, res, why, sans, fens, ev: ev.map(wcp), plies, myAcc, opAcc, cnt, moms, opName: (P[opc].user || {}).name || 'Adversário', opR: P[opc].rating,
    myR: P[myc].rating, myD: P[myc].ratingDiff, opening: (g.opening || {}).name || '', t: Math.round((g.lastMoveAt || g.createdAt) / 1000) };
}
const UTIP = {
  pendurou: ['Antes de cada lance: ele captura de graça?', 'Olhe a casa para onde a peça vai e as peças que ficaram para trás. Se alguma ficou sem defesa, mude o lance.'],
  ganhe: ['Ele deixou peça de graça? Pegue!', 'Antes de jogar, olhe todas as capturas que você tem. Às vezes o adversário deixa peça ou peão sem defesa.'],
  mate: ['Procure xeques primeiro', 'Antes de jogar, olhe todos os seus xeques. Às vezes um deles é mate.'],
  mateado: ['Cuidado com o seu rei', 'Antes de jogar, pergunte: ele tem algum xeque perigoso? Deixe uma saída para o rei.'],
  tatica: ['Olhe a resposta dele', 'Antes de jogar, pergunte: "o que ele faz depois disso?". Procure garfos e ataques duplos.'],
};
const mvName = k => `${Math.floor(k / 2) + 1}.${k % 2 ? '..' : ''} ${U.sans[k]}`;
// frase curta de cada lance
function uSay(k) {
  const p = U.plies[k], mine = (k % 2 ? 'b' : 'w') === U.me, after = new Chess(U.fens[k + 1]);
  if (after.in_checkmate()) return mine ? 'Xeque-mate! Você ganhou. 🎉' : 'Xeque-mate. Ele ganhou.';
  const m = U.moms[k];
  const bst = p.best ? ` O melhor era ${p.best}.` : '';
  if (m && !/deu a vantagem/.test(m.why)) return m.why + bst;  // explicação concreta (peça pendurada, garfo, mate…)
  switch (p.t) {
    case 'book': return 'Lance de teoria: é o que os bons jogadores jogam aqui.';
    case 'best': return mine ? 'O melhor lance da posição.' : 'Ele achou o melhor lance.';
    case 'exc': return 'Excelente: quase tão bom quanto o melhor.';
    case 'good': return `Bom lance.${bst}`;
    case 'inacc': return `Imprecisão: não perde nada grande, mas tinha coisa melhor.${bst}`;
    case 'mist': return mine ? `Erro: deu vantagem para ele.${bst}` : `Erro dele: agora a vantagem é sua.${bst}`;
    case 'blun': return mine ? `Erro grave: perdeu muita vantagem.${bst}` : `Erro grave dele! Ache o castigo no próximo lance.${bst}`;
  }
  return '';
}
// gráfico de vantagem: branco em cima, preto embaixo; toque para ir ao lance
function uGraph() {
  const v = U.ev, n = v.length - 1, W = 340, H = 76, X = i => (i / Math.max(1, n)) * W, Y = c => H * (1 - wp(c));
  const line = v.map((c, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(c).toFixed(1)}`).join('');
  const dots = U.plies.map((p, k) => (p.t === 'mist' || p.t === 'blun') ? `<circle cx="${X(k + 1)}" cy="${Y(v[k + 1])}" r="${(k % 2 ? 'b' : 'w') === U.me ? 5 : 3.5}" fill="${UC[p.t][2]}" stroke="#fff" stroke-width="1.5"/>` : '').join('');
  return `<svg class="u-gph" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" id="uGph" aria-label="Quem estava ganhando em cada lance">
    <rect width="${W}" height="${H}" fill="#2b3448"/><path d="${line}L${W},${H}L0,${H}Z" fill="#f4f6fa"/>
    <line x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}" stroke="#9aa6bd" stroke-dasharray="3 3" stroke-width="1"/>${dots}
    <line id="uCur" x1="${X(uI)}" x2="${X(uI)}" y1="0" y2="${H}" stroke="var(--acc)" stroke-width="2.5"/></svg>`;
}
function uGo(i, anim) {
  const n = U.sans.length; uI = Math.max(0, Math.min(n, i));
  const k = uI - 1;
  if (k >= 0 && anim) { reset(U.fens[k], U.me === 'b'); play(U.sans[k]); }
  else { reset(U.fens[uI], U.me === 'b'); if (k >= 0) { const m = new Chess(U.fens[k]).move(U.sans[k]); last = { from: m.from, to: m.to }; } }
  onMove = null;
  const box = $('uNow');
  if (k < 0) { box.innerHTML = `<div class="u-mv"><span class="u-b" style="background:var(--soft);color:var(--ink)">▶</span><div><b>Posição inicial</b><p>Toque em ▶ para ver lance por lance, ou num erro abaixo para pular direto.</p></div></div>`; }
  else {
    const p = U.plies[k], [nm, sym, col] = UC[p.t], mine = (k % 2 ? 'b' : 'w') === U.me, m = new Chess(U.fens[k]).move(U.sans[k]);
    badge = [m.to, sym, col];
    if (p.ba && p.t !== 'book' && p.t !== 'best') arrows = [[p.ba[0], p.ba[1], 'var(--good)']];
    box.innerHTML = `<div class="u-mv"><span class="u-b" style="background:${col}">${sym}</span><div><b>${esc(mvName(k))} <em style="color:${col}">${nm}</em> <small>${mine ? 'você' : 'ele'}</small></b><p>${esc(uSay(k))}</p></div></div>`;
  }
  draw();
  const cur = $('uCur'); if (cur) { const x = (uI / Math.max(1, n)) * 340; cur.setAttribute('x1', x); cur.setAttribute('x2', x); }
  $('uPrev').disabled = uI === 0; $('uNext').disabled = uI === n;
}
function ultimaShow(note) {
  const u = U, me = u.me, op = me === 'w' ? 'b' : 'w';
  const tags = Object.values(u.moms).map(m => m.tag).reduce((a, t) => (a[t] = (a[t] || 0) + 1, a), {}), top = Object.keys(tags).sort((a, b) => tags[b] - tags[a])[0];
  const tip = top ? UTIP[top] : ['Partida limpa!', 'Nenhum erro grande. Continue pensando antes de cada lance.'];
  const d = new Date(u.t * 1000).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const errs = u.plies.map((p, k) => ({ k, ...p })).filter(x => (x.k % 2 ? 'b' : 'w') === me && (x.t === 'mist' || x.t === 'blun' || x.t === 'inacc'));
  const opErr = u.plies.map((p, k) => ({ k, ...p })).filter(x => (x.k % 2 ? 'b' : 'w') === op && (x.t === 'mist' || x.t === 'blun'));
  const chip = x => `<button class="u-chip" data-k="${x.k}" style="--c:${UC[x.t][2]}"><i>${UC[x.t][1]}</i>${esc(mvName(x.k))}</button>`;
  panel.innerHTML = `
    ${note ? `<p class="small">${esc(note)}</p>` : ''}
    <div class="box u-rev"><div id="uNow"></div>
      <div class="nav4 u-nav"><button class="btn" id="uFirst" aria-label="Início">⏮</button><button class="btn" id="uPrev" aria-label="Lance anterior">◀</button><button class="btn p" id="uNext" aria-label="Próximo lance">▶</button><button class="btn" id="uLast" aria-label="Fim">⏭</button></div>
      ${uGraph()}</div>
    <div class="box u-head ${u.res}"><b>${{ w: 'Vitória! 🎉', l: 'Derrota', d: 'Empate' }[u.res]}${u.why ? ' por ' + esc(u.why) : ''}</b>
      <span class="small">De ${me === 'w' ? 'brancas' : 'pretas'} contra ${esc(u.opName)} (${u.opR || '?'}) · ${d}${u.opening ? ' · ' + esc(u.opening) : ''}${u.myR ? ` · nota ${u.myR + (u.myD || 0)} (${u.myD >= 0 ? '+' : ''}${u.myD || 0})` : ''}</span>
      <div class="u-tbl">
        <div class="u-row u-th"><span></span><b>Você</b><b>${esc(u.opName)}</b></div>
        <div class="u-row u-acc2"><span>Precisão</span><b class="me">${u.myAcc ?? '–'}</b><b>${u.opAcc ?? '–'}</b></div>
        ${Object.entries(UC).map(([t, [nm, sym, col]]) => `<div class="u-row"><span><i style="background:${col}">${sym}</i>${nm}</span><b style="color:${(u.cnt[me][t] || 0) ? col : 'var(--mute)'}">${u.cnt[me][t] || 0}</b><b style="color:${(u.cnt[op][t] || 0) ? col : 'var(--mute)'}">${u.cnt[op][t] || 0}</b></div>`).join('')}
      </div>
      <span class="small">${u.src === 'li' ? 'Precisão e erros da análise do próprio Lichess.' : 'O Lichess não tinha analisado: números calculados pelo app.'}</span></div>
    ${errs.length ? `<h3 class="sec">Seus erros: toque para ver</h3><div class="u-chips">${errs.map(chip).join('')}</div>` : '<div class="box">Nenhum erro seu nesta partida. Muito bem! 👏</div>'}
    ${opErr.length ? `<h3 class="sec">Erros dele</h3><div class="u-chips">${opErr.map(chip).join('')}</div>` : ''}
    <div class="u-tip"><b>💡 ${esc(tip[0])}</b>${esc(tip[1])}</div>
    <div class="acts">${Object.keys(u.moms).length ? '<button class="btn p" id="uTr">Treinar meus erros</button>' : ''}<button class="btn" id="uAn">Analisar</button><button class="btn" id="uRe">Atualizar</button></div>`;
  const top0 = () => trainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
  $('uFirst').onclick = () => uGo(0); $('uPrev').onclick = () => uGo(uI - 1); $('uNext').onclick = () => uGo(uI + 1, true); $('uLast').onclick = () => uGo(U.sans.length);
  panel.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { uGo(+b.dataset.k + 1, true); top0(); });
  const gph = $('uGph'); gph.onclick = e => { const r = gph.getBoundingClientRect(); uGo(Math.round((e.clientX - r.left) / r.width * U.sans.length)); };
  if ($('uTr')) $('uTr').onclick = () => { const list = Object.entries(u.moms).map(([k, m]) => Object.assign({}, m.pz, { id: 'u' + u.id + '_' + k })); puzzleStart(() => list); top0(); };
  $('uAn').onclick = () => { A.start = null; A.moves = u.sans.slice(); A.i = uI; A.cache = {}; A.flipped = me === 'b'; A.editing = false; location.hash = '#analisar'; };
  $('uRe').onclick = () => ultimaTab(true);
  // começa no erro que mais custou; sem erro, no fim da partida
  const worst = errs.filter(x => x.t !== 'inacc').sort((a, b) => b.d - a.d)[0];
  uGo(worst ? worst.k + 1 : U.sans.length);
}

// para os testes automáticos
window.__rb = { get R() { return R; }, get game() { return game; }, get my() { return R && !R.over && onMove === roboMove && game.turn() === R.me; }, roboMove, robo, PUZ };
// ---------- abas ----------
const trainer = $('trainer');
function route() {
  let [t, sub] = location.hash.slice(1).split('/'); if (!$('tab-' + t)) t = 'inicio';
  const ORD = ['inicio', 'ultima', 'aberturas', 'erros', 'finais', 'robo', 'analisar'], prev = document.body.dataset.tab;
  const dir = prev && prev !== t ? (ORD.indexOf(t) > ORD.indexOf(prev) ? 'fromR' : 'fromL') : prev === t && sub ? 'fromR' : '';
  document.body.dataset.tab = t;
  document.querySelectorAll('section.tab').forEach(s => { const on = s.id === 'tab-' + t; s.classList.toggle('on', on); s.classList.remove('fromR', 'fromL'); if (on && dir) { void s.offsetWidth; s.classList.add(dir); } });
  $('sheet').hidden = true;
  document.querySelectorAll('#nav a').forEach(a => a.dataset.t === (t === 'ultima' ? 'inicio' : t) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  sb = null; sbBusy = false; onSq = null; clearTimeout(timer); scrollTo(0, 0);
  if (t !== 'analisar') sfStopLive();
  if (t === 'analisar') return anTab();
  if (t === 'robo') return roboTab();
  if (t === 'ultima') { $('slotU').appendChild(trainer); trainer.hidden = false; return ultimaTab(); }
  if (t === 'aberturas') { if (sub === 'revisao') startReview(); else if (sub && opById[sub]) opView(sub); else libView(); return; }
  if (t === 'erros') { $('slotE').appendChild(trainer); trainer.hidden = false; return errosTab(); }
  if (t === 'finais') { $('slotF').appendChild(trainer); trainer.hidden = false; return finaisTab(); }
  trainer.hidden = true; inicio();
}
addEventListener('hashchange', route);
// ---------- Jogo limpo: enquanto o Lucas joga no Lichess, só a tela de início fica aberta ----------
let jogando = false, jogoTimer = null;
function lockShow() {
  const t = document.body.dataset.tab, on = jogando && t !== 'inicio';
  $('lock').hidden = !on; document.body.classList.toggle('locked', on);
  if (on) { sfStopLive(); clearTimeout(timer); }
}
async function checkJogo() {
  clearTimeout(jogoTimer);
  if (document.hidden) return;
  try {
    const r = await fetch(`https://lichess.org/api/users/status?ids=${LIUSER}&withGameIds=true`, { cache: 'no-store' });
    if (r.ok) { const was = jogando; jogando = !!((await r.json())[0] || {}).playing; lockShow(); if (was && !jogando && document.body.dataset.tab !== 'inicio') route(); }
  } catch (e) {}
  jogoTimer = setTimeout(checkJogo, jogando ? 10000 : 30000);
}
addEventListener('hashchange', () => { lockShow(); checkJogo(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkJogo(); });
$('lockBack').onclick = () => { location.hash = '#inicio'; };
$('danger').checked = !!save.danger;
$('danger').onchange = e => { save.danger = e.target.checked; store(); draw(); };
route();
checkJogo();
}
