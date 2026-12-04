// Recrutement : origine des profils suggérés, CV pour les candidats de la base, profil LinkedIn pour les autres, intégration LinkedIn Recruiter.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const FRW = /(^|[\s(«“'’])(le|la|les|des|du|une|est|pour|avec|dans|sur|pas|ton|ta|tes|vous|nous|à|été|aux|qui|que|cette|ses|leur|déjà|après|avant|sous|jours|poste|équipe|au|de|chez|ans|et|ou|mois|en)(?=[\s,.;:!?)»”]|$)/i;
(async () => {
  const lang = process.argv[2] || 'fr';
  const FR = lang === 'fr';
  const T = (fr, en) => (FR ? fr : en);
  const shots = path.join(__dirname, 'v16'); fs.mkdirSync(shots, { recursive: true });
  const b = await chromium.launch(); const errs = []; let bad = 0; const left = new Set();
  const check = (ok, label, extra = '') => { if (!ok) bad++; console.log(ok ? 'ok ' : 'KO ', label, extra ? '\n      ' + String(extra).slice(0, 400) : ''); };
  for (const [vp, W] of [['d', 1440], ['m', 390]]) {
    const p = await b.newPage({ viewport: { width: W, height: vp === 'd' ? 900 : 844 }, deviceScaleFactor: 1 });
    p.on('pageerror', e => errs.push(vp + ': ' + e.message));
    await p.addInitScript((l) => { try { localStorage.setItem('vela-lang', l); } catch (e) {} }, lang);
    await p.goto('file:///home/user/hris/dist/index.html'); await p.waitForTimeout(2500);
    const role = async (r) => { await p.selectOption('.rolepick select', r); await p.waitForTimeout(400); };
    const wide = async () => p.evaluate(() => document.documentElement.scrollWidth);
    const scan = async (sel) => { if (FR) return; const t = await p.locator(sel).allInnerTexts(); for (const x of t.join('\n').split('\n')) { const s = x.trim(); if (s && FRW.test(s) && !/Orféo|Vela/.test(s.replace(/\b(Orféo|Vela)\b/g, '')) ) left.add(sel + ' | ' + s.slice(0, 140)); } };
    const closeTop = async () => { await p.locator('.overlay').last().locator('.modal-h button[aria-label]').click(); await p.waitForTimeout(200); };
    const go = async (fr, en) => {
      const f = ([a, b]) => { const l = [...document.querySelectorAll('.nav-item, .bottom-nav button')].filter(x => x.offsetParent); const x = l.find(x => x.textContent.trim().endsWith(a) || x.textContent.trim().endsWith(b)); if (x) { x.click(); return true; } return false; };
      if (!(await p.evaluate(f, [fr, en])) && vp === 'm') { await p.click('.bottom-nav button:last-child').catch(() => {}); await p.waitForTimeout(250); await p.evaluate(f, [fr, en]); }
      await p.waitForTimeout(400);
    };

    // 1. Recruteuse : vivier trop maigre sur l'offre Data analyst
    await role('recruteur');
    if (vp === 'm' && await p.locator('.ai').count()) await p.locator('.ai .ai-h button[aria-label]').last().click().catch(() => {});
    await p.locator(`.todo-row:has-text("${T('Vivier trop maigre', 'Thin talent pool')}")`).first().click(); await p.waitForTimeout(500);
    const tp = p.locator('[data-testid=thin-pipeline]');
    check(await tp.count() === 1, vp + ' bandeau vivier trop maigre');
    check(await tp.locator('.li-link').count() === 2 && await tp.locator('.li-cv').count() === 2, vp + ' 2 profils LinkedIn avec lien, 2 profils de la base avec CV', `${await tp.locator('.li-link').count()} / ${await tp.locator('.li-cv').count()}`);
    await tp.scrollIntoViewIfNeeded(); await tp.screenshot({ path: path.join(shots, `li-thin-${vp}-${lang}.png`) });
    await scan('[data-testid=thin-pipeline]');
    // Interne : nom → CV
    await tp.locator('[data-sug="int-manon"]').click(); await p.waitForTimeout(300);
    check(await p.locator('[data-testid=cv-sheet]').count() === 1 && /Mobilité interne|Internal move/.test(await p.locator('.overlay .modal').last().innerText()), vp + ' interne : le nom ouvre le CV');
    await scan('.overlay .modal'); await closeTop();
    // Vivier : nom → CV, avec l'historique
    await tp.locator('[data-sug="viv-adrien"]').click(); await p.waitForTimeout(300);
    const cvTxt = await p.locator('.overlay .modal').last().innerText();
    check(/vivier Orféo|Orféo talent pool/.test(cvTxt) && /recontact|contacted again/.test(cvTxt), vp + ' vivier : CV avec la candidature passée', cvTxt.slice(0, 200));
    check(!/linkedin\.com/.test(cvTxt), vp + ' vivier : pas de lien LinkedIn');
    await p.screenshot({ path: path.join(shots, `li-cv-${vp}-${lang}.png`) });
    await scan('.overlay .modal'); await closeTop();
    // LinkedIn : lien → fiche, puis ajout au pipeline → le nom ouvre le CV
    await tp.locator('.thin-prof', { hasText: 'Sofia Mendes' }).locator('.li-link').click(); await p.waitForTimeout(300);
    const li = p.locator('[data-testid=li-sheet]');
    check(await li.count() === 1 && /linkedin\.com\/in\/sofia-mendes-demo/.test(await li.innerText()), vp + ' LinkedIn : fiche du profil');
    await p.screenshot({ path: path.join(shots, `li-sheet-${vp}-${lang}.png`) });
    await scan('.overlay .modal');
    check(await wide() <= W + 1, vp + ' pas de défilement horizontal (fiche LinkedIn)', await wide());
    await p.locator('.overlay .modal-f button', { hasText: T('Ajouter au pipeline', 'Add to pipeline') }).click(); await p.waitForTimeout(300);
    check(await p.locator('.overlay .modal-f button', { hasText: T('Voir le CV', 'View CV') }).count() === 1, vp + ' profil exporté : bouton Voir le CV');
    await closeTop();
    if (await tp.count()) {
      await tp.locator('[data-sug="li-5"]').click(); await p.waitForTimeout(300);
      check(await p.locator('[data-testid=cv-sheet]').count() === 1, vp + ' profil exporté : le nom ouvre le CV');
      await closeTop();
    } else check(true, vp + ' profil exporté : vivier assez fourni, bandeau retiré');
    check(await p.locator('.cand', { hasText: 'Sofia Mendes' }).count() === 1, vp + ' Sofia Mendes dans le pipeline');

    // 2. Offre Business developer : profils suggérés dans Diffusion et sourcing
    await p.locator('.tab', { hasText: T('Diffusion et sourcing', 'Posting and sourcing') }).click(); await p.waitForTimeout(300);
    const sg = p.locator('[data-testid=suggested]');
    check(await sg.locator('.sug-row').count() === 4, vp + ' offre Data : 4 profils suggérés', await sg.locator('.sug-row').count());
    await role('drh');
    await go('Recrutement', 'Recruiting');
    if (vp === 'd') {
      await p.locator('.job-row', { hasText: 'Business developer' }).first().click(); await p.waitForTimeout(400);
      await p.locator('.tab', { hasText: T('Diffusion et sourcing', 'Posting and sourcing') }).click().catch(() => {}); await p.waitForTimeout(300);
      check(await sg.locator('.sug-row[data-origin=vivier]').count() === 2 && await sg.locator('.sug-row[data-origin=linkedin]').count() === 4, vp + ' offre BD : 2 du vivier puis 4 de LinkedIn', await sg.locator('.sug-row').count());
      await sg.screenshot({ path: path.join(shots, `li-suggested-${lang}.png`) });
      await scan('[data-testid=suggested]');
      await sg.locator('.sug-row').first().locator('button', { hasText: T('Voir le message', 'See the message') }).click(); await p.waitForTimeout(200);
      check(await sg.locator('button', { hasText: T('Envoyer par mail', 'Send by email') }).count() === 1, vp + ' vivier : message par mail, pas en InMail');
      const msg = await sg.locator('textarea').inputValue();
      check(FR ? /candidature chez Orféo/.test(msg) : /applied to Orféo/.test(msg), vp + ' message d’approche dans la langue', msg.slice(0, 120));
      // 3. Fiche candidat : le nom ouvre le CV au-dessus de la fiche
      await p.locator('.tab', { hasText: T('Candidatures', 'Applications') }).click(); await p.waitForTimeout(300);
      await p.locator('.cand').first().click(); await p.waitForTimeout(300);
      await p.locator('.drawer h2 .name-link').click(); await p.waitForTimeout(300);
      const top = await p.evaluate(() => { const m = [...document.querySelectorAll('.overlay .modal')].pop(); if (!m) return ''; const r = m.getBoundingClientRect(); const el = document.elementFromPoint(r.left + r.width / 2, r.top + 20); return el && el.closest('.modal') === m ? 'modal' : 'other'; });
      check(top === 'modal' && await p.locator('[data-testid=cv-sheet]').count() === 1, vp + ' fiche candidat : le nom ouvre le CV par-dessus', top);
      await closeTop(); await p.locator('.drawer .modal-h button[aria-label]').click(); await p.waitForTimeout(200);
    }

    // 4. Administration : intégration LinkedIn Recruiter
    await role('rh');
    await go('Administration', 'Admin');
    await p.locator(`text=${T('Intégrations', 'Integrations')}`).first().click(); await p.waitForTimeout(300);
    const row = p.locator('tr', { hasText: 'LinkedIn Recruiter' });
    check(await row.count() === 1, vp + ' intégration LinkedIn Recruiter listée');
    await row.locator('button', { hasText: T('Configurer', 'Configure') }).click(); await p.waitForTimeout(300);
    const rsc = p.locator('[data-testid=li-rsc]');
    check(await rsc.count() === 1 && /Recruiter Lite/.test(await rsc.innerText()), vp + ' licence Recruiter expliquée');
    await p.screenshot({ path: path.join(shots, `li-admin-${vp}-${lang}.png`) });
    await scan('.card.col');
    check(await wide() <= W + 1, vp + ' pas de défilement horizontal (admin)', await wide());

    // 5. À la voix (PC)
    if (vp === 'd') {
      await role('recruteur');
      if (!(await p.locator('#vela-input').count())) { await p.locator('.fab').click(); await p.waitForTimeout(300); }
      const say = async (q) => {
        const n = await p.locator('.ai .msg.bot').count();
        await p.fill('#vela-input', q); await p.keyboard.press('Enter');
        for (let k = 0; k < 60 && (await p.locator('.ai .msg.bot').count()) === n; k++) await p.waitForTimeout(50);
        await p.waitForTimeout(300);
        return (await p.locator('.ai .msg.bot').last().textContent()) || '';
      };
      let r = await say(T('D’où viennent les profils suggérés ?', 'Where do the suggested profiles come from?'));
      check(/LinkedIn Recruiter/.test(r) && /(vivier|talent pool)/.test(r), 'voix : origine des profils', r);
      r = await say(T('Ouvre le CV de Hugo Marchand', 'Open Hugo Marchand’s CV'));
      check(/Hugo Marchand/.test(r) && await p.locator('[data-testid=cv-sheet]').count() === 1, 'voix : CV d’un candidat du vivier', r);
      await closeTop();
      r = await say(T('Ouvre le profil LinkedIn de Hugo Marchand', 'Open Hugo Marchand’s LinkedIn profile'));
      check(/(déjà dans la base|already in the Orféo database)/.test(r) && await p.locator('[data-testid=cv-sheet]').count() === 1, 'voix : pas de LinkedIn pour un candidat de la base', r);
      await closeTop();
      r = await say(T('Ouvre le profil LinkedIn de Mathilde Vasseur', 'Show Mathilde Vasseur’s LinkedIn profile'));
      check(/LinkedIn/.test(r) && await p.locator('[data-testid=li-sheet]').count() === 1, 'voix : fiche LinkedIn d’un profil sourcé', r);
      await closeTop();
      r = await say(T('Ouvre le CV de Rayan Toumi', 'Open Rayan Toumi’s CV'));
      check(/(pas encore dans la base|not in the database yet)/.test(r) && await p.locator('[data-testid=li-sheet]').count() === 1, 'voix : pas de CV pour un profil LinkedIn, fiche LinkedIn', r);
      await closeTop();
    }
    await p.close();
  }
  if (!FR) check(left.size === 0, 'textes restés en français', [...left].join('\n      '));
  check(errs.length === 0, 'aucune erreur JS', errs.join(' | '));
  console.log(bad ? `${bad} échec(s)` : 'tout est vert');
  await b.close();
  process.exit(bad ? 1 : 0);
})();
