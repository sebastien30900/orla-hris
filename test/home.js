const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const [name, vp] of [['d', { width: 1440, height: 900 }], ['m', { width: 390, height: 844 }]]) {
    const p = await b.newPage({ viewport: vp });
    p.on('pageerror', e => errs.push(name + ': ' + e.message));
    await p.addInitScript(() => { try { if (!localStorage.getItem('vela-lang')) localStorage.setItem('vela-lang', 'fr'); } catch (e) {} }); await p.goto('file:///home/user/hris/dist/index.html'); await p.waitForTimeout(3600);
    for (const r of ['manager', 'ceo', 'collab', 'rh']) {
      await p.selectOption('.rolepick select', r); await p.waitForTimeout(400);
      if (r === 'manager') {
        await p.click('.react >> nth=0'); await p.click('.course button >> nth=0'); await p.waitForTimeout(200);
        await p.click('.poll-o >> nth=0').catch(() => {});
        await p.click('.cmp-f').catch(() => {}); await p.fill('.composer textarea', 'Merci à toute l’équipe pour le sprint !'); await p.click('.composer button:has-text("Publier")');
      }
      await p.screenshot({ path: `test/rep/h-${name}-${r}.png`, fullPage: true });
      console.log(name, r, await p.evaluate(() => document.documentElement.scrollWidth));
    }
    await p.close();
  }
  console.log('errs', errs); await b.close();
})();
