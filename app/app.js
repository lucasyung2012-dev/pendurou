{
const KEY = 'treino-xadrez-v1';
let save = {};
try { save = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
for (const k of ['lines', 'puz', 'ends', 'real', 'learn']) save[k] = save[k] || {};
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };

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
  document.querySelectorAll('.ghost').forEach(g => g.remove());
  boardEl.innerHTML = h; drawArrows(); strip(); runAnim();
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
let anim = null;
function play(m) { const r = game.move(m); if (r) { last = { from: r.from, to: r.to }; anim = { from: r.from, to: r.to, p: r.color + (r.promotion || r.piece) }; } return r; }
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
  boardEl.parentNode.appendChild(g);
  requestAnimationFrame(() => requestAnimationFrame(() => { g.style.transform = `translate(${(x2 - x1)}%, ${(y2 - y1)}%)`; }));
  const done = () => { g.remove(); if (to.isConnected) to.style.backgroundImage = bg; };
  g.addEventListener('transitionend', done, { once: true }); setTimeout(done, 400);
}
const sqOf = (fen, san) => new Chess(fen).move(san);
function reset(fen, asBlack) { game = fen ? new Chess(fen) : new Chess(); flip = asBlack; sel = null; last = null; marks = {}; arrows = []; anim = null; }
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
  const list = OPEN.filter(o => o.side === libSide);
  const focus = list.filter(isFocus).sort((a, b) => b.errs - a.errs);
  const played = list.filter(o => !isFocus(o) && opRec(o).n).sort((a, b) => opRec(b).n - opRec(a).n);
  const fresh = list.filter(o => !opRec(o).n);
  let i = 0; const grid = a => `<div class="opg">${a.map(o => opCard(o, i++)).join('')}</div>`;
  $('libBody').innerHTML =
    (focus.length ? `<h3 class="sec"><span class="sdot r"></span>Foco: onde você mais erra</h3>${grid(focus)}` : '') +
    (played.length ? `<h3 class="sec"><span class="sdot g"></span>Você também joga</h3>${grid(played)}` : '') +
    (fresh.length ? `<h3 class="sec"><span class="sdot b"></span>Para aprender</h3>${grid(fresh)}` : '');
}
function opView(id) {
  if (!op || op.id !== id) omode = 'learn';
  op = opById[id]; libSide = op.side;
  $('lib').hidden = true; $('opv').hidden = false;
  const { n, v } = opRec(op), nl = LINE_OP.filter(x => x === op.id).length, ne = opErrs(op).length;
  $('opHead').innerHTML = `${mini(op.icon, op.side === 'b')}<div><span class="tag">${op.side === 'w' ? 'Você de brancas' : 'Você de pretas'}</span><h2>${esc(op.name)}</h2>
    <p>${n ? `Você fez <b style="color:${colr(v)}">${v}%</b> em ${n} jogos${ne ? ` · <b>${ne}</b> erros seus aqui` : ''}` : 'Você ainda não jogou esta abertura.'}</p></div>`;
  const modes = [['learn', 'Aprender'], ['train', 'Treinar']];
  if (nl) modes.push(['lines', `Linhas (${nl})`]);
  if (ne) modes.push(['err', `Erros (${ne})`]);
  if (!modes.some(m => m[0] === omode)) omode = 'learn';
  $('opSeg').innerHTML = segHtml(modes, omode, 'o');
  $('opSeg').querySelectorAll('[data-o]').forEach(b => b.onclick = () => { omode = b.dataset.o; opView(op.id); });
  $('opHint').textContent = { learn: 'Ramo por ramo: se ele jogar isto, você joga aquilo.', train: 'Jogue de memória. Ele joga o que a sua faixa joga de verdade.', lines: 'Linhas com explicação em cada lance.', err: 'Posições das suas partidas onde você errou.' }[omode];
  $('opTip').hidden = !op.tip; $('opTip').innerHTML = op.tip ? `<b>Dica</b> ${esc(op.tip)}` : '';
  $('slotO').appendChild(trainer); trainer.hidden = false; sb = null; sbBusy = false;
  if (omode === 'learn') learnStart(); else if (omode === 'train') trainStart(); else if (omode === 'lines') linesStart();
  else puzzleStart(() => opErrs(op));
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
  }
  panel.innerHTML = `${lnote ? `<div class="note">${lnote}</div>` : ''}<div class="box lrn">${body}</div>
    <div class="acts"><button class="btn" id="lbk" ${lp.length ? '' : 'disabled'}>◀ Voltar</button><button class="btn" id="lrs">Recomeçar</button><button class="btn w" id="wi">E se…?</button></div>
    <div class="moves" id="mv">${moveList(op.pre.concat(lp), op.pre.length)}</div>`;
  lnote = '';
  if ($('lgo')) $('lgo').onclick = () => learnPlay(N.m);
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
    shake(); status(`${esc(r.san)} não é o lance desta linha.`, `Aqui você joga ${esc(N.m)}. Para testar ${esc(r.san)}, use E se…?`, 'no');
  } else if (N && N.c.some(([s]) => clean(s) === clean(r.san))) learnPlay(r.san);
  else if (N) { shake(); lnote = `${esc(r.san)} quase ninguém joga aqui. Para ver o que acontece, use <b>E se…?</b>`; learnShow(); }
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
    terrs++; shake();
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

