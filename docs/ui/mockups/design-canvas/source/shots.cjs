const { chromium } = require('/home/suhas/.npm/_npx/e41f203b7505f1fb/node_modules/playwright')
const U = 'http://localhost:8391/'
;(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' })
  const jobs = []
  for (const mode of ['dark', 'light']) {
    for (const [name, qs, w, h, full] of [['1-draw', 'sample&step=3&still', 1440, 860], ['2-answer', 'sample&view=compare&still', 1440, 900, true], ['3-phone-question', 'step=0&still', 390, 844], ['4-phone-answer', 'sample&view=compare&still', 390, 844, true]])
      jobs.push((async () => {
        const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 500 ? 2 : 1.5, reducedMotion: 'reduce' })
        const p = await c.newPage(); const errs = [], out = []
        p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
        p.on('request', (r) => { if (!r.url().startsWith(U) && !/^(data|blob):/.test(r.url())) out.push(r.url()) })
        await p.goto(`${U}?${qs}&mode=${mode}`); await p.waitForTimeout(2500)
        const m = await p.evaluate(() => ({ side: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll('button,summary,.points label')].filter((e) => !e.closest('.excalidraw') && e.offsetHeight && e.offsetHeight < 44).map((e) => (e.textContent || e.ariaLabel || '').slice(0, 20) + ' ' + e.offsetHeight) }))
        await p.screenshot({ path: `${process.argv[2] ?? 'shots'}/${name}-${mode}.png`, fullPage: !!full })
        console.log(name, mode, JSON.stringify({ ...m, errs, out }))
      })())
  }
  await Promise.all(jobs)
  // Real use: draw, answer, fix, and see that the drawing is still there. Also a slow typing/size check.
  const p = await (await b.newContext({ viewport: { width: 1440, height: 860 } })).newPage()
  await p.goto(U + '?step=3'); await p.waitForSelector('.excalidraw canvas'); await p.waitForTimeout(800)
  for (let i = 0; i < 6; i++) { await p.keyboard.press('r'); await p.mouse.move(700 + (i % 3) * 200, 420 + (i > 2 ? 150 : 0)); await p.mouse.down(); await p.mouse.move(820 + (i % 3) * 200, 490 + (i > 2 ? 150 : 0), { steps: 4 }); await p.mouse.up() }
  const count = () => p.evaluate(() => { const e = window.__board.getSceneElements(); return [e.length, JSON.stringify(e).length] })
  const before = await count(); await p.click('text=Show the answer'); await p.waitForSelector('.picture svg'); await p.click('text=Fix my drawing'); await p.waitForSelector('.excalidraw canvas'); await p.waitForTimeout(700)
  console.log('elements, bytes before', before, 'after fix', await count())
  const sm = await (await b.newContext({ viewport: { width: 1440, height: 860 } })).newPage(); await sm.goto(U + '?sample&step=3'); await sm.waitForFunction(() => window.__board?.getSceneElements().length); console.log('sample', await sm.evaluate(() => { const e = window.__board.getSceneElements(); return [e.length, JSON.stringify(e).length] }))
  await b.close()
})()
