const { chromium } = require('playwright');
const Q = ['Il me reste combien de jours de RTT ?', 'J’ai déménagé, j’ai droit à combien de jours ?', '25 rue Sala, 69002 Lyon', 'Pose-moi 4 jours de RTT entre le 25/11 et le 29/11', 'Si je démissionne demain, ça représente combien ?', 'Comment marche l’intéressement ?', 'Je peux télétravailler depuis le Portugal ?', 'Ajoute ma fille à la mutuelle', 'Combien de tickets resto ?', 'Je me marie en juin, j’ai droit à des jours ?', 'Pose-moi la semaine du 21 décembre en congés'];
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { try { if (!localStorage.getItem('vela-lang')) localStorage.setItem('vela-lang', 'fr'); } catch (e) {} }); await p.goto('file:///home/user/hris/dist/index.html'); await p.waitForTimeout(3600);
  for (const role of ['manager', 'collab']) {
    await p.selectOption('.rolepick select', role); await p.waitForTimeout(300);
    if (!(await p.locator('.ai').count())) await p.click('.topbar .ask, button:has-text("Demande à Orla")').catch(() => {});
    await p.waitForTimeout(300);
    for (const q of (role === 'collab' ? Q.slice(0, 3) : Q)) {
      await p.fill('#vela-input', q); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
      const last = await p.locator('.ai .msg.bot').last().textContent();
      console.log(role, '|', q, '\n   ->', last.slice(0, 260));
      const c = p.locator('.confirm:has(.pill.warn) .btn.primary');
      if (await c.count()) { console.log('   [card]', (await p.locator('.confirm').last().textContent()).slice(0, 200)); await c.last().click(); await p.waitForTimeout(200); }
    }
  }
  await p.screenshot({ path: 'test/rep/self.png' });
  console.log('errs', errs); await b.close();
})();
