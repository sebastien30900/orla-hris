// Talent review avec Leïla dans la population (parcours joué jusqu'à la promotion).
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('vela-lang', 'fr'); } catch (e) {} });
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html')); await p.waitForTimeout(1500);
  const nav = async (re) => p.evaluate((r) => { const b = [...document.querySelectorAll('.nav-item')].find(x => new RegExp(r).test(x.textContent) && x.offsetParent); b && b.click(); }, re);
  await p.evaluate(() => { if (!document.querySelector('.demo-sub')) document.querySelector('.demo-more')?.click(); }); await p.waitForTimeout(100); await nav('Parcours'); await p.waitForTimeout(300);
  await p.click('.jn-step >> nth=11'); await p.waitForTimeout(150);
  const play = p.locator('button:has-text("Jouer cette étape")'); if (await play.count()) { await play.click(); await p.waitForTimeout(300); }
  await p.evaluate(() => { const s = document.querySelector('.rolepick select'); s.value = 'hrbp'; s.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(300);
  const say = async (q) => { const n = await p.locator('.ai .msg.bot').count(); await p.fill('#vela-input', q); await p.keyboard.press('Enter'); for (let k = 0; k < 100 && (await p.locator('.ai .msg.bot').count()) === n; k++) await p.waitForTimeout(50); await p.waitForTimeout(200); return (await p.locator('.ai .msg.bot').last().textContent()) || ''; };
  console.log(await say('Lance une talent review sur le département Produit'));
  await p.locator('.ai .confirm').last().locator('.btn.primary').click(); await p.waitForTimeout(300);
  console.log(await say('Démarre la séance'));
  for (let i = 0; i < 8; i++) { const n = await p.locator('.tr-op-id h2').textContent().catch(() => ''); if (/Leïla/.test(n)) { console.log('Leïla trouvée'); await p.screenshot({ path: path.join(__dirname, 'v16', 'tr-leila-pc-fr.png') }); break; } await say('Suivant'); }
  console.log(errs.length ? 'Erreurs JS : ' + errs.join(' | ') : 'Aucune erreur JS'); await b.close();
})();
