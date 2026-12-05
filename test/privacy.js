// Candidats sans étoiles (pourcentage de correspondance, note après entretien), fiche d’entretien réglable,
// anonymisation d’un dossier candidat et purge des anciens salariés par pays avec blocage. Usage : node test/privacy.js fr|en [build]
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

    // 1. Recrutement : plus d'étoiles, un pourcentage de correspondance
    await role('recruteur'); await p.evaluate(() => window.__velaGo('recrutement', 'job-data')); await p.waitForTimeout(600);
    check(!(await p.locator('.stars').count()), vp + ' aucune étoile sur les candidats');
    check(await p.locator('[data-testid=cand-match]').count() > 0, vp + ' pourcentage de correspondance sur les cartes', await p.locator('[data-testid=cand-match]').count());

    // 2. Fiche d'entretien : suggestion d'Orla, remplacer les prétentions
    await adm('recrutement/fiche');
    check(await p.locator('[data-testid=pret-suggest]').count() === 1, vp + ' suggestion de remplacer les prétentions');
    await fr(p, '[data-testid=adm-interview]', vp + ' fiche d’entretien');
    await p.locator('[data-testid=pret-suggest] .btn.primary').click(); await p.waitForTimeout(300);
    let f = await p.evaluate(() => window.__velaState().config.interviewFields.map(x => x.id + ':' + (x.on === false ? 'off' : 'on')).join(','));
    check(/pretentions:off/.test(f) && /fourchette:on/.test(f), vp + ' prétentions masquées, fourchette ajoutée', f);
    let r = await say(T('Masque le variable actuel dans la fiche d’entretien', 'Hide current variable in the interview sheet'));
    check(/(Variable actuel|variable)/i.test(await card()), vp + ' carte pour masquer un champ', await card()); await ok(); await close();
    f = await p.evaluate(() => window.__velaState().config.interviewFields.find(x => x.id === 'variable_actuel').on);
    check(f === false, vp + ' variable actuel masqué à la voix');

    // 3. Anonymiser un dossier candidat à la voix
    r = await say(T('Anonymise le dossier de Amélie Dufour', 'Anonymise Amélie Dufour’s file'));
    check(/(Effacé|Erased)/.test(await card()) && /(Gardé|Kept)/.test(await card()), vp + ' carte d’anonymisation', await card()); await ok(); await close();
    const am = await p.evaluate(() => { const c = window.__velaState().candidates.find(x => x.id === 'cand-amelie'); return { name: c.name, email: c.email, match: c.match, src: c.source, anon: !!c.anon }; });
    check(am.anon && !/Amélie/.test(am.name) && am.match === 84 && am.src === 'Indeed', vp + ' dossier anonymisé, statistiques gardées', JSON.stringify(am));
    await adm('recrutement/anonymiser');
    check(await p.locator('[data-testid=anon-row]').count() === 1, vp + ' dossier listé dans l’admin');
    await fr(p, '[data-testid=adm-anon]', vp + ' admin anonymisation');
    await p.fill('[data-testid=anon-search]', 'Paul'); await p.waitForTimeout(200);
    await p.locator('[data-testid=adm-anon] .adm-row.link').first().click(); await p.click('[data-testid=anon-go]'); await p.waitForTimeout(300);
    check(await p.locator('[data-testid=anon-row]').count() === 2, vp + ' anonymisation depuis l’admin');

    // 4. Purge des anciens salariés
    await adm('core/purge');
    await fr(p, '[data-testid=adm-purge]', vp + ' admin purge');
    check(await p.locator('[data-testid=purge-run]').count() === 1, vp + ' bouton de purge (3 dossiers dus)');
    r = await say(T('Qui sera purgé le mois prochain ?', 'Who will be purged next month?'));
    check(/Bastien Ollier/.test(r) && /Owen Gallagher/.test(r) && /(Romain Teyssier.*(contentieux|litigation|tribunal))/i.test(r), vp + ' Orla liste les purges et les blocages', r);
    r = await say(T('Bloque la purge de Nathalie Brunet, contentieux en cours', 'Block the purge for Nathalie Brunet, ongoing litigation'));
    check(/Nathalie Brunet/.test(await card()), vp + ' carte de blocage', await card()); await ok(); await close();
    r = await say(T('Passe la conservation au Royaume-Uni à 7 ans', 'Set UK retention to 7 years'));
    check(/(7 ans|7 years)/.test(await card()), vp + ' carte durée par pays', await card()); await ok(); await close();
    await adm('core/purge');
    await p.click('[data-testid=purge-run]'); await p.waitForTimeout(300);
    const al = await p.evaluate(() => window.__velaState().alumni.map(a => a.id + ':' + (a.anon ? 'anon' : 'live')).join(','));
    check(al === 'al1:anon,al2:live,al3:live,al4:live,al5:live,al6:live', vp + ' seul Bastien est purgé (Nathalie bloquée, UK à 7 ans)', al);
    check(await p.locator('[data-testid=purged-row]').count() === 1, vp + ' liste des dossiers purgés');
    if (W <= 390) check(await p.evaluate(() => document.documentElement.scrollWidth) <= 392, vp + ' pas de défilement horizontal (purge)');
    await p.screenshot({ path: `/tmp/vela/privacy-${vp}-${lang}.png`, fullPage: true });
    await p.close();
  }
  check(!errs.length, 'aucune erreur JavaScript', errs.join(' | '));
  console.log(bad ? `${bad} échec(s)` : 'Tout est vert'); await b.close(); process.exit(bad ? 1 : 0);
})();
