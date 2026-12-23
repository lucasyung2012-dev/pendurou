// Teste rápido: abre o app no tamanho de celular, passa por todas as abas e confere o Stockfish.
// Uso: node tests/smoke.js   (precisa do Playwright; sobe um servidor local sozinho)
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const PORT = 8765, APP = path.join(__dirname, '..', 'app');
const TABS = ['inicio', 'ultima', 'aberturas', 'erros', 'robo', 'analisar', 'finais'];
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: APP, stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const fails = [];
  const b = await chromium.launch();
  try {
    // o Lichess recusa o navegador 'headless': usamos o de um iPhone
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
    p.on('pageerror', e => fails.push('erro de JS: ' + e.message));
    await p.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
    for (const t of TABS) {
      await p.evaluate(h => { location.hash = h; }, t);
      await p.waitForTimeout(t === 'robo' || t === 'analisar' ? 2500 : t === 'ultima' ? 4000 : 700);
      const s = await p.evaluate(id => { const e = document.getElementById('tab-' + id); return e ? { on: e.classList.contains('on'), txt: e.innerText.trim().length, w: document.documentElement.scrollWidth } : null; }, t);
      if (!s) fails.push(`aba ${t}: não existe`);
      else if (!s.on) fails.push(`aba ${t}: não abriu`);
      else if (s.txt < 20) fails.push(`aba ${t}: vazia`);
      else if (s.w > 400) fails.push(`aba ${t}: passa da largura do celular (${s.w}px)`);
      console.log((s && s.on && s.txt >= 20 ? 'ok   ' : 'FALHA') + ' aba ' + t);
    }
    const best = await p.evaluate(() => new Promise(res => {
      const w = new Worker('stockfish.js'); const to = setTimeout(() => res(null), 20000);
      w.onmessage = e => { const m = String(e.data); if (m.startsWith('bestmove')) { clearTimeout(to); res(m); w.terminate(); } };
      w.postMessage('uci'); w.postMessage('position startpos moves e2e4'); w.postMessage('go depth 10');
    }));
    if (!best) fails.push('Stockfish não respondeu'); console.log((best ? 'ok    Stockfish: ' + best : 'FALHA Stockfish'));
  } finally { await b.close(); srv.kill(); }
  if (fails.length) { console.log('\n' + fails.join('\n')); process.exit(1); }
  console.log('\nTudo certo.');
})();
