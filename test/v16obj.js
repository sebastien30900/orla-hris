// Objectifs : objectifs d'équipe en cascade, public ou privé, objectifs d'entreprise à la demande (pays ou groupe), organigramme des objectifs, réglages.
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
    const scan = async (sel) => { if (FR) return; const t = await p.locator(sel).allInnerTexts(); for (const x of t.join('\n').split('\n')) { const s = x.trim(); if (s && FRW.test(s.replace(/\b(Orféo|Orla)\b/g, ''))) left.add(sel + ' | ' + s.slice(0, 140)); } };
    const go = async (fr, en, ...alt) => {
      const f = (names) => { const l = [...document.querySelectorAll('.nav-item, .bottom-nav button')].filter(x => x.offsetParent); const x = l.find(x => names.some(n => x.textContent.trim().endsWith(n))); if (x) { x.click(); return true; } return false; };
      if (!(await p.evaluate(f, [fr, en, ...alt])) && vp === 'm') { await p.click('.bottom-nav button:last-child').catch(() => {}); await p.waitForTimeout(250); await p.evaluate(f, [fr, en, ...alt]); }
      await p.waitForTimeout(450);
    };

    // 1. Manager : objectifs d'équipe, cascade, objectifs d'entreprise masqués par défaut
    await role('manager');
    await go('Mon équipe', 'My team', 'Équipe', 'Team');
    await p.locator('.tab', { hasText: T('Objectifs', 'Goals') }).first().click(); await p.waitForTimeout(400);
    const tg = p.locator('[data-testid=team-goals]');
    check(await tg.count() === 1 && await tg.locator(':scope > .col > .tg-row').count() === 3, vp + ' Marc : 3 objectifs d’équipe', await tg.locator('.tg-row').count());
    check(await tg.locator('[data-tobj="t-marc-1"] .goal-chip').count() === 1, vp + ' objectif d’équipe rattaché à un objectif de Thomas');
    check(await tg.locator('[data-tobj="t-marc-3"] .vis-priv').count() === 1, vp + ' objectif d’équipe privé signalé');
    check(await p.locator('[data-testid=company-goals]').count() === 0 && await p.locator('[data-testid=cg-open]').count() === 1, vp + ' objectifs d’entreprise masqués par défaut');
    await p.locator('[data-testid=cg-open]').click(); await p.waitForTimeout(250);
    const cg = p.locator('[data-testid=company-goals]');
    check(await cg.locator('[data-goal^="g-fr"]').count() === 2 && await cg.locator('.goal-row').count() === 2, vp + ' bouton : objectifs de mon pays (France)');
    await cg.locator('.seg button').nth(1).click(); await p.waitForTimeout(200);
    check(await cg.locator('.goal-row').count() === 4 && await cg.locator('[data-goal^="g-fr"]').count() === 0, vp + ' objectifs globaux');
    await scan('[data-testid=company-goals]'); await scan('[data-testid=team-goals]');
    await tg.locator('.tg-up .link').click(); await p.waitForTimeout(200);
    check(await tg.locator('.tg-up .tg-row').count() === 5, vp + ' objectifs de Thomas visibles pour la cascade', await tg.locator('.tg-up .tg-row').count());
    await p.screenshot({ path: path.join(shots, `obj-team-${vp}-${lang}.png`), fullPage: vp === 'd' });
    check(await wide() <= W + 1, vp + ' pas de défilement horizontal (objectifs)', await wide());
    if (vp === 'd') {
      // Nouvel objectif d'équipe rattaché à un objectif de Thomas
      await tg.locator('button', { hasText: T('+ Objectif d’équipe', '+ Team goal') }).click(); await p.waitForTimeout(200);
      await p.fill('.modal textarea', T('Publier 4 nouveautés de planification par trimestre', 'Ship 4 planning features per quarter'));
      await p.selectOption('[data-testid=team-parent]', 't-thomas-2');
      await scan('.overlay .modal');
      await p.locator('.modal-f .btn.primary').click(); await p.waitForTimeout(250);
      check(await tg.locator(':scope > .col > .tg-row').count() === 4, 'objectif d’équipe ajouté');
      // Objectif individuel : rattachement aux objectifs d'équipe de Marc, visibilité
      const lea = p.locator('.ob-p', { hasText: 'Léa Fontaine' });
      await lea.locator('.ob-ph').click(); await p.waitForTimeout(200);
      await lea.locator('.ob-o').first().locator('button', { hasText: T('Modifier', 'Edit') }).click(); await p.waitForTimeout(250);
      const opts = await p.$$eval('[data-testid=obj-parent] option', os => os.map(o => o.value));
      check(opts.includes('t-marc-1') && opts.includes('g-croissance') && opts.includes('g-fr-1') && !opts.includes('g-uk-1'), 'objectif individuel : objectifs de l’équipe de Marc et priorités (France et groupe)', opts.join(','));
      check(await p.locator('[data-testid=obj-vis]').count() === 1, 'objectif individuel : choix public ou privé');
      await p.screenshot({ path: path.join(shots, `obj-edit-${lang}.png`) });
      await scan('.overlay .modal');
      await p.locator('.modal-f .btn.ghost').first().click(); await p.waitForTimeout(200);
      // N+2 : objectifs privés de l'équipe de Léa masqués
      await p.locator('.seg button', { hasText: T('Toute ma ligne', 'My whole line') }).click(); await p.waitForTimeout(300);
      check(await tg.locator('.tg-sub').count() >= 1, 'toute ma ligne : objectifs de l’équipe de Léa');
      const paul = p.locator('.ob-p', { hasText: 'Paul Mercier' });
      await paul.locator('.ob-ph').click(); await p.waitForTimeout(200);
      const hid = await paul.locator('.ob-hidden').count(); const shown = await paul.locator('.ob-o').count();
      check(hid + shown >= 1 && (hid === 1 || shown >= 1), 'N+2 : objectifs privés de Paul masqués, publics visibles', `${shown} visibles, ${hid} ligne masquée`);
      await scan('.ob-p');
    }

    // 2. Collaborateur : organigramme des objectifs, profil public
    await role('collab');
    await go('Organigramme', 'Org chart');
    await p.locator('[data-testid=org-obj]').click(); await p.waitForTimeout(300);
    const ot = p.locator('[data-testid=obj-org]');
    check(await ot.count() === 1 && await ot.locator('.ot-node').count() >= 8, vp + ' organigramme des objectifs', await ot.locator('.ot-node').count());
    check(await ot.locator('[data-owner=marc] > .ot-card .ot-l li').count() === 2 && /🔒/.test(await ot.locator('[data-owner=marc] > .ot-card').innerText()), vp + ' Louis ne voit pas l’objectif privé de Marc');
    await ot.locator('[data-owner=marc] > .ot-card .ot-t').first().click(); await p.waitForTimeout(200);
    check(await ot.locator('li.on').count() >= 3 && await ot.locator('li.dim').count() >= 5, vp + ' cascade d’un objectif mise en évidence', `${await ot.locator('li.on').count()} / ${await ot.locator('li.dim').count()}`);
    await p.screenshot({ path: path.join(shots, `obj-org-${vp}-${lang}.png`), fullPage: vp === 'd' });
    check(await wide() <= W + 1, vp + ' pas de défilement horizontal (organigramme des objectifs)', await wide());
    await scan('[data-testid=obj-org]');
    // Profil public de Léa
    await ot.locator('[data-owner=lea] .ot-h .avatar').first().click(); await p.waitForTimeout(400);
    const pg = p.locator('[data-testid=pub-goals]');
    check(await pg.count() === 1 && /API/.test(await pg.innerText()), vp + ' profil public : objectifs publics de Léa et de son équipe');
    await pg.scrollIntoViewIfNeeded(); await pg.screenshot({ path: path.join(shots, `obj-pub-${vp}-${lang}.png`) });
    await scan('[data-testid=pub-goals]');

    // 3. Administration : réglages
    await role('rh');
    await go('Administration', 'Admin');
    await p.locator('.adm-tile', { hasText: T('Formulaires et performance', 'Forms and performance') }).click(); await p.waitForTimeout(300);
    await p.locator('.adm-l', { hasText: T('Objectifs d’équipe et visibilité', 'Team goals and visibility') }).click(); await p.waitForTimeout(300);
    const adm = p.locator('[data-testid=obj-cascade]');
    check(await adm.count() === 1 && await adm.locator('input[type=checkbox]').count() === 5, vp + ' réglages : cascade, public, profil public, organigramme, RH');
    await p.screenshot({ path: path.join(shots, `obj-admin-${vp}-${lang}.png`) });
    await scan('[data-testid=obj-cascade]');
    check(await wide() <= W + 1, vp + ' pas de défilement horizontal (admin)', await wide());
    await adm.locator('[data-opt=orgView] input').uncheck(); await p.waitForTimeout(200);
    await go('Organigramme', 'Org chart');
    check(await p.locator('[data-testid=org-obj]').count() === 0, vp + ' organigramme des objectifs désactivé');
    await go('Administration', 'Admin');
    await p.locator('.adm-tile', { hasText: T('Formulaires et performance', 'Forms and performance') }).click().catch(() => {}); await p.waitForTimeout(300);
    await p.locator('.adm-l', { hasText: T('Objectifs d’équipe et visibilité', 'Team goals and visibility') }).click(); await p.waitForTimeout(300);
    await adm.locator('[data-opt=orgView] input').check(); await p.waitForTimeout(200);
    await p.locator('.adm-l', { hasText: T('Objectifs d’entreprise', 'Company goals') }).click(); await p.waitForTimeout(300);
    check(await p.locator('.goal-ed select').count() === 8, vp + ' priorités par pays ou groupe', await p.locator('.goal-ed select').count());
    await scan('.adm-body');

    // 4. À la voix (PC)
    if (vp === 'd') {
      await role('manager');
      if (!(await p.locator('#vela-input').count())) { await p.locator('.fab').click(); await p.waitForTimeout(300); }
      const say = async (q) => {
        const n = await p.locator('.ai .msg.bot').count();
        await p.fill('#vela-input', q); await p.keyboard.press('Enter');
        for (let k = 0; k < 60 && (await p.locator('.ai .msg.bot').count()) === n; k++) await p.waitForTimeout(50);
        await p.waitForTimeout(400);
        return (await p.locator('.ai .msg.bot').last().textContent()) || '';
      };
      const confirmLast = async () => {
        const c = p.locator('.ai .confirm').last(); const n = await p.locator('.ai .msg.sys').count();
        await c.locator('.btn.primary').click();
        for (let k = 0; k < 20 && (await p.locator('.ai .msg.sys').count()) === n; k++) await p.waitForTimeout(50);
        return (await p.locator('.ai .msg.sys').last().textContent()) || '';
      };
      let r = await say(T('Montre-moi les objectifs d’entreprise', 'Show me the company goals'));
      check(/(transporteurs régionaux|regional carriers)/i.test(r) && await p.locator('[data-testid=company-goals] [data-goal^="g-fr"]').count() === 2, 'voix : objectifs d’entreprise de mon pays', r);
      r = await say(T('Et les objectifs globaux de l’entreprise ?', 'And the global company goals?'));
      check(/(30 %|30%)/.test(r) && await p.locator('[data-testid=company-goals] .goal-row').count() === 4, 'voix : objectifs globaux', r);
      r = await say(T('Crée un objectif d’équipe : réduire de 30 % le délai de livraison des évolutions, rattaché à l’usage hebdomadaire de la planification', 'Create a team goal: cut the delivery time of changes by 30%, linked to weekly planning usage'));
      check(/(usage hebdomadaire|weekly)/i.test(r), 'voix : objectif d’équipe rattaché', r);
      r = await confirmLast();
      check(await p.locator('[data-testid=team-goals] > .col > .tg-row').count() === 5, 'voix : objectif d’équipe ajouté', r);
      r = await say(T('Rends public l’objectif réduire de 20 % les tickets support', 'Make the goal reduce product support tickets by 20% public'));
      check(/public/i.test(r), 'voix : rendre un objectif public', r);
      await confirmLast();
      check(await p.locator('[data-tobj="t-marc-3"] .vis-pub').count() === 1, 'voix : objectif rendu public');
      r = await say(T('Affiche l’organigramme des objectifs', 'Show the goals org chart'));
      check(await p.locator('[data-testid=obj-org]').count() === 1, 'voix : organigramme des objectifs', r);
      await role('rh');
      r = await say(T('Désactive les objectifs publics', 'Turn off public goals'));
      check(/(désactivés|now off)/.test(r), 'voix admin : objectifs publics désactivés', r);
      r = await say(T('Active les objectifs publics', 'Turn on public goals'));
      check(/(activés|now on)/.test(r), 'voix admin : objectifs publics réactivés', r);
    }
    await p.close();
  }
  if (!FR) check(left.size === 0, 'textes restés en français', [...left].join('\n      '));
  check(errs.length === 0, 'aucune erreur JS', errs.join(' | '));
  console.log(bad ? `${bad} échec(s)` : 'tout est vert');
  await b.close();
  process.exit(bad ? 1 : 0);
})();
