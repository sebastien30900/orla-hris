// Le manager crée une position depuis son organigramme (Mon équipe), guidé par Orla (6 déc. 2026).
const { chromium } = require('playwright');
const DIST = process.env.DIST || 'file:///home/user/hris/dist/index.html';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK ' : 'KO ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  for (const w of [1440, 390]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 } }); const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { try { localStorage.setItem('vela-lang', 'fr'); } catch (e) {} });
    await p.goto(DIST); await p.waitForTimeout(2500);
    await p.evaluate(() => window.__velaPatch(() => ({ role: 'manager' }))); await p.evaluate(() => window.__velaGo('equipe')); await p.waitForTimeout(500);
    ok(await p.locator('[data-testid=team-newpos]').count() === 1, `${w} bouton Créer une position`);
    ok(await p.locator('[data-testid=oc-add-marc]').count() === 1, `${w} carte + dans l’organigramme`);
    const before = await p.evaluate(() => window.__velaState().positions.length);
    await p.locator('[data-testid=oc-add-marc]').click(); await p.waitForTimeout(300);
    const first = await p.locator('.gchat .gbub').first().textContent();
    ok(/ton équipe/.test(first), `${w} Orla démarre sans demander le rattachement : ${first}`);
    await p.fill('.gchat-f input', 'Product designer'); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
    for (let k = 0; k < 10; k++) {
      if (await p.locator('.gsum').count()) break;
      const o = p.locator('.gchat .gopt').first(); if (!(await o.count())) break; await o.click(); await p.waitForTimeout(150);
    }
    ok(await p.locator('.gsum').count() === 1, `${w} récapitulatif`);
    const sum = await p.locator('.gsum').textContent();
    ok(/Marc/.test(sum) && !/Leadership/.test(sum), `${w} rattaché à Marc`);
    await p.screenshot({ path: `/tmp/teampos-${w}.png` });
    await p.locator('.gsum .btn.primary').click(); await p.waitForTimeout(300);
    const st = await p.evaluate(() => window.__velaState().positions.slice(-1)[0]);
    ok((await p.evaluate(() => window.__velaState().positions.length)) === before + 1 && st.managerId === 'marc' && st.title === 'Product designer' && /validation/.test(st.status), `${w} position créée en validation (${st.status})`);
    await p.locator('.gchat .modal-h button').last().click(); await p.waitForTimeout(300);
    ok(await p.locator('.oc-card.vacant', { hasText: 'Product designer' }).count() >= 1, `${w} visible dans l’organigramme`);
    ok(await p.locator('.oc-card.vacant', { hasText: 'Position en validation' }).count() >= 1, `${w} marquée en validation`);
    ok(!errs.length, `${w} pas d’erreur JS ${errs.join(' | ')}`);
    await p.close();
  }
  await b.close(); console.log(fails ? `ÉCHECS ${fails}` : 'TOUT OK'); process.exit(fails ? 1 : 0);
})();
