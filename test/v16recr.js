// Version 16 : recrutement (Candidats, vu ou non vu, glisser-déposer, voix : présélection, appel, échange, point au hiring manager).
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
(async () => {
  const lang = process.argv[2] || 'fr';
  const FR = lang === 'fr';
  const shots = path.join(__dirname, 'v16');
  fs.mkdirSync(shots, { recursive: true });
  const b = await chromium.launch(); const errs = []; let bad = 0;
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript((l) => { try { localStorage.setItem('vela-lang', l); } catch (e) {} }, lang);
  await p.goto('file:///home/user/hris/dist/index.html'); await p.waitForTimeout(2500);
  const check = (ok, label, extra = '') => { if (!ok) bad++; console.log(ok ? 'ok ' : 'KO ', label, extra ? '\n      ' + String(extra).slice(0, 300) : ''); };
  const role = async (r) => { await p.selectOption('.rolepick select', r); await p.waitForTimeout(300); };
  const say = async (q) => {
    const n = await p.locator('.ai .msg.bot').count();
    await p.fill('#vela-input', q); await p.keyboard.press('Enter');
    for (let k = 0; k < 30 && (await p.locator('.ai .msg.bot').count()) === n; k++) await p.waitForTimeout(50);
    await p.waitForTimeout(250);
    return (await p.locator('.ai .msg.bot').last().textContent()) || '';
  };
  const confirmLast = async () => {
    const c = p.locator('.ai .confirm').last();
    const n = await p.locator('.ai .msg.sys').count();
    await c.locator('.btn.primary').click();
    for (let k = 0; k < 20 && (await p.locator('.ai .msg.sys').count()) === n; k++) await p.waitForTimeout(50);
    return (await p.locator('.ai .msg.sys').last().textContent()) || '';
  };

  await role('recruteur');
  // 1. Voix : présélection, puis proposer un échange
  let r = await say(FR ? 'Passe Inès Royer en présélection' : 'Move Inès Royer to the shortlist');
  check(/présélection|shortlist/i.test(r) && /Inès Royer/.test(r), 'présélection à la voix', r);
  const chips = await p.locator('.ai .msg.bot').last().locator('xpath=following-sibling::*[1]').locator('.chip').allTextContents().catch(() => []);
  const allChips = await p.locator('.ai .chips .chip').allTextContents();
  check(allChips.some(x => /échange|call/i.test(x)) && allChips.some(x => /Appeler Inès|Call Inès/.test(x)), 'liens : proposer un échange et appeler', allChips.slice(-3).join(' | '));
  await p.waitForTimeout(300);
  const lane = p.locator('.lane').filter({ has: p.locator('.lane-h span', { hasText: FR ? 'Présélection' : 'Shortlist' }) }).first();
  check(await lane.locator('.cand', { hasText: 'Inès Royer' }).count() === 1, 'Inès Royer dans la colonne présélection');
  await p.locator('.ai .chips .chip', { hasText: FR ? 'Proposer un échange' : 'Offer a call' }).last().click(); await p.waitForTimeout(200);
  r = await confirmLast();
  check(/Proposition envoyée|Invitation sent/.test(r), 'échange proposé au candidat', r);
  // Appel
  r = await say(FR ? 'Appelle Inès Royer' : 'Call Inès Royer');
  check(/06 39 98/.test(r), 'appel à la voix', r);
  const toast = (await p.locator('.toast').last().textContent().catch(() => '')) || '';
  check(/06 39 98/.test(toast), 'toast d’appel', toast);
  // Caler un rendez-vous
  r = await say(FR ? 'Cale un rendez-vous avec Lucas Fournier' : 'Schedule a call with Lucas Fournier');
  check(/créneaux|slots/.test(r), 'caler un rendez-vous', r);
  await confirmLast();

  // 2. Colonnes : Candidats, non vus, survol
  const heads = (await p.locator('.lane-h > span:first-child').allTextContents()).map(x => x.trim());
  check(heads[0] === (FR ? 'Candidats' : 'Applicants') && heads[heads.length - 1] === (FR ? 'Refusés' : 'Rejected'), 'colonnes Candidats et Refusés', heads.join(' / '));
  const nUnseen = await p.locator('.cand.unseen').count();
  check(nUnseen >= 1, 'cartes non vues signalées', nUnseen);
  await p.screenshot({ path: path.join(shots, `board-${lang}.png`) });
  const firstNew = p.locator('.cand.unseen').first();
  const nm = (await firstNew.locator('.nm').textContent()).trim();
  await firstNew.hover(); await p.waitForTimeout(900);
  check(await p.locator('.cand.unseen', { hasText: nm }).count() === 0, 'survol : marqué comme vu', nm);
  // Marquer comme non vu depuis la fiche
  await p.locator('.cand', { hasText: nm }).first().click(); await p.waitForTimeout(300);
  check(await p.locator('.drawer a[href^="tel:+33639"]').count() === 1, 'fiche : bouton Appeler avec numéro');
  await p.locator('.drawer button', { hasText: FR ? 'Marquer comme non vu' : 'Mark as unseen' }).click(); await p.waitForTimeout(300);
  check(await p.locator('.cand.unseen', { hasText: nm }).count() === 1, 'remis en non vu', nm);

  // 3. Glisser-déposer : Lucas Fournier de présélection vers Entretien 2 (sans fenêtre)
  const src = p.locator('.cand', { hasText: 'Lucas Fournier' }).first();
  const dst = p.locator('.lane').filter({ has: p.locator('.lane-h span', { hasText: FR ? 'Entretien 2' : 'Interview 2' }) }).first();
  await src.dragTo(dst); await p.waitForTimeout(400);
  check(await dst.locator('.cand', { hasText: 'Lucas Fournier' }).count() === 1, 'glisser-déposer vers entretien 2');
  // Vers Entretien 1 : ouvre l'invitation
  const dst1 = p.locator('.lane').filter({ has: p.locator('.lane-h span', { hasText: FR ? 'Entretien 1' : 'Interview 1' }) }).first();
  await p.locator('.cand', { hasText: 'Inès Royer' }).first().dragTo(dst1); await p.waitForTimeout(400);
  check(await p.locator('.overlay .modal').count() >= 1, 'glisser vers entretien 1 : fenêtre d’invitation ouverte');
  await p.locator('.overlay .modal .btn.ghost').first().click().catch(() => {}); await p.waitForTimeout(200);

  // 4. Point au hiring manager à la voix : la fenêtre s'ouvre
  r = await say(FR ? 'Envoie un point au hiring manager' : 'Send an update to the hiring manager');
  await p.waitForTimeout(400);
  check(/propose|suggest/.test(r), 'point au hiring manager : réponse', r);
  const title = (await p.locator('.overlay .modal h2, .overlay .modal h3').first().textContent().catch(() => '')) || '';
  check(/hiring manager/i.test(title), 'fenêtre du point ouverte', title);
  await p.screenshot({ path: path.join(shots, `update-${lang}.png`) });
  console.log('errors:', errs.length, errs.slice(0, 3), '| failures:', bad);
  await b.close();
})();
