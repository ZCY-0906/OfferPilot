// Run against synthetic devices. No personal camera, microphone or API keys required.
const {chromium} = require('playwright')
const {pathToFileURL} = require('node:url')
const path = require('node:path')
const assert = require('node:assert/strict')

async function main(){
  const browser = await chromium.launch({
    executablePath:process.env.CHROME_BIN || undefined, headless:true,
    args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--disable-accelerated-video-encode']
  })
  try{
    const url=pathToFileURL(path.resolve(__dirname,process.argv[2]||'../index.html')).href
    const page=await browser.newPage({viewport:{width:1376,height:945},locale:'zh-CN'})
    const errors=[],outbound=[]
    page.setDefaultTimeout(6000)
    page.on('pageerror',e=>{errors.push(e);console.error(e)})
    page.on('request',r=>{if(/^https?:/.test(r.url()))outbound.push(r.url())})
    await page.addInitScript(()=>{
      window.tracks=[]
      const get=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
      navigator.mediaDevices.getUserMedia=async constraints=>{
        if(window.deny)throw new DOMException('Not allowed','NotAllowedError')
        let stream=await get(constraints)
        window.tracks.push(...stream.getTracks())
        return stream
      }
      window.SpeechRecognition=class{
        start(){
          window.sttCalls=(window.sttCalls||0)+1
          if(window.sttFail){this.onerror();this.onend();return}
          this.onresult({results:[{0:{transcript:'我整理了报名反馈。'},isFinal:true}]})
        }
        stop(){this.onend()}
        abort(){this.onend()}
      }
    })
    // Simulate a user downloading only the entry point, without a sibling src folder.
    await page.route('file://**/src/**', route => route.abort())
    await page.goto(url)
    await page.waitForSelector('#answer')
    assert.equal(await page.locator('link[rel=stylesheet],script[src]').count(),0)
    assert.equal(await page.locator('header').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 255, 255)')
    const shot=async n=>{
      if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,n+'.png'),fullPage:true})
    }
    const act=name=>page.locator('[data-do="'+name+'"]').first().click()
    const button=name=>page.locator('#studioActions').getByRole('button',{name}).click()
    const closed=()=>page.waitForFunction(()=>window.tracks.every(t=>t.readyState==='ended'))
    const record=async video=>{
      await button(video?'打开摄像头预览':'开始录音')
      if(video){
        await page.waitForFunction(()=>document.querySelector('#lens')?.videoWidth>0,null,{timeout:12000}).catch(async err=>{
          console.log(await page.innerText('dialog'),await page.evaluate(()=>window.tracks.map(t=>[t.kind,t.readyState,t.muted])))
          throw err
        })
        await button('开始录像')
      }
      await page.waitForSelector('#meter.recording')
      await page.waitForTimeout(video?3600:1300)
      await button('结束录制')
      await page.waitForSelector('#spoken',{timeout:12000}).catch(async err=>{console.log(await page.innerText('dialog'));throw err})
      await closed()
      const src=await page.locator('#studio .response-player').getAttribute('src')
      assert.match(src,/^blob:/)
      assert(await page.evaluate(async u=>(await (await fetch(u)).blob()).size>500,src))
      await page.waitForFunction(()=>document.querySelector('#studio .response-player').readyState>=1)
    }
    await shot('preview')
    assert.equal(await page.evaluate(()=>window.tracks.length),0)
    await act('audio')
    await record(false)
    assert.equal(await page.evaluate(()=>window.sttCalls||0),0)
    await button('使用这段语音')
    await act('submit')
    assert.match(await page.innerText('.track'),/已回答/)
    await act('video')
    await page.check('#stt')
    await record(true)
    assert.equal(await page.inputValue('#spoken'),'我整理了报名反馈。')
    await page.fill('#spoken','我们收集了 35 条意见。')
    await button('使用这段视频')
    await act('submit')
    console.log('PASS: audio-only, camera, local replay, transcript editing, device release')
    await page.fill('#answer','我只记得复盘中有 21 条意见。')
    await act('submit')
    assert.match(await page.innerText('.ask h2'),/35条/)
    await page.evaluate(()=>window.deny=true)
    await act('video')
    await button('打开摄像头预览')
    await page.waitForSelector('#caption:has-text("权限")')
    await act('close')
    await page.evaluate(()=>{window.deny=false;window.sttFail=true})
    await act('audio');await page.check('#stt');await record(false)
    assert.equal(await page.inputValue('#spoken'),'')
    await button('重录')
    await button('开始录音')
    await page.waitForSelector('#meter.recording')
    await page.keyboard.press('Escape')
    await closed()
    await act('skip')
    await page.fill('#answer','我会先核对表里每一行是否对应一位同学。')
    await act('submit')
    assert.equal(await page.locator('.review .response-player').count(),2)
    assert.match(await page.innerText('.grid aside'),/已回答 4/)
    assert(!/blob:|base64/.test(await page.evaluate(()=>JSON.stringify(localStorage))))
    await page.reload();await act('history');await act('report:0')
    assert.equal(await page.locator('.response-player').count(),0)
    assert.match(await page.innerText('.review'),/已释放/)
    await act('export');assert.match(await page.inputValue('#reportText'),/语音回答/);await act('close')
    await act('retry')
    await page.setViewportSize({width:390,height:844})
    await act('video')
    await shot('mobile')
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=390))
    await button('打开摄像头预览')
    await page.waitForSelector('#lens')
    await act('close');await closed()
    assert.deepEqual(outbound,[])
    assert.deepEqual(errors,[])
    console.log('PASS: permissions, transcription failure, cancel, text follow-up, recap, reload, mobile')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
