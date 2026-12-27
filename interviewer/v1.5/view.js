const $=id=>document.getElementById(id)
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const art={
 text:'M5 4h14v16H5z M9 8h6M9 12h6M9 16h4',chart:'M4 19V9M10 19V4M16 19v-7M2 20h20',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',plus:'M12 4v16M4 12h16',arrow:'M4 12h16m-6-6 6 6-6 6',
 swap:'M4 7h16l-4-4M20 17H4l4 4',edit:'m4 16 12-12 4 4L8 20H4zM14 6l4 4',
 spark:'M10 3l2.3 6.6L19 12l-6.7 2.4L10 21l-2.4-6.6L1 12l6.6-2.4zM19 2v5M16.5 4.5h5',
 copy:'M9 9h11v12H9zM5 15H3V3h11v2'}
const icon=k=>'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+art[k]+'"/></svg>'
document.querySelectorAll('[data-icon]').forEach(x=>x.innerHTML=icon(x.dataset.icon))
let s,tab='review',timer
function toast(text){
 clearTimeout(timer);$('notice').textContent=text
 timer=setTimeout(()=>$('notice').textContent='',3200)
}
function start(t,kind){
 const rows=parse(t.text)
 s={role:t.role,project:t.project,rows,kind,items:identify(rows),skip:[],summary:'',custom:{}}
 tab='review';draw()
}
function asText(){return s.rows.map(r=>(r.candidate?'候选人：':'面试官：')+r.text).join('\n')}
function pill(level){return '<span class="pill l'+level+'">'+labels[level]+'</span>'}
function gaps(){return s.items.map((t,i)=>i).filter(i=>s.items[i].level<2).sort((a,b)=>Number(s.items[b].revised)-Number(s.items[a].revised)||s.items[b].level-s.items[a].level)}
function locate(i){
 if(i<0){toast('暂无关联原话，可通过编辑按钮手动补充。');return}
 if(tab!=='review'){tab='review';draw()}
 const node=$('line'+i)
 document.querySelectorAll('.entry').forEach(el=>el.classList.toggle('active',el===node))
 node.scrollIntoView({block:'nearest',inline:'nearest'})
}
function renderLines(){
 $('lineCount').textContent=s.rows.length+' 段'
 $('timeline').innerHTML=s.rows.map((r,i)=>{
  const tags=s.items.flatMap((t,d)=>t.source===i?['<span class="tag">'+dims[d]+'</span>']:[])
  return '<div id="line'+i+'" class="entry '+(r.candidate?'candidate':'')+'" '+(r.candidate?'tabindex="0" role="button" data-assign="'+i+'"':'')+'><div class="avatar">'+(r.candidate?'候':'面')+'</div><div><div class="speaker">'+(r.candidate?'候选人':'面试官')+'<small>'+lineNo(i)+'</small></div><p>'+esc(r.text)+'</p>'+(tags.length?'<div class="tags">'+tags.join('')+'</div>':'')+'</div></div>'
 }).join('')
 document.querySelectorAll('[data-assign]').forEach(b=>{
  b.onclick=()=>assign(+b.dataset.assign)
  b.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();b.click()}}
 })
}
function renderQuestion(){
 const d=gaps().find(i=>!s.skip.includes(i)),p=$('suggestion')
 if(d===undefined){
  p.innerHTML='<h2>'+icon('spark')+'追问建议</h2><p>'+(gaps().length?'本轮建议已略过':'五项都有可回看的原话')+'</p><small>请在纪要中核对每项记录。</small><div class="tools"><button id="resume">'+(gaps().length?'重新查看建议':'复核纪要')+'</button></div>'
  $('resume').onclick=()=>{if(gaps().length){s.skip=[];renderQuestion()}else $('minutes').click()}
  return
 }
 const t=s.items[d],question=s.custom[d]||followup(s,d)
 p.innerHTML='<div class="row"><h2>'+icon('spark')+'建议追问</h2><span class="tag">'+dims[d]+'</span></div><p>'+esc(question)+'</p><small>'+(t.source<0?'当前回答还没有覆盖这一项。':'依据 '+lineNo(t.source)+' · '+esc(t.quote.slice(0,48))+(t.quote.length>48?'…':''))+'</small><div class="tools"><button class="primary" id="use">采用并记录</button><button id="editQ">改写</button><button class="link" id="copy">'+icon('copy')+'复制</button><button class="link skip" id="skip">略过 '+icon('arrow')+'</button></div>'
 $('use').onclick=()=>append(question)
 $('editQ').onclick=()=>openForm('改写追问','<label for="newQ">建议追问</label><textarea id="newQ" rows="4" maxlength="1000" required>'+esc(question)+'</textarea>','应用改写',()=>{
   s.custom[d]=required('newQ');renderQuestion()
 })
 $('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(question);toast('已复制追问。')}
  catch{openForm('复制追问','<textarea id="manual" rows="4" readonly>'+esc(question)+'</textarea><small>按 Ctrl+C 复制。</small>','完成',()=>{});$('manual').select()}
 }
 $('skip').onclick=()=>{s.skip.push(d);renderQuestion()}
}
function renderNotes(){
 const {used,reviewed}=statusOf(s)
 $('notes').innerHTML='<section class="panel summary"><div class="row"><h2>'+icon('text')+'面试纪要 · '+(reviewed===5?'已逐项复核':'草稿')+'</h2><small>有依据 '+used+'/5　已复核 '+reviewed+'/5</small></div><small>逐项核对原话和状态，可将自动归类改为待核实或未提及。复核仅表示你已检查该记录。</small></section><div class="notesGrid"><div>'+s.items.map((t,i)=>'<section class="panel noteCard"><div class="row"><h2>'+dims[i]+pill(t.level)+'</h2><button class="link" data-edit="'+i+'">'+icon('edit')+'编辑依据</button></div>'+
 (t.source<0?'<p class="muted">尚无可引用的回答。</p>':'<blockquote>'+esc(t.quote)+'</blockquote><button class="link" data-source="'+t.source+'">查看 '+lineNo(t.source)+' 原话 '+icon('arrow')+'</button>')+
 (t.revised?'<p class="muted">候选人已更正，请核对最新说法。</p>':'')+
 (t.savedSource>=0?'<button class="link" data-source="'+t.savedSource+'">查看此前人工引用 '+lineNo(t.savedSource)+'</button>':'')+
 (t.note?'<p>面试官备注　'+esc(t.note)+'</p>':'')+'<div class="row divider"><small class="'+(t.confirmed?'confirmed':'')+'">'+(t.confirmed?'✓ 已复核':'等待人工复核')+'</small><button data-confirm="'+i+'">'+(t.confirmed?'取消复核':'确认记录')+'</button></div></section>').join('')+'</div>'+
 '<aside class="panel summary"><h2>需要补充的证据</h2>'+(gaps().map(i=>'<button class="link" data-gap="'+i+'">'+dims[i]+' · '+esc(s.custom[i]||followup(s,i))+'</button>').join('')||'<small>各项已有候选人自述。</small>')+
 '<label for="summary">面试官补充</label><textarea id="summary" placeholder="记录待确认的细节或下一轮安排" rows="5" maxlength="4000">'+esc(s.summary)+'</textarea><small>备注与原话分开导出。</small></aside></div>'
 $('summary').oninput=()=>{s.summary=$('summary').value}
 document.querySelectorAll('[data-gap]').forEach(b=>b.onclick=()=>{const d=+b.dataset.gap;append(s.custom[d]||followup(s,d))})
 document.querySelectorAll('[data-confirm]').forEach(b=>b.onclick=()=>{
  const t=s.items[+b.dataset.confirm];t.confirmed=!t.confirmed;draw()
 })
}
function draw(){
 const y=$('timeline').scrollTop
 for(const v of ['review','minutes']){
  $(v).classList.toggle('on',v===tab);$(v).setAttribute('aria-pressed',String(v===tab))
 }
 $('work').hidden=tab!=='review';$('notes').hidden=tab==='review'
 $('kind').textContent=s.kind
 $('role').textContent=s.role;$('project').textContent=s.project
 $('notes').innerHTML=''
 if(tab==='review'){
  const {used,reviewed}=statusOf(s)
  $('count').textContent=used
  $('progress').textContent='纪要复核 '+reviewed+'/5 · 点击维度查看原话'
  $('bars').innerHTML=s.items.map(t=>'<i class="l'+t.level+'"></i>').join('')
  $('dimensions').innerHTML=s.items.map((t,i)=>'<div class="dim"><button class="locate" data-source="'+t.source+'">'+dims[i]+' <small>'+(t.source>=0?lineNo(t.source):'')+'</small></button>'+pill(t.level)+'<button class="icon" aria-label="编辑'+dims[i]+'" data-edit="'+i+'">'+icon('edit')+'</button></div>').join('')
  renderLines();renderQuestion();$('timeline').scrollTop=y
 }else renderNotes()
 document.querySelectorAll('[data-source]').forEach(b=>b.onclick=()=>locate(+b.dataset.source))
 document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>edit(+b.dataset.edit))
}
function openForm(title,html,action,save){
 $('modalTitle').textContent=title;$('fields').innerHTML=html;$('error').textContent=''
 $('submit').textContent=action;$('submit').hidden=!action
 $('form').onsubmit=e=>{
  e.preventDefault()
  try{save();$('modal').close()}catch(err){$('error').textContent=err.message}
 }
 if(!$('modal').open)$('modal').showModal()
}
function required(id){
 const val=$(id).value.trim()
 if(!val)throw Error('请填写完整内容。')
 return val
}
function assign(line){
 openForm('关联候选人原话','<p class="evidence">'+esc(s.rows[line].text)+'</p><label for="choose">要关联的维度</label><select id="choose">'+dims.map((x,i)=>'<option value="'+i+'">'+x+'</option>').join('')+'</select>','下一步',()=>{
  const d=+$('choose').value
  queueMicrotask(()=>edit(d,line))
 })
}
function edit(d,line){
 const t=s.items[d],orig=line??t.source
 const options=s.rows.flatMap((r,i)=>r.candidate?['<option value="'+i+'" '+(i===orig?'selected':'')+'>'+esc(lineNo(i)+' · '+r.text.slice(0,34))+'</option>']:[])
 openForm('复核 · '+dims[d],'<label for="source">引用候选人回答</label><select id="source"><option value="-1">不引用</option>'+options.join('')+'</select><p class="evidence" id="excerpt"></p><label for="level">覆盖状态</label><select id="level">'+labels.map((x,i)=>'<option value="'+i+'" '+(i===(line===undefined?t.level:1)?'selected':'')+'>'+x+'</option>').join('')+'</select><label for="note">面试官备注</label><textarea id="note" maxlength="1600" rows="3">'+esc(t.note)+'</textarea><small>修改只影响当前维度。保存后该项需要重新确认。</small>','保存记录',()=>{
  const level=+$('level').value,source=+$('source').value
  if(level&&source<0)throw Error('请关联一段候选人原话，或选择未提及。')
  Object.assign(t,{source:level?source:-1,quote:level?$('excerpt').textContent:'',level,note:$('note').value.trim(),manual:true,confirmed:false,revised:false,savedSource:-1})
  s.skip=s.skip.filter(x=>x!==d);delete s.custom[d];draw()
 })
 const preview=()=>{
  const i=+$('source').value
  $('excerpt').textContent=i<0?'尚未关联':(i===t.source&&line===undefined?t.quote:s.rows[i].text)
 }
 $('source').onchange=()=>{preview();$('level').value=+$('source').value<0?'0':'1'}
 $('level').onchange=()=>{if(!$('level').selectedIndex){$('source').value='-1';preview()}}
 preview()
}
function append(q=''){
 openForm('补充问答','<label for="question">面试官提问</label><textarea id="question" required maxlength="1000" rows="3">'+esc(q)+'</textarea><label for="answer">候选人回答</label><textarea id="answer" required maxlength="4000" rows="5" placeholder="记录候选人的实际回答"></textarea><small>仅在保存后更新证据。人工备注会保留。遇到更正时优先引用新回答，旧引用可在纪要中查看。</small>','保存问答',()=>{
  const add=[{candidate:false,text:required('question').replace(/\s*\n\s*/g,' ')},{candidate:true,text:required('answer').replace(/\s*\n\s*/g,' ')}]
  if(s.rows.length+2>250||asText().length+add[0].text.length+add[1].text.length+11>30000)throw Error('本场已达上限，请先导出。')
  s.rows.push(...add)
  const found=identify(s.rows)
  let flagged=false
  s.items=found.map((t,d)=>{
   const prev=s.items[d]
   if(!t.hits.some(h=>h.i===s.rows.length-1))return prev
   delete s.custom[d]
   if(t.revised&&t.source===s.rows.length-1){
    return {...t,note:prev.note,savedSource:prev.manual?prev.source:prev.savedSource}
   }
   if(prev.manual){flagged=true;return {...prev,hits:t.hits,confirmed:false}}
   return {...t,note:prev.note}
  })
  tab='review';s.skip=[];draw();locate(s.rows.length-1)
  toast(flagged?'已保留人工指定的依据，请检查新增回答。':'问答已加入，证据清单已更新。')
 })
}
function importText(editing){
 openForm(editing?'编辑全文':'导入逐字稿','<div class="split"><div><label for="job">岗位</label><input id="job" required maxlength="48" placeholder="如 数据产品实习生" value="'+(editing?esc(s.role):'')+'"></div><div><label for="name">项目名称</label><input id="name" required maxlength="46" placeholder="如 履约看板" value="'+(editing?esc(s.project):'')+'"></div></div><label for="file">本地 TXT 文件（选填）</label><input id="file" type="file" accept=".txt,text/plain"><label for="raw">逐字稿</label><textarea id="raw" rows="9" required placeholder="面试官：能讲讲你的个人贡献吗？&#10;候选人：我负责梳理指标口径。">'+(editing?esc(asText()):'')+'</textarea><small>每位说话人另起一行，支持面试官 / 候选人、问 / 答、Q / A。请使用已获授权、去标识的材料。</small><small>重新分析会替换当前会话并清除复核、改写和备注。如需保留，请先导出。</small>','替换并分析',()=>{
   start({role:required('job'),project:required('name'),text:required('raw')},'本地逐字稿')
   $('timeline').scrollTop=0;window.scrollTo(0,0)
 })
 const file=$('file'),raw=$('raw')
 file.onchange=async()=>{
  const f=file.files[0];if(!f)return
  $('error').textContent=''
  if(f.size>200000||!f.name.toLowerCase().endsWith('.txt')){$('error').textContent='请选择 200 KB 以内的 UTF-8 TXT。';return}
  $('submit').disabled=true
  try{raw.value=await f.text()}catch{$('error').textContent='未能读取，请粘贴文字。'}
  finally{$('submit').disabled=false}
 }
}
function exportNote(){
 const snapshot=draft(s)
 openForm('导出纪要','<small>仅包含已关联的证据、待核实问题及人工备注。请在分享前检查内容。</small><textarea id="output" readonly rows="13" aria-label="纪要预览">'+esc(snapshot)+'</textarea><div class="row"><button id="copyNote" type="button">复制全文</button><button class="primary" id="download" type="button">下载 TXT</button></div><small id="saveMsg"></small>','',()=>{})
 $('copyNote').onclick=async()=>{
  $('output').select()
  try{await navigator.clipboard.writeText(snapshot);$('saveMsg').textContent='已复制。'}
  catch{$('saveMsg').textContent='已选中全文，请按 Ctrl+C 复制。'}
 }
 $('download').onclick=()=>{
  const a=document.createElement('a')
  a.download='OfferPilot-纪要-'+Date.now()+'.txt'
  a.href=URL.createObjectURL(new Blob(['\ufeff'+snapshot],{type:'text/plain;charset=utf-8'}))
  $('fields').append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
  $('saveMsg').textContent='已请求下载，请查看下载目录。若受限，请使用复制全文。'
 }
}
$('modal').onclose=()=>{if(!$('modal').open){$('fields').replaceChildren();$('submit').disabled=false}}
$('cancel').onclick=$('close').onclick=()=>$('modal').close()
$('review').onclick=()=>{tab='review';draw()}
$('minutes').onclick=$('openNotes').onclick=()=>{tab='minutes';draw();window.scrollTo(0,0)}
$('examples').onclick=()=>{
 openForm('选择模拟案例','<small>切换将清空当前会话。请先导出需要保留的纪要。</small>'+examples.map((t,i)=>'<button type="button" class="example" data-ex="'+i+'"><b>'+t.role+' · '+t.project+'</b><small>'+['团队成果和个人贡献','计划中的验收动作','尚未实施的建议','个人分工、口语计数和跨项目更正'][i]+'</small></button>').join(''),'',()=>{})
 document.querySelectorAll('[data-ex]').forEach(b=>b.onclick=()=>{start(examples[+b.dataset.ex],'模拟案例');$('modal').close();$('timeline').scrollTop=0})
}
$('change').onclick=()=>importText(true)
$('import').onclick=()=>importText(false)
$('append').onclick=()=>append()
$('export').onclick=exportNote
start(examples[0],'模拟案例')
