const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const [name, vp] of [['d', { width: 1440, height: 900 }], ['m', { width: 390, height: 844 }]]) {
    const p = await b.newPage({ viewport: vp });
    p.on('pageerror', e => errs.push(name + ': ' + e.message));
    await p.addInitScript(() => { try { if (!localStorage.getItem('vela-lang')) localStorage.setItem('vela-lang', 'fr'); } catch (e) {} }); await p.goto('file:///home/user/hris/dist/index.html'); await p.waitForTimeout(2500);
    await p.selectOption('.rolepick select', 'manager'); await p.waitForTimeout(200);
    await p.evaluate(() => { const b = [...document.querySelectorAll('.nav-item, .bottom-nav button')].find(x => /quipe/.test(x.textContent) && x.offsetParent); b.click(); }); await p.waitForTimeout(300);
    await p.click('.tab:has-text("Objectifs")'); await p.waitForTimeout(300);
    await p.screenshot({ path: `test/rep/o-${name}-glance.png`, fullPage: true });
    await p.click('.ob-k >> nth=1 >> .ob-face >> nth=0'); await p.waitForTimeout(400);
    await p.locator('.ob-p.open input[type=range]').first().fill('70').catch(() => {});
    await p.click('.ob-p.open .chip >> nth=0'); await p.waitForTimeout(200); await p.click('.modal button[aria-label="Fermer"]').catch(() => {}); await p.waitForTimeout(200); await p.click('.modal button[aria-label="Fermer"]').catch(() => {}); await p.waitForTimeout(200);
    await p.click('.ob-p.open button:has-text("Commenter") >> nth=0'); await p.fill('.ob-p.open input[placeholder="Ton commentaire"]', 'On en parle jeudi.'); await p.click('.ob-p.open button:has-text("Publier")');
    await p.click('.ob-p.open button:has-text("Demander un feedback") >> nth=0'); await p.waitForTimeout(200); await p.click('.modal .person-l >> nth=0'); await p.waitForTimeout(200);
    await p.screenshot({ path: `test/rep/o-${name}-edit.png`, fullPage: true });
    console.log(name, 'w', await p.evaluate(() => document.documentElement.scrollWidth));
    await p.selectOption('.rolepick select', 'hrbp'); await p.waitForTimeout(200);
    await p.evaluate(() => { const b = [...document.querySelectorAll('.nav-item, .bottom-nav button')].find(x => /rimètre/.test(x.textContent) && x.offsetParent); b.click(); }); await p.waitForTimeout(300);
    await p.click('.tab:has-text("Objectifs")'); await p.waitForTimeout(300);
    await p.screenshot({ path: `test/rep/o-${name}-hrbp.png`, fullPage: true });
    await p.close();
  }
  console.log('errs', errs); await b.close();
})();
