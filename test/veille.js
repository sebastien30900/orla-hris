// Veille du 4 déc. : calibration, contrôle de paie, objectifs reliés, vivier trop maigre, validations bloquées.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const out = [];
  let fails = 0;
  const ok = (c, m) => { out.push((c ? 'ok  ' : 'KO  ') + m); if (!c) fails++; };
  for (const [lang, w] of [['fr', 1440], ['en', 1440], ['fr', 390]]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 } });
    const errs = [];
    p.on('pageerror', e => errs.push('pageerror ' + e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text()); });
    await p.addInitScript(l => { try { localStorage.setItem('vela-lang', l); } catch (e) {} }, lang);
    await p.goto('file:///home/user/hris/dist/index.html');
    await p.waitForTimeout(700);
    const tag = `${lang}-${w}`;
    const shot = n => p.screenshot({ path: `/tmp/shots/${tag}-${n}.png`, fullPage: false });
    const role = async r => { await p.selectOption('.rolepick select', r); await p.waitForTimeout(300); };
    const nav = async id => { await p.evaluate(() => {}); };
    const T = (fr, en) => (lang === 'en' ? en : fr);
    const go = async (fr, en) => { await p.evaluate(([a, b]) => { const re = new RegExp('^\\W*(' + a + '|' + b + ')\\W*$', 'i'); const l = [...document.querySelectorAll('.nav-item, .bottom-nav button, nav button')]; const x = l.find(x => re.test(x.textContent.trim())) || l.find(x => x.textContent.includes(a) || x.textContent.includes(b)); x && x.click(); }, [fr, en]); await p.waitForTimeout(400); };

    // 5. Validations bloquées (HRBP)
    await role('hrbp');
    const stale = p.locator(`.todo-row:has-text("${T('Relancer des validations bloquées', 'Chase stuck approvals')}")`);
    ok(await stale.count() === 1, `${tag} relance visible dans À faire`);
    await stale.first().click(); await p.waitForTimeout(250);
    ok(await p.locator('.stale-row').count() >= 2, `${tag} liste des validations bloquées`);
    await stale.first().scrollIntoViewIfNeeded(); await shot('1-stale');
    await p.locator('.stale-row button').first().click(); await p.waitForTimeout(250);

    // 1. Calibration (HRBP, Mon périmètre, Formulaires)
    await go('Mon périmètre', 'My scope');
    await p.locator(`[role=tab]:has-text("${T('Formulaires', 'Forms')}")`).first().click(); await p.waitForTimeout(300);
    const cal = p.locator('[data-testid=calibration]');
    ok(await cal.count() === 1, `${tag} carte calibration`);
    await cal.locator('button').first().click(); await p.waitForTimeout(300);
    ok(await p.locator('.calib-mgr').count() >= 2, `${tag} moyennes par manager`);
    const nprop = await p.locator('.calib-prop').count();
    ok(nprop >= 1, `${tag} ${nprop} ajustements proposés`);
    await shot('2-calib');
    await p.locator('.calib-prop button.primary').first().click(); await p.waitForTimeout(200);
    await p.locator(`.modal button:has-text("${T('Valider la calibration', 'Approve calibration')}")`).click(); await p.waitForTimeout(300);
    ok((await cal.innerText()).includes(T('Calibration validée', 'Calibration approved')), `${tag} calibration validée`);

    // 4. Vivier trop maigre (recruteuse)
    await role('recruteur');
    const viv = p.locator(`.todo-row:has-text("${T('Vivier trop maigre', 'Thin talent pool')}")`);
    ok(await viv.count() === 1, `${tag} alerte vivier dans À faire`);
    await viv.first().click(); await p.waitForTimeout(400);
    ok(await p.locator('[data-testid=thin-pipeline]').count() === 1, `${tag} bandeau vivier sur l'offre`);
    await shot('3-vivier');
    await p.locator('[data-testid=thin-pipeline] button.primary').first().click(); await p.waitForTimeout(250);
    ok(await p.locator('[data-testid=thin-pipeline] .pill.good').count() === 4, `${tag} 4 messages envoyés`);

    // 2. Contrôle de paie (Admin HRIS)
    await role('rh');
    await go('Administration', 'Admin');
    await p.locator(`text=${T('Intégrations', 'Integrations')}`).first().click(); await p.waitForTimeout(300);
    await p.locator(`button:has-text("${T('Configurer', 'Configure')}")`).first().click(); await p.waitForTimeout(300);
    ok(await p.locator(`text=${T('Contrôler les données avant chaque envoi', 'Check data before each run')}`).count() === 1, `${tag} option à la création de l'interface`);
    await shot('4-paie-options');
    await p.locator('.wz-st').last().click(); await p.waitForTimeout(300);
    ok(await p.locator('.paycheck-l li').count() === 3, `${tag} 3 points de contrôle`);
    await p.locator('.paycheck').scrollIntoViewIfNeeded(); await shot('5-paie-check');
    await p.locator(`.paycheck button:has-text("${T('Tout corriger', 'Fix all')}")`).click(); await p.waitForTimeout(200);
    ok(await p.locator('.paycheck-l li.ok').count() === 3, `${tag} tout corrigé`);

    // 3. Objectifs reliés : réglage admin, manager, CEO
    await role('manager');
    await go('Mon équipe', 'My team');
    const ob = p.locator(`[role=tab]:has-text("${T('Objectifs', 'Goals')}"), .tab:has-text("${T('Objectifs', 'Goals')}")`);
    if (await ob.count()) { await ob.first().click(); await p.waitForTimeout(300); }
    ok(await p.locator('[data-testid=goal-contrib]').count() === 1, `${tag} contribution aux priorités (manager)`);
    await p.locator('[data-testid=goal-contrib]').scrollIntoViewIfNeeded(); await shot('6-obj');
    await role('ceo');
    await go('Reporting', 'Reporting');
    ok(await p.locator('[data-testid=goal-contrib]').count() === 1, `${tag} priorités dans le reporting CEO`);
    await shot('7-ceo');
    const sw = await p.evaluate(() => document.documentElement.scrollWidth);
    ok(sw <= w, `${tag} pas de débordement horizontal (${sw})`);
    ok(!errs.length, `${tag} aucune erreur JS ${JSON.stringify(errs)}`);
    await p.close();
  }
  console.log(out.join('\n'));
  console.log(fails ? `${fails} échec(s)` : 'Tout est bon');
  await b.close();
})();
