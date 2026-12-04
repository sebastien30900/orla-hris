const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const [name, vp] of [['d', { width: 1440, height: 900 }], ['m', { width: 390, height: 844 }]]) {
    const p = await b.newPage({ viewport: vp });
    p.on('pageerror', e => errs.push(name + ': ' + e.message));
    await p.addInitScript(() => { try { if (!localStorage.getItem('vela-lang')) localStorage.setItem('vela-lang', 'fr'); } catch (e) {} }); await p.goto('file:///home/user/hris/dist/index.html'); await p.waitForTimeout(3000);
    await p.selectOption('.rolepick select', 'hrbp'); await p.waitForTimeout(300);
    await p.evaluate(() => { const st = window.__go; }); 
    await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /périmètre|scope/i.test(x.textContent) && (x.classList.contains('nav-item') || x.closest('.bottom-nav'))); b && b.click(); });
    await p.waitForTimeout(400);
    await p.screenshot({ path: `test/rep/s-${name}-vue.png`, fullPage: true });
    await p.click('.chip >> nth=0').catch(() => {});
    await p.click('.seg button >> nth=1'); await p.waitForTimeout(200);
    await p.screenshot({ path: `test/rep/s-${name}-trim.png`, fullPage: true });
    console.log(name, 'w', await p.evaluate(() => document.documentElement.scrollWidth));
    await p.click('.tab >> nth=1'); await p.waitForTimeout(300);
    await p.screenshot({ path: `test/rep/s-${name}-orga.png`, fullPage: true });
    await p.click('.seg button >> nth=1'); await p.waitForTimeout(300);
    await p.screenshot({ path: `test/rep/s-${name}-orga-all.png`, fullPage: true });
    await p.click('.oc-main:has-text("Malik Diallo")'); await p.waitForTimeout(400);
    await p.screenshot({ path: `test/rep/s-${name}-profil.png`, fullPage: true });
    console.log(name, 'profil w', await p.evaluate(() => document.documentElement.scrollWidth));
    await p.click('button:has-text("← Mon périmètre")'); await p.waitForTimeout(300);
    // Réorg départ manager
    await p.click('button:has-text("Gérer une réorganisation")'); await p.waitForTimeout(300);
    const pick = async t => { await p.click(`.gopt:has-text("${t}")`); await p.waitForTimeout(150); };
    await pick('Départ d’un manager'); await pick('Malik Diallo'); await pick('Répartie entre plusieurs'); await pick('Oscar Lambert');
    await p.click('.gchat-f button:has-text("Valider la sélection")'); await p.waitForTimeout(150);
    await p.click('.gopt >> nth=0'); await p.waitForTimeout(150);
    await pick('La garder vacante'); await pick('Aujourd’hui'); await pick('Oui, prépare');
    await p.screenshot({ path: `test/rep/s-${name}-reorg.png` });
    await p.click('.gsum .btn.primary'); await p.waitForTimeout(200);
    await p.click('.gchat-f button:has-text("Voir l’organigramme")'); await p.waitForTimeout(300);
    await p.screenshot({ path: `test/rep/s-${name}-after.png`, fullPage: true });
    // Création de position
    await p.click('button:has-text("Créer une position")'); await p.waitForTimeout(300);
    await pick('Claire Moreau'); await pick('Ingénieur QA'); await pick('1'); await p.click('.gopt.rec'); await p.waitForTimeout(150);
    await pick('CDI'); await pick('Lyon'); await pick('Remplacement'); await pick('Lucie Garnier'); await pick('Non'); await pick('Oui, rédige');
    await p.screenshot({ path: `test/rep/s-${name}-pos.png` });
    await p.click('.gsum .btn.primary'); await p.waitForTimeout(300);
    await p.click('.gchat-f .btn.primary'); await p.waitForTimeout(200);
    await p.close();
  }
  // DRH : COMEX
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  p.on('pageerror', e => errs.push('drh: ' + e.message));
  await p.addInitScript(() => { try { if (!localStorage.getItem('vela-lang')) localStorage.setItem('vela-lang', 'fr'); } catch (e) {} }); await p.goto('file:///home/user/hris/dist/index.html'); await p.waitForTimeout(3000);
  await p.selectOption('.rolepick select', 'drh'); await p.waitForTimeout(300);
  await p.click('.nav-item:has-text("Mon périmètre")'); await p.waitForTimeout(300); await p.screenshot({ path: 'test/rep/s-drh-vue.png' });
  await p.click('button:has-text("Gérer une réorganisation")'); await p.waitForTimeout(300);
  const pick = async t => { await p.click(`.gopt:has-text("${t}")`); await p.waitForTimeout(150); };
  await pick('Suppression d’un poste'); await pick('Agnès Robin'); await pick('Scindée en nouvelles');
  await p.click('.gchat-f button:has-text("Valider")'); await p.waitForTimeout(150);
  await pick('Bastien Leroy'); await pick('Zoé Martin'); await pick('Oui, c’est bon'); await pick('Départ de'); await pick('Le 1er du mois prochain'); await pick('Oui, prépare');
  await p.screenshot({ path: `test/rep/s-drh-comex.png` });
  await p.click('.gsum .btn.primary'); await p.waitForTimeout(200);
  await p.click('.gchat-f button:has-text("Voir l’organigramme")'); await p.waitForTimeout(300);
  await p.click('.oc-tog:has-text("▾") >> nth=0').catch(() => {});
  await p.screenshot({ path: `test/rep/s-drh-orga.png`, fullPage: true });
  await p.click('button:has-text("Créer une position")'); await p.waitForTimeout(300);
  await pick('Marc Dubois'); await pick('Product designer'); await pick('2'); await p.click('.gopt.rec'); await p.waitForTimeout(150);
  await pick('CDI'); await pick('Lyon'); await pick('Création de poste'); await pick('Lucie Garnier'); await pick('Oui, position'); await pick('Non, plus tard'); await pick('Oui, lance');
  await p.click('.gsum .btn.primary'); await p.waitForTimeout(500);
  await p.screenshot({ path: `test/rep/s-drh-job.png`, fullPage: true });
  console.log('page', await p.evaluate(() => document.querySelector('h1')?.textContent));
  console.log('errs', errs); await b.close();
})();
