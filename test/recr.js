const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const [name, vp] of [['d', { width: 1440, height: 900 }], ['m', { width: 390, height: 844 }]]) {
    const p = await b.newPage({ viewport: vp });
    p.on('pageerror', e => errs.push(name + ': ' + e.message));
    await p.addInitScript(() => { try { if (!localStorage.getItem('vela-lang')) localStorage.setItem('vela-lang', 'fr'); } catch (e) {} }); await p.goto('file:///home/user/hris/dist/index.html'); await p.waitForTimeout(2500);
    const nav = async t => { await p.evaluate(t => { const b = [...document.querySelectorAll('.nav-item, .bottom-nav button')].find(x => x.textContent.includes(t) && x.offsetParent); b ? b.click() : null; }, t); await p.waitForTimeout(350); };
    // DRH crée une position affectée à Lucie, sans circuit
    await p.selectOption('.rolepick select', 'drh'); await p.waitForTimeout(200);
    await p.evaluate(() => [...document.querySelectorAll('.nav-item')].find(x => x.textContent.includes('Mon périmètre')).click()); await p.waitForTimeout(300);
    await p.click('button:has-text("Créer une position")'); await p.waitForTimeout(200);
    const pick = async t => { await p.click(`.gopt:has-text("${t}")`); await p.waitForTimeout(120); };
    await pick('Claire Moreau'); await pick('Ingénieur QA'); await pick('1'); await p.click('.gopt.rec'); await pick('CDI'); await pick('Nantes'); await pick('Remplacement'); await pick('Lucie Garnier'); await pick('Non'); await pick('Oui, rédige'); await pick('Non, juste');
    await p.click('.gsum .btn.primary'); await p.waitForTimeout(200); await p.click('.gchat-f .btn.primary');
    await p.selectOption('.rolepick select', 'recruteur'); await p.waitForTimeout(300);
    await nav('Recrutement');
    await p.screenshot({ path: `test/rep/r-${name}-home.png`, fullPage: true });
    await p.click('button:has-text("Créer l’offre avec Orla")'); await p.waitForTimeout(400);
    await p.screenshot({ path: `test/rep/r-${name}-job.png`, fullPage: true });
    await nav('Onboarding');
    await p.screenshot({ path: `test/rep/r-${name}-onb.png`, fullPage: true });
    console.log(name, 'w', await p.evaluate(() => document.documentElement.scrollWidth));
    await nav('Organigramme');
    await p.screenshot({ path: `test/rep/r-${name}-orga.png`, fullPage: true });
    await p.selectOption('.rolepick select', 'hrbp'); await p.waitForTimeout(300);
    await nav('Onboarding');
    await p.screenshot({ path: `test/rep/r-${name}-onb-hrbp.png`, fullPage: true });
    await p.close();
  }
  console.log('errs', errs); await b.close();
})();
