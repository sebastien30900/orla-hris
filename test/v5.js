// Veille du 5 déc. : 1:1 préparé et résumé, brouillon de revue sourcé, contrôle d'impact, plan d'effectifs, MCP.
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
    const ok = (c, m, x = '') => { if (!c) bad++; console.log(c ? 'ok ' : 'KO ', tag, m, x ? '| ' + String(x).slice(0, 200) : ''); };
    const shot = n => p.screenshot({ path: `/tmp/shots/v5-${tag}-${n}.png` });
    const role = async r => { await p.selectOption('.rolepick select', r); await p.waitForTimeout(300); };
    const go = async re => { await p.evaluate(r => { const l = [...document.querySelectorAll('.nav-item, .bottom-nav button')]; const x = l.find(x => new RegExp(r, 'i').test(x.textContent)); x && x.click(); }, re); await p.waitForTimeout(400); };
    const body = async () => (await p.textContent('body')) || '';
    const say = async q => {
      if (!(await p.locator('#vela-input').isVisible().catch(() => false))) { await p.locator('.fab:visible, .open-ai:visible').first().click(); await p.waitForTimeout(500); }
      const n = await p.locator('.ai .msg.bot').count();
      await p.fill('#vela-input', q); await p.keyboard.press('Enter');
      for (let k = 0; k < 100 && (await p.locator('.ai .msg.bot').count()) === n; k++) await p.waitForTimeout(50);
      await p.waitForTimeout(300);
      return (await p.locator('.ai .msg.bot').last().textContent()) || '';
    };
    const closeAi = async () => { await p.keyboard.press('Escape'); await p.evaluate(() => { const c = document.querySelector('.ai .ai-h button[aria-label], .ai button[aria-label^="Fermer"], .ai button[aria-label^="Close"]'); c && c.offsetParent && c.click(); }); await p.waitForTimeout(200); };

    // 1. 1:1 (manager)
    await role('manager');
    const chk = p.locator(`.todo-row:has-text("${T('Ton 1:1 avec Léa', 'Your 1:1 with Léa')}")`);
    ok(await chk.count() === 1, '1:1 dans À faire');
    await chk.first().click(); await p.waitForTimeout(300);
    ok(await p.locator('[data-testid=one-on-one]').count() === 1, 'fenêtre 1:1');
    ok(await p.locator('.oo-prep .oo-l li').count() >= 2, 'préparation Orla', await p.locator('.oo-prep').textContent());
    await p.locator('.oo-notes .voice').click(); await p.waitForTimeout(3500);
    const notes = await p.locator('.oo-notes textarea').inputValue();
    ok(notes.length > 40, 'dictée démo', notes);
    await p.click('[data-testid=oo-sum]'); await p.waitForTimeout(200);
    const res = await p.locator('[data-testid=oo-res]').textContent();
    ok(await p.locator('[data-testid=oo-res] .oo-l li').count() >= 2, 'actions extraites', res);
    await shot('1-oneonone');
    await p.click('[data-testid=oo-save]'); await p.waitForTimeout(300);
    ok(await p.locator('.todo-row:has-text("Claire")').count() >= 1, 'action du manager dans À faire');
    await p.locator('.todo-row:has-text("Claire")').first().click(); await p.waitForTimeout(400);
    ok(await p.locator('[data-testid=oo-last]').count() === 1, 'dernier 1:1 sur la fiche de Léa');
    await shot('2-last');

    // 2. Brouillon de revue appuyé sur des faits
    await go(T('Mon équipe', 'My team'));
    await p.click(`.tab:has-text("${T('Formulaires', 'Forms')}")`); await p.waitForTimeout(300);
    await p.click(`.fm-card:has-text("${T('Revue annuelle', 'Annual review')}") >> nth=0`); await p.waitForTimeout(400);
    const ev = p.locator('[data-testid=ev-draft] button').first();
    ok(await ev.count() === 1, 'bouton brouillon appuyé sur des faits');
    if (await ev.count()) {
      await ev.scrollIntoViewIfNeeded(); await ev.click(); await p.waitForTimeout(200);
      const t = await p.locator('.ev-box').textContent();
      ok(/\[1\]/.test(t) && await p.locator('.ev-l li').count() >= 1, 'brouillon avec sources', t);
      await p.locator('.ev-box').scrollIntoViewIfNeeded(); await shot('3-evidence');
      await p.click('[data-testid=ev-use]'); await p.waitForTimeout(200);
      const vals = await p.locator('.modal textarea').evaluateAll(l => l.map(x => x.value).join(' '));
      ok(/\[1\]/.test(vals), 'brouillon copié dans le commentaire');
    }
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    if (await p.locator('.modal').count()) { await p.locator('.modal [aria-label="Fermer"], .modal [aria-label="Close"]').first().click().catch(() => {}); await p.waitForTimeout(200); }

    // 3. Contrôle d'impact (HRBP, départ de Malik)
    await role('hrbp');
    await go(T('Mon périmètre', 'My scope'));
    await p.click(`button:has-text("${T('Gérer une réorganisation', 'Manage a reorganisation')}")`); await p.waitForTimeout(300);
    const pick = async t => { await p.click(`.gopt:has-text("${t}")`); await p.waitForTimeout(150); };
    await pick(T('Départ d’un manager', 'A manager leaves')); await pick('Malik Diallo'); await p.click('.gopt >> nth=0'); await p.waitForTimeout(150);
    for (let k = 0; k < 6 && !(await p.locator('.gsum').count()); k++) { await p.click('.gopt >> nth=0'); await p.waitForTimeout(150); }
    ok(await p.locator('[data-testid=impact-check] li').count() >= 2, 'impacts listés', await p.locator('[data-testid=impact-check]').textContent().catch(() => ''));
    await p.locator('.gsum').scrollIntoViewIfNeeded(); await shot('4-impact');
    await p.keyboard.press('Escape'); await p.locator('.gchat [aria-label="Fermer"], .gchat [aria-label="Close"]').first().click().catch(() => {}); await p.waitForTimeout(200);

    // 4. Plan d'effectifs (DRH)
    await role('drh');
    await go(T('Organigramme', 'Org chart'));
    await p.click('[data-testid=wp-open]'); await p.waitForTimeout(400);
    const kp = await p.locator('.wp-kpis').textContent();
    ok(/\d/.test(kp) && await p.locator('.wp-t tbody tr').count() === 9, 'plan : indicateurs et 8 départements', kp);
    await p.click(`.wp-seg button:has-text("${T('Ambitieux', 'Ambitious')}")`); await p.waitForTimeout(200);
    const kp2 = await p.locator('.wp-kpis').textContent();
    ok(kp2 !== kp, 'scénario ambitieux change les chiffres');
    await shot('5-plan');
    await p.locator('[data-testid^=wp-create-]').first().click(); await p.waitForTimeout(200);
    ok(/brouillon|draft/i.test(await body()), 'positions créées en brouillon');
    let r = await say(T('Fais-moi le plan d’effectifs 2027 prudent', 'Show me the cautious 2027 workforce plan'));
    ok(/(recrutements|hires)/.test(r), 'plan à la voix', r);
    await closeAi();

    // 5. MCP (Admin HRIS)
    await role('rh');
    r = await say(T('Ouvre les réglages MCP pour ChatGPT', 'Open the MCP settings for ChatGPT'));
    ok(/MCP/.test(r), 'MCP à la voix', r);
    await closeAi();
    ok(await p.locator('[data-testid=mcp]').count() === 1, 'page MCP ouverte');
    const chips = p.locator('[data-testid=mcp] .chip');
    await chips.nth(3).click(); await p.waitForTimeout(150);
    ok(/(droits|rights)/.test(await p.locator('[data-testid=mcp-chat]').textContent()), 'refus selon les droits');
    await chips.nth(0).click(); await p.waitForTimeout(150);
    ok(/2/.test(await p.locator('[data-testid=mcp-chat]').textContent()), 'réponse départs', await p.locator('[data-testid=mcp-chat]').textContent());
    await p.locator('[data-testid=mcp-chat]').scrollIntoViewIfNeeded(); await shot('6-mcp');
    // Réglages
    await p.evaluate(() => window.scrollTo(0, 0));
    r = await say(T('Prépare mon 1:1', 'Prepare my 1:1'));
    await closeAi();
    ok(await p.evaluate(() => document.documentElement.scrollWidth) <= w + 1, 'pas de débordement horizontal');
    await p.close();
  }
  console.log(errs.length ? errs : 'aucune erreur JS', bad ? `${bad} KO` : 'tout est ok');
  await b.close();
})();