// Linhas explicadas
let L = null, idx = 0, li = 0, learnArrow = true, errs = 0;
function linesStart() {
  const mine = LINES.map((l, i) => i).filter(i => LINE_OP[i] === op.id);
  if (!mine.includes(li)) li = mine[0];
  panel.innerHTML = `<div class="chips wrapr">${mine.map(i => `<button class="chip" data-l="${i}" aria-pressed="${i === li}"><b>${esc(LINES[i].name.replace(/\s*\(.*?\)\s*/g, ' ').trim())}</b>${save.lines[i] ? '<small>✓ feita</small>' : ''}</button>`).join('')}</div>
    <div class="box"><div class="status" id="st"></div></div>
    <label class="toggle"><input type="checkbox" id="learn" ${learnArrow ? 'checked' : ''}> Mostrar o lance certo</label>
    <div class="acts"><button class="btn w" id="wi">E se…?</button><button class="btn p" id="rs">Recomeçar</button></div><div class="moves" id="mv"></div>`;
  $('wi').onclick = () => whatIf(null, op.side);
  panel.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { li = +b.dataset.l; linesStart(); });
  $('learn').onchange = e => { learnArrow = e.target.checked; lineGo(); };
  $('rs').onclick = lineGo; lineGo();
}
function lineGo() { L = LINES[li]; idx = 0; errs = 0; reset(null, L.side === 'b'); onMove = lineMove; status('Sua vez', learnArrow ? 'A seta mostra o lance.' : 'Jogue de memória.', 'me'); lineStep(); }
const lineMoves = () => L.moves.map((m, i) => (i % 2 ? '' : `${i / 2 + 1}. `) + (i < idx ? `<b>${esc(m)}</b>` : i === idx ? '<b>…</b>' : '')).join(' ');
function lineStep() {
  marks = {}; arrows = [];
  $('mv').innerHTML = lineMoves();
  if (idx >= L.moves.length) {
    draw(); if (!learnArrow && !errs) { save.lines[li] = 1; store(); }
    return status(errs ? `Linha completa · ${errs} erro(s)` : 'Linha completa!', learnArrow ? 'Agora desligue "Mostrar o lance certo" e jogue de memória.' : '', errs ? '' : 'ok');
  }
  if (game.turn() !== L.side) { draw(); later(() => { play(L.moves[idx]); lineNote(idx); idx++; lineStep(); }, 450); return; }
  if (learnArrow) { const m = sqOf(game.fen(), L.moves[idx]); arrows = [[m.from, m.to, 'var(--good)']]; }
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
  $('tg').innerHTML = `<span class="tag a">${TIPO[P.tag]}</span><span class="tag">${FASE[P.phase]}</span>${OPZ[P.url] ? `<span class="tag">${esc(opName(OPZ[P.url]))}</span>` : ''}<span class="tag">${d}/${mo}/${y}</span>`;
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
const R_NOW = RATING[RATING.length - 1], R_MAX = RATING.reduce((a, b) => b[1] > a[1] ? b : a);
const dfmt = (t, y) => { const d = new Date(t * 1000); return d.toLocaleDateString('pt-BR', y ? { day: '2-digit', month: '2-digit', year: '2-digit' } : { day: '2-digit', month: '2-digit' }); };
let rRange = 90;
function chart() {
  const box = $('chart'); if (!box || !box.clientWidth) return;
  const t1 = R_NOW[0], from = rRange ? t1 - rRange * 86400 : 0;
  let pts = RATING.filter(p => p[0] >= from); if (pts.length < 2) pts = RATING.slice(-2);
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
  const top = pts.reduce((a, b) => b[1] > a[1] ? b : a), lx = X(top[0]);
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
    tip.hidden = false; tip.innerHTML = `<b>${p[1]}</b> · ${dfmt(p[0], true)}<br><span>${{ w: 'vitória', l: 'derrota', d: 'empate' }[p[2]]}</span>`;
    tip.style.left = Math.min(Math.max(x - 60, 0), W - 124) + 'px'; tip.style.top = Math.max(y - 62, 0) + 'px';
  };
  const hide = () => { tip.hidden = true; cx.style.display = 'none'; cd.style.display = 'none'; };
  hit.addEventListener('pointermove', show); hit.addEventListener('pointerdown', show); hit.addEventListener('pointerleave', hide);
  // números do período
  const first = pts[0][1], d = R_NOW[1] - first, rs = pts.reduce((a, p) => (a[p[2]]++, a), { w: 0, l: 0, d: 0 });
  $('rStats').innerHTML = `<div><b>${R_NOW[1]}</b><span>hoje</span></div>
    <div><b style="color:${d >= 0 ? 'var(--good)' : 'var(--bad)'}">${d >= 0 ? '+' : ''}${d}</b><span>no período</span></div>
    <div><b>${R_MAX[1]}</b><span>recorde · ${dfmt(R_MAX[0], true)}</span></div>
    <div><b>${rs.w}<i>V</i> ${rs.l}<i>D</i></b><span>${pts.length} partidas</span></div>`;
}
function inicio() {
  $('rSeg').innerHTML = segHtml([['30', '1 mês'], ['90', '3 meses'], ['365', '1 ano'], ['0', 'Tudo']], String(rRange), 'r');
  $('rSeg').querySelectorAll('[data-r]').forEach(b => b.onclick = () => { rRange = +b.dataset.r; inicio(); });
  chart();
  const focus = OPEN.filter(isFocus).sort((a, b) => b.errs - a.errs).slice(0, 4);
  $('focusOps').innerHTML = focus.map((o, i) => opCard(o, i)).join('');
}
addEventListener('resize', () => { if (location.hash.slice(1) === 'inicio' || !location.hash) chart(); });
$('rPill').textContent = R_NOW[1];

// ---------- abas ----------
const trainer = $('trainer');
function route() {
  let [t, sub] = location.hash.slice(1).split('/'); if (!$('tab-' + t)) t = 'inicio';
  document.querySelectorAll('section.tab').forEach(s => s.classList.toggle('on', s.id === 'tab-' + t));
  document.querySelectorAll('#nav a').forEach(a => a.dataset.t === t ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  sb = null; sbBusy = false; clearTimeout(timer); scrollTo(0, 0);
  if (t === 'aberturas') { if (sub && opById[sub]) opView(sub); else libView(); return; }
  if (t === 'erros') { $('slotE').appendChild(trainer); trainer.hidden = false; return errosTab(); }
  if (t === 'finais') { $('slotF').appendChild(trainer); trainer.hidden = false; return finaisTab(); }
  trainer.hidden = true; inicio();
}
addEventListener('hashchange', route);
$('danger').checked = !!save.danger;
$('danger').onchange = e => { save.danger = e.target.checked; store(); draw(); };
route();
}
