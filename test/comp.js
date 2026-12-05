// Revue de salaire et bonus : paramétrage admin, lancement par pays à la voix, feuille du compensation manager
// (% et montant liés, budget en direct, bonus calculé), soumission, validation et executive review consolidée.
// Usage : node test/comp.js fr|en   (après npx vite build)
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const FRW = /(^|[\s(«“'’])(le|la|les|des|du|une|est|pour|avec|dans|sur|pas|ton|ta|tes|à|été|aux|qui|que|cette|ses|leur|après|avant|sous|jours|équipe|au|de|chez|ans|et|ou|mois|en|personnes|augmentation|salaire|revue|enveloppe|reste|proposés?|soumise?|cible|collectif|individuel)(?=[\s,.;:!?)»”]|$)/i;
(async () => {
  const lang = process.argv[2] || 'fr';
  const FR = lang === 'fr'; const T = (fr, en) => (FR ? fr : en);
  const shots = path.join(__dirname, 'comp'); fs.mkdirSync(shots, { recursive: true });
  const b = await chromium.launch(); const errs = []; let bad = 0; const left = new Set();
  const check = (ok, label, extra = '') => { if (!ok) bad++; console.log(ok ? 'ok ' : 'KO ', label, extra ? '\n      ' + String(extra).slice(0, 500) : ''); };
  for (const [vp, W] of [['d', 1440], ['m', 390]]) {
    const p = await b.newPage({ viewport: { width: W, height: vp === 'd' ? 900 : 844 }, deviceScaleFactor: 1 });
    p.on('pageerror', e => errs.push(vp + ': ' + e.message));
    await p.addInitScript((l) => { try { localStorage.setItem('vela-lang', l); } catch (e) {} }, lang);
    await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html')); await p.waitForTimeout(2500);
    const role = async (r) => { await p.selectOption('.rolepick select', r); await p.waitForTimeout(400); };
    const nav = async (label) => {
      const f = (l) => { const b = [...document.querySelectorAll('.nav-item, .bottom-nav button')].find(x => x.offsetParent && x.textContent.trim().replace(/\d+$/, '').endsWith(l)); if (b) { b.click(); return true; } return false; };
      if (!(await p.evaluate(f, label)) && vp === 'm') { await p.click('.bottom-nav button:last-child').catch(() => {}); await p.waitForTimeout(250); await p.evaluate(f, label); }
      await p.waitForTimeout(500);
    };
    const wide = async () => p.evaluate(() => document.documentElement.scrollWidth);
    const scan = async (sel) => { if (FR) return; const t = await p.locator(sel).allInnerTexts(); for (const x of t.join('\n').split('\n')) { const s = x.trim(); if (s && FRW.test(s.replace(/\b(Orféo|Orla|SAS|Ltd)\b/g, ''))) left.add(sel + ' | ' + s.slice(0, 140)); } };
    const openAi = async () => { if (!(await p.locator('#vela-input').count())) { if (vp === 'm') await p.locator('.fab').click(); else await p.evaluate(() => window.dispatchEvent(new CustomEvent('vela-open', { detail: '' }))); await p.waitForTimeout(500); } };
    const closeAi = async () => { if (vp === 'd') return; const x = p.locator('.ai button[aria-label^="Fermer l"], .ai button[aria-label^="Close"]'); if (await x.count()) { await x.first().click(); await p.waitForTimeout(200); } };
    const say = async (q) => {
      await openAi();
      const n = await p.locator('.ai .msg.bot, .ai .confirm').count();
      await p.fill('#vela-input', q); await p.keyboard.press('Enter');
      for (let k = 0; k < 60 && (await p.locator('.ai .msg.bot, .ai .confirm').count()) === n; k++) await p.waitForTimeout(50);
      await p.waitForTimeout(400);
      return (await p.locator('.ai .msg.bot').last().textContent()) || '';
    };
    const ok = async () => { const c = p.locator('.ai .confirm button.btn.primary').last(); if (await c.count()) { await c.click(); await p.waitForTimeout(400); return true; } return false; };
    const card = async () => (await p.locator('.ai .confirm').last().textContent()) || '';

    // 1. Admin HRIS : administration, rubriques de la revue
    await role('rh'); await nav('Administration');
    await p.click('.adm-tile:has-text("Compensation")'); await p.waitForTimeout(400);
    check(await p.locator('.adm-l').count() >= 6 || vp === 'm', vp + ' admin : rubriques revue de salaire présentes');
    check(await p.locator('.cr-opt').count() === 4, vp + ' admin : 4 règles de compensation manager');
    await p.locator('.cr-opt').nth(2).click(); await p.waitForTimeout(200);
    const imp = await p.locator('.callout').first().textContent();
    check(/Paul|Yanis/.test(imp), vp + ' admin : N+2, Marc revoit aussi Paul et Yanis', imp);
    await p.locator('.cr-opt').nth(0).click(); await p.waitForTimeout(200);
    await scan('.adm-body');
    await p.screenshot({ path: path.join(shots, `admin-workflow-${vp}-${lang}.png`), fullPage: vp === 'd' });
    check(await wide() <= W + 1, vp + ' pas de défilement horizontal (admin workflow)', await wide());
    await p.click('.adm-l:has-text("' + T('Colonnes de la revue', 'Review columns') + '")').catch(() => {}); await p.waitForTimeout(300);
    if (vp === 'd') { check(await p.locator('.cr-col').count() === 13, vp + ' admin : 13 colonnes au choix'); await scan('.adm-body'); }
    await p.click('.adm-l:has-text("' + T('Budgets et guidelines par pays', 'Budgets and guidelines by country') + '")').catch(() => {}); await p.waitForTimeout(300);
    if (vp === 'd') { check(await p.locator('.cr-matrix tbody tr').count() === 5, vp + ' admin : matrice de guidelines 5 notes'); await scan('.adm-body'); await p.screenshot({ path: path.join(shots, `admin-budgets-${lang}.png`), fullPage: true }); }
    await p.click('.adm-l:has-text("' + T('Plans de bonus', 'Bonus plans') + '")').catch(() => {}); await p.waitForTimeout(300);
    if (vp === 'd') { const ex = await p.locator('.adm-body').innerText(); check(/(Léa Fontaine)/.test(ex), vp + ' admin : exemple de bonus calculé (Léa)'); await scan('.adm-body'); await p.screenshot({ path: path.join(shots, `admin-bonus-${lang}.png`), fullPage: true }); }

    // 2. Voix admin : paramétrage puis lancement par pays avec des dates différentes
    let r = await say(T('Ajoute la colonne ancienneté Orféo à la revue', 'Add the company tenure column to the review'));
    check(/Orféo|tenure|ancienneté/i.test(await card()) && await ok(), vp + ' voix : colonne ajoutée', r);
    r = await say(T('Pas de budget pour le Royaume-Uni', 'No budget for the UK'));
    check(await ok(), vp + ' voix : budget UK retiré', r);
    r = await say(T('Bonus France : 60 % individuel, 40 % sur les objectifs du département', 'France bonus: 60% individual, 40% on department objectives'));
    check(/60/.test(await card()) && await ok(), vp + ' voix : plan de bonus France', await card());
    r = await say(T('Lance la campagne France avec une deadline au 29 janvier', 'Launch the France campaign with a deadline on January 29'));
    const cF = await card();
    check(/29/.test(cF) && await ok(), vp + ' voix : campagne France lancée, deadline 29 janvier', cF);
    r = await say(T('Lance le Royaume-Uni du 1er février au 26 février', 'Launch the UK from February 1 to February 26'));
    const cU = await card();
    check(/26/.test(cU) && /(Ltd)/.test(cU) && await ok(), vp + ' voix : campagne Royaume-Uni, autres dates', cU);
    await closeAi();
    await nav(T('Rémunération', 'Compensation'));
    await p.click('.tab:has-text("' + T('Campagnes', 'Campaigns') + '")').catch(() => {}); await p.waitForTimeout(300);
    const camps = await p.locator('.cr-camp').allInnerTexts();
    check(camps.length === 2 && camps.every(x => /(Ouverte|Open)/.test(x)), vp + ' campagnes : France et Royaume-Uni ouvertes', camps.join(' | '));
    await scan('.content');
    await p.screenshot({ path: path.join(shots, `campaigns-${vp}-${lang}.png`), fullPage: vp === 'd' });
    check(await wide() <= W + 1, vp + ' pas de défilement horizontal (campagnes)', await wide());

    // 3. Compensation manager : Marc remplit en % et en montant, à l'écran et à la voix
    await role('manager');
    const todo = await p.locator('.todo').innerText().catch(() => '');
    check(/(revue de salaire|salary and bonus review|salary review)/i.test(todo), vp + ' accueil : la revue est une action à faire', todo.slice(0, 300));
    await nav(T('Revue de salaire', 'Salary review'));
    const n0 = vp === 'd' ? await p.locator('.cr-t tbody tr:not(.cr-note)').count() : await p.locator('.cr-card').count();
    check(n0 === 4, vp + ' feuille : 4 personnes (N+1, Tom pas encore arrivé)', n0);
    const pctIn = p.locator('input[aria-label*="' + T('Augmentation de Hugo Martin en pourcentage', 'Raise for Hugo Martin as a percentage') + '"]');
    await pctIn.fill('4'); await p.waitForTimeout(250);
    const amt = await p.locator('input[aria-label*="' + T('Hugo Martin en montant', 'Hugo Martin as an amount') + '"]').inputValue();
    const hs = await p.evaluate(() => { const td = [...document.querySelectorAll('.cr-t tbody tr, .cr-card')].find(x => x.textContent.includes('Hugo Martin')); const c = td && td.querySelector('td.cr-old, .cr-oldnew > span'); return c ? c.textContent : ''; });
    const sal = Number((hs.match(/(\d{2})[\s\u202f\u00a0,](\d{3})/) || []).slice(1).join(''));
    check(sal > 0 && Math.abs(Number(amt) - Math.round(sal * 0.04)) <= 1, vp + ' feuille : 4 % donne le montant', amt + ' / ' + sal);
    await p.locator('input[aria-label*="' + T('Sami Benali en montant', 'Sami Benali as an amount') + '"]').fill('1500'); await p.waitForTimeout(250);
    const sp = await p.locator('input[aria-label*="' + T('Sami Benali en pourcentage', 'Sami Benali as a percentage') + '"]').inputValue();
    check(/^[1-4]([.,]\d)?$/.test(sp), vp + ' feuille : un montant donne le pourcentage', sp);
    if (vp === 'd') { const th = await p.locator('.cr-t thead').first().innerText(); check(FR ? /Salaire actuel/i.test(th) && /Nouveau salaire/i.test(th) && /Bonus 2025/i.test(th) && /Bonus 2026/i.test(th) : /Current salary/i.test(th) && /New salary/i.test(th) && /2025 bonus|Bonus 2025/i.test(th), vp + ' feuille : ancien et nouveau salaire, bonus précédent et nouveau', th.replace(/\s+/g, ' ')); }
    else { const kv = await p.locator('.cr-card .cr-oldnew').first().innerText(); check(FR ? /Salaire actuel/i.test(kv) && /Nouveau salaire/i.test(kv) && /Bonus 2025/i.test(kv) : /Current salary/i.test(kv) && /New salary/i.test(kv), vp + ' carte : ancien et nouveau salaire et bonus', kv.replace(/\s+/g, ' ')); }
    const bud = await p.locator('.cr-budget').first().innerText();
    check(/(sur|of)/.test(bud) && /(Reste|left)/i.test(bud), vp + ' feuille : budget consommé affiché en direct', bud);
    await scan('.content');
    r = await say(T('Mets 3,5 % à Léa et 2 % à Élise', 'Give Léa 3.5% and Élise 2%'));
    check(/(Léa|Lea).*3[,.]5/.test(r) && /(Élise|Elise)/.test(r), vp + ' voix : deux augmentations dictées', r);
    r = await say(T('Bonus de Léa à 120 %', 'Léa bonus at 120%'));
    check(/120/.test(r), vp + ' voix : bonus de Léa à 120 % de la cible', r);
    r = await say(T('Combien il me reste ?', 'How much do I have left?'));
    check(/(reste|left)/i.test(r), vp + ' voix : budget restant', r);
    await closeAi();
    if (vp === 'd') { await p.click('button[aria-label*="' + T('Calcul du bonus de Léa', 'Bonus calculation for Léa') + '"]'); await p.waitForTimeout(300); const dr = await p.locator('.drawer').innerText(); check(/(référence|reference)/i.test(dr) && /(collective|collectif)/i.test(dr), vp + ' bonus : détail du calcul depuis le core HR', dr.slice(0, 300)); await scan('.drawer'); await p.screenshot({ path: path.join(shots, `bonus-drawer-${lang}.png`) }); await p.click('.drawer .modal-h button'); await p.waitForTimeout(200); }
    await p.screenshot({ path: path.join(shots, `worksheet-${vp}-${lang}.png`), fullPage: true });
    check(await wide() <= W + 1, vp + ' pas de défilement horizontal (feuille)', await wide());
    r = await say(T('Soumets ma revue', 'Submit my review'));
    if (/(commentaire|comment)/i.test(r)) { await say(T('Propose une répartition', 'Suggest a split')); await ok(); r = await say(T('Soumets ma revue', 'Submit my review')); }
    check(await ok(), vp + ' voix : revue soumise', r);
    await closeAi();

    // 4. CEO (N+1 de Marc) puis HRBP valident, DRH en executive review
    await role('ceo'); await nav(T('Revue de salaire', 'Salary review'));
    await p.click('.tab:has-text("' + T('À valider', 'To approve') + '")').catch(() => {}); await p.waitForTimeout(300);
    check(await p.locator('.content .card:has-text("Marc Dubois") button.btn.primary').count() === 1, vp + ' CEO : revue de Marc à valider');
    await p.locator('.content .card:has-text("Marc Dubois") button.btn.primary').first().click(); await p.waitForTimeout(300);
    await role('drh'); await nav('Compensation');
    await p.click('.tab:has-text("Executive review")'); await p.waitForTimeout(500);
    const tiles = await p.locator('.tiles').first().innerText();
    check(/(Population|reviewed)/i.test(tiles), vp + ' executive review : indicateurs consolidés', tiles.slice(0, 200));
    check(await p.locator('.cr-ctry').count() === 2, vp + ' executive review : une carte par pays, dates différentes');
    const al = await p.locator('.cr-alerts').innerText().catch(() => '');
    check(/(femmes|women)/i.test(al), vp + ' executive review : Orla repère l’écart femmes hommes', al.slice(0, 300));
    await p.locator('.cr-alert:has-text("' + T('femmes', 'women') + '") button').first().click().catch(() => {}); await p.waitForTimeout(300);
    await p.click('.seg button:has-text("' + T('Département', 'Department') + '")'); await p.waitForTimeout(300);
    check(await p.locator('.cr-t').first().locator('tbody tr').count() >= 6, vp + ' executive review : regroupement par département');
    await scan('.content');
    await p.screenshot({ path: path.join(shots, `executive-${vp}-${lang}.png`), fullPage: vp === 'd' });
    check(await wide() <= W + 1, vp + ' pas de défilement horizontal (executive review)', await wide());
    r = await say(T('Qu’est-ce qui sort des guidelines dans la revue ?', 'What stands out in the review?'));
    check(/(personnes|people)/.test(r), vp + ' voix DRH : synthèse de l’executive review', r);
    r = await say(T('Clôture la revue de salaire', 'Close the salary review'));
    check(await ok(), vp + ' voix DRH : clôture', r);
    await closeAi();
    // Après la clôture : entrées datées dans le dossier, modifiables par l'HRBP.
    await p.fill('.card-h input.input.sm', 'Léa').catch(() => {}); await p.waitForTimeout(300);
    await p.locator('.cr-t button.link:has-text("Léa Fontaine")').first().click(); await p.waitForTimeout(500);
    let ap = await p.locator('.cr-applied').innerText().catch(() => '');
    check(/(2027)/.test(ap) && /(Avant|Before)/i.test(ap) && /(Après|After)/i.test(ap) && /(bonus 2026|2026 bonus)/i.test(ap), vp + ' dossier : ancien et nouveau salaire et bonus créés à la clôture', ap.replace(/\s+/g, ' ').slice(0, 300));
    const hist = await p.locator('#pl-comp table.t').first().innerText();
    check(/(Revue de salaire 2027|2027 salary review)/.test(hist) && /(À venir|Upcoming)/.test(hist), vp + ' dossier : ligne datée dans l’historique des salaires', hist.replace(/\s+/g, ' ').slice(0, 300));
    if (vp === 'd') await p.locator('#pl-comp').screenshot({ path: path.join(shots, `profile-applied-${lang}.png`) });
    await role('hrbp');
    r = await say(T('Passe l’augmentation de Léa à 4 %', 'Change Léa’s raise to 4%'));
    check(await ok(), vp + ' voix HRBP : correction de l’augmentation de Léa', r);
    await closeAi(); await p.waitForTimeout(400);
    ap = await p.locator('.cr-applied').innerText().catch(() => '');
    check(/(Inès Haddad)/.test(ap) && /\+4[,.]0 ?%|\+4 ?%/.test(ap), vp + ' dossier : correction tracée au nom de l’HRBP', ap.replace(/\s+/g, ' ').slice(0, 400));
    await p.locator('.cr-applied button:has-text("' + T('Modifier', 'Edit') + '")').click(); await p.waitForTimeout(300);
    await p.locator('.modal input[aria-label="' + T('Augmentation en pourcentage', 'Raise in percent') + '"]').fill('5'); await p.waitForTimeout(150);
    const ns = await p.locator('.modal input[aria-label="' + T('Nouveau salaire', 'New salary') + '"]').inputValue();
    await p.locator('.modal .btn.primary').click(); await p.waitForTimeout(300);
    ap = await p.locator('.cr-applied').innerText().catch(() => '');
    check(/\+5[,.]0 ?%|\+5 ?%/.test(ap) && (ap.match(/(Modifié par|Edited by)/g) || []).length === 2, vp + ' dossier : modification à l’écran, % et montant liés', ns + ' | ' + ap.replace(/\s+/g, ' ').slice(0, 400));
    await scan('#pl-comp');
    // Date d'effet rétroactive : rappel calculé mois par mois, validation au-delà de 3 mois.
    const td = await p.evaluate(() => window.__velaState().today);
    const back = (n) => { const [y, m] = td.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1 - n, 1)); return t.toISOString().slice(0, 10); };
    await p.locator('.cr-applied button:has-text("' + T('Modifier', 'Edit') + '")').click(); await p.waitForTimeout(300);
    await p.locator('.modal input[type=date]').fill(back(2)); await p.waitForTimeout(200);
    let rt = await p.locator('[data-testid=retro]').innerText().catch(() => '');
    check(/(Rappel de salaire|Back pay)/.test(rt) && /(2 mois|2 months)/.test(rt) && /(bulletins|payslips)/i.test(rt), vp + ' effet rétroactif : rappel sur 2 mois', rt.replace(/\s+/g, ' '));
    await p.locator('.modal input[type=date]').fill(back(5)); await p.waitForTimeout(200);
    rt = await p.locator('[data-testid=retro]').innerText().catch(() => '');
    check(/(validation|approval)/i.test(rt) && /(Envoyer en validation|Send for approval)/.test(await p.locator('.modal .btn.primary').innerText()), vp + ' au-delà de 3 mois : validation demandée', rt.replace(/\s+/g, ' '));
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    await p.close();
  }
  if (!FR) { console.log('Textes restés en français :', left.size); for (const x of [...left].slice(0, 80)) console.log('   ', x); }
  console.log(errs.length ? 'ERREURS JS\n' + errs.join('\n') : 'Aucune erreur JS');
  console.log(bad ? `${bad} vérification(s) en échec` : 'Tout est vert');
  await b.close();
  process.exit(bad || errs.length ? 1 : 0);
})();
