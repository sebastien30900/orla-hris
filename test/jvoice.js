const { chromium } = require('playwright');
const SC = [
  ['journeh', 5, ['Pose-moi du 19 au 30 juillet en congés']],
  ['manager', 5, ['Valide les congés de Leïla']],
  ['journeh', 7, ['Je veux faire mon auto-évaluation', '4, j’ai livré la refonte du suivi', 'Je veux faire un feedback à mon manager', 'Merci pour la clarté des priorités']],
  ['manager', 7, ['Évalue Leïla', '4']],
  ['manager', 8, ['Propose une augmentation pour Leïla', '6']],
  ['hrbp', 8, ['Valide la revue de rémunération']],
  ['hrbp', 9, ['Marque Leïla high potential']],
  ['journeh', 10, ['Inscris-moi au parcours manager']],
  ['manager', 10, ['Valide l’inscription de Leïla au parcours']],
  ['manager', 11, ['Propose la promotion de Leïla']],
  ['drh', 11, ['Valide la promotion de Leïla']],
  ['rh', 7, ['Lance la campagne d’évaluation de la performance']],
  ['rh', 8, ['Lance la campagne de rémunération']],
  ['rh', 13, ['Donne à Sophie Arnaud les droits HRBP sur le Marketing']],
  ['rh', 14, ['Rattache Leïla et l’équipe de Marc à Claire', 'Fusionne le Marketing et le Branding', 'Nomme Sophie HRBP de la position de Bastien']],
  ['journeh', 16, ['Dépose ma démission']],
  ['recruteur', 17, ['Recontacte Leïla', 'Embauche Leïla à Londres']],
  ['hrbp', 17, ['Où en est Leïla ?']],
];
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { try { if (!localStorage.getItem('vela-lang')) localStorage.setItem('vela-lang', 'fr'); } catch (e) {} }); await p.goto('file:///home/user/hris/dist/index.html'); await p.waitForTimeout(3600);
  const nav = async (re) => p.evaluate((r) => { const b = [...document.querySelectorAll('.nav-item')].find(x => new RegExp(r).test(x.textContent) && x.offsetParent); b && b.click(); }, re);
  for (const [role, step, qs] of SC) {
    const hasRole = await p.locator(`.rolepick select option[value="${role}"]`).count();
    if (hasRole) { await p.selectOption('.rolepick select', role); await p.waitForTimeout(200); }
    await p.evaluate(() => { if (!document.querySelector('.demo-sub')) document.querySelector('.demo-menu > .nav-item')?.click(); }); await p.waitForTimeout(100); await nav('Parcours'); await p.waitForTimeout(200);
    await p.click(`.jn-step >> nth=${step}`);
    const play = p.locator('button:has-text("Jouer cette étape")'); if (await play.count()) { await play.click(); await p.waitForTimeout(200); }
    if (!hasRole) { await p.selectOption('.rolepick select', role); await p.waitForTimeout(200); }
    for (const q of qs) {
      await p.fill('#vela-input', q); await p.keyboard.press('Enter'); await p.waitForTimeout(350);
      const last = await p.locator('.ai .msg.bot').last().textContent();
      console.log(role, step, '|', q, '->', last.slice(0, 150));
      const c = p.locator('.confirm:has(.pill.warn) .btn.primary');
      if (await c.count()) { await c.last().click(); await p.waitForTimeout(150); console.log('   ✓', (await p.locator('.ai .msg.sys').last().textContent()).slice(0, 100)); }
    }
  }
  await nav('Accueil'); await p.waitForTimeout(200);
  console.log('errs', errs); await b.close();
})();
