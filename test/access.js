// Espace d’arrivée de Leïla (accès limité, lien public, code sur le mail perso), modes de connexion par population,
// SSO, identifiant unique conservé à la réembauche, payroll ID par entité et contrôle des doublons. Usage : node test/access.js fr|en [build]
const { chromium } = require('playwright');
const FRW = /(^|[\s(«“'’])(le|la|les|des|du|une|est|pour|avec|dans|sur|pas|aux|qui|que|ses|leur|au|de|et|ou|en|connexion|mot de passe)(?=[\s,.:;!?)»”]|$)/i;
(async () => {
  const lang = process.argv[2] || 'fr'; const FR = lang === 'fr'; const T = (fr, en) => (FR ? fr : en);
  const DIST = process.argv[3] || '/tmp/vela/dist/index.html';
  const b = await chromium.launch(); const errs = []; let bad = 0;
  const check = (ok, label, extra = '') => { if (!ok) bad++; console.log(ok ? 'ok ' : 'KO ', label, extra ? '\n      ' + String(extra).slice(0, 400) : ''); };
  const fr = async (p, sel, label) => { if (FR) return; const txt = await p.locator(sel).first().innerText().catch(() => ''); const left = txt.split('\n').map(x => x.trim()).filter(x => x && FRW.test(x.replace(/\b(Orféo|Orla|Léa|Leïla|Marc|quai Rambaud)\b/g, ''))); check(!left.length, label + ' : rien en français', left.slice(0, 6).join(' | ')); };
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
    const adm = async (path) => { await role('rh'); await p.evaluate(x => window.__velaGo('parametrage', x), path); await p.waitForTimeout(400); };
    const st = (f) => p.evaluate(f);

    // 1. Leïla embauchée, avant son arrivée : seulement l'espace d'arrivée
    await p.evaluate(() => window.__velaPlay('onb', 'collab')); await p.waitForTimeout(600);
    await p.evaluate(() => { window.__velaSetDate('2027-01-10'); window.__velaPatch(st => ({ tourSeen: false, tourDone: false, onboarding: { ...st.onboarding, esigned: undefined, videoSeen: false, info: undefined } })); }); await p.waitForTimeout(300);
    await role('journeh');
    check(await p.locator('.overlay .tour').count() === 1 && /(Bienvenue chez Orféo|Welcome to Orféo)/.test(await p.locator('.overlay .tour').innerText()), vp + ' visite de l’espace d’arrivée');
    await fr(p, '.overlay .tour', vp + ' visite');
    await p.locator('.overlay .tour button:has-text("' + T('Passer', 'Skip') + '")').click(); await p.waitForTimeout(300);
    const items = vp === 'd' ? await p.locator('nav.nav .nav-item').allInnerTexts() : [];
    if (vp === 'd') check(items.filter(x => x.trim()).length >= 1 && !items.some(x => /(Absences|Organigramme|Org chart|Mon profil|My profile)/.test(x)), vp + ' navigation réduite à Mon arrivée', items.join(' | '));
    check(await p.locator('[data-testid=pre-hero]').isVisible(), vp + ' message de Marc et accès limité');
    await fr(p, '[data-testid=pre-hero]', vp + ' bloc de bienvenue');
    await p.evaluate(() => window.__velaGo('absences')); await p.waitForTimeout(300);
    check(await p.locator('[data-testid=pre-hero]').isVisible(), vp + ' une autre page ramène à l’espace d’arrivée');

    // 2. Informations du contrat, contrôle des doublons, identifiant créé
    await p.locator('.row:has-text("' + T('informations pour mon contrat', 'information for my contract') + '") button.primary').first().click(); await p.waitForTimeout(300);
    await p.locator('.modal button:has-text("' + T('Remplir avec mes informations', 'Fill in with my information') + '")').click().catch(async () => { await p.locator('.modal .callout .btn').first().click(); });
    await p.waitForTimeout(200); await p.locator('.modal .modal-f .btn.primary').click(); await p.waitForTimeout(400);
    check(await st(() => window.__velaState().onboarding.info?.birth) === '1993-04-17', vp + ' date de naissance enregistrée');
    check(/ORF-000318/.test(await p.locator('.content').innerText()), vp + ' identifiant Orla affiché à Leïla');

    // 3. Lien public, puis connexion par code sur le mail perso
    await p.click('[data-testid=pre-public]'); await p.waitForTimeout(300);
    check(await p.locator('[data-testid=pub-welcome]').isVisible() && !(await p.locator('nav.nav').isVisible().catch(() => false)), vp + ' page publique sans navigation');
    await fr(p, '[data-testid=pub-welcome]', vp + ' page publique');
    await p.click('[data-testid=pub-play]'); await p.waitForTimeout(200);
    check(await p.locator('[data-testid=pub-welcome] .video .slide').count() === 1, vp + ' vidéo lue sans connexion');
    await p.click('[data-testid=pub-login]'); await p.click('[data-testid=pub-send]'); await p.click('[data-testid=pub-demo-code]'); await p.click('[data-testid=pub-enter]'); await p.waitForTimeout(400);
    check(await st(() => window.__velaState().page) === 'portail' && await p.locator('[data-testid=pre-hero]').isVisible(), vp + ' connexion par code puis espace d’arrivée');
    let r = await say(T('Comment je me connecte le premier jour ?', 'How do I sign in on my first day?'));
    check(/Entra/.test(r) && /(code)/.test(r), vp + ' Orla explique la connexion du premier jour', r); await close();

    // 4. Admin : modes de connexion par population
    await adm('connexion/modes');
    await fr(p, '[data-testid=adm-login]', vp + ' admin modes de connexion');
    check(/(mot de passe oublié|forgot your password)/i.test(await p.locator('[data-testid=login-prev]').innerText()), vp + ' aperçu techniciens : première connexion comme un mot de passe oublié');
    await p.locator('[data-pop=terrain] [data-mode=code]').click(); await p.waitForTimeout(200);
    check(await st(() => window.__velaState().config.access.populations.find(x => x.id === 'terrain').modes.join(',')) === 'password,code', vp + ' mode ajouté depuis l’admin');
    r = await say(T('Qui se connecte comment ?', 'Who signs in how?'));
    check(/(Techniciens|installers)/.test(r) && /(SSO)/.test(r), vp + ' Orla résume les modes', r);
    r = await say(T('Ouvre la connexion par code aux anciens salariés', 'Let former employees sign in with a code'));
    check(/(Anciens salariés|Former employees)/.test(await card()), vp + ' carte pour les anciens salariés', await card()); await ok(); await close();
    check(await st(() => window.__velaState().config.access.populations.find(x => x.id === 'anciens').on) === true, vp + ' anciens salariés ouverts à la voix');

    // 5. SSO et espace d'arrivée
    await adm('connexion/sso'); await fr(p, '[data-testid=adm-sso]', vp + ' admin SSO');
    await p.click('[data-testid=sso-test]'); await p.waitForTimeout(200);
    check(!!(await st(() => window.__velaState().config.access.sso.tested)), vp + ' test du SSO');
    await adm('connexion/arrivee'); await fr(p, '[data-testid=adm-pre]', vp + ' admin espace d’arrivée');
    r = await say(T('Coupe le lien public de la vidéo de bienvenue', 'Turn off the public welcome video link')); await ok(); await close();
    check(await st(() => window.__velaState().config.access.pre.publicWelcome) === false, vp + ' lien public coupé à la voix');

    // 6. Identifiant unique et doublons
    await adm('connexion/ids'); await fr(p, '[data-testid=adm-ids]', vp + ' admin identifiants');
    check(await p.locator('[data-testid=dup-row]').count() === 1, vp + ' contrôle de doublon à l’arrivée listé');
    await role('hrbp');
    r = await say(T('Quel est l’identifiant de Leïla ?', 'What is Leïla’s ID?'));
    check(/ORF-000318/.test(r) && /00655/.test(r), vp + ' Orla donne l’identifiant et le payroll ID', r); await close();

    // 7. Réembauche au Royaume-Uni : même identifiant, deuxième payroll ID
    await p.evaluate(() => window.__velaPlay('rehire', 'recruteur')); await p.waitForTimeout(700);
    await p.locator('button:has-text("' + T('Recontacter Leïla', 'Contact Leïla again') + '")').first().click().catch(() => p.evaluate(() => window.__velaPatch(st => ({ journey: { ...st.journey, done: { ...st.journey.done, rehireOffer: true } } }))));
    await p.waitForTimeout(300);
    check(/ORF-000318/.test(await p.locator('[data-testid=dup-check]').innerText().catch(() => '')), vp + ' doublon reconnu à la réembauche');
    await p.evaluate(() => window.__velaPatch(st => ({ journey: { ...st.journey, done: { ...st.journey.done, rehired: true } } }))); await p.waitForTimeout(300);
    check(/UK-3104/.test(await p.locator('[data-testid=dup-check]').innerText().catch(() => '')), vp + ' payroll ID UK ajouté');
    await role('hrbp'); await p.evaluate(() => window.__velaGo('profil', 'journeh')); await p.waitForTimeout(500);
    check(await p.locator('[data-testid=pf-uid]').innerText() === 'ORF-000318' && /00655.*UK-3104/.test(await p.locator('[data-testid=pf-payroll]').innerText()), vp + ' profil : un identifiant, deux payroll ID', await p.locator('[data-testid=pf-payroll]').innerText().catch(() => ''));
    await p.close();
  }
  check(!errs.length, 'aucune erreur JS', errs.join(' | '));
  await b.close();
  console.log(bad ? `\n${bad} KO` : '\nTOUT OK'); process.exit(bad ? 1 : 0);
})();
