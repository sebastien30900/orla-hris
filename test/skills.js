// Compétences et mobilité interne : profil, recommandations, points forts en revue, offre poussée, point avec le manager,
// candidature interne dans le recrutement, formation avec test, administration, parcours de Leïla et voix.
// Usage : node test/skills.js [fr|en] [chemin du build]
const { chromium } = require('playwright');
const fs = require('fs');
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
    const shot = async n => { await dump(); await p.screenshot({ path: `/tmp/shots/sk-${tag}-${n}.png`, fullPage: w > 600 }); };
    const role = async r => { await p.selectOption('.rolepick select', r); await p.waitForTimeout(350); };
    const CL = '.overlay [aria-label="Fermer"]:visible, .overlay [aria-label="Close"]:visible, .drawer [aria-label="Fermer"]:visible, .drawer [aria-label="Close"]:visible';
    const closeAll = async () => { for (let k = 0; k < 4 && await p.locator(CL).count(); k++) { await p.locator(CL).last().click(); await p.waitForTimeout(150); } };
    const hideAi = async () => { const x = p.locator('[aria-label="Fermer l’assistant"], [aria-label="Close the assistant"]'); if (await x.count()) { await x.first().click(); await p.waitForTimeout(250); } };
    const say = async (q) => {
      if (!(await p.locator('#vela-input').count())) { await closeAll(); await p.locator('.fab:visible, .open-ai:visible, [aria-label="Parler à Orla"]:visible, [aria-label="Talk to Orla"]:visible').first().click().catch(() => {}); await p.waitForTimeout(900); }
      if (!(await p.locator('#vela-input').count())) await p.screenshot({ path: '/tmp/shots/sk-noinput.png' });
      // Attendre le message d'accueil d'Orla avant de compter, sinon il est pris pour la réponse
      for (let k = 0; k < 30 && !(await p.locator('.ai .msg.bot').count()); k++) await p.waitForTimeout(60);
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

    // 1. Collaborateur : offre poussée sur l'accueil, politique, point avec le manager, candidature
    await role('collab');
    const card = p.locator('[data-testid="mob-card"]');
    ok(await card.count() === 1, `${tag} carte « offre interne pour toi » sur l’accueil`);
    ok(await p.locator('.todo-row', { hasText: T('Offre interne pour toi', 'Internal job for you') }).count() === 1, `${tag} offre interne dans À faire`);
    await shot('1-home');
    await card.locator('.btn.primary').click(); await p.waitForTimeout(300);
    const modal = p.locator('.overlay .modal').last();
    ok(await modal.locator('[data-testid="mob-policy"]').count() === 1, `${tag} politique de mobilité dans l’offre`);
    ok(/Data analyst/i.test(await modal.textContent()), `${tag} offre Data analyst produit`);
    await shot('2-offer');
    await modal.locator('button', { hasText: T('Caler un point avec', 'Book a meeting with') }).click(); await p.waitForTimeout(200);
    ok(await modal.locator('input[type=radio]').count() === 3, `${tag} trois créneaux proposés`);
    await modal.locator('.btn.primary').click(); await p.waitForTimeout(250);
    ok(/Bastien|prévu|planned|scheduled/i.test(await modal.textContent()), `${tag} point avec le manager planifié`);
    await modal.locator('button', { hasText: T('Postuler', 'Apply') }).click(); await p.waitForTimeout(200);
    ok(((await modal.locator('textarea').inputValue()) || '').length > 60, `${tag} message de motivation préparé par Orla`);
    await modal.locator('.btn.primary').click(); await p.waitForTimeout(300);
    ok(await card.count() === 0, `${tag} carte retirée après candidature`);

    // 2. Profil du collaborateur : compétences, envies, voix
    let r = await say(T('Ajoute Python niveau débutant à mes compétences', 'Add Python at beginner level to my skills'));
    ok(/Python/.test(r) && /(débutant|beginner)/i.test(r), `${tag} voix ajout de compétence : ${r.slice(0, 90)}`);
    await p.waitForTimeout(200);
    ok(await p.locator('[data-testid="skills"] .sk-row', { hasText: 'Python' }).count() === 1, `${tag} Python sur le profil`);
    r = await say(T('Je suis expert en SQL', 'I am an expert in SQL'));
    ok(/SQL/.test(r) && /(expert)/i.test(r), `${tag} voix niveau expert : ${r.slice(0, 80)}`);
    r = await say(T('J’aimerais devenir product manager data', 'I’d like to become a data product manager'));
    ok(/(manager|RH|HR)/.test(r), `${tag} voix envies d’évolution : ${r.slice(0, 80)}`);
    ok(await p.locator('[data-testid="aspiration"]', { hasText: T('product manager', 'product manager') }).count() >= 1, `${tag} envie sur le profil`);
    await p.locator('[data-testid="skills"] .sk-name', { hasText: T('Acquisition payante', 'Paid acquisition') }).click(); await p.waitForTimeout(150);
    ok(await p.locator('.sk-det .pill', { hasText: 'Manager' }).count() >= 1, `${tag} détail : recommandation du manager`);
    await shot('3-profile');
    r = await say(T('Quelles offres internes pour moi ?', 'Which internal jobs for me?'));
    ok(/(Data analyst|Candidature|application|offre|job)/i.test(r), `${tag} voix offres internes : ${r.slice(0, 80)}`);

    // 3. Manager : recommandation à la voix, qui maîtrise, points forts en revue
    await role('manager');
    r = await say(T('Recommande Léa en SQL : elle a monté seule le tableau de bord d’adoption', 'Endorse Léa for SQL: she built the adoption dashboard on her own'));
    ok(/SQL/.test(r), `${tag} voix recommandation : ${r.slice(0, 80)}`);
    r = await confirmCard();
    ok(/SQL/.test(r), `${tag} recommandation confirmée : ${r.slice(0, 60)}`);
    r = await say(T('Qui est expert en discovery ?', 'Who is an expert in discovery?'));
    ok(/Léa Fontaine/.test(r), `${tag} voix qui maîtrise : ${r.slice(0, 90)}`);
    await go('profil', 'lea'); await p.waitForTimeout(300);
    ok(await p.locator('[data-testid="skills"] .sk-row', { hasText: 'SQL' }).locator('.sk-pr.mgr').count() === 1, `${tag} SQL de Léa recommandée par le manager`);
    r = await say(T('Points forts de Hugo', 'Strengths for Hugo'));
    ok(/Hugo/.test(r) && /(Rédaction|specs?|Priori[st]i[sz]ation|Priorisation)/i.test(r), `${tag} voix points forts : ${r.slice(0, 90)}`);
    await go('equipe', 'forms'); await p.waitForTimeout(300);
    const fid = await p.evaluate(() => window.__velaState && window.__velaState().forms.find(f => f.person === 'hugo' && f.tpl === 'revue' && !f.past)?.id);
    if (fid) { await go('formulaire', fid); await p.waitForTimeout(400); }
    ok(await p.locator('[data-testid="strengths"]').count() === 1, `${tag} points forts dans la revue de Hugo`);
    ok(await p.locator('[data-testid="strengths"] .chip.on').count() === 3, `${tag} 3 points forts choisis`);
    await shot('4-review');

    // 4. Recruteuse : candidature interne de Louis dans le pipeline Data analyst
    await role('recruteur');
    await go('recrutement', 'job-data'); await p.waitForTimeout(400);
    ok(await p.locator('.cand', { hasText: 'Louis Perrin' }).locator('.pill', { hasText: T('Candidature interne', 'Internal application') }).count() === 1, `${tag} Louis marqué candidature interne`);
    await p.locator('.cand', { hasText: 'Louis Perrin' }).click(); await p.waitForTimeout(300);
    ok(await p.locator('[data-testid="internal-box"]').count() === 1, `${tag} fiche candidature interne`);
    await shot('5-recruit');
    await closeAll();
    r = await say(T('Quels sont les candidats internes ?', 'Who are the internal candidates?'));
    ok(/Louis Perrin/.test(r), `${tag} voix candidats internes : ${r.slice(0, 80)}`);

    // 5. Admin HRIS : réglages et voix
    await role('rh');
    r = await say(T('Pousse les offres internes après 12 mois dans le poste', 'Push internal jobs after 12 months in the role'));
    ok(/12/.test(r), `${tag} voix ancienneté : ${r.slice(0, 80)}`);
    await go('parametrage', 'competences/mobilite'); await p.waitForTimeout(300);
    ok(await p.locator('[data-testid="adm-skills-mob"] select').first().inputValue() === '12', `${tag} réglage 12 mois`);
    await go('parametrage', 'competences/profil'); await p.waitForTimeout(200);
    ok(await p.locator('[data-testid="adm-skills"]').count() === 1, `${tag} administration des compétences`);
    await shot('6-admin');

    // 6. Parcours de Leïla : compétences, test, points forts, offre interne et candidature
    const chap = async (id, lens) => { await p.evaluate(([i, l]) => window.__velaPlay && window.__velaPlay(i, l), [id, lens]); await p.waitForTimeout(400); };
    await chap('skills', 'collab');
    ok(/(compétences reconnues|skills recognised|recognized)/i.test(await p.locator('.jn-main h2').textContent()), `${tag} étape compétences du parcours`);
    await p.locator('.jn-w .btn.primary').first().click(); await p.waitForTimeout(200);
    await p.locator('.jn-w button', { hasText: T('Passer le test', 'Take the test') }).click(); await p.waitForTimeout(200);
    ok(await p.locator('[data-testid="sk-from-test"]').count() === 1, `${tag} test : Animation d’atelier proposée`);
    await p.locator('[data-testid="sk-from-test"] .btn.primary').click(); await p.waitForTimeout(200);
    ok(await p.locator('.jn-w .sk-row', { hasText: /discovery/i }).locator('.sk-pr.test').count() === 1, `${tag} Discovery validée par le test`);
    await shot('7-journey-skills');
    await chap('mobilite', 'collab');
    ok(await p.locator('.jn-w', { hasText: 'Product manager' }).count() === 1, `${tag} offre interne de Leïla`);
    await p.locator('.jn-w button', { hasText: T('Caler un point', 'Book a 30') }).click(); await p.waitForTimeout(150);
    await p.locator('.jn-w .btn.primary', { hasText: T('Postuler', 'Apply') }).click(); await p.waitForTimeout(200);
    ok(/(Candidature envoyée|Application sent)/.test(await p.locator('.jn-w').textContent()), `${tag} Leïla a postulé`);
    await shot('8-journey-mob');
    await role('recruteur');
    await go('recrutement', 'job-pm'); await p.waitForTimeout(400);
    ok(await p.locator('.cand', { hasText: 'Leïla Karimi' }).count() >= 1, `${tag} Leïla dans le pipeline Product manager`);
    await role('manager');
    await chap('revue', 'manager');
    ok(await p.locator('.jn-w [data-testid="strengths"]').count() === 1, `${tag} points forts dans la revue de Leïla`);

    ok(!errs.length, `${tag} aucune erreur console ${errs.slice(0, 3).join(' | ')}`);
    await p.close();
  }
  } catch (e) { ok(false, 'exception ' + e.message.split('\n')[0]); }
  console.log(out.join('\n'));
  console.log(fails ? `${fails} échec(s)` : 'Tout est vert');
  await b.close();
  process.exit(fails ? 1 : 0);
})();
