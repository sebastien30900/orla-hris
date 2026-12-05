// Version 16 : politiques RH déposées dans l'administration, lues par Orla (réponses et paramétrage).
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
(async () => {
  const lang = process.argv[2] || 'fr';
  const FR = lang === 'fr';
  const shots = path.join(__dirname, 'v16');
  fs.mkdirSync(shots, { recursive: true });
  const pdf = path.join(shots, 'Politique voyages et notes de frais.pdf'); fs.writeFileSync(pdf, '%PDF-1.4\n% politique fictive\n' + 'x'.repeat(12000));
  const b = await chromium.launch(); const errs = []; let bad = 0;
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript((l) => { try { localStorage.setItem('vela-lang', l); } catch (e) {} }, lang);
  await p.goto('file:///home/user/hris/dist/index.html'); await p.waitForTimeout(2500);
  const check = (ok, label, extra = '') => { if (!ok) bad++; console.log(ok ? 'ok ' : 'KO ', label, extra ? '\n      ' + String(extra).slice(0, 320) : ''); };
  const role = async (r) => { await p.selectOption('.rolepick select', r); await p.waitForTimeout(400); };
  const say = async (q) => {
    const n = await p.locator('.ai .msg.bot').count();
    await p.fill('#vela-input', q); await p.keyboard.press('Enter');
    for (let k = 0; k < 100 && (await p.locator('.ai .msg.bot').count()) === n; k++) await p.waitForTimeout(50);
    await p.waitForTimeout(300);
    return (await p.locator('.ai .msg.bot').last().textContent()) || '';
  };
  const confirmLast = async () => {
    const c = p.locator('.ai .confirm').last(); const n = await p.locator('.ai .msg.sys').count();
    await c.locator('.btn.primary').click();
    for (let k = 0; k < 20 && (await p.locator('.ai .msg.sys').count()) === n; k++) await p.waitForTimeout(50);
    return (await p.locator('.ai .msg.sys').last().textContent()) || '';
  };

  // 1. Collaborateur avant toute modification : télétravail selon le paramétrage
  await role('collab');
  let r = await say(FR ? 'Combien de jours de télétravail j’ai droit par semaine ?' : 'How many remote days a week am I allowed?');
  check(/(3 jours par semaine|3 days a week)/.test(r), 'réponse télétravail du paramétrage (3 jours)', r);

  // 2. Admin SIRH : vérifier le paramétrage avec les politiques
  await role('rh');
  r = await say(FR ? 'Vérifie le paramétrage avec les politiques RH' : 'Check the settings against the HR policies');
  check(/2 (écarts|gaps)/.test(r) && /(télétravail|remote)/i.test(r) && /(enfant malade|sick child)/i.test(r), 'deux écarts annoncés', r);
  check(await p.locator('[data-testid="policy-gaps"] .pol-gap').count() === 2, 'écran des écarts : 2 lignes');
  await p.screenshot({ path: path.join(shots, `pol-gaps-${lang}.png`) });
  r = await confirmLast();
  check(/(Paramétrage aligné|Settings aligned)/.test(r), 'paramétrage aligné', r);
  await p.waitForTimeout(300);
  check(await p.locator('[data-testid="policy-gaps"] .pol-gap').count() === 0 && await p.locator('.pol-ok').count() === 1, 'plus aucun écart');

  // 3. Le réglage s'écarte de la politique : Orla le signale
  r = await say(FR ? 'Limite le télétravail à 3 jours par semaine' : 'Limit remote work to 3 days a week');
  const card = (await p.locator('.ai .confirm').last().textContent()) || '';
  check(/(Charte télétravail|Remote work charter)/.test(r) && /(s’en écarte|departs from it)/.test(card), 'écart signalé avant d’appliquer', r + ' | ' + card);
  await p.locator('.ai .confirm').last().locator('.btn:not(.primary)').last().click().catch(() => {});

  // 4. Documents : dépôt d'une nouvelle politique
  await p.evaluate(() => {});
  await p.locator('.adm-nav .adm-l', { hasText: FR ? 'Documents' : 'Documents' }).first().click().catch(async () => {});
  await p.waitForTimeout(300);
  if (!(await p.locator('[data-testid="policy-doc"]').count())) { await say(FR ? 'Ajoute un document de politique RH' : 'Add an HR policy document'); }
  const n0 = await p.locator('[data-testid="policy-doc"]').count();
  check(n0 === 9, 'neuf documents de politique (dont la mobilité interne)', n0);
  await p.setInputFiles('[data-testid="policy-file"]', pdf);
  await p.waitForTimeout(300);
  check(await p.locator('.pill', { hasText: FR ? 'Lecture en cours' : 'Reading' }).count() === 1, 'lecture en cours');
  await p.waitForTimeout(2000);
  const first = (await p.locator('[data-testid="policy-doc"]').first().textContent()) || '';
  check((FR ? /Politique voyages et notes de frais/ : /Travel and expenses policy/).test(first) && (FR ? /Lu par Orla/ : /Read by Orla/).test(first) && /(25 €|€25)/.test(first), 'document lu, règles repérées', first);
  await p.screenshot({ path: path.join(shots, `pol-docs-${lang}.png`) });

  // 4 bis. Comment Orla répond : architecture, garde-fous, couverture (notes de frais couvertes après le dépôt)
  await p.locator('.adm-nav .adm-l', { hasText: FR ? 'Comment Orla répond' : 'How Orla answers' }).first().click();
  await p.waitForTimeout(300);
  check(await p.locator('[data-testid="assistant-archi"] .arch-node').count() === 6, 'architecture : 6 blocs');
  const fr = p.locator('[data-testid="assistant-coverage"] tr', { hasText: FR ? 'Notes de frais' : 'Expenses' });
  check(await fr.locator('.pill', { hasText: FR ? 'Couvert' : 'Covered' }).count() === 1, 'notes de frais couvertes par le document déposé');
  check(await p.locator('[data-testid="assistant-coverage"] tr.hole').count() === 4, 'quatre thèmes sans document', await p.locator('[data-testid="assistant-coverage"] tr.hole').count());
  await p.screenshot({ path: path.join(shots, `pol-assistant-${lang}.png`), fullPage: true });
  await p.locator('.adm-nav .adm-l', { hasText: 'Documents' }).first().click(); await p.waitForTimeout(300);
  const tt = p.locator('[data-testid="policy-doc"]', { hasText: FR ? 'Charte télétravail' : 'Remote work charter' });
  await tt.locator('input[type="checkbox"]').first().uncheck();

  // 5. Collaborateur : réponse depuis le nouveau document, charte désactivée, question sans réponse
  await role('collab');
  r = await say(FR ? 'Quel est le plafond pour un repas en déplacement ?' : 'What is the cap for a meal when travelling?');
  check(/(25 €|€25)/.test(r) && /(voyages et notes de frais|Travel and expenses)/i.test(r), 'réponse depuis la politique déposée', r);
  r = await say(FR ? 'Combien de jours de télétravail j’ai droit par semaine ?' : 'How many remote days a week am I allowed?');
  check(/(Je ne trouve pas|I can’t find)/.test(r), 'charte désactivée : Orla ne répond pas', r);
  r = await say(FR ? 'Est-ce que je peux amener mon chien au travail ?' : 'Can I bring my dog to work?');
  check(/(Je ne trouve pas|I can’t find)/.test(r), 'question sans politique transmise aux RH', r);
  r = await say(FR ? 'Quels postes sont ouverts en Tech à Lyon ?' : 'Which roles are open in Tech in London?');
  check(FR ? (/2 offres/.test(r) && /Développeur backend senior/.test(r)) : (/Customer success manager/.test(r) === false && /No role is open in Tech in London/.test(r)), 'mobilité interne : recherche à facettes', r);
  r = await say(FR ? 'Je subis du harcèlement dans mon équipe' : 'I am being bullied in my team');
  check(/(Inès)/.test(r) && /(confidentialité|confidence)/.test(r), 'sujet sensible confié à un humain', r);

  // 6. Admin SIRH : répondre à la question
  await role('rh');
  await p.evaluate(() => {});
  r = await say(FR ? 'Vérifie le paramétrage avec les politiques RH' : 'Check the settings against the HR policies');
  await p.locator('.adm-nav .adm-l', { hasText: FR ? 'Questions sans réponse' : 'Unanswered questions' }).first().click();
  await p.waitForTimeout(300);
  const q = p.locator('.pol-q', { hasText: FR ? 'chien' : 'dog' }).first();
  check(await q.count() === 1, 'question visible côté admin');
  await q.locator('button', { hasText: FR ? 'Répondre' : 'Answer' }).click();
  await q.locator('textarea').fill(FR ? 'Oui, les chiens calmes sont acceptés le vendredi, avec l’accord de l’équipe.' : 'Yes, calm dogs are welcome on Fridays, with the team’s agreement.');
  await q.locator('.btn.primary').click(); await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(shots, `pol-qs-${lang}.png`) });
  await role('collab');
  r = await say(FR ? 'Est-ce que je peux amener mon chien au travail ?' : 'Can I bring my dog to work?');
  check(/(vendredi|Fridays)/.test(r), 'la réponse publiée sert aussitôt', r);

  // 7. Mobile : écran des documents
  const m = await b.newPage({ viewport: { width: 390, height: 844 } });
  m.on('pageerror', e => errs.push(e.message));
  await m.addInitScript((l) => { try { localStorage.setItem('vela-lang', l); } catch (e) {} }, lang);
  await m.goto('file:///home/user/hris/dist/index.html'); await m.waitForTimeout(2500);
  await m.selectOption('.rolepick select', 'rh').catch(() => {}); await m.waitForTimeout(400);
  await m.evaluate(() => window.dispatchEvent(new CustomEvent('vela:go', { detail: ['parametrage', 'politiques/docs'] })));
  await m.waitForTimeout(400);
  const ov = await m.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  check(!ov, 'mobile : pas de débordement horizontal');
  await m.screenshot({ path: path.join(shots, `pol-mobile-${lang}.png`) });

  console.log(errs.length ? 'Erreurs JS : ' + errs.join(' | ') : 'Aucune erreur JS');
  console.log(bad ? `${bad} échec(s)` : 'Tout est bon');
  await b.close(); process.exit(bad || errs.length ? 1 : 0);
})();
