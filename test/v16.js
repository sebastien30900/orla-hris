// Version 16 : pièce jointe d'absence, plafond de télétravail, étapes d'onboarding en retard, en-tête et menu de l'Admin SIRH.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
(async () => {
  const lang = process.argv[2] || 'fr';
  const FR = lang === 'fr';
  const shots = path.join(__dirname, 'v16');
  fs.mkdirSync(shots, { recursive: true });
  const file = path.join(shots, 'arret.pdf');
  fs.writeFileSync(file, '%PDF-1.4\n% arret de travail fictif\n');
  const b = await chromium.launch(); const errs = []; let bad = 0;
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript((l) => { try { localStorage.setItem('vela-lang', l); } catch (e) {} }, lang);
  await p.goto('file:///home/user/hris/dist/index.html'); await p.waitForTimeout(2500);
  const check = (ok, label, extra = '') => { if (!ok) bad++; console.log(ok ? 'ok ' : 'KO ', label, extra ? '\n      ' + String(extra).slice(0, 300) : ''); };
  const role = async (r) => { await p.selectOption('.rolepick select', r); await p.waitForTimeout(300); };
  const closeOverlays = async () => { while (await p.locator('.overlay [aria-label="Fermer"], .overlay [aria-label="Close"]').count()) { await p.locator('.overlay [aria-label="Fermer"], .overlay [aria-label="Close"]').last().click(); await p.waitForTimeout(100); } };
  const say = async (q) => {
    const n = await p.locator('.ai .msg.bot').count();
    await p.fill('#vela-input', q); await p.keyboard.press('Enter');
    for (let k = 0; k < 30 && (await p.locator('.ai .msg.bot').count()) === n; k++) await p.waitForTimeout(50);
    await p.waitForTimeout(200);
    return (await p.locator('.ai .msg.bot').last().textContent()) || '';
  };
  const confirmLast = async () => {
    const c = p.locator('.ai .confirm').last();
    const n = await p.locator('.ai .msg.sys').count();
    await c.locator('.btn.primary').click();
    for (let k = 0; k < 20 && (await p.locator('.ai .msg.sys').count()) === n; k++) await p.waitForTimeout(50);
    return (await p.locator('.ai .msg.sys').last().textContent()) || '';
  };

  // 1. Admin SIRH : menu, plafond de télétravail et pièce jointe à la voix
  await role('rh');
  const navTxt = (await p.locator('.nav .nav-item').allTextContents()).map(x => x.trim()).filter(Boolean);
  check(/Accueil|Home/.test(navTxt[0]) && /Administration/.test(navTxt[navTxt.length - 1]) && /Absences|Time off/.test(navTxt[1]), 'menu Admin SIRH, Administration en dernier', navTxt.join(' / '));
  let r = await say(FR ? 'Limite le télétravail à 2 jours par semaine' : 'Limit remote work to 2 days a week');
  check(/2/.test(r), 'plafond : carte préparée', r);
  r = await confirmLast();
  check(/2 (jours|days)/.test(r), 'plafond appliqué', r);
  r = await say(FR ? 'Rends la pièce jointe obligatoire pour le déménagement' : 'Make the attachment mandatory for moving day');
  check(/obligatoire|mandatory/i.test(r), 'pièce jointe : carte préparée', r);
  r = await confirmLast();
  check(/obligatoire|mandatory/i.test(r), 'pièce jointe appliquée', r);
  await p.screenshot({ path: path.join(shots, `admin-${lang}.png`) });
  const capSel = await p.locator('select[aria-label^="Plafond"], select[aria-label^="Cap"]').first().inputValue().catch(() => '?');
  check(capSel === '2', 'tableau : plafond à 2', capSel);

  // 2. Collaborateur : télétravail refusé au-delà du plafond, arrêt maladie avec pièce jointe obligatoire
  await role('collab');
  r = await say(FR ? 'Je suis en télétravail vendredi' : 'I’m working from home on Friday');
  check(/limité|capped/.test(r), 'télétravail au-delà du plafond refusé', r);
  r = await say(FR ? 'Je suis malade aujourd’hui' : 'I’m sick today');
  check(/trombone|paperclip/.test(r), 'arrêt maladie : Vela demande la pièce jointe', r);
  const card = p.locator('.ai .confirm').last();
  check(await card.locator('.btn.primary').isDisabled(), 'bouton désactivé sans pièce jointe');
  await card.locator('input[type=file]').setInputFiles(file);
  await p.waitForTimeout(200);
  check(await card.locator('.att-chip').count() === 1 && !(await card.locator('.btn.primary').isDisabled()), 'pièce jointe ajoutée sur la carte');
  r = await confirmLast();
  check(/calendrier|calendar/.test(r), 'arrêt déclaré', r);
  await p.click('.nav .nav-item:has-text("Absences"), .nav .nav-item:has-text("Time off")');
  await p.waitForTimeout(400);
  check(await p.locator('.abs-list .att-chip').count() >= 1, 'pièce jointe visible dans Mes demandes');
  // Formulaire : arrêt maladie sans fichier, bouton bloqué
  await p.click('.abs-cta'); await p.waitForTimeout(300);
  const m = p.locator('.overlay .modal').last();
  const opt = FR ? 'Arrêt maladie' : 'Sick leave';
  await m.locator('select').first().selectOption({ label: opt });
  await p.waitForTimeout(200);
  check(await m.locator('.att-row .att-ico').count() === 1, 'trombone à droite du commentaire');
  check(await m.locator('.modal-f .btn.primary, .btn.primary').last().isDisabled(), 'envoi bloqué sans arrêt');
  await m.locator('.att-row input[type=file]').setInputFiles(file); await p.waitForTimeout(200);
  check(!(await m.locator('.btn.primary').last().isDisabled()), 'envoi possible avec arrêt');
  await p.screenshot({ path: path.join(shots, `form-${lang}.png`) });
  // Télétravail dans le formulaire : plafond
  await m.locator('select').first().selectOption({ label: FR ? 'Télétravail' : 'Remote' });
  await m.locator('input[type=date]').first().fill('2026-12-11'); await m.locator('input[type=date]').nth(1).fill('2026-12-11');
  await p.waitForTimeout(200);
  const warn = (await m.locator('.callout').last().textContent()) || '';
  check(/limité|capped/.test(warn), 'formulaire : plafond de télétravail signalé', warn);
  await p.screenshot({ path: path.join(shots, `form-tt-${lang}.png`) });
  await closeOverlays();

  // 3. HRBP et DRH : étapes d'onboarding en retard
  await role('hrbp');
  r = await say(FR ? 'Quelles étapes d’onboarding sont en retard ?' : 'Which onboarding steps are late?');
  check(/retard|late/.test(r) && /Nora/.test(r), 'onboarding : étapes en retard à la voix', r);
  r = await confirmLast();
  check(/relance|reminder/i.test(r), 'relances envoyées', r);
  await p.waitForTimeout(300);
  check(await p.locator('.late-card').count() === 1, 'carte des étapes en retard affichée');
  await role('drh'); await p.click('.nav .nav-item:has-text("Talent")'); await p.click('.talent-tabs button:has-text("Onboarding")'); await p.waitForTimeout(400);
  const groups = await p.locator('.late-o').count();
  check(groups >= 5, 'DRH : étapes regroupées par responsable', groups);
  await p.locator('.late-card').screenshot({ path: path.join(shots, `late-${lang}.png`) });

  // 4. En-tête : pas de date, vraie recherche ; mobile sur une ligne
  check(await p.locator('.topbar .timebox').count() === 0, 'date retirée de l’en-tête');
  const gs = await p.locator('.topbar .gs').boundingBox();
  check(gs && gs.width >= 400, 'barre de recherche large sur PC', gs && Math.round(gs.width));
  await p.screenshot({ path: path.join(shots, `desk-${lang}.png`), clip: { x: 0, y: 0, width: 1440, height: 120 } });
  await p.locator('.ai-h button').last().click().catch(() => {}); await p.waitForTimeout(200);
  for (const w of [390, 360, 700]) {
    await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(300);
    const bell = await p.locator('.topbar .top-icons > *').first().boundingBox();
    const gear = await p.locator('.topbar .top-icons > *').last().boundingBox();
    const role0 = await p.locator('.topbar .rolepick').boundingBox();
    const s = await p.locator('.topbar .gs').boundingBox();
    const sw = await p.evaluate(() => document.documentElement.scrollWidth);
    check(bell && gear && Math.abs(bell.y - gear.y) < 4 && Math.abs(bell.y - role0.y) < 12 && s && s.width > w - 60 && sw <= w, `mobile ${w}px : icônes sur la ligne du rôle, recherche pleine largeur`, JSON.stringify({ bell: bell && bell.y, gear: gear && gear.y, role: role0 && role0.y, search: s && Math.round(s.width), sw }));
    await p.screenshot({ path: path.join(shots, `mob${w}-${lang}.png`), clip: { x: 0, y: 0, width: w, height: 160 } });
  }
  console.log('errors:', errs.length, errs.slice(0, 3), '| failures:', bad);
  await b.close();
})();
