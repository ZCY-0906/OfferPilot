// Media blobs stay in this tab. The interview state contains only a type and duration.
const practiceMedia = (() => {
  const clips = new Map()
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition
  const limit = 180
  const clock = n => [Math.floor(n / 60), n % 60].map(v => String(v).padStart(2, '0')).join(':')
  const name = video => video ? '视频' : '语音'
  const id = (session, index = session.rows.length) => session.id + ':' + index
  const release = key => {
    if (clips.has(key)) URL.revokeObjectURL(clips.get(key).url)
    clips.delete(key)
  }
  const clear = session => {
    for (const key of clips.keys()) if (!session || key.startsWith(session.id + ':')) release(key)
  }
  const player = clip => {
    const tag = clip.video ? 'video' : 'audio'
    return '<' + tag + ' playsinline controls preload="metadata" class="response-player" src="' +
      clip.url + '"></' + tag + '>'
  }
  function show(session,index,editable=false){
    const clip = clips.get(id(session,index))
    if(!clip){
      const old = session.rows[index]?.media
      return old ? '<p class="caption">本轮录有'+name(old.video)+' · '+clock(old.seconds)+'，临时回放已释放。</p>' : ''
    }
    const ext=clip.blob.type.includes('mp4')?(clip.video?'mp4':'m4a'):'webm'
    return '<div class="clip-review"><div class="between"><b>'+name(clip.video)+' · '+clock(clip.seconds)+'</b><div class="row">'+
      '<a class="link" download="OfferPilot-round-'+(index+1)+'.'+ext+'" href="'+clip.url+'">保存到设备</a>'+
      (editable?'<button data-do="discardMedia" class="ghost">移除</button>':'')+'</div></div>'+player(clip)+
      '<small>仅本页临时回放，刷新即清除。追问与反馈只分析文字。</small></div>'
  }
  function openStudio({video,session,modal,open,icon,done}){
    const title = name(video)+'回答'
    const mic = video?'摄像头和麦克风':'麦克风'
    const support = navigator.mediaDevices?.getUserMedia && window.MediaRecorder
    const body = '<p class="question-copy"></p><div id="studio"></div><div id="caption" role="status"></div>'+
      '<div id="transcript"></div><div id="studioActions"></div>'
    open(title,body)
    const $ = q=>modal.querySelector(q)
    $('.question-copy').textContent = session.now.q
    const view=$('#studio'), bar=$('#studioActions'), live=$('#caption'), txt=$('#transcript')
    const make=(text,svg,fn,kind='primary')=>{
      const b=document.createElement('button')
      b.className=kind
      b.innerHTML=(svg?icon(svg):'')+text
      b.onclick=fn
      bar.append(b)
    }
    let stream,recorder,recognizer,clip,timer,started,disposed=false,stage='idle',count=0
    let warning='',captions='',interim='',transcribe=false,recognitionClosed=true,ready
    const off=()=>{stream?.getTracks().forEach(track=>track.stop());stream=null}
    function cleanup(){
      disposed=true
      clearInterval(timer)
      clearTimeout(ready)
      if(recorder?.state==='recording')recorder.stop()
      recognizer?.abort()
      off()
      if(clip)URL.revokeObjectURL(clip.url)
      window.removeEventListener('pagehide',cleanup)
      document.removeEventListener('visibilitychange',onVisibility)
    }
    const onVisibility=()=>{
      if(!document.hidden)return
      if(stage==='recording')stop()
      else if(stage==='preview'||stage==='pending')modal.close()
    }
    modal.addEventListener('close',cleanup,{once:true})
    window.addEventListener('pagehide',cleanup,{once:true})
    document.addEventListener('visibilitychange',onVisibility)
    function idle(error=''){
      stage='idle'
      view.innerHTML='<div class="capture-welcome">'+icon(video?'Video':'Mic',30)+'<strong>'+
        (video?'先检查画面，准备好再开始':'录下回答，结束后可回听')+'</strong><span>单题最长 3 分钟，录制内容仅在当前页面保留。</span></div>'
      live.textContent=error
      txt.innerHTML=Recognition?
        '<label class="check"><input id="stt" type="checkbox">开启中文语音转文字（可选）。浏览器可能把声音发往其语音识别服务，须联网时可能失败。关闭此项仍可直接录制和提交。</label>':
        '<small>此浏览器不支持语音转文字。可直接提交录制，或补充文字获取针对性追问。</small>'
      bar.replaceChildren()
      make('返回文字',null,()=>modal.close(),'btn')
      if(support) make(video?'打开摄像头预览':'开始录音',video?'Video':'Mic',prepare)
      else live.textContent='当前环境无法录制。请用新版浏览器打开，或从本机 localhost / HTTPS 访问。'
    }
    async function prepare(){
      transcribe=!!$('#stt')?.checked
      stage='pending'
      bar.replaceChildren()
      txt.replaceChildren()
      live.textContent='等待'+mic+'权限…'
      make('取消',null,()=>modal.close(),'btn')
      try{
        stream=await navigator.mediaDevices.getUserMedia({
          audio:{echoCancellation:true,noiseSuppression:true},
          video:video?{facingMode:'user',width:{ideal:640},height:{ideal:360},frameRate:{ideal:24}}:false
        })
        if(disposed||!modal.open||document.hidden){off();return}
        stream.getTracks().forEach(t=>t.onended=()=>{
          if(stage==='recording')stop()
          else if(stage==='preview'){off();idle('设备已断开，请重新连接。')}
        })
        stage='preview'
        live.textContent=''
        view.innerHTML='<div class="studio-frame">'+(video?'<video id="lens" muted autoplay playsinline></video>':
          '<div class="mic-mark">'+icon('Mic',33)+'</div>')+'<div id="meter">预览中 · 未录制</div></div>'
        if(video){
          $('#lens').srcObject=stream
          bar.replaceChildren()
          make('关闭预览',null,()=>modal.close(),'btn')
          make('开始录像','Circle',record)
        }else record()
      }catch(e){
        off()
        if(!disposed)idle(e.name==='NotAllowedError'?'未获'+mic+'权限。可在浏览器中允许后重试，或返回文字回答。':
          '无法打开'+mic+'，请检查设备连接或是否被占用。')
      }
    }
    function listen(){
      recognitionClosed=false
      try{
        const speech=recognizer=new Recognition()
        speech.lang='zh-CN'
        speech.interimResults=true
        speech.continuous=true
        speech.onresult=e=>{
          if(disposed||!['recording','stopping'].includes(stage))return
          captions='';interim=''
          for(let i=0;i<e.results.length;i++){
            const r=e.results[i]
            if(r.isFinal)captions+=r[0].transcript
            else interim+=r[0].transcript
          }
          txt.textContent=captions+interim
        }
        speech.onerror=()=>{if(!disposed)live.textContent=warning='转写中断，请核对文字。录制可以继续。'}
        speech.onend=()=>{
          recognitionClosed=true
          if(disposed)return
          if(stage==='recording')live.textContent=warning='转写已暂停。仍在录制，结束后可补充文字。'
          if(stage==='stopping'&&clip)review()
        }
        speech.start()
      }catch{recognitionClosed=true;live.textContent=warning='语音识别不可用，录制可以继续。'}
    }
    function record(){
      const chunks=[]
      warning=captions=interim=''
      count=0
      try{
        const settings=video?{videoBitsPerSecond:950000,audioBitsPerSecond:64000}:{audioBitsPerSecond:64000}
        const types=video?['video/webm;codecs=vp8,opus','video/webm','video/mp4']:['audio/webm;codecs=opus','audio/mp4']
        const mime=types.find(t=>MediaRecorder.isTypeSupported?.(t))
        if(mime)settings.mimeType=mime
        const rec=recorder=new MediaRecorder(stream,settings)
        rec.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data)}
        rec.onerror=()=>{warning='录制出现异常，请检查回放。';stop()}
        rec.onstop=()=>{
          if(disposed)return
          off()
          clearInterval(timer)
          if(stage==='recording'){stage='stopping';recognizer?.stop()}
          if(!chunks.length){idle('没收到录制内容，请重新录制。');return}
          const blob=new Blob(chunks,{type:rec.mimeType||chunks[0].type})
          clip={video,blob,url:URL.createObjectURL(blob),seconds:Math.max(1,count)}
          if(!transcribe||recognitionClosed)review()
          else ready=setTimeout(review,1600)
        }
        rec.start(1000)
        stage='recording'
        started=Date.now()
        const ticker=$('#meter')
        ticker.className='recording'
        let stopButton
        const tick=()=>{
          count=Math.floor((Date.now()-started)/1000)
          ticker.textContent='录制中　'+clock(count)+' / 03:00'
          if(stopButton&&count>=1)stopButton.disabled=false
          if(count>=limit)stop()
        }
        tick()
        timer=setInterval(tick,250)
        bar.replaceChildren()
        make('放弃本次',null,()=>modal.close(),'btn')
        make('结束录制','Square',stop,'primary stop-record')
        stopButton=bar.lastElementChild
        stopButton.disabled=true
        if(transcribe)listen()
      }catch{off();idle('浏览器不支持此录制格式，可以换浏览器重试。')}
    }
    function stop(){
      if(stage!=='recording')return
      stage='stopping'
      count=Math.max(1,Math.round((Date.now()-started)/1000))
      clearInterval(timer)
      bar.replaceChildren()
      live.textContent='正在准备回放…'
      if(recorder.state==='recording'){
        recorder.requestData()
        recorder.stop()
      }
      recognizer?.stop()
      // Let the encoder flush before releasing tracks. Never leave a device on indefinitely.
      const ending=stream
      setTimeout(()=>ending?.getTracks().forEach(t=>t.stop()),1200)
    }
    function review(){
      if(disposed||stage==='review')return
      stage='review'
      clearTimeout(ready)
      if(!recognitionClosed)recognizer?.abort()
      view.innerHTML=player(clip)
      const spoken=(captions+interim).trim()
      live.textContent=transcribe&&!spoken?'没有识别出文字。可直接使用录制，也可补充回答。':
        warning||'已关闭设备。可先回放，再核对回答。'
      txt.innerHTML='<label>回答文字（可选，可编辑）<textarea id="spoken" rows="3" maxlength="2400" placeholder="没有文字时，保留回放并按本地题库继续练习。"></textarea></label>'
      const draft=[session.draft.trim(),spoken].filter(Boolean).join('\n')
      $('#spoken').value=draft.slice(0,2400)
      if(draft.length>2400)live.textContent='文字超过上限，已保留前 2400 字，请核对。'
      bar.replaceChildren()
      make('重录','RotateCcw',()=>{
        URL.revokeObjectURL(clip.url);clip=null;recognizer=null;idle()
      },'btn')
      make('使用这段'+name(video),'Check',()=>{
        const key=id(session)
        release(key)
        clips.set(key,clip)
        clip=null
        session.draft=$('#spoken').value
        modal.close()
        done()
      })
    }
    idle()
  }
  return {openStudio,show,clear,discard:s=>release(id(s)),current:s=>clips.get(id(s))}
})()
