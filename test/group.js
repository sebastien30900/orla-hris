// Groupe et harmonisation (version 42) : structure, réglages hérités, verrous, score et radar, modèles, notifications,
// marques, documentation, et les phrases dites à Orla (FR et EN, PC et mobile).
const { chromium } = require('playwright');
const FILE = process.env.DIST || 'file:///home/user/vela-hris/dist/index.html';
(async () => {
  const lang = process.argv[2] || 'fr'; const FR = lang === 'fr'; const T = (fr, en) => (FR ? fr : en);
  const b = await chromium.launch(); const errs = []; let bad = 0;
  const check = (ok, label, extra = '') => { if (!ok) bad++; console.log(ok ? 'ok ' : 'KO ', label, extra ? '\n      ' + String(extra).slice(0, 500) : ''); };
  for (const [vp, W] of [['d', 1440], ['m', 390]]) {
    const p = await b.newPage({ viewport: { width: W, height: vp === 'd' ? 900 : 844 } });
    p.on('pageerror', e => errs.push(vp + ': ' + e.message));
    await p.addInitScript((l) => { try { localStorage.setItem('vela-lang', l); localStorage.setItem('vela-tour', '1'); } catch (e) {} }, lang);
    await p.goto(FILE); await p.waitForTimeout(2500);
    const role = async (r) => { await p.selectOption('.rolepick select', r); await p.waitForTimeout(450); };
    const nav = async (label) => {
      const f = (l) => { const b = [...document.querySelectorAll('.nav-item, .bottom-nav button')].find(x => x.offsetParent && x.textContent.trim().endsWith(l)); if (b) { b.click(); return true; } return false; };
      if (!(await p.evaluate(f, label)) && vp === 'm') { await p.click('.bottom-nav button:last-child').catch(() => {}); await p.waitForTimeout(250); await p.evaluate(f, label); }
      await p.waitForTimeout(500);
    };
    const tile = T('Groupe et harmonisation', 'Group and harmonisation');
    const sec = async (s) => { await p.click(`.adm-l:has-text("${s}")`); await p.waitForTimeout(300); };
    const noScroll = async (l) => { if (W <= 390) check(await p.evaluate(() => document.documentElement.scrollWidth) <= 392, vp + ' pas de défilement horizontal (' + l + ')'); };
    await role('rh'); await nav('Administration');
    check(await p.locator(`.adm-tile:has-text("${tile}")`).count() === 1, vp + ' tuile Groupe et harmonisation');
    await p.click(`.adm-tile:has-text("${tile}")`); await p.waitForTimeout(400);
    const st = await p.locator('[data-testid=grp-structure]').innerText();
    check(/Orféo UK Ltd/.test(st) && /Tramo/.test(st), vp + ' structure : entités et marque', st.slice(0, 300));
    await noScroll('structure');
    await p.screenshot({ path: `test/v16/grp-structure-${vp}-${lang}.png` });

    await sec(T('Réglages hérités', 'Inherited settings'));
    await p.click('[data-lvl=UK]'); await p.waitForTimeout(250);
    const rel = await p.locator('.gset[data-set=relance]').innerText();
    check(/(Modifié ici|Changed here)/.test(rel), vp + ' UK : relance modifiée ici', rel);
    const ceo = await p.locator('.gset[data-set=ceo]').innerText();
    check(/(Ne varie pas|Does not vary)/.test(ceo), vp + ' UK : validation CEO ne varie pas par pays', ceo);
    await p.click('[data-lvl=tramo]'); await p.waitForTimeout(250);
    const mal = await p.locator('.gset[data-set=maladie]').innerText();
    check(/(Ne varie pas par marque|Does not vary by brand)/.test(mal), vp + ' Tramo : justificatif ne varie pas par marque', mal);
    await p.click('[data-lvl=UK]'); await p.waitForTimeout(200);
    await p.locator('.gset[data-set=relance] [data-testid=g-reset]').click(); await p.waitForTimeout(250);
    check(/(Hérité du groupe|Inherited from the group)/.test(await p.locator('.gset[data-set=relance]').innerText()), vp + ' revenir à l’héritage');
    await noScroll('réglages');
    await p.screenshot({ path: `test/v16/grp-settings-${vp}-${lang}.png` });

    await sec(T('Harmonisation et écarts', 'Harmonisation and gaps'));
    const h = await p.locator('[data-testid=grp-harmony]').innerText();
    check(/\d+ ?%/.test(h), vp + ' score affiché', h.slice(0, 200));
    const nd = await p.locator('.gdiff').count();
    check(nd >= 3, vp + ' radar : différences France et UK', nd);
    check(/(À garder|Keep)/.test(await p.locator('.gdiff[data-diff=maladie]').innerText()), vp + ' radar : écart légal gardé');
    await p.selectOption('[data-testid=g-who]', 'ethan'); await p.waitForTimeout(200);
    check(/(Royaume-Uni|United Kingdom)/.test(await p.locator('.gchain').innerText()), vp + ' chaîne pour Ethan');
    await noScroll('harmonisation');
    await p.screenshot({ path: `test/v16/grp-harmony-${vp}-${lang}.png` });

    await sec(T('Modèles groupe', 'Group templates'));
    await p.locator('[data-tpl=bienvenue] .card-h .btn').click(); await p.fill('[data-testid=tpl-chg]', T('Lien vers la vidéo du CEO', 'Link to the CEO video')); await p.click('[data-testid=tpl-pub]'); await p.waitForTimeout(300);
    check(/v6/.test(await p.locator('[data-tpl=bienvenue]').innerText()), vp + ' modèle publié en v6');
    await sec(T('Catalogue des notifications', 'Notification catalogue'));
    check(await p.locator('[data-notif]').count() === 6, vp + ' six notifications');
    await sec(T('Identité et vocabulaire par marque', 'Brand identity and vocabulary'));
    check(/(conforme AA|AA compliant)/.test(await p.locator('[data-testid=grp-brands]').innerText()), vp + ' contraste vérifié');
    await noScroll('marques');
    await p.screenshot({ path: `test/v16/grp-brands-${vp}-${lang}.png` });
    await sec(T('Documentation du paramétrage', 'Settings documentation'));
    check(/(Score d’harmonisation|Harmonisation score)/.test(await p.locator('[data-testid=g-doc]').innerText()), vp + ' documentation générée');

    // Voix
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
    let r = await say(T('Au Royaume-Uni, la relance des validations passe à 6 jours', 'In the United Kingdom, set the approval reminder to 6 days'));
    let last = (await p.locator('.ai .msg').last().textContent()) || '';
    check(/6/.test(last), vp + ' voix : relance UK à 6 jours', r + ' / ' + last);
    r = await say(T('Pourquoi Ethan est relancé au bout de 6 jours ?', 'Why is Ethan reminded after 6 days?'));
    check(/Ethan/.test(r) && /(Royaume-Uni|United Kingdom)/.test(r), vp + ' voix : pourquoi', r);
    r = await say(T('Quel est le score d’harmonisation ?', 'What is the harmonisation score?'));
    check(/%/.test(r), vp + ' voix : score', r);
    r = await say(T('Compare la France et le Royaume-Uni', 'Compare France and the United Kingdom'));
    check(/(différence|difference)/.test(r), vp + ' voix : comparer', r);
    r = await say(T('Au Royaume-Uni, la guideline pour la note 4 passe à 6 %', 'In the United Kingdom, set the guideline for rating 4 to 6%'));
    check(/(marge|margin)/.test(r), vp + ' voix : refus hors marge', r);
    r = await say(T('Chez Tramo, le mail de bienvenue est signé par Claire Moreau', 'At Tramo, the welcome email is signed by Claire Moreau'));
    last = (await p.locator('.ai .msg').last().textContent()) || '';
    check(/Claire Moreau/.test(last + r), vp + ' voix : signature Tramo', r + ' / ' + last);
    r = await say(T('Chez Tramo, manager devient chef d’équipe', 'At Tramo, manager becomes team lead'));
    last = (await p.locator('.ai .msg').last().textContent()) || '';
    check(/(chef d’équipe|Chef d’équipe|Team lead|team lead)/.test(last), vp + ' voix : vocabulaire Tramo', r + ' / ' + last);
    r = await say(T('Aligne le Royaume-Uni sur le groupe', 'Align the United Kingdom with the group'));
    last = (await p.locator('.ai .msg').last().textContent()) || '';
    check(/(aligné|aligned)/.test(last), vp + ' voix : aligner le UK', r + ' / ' + last);
    r = await say(T('Où je règle les rappels de validation ?', 'Where do I set approval reminders?'));
    check(/(Réglages hérités|Inherited settings)/.test(r), vp + ' voix : où régler', r);
    await p.screenshot({ path: `test/v16/grp-voice-${vp}-${lang}.png` });
    await p.close();
  }
  if (errs.length) { bad++; console.log('Erreurs JS :', errs.join('\n')); }
  console.log(bad ? `${bad} échec(s)` : 'Tout est vert');
  await b.close(); process.exit(bad ? 1 : 0);
})();
