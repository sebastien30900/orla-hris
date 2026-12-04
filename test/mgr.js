const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { try { if (!localStorage.getItem('vela-lang')) localStorage.setItem('vela-lang', 'fr'); } catch (e) {} }); await p.goto('file:///home/user/hris/dist/index.html'); await p.waitForTimeout(3600);
  await p.selectOption('.rolepick select', 'manager'); await p.waitForTimeout(300);
  for (const q of ['Comment se situe le turnover de mon équipe ?', 'Comment progresser sur le feedback ?', 'Je dois recruter un product designer', 'Quelque chose à surveiller dans mon équipe ?']) {
    await p.fill('#vela-input', q); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
  }
  await p.locator('.confirm button.primary').first().click(); await p.waitForTimeout(300);
  await p.screenshot({ path: 'test/mgr.png' });
  console.log('errs', errs);
  await b.close();
})();
