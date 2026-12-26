// From this directory: node summarize.cjs
const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict')
const read=name=>fs.readFileSync(require('node:path').join(__dirname,name),'utf8').replace(/\r\n/g,'\n').trim()
const {items,packs,batch}=JSON.parse(read('key.json')),spec=JSON.parse(read('protocol.json'))
const models=['ChatGPT','Gemini','DeepSeek']
assert.equal(batch,spec.batch)
const replies=packs.map(({id,order,sha256},i)=>{
 const packet=read(id+'.txt')
 assert.equal(crypto.createHash('sha256').update(packet).digest('hex'),sha256)
 assert.equal(new Set(order.map(t=>t.id)).size,60)
 const lines=read(id+'-'+models[i]+'.txt').split('\n')
 assert.equal(lines.length,60)
 const compact=lines.map(s=>s.split(' ').slice(1,4).join('')+' '+s.split(' ').slice(4).join(' ')).join('\n')
 assert.equal([...compact].reduce((r,c)=>(r*31+c.charCodeAt(0))>>>0,0),[2692216472,2581098542,2330790207][i])
 return lines.map((l,j)=>{
 const [n,a,b,p,...why]=l.split(' '),{key,id,flip,same}=order[j],x=items.find(t=>t.id===id)
 assert.equal(n,key);assert.equal(key,String(j+1).padStart(2,'0'));assert.equal(same,x.before.q===x.after.q)
 assert(/^[123]{4}$/.test(a)&&why.length)
 assert(same?b==='-'&&p==='0':/^[123]{4}$/.test(b)&&/^[1-4]$/.test(p))
 const line=packet.split('\n')[j+4],questions=[x.before.q,x.after.q]
 assert(line.includes(x.a)&&line.endsWith('①'+questions[flip]+(same?'':' ②'+questions[1-flip])))
 return {id,model:models[i],key,flip,note:why.join(' '),old:flip?b:a,cur:flip||same?a:b,vote:flip&&+p<3?3-p:+p}
 })
})
const rows=items.map((x,i)=>{
 const {before,after,...t}=x
 assert.deepEqual(t,spec.cases[i])
 return {...x,same:before.q===after.q,ratings:replies.map(a=>a.find(y=>y.id===x.id))}
})
function stats(rs){
 function tally(k){return [0,1,2,3,4,5].map(i=>rs.filter(r=>+r[k][Math.min(i,3)]===(i<4?1:i-2)).length)}
 return {n:rs.length,old:tally('old'),cur:tally('cur'),pref:[1,2,3,4].map(i=>rs.filter(r=>r.vote===i).length)}
}
const all=rows.flatMap(x=>x.ratings),pair=rows.filter(x=>!x.same),changed=pair.flatMap(x=>x.ratings)
const total=stats(all),diff=stats(changed)
const perModel=models.map((m,i)=>stats(replies[i]))
const groups=['AI','UX','DP','错配','多轮','边界']
const perGroup=groups.map(g=>stats(rows.filter(t=>t.group===g).flatMap(t=>t.ratings)))
assert.deepEqual(total.cur,[176,174,173,164,14,2])
assert.deepEqual(total.old,[128,159,142,114,30,36])
assert.deepEqual(total.pref,[5,70,12,0])
const report={batch,total,diff,perModel,perGroup,rows}
fs.writeFileSync(require('node:path').join(__dirname,'results.json'),JSON.stringify(report,null,2)+'\n')
console.log(total,diff,perGroup)
const pct=(x,n)=>(100*x/n).toFixed(1)+'%',metric=(x,n)=>x+'/'+n+'　'+pct(x,n)
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const table=(head,rs)=>'<div class="scroll"><table><thead><tr>'+head.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rs.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
const names=['有事实依据','符合岗位','预期获得新信息','直接采用','改写后采用','退回']
function metrics(s,show=false){
 return table(['判断','V1.2','V1.3','变化（百分点）',...(show?['目标']:[])],names.map((t,i)=>{
 const d=100*(s.cur[i]-s.old[i])/s.n,goal=spec.targets[i],ok=i===5?s.cur[i]*100<=goal*s.n:s.cur[i]*100>=goal*s.n
 return [t,metric(s.old[i],s.n),metric(s.cur[i],s.n),(d>0?'+':'')+d.toFixed(1),...(show?[goal?'<b class="'+(ok?'pass':'warn')+'">'+(i===5?'≤':'≥')+goal+'% · '+(ok?'达标':'未达标')+'</b>':'观察项']:[])]
 }))
}
const breakdown=(name,labels,sets)=>table([name,'1.2 直接采用','1.3 直接采用','选 1.2','选 1.3','平局','均退回'],sets.map((s,i)=>[labels[i],metric(s.old[3],s.n),metric(s.cur[3],s.n),...s.pref]))
const prefs=['同问法','1.2','1.3','平局','均退回']
const showScore=s=>[...s.slice(0,3)].map(k=>['','是','否','存疑'][+k]).join(' / ')+' · '+['','采用','改写','退回'][+s[3]]
function card(t){
 const votes=t.ratings.map(x=>x.vote),n=votes.filter(v=>v===2).length
 const label=t.same?'两版相同':n===3?'一致选 1.3':n===2?'多数选 1.3':'三方分歧'
 const tags=['全部',...(!t.same?['不同问法']:['相同问法']),...(new Set(votes).size>1?['偏好分歧']:[]),...(t.ratings.some(r=>r.cur[3]!=='1')?['新版有改写或退回']:[]),...(t.after.q.includes('哪条原始记录')?['通用证据追问']:[]),...(['S25','S35','S36','S47','S51'].includes(t.id)?['建议复核']:[])]
 return '<details data-tags="'+tags.join('|')+'"><summary>'+t.id+'　'+esc(t.c.resume.split('「')[1].split('」')[0])+' · '+label+'</summary><p>'+t.c.role+'　'+t.c.jd+'</p>'+t.rows.map(y=>'<p>前文　'+esc(y.q)+'　'+esc(y.a)+'</p>').join('')+'<b>'+esc(t.q)+'</b><blockquote>'+esc(t.a)+'</blockquote><p><b>'+(t.same?'两版':'1.2')+'　</b>'+esc(t.before.q)+'</p>'+(t.same?'':'<p><b>1.3　</b>'+esc(t.after.q)+'</p>')+table(['评审与题号','偏好','1.2 评分','1.3 评分'],t.ratings.map(r=>[r.model+' '+r.key,prefs[r.vote],showScore(r.old),showScore(r.cur)]))+t.ratings.map(x=>'<p><b>'+x.model+'</b>　<small>'+(t.same?'仅一问':x.flip?'① 1.3　② 1.2':'① 1.2　② 1.3')+'</small>　'+esc(x.note)+'</p>').join('')+'</details>'
}
const html=read('layout.html').replace('<!--totals-->',metrics(total,true)).replace('<!--changed-->',metrics(diff)).replace('<!--models-->',breakdown('网页评审',models,perModel)).replace('<!--groups-->',breakdown('题组',['AI 产品','用户研究','数据产品','场景错配','多轮追问','模糊与边界'],perGroup)).replace('<!--cases-->',()=>rows.map(card).join(''))
fs.writeFileSync(require('node:path').join(__dirname,'Report.html'),html)
