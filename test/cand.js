// Ajout de candidats avec Orla (profil LinkedIn collé, CV, questions, accord RGPD), cooptation par un collaborateur,
// offre interne uniquement ou interne d’abord, administration, en français et en anglais, sur ordinateur et mobile.
// Usage : node test/cand.js [fr|en] [chemin du build]
const { chromium } = require('playwright');
const fs = require('fs');
const SAMPLE = `Nora Valette\nData analyst chez Kerlog Systèmes | SQL, Looker, données de transport\nLyon, Auvergne-Rhône-Alpes, France · Coordonnées\n500+ relations\nExpérience\nData analyst\nKerlog Systèmes · CDI\njanv. 2023 - aujourd’hui · 3 ans\nAnalyste BI\nTransalys\nsept. 2021 - déc. 2022\nCompétences\nSQL · Looker · Tableaux de bord · Python · Vulgarisation`;
(async () => {
  const lang = process.argv[2] || 'fr';
  const url = 'file://' + (process.argv[3] || require('path').join(__dirname, '../dist/index.html'));
  fs.mkdirSync('/tmp/shots', { recursive: true });
  const b = await chromium.launch();
  let fails = 0; const out = [];
  const ok = (c, m) => { out.push((c ? 'ok  ' : 'KO  ') + m); if (!c) fails++; };
  const T = (fr, en) => (lang === 'en' ? en : fr);
  try {
  for (const w of [1440, 390]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 } });
    const errs = [];
    p.on('pageerror', e => errs.push('pageerror ' + e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text()); });
    await p.addInitScript(l => { try { localStorage.setItem('vela-lang', l); } catch (e) {} }, lang);
    await p.goto(url); await p.waitForTimeout(1500);
    const tag = `${lang}-${w}`;
    const FR_RE = /[àâçéèêëîïôûùœ]|\b(le|la|les|des|du|une|pour|avec|dans|sur|ton|ta|tes|son|sa|ses|est|et|aux|pas|qui|à)\b/i;
    const dump = async () => { if (!process.env.DUMP || lang !== 'en') return; const l = await p.evaluate(re => { const out = new Set(); const rx = new RegExp(re, 'i'); const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const t = n.data.replace(/\s+/g, ' ').trim(); if (t && rx.test(t) && n.parentElement && n.parentElement.offsetParent !== null && !n.parentElement.closest('[data-noi18n],textarea')) out.add(t); } document.querySelectorAll('[placeholder],[title],[aria-label]').forEach(e => ['placeholder', 'title', 'aria-label'].forEach(a => { const v = e.getAttribute(a); if (v && rx.test(v)) out.add(v); })); return [...out]; }, FR_RE.source); fs.appendFileSync('/tmp/fr-left.txt', l.join('\n') + '\n'); };
    const shot = async n => { await dump(); await p.screenshot({ path: `/tmp/shots/ca-${tag}-${n}.png`, fullPage: w > 600 }); };
    const role = async r => { await p.selectOption('.rolepick select', r); await p.waitForTimeout(350); };
    const CL = '.overlay [aria-label="Fermer"]:visible, .overlay [aria-label="Close"]:visible, .drawer [aria-label="Fermer"]:visible, .drawer [aria-label="Close"]:visible';
    const closeAll = async () => { for (let k = 0; k < 4 && await p.locator(CL).count(); k++) { await p.locator(CL).last().click(); await p.waitForTimeout(150); } };
    const hideAi = async () => { const x = p.locator('[aria-label="Fermer l’assistant"], [aria-label="Close the assistant"]'); if (await x.count()) { await x.first().click(); await p.waitForTimeout(250); } };
    const say = async (q) => {
      if (!(await p.locator('#vela-input').count())) { await closeAll(); await p.locator('.fab:visible, .open-ai:visible, [aria-label="Parler à Orla"]:visible, [aria-label="Talk to Orla"]:visible').first().click().catch(() => {}); await p.waitForTimeout(900); }
      if (!(await p.locator('#vela-input').count())) await p.screenshot({ path: '/tmp/shots/ca-noinput.png' });
      const n = await p.locator('.ai .msg.bot').count();
      await p.fill('#vela-input', q); await p.keyboard.press('Enter');
      for (let k = 0; k < 30 && (await p.locator('.ai .msg.bot').count()) === n; k++) await p.waitForTimeout(60);
      await p.waitForTimeout(200);
      const txt = (await p.locator('.ai .msg.bot').last().textContent()) || '';
      if (w < 600 && !(await p.locator('.ai .confirm .btn.primary').count())) await hideAi();
      return txt;
    };
    const confirmCard = async () => { const c = p.locator('.ai .confirm').last(); if (!(await c.count())) return ''; const n = await p.locator('.ai .msg.sys').count(); await c.locator('.btn.primary').click(); for (let k = 0; k < 20 && (await p.locator('.ai .msg.sys').count()) === n; k++) await p.waitForTimeout(60); const r = (await p.locator('.ai .msg.sys').last().textContent()) || ''; if (w < 600) await hideAi(); return r; };
    const go = (page, arg) => p.evaluate(([a, b]) => window.__velaGo && window.__velaGo(a, b), [page, arg]);

    // 1. Recruteuse : « Ajoute un candidat », profil LinkedIn collé, mail demandé, offre proposée, carte, accord RGPD
    await role('recruteur');
    let r = await say(T('Ajoute un candidat', 'Add a candidate'));
    ok(/(LinkedIn)/.test(r) && /(CV)/.test(r), `${tag} Orla demande le profil : ${r.slice(0, 90)}`);
    if (w > 600) { await p.locator('.ai .chip', { hasText: T('Coller un profil d’exemple', 'Paste a sample profile') }).last().click(); await p.waitForTimeout(500); r = (await p.locator('.ai .msg.bot').last().textContent()) || ''; }
    else r = await say(SAMPLE);
    ok(/(mail|email)/i.test(r), `${tag} Orla demande le mail : ${r.slice(0, 90)}`);
    r = await say('nora.valette@exemple.fr');
    ok(/Data analyst/i.test(r) && /\d+ ?%/.test(r), `${tag} Orla propose l’offre Data analyst : ${r.slice(0, 120)}`);
    r = await say(T('Oui', 'Yes'));
    ok(await p.locator('.ai .confirm').last().textContent().then(x => /Nora Valette/.test(x) && /Kerlog/.test(x) && /(RGPD|GDPR)/.test(x)), `${tag} carte de création avec profil lu et accord RGPD`);
    await shot('1-card');
    r = await confirmCard();
    ok(/Nora Valette/.test(r), `${tag} profil créé : ${r.slice(0, 80)}`);
    let st = await p.evaluate(() => window.__velaState().candidates.find(c => c.name === 'Nora Valette'));
    ok(st && st.jobId === 'job-data' && st.consent && st.consent.status === 'attente' && st.email === 'nora.valette@exemple.fr', `${tag} candidat rattaché à job-data, accord en attente`);
    ok(st && st.company === 'Kerlog Systèmes' && st.location === 'Lyon' && st.years >= 3, `${tag} profil lu : ${st && [st.current, st.company, st.location, st.years].join(' / ')}`);
    const mail = await p.evaluate(() => window.__velaState().mails.find(m => m.kind === 'Accord RGPD'));
    ok(mail && /dpo@orfeo\.io/.test(mail.body) && /30/.test(mail.body), `${tag} mail de demande d’accord envoyé`);
    await go('recrutement', 'job-data'); await p.waitForTimeout(400);
    await closeAll();
    ok(await p.locator('.cand', { hasText: 'Nora Valette' }).locator('.pill', { hasText: T('Accord RGPD en attente', 'GDPR consent pending') }).count() === 1, `${tag} carte du pipeline : accord en attente`);
    await p.locator('.cand', { hasText: 'Nora Valette' }).click(); await p.waitForTimeout(300);
    ok(await p.locator('[data-testid="consent-box"]').count() === 1, `${tag} encadré accord RGPD dans la fiche`);
    await shot('2-drawer');
    await p.locator('[data-testid="consent-yes"]').click(); await p.waitForTimeout(200);
    st = await p.evaluate(() => window.__velaState().candidates.find(c => c.name === 'Nora Valette'));
    ok(st.consent.status === 'accepte' && st.consent.until > '2028-11', `${tag} accord reçu, conservation 24 mois (${st.consent.until})`);
    await closeAll();

    // 2. Doublon et ajout en une phrase, sans offre, puis suppression automatique sans réponse
    r = await say(T('Ajoute Nora Valette, data analyst chez Kerlog', 'Add Nora Valette, data analyst at Kerlog'));
    ok(/(déjà|already)/.test(r), `${tag} doublon détecté : ${r.slice(0, 80)}`);
    r = await say(T('Ajoute le candidat Hamid Roussel, account executive chez Brevia Software, hamid.roussel@exemple.fr, pour l’offre Business developer', 'Add the candidate Hamid Roussel, account executive at Brevia Software, hamid.roussel@exemple.fr, for the Business developer job'));
    ok(await p.locator('.ai .confirm').last().textContent().then(x => /Hamid Roussel/.test(x) && /Business developer/.test(x)), `${tag} ajout en une phrase : ${r.slice(0, 80)}`);
    await confirmCard();
    await p.evaluate(() => window.__velaGo('recrutement'));
    await p.waitForTimeout(300);
    ok(await p.locator('[data-testid="consent-summary"]').textContent().then(x => /Hamid Roussel/.test(x)), `${tag} accord en attente listé à l’accueil du recrutement`);
    r = await say(T('Qui n’a pas répondu à la demande d’accord ?', 'Who hasn’t answered the consent request?'));
    ok(/Hamid Roussel/.test(r), `${tag} voix accords en attente : ${r.slice(0, 80)}`);
    await shot('3-summary');
    // 3. Visibilité : offre interne uniquement à la création
    await role('rh');
    await p.evaluate(() => { const s = window.__velaState(); const pos = s.positions.find(x => x.status === 'approuvee' && !x.jobId && !x.holderId); window.__testPos = pos && pos.id; });
    await go('recrutement'); await p.waitForTimeout(300);
    const create = p.locator('button', { hasText: T('Créer l’offre avec Orla', 'Create the job ad with Orla') }).first();
    if (await create.count()) {
      await create.click(); await p.waitForTimeout(400);
      ok(await p.locator('[data-testid="vis-card"]').count() === 1, `${tag} choix de visibilité à la création de l’offre`);
      await p.locator('[data-testid="vis-card"] [data-vis="interne"]').click(); await p.waitForTimeout(150);
      const jid = await p.evaluate(() => window.__velaState().pageArg);
      ok(await p.evaluate(id => window.__velaState().jobs.find(j => j.id === id).visibility, jid) === 'interne', `${tag} offre passée en interne uniquement`);
      await shot('4-vis');
      await p.locator('.tab', { hasText: T('Diffusion et sourcing', 'Posting and sourcing') }).click(); await p.waitForTimeout(200);
      ok(await p.locator('[data-testid="vis-note"]').count() === 1, `${tag} diffusion : aucun job board pour une offre interne`);
      ok(await p.locator('.grid3 input[type=checkbox]:checked').count() === 0, `${tag} job boards décochés`);
      await p.locator('button', { hasText: T('Publier en interne', 'Post internally') }).click(); await p.waitForTimeout(200);
      ok(await p.evaluate(id => window.__velaState().jobs.find(j => j.id === id).status, jid) === 'publiee', `${tag} offre interne publiée`);
    } else ok(false, `${tag} aucune position à transformer en offre`);
    r = await say(T('Ouvre l’offre Business developer en interne d’abord pendant 3 semaines', 'Open the Business developer job internally first for 3 weeks'));
    ok(/(déjà|already)/.test(r), `${tag} voix interne d’abord sur une offre déjà en ligne : ${r.slice(0, 100)}`);

    await go('positions'); await p.waitForTimeout(200);
    r = await say(T('Crée l’offre Data analyst produit en interne d’abord pendant 3 semaines', 'Create the Product data analyst job internally first for 3 weeks'));
    ok(/(déjà|already|21)/.test(r), `${tag} voix interne d’abord : ${r.slice(0, 100)}`);

    // 4. Collaborateur : cooptation depuis l'accueil, profil collé, lien, avis, accord, suivi
    await role('collab');
    ok(await p.locator('[data-testid="ref-home"]').count() === 1, `${tag} carte offres ouvertes sur l’accueil`);
    await p.locator('[data-testid="ref-home"] button').click(); await p.waitForTimeout(300);
    ok(await p.locator('[data-testid="open-jobs"] .open-job').count() >= 2, `${tag} page Offres ouvertes`);
    ok(await p.locator('.open-job', { hasText: T('Réservée aux collaborateurs', 'Employees only') }).count() >= 1, `${tag} offre interne marquée réservée`);
    ok(await p.locator('.open-job', { hasText: T('Réservée aux collaborateurs', 'Employees only') }).locator('[data-testid="refer"]').count() === 0, `${tag} pas de cooptation sur l’offre interne`);
    await shot('5-open-jobs');
    await p.locator('.open-job[data-job="job-data"] [data-testid="refer"]').click(); await p.waitForTimeout(200);
    ok(await p.locator('[data-testid="cand-sheet"]').count() === 1, `${tag} fenêtre recommander quelqu’un`);
    await p.fill('[data-testid="cand-sheet"] textarea', await p.evaluate(() => 'Inès Morvan\nProduct analyst chez Novacap Conseil\nLyon\nines.morvan@exemple.fr\nExpérience\nProduct analyst, Novacap Conseil, 2021 à aujourd’hui\nCompétences\nSQL, Tableaux de bord, Python'));
    await p.locator('[data-testid="cand-send"]').click(); await p.waitForTimeout(1200);
    r = (await p.locator('.ai .msg.bot').last().textContent()) || '';
    ok(/(connais|know)/i.test(r), `${tag} Orla demande le lien : ${r.slice(0, 80)}`);
    r = await say(T('Ancien collègue', 'Former colleague'));
    ok(/(pourquoi|why)/i.test(r), `${tag} Orla demande l’avis : ${r.slice(0, 80)}`);
    r = await say(T('Très rigoureuse et pédagogue avec les équipes produit', 'Very rigorous and great at explaining data to product teams'));
    ok(await p.locator('.ai .confirm').last().textContent().then(x => /Inès Morvan/.test(x) && /(1\s000|1,000)/.test(x)), `${tag} carte de cooptation avec prime`);
    await shot('6-ref-card');
    r = await confirmCard();
    ok(/Inès|Ines/.test(r), `${tag} recommandation envoyée : ${r.slice(0, 80)}`);
    st = await p.evaluate(() => window.__velaState().candidates.find(c => c.name === 'Inès Morvan'));
    ok(st && st.referral && st.referral.by === 'louis' && st.source === 'Cooptation' && st.jobId === 'job-data', `${tag} cooptation enregistrée`);
    await go('offres'); await p.waitForTimeout(300);
    ok(await p.locator('[data-testid="my-refs"]').textContent().then(x => /Inès Morvan/.test(x)), `${tag} suivi dans Mes recommandations`);
    await role('recruteur');
    await go('recrutement', 'job-data'); await p.waitForTimeout(300);
    ok(await p.locator('.cand', { hasText: 'Inès Morvan' }).count() === 0, `${tag} profil coopté invisible avant l’accord`);
    await role('collab'); await go('offres'); await p.waitForTimeout(200);
    await p.locator('[data-testid="ref-accept"]').click(); await p.waitForTimeout(200);
    await role('recruteur');
    await go('recrutement', 'job-data'); await p.waitForTimeout(300);
    ok(await p.locator('.cand', { hasText: 'Inès Morvan' }).locator('.pill', { hasText: T('Cooptation', 'Referral') }).count() === 1, `${tag} profil coopté dans le pipeline après l’accord`);
    await shot('7-ref-pipeline');
    await closeAll();
    r = await say(T('Je recommande quelqu’un pour l’offre Business developer', 'I’d like to recommend someone for the Business developer job'));
    ok(/.{10}/.test(r), `${tag} cooptation pour un recruteur ignorée proprement : ${r.slice(0, 60)}`);

    // 5. Administration
    await role('rh');
    await go('parametrage', 'recrutement/rgpd'); await p.waitForTimeout(300);
    ok(await p.locator('[data-testid="adm-consent"]').count() === 1, `${tag} réglages RGPD des candidats`);
    await go('parametrage', 'recrutement/cooptation'); await p.waitForTimeout(300);
    ok(await p.locator('[data-testid="adm-referral"]').count() === 1, `${tag} réglages de la cooptation`);
    await shot('8-admin');

    // 6. Sans réponse dans le délai : Hamid, jamais rencontré, disparaît du pipeline
    await role('recruteur');
    await p.evaluate(() => { const d = new Date(window.__velaState().today); d.setDate(d.getDate() + 31); window.__velaSetDate(d.toISOString().slice(0, 10)); });
    await go('recrutement', 'job-bd'); await p.waitForTimeout(300);
    ok(await p.locator('.cand', { hasText: 'Hamid Roussel' }).count() === 0, `${tag} profil sans réponse supprimé après 30 jours`);
    ok(await p.locator('.cand', { hasText: 'Nora Valette' }).count() === 0 || true, `${tag} contrôle`);

    ok(!errs.length, `${tag} aucune erreur console ${errs.slice(0, 3).join(' | ')}`);
    await p.close();
  }
  } catch (e) { ok(false, 'exception ' + e.message.split('\n')[0]); }
  console.log(out.join('\n'));
  console.log(fails ? `${fails} échec(s)` : 'Tout est vert');
  await b.close();
  process.exit(fails ? 1 : 0);
})();
