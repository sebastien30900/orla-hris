// Benchmark entre entreprises : comparaison dans le reporting (secteur, taille, les deux), seuil de 5 entreprises,
// règles par rôle (rémunération jamais pour les managers), administration (activation, partage, rôles, tenants) et voix.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const FRW = /(^|[\s(«“'’])(le|la|les|des|du|une|est|pour|avec|dans|sur|pas|ton|ta|tes|vous|nous|à|été|aux|qui|que|cette|ses|leur|déjà|après|avant|sous|jours|poste|équipe|au|de|chez|ans|et|ou|mois|en|entreprises|médiane|secteur|taille|partage|hébergement|chiffrement|envoi|tranche|effectif|salariés|indicateurs|comparés?|masqués|aucun)(?=[\s,.;:!?)»”]|$)/i;
(async () => {
  const lang = process.argv[2] || 'fr';
  const FR = lang === 'fr'; const T = (fr, en) => (FR ? fr : en);
  const shots = path.join(__dirname, 'v16'); fs.mkdirSync(shots, { recursive: true });
  const b = await chromium.launch(); const errs = []; let bad = 0; const left = new Set();
  const check = (ok, label, extra = '') => { if (!ok) bad++; console.log(ok ? 'ok ' : 'KO ', label, extra ? '\n      ' + String(extra).slice(0, 400) : ''); };
  for (const [vp, W] of [['d', 1440], ['m', 390]]) {
    const p = await b.newPage({ viewport: { width: W, height: vp === 'd' ? 900 : 844 }, deviceScaleFactor: 1 });
    p.on('pageerror', e => errs.push(vp + ': ' + e.message));
    await p.addInitScript((l) => { try { localStorage.setItem('vela-lang', l); } catch (e) {} }, lang);
    await p.goto('file:///home/user/hris/dist/index.html'); await p.waitForTimeout(2500);
    const role = async (r) => { await p.selectOption('.rolepick select', r); await p.waitForTimeout(400); };
    const nav = async (label) => {
      const f = (l) => { const b = [...document.querySelectorAll('.nav-item, .bottom-nav button')].find(x => x.offsetParent && x.textContent.trim().endsWith(l)); if (b) { b.click(); return true; } return false; };
      if (!(await p.evaluate(f, label)) && vp === 'm') { await p.click('.bottom-nav button:last-child').catch(() => {}); await p.waitForTimeout(250); await p.evaluate(f, label); }
      await p.waitForTimeout(500);
    };
    const wide = async () => p.evaluate(() => document.documentElement.scrollWidth);
    const scan = async (sel) => { if (FR) return; const t = await p.locator(sel).allInnerTexts(); for (const x of t.join('\n').split('\n')) { const s = x.trim(); if (s && FRW.test(s.replace(/\b(Orféo|Vela)\b/g, ''))) left.add(sel + ' | ' + s.slice(0, 140)); } };
    const pick = async (g) => { await p.click(`[data-testid=peer-bar] .peer-seg button[data-g="${g}"]`); await p.waitForTimeout(350); };

    // 1. DRH : comparaison au secteur, tous les indicateurs
    await role('drh'); await nav('Reporting');
    check(await p.locator('[data-testid=peer-bar]').count() === 1 && await p.locator('.t-peer').count() === 0, vp + ' DRH : choix de comparaison, rien d’affiché par défaut');
    await pick('secteur');
    check(await p.locator('[data-ind="attr"] .t-peer[data-peer=ok]').count() === 1, vp + ' tuile attrition comparée au secteur');
    const rows = await p.locator('[data-testid=peer-table] tbody tr').count();
    check(rows === 24, vp + ' tableau : les 24 indicateurs comparés', rows);
    check(await p.locator('[data-testid=peer-table] tr[data-key="median"]').count() === 1, vp + ' DRH : rémunération comparée');
    await scan('[data-testid=peer-bar]'); await scan('.tile .t-peer');
    await p.locator('[data-testid=peer-bar]').screenshot({ path: path.join(shots, `peer-table-${vp}-${lang}.png`) });
    check(await wide() <= W + 1, vp + ' pas de défilement horizontal (reporting comparé)', await wide());
    // Secteur et taille : l'engagement n'a que 4 entreprises, il est masqué
    await pick('both');
    check(await p.locator('[data-testid=peer-table] tr[data-key="engE"].few').count() === 1, vp + ' secteur et taille : engagement masqué sous 5 entreprises');
    check(await p.locator('[data-ind="engE"] .t-peer[data-peer=few]').count() === 1, vp + ' tuile engagement : moins de 5 entreprises');
    await scan('[data-testid=peer-bar]'); await scan('.tile .t-peer');
    if (vp === 'd') await p.locator('.tiles').first().screenshot({ path: path.join(shots, `peer-tiles-${lang}.png`) });
    else await p.screenshot({ path: path.join(shots, `peer-mobile-${lang}.png`) });

    // 2. Manager : sa ligne, jamais la rémunération
    await role('manager'); await nav('Reporting');
    check(await p.locator('[data-testid=peer-bar]').count() === 1, vp + ' manager : benchmark activé par défaut');
    await pick('taille');
    check(await p.locator('[data-testid=peer-table] tr[data-key="median"]').count() === 0 && await p.locator('[data-testid=peer-table] tr[data-key="attr"]').count() === 1, vp + ' manager : pas de rémunération dans la comparaison');

    // 3. Administration : rôles, partage, page tenants
    await role('rh'); await nav('Administration');
    await p.click('.adm-tile:has-text("Reporting")'); await p.waitForTimeout(400);
    await p.click('.adm-l:has-text("' + T('Benchmark entreprises', 'Company benchmark') + '")'); await p.waitForTimeout(400);
    check(await p.locator('[data-testid=peer-admin]').count() === 1 && await p.locator('[data-testid=peer-groups] tbody tr').count() === 3, vp + ' admin : réglages et groupes de comparaison');
    check(await p.locator('[data-testid=peer-tenant] .peer-flow li').count() === 4, vp + ' admin : fonctionnement côté tenants');
    await scan('[data-testid=peer-admin]');
    await p.screenshot({ path: path.join(shots, `peer-admin-${vp}-${lang}.png`), fullPage: vp === 'd' });
    check(await wide() <= W + 1, vp + ' pas de défilement horizontal (admin benchmark)', await wide());
    if (vp === 'd') {
      await p.locator('[data-role="manager"] input').uncheck(); await p.waitForTimeout(200);
      await role('manager'); await nav('Reporting');
      check(await p.locator('[data-testid=peer-bar]').count() === 0, 'rôle décoché : le manager ne voit plus le benchmark');
      await role('rh'); await nav('Administration'); await p.click('.adm-tile:has-text("Reporting")'); await p.waitForTimeout(300);
      await p.click('.adm-l:has-text("' + T('Benchmark entreprises', 'Company benchmark') + '")'); await p.waitForTimeout(300);
      await p.locator('[data-opt="share"] input').uncheck(); await p.waitForTimeout(200);
      check(await p.locator('[data-testid=peer-noshare]').count() === 1, 'sans partage : avertissement donnant-donnant');
      await role('drh'); await nav('Reporting');
      check(await p.locator('[data-testid=peer-bar]').count() === 0, 'sans partage : plus de comparaison');
      await role('rh'); await nav('Administration'); await p.click('.adm-tile:has-text("Reporting")'); await p.waitForTimeout(300);
      await p.click('.adm-l:has-text("' + T('Benchmark entreprises', 'Company benchmark') + '")'); await p.waitForTimeout(300);
      await p.locator('[data-opt="share"] input').check(); await p.locator('[data-role="manager"] input').check(); await p.waitForTimeout(200);

      // 4. Voix
      if (!(await p.locator('#vela-input').count())) { await p.locator('.fab').click(); await p.waitForTimeout(300); }
      const say = async (q) => {
        const n = await p.locator('.ai .msg.bot').count();
        await p.fill('#vela-input', q); await p.keyboard.press('Enter');
        for (let k = 0; k < 60 && (await p.locator('.ai .msg.bot').count()) === n; k++) await p.waitForTimeout(50);
        await p.waitForTimeout(400);
        return (await p.locator('.ai .msg.bot').last().textContent()) || '';
      };
      let r = await say(T('Désactive le benchmark entre entreprises pour les managers', 'Turn off the company benchmark for managers'));
      check(/(ne voient plus|no longer see)/.test(r), 'voix admin : benchmark retiré aux managers', r);
      r = await say(T('Active le benchmark entre entreprises pour les managers', 'Turn on the company benchmark for managers'));
      check(/(voient le benchmark|now see)/.test(r), 'voix admin : benchmark rendu aux managers', r);
      await role('drh');
      r = await say(T('Comment se situe notre attrition par rapport au secteur ?', 'How does our attrition compare with our sector?'));
      check(/(médiane|median)/i.test(r) && /(entreprises|companies)/.test(r) && await p.locator('[data-testid=peer-table]').count() === 1, 'voix : attrition comparée au secteur, reporting ouvert', r);
      r = await say(T('Et l’engagement par rapport aux entreprises du même secteur et de la même taille ?', 'And engagement compared with companies of the same sector and same size?'));
      check(/(Pas de comparaison possible|No comparison possible)/.test(r), 'voix : engagement sous le seuil de 5 entreprises', r);
      r = await say(T('Compare-nous aux entreprises de notre taille', 'Compare us with companies of our size'));
      check(/(Je compare|I’m comparing)/.test(r), 'voix : vue d’ensemble par taille', r);
      await role('manager');
      r = await say(T('Compare notre salaire médian avec le secteur', 'Compare our median salary with the sector'));
      check(/(pas accessible aux managers|not available to managers)/.test(r), 'voix manager : rémunération refusée', r);
    }
    await p.close();
  }
  if (!FR) check(left.size === 0, 'textes restés en français', [...left].slice(0, 12).join('\n      '));
  check(errs.length === 0, 'aucune erreur JS', errs.join(' | '));
  console.log(bad ? `${bad} KO` : 'tout est vert');
  await b.close(); process.exit(bad ? 1 : 0);
})();
