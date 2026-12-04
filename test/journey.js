const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { try { if (!localStorage.getItem('vela-lang')) localStorage.setItem('vela-lang', 'fr'); } catch (e) {} }); await p.goto('file:///home/user/hris/dist/index.html'); await p.waitForTimeout(3600);
  const nav = async (re) => p.evaluate((r) => { const b = [...document.querySelectorAll('.nav-item, .bottom-nav button')].find(x => new RegExp(r).test(x.textContent) && x.offsetParent); b && b.click(); }, re);
  await p.evaluate(() => { if (!document.querySelector('.demo-sub')) document.querySelector('.demo-menu > .nav-item')?.click(); }); await p.waitForTimeout(100); await nav('Parcours'); await p.waitForTimeout(300);
  await p.screenshot({ path: 'test/rep/j-0.png', fullPage: true });
  const steps = await p.locator('.jn-step').count(); console.log('steps', steps);
  for (let i = 2; i < steps; i++) {
    await p.click(`.jn-step >> nth=${i}`); await p.waitForTimeout(100);
    const play = p.locator('button:has-text("Jouer cette étape")'); if (await play.count()) { await play.click(); await p.waitForTimeout(200); }
    for (let k = 0; k < 5; k++) {
      await p.click(`.jn-lens .tab >> nth=${k}`); await p.waitForTimeout(80);
      // cliquer les boutons primaires du widget
      for (let n = 0; n < 4; n++) { const btn = p.locator('.jn-w .btn.primary').first(); if (!(await btn.count())) break; await btn.click().catch(() => {}); await p.waitForTimeout(80); }
    }
    if ([5, 8, 9, 13, 14, 17].includes(i)) await p.screenshot({ path: `test/rep/j-${i}.png`, fullPage: true });
  }
  console.log('me', await p.locator('.jn-me').textContent());
  // profil RH
  await p.selectOption('.rolepick select', 'hrbp'); await p.waitForTimeout(200);
  await p.evaluate(() => {}); 
  console.log('errs', errs); await b.close();
})();
