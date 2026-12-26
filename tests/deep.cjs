const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined})
 try{
 const p=await browser.newPage()
 p.setDefaultTimeout(4000)
 p.on('pageerror',e=>console.error(e.message))
 await p.goto(pathToFileURL(require.resolve('../index.html')).href)
 const click=name=>p.locator('[data-do="'+name+'"]').first().click()
 await click('practice')
 await click('rounds')
 for(let i=0;i<8;i++){
  await p.fill('#answer','我分析了反馈，迭代5轮。')
  await click('submit')
 }
 assert.equal(await p.locator('.review article').count(),8)
 await click('retry')
 assert.match(await p.innerText('body'),/上次同岗位/)
 console.log('PASS 8 rounds, report and same-role retry')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
