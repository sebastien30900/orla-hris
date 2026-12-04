const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const [name, vp] of [['d', { width: 1440, height: 900 }], ['m', { width: 390, height: 844 }]]) {
    const p = await b.newPage({ viewport: vp });
    p.on('pageerror', e => errs.push(name + ': ' + e.message));
    await p.addInitScript(() => { try { if (!localStorage.getItem('vela-lang')) localStorage.setItem('vela-lang', 'fr'); } catch (e) {} }); await p.goto('file:///home/user/hris/dist/index.html'); await p.waitForTimeout(2500);
    await p.selectOption('.rolepick select', 'manager'); await p.waitForTimeout(200);
    await p.evaluate(() => { const b = [...document.querySelectorAll('.nav-item, .bottom-nav button')].find(x => /quipe/.test(x.textContent) && x.offsetParent); b.click(); }); await p.waitForTimeout(300);
    await p.click('.tab:has-text("Formulaires")'); await p.waitForTimeout(300);
    await p.screenshot({ path: `test/rep/f-${name}-mgr.png`, fullPage: true });
    console.log(name, 'mine', await p.locator('.fm-card').count(), 'rows', await p.locator('table.t tbody tr').count());
    await p.click('.fm-card:has-text("Revue annuelle") >> nth=0'); await p.waitForTimeout(300);
    await p.click('.modal .seg button >> nth=2').catch(() => {});
    await p.click('.modal .voice >> nth=0'); await p.waitForTimeout(2500);
    const ta = p.locator('.modal textarea:not([disabled])').first();
    if (!(await ta.inputValue()).trim()) await ta.fill('Bon travail sur le projet, communication à renforcer');
    await p.click('.modal button:has-text("reformulations")'); await p.waitForTimeout(3500);
    console.log(name, 'alts', await p.locator('.fm-alt').count());
    await p.screenshot({ path: `test/rep/f-${name}-fill.png`, fullPage: true });
    await p.click('.fm-alt >> nth=0');
    await p.click('.modal button:has-text("Traduire")'); await p.waitForTimeout(500);
    console.log(name, 'tr', (await ta.inputValue()).slice(0, 40));
    await p.click('.modal button:has-text("Envoyer")'); await p.waitForTimeout(300);
    if (await p.locator('.modal').count()) { await p.click('.modal [aria-label="Fermer"] >> nth=0').catch(() => {}); await p.waitForTimeout(200); }
    // upward feedback
    const up = p.locator('.fm-card:has-text("manager")');
    if (await up.count()) {
      await up.first().click(); await p.waitForTimeout(300);
      await p.click('.fm-help'); await p.waitForTimeout(200);
      for (let i = 0; i < 4; i++) { await p.click('.fm-chat button:has-text("Envoyer")'); await p.waitForTimeout(150); }
      await p.screenshot({ path: `test/rep/f-${name}-up.png`, fullPage: true });
      console.log(name, 'upText', (await p.locator('.modal textarea').first().inputValue()).length);
      await p.keyboard.press('Escape');
    }
    await p.selectOption('.rolepick select', 'hrbp'); await p.waitForTimeout(200);
    await p.evaluate(() => { const b = [...document.querySelectorAll('.nav-item, .bottom-nav button')].find(x => /rimètre/.test(x.textContent) && x.offsetParent); b.click(); }); await p.waitForTimeout(300);
    await p.click('.tab:has-text("Formulaires")'); await p.waitForTimeout(300);
    await p.screenshot({ path: `test/rep/f-${name}-hrbp.png`, fullPage: true });
    console.log(name, 'low', await p.locator('.fm-low .person-l').count(), 'gaps', await p.locator('.fm-gap').count(), 'w', await p.evaluate(() => document.documentElement.scrollWidth));
    await p.close();
  }
  console.log('errs', errs); await b.close();
})();
