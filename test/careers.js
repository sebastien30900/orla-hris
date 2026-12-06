// Espace carrière (6 déc. 2026) : carte d'accueil (3 dernières offres), Offres ouvertes à l'échelle, partage par mail ou lien,
// « Pourquoi Orla te la propose » seulement pour une offre poussée, administration du site par marque, site public et candidature.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  let bad = 0; const errs = [];
  for (const [lang, w] of [['fr', 1440], ['en', 1440], ['fr', 390], ['en', 390]]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 } });
    p.on('pageerror', e => errs.push(lang + w + ' ' + e.message));
    await p.addInitScript(l => { try { localStorage.setItem('vela-lang', l); } catch (e) {} }, lang);
    await p.goto('file:///home/user/hris/dist/index.html'); await p.waitForTimeout(1500);
    const tag = `${lang}-${w}`, EN = lang === 'en', T = (fr, en) => (EN ? en : fr);
    const ok = (c, m, x = '') => { if (!c) bad++; console.log(c ? 'ok ' : 'KO ', tag, m, x ? '| ' + String(x).slice(0, 220) : ''); };
    const role = async r => { await p.selectOption('.rolepick select', r); await p.waitForTimeout(300); };
    const go = async (pg, arg) => { await p.evaluate(([a, b]) => window.__velaGo(a, b), [pg, arg]); await p.waitForTimeout(400); };
    const modal = () => p.locator('.overlay .modal').last();
    const close = async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(200); };
    const say = async q => {
      if (!(await p.locator('#vela-input').isVisible().catch(() => false))) { await p.locator('.fab:visible, .open-ai:visible').first().click(); await p.waitForTimeout(500); }
      const n = await p.locator('.ai .msg.bot').count();
      await p.fill('#vela-input', q); await p.keyboard.press('Enter');
      for (let k = 0; k < 100 && (await p.locator('.ai .msg.bot').count()) === n; k++) await p.waitForTimeout(50);
      await p.waitForTimeout(300);
      return (await p.locator('.ai .msg.bot').last().textContent()) || '';
    };
    const closeAi = async () => { await p.keyboard.press('Escape'); await p.evaluate(() => { const c = document.querySelector('.ai button[aria-label^="Fermer"], .ai button[aria-label^="Close"]'); c && c.offsetParent && c.click(); }); await p.waitForTimeout(200); };

    // 0. Plein écran (PC : en haut ; mobile : Menu > Démo)
    if (w < 600) { await p.click('nav button:has-text("Menu")'); await p.waitForTimeout(300); }
    await p.click('[data-testid=fullscreen]'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !!document.fullscreenElement), 'plein écran');
    await p.evaluate(() => document.exitFullscreen()); await p.waitForTimeout(200);
    await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    // 1. Accueil : 3 offres les plus récentes et accès à toutes
    await role('manager'); await go('accueil');
    const card = p.locator('[data-testid="ref-home"]');
    ok(await card.locator('.ref-list li').count() === 3, 'trois offres sur la carte');
    const all = (await card.locator('[data-testid="ref-all"]').textContent()) || '';
    ok(/\(1[0-9]\)/.test(all), 'voir toutes les offres avec le total', all);
    await card.screenshot({ path: `/tmp/shots/cr-home-${tag}.png` });
    // 2. Offre non poussée : pas de « Pourquoi Orla », bouton Partager
    await card.locator('.ref-list li button').first().click(); await p.waitForTimeout(300);
    ok(await modal().locator('[data-testid="why-pushed"]').count() === 0, 'pas de « pourquoi » sur une offre non poussée');
    ok(await modal().locator('[data-testid="offer-share"]').count() === 1, 'Partager dans l’offre');
    await close();
    await card.locator('[data-testid="ref-all"]').click(); await p.waitForTimeout(300);
    ok(await p.locator('[data-testid="open-jobs"] .open-job').count() === 10, 'dix offres puis afficher plus');
    await p.click('[data-testid="oj-more"]'); await p.waitForTimeout(200);
    ok(await p.locator('[data-testid="open-jobs"] .open-job').count() > 10, 'afficher plus');
    await p.selectOption('[data-testid="cr-f-remote"]', 'full'); await p.waitForTimeout(200);
    ok(await p.locator('[data-testid="open-jobs"] .open-job').count() === 3, 'filtre full remote', await p.locator('[data-testid="open-jobs"] .open-job').count());
    await p.selectOption('[data-testid="cr-f-remote"]', ''); await p.fill('[data-testid="cr-q"]', 'data'); await p.waitForTimeout(200);
    ok(await p.locator('.open-job[data-job="job-data"]').count() === 1, 'recherche data');
    ok(await p.locator('[data-testid="int-pages"] .crs-page').count() === 2, 'pages internes du groupe (Orféo)');
    await p.locator('[data-testid="int-pages"] .crs-page').first().click(); await p.waitForTimeout(200);
    ok(/18/.test(await p.locator('[data-testid="int-page"]').textContent()), 'page mobilité interne'); await close();
    // 3. Partager : copier et mail
    await p.locator('.open-job[data-job="job-data"] [data-testid="oj-share"]').click(); await p.waitForTimeout(200);
    ok(/carrieres\.orfeo\.fr\/(offres|jobs)\/job-data/.test(await p.inputValue('[data-testid="share-url"]')), 'lien de l’offre');
    ok(await p.locator('[data-testid="share-send"]').isDisabled(), 'envoi bloqué sans adresse');
    await p.fill('[data-testid="share-to"]', 'amie@exemple.fr');
    await p.locator('[data-testid="share-sheet"]').screenshot({ path: `/tmp/shots/cr-share-${tag}.png` });
    await p.click('[data-testid="share-send"]'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => window.__velaState().mails.some(m => m.to === 'amie@exemple.fr')), 'mail de partage envoyé');
    await p.locator('.open-job[data-job="job-data"] [data-testid="oj-share"]').click(); await p.waitForTimeout(200);
    await p.click('[data-testid="share-copy"]'); await p.waitForTimeout(200);
    ok(await p.locator('[data-testid="share-sheet"]').count() === 0, 'copier ferme la fenêtre');
    // 4. Offre poussée (Louis, Data analyst) : « Pourquoi » avec la fiche de poste
    await role('collab'); await go('accueil');
    await p.locator('[data-testid="mob-card"] .btn.primary').click(); await p.waitForTimeout(300);
    ok(await modal().locator('[data-testid="why-pushed"]').count() === 1, '« pourquoi » sur l’offre poussée');
    const parts = (await modal().locator('[data-testid="match-parts"]').textContent()) || '';
    ok(/(fiche de poste|job description)/i.test(parts) && /SQL/.test(parts), 'part fiche de poste dans la correspondance', parts);
    await modal().screenshot({ path: `/tmp/shots/cr-why-${tag}.png` });
    await close();
    // 5. Admin : seuil, espace carrière, carte, process depuis le pipeline
    await role('rh'); await go('parametrage', 'competences/mobilite');
    if (await p.locator('[data-testid="mob-min"]').count()) ok((await p.inputValue('[data-testid="mob-min"]')) === '60', 'seuil 60 % par défaut');
    await go('parametrage', 'recrutement/carriere');
    ok(await p.locator('[data-testid="adm-careers"]').count() === 1, 'réglage espace carrière');
    ok(/embed\.js/.test(await p.locator('[data-testid="cr-embed"]').textContent()), 'code d’intégration');
    const nb = await p.locator('[data-testid="adm-cr-blocks"] .crs-edit').count();
    await p.click('[data-testid="cr-add-process"]'); await p.waitForTimeout(200);
    ok(await p.locator('[data-testid="adm-cr-blocks"] .crs-edit').count() === nb + 1, 'process rédigé depuis le pipeline');
    await p.screenshot({ path: `/tmp/shots/cr-admin-${tag}.png`, fullPage: false });
    await p.click('[data-testid="adm-cr-tramo"]'); await p.waitForTimeout(200);
    ok(!(await p.locator('[data-testid="adm-cr-map"]').isChecked()), 'Tramo sans carte');
    await p.click('[data-testid="adm-cr-view"]'); await p.waitForTimeout(400);
    ok((await p.locator('[data-testid="careers-site"]').getAttribute('data-brand')) === 'tramo', 'site Tramo');
    ok(await p.locator('[data-testid="cr-map"]').count() === 0, 'pas de carte sur Tramo');
    ok(await p.locator('[data-testid="cr-f-region"]').count() === 0, 'pas de filtre région sur Tramo');
    // 6. Site carrière Orféo vu par un candidat : filtres, carte, candidature
    await role('recruteur'); await go('recrutement', 'job-data');
    const crBtn = p.locator('[data-testid="cr-open"]');
    if (await crBtn.count()) { await crBtn.first().click(); await p.waitForTimeout(400); } else await go('carriere', 'orfeo');
    ok(await p.locator('[data-testid="careers-site"][data-brand="orfeo"]').count() === 1, 'site Orféo depuis le recrutement');
    ok(await p.locator('.crs-block').count() >= 5, 'contenus culture, valeurs, process');
    ok(await p.locator('.crs-block.k-image').count() >= 1 && await p.locator('.crs-block.k-video').count() >= 1, 'image et vidéo');
    ok(await p.locator('.crs-offer[data-offer="smp-rec"]').count() === 0, 'offre interne absente du site public');
    await p.screenshot({ path: `/tmp/shots/cr-site-${tag}.png` });
    await p.locator('.pin[data-city="Lyon"] circle').click(); await p.waitForTimeout(200);
    const lyon = await p.locator('.crs-offer').allTextContents();
    ok(lyon.length >= 2 && lyon.every(x => /Lyon/.test(x)), 'filtre par la carte : Lyon', lyon.length);
    await p.locator('[data-testid="cr-map"]').screenshot({ path: `/tmp/shots/cr-map-${tag}.png` });
    await p.locator('.crs-offer[data-offer="job-data"]').click(); await p.waitForTimeout(300);
    ok(await p.locator('[data-testid="cr-detail"]').count() === 1, 'détail de l’offre');
    await p.click('[data-testid="cr-apply"]'); await p.waitForTimeout(200);
    ok(await p.locator('[data-testid="cr-send"]').isDisabled(), 'envoi bloqué tant que le formulaire est incomplet');
    await p.click('[data-testid="cr-demo"]'); await p.waitForTimeout(150);
    await modal().screenshot({ path: `/tmp/shots/cr-apply-${tag}.png` });
    await p.click('[data-testid="cr-send"]'); await p.waitForTimeout(250);
    ok(await p.locator('[data-testid="cr-done"]').count() === 1, 'confirmation au candidat');
    const c = await p.evaluate(() => window.__velaState().candidates.find(x => x.name === 'Hugo Lambert'));
    ok(c && c.source === 'Site carrière' && c.jobId === 'job-data', 'candidature dans le pipeline');
    await close();
    await go('recrutement', 'job-data');
    ok(await p.locator('.cand', { hasText: 'Hugo Lambert' }).count() >= 1, 'Hugo visible par la recruteuse');
    // 6 bis. Leïla postule sur l'offre du parcours (créée pendant la démo)
    await p.evaluate(() => window.__velaPatch(st => ({ jobs: [...st.jobs, { ...st.jobs.find(j => j.id === 'job-data'), id: 'job-po', title: 'Product owner', positionIds: ['pos-001'], publishedAt: st.today }] })));
    await p.selectOption('.rolepick select', 'journeh'); await p.waitForTimeout(400);
    ok(await p.locator('[data-testid="careers-site"]').count() === 1, 'Leïla candidate arrive sur le site carrière');
    ok(await p.locator('[data-testid="cr-leila"]').count() === 1, 'bandeau Leïla candidate');
    await go('accueil');
    ok(await p.locator('[data-testid="careers-site"]').count() === 1, 'candidate : pas d’autre page que le site carrière');
    await p.screenshot({ path: `/tmp/shots/cr-leila-site-${tag}.png` });
    await p.locator('.crs-offer[data-offer="job-po"]').click(); await p.waitForTimeout(300);
    await p.click('[data-testid="cr-apply"]'); await p.waitForTimeout(200);
    ok(/Leïla/.test(await p.locator('[data-testid="cr-demo"]').textContent()), 'démo : remplir comme Leïla');
    await p.click('[data-testid="cr-demo"]'); await p.waitForTimeout(150);
    await modal().screenshot({ path: `/tmp/shots/cr-leila-${tag}.png` });
    await p.click('[data-testid="cr-send"]'); await p.waitForTimeout(250);
    const le = await p.evaluate(() => window.__velaState().candidates.filter(x => x.name === 'Leïla Karimi'));
    ok(le.length === 1 && le[0].id === 'cand-journeh' && le[0].siteApplied && le[0].appliedAt === '2026-12-03' && le[0].source === 'Site carrière', 'Leïla postule, sans doublon', JSON.stringify(le.map(x => [x.id, x.appliedAt])));
    await close();
    await p.locator('.crs-offer[data-offer="job-po"]').click(); await p.waitForTimeout(300);
    ok(await p.locator('[data-testid="cr-apply"]').isDisabled(), 'déjà postulé');
    await close();
    await role('recruteur');

    // 7. Voix
    let r = await say(T('Ouvre le site carrière Tramo', 'Open the Tramo careers site'));
    ok(/Tramo/.test(r) && (await p.locator('[data-testid="careers-site"][data-brand="tramo"]').count()) === 1, 'voix : site carrière', r);
    await closeAi();
    r = await say(T('Partage l’offre data analyst produit', 'Share the product data analyst job'));
    ok(await p.locator('[data-testid="share-sheet"]').count() === 1, 'voix : partager une offre', r);
    await close(); await closeAi();
    await p.close();
  }
  console.log(errs.length ? 'ERRS ' + errs.join('\n') : 'no page errors');
  console.log(bad ? `${bad} échec(s)` : 'tout est vert');
  await b.close(); process.exit(bad || errs.length ? 1 : 0);
})();
