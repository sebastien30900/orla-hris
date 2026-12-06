// Veille du 6 déc. : profil en onglets, chronologie du périmètre, choix rapide d'absence, questions récurrentes,
// répétition d'entretien, preuves de travail, titres de séjour, veille légale, candidature avec Orla.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  let bad = 0; const errs = [];
  for (const [lang, w] of [['fr', 1440], ['en', 1440], ['fr', 390], ['en', 390]]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 } });
    p.on('pageerror', e => errs.push(lang + w + ' ' + e.message));
    await p.addInitScript(l => { try { localStorage.setItem('vela-lang', l); window.__orlaTabs = true; } catch (e) {} }, lang);
    await p.goto('file:///home/user/hris/dist/index.html'); await p.waitForTimeout(1500);
    const tag = `${lang}-${w}`, EN = lang === 'en', T = (fr, en) => (EN ? en : fr), mob = w < 800;
    const ok = (c, m, x = '') => { if (!c) bad++; console.log(c ? 'ok ' : 'KO ', tag, m, x ? '| ' + String(x).slice(0, 220) : ''); };
    const shot = n => p.screenshot({ path: `/tmp/shots/v6-${tag}-${n}.png` });
    const role = async r => { await p.selectOption('.rolepick select', r); await p.waitForTimeout(300); };
    const go = async (pg, arg) => { await p.evaluate(([a, b]) => window.__velaGo(a, b), [pg, arg]); await p.waitForTimeout(400); };
    const say = async q => {
      if (!(await p.locator('#vela-input').isVisible().catch(() => false))) { await p.locator('.fab:visible, .open-ai:visible').first().click(); await p.waitForTimeout(500); }
      const n = await p.locator('.ai .msg.bot').count();
      await p.fill('#vela-input', q); await p.keyboard.press('Enter');
      for (let k = 0; k < 100 && (await p.locator('.ai .msg.bot').count()) === n; k++) await p.waitForTimeout(50);
      await p.waitForTimeout(300);
      return (await p.locator('.ai .msg.bot').last().textContent()) || '';
    };
    const closeAi = async () => { await p.keyboard.press('Escape'); await p.evaluate(() => { const c = document.querySelector('.ai button[aria-label^="Fermer"], .ai button[aria-label^="Close"]'); c && c.offsetParent && c.click(); }); await p.waitForTimeout(200); };
    const fr = async () => (await p.evaluate(() => { const t = document.querySelector('main')?.innerText || ''; return (t.match(/\b(Mes questions récurrentes|Chronologie|L’essentiel|Titres de séjour et droit au travail|Répéter un entretien|Veille légale|Poser|Autre…|En règle|À suivre)\b/g) || []).join(','); }));

    // 2. Profil (collaborateur)
    await role('collab'); await go('profil');
    const tabbed = await p.locator('[data-testid=pf-ess]').count();
    ok(mob ? tabbed === 1 : tabbed === 0, 'L’essentiel sur mobile seulement');
    if (mob) {
      ok(/\d+ (j|d)/.test(await p.locator('[data-testid=pf-ess]').textContent()), 'solde dans L’essentiel', await p.locator('[data-testid=pf-ess]').textContent());
      await shot('1-profil-ess');
      await p.click('[data-testid=pf-tab-skills]'); await p.waitForTimeout(300);
      ok(await p.locator('#pl-skills').isVisible() && !(await p.locator('#pl-job').isVisible()), 'un seul onglet visible');
    }
    const pick = p.locator('[data-testid=sk-pick]').first();
    if (await pick.count()) { await pick.locator('button').nth(2).click(); await p.waitForTimeout(200); ok(await pick.locator('i.on').count() === 3, 'niveau changé d’un toucher'); }
    else ok(true, 'pas de compétence sur ce profil');
    ok(await p.locator('[data-testid=wk-tools]').count() === 1, 'outils reliés sur mon profil');
    await shot('2-profil-skills');

    // 4. Absences
    await go('absences');
    ok(await p.locator('[data-testid=abs-quick] .chip').count() === 5, '4 types + Autre');
    await p.click('[data-testid=abs-other]'); await p.waitForTimeout(200);
    ok(await p.locator('[data-testid=abs-quick] .abs-types li').count() >= 3, 'types rares sous Autre');
    await p.locator('[data-testid=abs-quick]').scrollIntoViewIfNeeded(); await shot('3-absences');
    await p.locator('[data-testid=abs-quick] .chip').first().click(); await p.waitForTimeout(300);
    ok(await p.locator('.modal').count() === 1, 'demande ouverte depuis le choix rapide');
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);

    // 3. Mon périmètre (HRBP)
    await role('hrbp'); await go('scope');
    ok(await p.locator('[data-testid=sc-timeline]').count() === 1 && await p.locator('.ev-cols').count() === 0, 'chronologie unique');
    const tags = await p.locator('[data-testid=sc-timeline] .tl-tag').allTextContents();
    ok(tags.length >= 2, 'lignes marquées', tags.join(','));
    await p.click('[data-testid=sc-past]'); await p.waitForTimeout(200);
    await p.locator('[data-testid=sc-timeline]').scrollIntoViewIfNeeded(); await shot('4-scope');

    // 8. Titres de séjour
    await p.click('[data-testid=sc-rtw]'); await p.waitForTimeout(300);
    ok(await p.locator('[data-testid=rtw-list] li').count() === 4, 'liste des titres');
    ok(await p.locator('[data-testid=rtw-alert]').count() === 1, 'alerte Orla');
    await p.click('[data-testid=rtw-demo-ana]'); await p.waitForTimeout(200);
    await p.click('[data-testid=rtw-apply]'); await p.waitForTimeout(200);
    ok(/2029/.test(await p.locator('[data-testid=rtw-list] li').first().textContent()), 'titre mis à jour', await p.locator('[data-testid=rtw-list] li').first().textContent());
    await shot('5-sejour');
    let r = await say(T('Quels titres de séjour arrivent à échéance ?', 'Which residence permits are expiring?'));
    ok(/(Lucas)/.test(r), 'titres à la voix', r); await closeAi();

    // 5. Questions récurrentes (manager)
    await role('manager');
    r = await say(T('Chaque vendredi, dis-moi qui est absent la semaine prochaine', 'Every Friday, tell me who is away next week'));
    ok(/(vendredi|Friday)/.test(r), 'question récurrente créée à la voix', r); await closeAi();
    await go('rendezvous');
    ok(await p.locator('[data-testid=rec-list] li').count() === 3, '3 questions', await p.locator('[data-testid=rec-list]').textContent());
    await p.locator('[data-testid=rec-list] li').first().locator('button').first().click(); await p.waitForTimeout(200);
    ok(await p.locator('[data-testid=rec-prev]').count() === 1, 'aperçu de la réponse', await p.locator('[data-testid=rec-prev]').textContent());
    await shot('6-recurrentes');

    // 6. Répétition (manager, Hugo)
    await go('equipe', 'hugo');
    await p.click('[data-testid=rh-open]'); await p.waitForTimeout(300);
    await p.locator('[data-testid=rh-scen] button').first().click(); await p.waitForTimeout(200);
    for (const a of [T('Hugo, je voulais te dire que la promotion ne sera pas pour cette année.', 'Hugo, the promotion will not happen this year.'), T('Il te faut piloter seul la refonte de l’API d’ici juin.', 'You need to lead the API rebuild on your own by June.'), T('Rien n’est garanti, mais qu’en penses-tu ?', 'Nothing is guaranteed, but what do you think?')]) {
      await p.fill('[data-testid=rh-in]', a); await p.click('[data-testid=rh-send]'); await p.waitForTimeout(150);
    }
    ok(await p.locator('[data-testid=rh-fb] .pill.good').count() === 3, 'retour en 3 points positifs', await p.locator('[data-testid=rh-fb]').textContent());
    await shot('7-repetition');
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);

    // 7. Preuves de travail dans le brouillon de revue
    await go('equipe');
    await p.click(`.tab:has-text("${T('Formulaires', 'Forms')}")`); await p.waitForTimeout(300);
    await p.click(`.fm-card:has-text("${T('Revue annuelle', 'Annual review')}") >> nth=0`); await p.waitForTimeout(400);
    const ev = p.locator('[data-testid=ev-draft] button').first();
    if (await ev.count()) { await ev.scrollIntoViewIfNeeded(); await ev.click(); await p.waitForTimeout(200); const t = await p.locator('.ev-box').textContent(); ok(/Jira/.test(t) && /Notion/.test(t), 'preuves Jira et Notion dans le brouillon', t); await p.locator('.ev-box').scrollIntoViewIfNeeded(); await shot('8-preuves'); }
    else ok(false, 'bouton brouillon');
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    if (await p.locator('.modal').count()) { await p.locator('.modal [aria-label="Fermer"], .modal [aria-label="Close"]').first().click().catch(() => {}); await p.waitForTimeout(200); }

    // 9. Veille légale (Admin HRIS)
    await role('rh');
    r = await say(T('Qu’est-ce qui a changé dans la loi ?', 'What changed in the law?'));
    ok(/(2 changements|2 law changes)/.test(r), 'veille légale à la voix', r); await closeAi();
    ok(await p.locator('[data-testid=law-list] .law').count() === 2, '2 changements listés');
    await p.click('[data-testid=law-see-fr-cp-maladie]'); await p.waitForTimeout(150);
    await p.locator('.law-fix').scrollIntoViewIfNeeded(); await shot('9-loi');
    await p.click('[data-testid=law-apply-fr-cp-maladie]'); await p.waitForTimeout(150);
    ok(/(Aligné|Aligned)/.test(await p.locator('[data-testid=law-list] .law').first().textContent()), 'aligné');

    // 10. Candidature avec Orla (recruteur)
    await role('recruteur');
    const jid = await p.evaluate(() => window.__velaState().jobs.find(j => j.status === 'publiee')?.id);
    ok(!!jid, 'offre publiée', jid);
    const before = await p.evaluate(() => window.__velaState().candidates.length);
    await go('recrutement', jid); await p.waitForTimeout(200);
    const adTab = p.locator(`.tab:has-text("${T('Annonce', 'Job ad')}")`);
    if (await adTab.count()) { await adTab.first().click(); await p.waitForTimeout(200); }
    ok(await p.locator('[data-testid=ca-open]').count() === 1, 'bouton site carrière');
    if (await p.locator('[data-testid=ca-open]').count()) {
      await p.click('[data-testid=ca-open]'); await p.waitForTimeout(200);
      await p.click('[data-testid=ca-cv]'); await p.waitForTimeout(100);
      await p.click('[data-testid=ca-yes]'); await p.waitForTimeout(100);
      await p.fill('[data-testid=ca-in]', T('Dans deux mois', 'In two months')); await p.click('[data-testid=ca-send]'); await p.waitForTimeout(100);
      await p.fill('[data-testid=ca-in]', '52 k€'); await p.click('[data-testid=ca-send]'); await p.waitForTimeout(100);
      await p.click('[data-testid=ca-ok]'); await shot('10-candidature');
      await p.click('[data-testid=ca-submit]'); await p.waitForTimeout(200);
      ok(await p.evaluate(() => window.__velaState().candidates.length) === before + 1, 'candidat ajouté au pipeline');
      await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    }

    // Réglages
    for (const sec of ['general/simple', 'general/recurrentes', 'formulaires/repetition', 'integrations/preuves', 'core/sejour', 'politiques/veille', 'recrutement/orla']) {
      await role('rh'); await go('parametrage', sec);
      ok(await p.locator('[data-testid$=settings], [data-testid=law-list]').count() >= 1, 'réglage ' + sec);
    }
    await go('parametrage', 'general/simple'); await shot('11-reglages');
    if (EN) { await go('sejour'); const f1 = await fr(); await go('rendezvous'); const f2 = await fr(); ok(!f1 && !f2, 'pas de français en anglais', f1 + f2); }
    ok(await p.evaluate(() => document.documentElement.scrollWidth) <= w + 1, 'pas de débordement horizontal');
    await p.close();
  }
  console.log(errs.length ? errs : 'aucune erreur JS', bad ? `${bad} KO` : 'tout est ok');
  await b.close();
})();
