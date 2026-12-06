// « Pour toi » du manager : n'afficher que l'obligatoire ; formation obligatoire avec échéance (6 déc. 2026).
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  let bad = 0; const errs = [];
  for (const [lang, w] of [['fr', 1440], ['en', 1440], ['fr', 390], ['en', 390]]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 } });
    p.on('pageerror', e => errs.push(lang + w + ' ' + e.message));
    await p.addInitScript(l => { try { localStorage.setItem('vela-lang', l); } catch (e) {} }, lang);
    await p.goto('file:///home/user/hris/dist/index.html'); await p.waitForTimeout(1500);
    const tag = `${lang}-${w}`, EN = lang === 'en', T = (fr, en) => (EN ? en : fr);
    const ok = (c, m, x = '') => { if (!c) bad++; console.log(c ? 'ok ' : 'KO ', tag, m, x ? '| ' + String(x).slice(0, 220) : ''); };
    const role = async r => { await p.selectOption('.rolepick select', r); await p.waitForTimeout(300); };
    const go = async (pg, arg) => { await p.evaluate(([a, b]) => window.__velaGo(a, b), [pg, arg]); await p.waitForTimeout(400); };
    const rows = async () => (await p.locator('.todo .todo-row').allTextContents()).join(' | ');
    const say = async q => {
      if (!(await p.locator('#vela-input').isVisible().catch(() => false))) { await p.locator('.fab:visible, .open-ai:visible').first().click(); await p.waitForTimeout(500); }
      const n = await p.locator('.ai .msg.bot').count();
      await p.fill('#vela-input', q); await p.keyboard.press('Enter');
      for (let k = 0; k < 100 && (await p.locator('.ai .msg.bot').count()) === n; k++) await p.waitForTimeout(50);
      await p.waitForTimeout(300);
      return (await p.locator('.ai .msg.bot').last().textContent()) || '';
    };
    const closeAi = async () => { await p.keyboard.press('Escape'); await p.evaluate(() => { const c = document.querySelector('.ai button[aria-label^="Fermer"], .ai button[aria-label^="Close"]'); c && c.offsetParent && c.click(); }); await p.waitForTimeout(200); };

    await role('manager'); await go('accueil');
    let r0 = await rows();
    ok(/(1:1|Léa)/.test(r0) && /(31 déc|31 Dec)/.test(r0), 'tout affiché, formation avec échéance', r0);
    await p.click('[data-testid=todo-only]'); await p.waitForTimeout(300);
    let r1 = await rows();
    ok(!/1:1/.test(r1) && /(phishing)/i.test(r1), 'obligatoire seulement', r1);
    ok(/(masquée|hidden)/.test(await p.locator('[data-testid=todo-must]').textContent()), 'nombre de suggestions masquées', await p.locator('[data-testid=todo-must]').textContent());
    await p.locator('.todo').screenshot({ path: `/tmp/shots/tm-${tag}.png` });
    await p.click('[data-testid=todo-all]'); await p.waitForTimeout(300);
    ok(/1:1/.test(await rows()), 'tout réaffiché');
    let r = await say(T('N’affiche que les actions obligatoires', 'Only show mandatory actions'));
    ok(/(obligatoire|mandatory)/i.test(r), 'à la voix', r); await closeAi();
    ok(!/1:1/.test(await rows()), 'voix appliquée');
    // Admin : obligatoire seulement imposé aux managers
    await role('rh'); await go('parametrage', 'actions/pourtoi');
    await p.click('[data-testid=tm-manager-obligatoire]'); await p.waitForTimeout(150);
    await role('manager'); await go('accueil');
    ok(/(entreprise|company)/.test(await p.locator('[data-testid=todo-must]').textContent()) && !/1:1/.test(await rows()), 'imposé par l’admin');
    // Échéance d'une formation obligatoire
    await role('hrbp'); await go('formation', 'catalogue');
    await p.locator('tr:has-text("Phishing") button').first().click(); await p.waitForTimeout(300);
    ok(await p.locator('[data-testid=ce-due] input').inputValue() === '2026-12-31', 'échéance dans la fiche');
    await p.fill('[data-testid=ce-due] input', '2027-01-15');
    await p.locator('.modal .btn.primary').last().click(); await p.waitForTimeout(300);
    if (await p.locator('.modal').count()) { await p.keyboard.press('Escape'); await p.waitForTimeout(200); }
    await go('accueil');
    ok(/(15 janv|15 Jan)/.test(await rows()), 'nouvelle échéance dans À faire', await rows());
    ok(await p.evaluate(() => document.documentElement.scrollWidth) <= w + 1, 'pas de débordement horizontal');
    await p.close();
  }
  console.log(errs.length ? errs : 'aucune erreur JS', bad ? `${bad} KO` : 'tout est ok');
  await b.close();
})();
