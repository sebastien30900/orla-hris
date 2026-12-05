// Core HR et compensation : actions d’onboarding du manager tirées du plan, qualification promotion ou évolution,
// positionnement marché avant / après revue, dates rétroactives (admin). Usage : node test/corehr.js fr|en [build]
const { chromium } = require('playwright');
const FRW = /(^|[\s(«“'’])(le|la|les|des|du|une|est|pour|avec|dans|sur|pas|aux|qui|que|ses|leur|au|de|et|ou|en|alerte|alertes|mails?|groupe|circuit|validé)(?=[\s,.:;!?)»”]|$)/i;
(async () => {
  const lang = process.argv[2] || 'fr'; const FR = lang === 'fr'; const T = (fr, en) => (FR ? fr : en);
  const DIST = process.argv[3] || '/tmp/vela/dist/index.html';
  const b = await chromium.launch(); const errs = []; let bad = 0;
  const check = (ok, label, extra = '') => { if (!ok) bad++; console.log(ok ? 'ok ' : 'KO ', label, extra ? '\n      ' + String(extra).slice(0, 400) : ''); };
  const fr = async (p, sel, label) => { if (FR) return; const txt = await p.locator(sel).first().innerText().catch(() => ''); const left = txt.split('\n').map(x => x.trim()).filter(x => x && FRW.test(x.replace(/\b(Orféo|Orla|Léa|Hugo|Sami|Inès|Hélène)\b/g, ''))); check(!left.length, label + ' : rien en français', left.slice(0, 6).join(' | ')); };
  for (const [vp, W] of [['d', 1440], ['m', 390]]) {
    const p = await b.newPage({ viewport: { width: W, height: vp === 'd' ? 900 : 844 } });
    p.on('pageerror', e => errs.push(vp + ': ' + e.message));
    await p.addInitScript((l) => { try { if (!sessionStorage.getItem('i')) { localStorage.clear(); sessionStorage.setItem('i', '1'); } localStorage.setItem('vela-lang', l); localStorage.setItem('vela-ai', '0'); localStorage.setItem('vela-tour', '1'); } catch (e) {} }, lang);
    await p.goto('file://' + DIST); await p.waitForTimeout(2500);
    const role = async (r) => { await p.selectOption('.rolepick select', r); await p.waitForTimeout(450); };
    const open = async () => { if (await p.locator('#vela-input').isVisible().catch(() => false)) return; const m = p.locator('.bottom-nav .fab'); if (await m.isVisible().catch(() => false)) await m.click(); else await p.click('.gs-mic'); await p.waitForTimeout(500); };
    const close = async () => { const x = p.locator('.ai [aria-label*="ermer"], .ai [aria-label*="lose"]').first(); if (await x.isVisible().catch(() => false)) await x.click(); await p.waitForTimeout(250); };
    const say = async (q) => { await open(); const n = await p.locator('.ai-log > *').count(); await p.fill('#vela-input', q); await p.press('#vela-input', 'Enter'); for (let i = 0; i < 30 && (await p.locator('.ai-log > *').count()) <= n + 1; i++) await p.waitForTimeout(200); await p.waitForTimeout(900); return (await p.locator('.ai-log > *').evaluateAll((els, n) => els.slice(n + 1).map(e => e.innerText).join(' '), n)).replace(/\s+/g, ' '); };
    const card = async () => (await p.locator('.ai .confirm').last().innerText().catch(() => '')).replace(/\s+/g, ' ');
    const ok = async () => { await p.locator('.ai .confirm .btn.primary').last().click(); await p.waitForTimeout(500); };
    const ins = () => p.locator('[data-testid=insights] .ins-r');
    const adm = async (path) => { await role('rh'); await p.evaluate(x => window.__velaGo('parametrage', x), path); await p.waitForTimeout(400); };

    // 1. Onboarding : actions du manager datées, dans À traiter, et à la voix
    await p.evaluate(() => window.__velaPlay('onb', 'manager')); await p.waitForTimeout(600);
    await role('manager'); await p.evaluate(() => window.__velaGo('accueil')); await p.waitForTimeout(500);
    const todo = await p.locator('.content').innerText();
    check(/(Fixer 3 objectifs|Set 3 goals)/i.test(todo) && /(arrivée de Leïla|Leïla’s arrival)/.test(todo), vp + ' À traiter : action datée du plan d’onboarding');
    let r = await say(T('Qu’est-ce que je dois faire pour l’arrivée de Leïla ?', 'What do I need to do for Leïla’s arrival?'));
    check(/(il te reste 3 actions|3 actions left)/.test(r) && /(objectifs|goals)/i.test(r), vp + ' Orla liste les actions restantes', r);
    await close();
    await p.evaluate(() => window.__velaGo('equipe')); await p.waitForTimeout(500);
    check(await p.locator('[data-testid=onb-due]').count() >= 3, vp + ' Mon équipe : échéance sur chaque action', await p.locator('[data-testid=onb-due]').count());
    await fr(p, '.content', vp + ' Mon équipe');

    // 2. Promotion : qualification automatique et requalification
    await p.evaluate(() => window.__velaPlay('promo', 'manager')); await p.waitForTimeout(800);
    check(/(Événement core HR|Core HR event)/.test(await p.locator('.content').innerText()), vp + ' carte de Marc : événement core HR qualifié');
    await p.locator('button', { hasText: T('Envoyer en validation', 'Send for approval') }).first().click(); await p.waitForTimeout(300);
    await p.locator('.jn-lens .tab').filter({ hasText: /HRBP|DRH|HR/ }).first().click(); await p.waitForTimeout(400);
    let q = await p.locator('[data-testid=promo-qualif]').innerText().catch(() => '');
    check(/(Promotion)/.test(q) && /(G8 vers G9|G8 to G9|automatiquement|automatically)/.test(q), vp + ' promotion qualifiée automatiquement', q);
    if (q) { await p.click('[data-testid=promo-requal]'); await p.waitForTimeout(200); q = await p.locator('[data-testid=promo-qualif]').innerText(); check(/(Évolution|Progression)/.test(q), vp + ' requalifiée en évolution', q); }
    await adm('core/mouvements');
    await fr(p, '[data-testid=adm-moves]', vp + ' admin promotion');
    r = await say(T('Une promotion, c’est au moins 8 % d’augmentation', 'A promotion means at least an 8% raise'));
    check(/(8 %|8%)/.test(await card()), vp + ' règle de promotion à la voix', await card()); await ok(); await close();
    check(await p.evaluate(() => window.__velaState().config.moves.pct) === 8, vp + ' seuil enregistré');

    // 3. Compensation : avant / après revue, tranches réglables
    await role('drh'); await p.evaluate(() => window.__velaGo('benchmark', 'revue')); await p.waitForTimeout(700);
    check(await p.locator('[data-testid=mkt-table] tbody tr').count() === 6, vp + ' 6 tranches de positionnement', await p.locator('[data-testid=mkt-table] tbody tr').count());
    await fr(p, '[data-testid=mkt-pos]', vp + ' positionnement');
    r = await say(T('Combien de personnes sont sous 80 % du marché avant et après la revue ?', 'How many people are below 80% of market before and after the review?'));
    check(/(Moins de 80 %|Below 80%)/.test(r), vp + ' Orla donne la répartition', r); await close();
    await role('rh'); await p.evaluate(() => window.__velaGo('benchmark', 'revue')); await p.waitForTimeout(600);
    await p.click('[data-testid=mkt-edit]'); await p.locator('[data-testid=mkt-bands] input').first().fill('85'); await p.locator('[data-testid=mkt-bands] input').first().blur(); await p.waitForTimeout(300);
    check(/(Moins de 85 %|Below 85%)/.test(await p.locator('[data-testid=mkt-table]').innerText()), vp + ' tranche modifiée par l’admin');

    // 4. Admin : rétroactivité
    await adm('core/retro');
    check(await p.locator('[data-testid=adm-retro] select').count() === 3, vp + ' admin rétroactivité par pays');
    await fr(p, '[data-testid=adm-retro]', vp + ' admin rétroactivité');
    if (W <= 390) check(await p.evaluate(() => document.documentElement.scrollWidth) <= 392, vp + ' pas de défilement horizontal');
    await p.close();
  }
  check(!errs.length, 'aucune erreur JavaScript', errs.join(' | '));
  console.log(bad ? `${bad} échec(s)` : 'Tout est vert'); await b.close(); process.exit(bad ? 1 : 0);
})();
