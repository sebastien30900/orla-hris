// Échelles de notation réglables et aides repliées dans la revue annuelle (6 déc. 2026).
const { chromium } = require('playwright');
const DIST = process.env.DIST || 'file:///home/user/hris/dist/index.html';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK ' : 'KO ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  for (const [lang, w] of [['fr', 1440], ['en', 1440], ['fr', 390]]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 } }); const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(l => { try { localStorage.setItem('vela-lang', l); } catch (e) {} }, lang);
    await p.goto(DIST); await p.waitForTimeout(2500);
    const tag = `${lang}-${w}`;
    // Revue annuelle du collaborateur, ouverte en page
    const fid = await p.evaluate(() => { const s = window.__velaState(); const f = s.forms.find(x => x.tpl === 'revue' && !x.past && x.person === 'louis' && x.selfStatus !== 'termine') || s.forms.find(x => x.tpl === 'revue' && !x.past); return f && f.id; });
    ok(!!fid, `${tag} revue trouvée`);
    await p.evaluate(() => window.__velaPatch(() => ({ role: 'collab' })));
    await p.evaluate(id => window.__velaGo('formulaire', id), fid); await p.waitForTimeout(600);
    const sc = p.locator('[data-testid=fd-scale]');
    ok(await sc.count() >= 2, `${tag} aides d’échelle présentes`);
    ok(await sc.first().evaluate(e => !e.open), `${tag} aide d’échelle repliée`);
    ok(await p.locator('.fd-vals').count() > 0, `${tag} objectifs en valeurs nommées`);
    const chips = await p.locator('.fd-vals').first().locator('button').allTextContents();
    ok(chips.length === 5 && (lang === 'en' ? /Exceeded/.test(chips.join()) : /Dépassé/.test(chips.join()) && /Non applicable/.test(chips.join())), `${tag} 5 valeurs : ${chips.join(' / ')}`);
    ok(await p.locator('.fd-stars').count() > 0, `${tag} compétences en étoiles`);
    ok(await p.locator('.fd-hintd[open]').count() === 0, `${tag} aucune aide dépliée`);
    // Clic sur une étoile et une valeur quand c'est modifiable
    const editable = await p.locator('.fd-stars button:not([disabled])').count();
    if (editable) {
      await p.locator('.fd-stars').first().locator('button').nth(3).click();
      ok(await p.locator('.fd-stars').first().locator('button.on').count() === 4, `${tag} 4 étoiles allumées`);
      await p.locator('.fd-vals').first().locator('button').first().click();
      ok(await p.locator('.fd-vals').first().locator('button.on').count() === 1, `${tag} non applicable choisi`);
    }
    await p.screenshot({ path: `/tmp/scales-form-${tag}.png` });
    // Admin : passer les compétences en notes, les objectifs avec barre d'avancement
    await p.evaluate(() => window.__velaPatch(() => ({ role: 'rh' })));
    await p.evaluate(() => window.__velaGo('parametrage', 'formulaires/echelles')); await p.waitForTimeout(500);
    const adm = await p.locator('[data-testid=adm-scales]').count();
    ok(adm === 1, `${tag} réglage Échelles de notation`);
    if (adm) {
      await p.screenshot({ path: `/tmp/scales-admin-${tag}.png` });
      await p.click('[data-testid=scale-cmp-notes]'); await p.click('[data-testid=scale-obj-progress]'); await p.waitForTimeout(200);
      await p.evaluate(() => window.__velaPatch(() => ({ role: 'collab' })));
      await p.evaluate(id => window.__velaGo('formulaire', id), fid); await p.waitForTimeout(600);
      ok(await p.locator('.fd-stars').count() === 0 && await p.locator('.fd-seg').count() > 0, `${tag} compétences passées en notes`);
      ok(await p.locator('[data-testid=fd-prog]').count() > 0, `${tag} barre d’avancement affichée`);
    }
    ok(!errs.length, `${tag} pas d’erreur JS ${errs.join(' | ')}`);
    await p.close();
  }
  await b.close();
  console.log(fails ? `ÉCHECS ${fails}` : 'TOUT OK'); process.exit(fails ? 1 : 0);
})();
