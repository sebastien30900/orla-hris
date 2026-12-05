const { chromium } = require('playwright');
(async () => {
  const lang = process.argv[2] || 'fr'; const FR = lang==='fr';
  const b = await chromium.launch(); let bad=0; const errs=[];
  const check=(ok,l,x='')=>{ if(!ok)bad++; console.log(ok?'ok ':'KO ',l,x); };
  for (const [vp,W] of [['d',1440],['m',390]]) {
    const p = await b.newPage({ viewport:{width:W,height:vp==='d'?900:844} });
    p.on('pageerror',e=>errs.push(e.message));
    await p.addInitScript(l=>{localStorage.setItem('vela-lang',l);localStorage.setItem('vela-tour','1');},lang);
    await p.goto('file:///home/user/hris/dist/index.html'); await p.waitForTimeout(2500);
    await p.selectOption('.rolepick select','collab'); await p.waitForTimeout(500);
    const n = await p.locator('[data-testid=feed-start]').count();
    check(n>0, vp+' bouton Commencer sur la carte du fil', n);
    if (n) {
      const btn = p.locator('[data-testid=feed-start]').first();
      await btn.scrollIntoViewIfNeeded(); console.log('   label:', await btn.innerText());
      const card = await btn.evaluate(e=>e.closest('article,.post,.card')?.innerText.slice(0,160));
      console.log('   card:', (card||'').replace(/\s+/g,' '));
      await btn.click(); await p.waitForTimeout(600);
      const modal = await p.evaluate(()=>[...document.querySelectorAll('.modal,.overlay,.sheet')].filter(x=>x.offsetParent).map(x=>x.innerText.slice(0,120)).join(' | '));
      check(/étape 1 sur|step 1 of/i.test(modal), vp+' lecteur de formation ouvert', modal.replace(/\s+/g,' ').slice(0,160));
      await p.screenshot({path:`/tmp/feedc-${vp}-${lang}.png`});
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      await p.evaluate(()=>{ const x=[...document.querySelectorAll('.modal button,.overlay button')].find(b=>b.offsetParent && /✕|Reprendre plus tard|Resume later|Fermer|Close/.test(b.textContent)); if(x) x.click(); });
      await p.waitForTimeout(400);
    }
    // à la voix
    const open0 = await p.evaluate(()=>[...document.querySelectorAll('.modal')].filter(x=>x.offsetParent).length);
    check(open0===0, vp+' lecteur refermé avant le test voix');
    if (await p.locator('.overlay').first().isVisible().catch(() => false)) { await p.locator('.overlay').first().click({ position: { x: 5, y: 5 } }).catch(() => {}); await p.waitForTimeout(300); }
    if (!(await p.locator('#vela-input').isVisible().catch(() => false))) { const m = p.locator('.bottom-nav .fab'); if (await m.isVisible().catch(() => false)) await m.click(); else await p.click('.gs-mic'); await p.waitForTimeout(500); }
    await p.fill('#vela-input', FR?'Commence la formation phishing':'Start the phishing course'); const nb = await p.locator('.ai .msg.bot').count(); await p.keyboard.press('Enter'); for (let k=0;k<100 && (await p.locator('.ai .msg.bot').count())===nb;k++) await p.waitForTimeout(100); await p.waitForTimeout(800);
    console.log('   bot:', ((await p.locator('.ai .msg.bot').last().textContent().catch(()=>''))||'').slice(0,200));
    const m2 = await p.evaluate(()=>[...document.querySelectorAll('.modal')].filter(x=>x.offsetParent).map(x=>x.innerText.slice(0,80)).join(' | '));
    check(/étape 1 sur|step 1 of/i.test(m2), vp+' lancement à la voix', m2.replace(/\s+/g,' ').slice(0,100));
    await p.close();
  }
  check(!errs.length,'aucune erreur JS',errs.join('|')); await b.close(); process.exit(bad?1:0);
})();
