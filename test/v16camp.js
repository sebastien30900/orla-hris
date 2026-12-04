// Version 16 : l'HRBP lance une campagne d'évaluation de mi-année à la voix.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
(async () => {
  const lang = process.argv[2] || 'fr';
  const FR = lang === 'fr';
  const shots = path.join(__dirname, 'v16');
  fs.mkdirSync(shots, { recursive: true });
  const b = await chromium.launch(); const errs = []; let bad = 0;
  for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const p = await b.newPage({ viewport: vp });
    p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript((l) => { try { localStorage.setItem('vela-lang', l); } catch (e) {} }, lang);
    await p.goto('file:///home/user/hris/dist/index.html'); await p.waitForTimeout(2500);
    const tag = vp.width < 500 ? 'mobile' : 'pc';
    const check = (ok, label, extra = '') => { if (!ok) bad++; console.log(ok ? 'ok ' : 'KO ', `[${tag}]`, label, extra ? '\n      ' + String(extra).slice(0, 300) : ''); };
    await p.selectOption('.rolepick select', 'hrbp').catch(async () => { await p.evaluate(() => { const s = document.querySelector('.rolepick select'); s.value = 'hrbp'; s.dispatchEvent(new Event('change', { bubbles: true })); }); });
    await p.waitForTimeout(300);
    if (tag === 'mobile') { await p.locator('.fab').click(); await p.waitForSelector('.ai .msg.bot'); await p.waitForTimeout(500); }
    const say = async (q) => {
      const n = await p.locator('.ai .msg.bot').count();
      await p.fill('#vela-input', q); await p.keyboard.press('Enter');
      for (let k = 0; k < 100 && (await p.locator('.ai .msg.bot').count()) === n; k++) await p.waitForTimeout(50);
      await p.waitForTimeout(250);
      return (await p.locator('.ai .msg.bot').last().textContent()) || '';
    };
    let r = await say(FR ? 'Lance la campagne d’évaluation de mi-année sur mon périmètre' : 'Launch the mid-year performance review for my scope');
    check(/mi-année|mid-year/.test(r) && /(feedback)/i.test(r) && /\d+ (collaborateurs|employees)/.test(r), 'première réponse : population et question feedback', r);
    r = await say(FR ? 'Oui, ajoute-le' : 'Yes, add it');
    check(/prêt|ready/i.test(r), 'carte de confirmation annoncée', r);
    const card = p.locator('.ai .confirm').last();
    const ct = (await card.textContent()) || '';
    check(/Population/.test(ct) && /(Calendrier|Schedule)/.test(ct) && /(feedback à son manager|feedback to one)/i.test(ct), 'carte : population, calendrier, feedback', ct);
    const n = await p.locator('.ai .msg.sys').count();
    await card.locator('.btn.primary').click();
    for (let k = 0; k < 20 && (await p.locator('.ai .msg.sys').count()) === n; k++) await p.waitForTimeout(50);
    r = (await p.locator('.ai .msg.sys').last().textContent()) || '';
    check(/(Campagne programmée|Campaign scheduled)/.test(r), 'campagne programmée', r);
    await p.waitForTimeout(400);
    const camp = p.locator('[data-testid="campaign"]');
    check(await camp.count() === 1, 'carte de campagne dans Mon périmètre > Formulaires');
    const t = (await camp.textContent().catch(() => '')) || '';
    check((FR ? /Programmée/ : /Scheduled/).test(t) && (FR ? /Calibration/ : /Calibration/).test(t) && (FR ? /Feedback à son manager/ : /Upward feedback/).test(t), 'contenu de la carte', t);
    if (!FR) check(!/(Ouverture|collaborateurs|Programmée|Relances)/.test(t), 'carte traduite', t);
    await p.screenshot({ path: path.join(shots, `camp-${tag}-${lang}.png`) });
    await p.close();
  }
  console.log(errs.length ? 'Erreurs JS : ' + errs.join(' | ') : 'Aucune erreur JS');
  console.log(bad ? `${bad} échec(s)` : 'Tout est bon');
  await b.close(); process.exit(bad || errs.length ? 1 : 0);
})();
