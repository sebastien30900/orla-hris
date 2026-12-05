// Reconnaissance : kudos (valeurs, aide Orla, fil, profil, évaluation), badges, rythme d'apprentissage, notifications, admin et voix.
// Usage : node test/gamif.js [fr|en] [chemin du build]
const { chromium } = require('playwright');
const fs = require('fs');
process.on('exit', () => {});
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
    const shot = n => p.screenshot({ path: `/tmp/shots/g-${tag}-${n}.png` });
    const role = async r => { await p.selectOption('.rolepick select', r); await p.waitForTimeout(350); };
    const closeAll = async () => { while (await p.locator('.overlay [aria-label="Fermer"], .overlay [aria-label="Close"]').count()) { await p.locator('.overlay [aria-label="Fermer"], .overlay [aria-label="Close"]').last().click(); await p.waitForTimeout(120); } };
    const go = async (fr, en) => { await p.evaluate(([a, b]) => { const re = new RegExp('^\\W*(' + a + '|' + b + ')\\W*$', 'i'); const l = [...document.querySelectorAll('.nav-item, .bottom-nav button, nav button')]; const x = l.find(x => re.test(x.textContent.trim())) || l.find(x => x.textContent.includes(a) || x.textContent.includes(b)); x && x.click(); }, [fr, en]); await p.waitForTimeout(450); };

    // 1. Manager : signal privé et envoi d'un kudo avec l'aide d’Orla
    await role('manager');
    const nudge = p.locator('.todo-row', { hasText: T('Dire merci à', 'Say thanks to') });
    ok(await nudge.count() === 1, `${tag} signal kudos dans À faire`);
    await nudge.first().click(); await p.waitForTimeout(300);
    const modal = p.locator('.overlay .modal').last();
    ok(await modal.count() === 1, `${tag} fenêtre kudo ouverte`);
    await modal.locator('textarea').fill(T('Bravo pour l’atelier', 'Great workshop'));
    await modal.locator('.chip').nth(2).click();
    await modal.locator('button', { hasText: T('plus précis', 'more specific') }).click(); await p.waitForTimeout(200);
    ok(await modal.locator('.kudo-sug').count() === 1, `${tag} suggestion d’Orla`);
    await shot('1-kudo');
    await modal.locator('button', { hasText: T('Utiliser cette version', 'Use this version') }).click();
    await modal.locator('.btn.primary').click(); await p.waitForTimeout(300);
    ok(await p.locator('.post .kudo-v').count() >= 1, `${tag} kudo avec valeur dans le fil`);

    // 2. Profil de Léa (manager) : badges, kudos, évaluation
    // ouverture directe du profil par Orla
    const say = async (q) => {
      const n = await p.locator('.ai .msg.bot').count();
      if (!(await p.locator('#vela-input').count())) { await p.locator('.fab:visible, .open-ai:visible').first().click().catch(() => {}); await p.waitForTimeout(300); }
      if (!(await p.locator('#vela-input').count())) { await p.screenshot({ path: '/tmp/shots/dbg.png' }); console.log('DBG', await p.locator('.overlay').count(), await p.locator('h1').first().textContent()); }
      await p.fill('#vela-input', q); await p.keyboard.press('Enter');
      for (let k = 0; k < 30 && (await p.locator('.ai .msg.bot').count()) === n; k++) await p.waitForTimeout(60);
      await p.waitForTimeout(200);
      const txt = (await p.locator('.ai .msg.bot').last().textContent()) || '';
      if (w < 600 && !(await p.locator('.ai .confirm .btn.primary').count())) await hideAi();
      return txt;
    };
    const hideAi = async () => { const x = p.locator('[aria-label="Fermer l’assistant"], [aria-label="Close the assistant"]'); if (await x.count()) { await x.first().click(); await p.waitForTimeout(250); } };
    const confirmCard = async () => { const c = p.locator('.ai .confirm').last(); if (!(await c.count())) return ''; const n = await p.locator('.ai .msg.sys').count(); await c.locator('.btn.primary').click(); for (let k = 0; k < 20 && (await p.locator('.ai .msg.sys').count()) === n; k++) await p.waitForTimeout(60); const r = (await p.locator('.ai .msg.sys').last().textContent()) || ''; if (w < 600) await hideAi(); return r; };
    let r = await say(T('Quels sont les badges de Léa ?', 'What badges does Léa have?'));
    ok(/PSPO|Scrum|Buddy|badge/i.test(r), `${tag} voix badges de Léa : ${r.slice(0, 90)}`);
    await p.waitForTimeout(300);
    const nb = async () => (await p.locator('#pl-skills .badge').count()) + (await p.locator('#pl-skills .sk-pr', { hasText: 'Badge' }).count());
    ok(await nb() >= 2, `${tag} badges dans les compétences de Léa (preuves et certifications)`);
    ok(await p.locator('#pl-reco .kudo-l li').count() >= 1, `${tag} kudos sur le profil de Léa`);
    await p.locator('#pl-reco').scrollIntoViewIfNeeded(); await shot('2-profil');
    if (w > 600) {
      await p.locator('#pl-skills button', { hasText: T('Attribuer un badge', 'Award a badge') }).click(); await p.waitForTimeout(200);
      await p.locator('.overlay .modal input.input').last().fill('Mentor du programme data');
      await p.locator('.overlay .modal .btn.primary').click(); await p.waitForTimeout(250);
      ok(await nb() >= 3, `${tag} badge attribué à la main`);
    }
    await p.locator('#pl-forms button.link', { hasText: /Revue annuelle 2026|annual review|Annual review/i }).first().click(); await p.waitForTimeout(300);
    ok(await p.locator('[data-testid=kudos-recap]').count() === 1, `${tag} kudos proposés dans l’évaluation`);
    await p.locator('[data-testid=kudos-recap]').scrollIntoViewIfNeeded().catch(() => {}); await shot('2b-revue');
    await closeAll();

    // 4. Collaborateur : rythme d'apprentissage, désactivation personnelle, notifications
    await role('collab');
    await go('Formation', 'Learning');
    const rc = p.locator('[data-testid=rhythm]');
    ok(await rc.count() === 1, `${tag} carte rythme d’apprentissage`);
    ok(await rc.locator('.rw.pause').count() >= 1, `${tag} semaines en pause pendant les congés`);
    await rc.scrollIntoViewIfNeeded(); await shot('3-rythme');
    await rc.locator('input[type=checkbox]').first().click(); await p.waitForTimeout(200);
    ok(await p.locator('[data-testid=rhythm].off').count() === 1, `${tag} rythme désactivé par le collaborateur`);
    r = await say(T('Active mon rythme d’apprentissage', 'Turn on my learning rhythm'));
    ok(await p.locator('[data-testid=rhythm]:not(.off)').count() === 1, `${tag} rythme réactivé à la voix : ${r.slice(0, 60)}`);
    await closeAll(); await hideAi();
    await p.locator('button[aria-label="Réglages"], button[aria-label="Settings"]').first().click(); await p.waitForTimeout(150);
    await p.locator('.pop button', { hasText: T('Mes notifications', 'My notifications') }).click(); await p.waitForTimeout(200);
    ok(await p.locator('[data-testid=notif-prefs] input[type=checkbox]').count() >= 5, `${tag} préférences de notification`);
    await shot('4-notifs');
    await closeAll();
    r = await say(T('Dis merci à Zoé pour la nouvelle charte graphique, les clients l’ont adorée', 'Say thanks to Zoé for the new brand guidelines, customers loved them'));
    const sent = await confirmCard();
    ok(/Kudo/.test(sent), `${tag} kudo à la voix : ${sent.slice(0, 60)}`);

    // 5. Admin : réglages en dialogue et écran
    await role('rh');
    r = await say(T('Ajoute la valeur Apprendre vite', 'Add the value Learn fast'));
    ok(/Apprendre vite|Learn fast/.test(r), `${tag} valeur ajoutée à la voix`);
    await p.waitForTimeout(300);
    ok(await p.locator('[data-testid=adm-kudos]').count() === 1, `${tag} écran admin kudos`);
    await shot('5-admin');
    r = await say(T('Les notifications de 8 h à 19 h', 'Notifications from 8 to 7 pm'));
    ok(/8/.test(r), `${tag} plage de notification à la voix : ${r.slice(0, 60)}`);
    ok(await p.locator('[data-testid=adm-notif]').count() === 1, `${tag} écran admin notifications`);
    await p.evaluate(() => { const b = [...document.querySelectorAll('.adm-l')].find(x => /badges/i.test(x.textContent)); b && b.click(); }); await p.waitForTimeout(250);
    ok(await p.locator('[data-testid=adm-badges] tbody tr').count() >= 8, `${tag} liste des badges`);
    await p.evaluate(() => { const b = [...document.querySelectorAll('.adm-l')].find(x => /Rythme|rhythm/i.test(x.textContent)); b && b.click(); }); await p.waitForTimeout(250);
    ok(await p.locator('[data-testid=adm-rhythm]').count() === 1, `${tag} écran admin rythme`);

    ok(!errs.length, `${tag} aucune erreur ${errs.slice(0, 2).join(' | ')}`);
    await p.close();
  }
  } catch (e) { out.push('CRASH ' + e.message.split('\n')[0]); fails++; }
  console.log(out.join('\n'));
  console.log(fails ? `${fails} échec(s)` : 'tout est ok');
  await b.close();
  process.exit(fails ? 1 : 0);
})();
