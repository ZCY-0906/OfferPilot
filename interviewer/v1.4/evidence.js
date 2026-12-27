// A "covered" item has a candidate statement to check, not a verified fact.
const dims=['个人贡献','项目成果','指标口径','方案取舍','效果验证']
const labels=['未提及','待核实','有依据']
const examples=[
 {role:'AI 产品实习生',project:'智能客服助手',text:
'面试官：能介绍一下你在智能客服项目里做的工作吗？\n'+
'候选人：我们团队负责优化客服助手的回答质量。用户问退换货政策时，助手常把不同品类的规则混在一起。\n'+
'面试官：当时考虑过哪些解决方案？\n'+
'候选人：我们比较过重训模型和优化知识库。考虑到政策每周都在变化，最终选择更新知识库，维护成本更低。\n'+
'面试官：上线以后，有什么变化？\n'+
'候选人：上线后，团队统计的回答准确率从 76% 提升到 89%。这个结果写进了当月的项目复盘。'},
 {role:'数据产品实习生',project:'履约看板',text:
'面试官：你的个人职责是什么？\n候选人：我独立设计了运单去重规则，同一运单只保留最后一条成功签收记录。\n'+
'面试官：你们准备好验收了吗？\n候选人：我计划明天抽查门店的核销流水，还没有做验收。'},
 {role:'用户研究实习生',project:'在线选座',text:
'面试官：这次调研发现了什么问题？\n候选人：我访谈了新用户，发现有人把灰色座位当成低价区。我建议加图例，暂时还没改文案。\n'+
'面试官：样本是如何选取的？\n候选人：我按购票频次分层抽样，新用户和老用户各 6 人。'}
]
function parse(text){
 const rows=[]
 const role=/^(?:\s*\[?\d{1,2}[:：]\d{2}(?:[:：]\d{2})?\]?\s*)?(面试官|提问者|问|Q|HR|interviewer|候选人|应聘者|答|A|candidate)\s*[:：]\s*(.*)$/i
 for(const line of text.replace(/\r/g,'').split('\n').map(s=>s.trim()).filter(Boolean)){
  const m=line.match(role)
  if(!m){
   if(!rows.length)throw Error('请从带说话人标签的一行开始，例如「候选人：我负责……」。')
   if(/^(?:.{1,12}[:：])/.test(line))throw Error('无法确认说话人，请给每段加上「面试官」或「候选人」标签。')
   rows.at(-1).text+='\n'+line
  }else rows.push({candidate:/^(候选人|应聘者|答|A|candidate)$/i.test(m[1]),text:m[2]})
 }
 if(rows.some(r=>!r.text)||!rows.some(r=>r.candidate))throw Error('请填写完整的对话，至少包含一条候选人回答。')
 if(rows.length>250||text.length>30000)throw Error('单场最多 250 段、30,000 字，请分场复核。')
 return rows
}
function classify(s){
 const uncertain=/计划|准备|打算|建议|拟定|尚未|还没|暂时没|没有|未做|未完成|没做|不曾|并未|不会|未能|不确定|记不清|不记得|忘了|待核实|可能|预计|预期|目标是|将会|如果|希望|未上线|并非|没[有]?负责|不是我|尚不|尚无|没能|未验证|拟于|想要|下周|明天|将于|还未/.test(s)
 const action=/负责|主导|设计|制作|制定|梳理|整理|搭建|编写|实现|访谈|分析|推动|决定|选择|提出|测试|复核|核对|排查|抽查|判断|开发|标注|编制|维护|撰写|定义|验证|完成|独立|牵头|执行|跟进|优化|改进/
 const team=/团队|我们|大家|项目组/.test(s)
 const owner=/(?:我(?!们|的同事|的导师|不确定|记不清|忘了|不记得|听说|看到|发现|观察到|了解到)|本人|由我|个人)[^，。！？；]{0,9}(?:独立|亲自|负责|主导|设计|制作|制定|梳理|整理|搭建|编写|实现|访谈|分析|推动|决定|选择|提出|测试|复核|核对|排查|抽查|开发|标注|编制|维护|撰写|定义|验证|完成|牵头|执行|跟进)/.test(s)
 const metric=/准确率|转化率|留存|耗时|时长|占比|点击率|召回率|采纳率|满意度|下降|提升|增长|减少|降低|成功率|错误率|投诉率|[％%]/
 const result=/上线|交付|发布|落地|提升|下降|提高|降低|缩短|增加|减少|增长|从.+到|改善|解决了|修复了|产出|实现了|发现|验证了/.test(s)
 const scope=/分母|分子|统计周期|统计口径|抽样|样本量|按.+去重|只保留|统计范围|P(?:50|90|95|99)|基线|有效样本|每周抽|口径为|过去\d+天|除以|总数|各\s*\d+\s*人/i.test(s)
 const choice=/权衡|取舍|选用|选择|放弃|改用|备选|没有采用|没选|而非|改为|对比过|比较过/.test(s)
 const why=/因为|成本|考虑|为了|原因|限制|风险|所以|相比|更快|更低|更高|周期|更短|时间紧|代价/.test(s)
 const verify=/对照组|A\s*\/?\s*B\s*测|实验组|复核|回归测试|验证|核对|验收|抽查|回访|比对|复测|盲评|核验|交叉检查/i.test(s)
 const level=(hit,ok)=>hit?(ok&&!uncertain?2:1):0
 return [
  level(owner||(team&&action.test(s))||/个人贡献|我的职责/.test(s),owner&&!/我和|我跟|我与|我们一起|我参与|我协助|我配合|我负责的团队/.test(s)),
  level(result||metric.test(s),result&&/[\d%％]|交付了|上线了|发布了|解决了|修复了|产出|发现|验证了/.test(s)),
  level(scope||metric.test(s),scope&&s.length>7),
  level(choice,choice&&why),
  level(verify,verify&&/记录|日志|组|样本|用户|工单|数据|流水|清单|表格|测试集|结果|原文|访谈|订单|原始|抽查.{0,8}\d|同一批/.test(s))
 ]
}
function identify(rows){
 const hits=dims.map(()=>[])
 rows.forEach((r,i)=>{
  if(!r.candidate)return
  for(const clause of r.text.split(/(?<=[。！？；\n])/).map(x=>x.trim()).filter(Boolean)){
   classify(clause).forEach((level,d)=>{
    if(level)hits[d].push({level,i,quote:clause})
   })
  }
 })
 return hits.map((h,d)=>{
  const last=h.at(-1)
  const correction=last&&/更正|纠正|说错|不对|实际是|记错|不是我|并非我/.test(last.quote)
  const best=correction?last:h.slice().reverse().sort((a,b)=>b.level-a.level)[0]
  const level=correction?1:best?.level||0
  return {level,source:best?.i??-1,quote:best?.quote||'',note:'',confirmed:false,hits:h}
 })
}
function followup(s,d){
 const q=s.items[d].quote
 const lead=s.project?'在「'+s.project+'」中，':''
 const role=/用户研究|用研/.test(s.role)?'研究结论':/数据/.test(s.role)?'指标定义':'产品方案'
 const number=q.match(/\d+(?:\.\d+)?\s*[%％]/g)?.at(-1)
 const planned=/准备|计划|待做|明天|尚未|还没|未做|没做|还未/.test(q)
 return [
 lead+'哪一项具体工作由你本人负责？',
 planned?'目前已经完成的部分有哪些可查看的交付物？':lead+'最终交付了什么可以核对的成果？',
 number?'你提到的 '+number+' 是用哪两组数算出来的？':lead+'你如何界定这次统计或抽样的范围？',
 lead+'当时哪个约束最影响你对'+role+'的选择？',
 planned?'在计划的验证中，你会用什么标准判断结果是否达标？':lead+'你用什么证据判断'+role+'是否有效？'
 ][d]
}
function statusOf(s){
 const used=s.items.filter(t=>t.level===2).length
 const reviewed=s.items.filter(t=>t.confirmed).length
 return {used,reviewed}
}
function draft(s){
 const {used,reviewed}=statusOf(s)
 const lines=['# '+s.role+' · '+s.project,'','面试纪要 / '+(reviewed===dims.length?'已逐项复核':'草稿，待面试官复核'),
 '有依据 '+used+'/5 · 已复核 '+reviewed+'/5','仅记录本次对话。依据来自候选人自述，未核验真实性。','']
 s.items.forEach((v,i)=>{
  lines.push('## '+dims[i]+' · '+labels[v.level]+' · '+(v.confirmed?'已复核':'未复核'))
  if(v.source>=0)lines.push('原话 ['+lineNo(v.source)+']　'+v.quote.replace(/\n/g,' '))
  if(v.note)lines.push('面试官备注　'+v.note)
  if(v.level<2)lines.push('待核实　'+(s.custom?.[i]||followup(s,i)))
  lines.push('')
 })
 if(s.summary.trim())lines.push('## 面试官补充',s.summary)
 return lines.join('\n')
}
function lineNo(i){return 'L'+String(i+1).padStart(2,'0')}
