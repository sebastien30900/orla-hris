// Talent review : l'HRBP lance une séance sur le département Produit à la voix, positionne, nomme des successeurs,
// envoie le compte rendu ; le profil privé montre la position datée et les successeurs ; l'admin passe en 12 cases.
// node test/talent.js fr|en
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
(async () => {
  const lang = process.argv[2] || 'fr';
  const FR = lang === 'fr';
  const shots = path.join(__dirname, 'v16');
  fs.mkdirSync(shots, { recursive: true });
  const url = 'file://' + path.join(__dirname, '..', 'dist', 'index.html');
  const b = await chromium.launch(); const errs = []; let bad = 0;
  for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const p = await b.newPage({ viewport: vp });
    p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript((l) => { try { localStorage.setItem('vela-lang', l); } catch (e) {} }, lang);
    await p.goto(url); await p.waitForTimeout(2000);
    const tag = vp.width < 500 ? 'mobile' : 'pc';
    const check = (ok, label, extra = '') => { if (!ok) bad++; console.log(ok ? 'ok ' : 'KO ', `[${tag}]`, label, extra ? '\n      ' + String(extra).slice(0, 300) : ''); };
    const role = async (r) => { await p.evaluate((r) => { const s = document.querySelector('.rolepick select'); s.value = r; s.dispatchEvent(new Event('change', { bubbles: true })); }, r); await p.waitForTimeout(300); };
    const openAi = async () => { if (!(await p.locator('#vela-input').count())) { await p.locator(tag === 'mobile' ? '.fab' : '.vela-tab').first().click(); await p.waitForSelector('#vela-input'); await p.waitForTimeout(300); } };
    const closeAi = async () => { if (tag === 'mobile' && await p.locator('.ai').count()) { await p.locator('.ai .ai-h button').last().click().catch(() => {}); await p.waitForTimeout(200); } };
    const say = async (q) => {
      await openAi();
      const n = await p.locator('.ai .msg.bot').count();
      await p.fill('#vela-input', q); await p.keyboard.press('Enter');
      for (let k = 0; k < 100 && (await p.locator('.ai .msg.bot').count()) === n; k++) await p.waitForTimeout(50);
      await p.waitForTimeout(250);
      return (await p.locator('.ai .msg.bot').last().textContent()) || '';
    };
    const confirmLast = async () => { const n = await p.locator('.ai .msg.sys').count(); await p.locator('.ai .confirm').last().locator('.btn.primary').click(); for (let k = 0; k < 20 && (await p.locator('.ai .msg.sys').count()) === n; k++) await p.waitForTimeout(50); return (await p.locator('.ai .msg.sys').last().textContent()) || ''; };

    await role('hrbp');
    let r = await say(FR ? 'Lance une talent review sur le département Produit' : 'Launch a talent review on the Product department');
    check(/\d+ (personnes|people)/.test(r), 'Orla trouve la population', r);
    const ct = (await p.locator('.ai .confirm').last().textContent()) || '';
    check(/Population/.test(ct) && /(Séance|Session)/.test(ct) && /(Léa|Hugo)/.test(ct), 'carte : population et séance', ct);
    r = await confirmLast();
    check(/(Séance préparée|Session prepared)/.test(r), 'séance préparée', r);
    await closeAi();
    check(await p.locator('[data-testid="tr-upcoming"]').count() === 1, 'séance à venir sur la page Talent review');
    check(await p.locator('[data-testid="tr-matrix"] .tr-cell').count() === 9, 'matrice 9 cases');
    if (tag === 'pc') await p.screenshot({ path: path.join(shots, `tr-page-${tag}-${lang}.png`) });
    r = await say(FR ? 'Démarre la séance' : 'Start the session');
    check(/(Séance ouverte|Session open)/.test(r), 'séance ouverte à la voix', r);
    await closeAi();
    check(await p.locator('[data-testid="tr-onepager"]').count() === 1, 'one pager affiché');
    const op = (await p.locator('[data-testid="tr-onepager"]').textContent()) || '';
    check((FR ? /Avant Orféo/ : /Before Orféo/).test(op) && (FR ? /Aspirations/ : /Aspirations/).test(op) && (FR ? /Deux dernières évaluations/ : /Last two reviews/).test(op), 'one pager complet', op);
    if (!FR) check(!/(Parcours chez|Compétences|Objectifs en cours|Risque de départ)/.test(op), 'one pager traduit', op);
    const who = ((await p.locator('.tr-op-id h2').textContent()) || '').split(' ')[0];
    r = await say(FR ? `Place ${who} en Étoile` : `Put ${who} in Star`);
    check(new RegExp(FR ? 'Étoile' : 'Star').test(r), 'positionnement à la voix', r);
    r = await say(FR ? 'Hugo successeur dans 1 à 2 ans' : 'Hugo successor in 1 to 2 years');
    check(/Hugo/.test(r) && /(1 à 2|1 to 2)/.test(r), 'successeur avec horizon', r);
    r = await say(FR ? 'Risque de départ moyen' : 'Flight risk medium');
    check(/(moyen|medium)/.test(r), 'risque de départ', r);
    await closeAi();
    const box = (await p.locator('[data-testid="tr-box"]').textContent()) || '';
    check(new RegExp(FR ? 'Étoile' : 'Star').test(box), 'case affichée', box);
    if (tag === 'pc') await p.screenshot({ path: path.join(shots, `tr-session-${tag}-${lang}.png`) });
    else await p.screenshot({ path: path.join(shots, `tr-session-${tag}-${lang}.png`), fullPage: false });
    r = await say(FR ? 'Suivant' : 'Next');
    check(/(Au tour de|Next:)/.test(r), 'personne suivante', r);
    r = await say(FR ? 'Termine la séance' : 'Finish the session');
    await closeAi();
    check(await p.locator('[data-testid="tr-minutes"]').count() === 1, 'compte rendu affiché');
    const mn = await p.locator('.tr-min-edit').inputValue();
    check(/Hugo/.test(mn) && (FR ? /Successions/ : /Successions/).test(mn) && (FR ? /1 à 2 ans/ : /1 to 2 years/).test(mn), 'compte rendu : successions', mn);
    if (tag === 'pc') await p.screenshot({ path: path.join(shots, `tr-minutes-${tag}-${lang}.png`) });
    r = await say(FR ? 'Envoie le compte rendu' : 'Send the minutes');
    check(/(enregistré|Recorded)/.test(r), 'séance enregistrée et compte rendu envoyé', r);
    r = await say(FR ? 'Qui sont les successeurs de Marc ?' : 'Who are Marc’s successors?');
    check(/Léa/.test(r) && /(1 à 2|1 to 2)/.test(r), 'successeurs de Marc', r);
    await closeAi();
    await p.waitForTimeout(300);
    check(await p.locator('[data-testid="tr-portlet"]').count() === 1, 'portlet Talent review dans le profil privé (HRBP)');
    // Le manager ne voit pas la talent review par défaut mais peut noter le risque de départ.
    await role('manager');
    r = await say(FR ? 'Le risque de départ de Sami est élevé' : 'Sami’s flight risk is high');
    check(/Sami/.test(r) && /(élevé|high)/.test(r), 'manager : risque de départ sur le profil', r);
    await closeAi();
    await p.evaluate(() => {});
    // Admin : grille en 12 cases à la voix.
    await role('rh');
    r = await say(FR ? 'Passe la grille en 12 cases' : 'Switch the grid to 12 boxes');
    r = await confirmLast();
    check(/12/.test(r), 'grille 12 cases', r);
    await closeAi();
    await p.waitForTimeout(300);
    check(await p.locator('[data-testid="tr-adm-grid"] .tr-cell-in').count() === 12, 'administration : 12 cases');
    if (tag === 'pc') await p.screenshot({ path: path.join(shots, `tr-admin-${tag}-${lang}.png`) });
    await p.close();
  }
  console.log(errs.length ? 'Erreurs JS : ' + errs.join(' | ') : 'Aucune erreur JS');
  console.log(bad ? `${bad} échec(s)` : 'Tout est bon');
  await b.close(); process.exit(bad || errs.length ? 1 : 0);
})();
