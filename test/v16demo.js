// Pièges relevés par le script de démo : positions à la voix, seuil CEO, coût des postes, embauche de Leïla,
// questions de Leïla avant son arrivée, changement de banque après un déménagement, télétravail depuis l'étranger.
const { chromium } = require('playwright');
(async () => {
  const lang = process.argv[2] || 'fr'; const FR = lang === 'fr'; const T = (fr, en) => (FR ? fr : en);
  const b = await chromium.launch(); const errs = []; let bad = 0;
  const check = (ok, label, extra = '') => { if (!ok) bad++; console.log(ok ? 'ok ' : 'KO ', label, extra ? '\n      ' + String(extra).slice(0, 400) : ''); };
  const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript((l) => { try { localStorage.setItem('vela-lang', l); } catch (e) {} }, lang);
  await p.goto('file:///home/user/hris/dist/index.html'); await p.waitForTimeout(2500);
  const nav = async (re) => p.evaluate((r) => { const b = [...document.querySelectorAll('.nav-item')].find(x => new RegExp(r).test(x.textContent) && x.offsetParent); b && b.click(); }, re);
  const role = async (r) => { await p.selectOption('.rolepick select', r); await p.waitForTimeout(300); if (!(await p.locator('#vela-input').count())) { await p.locator('.fab').click(); await p.waitForTimeout(300); } };
  const step = async (n, r) => {
    await p.evaluate(() => { if (!document.querySelector('.demo-sub')) document.querySelector('.demo-more')?.click(); }); await p.waitForTimeout(100); await nav('Parcours|journey'); await p.waitForTimeout(200);
    await p.click(`.jn-step >> nth=${n}`);
    const pl = p.locator('button:has-text("Jouer cette étape"), button:has-text("Play this step")'); if (await pl.count()) { await pl.click(); await p.waitForTimeout(250); }
    await role(r);
  };
  const say = async (q) => {
    const n = await p.locator('.ai .msg.bot').count();
    await p.fill('#vela-input', q); await p.keyboard.press('Enter');
    for (let k = 0; k < 60 && (await p.locator('.ai .msg.bot').count()) === n; k++) await p.waitForTimeout(50);
    await p.waitForTimeout(300);
    return (await p.locator('.ai .msg.bot').last().textContent()) || '';
  };
  const card = async () => ((await p.locator('.ai .confirm').count()) ? ((await p.locator('.ai .confirm').last().innerText()) || '') : '').replace(/\n+/g, ' / ');
  const confirmLast = async () => { const n = await p.locator('.ai .msg.sys').count(); await p.locator('.ai .confirm').last().locator('.btn.primary').click(); for (let k = 0; k < 20 && (await p.locator('.ai .msg.sys').count()) === n; k++) await p.waitForTimeout(50); return (await p.locator('.ai .msg.sys').last().textContent()) || ''; };

  // 1. Positions créées à la voix : famille Product Management, fiche rédigée, circuit DRH seule en G8
  await step(1, 'rh');
  let r = await say(T('Crée deux positions de product project manager sous Marc', 'Create two product project manager positions under Marc'));
  let c = await card();
  check(/Product Management/.test(c) && !/Design/.test(c), 'position : famille de métier Product Management', c);
  check(/(Rédigée par Vela|Written by Vela)/.test(c) && /(rédigé la fiche|wrote the job description)/.test(r), 'position : fiche de poste rédigée, comme annoncé', r);
  check(/(DRH seule|HR Director only)/.test(c), 'position : circuit DRH seule sous le seuil', c);
  r = await confirmLast();
  check(/(2 positions créées|2 positions created and sent)/.test(r), 'positions créées', r);
  // 2. Le CEO n'a rien à valider en G8, et sait pourquoi ; coût des deux postes
  await role('ceo');
  r = await say(T('Valide les positions de product project manager', 'Approve the product project manager positions'));
  check(/(sous le seuil de validation du CEO \(G10\)|below the CEO approval threshold \(G10\))/.test(r), 'CEO : explique le seuil G10', r);
  r = await say(T('Combien coûtent ces deux postes ?', 'How much do these two roles cost?'));
  check(/(152\s000|152,000)/.test(r) && /G8/.test(r), 'CEO : coût des deux postes', r);
  await role('drh');
  await say(T('Valide les positions en attente', 'Approve the pending positions'));
  r = await confirmLast();
  check(/(Camille peut générer|Camille can now generate)/.test(r), 'DRH : validation seule, annonce possible', r);
  await role('ceo');
  r = await say(T('Valide les positions de product project manager', 'Approve the product project manager positions'));
  check(/(a déjà validées seule|has already approved them)/.test(r), 'CEO : la DRH a déjà validé seule', r);
  // 3. Recruteuse : « Embauche Leïla » pendant le recrutement initial suit le circuit normal
  await step(2, 'recruteur');
  r = await say(T('Embauche Leïla', 'Hire Leïla'));
  check(!/(recontacter|contact Leïla again)/.test(r), 'recruteuse : pas de réembauche pendant le recrutement initial', r);
  // 4. Leïla avant son arrivée
  await step(3, 'journeh');
  await p.evaluate(() => { if (!document.querySelector('.demo-time')) document.querySelector('.demo-more')?.click(); }); await p.waitForTimeout(200);
  await p.selectOption('.demo-time select', '2027-01-02'); await p.waitForTimeout(300);
  r = await say(T('Qu’est-ce que je dois faire avant mon arrivée ?', 'What do I need to do before I start?'));
  check(/(Tu arrives le|You start on)/.test(r), 'Leïla : ce qu’il reste à faire avant l’arrivée', r);
  // 5. Déménagement puis changement de banque
  await step(12, 'journeh');
  await say(T('J’ai déménagé, j’ai droit à combien de jours ?', 'I’ve moved house, how many days am I entitled to?'));
  r = await say(T('Je change de banque', 'I’m changing my bank'));
  check(!/(Mettre à jour mon adresse|Update my address)/.test(await card()) || /IBAN/.test(r), 'banque : pas de carte d’adresse', r);
  if (FR) check(/IBAN/.test(r), 'banque : Vela demande le nouvel IBAN', r);
  // 6. Télétravail depuis l'étranger (Louis)
  await role('collab');
  r = await say(T('Je peux télétravailler depuis le Portugal ?', 'Can I work remotely from Portugal?'));
  check(/(20 jours par an|20 days a year)/.test(r), 'Louis : règle du télétravail depuis l’étranger', r);
  check(errs.length === 0, 'aucune erreur JS', errs.join(' | '));
  console.log(bad ? `${bad} KO` : 'tout est vert');
  await b.close(); process.exit(bad ? 1 : 0);
})();
