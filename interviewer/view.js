const $=id=>document.getElementById(id)
const scores=new Map(samples.map(t=>[t.id,evaluate(t)]))
const rejected=['AI01','AI02','DP10']
let current=samples[0],visible=samples,decision='',result
const records=[]
function changed(t){
 const {before,after}=scores.get(t.id)
 return before.q!==after.q
}
function list(){
 const k=$('filter').value
 visible=samples.filter(t=>k==='all'||(k==='bad'?rejected.includes(t.id):k==='changed'?changed(t):t.id.startsWith(k)))
 if(!visible.includes(current))current=visible[0]
 $('list').replaceChildren(...visible.map(t=>{
   const b=document.createElement('button')
   b.textContent=t.id+'　'+t.c.resume.split('「')[1].split('」')[0]+(records.some(r=>r.id===t.id&&r.fixed)?' ✓':'')
   b.setAttribute('aria-current',String(t===current))
   b.onclick=()=>{current=t;selectCase()}
   return b
 }))
}
function choose(v){
 decision=v
 $('editor').hidden=v!=='改写采用'
 $('reason').hidden=!v||v==='直接采用'
 $('save').disabled=!v
 for(const b of $('decide').children)b.setAttribute('aria-pressed',String(b.textContent===v))
 $('msg').textContent=v?'尚未保存':''
 $('result').hidden=true
}
function show(){
 choose('')
 const a=$('answer').value.trim(),fixed=a===current.a
 result=a?evaluate({...current,a}):null
 $('edit').value=result?.after.q||''
 $('note').value=''
 $('now').textContent=result?.after.q||'请补充模拟回答'
 $('old').textContent=result?.before.q||'等待输入'
 $('why').textContent=result?.after.why||''
 $('oldWhy').textContent=result?.before.why||''
 $('mode').textContent=fixed?'固定样本 · 可直接编辑':'自定义输入 · 不计入固定样本'
 $('status').textContent=!a?'等待输入':result.after.q===result.before.q?'问法相同':'问法已变更'
 $('alert').textContent=fixed&&rejected.includes(current.id)?'1.2 中三位 AI 评审均退回此题。1.3 尚待独立评审。':''
 $('count').textContent='固定样本已评 '+new Set(records.filter(r=>r.fixed).map(r=>r.id)).size+' / 30'
 const prior=records.findLast(r=>r.id===current.id&&r.answer===a)
 if(prior)$('msg').textContent='上次保存 · '+prior.decision
 for(const b of $('decide').children)b.disabled=!a
}
function selectCase(){
 list()
 const {id,c,rows,q,a}=current
 $('title').textContent=id+' · '+c.role+'　'+c.resume
 $('job').textContent=c.jd
 $('prior').textContent=rows.map(x=>'前文　'+x.q+'　'+x.a).join('\n')
 $('prompt').textContent=q
 $('answer').value=a
 show()
}
$('filter').onchange=selectCase
$('answer').oninput=show
$('restore').onclick=selectCase
$('next').onclick=()=>{
 current=visible[(visible.indexOf(current)+1)%visible.length]
 selectCase()
 $('list').querySelector('[aria-current=true]').scrollIntoView({block:'nearest',inline:'nearest'})
 window.scrollTo(0,0)
}
for(const b of $('decide').children)b.onclick=()=>choose(b.textContent)
$('save').onclick=()=>{
 if(!decision||!result)return
 const note=$('note').value.trim(),edit=$('edit').value.trim(),a=$('answer').value.trim()
 if(decision!=='直接采用'&&!note){$('msg').textContent='请说明原因。尚未保存。';return}
 if(decision==='改写采用'&&(!edit||edit===result.after.q)){$('msg').textContent='请修改问法。尚未保存。';return}
 records.push({time:new Date().toISOString(),id:current.id,fixed:a===current.a,answer:a,previous:result.before.q,
   proposal:result.after.q,decision,reason:decision==='直接采用'?null:note,
   question:decision==='退回'?null:decision==='直接采用'?result.after.q:edit})
 list();show()
}
$('export').onclick=()=>{
 $('json').value=JSON.stringify({version:'interviewer-1.3',records,latest:records.filter((r,i)=>records.findLastIndex(t=>t.id===r.id&&t.answer===r.answer)===i)},null,2)
 $('result').hidden=false;$('json').select()
}
selectCase()
