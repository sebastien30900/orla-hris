const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const errs = [];
  for (const [name, vp] of [['d', { width: 1440, height: 900 }], ['m', { width: 390, height: 844 }]]) {
    const p = await b.newPage({ viewport: vp, deviceScaleFactor: 1 });
    p.on('pageerror', e => errs.push(name + ': ' + e.message));
    await p.addInitScript(() => { try { if (!localStorage.getItem('vela-lang')) localStorage.setItem('vela-lang', 'fr'); } catch (e) {} }); await p.goto('file:///home/user/hris/dist/index.html'); await p.waitForTimeout(3600);
    const W = async () => p.evaluate(() => document.documentElement.scrollWidth);
    await p.selectOption('.rolepick select', 'ceo'); await p.waitForTimeout(300); await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /Reporting/.test(x.textContent)); b && b.click(); }); await p.waitForTimeout(600);
    await p.screenshot({ path: `test/rep/${name}-ceo.png`, fullPage: true });
    console.log(name, 'ceo width', await W());
    await p.click('text=Filtres'); await p.waitForTimeout(300);
    await p.screenshot({ path: `test/rep/${name}-filters.png` });
    await p.click('.drawer .chip:has-text("Tech")').catch(() => {});
    await p.click('text=Voir les résultats'); await p.waitForTimeout(400);
    await p.screenshot({ path: `test/rep/${name}-tech.png` });
    await p.selectOption('.rolepick select', 'manager'); await p.waitForTimeout(300);
    await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /Reporting/.test(x.textContent)); b && b.click(); });
    await p.waitForTimeout(500);
    await p.screenshot({ path: `test/rep/${name}-mgr.png`, fullPage: true });
    console.log(name, 'mgr width', await W());
    await p.selectOption('.rolepick select', 'drh'); await p.waitForTimeout(300);
    await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /Compensation/.test(x.textContent)); b && b.click(); });
    await p.waitForTimeout(500);
    await p.screenshot({ path: `test/rep/${name}-bench.png`, fullPage: true });
    console.log(name, 'bench width', await W());
    await p.click('.fam-row >> nth=2'); await p.waitForTimeout(400);
    await p.screenshot({ path: `test/rep/${name}-cell.png` });
    await p.click('.drawer [aria-label=Fermer]'); await p.waitForTimeout(200);
    await p.click('.tab:has-text("Données de marché")'); await p.waitForTimeout(200); await p.click('text=Lancer la veille Orla'); await p.waitForTimeout(4000);
    await p.screenshot({ path: `test/rep/${name}-scan.png`, fullPage: true });
    await p.click('.seg button:has-text("Collecté")'); await p.waitForTimeout(300);
    await p.screenshot({ path: `test/rep/${name}-collecte.png`, fullPage: true });
    await p.selectOption('.rolepick select', 'recruteur'); await p.waitForTimeout(300);
    await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /Compensation/.test(x.textContent)); b && b.click(); });
    await p.waitForTimeout(300); await p.click('.tab:has-text("Fourchettes")'); await p.waitForTimeout(300);
    await p.screenshot({ path: `test/rep/${name}-rec.png`, fullPage: true });
    if (name === 'd') {
      await p.selectOption('.rolepick select', 'drh'); await p.waitForTimeout(300);
      for (const q of ['Quelle est l’attrition du département Tech ?', 'Quel est l’absentéisme à Nantes ?', 'Où sommes-nous sous le marché en rémunération ?']) { await p.fill('#vela-input', q); await p.keyboard.press('Enter'); await p.waitForTimeout(700); }
      await p.screenshot({ path: `test/rep/d-ai.png` });
      console.log(await p.$$eval('.msg', ms => ms.slice(-6).map(m => m.textContent).join('\n')));
    }
    await p.close();
  }
  console.log('errs', errs);
  await b.close();
})();
