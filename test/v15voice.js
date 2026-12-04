// Version 15 à la voix : absences, formation et administration, en mode local.
// Chaque scénario : rôle, phrase, valider la carte (true) ou non, motif attendu dans la réponse.
const { chromium } = require('playwright');
const SC = [
  ['collab', 'Quelles formations sont obligatoires ?', false, /obligatoire/],
  ['collab', 'Où en sont mes formations ?', false, /En cours/],
  ['collab', 'Lance l’e-learning phishing', false, /C’est parti/],
  ['collab', 'Inscris-moi à la formation prise de parole', true, /Demande envoyée|liste d’attente/],
  ['collab', 'Je suis en télétravail vendredi', true, /calendrier/],
  ['collab', 'Mon fils est malade aujourd’hui', true, /calendrier/],
  ['collab', 'Pose-moi le 8 janvier en RTT', true, /Demande envoyée/],
  ['collab', 'Qui est absent aujourd’hui ?', false, /Aujourd’hui/],
  ['manager', 'Qui est absent aujourd’hui ?', false, /Élise/],
  ['manager', 'Qui est en télétravail demain ?', false, /Le /],
  ['manager', 'Valide les congés de Léa', true, /validé/],
  ['manager', 'Refuse le télétravail de Hugo', true, /Refus envoyé/],
  ['manager', 'Valide la formation d’Élise', true, /Validé/],
  ['manager', 'Inscris-moi à la formation feedback', true, /Inscription confirmée/],
  ['manager', 'Assigne la formation négociation à Léa', true, /assignée/],
  ['hrbp', 'Où en est le module phishing ?', false, /%/],
  ['hrbp', 'Relance ceux qui n’ont pas fait le module obligatoire', true, /relance/],
  ['hrbp', 'Assigne la formation négociation à Hugo et Sami', true, /assignée/],
  ['hrbp', 'Annule la participation de Sami à la formation prise de parole, il est en arrêt maladie', true, /annulée/],
  ['hrbp', 'Crée une formation Pitcher son produit en présentiel le 15 février à Lyon, 12 places, validation manager', false, /Brouillon créé/],
  ['hrbp', 'Demande à Léa de contribuer à la formation', false, /invitée/],
  ['hrbp', 'Publie la formation Pitcher son produit', true, /publiée/],
  ['rh', 'Passe Orféo UK en palette Forêt', false, /Forêt/],
  ['rh', 'Mets le fond Horizon sur l’accueil d’Orféo SAS', false, /Horizon/],
  ['rh', 'Le télétravail doit être validé par le manager', true, /maintenant/],
  ['rh', 'Ajoute un type d’absence don du sang, 1 jour, sans validation', true, /ajouté/],
  ['rh', 'Envoie l’enquête à froid à 2 mois', false, /2 mois/],
  ['rh', 'Ajoute la question « Recommanderais-tu cette formation ? » à l’enquête à chaud', false, /ajoutée/],
];
(async () => {
  const lang = process.argv[2] || 'fr';
  const b = await chromium.launch(); const errs = [];
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript((l) => { try { localStorage.setItem('vela-lang', l); } catch (e) {} }, lang);
  await p.goto('file:///home/user/hris/dist/index.html'); await p.waitForTimeout(2500);
  let bad = 0, role = '';
  const say = async (q) => {
    const n = await p.locator('.ai .msg.bot').count();
    await p.fill('#vela-input', q); await p.keyboard.press('Enter');
    for (let k = 0; k < 30 && (await p.locator('.ai .msg.bot').count()) === n; k++) await p.waitForTimeout(50);
    await p.waitForTimeout(150);
    return (await p.locator('.ai .msg.bot').last().textContent()) || '';
  };
  for (const [r, q, ok, re] of SC) {
    if (r !== role) { await p.selectOption('.rolepick select', r); await p.waitForTimeout(300); role = r; }
    while (await p.locator('.overlay [aria-label="Fermer"], .overlay [aria-label="Close"]').count()) { await p.locator('.overlay [aria-label="Fermer"], .overlay [aria-label="Close"]').last().click(); await p.waitForTimeout(100); }
    let last = await say(q);
    let card = '';
    if (ok) {
      const c = p.locator('.ai .confirm').last();
      if (await c.count() && /À valider|To approve/.test(await c.textContent())) {
        card = (await c.locator('h4').textContent()) || '';
        const n = await p.locator('.ai .msg.sys').count();
        await c.locator('.btn.primary').click();
        for (let k = 0; k < 20 && (await p.locator('.ai .msg.sys').count()) === n; k++) await p.waitForTimeout(50);
        last = (await p.locator('.ai .msg.sys').last().textContent()) || '';
      } else card = 'PAS DE CARTE';
    }
    const pass = lang !== 'fr' || re.test(last);
    if (!pass || card === 'PAS DE CARTE') bad++;
    console.log(pass && card !== 'PAS DE CARTE' ? 'ok ' : 'KO ', r, '|', q, '\n     ', card ? `[${card}] ` : '', last.slice(0, 260));
  }
  const h1 = await p.locator('h1').first().textContent();
  console.log('page:', h1, '| errors:', errs.length, errs.slice(0, 3), '| failures:', bad);
  await b.close();
})();
