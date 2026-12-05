// Environnements (prod, préprod, test), copie guidée par Orla, journal d'audit et repère des champs modifiés (FR et EN, PC et mobile).
const { chromium } = require('playwright');
const FRW = /(^|[\s(«“'’])(le|la|les|des|du|une|est|pour|avec|dans|sur|pas|aux|qui|que|ses|leur|au|et|ou|en|données|paramétrage|rafraîchir|copier|journal|modifié|suppression)(?=[\s,.:;!?)»”]|$)/i;
(async () => {
  const lang = process.argv[2] || 'fr'; const FR = lang === 'fr'; const T = (fr, en) => (FR ? fr : en);
  const b = await chromium.launch(); const errs = []; let bad = 0;
  const check = (ok, label, extra = '') => { if (!ok) bad++; console.log(ok ? 'ok ' : 'KO ', label, extra ? '\n      ' + String(extra).slice(0, 400) : ''); };
  const noFr = (txt) => txt.split('\n').map(x => x.trim()).filter(x => x && FRW.test(x.replace(/\b(Orféo|Orla|Camille Laurent|Hélène Marchal|Inès Haddad|Lucie Garnier|Nadia Ferrand|Romain Giraud|Marc Dubois|Thomas Bernard)\b/g, '')));
  for (const [vp, W] of [['d', 1440], ['m', 390]]) {
    const p = await b.newPage({ viewport: { width: W, height: vp === 'd' ? 900 : 844 } });
    p.on('pageerror', e => errs.push(vp + ': ' + e.message));
    await p.addInitScript((l) => { try { localStorage.setItem('vela-lang', l); localStorage.setItem('vela-tour', '1'); } catch (e) {} }, lang);
    await p.goto('file:///home/user/hris/dist/index.html'); await p.waitForTimeout(2500);
    const role = async (r) => { await p.selectOption('.rolepick select', r); await p.waitForTimeout(450); };
    const nav = async (label) => {
      const f = (l) => { const b = [...document.querySelectorAll('.nav-item, .bottom-nav button')].find(x => x.offsetParent && x.textContent.trim().endsWith(l)); if (b) { b.click(); return true; } return false; };
      if (!(await p.evaluate(f, label)) && vp === 'm') { await p.click('.bottom-nav button:last-child').catch(() => {}); await p.waitForTimeout(250); await p.evaluate(f, label); }
      await p.waitForTimeout(500);
    };
    const admin = async (tile, sec) => { await nav('Administration'); await p.click(`.adm-tile:has-text("${tile}")`); await p.waitForTimeout(350); if (sec) { await p.click(`.adm-l:has-text("${sec}")`); await p.waitForTimeout(300); } };
    const noScroll = async (l) => { if (W <= 390) check(await p.evaluate(() => document.documentElement.scrollWidth) <= 392, vp + ' pas de défilement horizontal (' + l + ')'); };

    // 1. Environnements
    await role('rh'); await admin(T('Environnements', 'Environments'));
    check(await p.locator('.env-card').count() === 3, vp + ' trois environnements');
    await p.click('[data-testid=env-refresh-test]'); await p.waitForTimeout(250);
    check(await p.locator('[data-testid=env-modal]').count() === 1, vp + ' fenêtre de rafraîchissement');
    await p.click('[data-testid=env-go]'); await p.waitForTimeout(2700);
    const tcard = await p.locator('.env-card[data-env=test]').innerText();
    check(/(3 déc|3 Dec)/i.test(tcard), vp + ' test rafraîchi aujourd’hui', tcard);
    await p.click('[data-testid=env-refresh-preprod]'); await p.waitForTimeout(250);
    check(/(pas encore copié|not yet copied)/.test(await p.locator('[data-testid=env-modal]').innerText()), vp + ' préprod : alerte sur les changements non copiés');
    await p.click('[data-testid=env-modal] .modal-f .btn:not(.primary)'); await p.waitForTimeout(200);
    if (!FR) { const left = noFr(await p.locator('[data-testid=env-list]').innerText()); check(!left.length, vp + ' environnements : rien en français', left.join(' | ')); }
    await noScroll('environnements');
    await p.screenshot({ path: `/home/user/hris/test/v16/env-${vp}-${lang}.png`, fullPage: false });

    // 2. Copie préprod vers prod
    await p.click(`.adm-l:has-text("${T('Copier en production', 'Copy to production')}")`); await p.waitForTimeout(300);
    check(await p.locator('.env-item').count() === 6, vp + ' six changements en préprod');
    for (const id of ['pc1', 'pc2', 'pc4']) await p.click(`.env-item[data-item=${id}] input`);
    await p.click('[data-testid=env-analyse]'); await p.waitForTimeout(1000);
    check(await p.locator('.env-rep').count() === 3, vp + ' analyse : 3 éléments');
    check(await p.locator('.env-rep.bad').count() === 2 && await p.locator('.env-rep.good').count() === 1, vp + ' analyse : 2 conflits, 1 sans risque');
    if (!FR) { const left = noFr(await p.locator('[data-testid=env-report]').innerText()); check(!left.length, vp + ' analyse : rien en français', left.join(' | ')); }
    await p.screenshot({ path: `/home/user/hris/test/v16/env-copy-${vp}-${lang}.png` });
    await p.click('[data-testid=env-copy-go]'); await p.waitForTimeout(200); await p.click('[data-testid=env-copy-ok]'); await p.waitForTimeout(400);
    check(await p.locator('.env-item').count() === 3, vp + ' copie : 3 changements restent en préprod');
    check(await p.locator('.env-copyrec').count() === 1, vp + ' copie : historique avec point de restauration');
    await noScroll('copie');

    // 3. Journal d'audit
    await admin(T('Journal d’audit', 'Audit log'));
    const n0 = await p.locator('.audit-row').count();
    check(n0 >= 20, vp + ' journal : lignes affichées', n0);
    const first = await p.locator('.audit-row').first().innerText();
    check(/(production)/i.test(first) && await p.locator('.audit-row').first().locator('.ai-chip').count() === 1, vp + ' journal : la copie est en tête, marquée Orla', first);
    await p.selectOption('[data-testid=audit-kind]', 'delete'); await p.waitForTimeout(250);
    const nd = await p.locator('.audit-row').count(); const nk = await p.locator('.audit-row[data-kind=delete]').count();
    check(nd >= 3 && nd === nk, vp + ' journal : filtre suppressions', nd + ' / ' + nk);
    await p.locator('.audit-row .audit-main').first().click(); await p.waitForTimeout(200);
    check(await p.locator('.audit-ch').count() === 1, vp + ' journal : avant et après visibles');
    if (!FR) { const left = noFr(await p.locator('[data-testid=audit]').innerText()); check(!left.length, vp + ' journal : rien en français', left.join(' | ')); }
    await noScroll('journal');
    await p.screenshot({ path: `/home/user/hris/test/v16/audit-${vp}-${lang}.png` });
    await p.selectOption('[data-testid=audit-kind]', ''); await p.waitForTimeout(150);

    // 4. Voix
    if (!(await p.locator('#vela-input').isVisible().catch(() => false))) { const m = p.locator('.bottom-nav .fab'); if (await m.isVisible().catch(() => false)) await m.click(); else await p.click('.gs-mic'); await p.waitForTimeout(500); }
    const say = async (q, ok = true) => {
      const n = await p.locator('.ai .msg.bot').count();
      await p.fill('#vela-input', q); await p.keyboard.press('Enter');
      for (let k = 0; k < 60 && (await p.locator('.ai .msg.bot').count()) === n; k++) await p.waitForTimeout(50);
      await p.waitForTimeout(400);
      const r = (await p.locator('.ai .msg.bot').last().textContent()) || '';
      if (ok) { const c = p.locator('.ai .confirm').last(); if (await c.count() && await c.locator('.btn.primary').isVisible().catch(() => false)) { await c.locator('.btn.primary').click(); await p.waitForTimeout(400); } }
      return r;
    };
    let r = await say(T('Passe en préprod', 'Switch to pre-production'));
    check(await p.locator('[data-testid=env-bar]').count() === 1, vp + ' voix : bandeau préproduction', r);
    r = await say(T('Copie le paramétrage de préprod en prod', 'Copy pre-production settings to production'));
    check(/(3)/.test(r) && /(arbitrer|decision|decide)/.test(r), vp + ' voix : analyse des 3 changements restants', r);
    r = await say(T('Rafraîchis la préprod', 'Refresh pre-production')); await p.waitForTimeout(2500);
    check(/(rafraîchissement|refresh)/i.test(r), vp + ' voix : rafraîchissement préparé', r);
    r = await say(T('Qui a modifié la bande G9 ?', 'Who changed the G9 band?'));
    check(/Camille/.test(r) && /63/.test(r), vp + ' voix : qui a modifié la bande G9', r);
    r = await say(T('Qu’a fait Orla cette semaine ?', 'What did Orla do this week?'));
    check(/Orla/.test(r) && /(production)/i.test(r), vp + ' voix : actions d’Orla de la semaine', r);
    r = await say(T('Passe en production', 'Switch to the production environment'));
    check(await p.locator('[data-testid=env-bar]').count() === 0, vp + ' voix : retour en production', r);

    // 5. Repère des champs modifiés sur le profil
    r = await say(T('Qu’est-ce qui a changé sur le profil de Sami ?', 'What changed on Sami’s profile?'));
    await p.waitForTimeout(500);
    check(/Sami/.test(r) && /(Cost center)/.test(r), vp + ' voix : changements du dossier de Sami', r);
    await p.click('[aria-label="' + T('Fermer l’assistant', 'Close the assistant') + '"]').catch(() => {}); await p.waitForTimeout(300);
    await p.click('[data-testid=pf-hist]'); await p.waitForTimeout(250);
    check(await p.locator('[data-testid=field-hist] .fh-list li').count() >= 2, vp + ' profil : historique à la demande');
    if (!FR) { const left = noFr(await p.locator('[data-testid=field-hist]').innerText()); check(!left.length, vp + ' historique : rien en français', left.join(' | ')); }
    await p.click('[data-testid=field-hist] .modal-h .btn'); await p.waitForTimeout(200);
    check(await p.locator('.chg').count() >= 2, vp + ' profil : repères sur les champs modifiés', await p.locator('.chg').count());
    await p.locator('.chg[data-chg=costCenter]').click(); await p.waitForTimeout(200);
    const pop = await p.locator('.chg-w.open .chg-pop').innerText().catch(() => '');
    check(/(Avant|Before)/.test(pop) && /CC-420/.test(pop) && /Inès/.test(pop), vp + ' profil : ancienne valeur, date et auteur au toucher', pop);
    await noScroll('profil');
    await p.screenshot({ path: `/home/user/hris/test/v16/field-${vp}-${lang}.png` });
    await p.close();
  }
  check(!errs.length, 'aucune erreur JS', errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' KO' : 'tout est vert');
  process.exit(bad ? 1 : 0);
})();
