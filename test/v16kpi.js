// Reporting : rémunération, indicateurs et formules modifiables par l'Admin HRIS, ajouts, affichage par rôle.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
(async () => {
  const lang = process.argv[2] || 'fr';
  const FR = lang === 'fr';
  const shots = path.join(__dirname, 'v16'); fs.mkdirSync(shots, { recursive: true });
  const b = await chromium.launch(); const errs = []; let bad = 0;
  const check = (ok, label, extra = '') => { if (!ok) bad++; console.log(ok ? 'ok ' : 'KO ', label, extra ? '\n      ' + String(extra).slice(0, 400) : ''); };
  for (const [vp, W] of [['d', 1440], ['m', 390]]) {
    const p = await b.newPage({ viewport: { width: W, height: vp === 'd' ? 900 : 844 }, deviceScaleFactor: 1 });
    p.on('pageerror', e => errs.push(vp + ': ' + e.message));
    await p.addInitScript((l) => { try { localStorage.setItem('vela-lang', l); } catch (e) {} }, lang);
    await p.goto('file:///home/user/hris/dist/index.html'); await p.waitForTimeout(2500);
    const role = async (r) => { await p.selectOption('.rolepick select', r); await p.waitForTimeout(400); };
    const nav = async (label) => {
      const ok = await p.evaluate((l) => { const b = [...document.querySelectorAll('.side button, .sidebar button, nav button, .nav-item')].find(x => x.offsetParent && x.textContent.trim().endsWith(l)); if (b) { b.click(); return true; } return false; }, label);
      if (!ok && vp === 'm') { await p.click('.bottom-nav button:last-child').catch(() => {}); await p.waitForTimeout(200); await p.evaluate((l) => { const b = [...document.querySelectorAll('.nav-item')].find(x => x.offsetParent && x.textContent.trim().endsWith(l)); b && b.click(); }, label); }
      await p.waitForTimeout(500);
    };
    const wide = async () => p.evaluate(() => document.documentElement.scrollWidth);

    // 1. DRH : section rémunération
    await role('drh'); await nav('Reporting');
    const ids = ['mass', 'median', 'compa', 'incAvg', 'below', 'promo', 'gap', 'incW', 'bands', 'compaHist', 'incPerf', 'massDept', 'gapGrade'];
    const miss = []; for (const id of ids) if (!(await p.locator(`[data-ind="${id}"]`).count())) miss.push(id);
    check(!miss.length, vp + ' DRH : 8 indicateurs et 5 graphiques de rémunération', miss.join(','));
    const massTxt = await p.locator('[data-ind="mass"] b').first().textContent();
    check(/M€|€.*M/.test(massTxt), vp + ' masse salariale en millions', massTxt);
    await p.locator('[data-sec="rem"]').screenshot({ path: path.join(shots, `kpi-rem-${vp}-${lang}.png`) });
    check(await wide() <= W + 1, vp + ' pas de défilement horizontal (reporting)', await wide());

    // 2. Manager : pas de rémunération
    await role('manager'); await nav('Reporting');
    check(!(await p.locator('[data-ind="mass"]').count()) && (await p.locator('[data-sec="rem"] .restricted').count()) === 1, vp + ' manager : rémunération masquée');

    // 3. Admin HRIS : catalogue des formules
    await role('rh'); await nav('Administration');
    await p.click('.adm-tile:has-text("Reporting")'); await p.waitForTimeout(400);
    const rowsN = await p.locator('.ind-row').count();
    check(rowsN >= 30, vp + ' catalogue : tous les indicateurs', rowsN);
    const f = await p.locator('[data-ind="attr"] code.formula').textContent();
    check(FR ? /SORTIES\(/.test(f) : /LEAVERS\(/.test(f), vp + ' formule affichée dans la langue', f);
    await p.screenshot({ path: path.join(shots, `kpi-admin-${vp}-${lang}.png`), fullPage: vp === 'm' ? false : false });
    check(await wide() <= W + 1, vp + ' pas de défilement horizontal (admin)', await wide());

    if (vp === 'd') {
      // 3a. Modifier la formule d'attrition
      await p.click('[data-ind="attr"] button:has-text("' + (FR ? 'Modifier' : 'Edit') + '")'); await p.waitForTimeout(300);
      await p.fill('.formula-in', FR ? 'SORTIES(' : 'LEAVERS(');
      await p.waitForTimeout(150);
      check(await p.locator('.form-err').count() === 1 && await p.locator('.drawer .btn.primary').isDisabled(), 'formule incomplète refusée', await p.locator('.form-err').textContent().catch(() => ''));
      await p.fill('.formula-in', FR ? 'SORTIES(motif <> "Retraite") / ((EFFECTIF_DEBUT() + COMPTER()) / 2) * 12 / MOIS_ECOULES()' : 'LEAVERS(reason <> "Retraite") / ((START_HEADCOUNT() + COUNT()) / 2) * 12 / MONTHS_ELAPSED()');
      await p.waitForTimeout(150);
      const prev = await p.locator('.ind-prev b').textContent();
      check(/%/.test(prev), 'aperçu de la formule modifiée', prev);
      await p.screenshot({ path: path.join(shots, `kpi-edit-${lang}.png`) });
      await p.click('.drawer .btn.primary'); await p.waitForTimeout(300);
      check(await p.locator('[data-ind="attr"] .pill.warn').count() === 1, 'formule marquée modifiée');
      // 3b. Ajouter un indicateur et un graphique à partir des exemples
      await p.click('button:has-text("' + (FR ? 'Ajouter un indicateur ou un graphique' : 'Add an indicator or a chart') + '")'); await p.waitForTimeout(300);
      await p.locator('.drawer .chip').first().click(); await p.waitForTimeout(150);
      await p.click('.drawer .btn.primary'); await p.waitForTimeout(300);
      await p.click('button:has-text("' + (FR ? 'Ajouter un indicateur ou un graphique' : 'Add an indicator or a chart') + '")'); await p.waitForTimeout(300);
      await p.locator('.drawer .chip').nth(3).click(); await p.waitForTimeout(200);
      check(await p.locator('.drawer .hbars .hb').count() >= 3, 'aperçu du graphique par site', await p.locator('.drawer .hbars .hb').count());
      await p.screenshot({ path: path.join(shots, `kpi-add-${lang}.png`) });
      await p.click('.drawer .btn.primary'); await p.waitForTimeout(300);
      check(await p.locator('.ind-row .pill.accent').count() === 2, 'deux éléments ajoutés au catalogue');
      // 3c. Affichage par rôle : retirer l'âge moyen à la DRH
      await p.click('.adm-l:has-text("' + (FR ? 'Affichage par rôle' : 'Display by role') + '")'); await p.waitForTimeout(300);
      check(await p.locator('tr[data-ind="mass"] input').first().isDisabled(), 'rémunération non cochable pour le manager');
      await p.locator('tr[data-ind="age"] input').nth(2).uncheck(); await p.waitForTimeout(200);
      await p.screenshot({ path: path.join(shots, `kpi-roles-${lang}.png`), fullPage: true });
      // 4. Effets dans le reporting
      await nav('Reporting');
      check(await p.locator('[data-ind="attr"] .pill').count() === 1, 'reporting : attrition avec formule modifiée');
      check(await p.locator('.tile[data-ind^="x-"]').count() === 1 && await p.locator('.card[data-ind^="x-"] .hbars').count() === 1, 'reporting : indicateur et graphique ajoutés');
      await p.screenshot({ path: path.join(shots, `kpi-rep-after-${lang}.png`), fullPage: true });
      await role('drh'); await nav('Reporting');
      check(!(await p.locator('[data-ind="age"]').count()) && await p.locator('[data-ind="sen"]').count() === 1, 'DRH : âge moyen masqué, ancienneté visible');
      await role('manager'); await nav('Reporting');
      check(await p.locator('.tile[data-ind^="x-"]').count() === 1, 'manager : voit l’indicateur ajouté (non salarial)');
      // 5. À la voix (Admin HRIS)
      await role('rh');
      const say = async (q) => {
        const n = await p.locator('.ai .msg.bot').count();
        await p.fill('#vela-input', q); await p.keyboard.press('Enter');
        for (let k = 0; k < 100 && (await p.locator('.ai .msg.bot').count()) === n; k++) await p.waitForTimeout(50);
        await p.waitForTimeout(300);
        return (await p.locator('.ai .msg.bot').last().textContent()) || '';
      };
      const confirmLast = async () => {
        const c = p.locator('.ai .confirm').last(); const n = await p.locator('.ai .msg.sys').count();
        await c.locator('.btn.primary').click();
        for (let k = 0; k < 20 && (await p.locator('.ai .msg.sys').count()) === n; k++) await p.waitForTimeout(50);
        return (await p.locator('.ai .msg.sys').last().textContent()) || '';
      };
      let r = await say(FR ? 'Quelle est la formule de la masse salariale ?' : 'What is the formula for annual payroll?');
      check(FR ? /SOMME\(salaire \* etp; cdi_ou_cdd\)/.test(r) : /SUM\(salary \* fte; permanent\)/.test(r), 'voix : formule de la masse salariale', r);
      r = await say(FR ? 'Masque l’ancienneté moyenne pour les managers' : 'Hide average tenure from managers');
      check(/(manager)/i.test(r) && await p.locator('.ai .confirm').count() > 0, 'voix : carte pour masquer aux managers', r);
      r = await confirmLast();
      check(/(masqué|hidden)/.test(r), 'voix : masqué', r);
      check(!(await p.locator('tr[data-ind="sen"] input').first().isChecked()), 'voix : case manager décochée');
      r = await say(FR ? 'Affiche la masse salariale aux managers' : 'Show annual payroll to managers');
      check(/(rémunération|pay data)/.test(r), 'voix : refus rémunération pour les managers', r);
      r = await say(FR ? 'Ajoute un indicateur part des plus de 50 ans' : 'Add an indicator share of over-50s');
      check(/(50)/.test(r) && /(COMPTER\(age >= 50\)|COUNT\(age >= 50\))/.test(r), 'voix : proposition d’indicateur', r);
      r = await confirmLast();
      check(/(ajouté|added)/.test(r), 'voix : indicateur ajouté', r);
      await p.screenshot({ path: path.join(shots, `kpi-voice-${lang}.png`) });
      await role('manager'); await nav('Reporting');
      check(!(await p.locator('[data-ind="sen"]').count()) && await p.locator('.tile[data-ind^="x-"]').count() === 2, 'manager : ancienneté masquée, deux indicateurs ajoutés');
      if (!FR) {
        await role('drh'); await nav('Reporting');
        const txt = await p.locator('main').innerText();
        const fr = txt.split('\n').filter(l => /\b(des|les|une|pour|avec|sous|personnes|femmes|hommes|grille|réalisé|bande|médiane|revue|dont|budget de)\b/i.test(l) && !/Orféo/.test(l));
        check(!fr.length, 'EN : pas de français restant dans le reporting', fr.slice(0, 12).join(' | '));
        await role('rh'); await nav('Administration'); await p.click('.adm-tile:has-text("Reporting")'); await p.waitForTimeout(400);
        const t2 = await p.locator('main').innerText();
        const fr2 = t2.split('\n').filter(l => /\b(des|les|une|pour|avec|sous|personnes|calcul|formule|indicateur|ajouté|modifiée|graphique)\b/i.test(l));
        check(!fr2.length, 'EN : pas de français restant dans l’administration', fr2.slice(0, 12).join(' | '));
        await p.click('.adm-l:has-text("Display by role")'); await p.waitForTimeout(300);
        const t3 = await p.locator('main').innerText();
        const fr3 = t3.split('\n').filter(l => /\b(des|les|une|pour|avec|sous|rôle|affichage|éléments)\b/i.test(l));
        check(!fr3.length, 'EN : pas de français restant (affichage par rôle)', fr3.slice(0, 12).join(' | '));
      }
    } else {
      await p.click('[data-ind="attr"] button:has-text("' + (FR ? 'Modifier' : 'Edit') + '")'); await p.waitForTimeout(300);
      await p.screenshot({ path: path.join(shots, `kpi-edit-m-${lang}.png`) });
      await p.click('.drawer [aria-label="' + (FR ? 'Fermer' : 'Close') + '"]').catch(() => {}); await p.waitForTimeout(200);
      await p.click('.adm-l:has-text("' + (FR ? 'Affichage par rôle' : 'Display by role') + '")'); await p.waitForTimeout(300);
      await p.screenshot({ path: path.join(shots, `kpi-roles-m-${lang}.png`) });
      check(await wide() <= W + 1, 'm pas de défilement horizontal (affichage par rôle)', await wide());
    }
    await p.close();
  }
  console.log(bad ? `${bad} KO` : 'tout est ok', 'errs', errs);
  await b.close();
})();
