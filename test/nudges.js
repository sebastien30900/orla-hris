// Alertes d'Orla réglables (admin et manager), mails proposés modifiables et ton commun, point avec la HRBP,
// circuits de validation par entité et groupes de validateurs. Usage : node test/nudges.js fr|en [chemin du build]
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

    // 1. Manager : 3 alertes, masquer « congés », l'alerte égalité est obligatoire
    await role('manager');
    check(await ins().count() === 3, vp + ' accueil manager : 3 alertes');
    await ins().filter({ has: p.locator('[data-nudge]') }).count();
    await p.locator('[data-nudge=conges] .ins-more').click(); await p.waitForTimeout(200);
    await p.click('[data-testid=nudge-off]'); await p.waitForTimeout(300);
    check(await ins().count() === 2 && !(await p.locator('[data-nudge=conges]').count()), vp + ' le manager masque les congés à solder');
    await p.locator('[data-nudge=egalite] .ins-more').click(); await p.waitForTimeout(200);
    check(!(await p.locator('[data-testid=nudge-off]').count()), vp + ' égalité femmes hommes : non masquable');
    await fr(p, '[data-testid=insights]', vp + ' alertes');
    await p.keyboard.press('Escape');
    let r = await say(T('Quelque chose à surveiller dans mon équipe ?', 'Anything to watch in my team?'));
    check(!/16 jours|16 days/.test(r) && /(Hugo)/.test(r), vp + ' Orla ne parle plus des congés', r);
    r = await say(T('Réactive l’alerte congés à solder', 'Turn the leave to use alert back on'));
    check(/(reverras|see .* again)/i.test(r), vp + ' réactivée à la voix', r);
    await close(); await role('collab'); await role('manager');
    check(await ins().count() === 3, vp + ' 3 alertes à nouveau');
    r = await say(T('Ne me propose plus les alertes sur le turnover', 'Stop suggesting turnover alerts'));
    check(/(Ne plus me proposer|Stop suggesting)/.test(await card()), vp + ' carte pour masquer à la voix', await card());
    await ok(); await close();

    // 2. Rappel de congés : mail par défaut modifiable
    await p.locator('[data-nudge=conges] .ins-act .btn').first().click(); await p.waitForTimeout(400);
    const body = await p.locator('[data-testid=mail-edit] textarea').inputValue();
    check(T(/Bonjour \{prenom\}/, /Hello \{prenom\}/).test(body) && T(/te reste \{jours\}/, /You still have \{jours\}/).test(body), vp + ' mail par défaut, tutoiement', body.slice(0, 120));
    await p.locator('[data-testid=mail-edit] textarea').fill(body.replace(T('Passé cette date', 'After that date'), T('Attention, passé cette date', 'Careful, after that date')));
    await p.click('[data-testid=mail-send]'); await p.waitForTimeout(300);
    const mails = await p.evaluate(() => window.__velaState().mails.filter(m => m.kind.includes('congés') || m.kind.includes('Rappel')).map(m => m.body) ?? []);
    check(mails.length === 2 && mails.every(m => m.includes(T('Attention, passé', 'Careful, after'))) && mails.some(m => m.includes(T('Bonjour Léa', 'Hello Léa')) && m.includes(T('9 jours', '9 days'))), vp + ' 2 mails envoyés avec le texte modifié par Marc', mails[0]);

    // 3. Salaire de Hugo : point avec Inès
    r = await say(T('Où en est le salaire de Hugo ?', 'Where is Hugo’s salary?'));
    await p.locator('.ai-log button, .ai-log a').filter({ hasText: T('Proposer un point avec Inès', 'Suggest a meeting with Inès') }).last().click(); await p.waitForTimeout(400);
    check(/(Ordre du jour|Agenda)/i.test(await card()) && /Hugo/.test(await card()), vp + ' point avec Inès et ordre du jour', await card());
    await ok(); await close();

    // 4. Admin : suggestions proposées par Orla, ton des mails, circuits et groupes
    await adm('actions/orla');
    check(await p.locator('[data-testid=adm-nudges] .nd-prop').count() === 3, vp + ' admin : 3 types proposés par Orla');
    await fr(p, '[data-testid=adm-nudges]', vp + ' admin suggestions');
    await p.locator('.nd-prop[data-nudge=oneone] .btn.primary').click(); await p.waitForTimeout(300);
    check(await p.locator('[data-testid=adm-nudges] tr[data-nudge=turnover] td').last().innerText() !== T('Personne', 'Nobody'), vp + ' admin : nombre de personnes qui ont masqué');
    r = await say(T('Passe tous les mails au vouvoiement', 'Switch all emails to the formal form'));
    check(/(Vouvoiement|formal)/i.test(await card()), vp + ' carte ton des mails', await card());
    await ok(); await close();
    r = await say(T('Crée un groupe Comité talents avec Hélène, Inès et Claire', 'Create a group Talent committee with Hélène, Inès and Claire'));
    check(/Inès Haddad/.test(await card()), vp + ' groupe créé à la voix', await card());
    await ok();
    r = await say(T('Pour le Royaume-Uni, fais valider les positions par le groupe Validation Royaume-Uni', 'For the UK, have positions approved by the group Validation Royaume-Uni'));
    check(/Orféo UK Ltd/.test(await card()), vp + ' circuit propre au Royaume-Uni', await card()); await ok(); await close();
    await adm('flux/flows');
    await p.locator('[data-testid=adm-flows] .talent-tabs button').filter({ hasText: 'Orféo UK Ltd' }).click(); await p.waitForTimeout(200);
    check(/(Validation Royaume-Uni|UK approval)/.test(await p.locator('[data-flow=position]').innerText().catch(() => '') + await p.locator('[data-flow=position] select').first().inputValue().catch(() => '')), vp + ' admin : circuit UK des positions avec le groupe');
    await fr(p, '[data-testid=adm-flows]', vp + ' admin circuits');
    await adm('flux/groupes');
    check(await p.locator('[data-testid=adm-groups] .grp').count() === 4, vp + ' admin : 4 groupes');
    await adm('general/ton');
    check(FR ? /vous reste/.test(await p.locator('[data-testid=adm-tone] .mail-prev').innerText()) : await p.evaluate(() => window.__velaState().config.tone.tu === false), vp + ' aperçu au vouvoiement');
    if (W <= 390) check(await p.evaluate(() => document.documentElement.scrollWidth) <= 392, vp + ' pas de défilement horizontal (admin)');

    // 5. Manager : nouvelle alerte affichée, mail au vouvoiement, préférences
    await role('manager');
    check(await p.locator('[data-nudge=oneone]').count() === 1, vp + ' la nouvelle alerte apparaît chez le manager');
    await p.locator('[data-nudge=conges] .ins-act .btn').first().click(); await p.waitForTimeout(300);
    check(FR ? /vous reste/.test(await p.locator('[data-testid=mail-edit] textarea').inputValue()) : /Hello/.test(await p.locator('[data-testid=mail-edit] textarea').inputValue()), vp + ' mail du manager au vouvoiement');
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    if (W <= 390) check(await p.evaluate(() => document.documentElement.scrollWidth) <= 392, vp + ' pas de défilement horizontal (accueil)');
    await p.screenshot({ path: `/tmp/vela/nudge-${vp}-${lang}.png` });
    await p.close();
  }
  check(!errs.length, 'aucune erreur JavaScript', errs.join(' | '));
  console.log(bad ? `${bad} échec(s)` : 'Tout est vert'); await b.close(); process.exit(bad ? 1 : 0);
})();
