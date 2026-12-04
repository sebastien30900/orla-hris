const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const [name, vp] of [['d', { width: 1440, height: 900 }], ['m', { width: 390, height: 844 }]]) {
    const p = await b.newPage({ viewport: vp });
    p.on('pageerror', e => errs.push(name + ': ' + e.message));
    await p.addInitScript(() => { try { if (!localStorage.getItem('vela-lang')) localStorage.setItem('vela-lang', 'fr'); } catch (e) {} }); await p.goto('file:///home/user/hris/dist/index.html'); await p.waitForTimeout(3600);
    await p.selectOption('.rolepick select', 'manager'); await p.waitForTimeout(300);
    await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /^.?Mon équipe/.test(x.textContent.trim()) && (x.classList.contains('nav-item') || x.closest('.bottom-nav'))); b && b.click(); });
    await p.waitForTimeout(400);
    await p.screenshot({ path: `test/rep/t-${name}-direct.png`, fullPage: true });
    await p.click('.seg button:has-text("Toute ma ligne")'); await p.waitForTimeout(300);
    await p.click('.appr .btn.primary >> nth=0');
    await p.screenshot({ path: `test/rep/t-${name}-all.png`, fullPage: true });
    console.log(name, await p.evaluate(() => document.documentElement.scrollWidth));
    await p.click('button:has-text("Voir le planning")'); await p.waitForTimeout(300);
    await p.screenshot({ path: `test/rep/t-${name}-plan.png` });
    await p.click('.modal .modal-f button'); await p.waitForTimeout(200);
    await p.click('.oc-main:has-text("Léa Fontaine")'); await p.waitForTimeout(400);
    await p.screenshot({ path: `test/rep/t-${name}-lea.png`, fullPage: true });
    console.log(name, 'sum', await p.evaluate(() => document.documentElement.scrollWidth));
    await p.close();
  }
  console.log('errs', errs); await b.close();
})();
