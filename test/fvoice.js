// Remplir avec Orla : discussion guidée sur les formulaires, en mode local.
const { chromium } = require('playwright');
const auto = (m) => {
  if (/Tout est déjà rempli|dis « envoie »|ou dis « envoie »|Tu peux aussi me dire « envoie »/.test(m)) return 'envoie';
  if (/tu gardes|Tu gardes/.test(m)) return /globale|performance globale/.test(m) ? 'j’arrondis' : 'je garde';
  if (/de 1 à 10/.test(m)) return '4';
  if (/Atteint, dépassé/.test(m)) return 'atteint';
  if (/Quelle note|Ta note|note de 1 à 5|Combien d’étoiles/.test(m)) return '4';
  if (/type d’entretien/.test(m)) return 'périodique';
  if (/souhait d’évolution/.test(m)) return 'évoluer dans mon métier';
  if (/compte personnel de formation/.test(m)) return 'oui';
  if (/as-tu informé/.test(m)) return 'oui';
  if (/abonder/.test(m)) return 'non';
  if (/explique ta note/.test(m)) return 'Beaucoup de réunions en ce moment, peu de temps pour avancer.';
  return 'propose';
};
const SC = [
  ['collab', ['Je veux faire mon auto-évaluation', 'c’est quoi maîtrisée ?', '4 3 3'], 30],
  ['manager', ['Aide-moi à remplir la revue annuelle de Hugo Martin', 'qu’est-ce que veut dire au-dessus des attentes ?', '4', 'passe', 'retour', '4 3 4 4'], 40],
  ['collab', ['Je veux répondre au questionnaire Bien-être 2026'], 10],
  ['collab', ['Je veux préparer mon entretien de parcours professionnel'], 12],
  ['manager', ['Aide-moi à remplir l’entretien de parcours professionnel de Léa Fontaine'], 14],
  ['manager', ['Quels sont mes formulaires à remplir ?'], 0],
  ['collab', ['Ajoute SQL et Figma à mes compétences', 'Ajoute une expérience : chef de projet chez Logivia de 2016 à 2019'], 0],
];
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('vela-lang', 'fr'); } catch (e) {} });
  await p.goto('file:///home/user/hris/dist/index.html'); await p.waitForTimeout(3000);
  let bad = 0;
  const say = async (q) => {
    const n = await p.locator('.ai .msg.bot').count();
    await p.fill('#vela-input', q); await p.keyboard.press('Enter');
    for (let k = 0; k < 20 && (await p.locator('.ai .msg.bot').count()) === n; k++) await p.waitForTimeout(50);
    const last = (await p.locator('.ai .msg.bot').last().textContent()) || '';
    if (/pas compris|ne marche pas|impossible/i.test(last)) bad++;
    return last;
  };
  for (const [role, qs, max] of SC) {
    await p.selectOption('.rolepick select', role); await p.waitForTimeout(300);
    let last = '';
    for (const q of qs) { last = await say(q); console.log(role, '|', q, '->', last.slice(0, 220)); }
    for (let i = 0; i < max; i++) {
      const a = auto(last);
      last = await say(a);
      console.log('   ', a, '->', last.slice(0, 160));
      if (a === 'envoie') break;
    }
    const page = await p.evaluate(() => document.querySelector('.fd-page h2, .fd-page-h h2, .fd-page-h')?.textContent?.slice(0, 80));
    console.log('   page:', page);
  }
  console.log('errors:', errs.length, errs.slice(0, 3), 'bad replies:', bad);
  await b.close();
})();
