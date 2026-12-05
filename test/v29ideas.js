// Support et boîte à idées (version 29) : bug, idée rapprochée d'une idée existante, nouvelle idée, votes limités,
// rôle non autorisé, réglage admin, roadmap, nouveautés et vue éditeur (FR et EN, PC et mobile).
const { chromium } = require('playwright');
const path = require('path');
const DIST = 'file://' + path.resolve(__dirname, '../dist/index.html');
const SHOTS = path.resolve(__dirname, 'v16');
const FRW = /(^|[\s(«“'’])(le|la|les|des|du|une|est|pour|avec|dans|sur|pas|aux|qui|que|ses|leur|au|et|ou|idée|idées|votes? restants?|prévue|livrée)(?=[\s,.:;!?)»”]|$)/i;
(async () => {
  const lang = process.argv[2] || 'fr'; const FR = lang === 'fr'; const T = (fr, en) => (FR ? fr : en);
  require('fs').mkdirSync(SHOTS, { recursive: true });
  const b = await chromium.launch(); const errs = []; let bad = 0;
  const check = (ok, label, extra = '') => { if (!ok) bad++; console.log(ok ? 'ok ' : 'KO ', label, extra ? '\n      ' + String(extra).slice(0, 300) : ''); };
  for (const [vp, W] of [['d', 1440], ['m', 390]]) {
    const p = await b.newPage({ viewport: { width: W, height: vp === 'd' ? 900 : 844 } });
    p.on('pageerror', e => errs.push(vp + ': ' + e.message));
    await p.addInitScript((l) => { try { localStorage.setItem('vela-lang', l); localStorage.setItem('vela-tour', '1'); } catch (e) {} }, lang);
    await p.goto(DIST); await p.waitForTimeout(2500);
    const role = async (r) => { await p.selectOption('.rolepick select', r); await p.waitForTimeout(450); };
    const nav = async (label) => {
      const f = (l) => { const b = [...document.querySelectorAll('.nav-item, .bottom-nav button')].find(x => x.offsetParent && x.textContent.trim().endsWith(l)); if (b) { b.click(); return true; } return false; };
      if (!(await p.evaluate(f, label)) && vp === 'm') { await p.click('.bottom-nav button:last-child').catch(() => {}); await p.waitForTimeout(250); await p.evaluate(f, label); }
      await p.waitForTimeout(500);
    };
    const openAi = async () => {
      if (await p.locator('#vela-input').isVisible().catch(() => false)) return;
      const m = p.locator('.bottom-nav .fab'); if (await m.isVisible().catch(() => false)) await m.click(); else await p.click('.gs-mic'); await p.waitForTimeout(500);
    };
    const closeAi = async () => { await p.click('[aria-label="' + T('Fermer l’assistant', 'Close the assistant') + '"]').catch(() => {}); await p.waitForTimeout(250); };
    const say = async (q, ok = true) => {
      await openAi();
      const n = await p.locator('.ai .msg.bot').count();
      await p.fill('#vela-input', q); await p.keyboard.press('Enter');
      for (let k = 0; k < 60 && (await p.locator('.ai .msg.bot').count()) === n; k++) await p.waitForTimeout(50);
      await p.waitForTimeout(400);
      const r = (await p.locator('.ai .msg.bot').last().textContent()) || '';
      if (ok) { const c = p.locator('.ai .confirm').last(); if (await c.count() && await c.locator('.btn.primary').isVisible().catch(() => false)) { await c.locator('.btn.primary').click(); await p.waitForTimeout(400); } }
      return r;
    };
    const fr0 = async (sel, label) => { if (FR) return; const txt = await p.locator(sel).innerText(); const left = txt.split('\n').map(x => x.trim()).filter(x => x && FRW.test(x.replace(/\b(Orféo|Orla)\b/g, ''))); check(!left.length, vp + ' ' + label + ' : rien en français', left.join(' | ')); };

    // 1. Bug connu, puis nouveau bug (collaborateur)
    await role('collab');
    let r = await say(T('J’ai un bug : l’export Excel perd les accents', 'I found a bug: the Excel export loses accents'));
    check(/BUG-1031/.test(r), vp + ' bug connu rattaché au ticket existant', r);
    r = await say(T('Bug : le bouton Valider ne marche pas sur la page des absences', 'Bug: the Approve button does not work on the time off page'));
    check(/(signalement|report)/i.test(r), vp + ' nouveau bug préparé', r);
    const sys = (await p.locator('.ai .msg').last().textContent()) || '';
    check(/BUG-104\d/.test(sys), vp + ' ticket créé après validation', sys);
    r = await say(T('Où en est mon bug ?', 'Where is my bug at?'));
    check(/BUG-1031/.test(r) && /BUG-104\d/.test(r), vp + ' statut de mes bugs', r);

    // 2. Idée par un rôle non autorisé : transmise à l'Admin HRIS
    r = await say(T('J’ai une idée : pouvoir réserver une place de parking', 'I have an idea: being able to book a parking space'));
    check(/(Camille)/.test(r), vp + ' collaborateur : idée transmise à l’Admin HRIS', r);
    check(await p.locator('[data-testid=me-ideas]').count() === 0, vp + ' collaborateur : pas d’accès à la boîte à idées');
    await closeAi();

    // 3. DRH : idée rapprochée d'une idée existante, vote proposé
    await role('drh');
    r = await say(T('J’ai une idée : ce serait bien de poser le télétravail par demi-journée', 'I have an idea: it would be nice to declare remote work by half day'), false);
    check(/(existe déjà|already exists)/i.test(r) && /(demi-journée|Half-day)/i.test(r), vp + ' idée proche trouvée', r);
    await p.locator('.ai .chip', { hasText: T('Voter pour celle-ci', 'Vote for this one') }).last().click(); await p.waitForTimeout(500);
    check(await p.locator('[data-testid=ideas-page]').count() === 1, vp + ' boîte à idées ouverte après le vote');
    check(await p.locator('[data-testid="vote-i-tt-demi"].on').count() === 1, vp + ' vote enregistré');
    r = await say(T('J’ai une idée : afficher la météo du jour sur l’accueil', 'I have an idea: show today’s weather on the home page'));
    check(/(reformulé|rephrased)/i.test(r), vp + ' nouvelle idée reformulée', r);
    check(await p.locator('.idea.hl').count() === 1, vp + ' nouvelle idée publiée et mise en avant');
    r = await say(T('Combien de votes il me reste ?', 'How many votes do I have left?'));
    check(/\b1\b/.test(r), vp + ' plus qu’un vote', r);
    r = await say(T('Vote pour la signature électronique des avenants', 'Vote for e-signature of contract amendments'));
    check(/(enregistré|recorded)/i.test(r), vp + ' troisième vote', r);
    r = await say(T('Vote pour la réservation de bureau', 'Vote for booking a desk'));
    check(/(utilisé|used)/i.test(r), vp + ' quatrième vote refusé', r);
    await closeAi();
    await fr0('[data-testid=ideas-page]', 'boîte à idées');
    await p.screenshot({ path: `${SHOTS}/ideas-${vp}-${lang}.png` });
    await p.click('[data-tab=roadmap]'); await p.waitForTimeout(300);
    check(await p.locator('[data-testid=roadmap] .road-card').count() === 7, vp + ' roadmap : 7 éléments publiés (1 interne caché)');
    await fr0('[data-testid=roadmap]', 'roadmap');
    await p.screenshot({ path: `${SHOTS}/ideas-road-${vp}-${lang}.png` });
    await p.click('[data-tab=nouveautes]'); await p.waitForTimeout(300);
    check(await p.locator('[data-testid=releases] .rel-card').count() >= 7, vp + ' nouveautés affichées');
    await fr0('[data-testid=releases]', 'nouveautés');
    await p.screenshot({ path: `${SHOTS}/ideas-rel-${vp}-${lang}.png` });
    check(W > 400 || await p.evaluate(() => document.documentElement.scrollWidth) <= 392, vp + ' pas de défilement horizontal');

    // 4. Vue éditeur : bug à trier, mise en production
    await p.evaluate(() => { const m = document.querySelector('.demo-more'); if (m && m.getAttribute('aria-expanded') !== 'true') m.click(); });
    await p.waitForTimeout(200);
    await p.evaluate(() => { const b = [...document.querySelectorAll('.nav-item')].find(x => /backlog/.test(x.textContent)); b && b.click(); });
    if (!(await p.locator('[data-testid=po-page]').count())) { await p.click('.bottom-nav button:last-child').catch(() => {}); await p.waitForTimeout(250); await p.evaluate(() => { const b = [...document.querySelectorAll('.nav-item')].filter(x => x.offsetParent).find(x => /backlog/.test(x.textContent)); b && b.click(); }); }
    await p.waitForTimeout(400);
    check(await p.locator('[data-testid=po-page]').count() === 1, vp + ' vue éditeur ouverte');
    check(await p.locator('[data-testid=po-bugs] tbody tr').count() >= 6, vp + ' vue éditeur : bugs de tous les clients, dont le nouveau');
    await p.click('[data-testid="po-bl-BUG-1039"]'); await p.waitForTimeout(200);
    check(await p.locator('tr[data-ticket="BUG-1039"] .pill.info').count() === 1, vp + ' bug envoyé au backlog');
    await fr0('[data-testid=po-page]', 'vue éditeur');
    await p.screenshot({ path: `${SHOTS}/po-${vp}-${lang}.png` });
    await p.click('[data-tab=idees]'); await p.waitForTimeout(200);
    check(await p.locator('[data-testid=po-dup]').count() >= 1, vp + ' doublon repéré par Orla');
    await p.locator('[data-testid=po-dup] .btn').first().click(); await p.waitForTimeout(200);
    await p.click('[data-tab=roadmap]'); await p.waitForTimeout(200);
    await p.click('[data-testid="po-ship-r-tt"]'); await p.waitForTimeout(300);
    await role('drh');
    await p.evaluate(() => document.querySelector('.topmenu .icon-btn')?.click()); await p.waitForTimeout(300);
    const bell = await p.locator('.pop').innerText().catch(() => '');
    check(/(télétravail|remote work)/i.test(bell), vp + ' DRH prévenue de la mise en production', bell);
    await p.mouse.click(5, 5); await p.waitForTimeout(200);

    // 5. Admin : ouvrir la boîte aux managers
    await role('rh');
    r = await say(T('Ouvre la boîte à idées aux managers', 'Open the idea box to managers'));
    check(/manager/i.test(r), vp + ' admin : accès managers préparé', r);
    await closeAi();
    check(await p.locator('[data-testid=adm-ideas]').count() === 1, vp + ' admin : rubrique Idées et support');
    check(await p.locator('[data-testid=ideas-roles] tr[data-r=manager] input').isChecked(), vp + ' admin : managers autorisés');
    await fr0('[data-testid=adm-ideas]', 'admin');
    await p.screenshot({ path: `${SHOTS}/ideas-admin-${vp}-${lang}.png` });
    await role('manager');
    await p.click('.me-btn'); await p.waitForTimeout(250);
    check(await p.locator('[data-testid=me-ideas]').count() === 1, vp + ' manager : boîte à idées dans le menu personnel');
    await p.mouse.click(5, 5);
    await p.close();
  }
  check(!errs.length, 'aucune erreur JS', errs.join(' | '));
  await b.close();
  console.log(bad ? `${bad} échec(s)` : 'Tout est ok'); process.exit(bad ? 1 : 0);
})();
