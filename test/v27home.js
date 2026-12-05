// Page d'accueil réglée par l'Admin HRIS : liens utiles et anniversaires par rôle, dans l'Administration et à la voix (FR et EN, PC et mobile).
const { chromium } = require('playwright');
const FRW = /(^|[\s(«“'’])(le|la|les|des|du|une|est|pour|avec|dans|sur|pas|aux|qui|que|ses|leur|au|de|et|ou|en|lien|liens|masqué|affiché|naissance|entreprise|ajouter)(?=[\s,.:;!?)»”]|$)/i;
(async () => {
  const lang = process.argv[2] || 'fr'; const FR = lang === 'fr'; const T = (fr, en) => (FR ? fr : en);
  const b = await chromium.launch(); const errs = []; let bad = 0;
  const check = (ok, label, extra = '') => { if (!ok) bad++; console.log(ok ? 'ok ' : 'KO ', label, extra ? '\n      ' + String(extra).slice(0, 300) : ''); };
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
    const home = async () => { await nav(T('Accueil', 'Home')); await p.waitForTimeout(300); };
    const cele = async () => p.locator('#h-cele').count();
    const apps = async () => (await p.locator('[data-testid=home-apps]').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
    const openAdmin = async () => {
      await nav('Administration'); await p.click(`.adm-tile:has-text("${T('Général', 'General')}")`); await p.waitForTimeout(300);
      await p.click(`.adm-l:has-text("${T('Page d’accueil', 'Home page')}")`); await p.waitForTimeout(300);
    };

    // 1. Administration
    await role('rh'); await openAdmin();
    check(await p.locator('[data-testid=adm-home]').count() === 1, vp + ' admin : rubrique Page d’accueil');
    check(await p.locator('.hl-list .hl-row').count() === 6, vp + ' admin : 6 liens par défaut');
    await p.fill('[data-testid=hl-label]', 'Workplace'); await p.fill('[data-testid=hl-url]', 'https://workplace.com'); await p.click('[data-testid=hl-add]'); await p.waitForTimeout(250);
    check(await p.locator('.hl-list .hl-row').count() === 7, vp + ' admin : lien ajouté par le formulaire');
    await p.locator('[data-testid=hl-bday] tr[data-g="collab"] input[data-k="perso"]').uncheck();
    await p.locator('[data-testid=hl-bday] tr[data-g="collab"] input[data-k="pro"]').uncheck();
    check(W <= 390 ? await p.evaluate(() => document.documentElement.scrollWidth) <= 392 : true, vp + ' pas de défilement horizontal (admin)');
    if (!FR) { const txt = await p.locator('[data-testid=adm-home]').innerText(); const left = txt.split('\n').map(x => x.trim()).filter(x => x && FRW.test(x.replace(/\b(Orféo|Orla)\b/g, ''))); check(!left.length, vp + ' admin : rien en français', left.join(' | ')); }
    await p.screenshot({ path: `/home/user/hris/test/v16/home-admin-${vp}-${lang}.png` });

    // 2. Effet sur l'accueil
    await role('collab'); await home();
    check(await cele() === 0, vp + ' collaborateur : bloc Anniversaires masqué');
    check((await apps()).includes('Workplace'), vp + ' collaborateur : lien Workplace visible', await apps());
    await role('manager'); await home();
    check(await cele() === 1, vp + ' manager : anniversaires toujours affichés');

    // 3. Voix
    await role('rh'); await home();
    if (await p.locator('.overlay').first().isVisible().catch(() => false)) { await p.locator('.overlay').first().click({ position: { x: 5, y: 5 } }).catch(() => {}); await p.waitForTimeout(300); }
    if (!(await p.locator('#vela-input').isVisible().catch(() => false))) { const m = p.locator('.bottom-nav .fab'); if (await m.isVisible().catch(() => false)) await m.click(); else await p.click('.gs-mic'); await p.waitForTimeout(500); }
    const say = async (q, ok = true) => {
      const n = await p.locator('.ai .msg.bot').count();
      await p.fill('#vela-input', q); await p.keyboard.press('Enter');
      for (let k = 0; k < 60 && (await p.locator('.ai .msg.bot').count()) === n; k++) await p.waitForTimeout(50);
      await p.waitForTimeout(400);
      const r = (await p.locator('.ai .msg.bot').last().textContent()) || '';
      if (ok) { const c = p.locator('.ai .confirm').last(); if (await c.count()) { await c.locator('.btn.primary').click(); await p.waitForTimeout(400); } }
      return r;
    };
    let r = await say(T('Affiche les anniversaires aux collaborateurs', 'Show birthdays and work anniversaries to employees'));
    check(/(collaborateurs|employees)/i.test(r), vp + ' voix : affichage préparé', r);
    r = await say(T('Masque les anniversaires de naissance pour les managers', 'Hide birthdays for managers'));
    check(/(naissance|birthdays)/i.test(r) && /manager/i.test(r), vp + ' voix : naissance masquée pour les managers', r);
    r = await say(T('Retire le lien Jira', 'Remove the Jira link'));
    check(/Jira/.test(r), vp + ' voix : retrait du lien Jira', r);
    r = await say(T('Ajoute le lien Payfit https://payfit.com', 'Add the Payfit link https://payfit.com'));
    check(/Payfit/.test(r) && /payfit\.com/.test(r), vp + ' voix : ajout du lien Payfit', r);
    const s1 = await p.evaluate(() => 0);
    await p.click('[aria-label="' + T('Fermer l’assistant', 'Close the assistant') + '"]').catch(() => {});
    await role('collab'); await home();
    check(await cele() === 1, vp + ' collaborateur : anniversaires de retour après la voix');
    const a = await apps(); check(a.includes('Payfit') && !a.includes('Jira'), vp + ' collaborateur : Payfit ajouté, Jira retiré', a);
    await role('manager'); await home();
    check(await cele() === 1, vp + ' manager : bloc gardé (anniversaires d’entreprise)');
    // 4. API ouverte
    await role('rh'); await nav('Administration'); await p.click(`.adm-tile:has-text("${T('Intégrations', 'Integrations')}")`); await p.waitForTimeout(400);
    check(await p.locator('[data-testid=api-open]').count() === 1, vp + ' API ouverte affichée');
    check(await p.locator('[data-testid=api-domains] tbody tr').count() === 8, vp + ' API : 8 domaines exposés');
    await p.fill('[data-testid=api-name]', 'Power BI'); await p.click('[data-testid=api-create]'); await p.waitForTimeout(250);
    check(await p.locator('.api-key[data-key="Power BI"]').count() === 1, vp + ' API : clé créée par le formulaire');
    if (!FR) { const txt = await p.locator('[data-testid=api-open]').innerText(); const left = txt.split('\n').map(x => x.trim()).filter(x => x && FRW.test(x.replace(/\b(Orféo|Orla)\b/g, ''))); check(!left.length, vp + ' API : rien en français', left.join(' | ')); }
    if (W > 400) {
      if (!(await p.locator('#vela-input').isVisible().catch(() => false))) { await p.click('.gs-mic'); await p.waitForTimeout(500); }
      r = await say(T('Crée une clé API en lecture seule pour Tableau', 'Create a read-only API key for Tableau'));
      check(/Tableau/.test(r), vp + ' voix : clé API préparée', r);
      check(await p.locator('.api-key[data-key="Tableau"]').count() === 1, vp + ' voix : clé API créée après validation');
      r = await say(T('Exporte toutes les données', 'Export all data'));
      check(/(export)/i.test(r), vp + ' voix : export complet préparé', r);
    }
    await p.screenshot({ path: `/home/user/hris/test/v16/api-${vp}-${lang}.png` });
    await p.close();
  }
  check(!errs.length, 'aucune erreur JS', errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' KO' : 'tout est vert');
  process.exit(bad ? 1 : 0);
})();
