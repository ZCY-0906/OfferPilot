const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const file=pathToFileURL(path.resolve(__dirname,process.argv[2]||'../index.html')).href

async function run(browser,width,height){
 const page=await browser.newPage({viewport:{width,height}})
 page.setDefaultTimeout(6000)
 const errors=[],calls=[]
 page.on('pageerror',e=>errors.push(e.message))
 let status=401
 await page.route(/^https?:/,async route=>{
  const req=route.request()
  if(req.url()!=='https://mock.invalid/v1/chat/completions'||!status)return route.abort()
  const data=req.postDataJSON()
  calls.push([data,req.headers().authorization])
  const content=data.messages.length===1?'OK':JSON.stringify({question:'下一步如何确定需求优先级？',feedback:'请补充例子',label:'追问',why:'原因'})
  await route.fulfill({status,json:{choices:[{message:{content}}]},headers:{'access-control-allow-origin':'*'}})
 })
 const act=name=>page.locator('[data-do="'+name+'"]').first().click()
 const message=async pattern=>{
  const alert=page.locator('#connection-status')
  await alert.filter({hasText:pattern}).waitFor()
  assert(await alert.evaluate(el=>{
   const r=el.getBoundingClientRect()
   return r.bottom<=innerHeight&&r.top>=0&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===el
  }))
 }
 await page.goto(file)
 await page.click('#mode')
 await act('enable')
 await message(/地址/)
 assert(await page.locator('#url:focus').count())
 if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,'mode-'+width+'.png')})
 await page.fill('#url','https://mock.invalid/v1/chat/completions')
 await act('enable')
 await message(/模型 ID/)
 await page.fill('#model','mock')
 await page.fill('#api','fake-secret')
 await act('enable')
 await message(/授权/)
 assert.equal(calls.length,0)
 await act('probe')
 await message(/401/)
 assert.deepEqual(calls[0][0].messages,[{role:'user',content:'Reply with OK.'}])
 assert.equal(calls[0][1],'Bearer fake-secret')
 status=0
 await act('probe')
 await message(/连接失败/)
 status=200
 await act('probe')
 await page.waitForSelector('#connection-status.good')
 await page.check('#consent')
 await act('enable')
 await page.waitForSelector('#mode.model-on')
 assert.equal(calls.length,2)
 await act('practice')
 await page.fill('#answer','我们对三位同学进行了访谈，结合反馈整理了需求。')
 await act('submit')
 await page.waitForSelector('.ask h2:has-text("下一步")')
 assert.equal(calls.length,3)
 assert(!await page.evaluate(()=>JSON.stringify(localStorage).includes('fake-secret')))
 await page.reload()
 await page.waitForSelector('#mode:has-text("本地模式")')
 assert.deepEqual(errors,[])
 console.log('PASS',width,'visible errors, simulated failures, test, enable, follow-up, reload')
 await page.close()
}
async function main(){
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,headless:true})
 try{for(const [w,h] of [[1366,768],[390,844]])await run(browser,w,h)}finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
