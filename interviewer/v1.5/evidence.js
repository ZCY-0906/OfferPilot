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
 ,{role:'运营产品实习生',project:'预约提醒',text:
'面试官：谁负责提醒流程？\n候选人：我所在的小组设计了提醒流程。\n'+
'面试官：你做了哪部分？\n候选人：我独立编写了提醒文案。\n'+
'面试官：重复预约怎么算？\n候选人：同一个用户一天预约多次只算一次。\n'+
'面试官：等待时间有变化吗？\n候选人：等待时间从半小时缩短到十分钟。\n'+
'面试官：做过回访吗？\n候选人：上周回访了十名用户。\n'+
'面试官：回访的是这次的用户吗？\n候选人：刚才说错了，那是上一个项目，这次还没做。'}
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
// Classify the speaker's own claims. A collective verb is a lead, not proof of ownership.
const tentative=/计划|准备|打算|建议|拟定|尚未|还没|暂时没|没有|未做|未完成|没做|不曾|并未|不会|未能|不确定|记不清|不记得|忘了|待核实|可能|预计|预期|目标是|将会|如果|希望|未上线|并非|没负责|不是我|尚不|尚无|没能|未验证|拟于|想要|下周|明天|将于|还未|争取|力争|有望|拟将|目标为|未曾|并没有|还未做|尚未做|打算|应当|估计|也许|有待|尚待|未开始|未执行|还没开始|并未实施|不清楚|不知道|说不准|没想好|不太确定|记不太清|(?:需要|还要|得|要再|等).{0,8}(?:确认|查一下|问|核实|查证)|[？?]/
const personalAction=/负责|主导|设计|制作|制定|梳理|整理|搭建|编写|实现|访谈|分析|推动|决定|选择|提出|测试|复核|核对|排查|抽查|判断|开发|标注|编制|维护|撰写|定义|验证|完成|牵头|执行|跟进|优化|改进|回访|复测|验收|核验|撰稿|统计|编程|比对/
const groupActor=/团队|我们|大家|项目组|小组|部门|同事|伙伴|组长|领导|导师|主管|同学|组员|下属|组里|同伴|队友|上司/
function ownership(s){
 let seen=false
 for(const part of s.split(/[，,]/)){
  const action=part.search(personalAction)
  if(action<0)continue
  const subject=part.slice(0,action)
  if(/我(?:不确定|不清楚|不知道|忘了|记不清|不记得|听说|看到|发现|观察到|了解到|觉得|认为)/.test(subject))continue
  if(groupActor.test(subject)||/我|本人|个人/.test(subject))seen=true
  // Reject a third party between the pronoun and action, including “我让同事…” .
  const actor=subject.match(/(?:我(?!们)|本人|^个人)([^我]{0,16})$/)
  if(!actor||tentative.test(part))continue
  if(groupActor.test(actor[1])&&!/^在.{1,10}(?:组|团队|部门)(?:里|中)?(?:亲自|独立)?$/.test(actor[1]))continue
  if(/^(?:们|和|跟|与|参与|协助|配合|的|所在|带的|带领的|听说|看到|发现|观察到|了解到|让|请|安排|要求|告诉|说|觉得|知道|认为|看着|推荐|委托)/.test(actor[1]))continue
  if(/(?:让|要求|请|安排|由|一起|共同|帮忙|委托|转述|交给)/.test(actor[1]))continue
  if(/我(?:负责|主导|带领|管理)的(?:团队|小组|部门|同事|项目组)|我(?:来|会|将|要|可以|也许会)(?:负责|主导|设计|制作|核对|开发|回访|编写|验证|完成)/.test(part))continue
  return 2
 }
 return seen||/个人贡献|我的职责|不是我负责/.test(s)?1:0
}

const metric=/准确率|转化率|留存|耗时|时长|占比|点击率|召回率|采纳率|满意度|下降|提升|增长|减少|降低|成功率|错误率|投诉率|[％%]/
const result=/上线|交付|发布|落地|提升|下降|提高|降低|缩短|增加|减少|增长|降至|增至|升至|降到|减到|从.+到|改善|解决了|修复了|产出|实现了|发现|验证了/
const amount=/\d|[％%]|[零〇一二两三四五六七八九十百千万亿半]+(?:个?小时|分钟|天|周|个月|年|秒|笔|人|倍|成|条|次|单|元|个百分点)|百分之[一二三四五六七八九十百]+/
const scope=/分母|分子|统计周期|统计口径|抽样|样本量|按.+去重|只保留|统计范围|P(?:50|90|95|99)|基线|有效样本|每周抽|口径为|过去\d+天|除以|总数|各\s*\d+\s*人/i
const countedOnce=/(?:同一|同个|每个|一个|每名|相同|每位|每台|单个).{0,8}(?:账号|帐号|用户|访客|设备|订单|顾客|客户|手机号|编号|商品|门店|运单|人).{0,28}(?:只|仅|算作|算成|最多|合并).{0,5}[一1](?:次|条|人|笔|单|个|份)/
const choice=/权衡|取舍|选用|选择|放弃|改用|备选|没有采用|没选|而非|改为|对比过|比较过/
const why=/因为|成本|考虑|为了|原因是|限制|风险|所以|相比|更快|更低|更高|周期|更短|时间紧|代价|赔付|赔偿|罚款|超支|预算不足|来不及|超时|花钱|负担不起|打满|扛不住|撑不住|资源有限|人手不足|带宽有限|赶不上|承受不了/
const verify=/对照组|A\s*\/?\s*B\s*测|实验组|复核|回归测试|验证|核对|验收|抽查|回访|比对|复测|盲评|核验|交叉检查/i
const checkObject=/记录|日志|组|样本|用户|工单|数据|流水|清单|表格|测试集|结果|原文|访谈|订单|原始|抽查.{0,8}\d|同一批|客户|顾客|受访者/
function classify(s){
 const uncertain=tentative.test(s)
 const level=(hit,ok)=>hit?(ok&&!uncertain?2:1):0
 const counted=countedOnce.test(s)
 const hasScope=scope.test(s)||counted
 const hasResult=result.test(s)
 const concrete=hasResult&&(amount.test(s)||/交付了|上线了|发布了|解决了|修复了|产出|发现|验证了/.test(s))
 return [
  ownership(s),
  level(hasResult||metric.test(s),concrete),
  level(hasScope||metric.test(s),hasScope&&(counted||s.length>7)&&!/待定|待查|说不上来|没定|没搞清|不详|分母是什么|有待确认/.test(s)),
  level(choice.test(s),why.test(s)),
  level(verify.test(s),checkObject.test(s)&&!/(?:保留|选择|改用|采用)人工复核/.test(s))
 ]
}

// A revision supersedes earlier hits only for the dimensions it refers to.
// Keep the history so the reviewer can still inspect the original statement.
const revised=/更正|纠正|说错|记错|不对[了，。]|不是我|并非我|改口|撤回|口误|实际是|其实没|实际上没/
const differentProject=/(?:那是|说的是|属于|指的是|其实是|刚才是|前面是|来自|刚才讲的是|是在).{0,6}(?:另一个|另外一个|上一个|上个|其他|别的|前一个|上一份)(?:项目|产品|工作|案例|团队|版本|的事)|不是(?:这次|这个项目|本项目|这一期)/
function identify(rows){
 const hits=dims.map(()=>[])
 let previous=[]
 rows.forEach((r,i)=>{
  if(!r.candidate)return
  let current=[]
  for(const quote of r.text.split(/(?<=[。！？；\n])/).map(x=>x.trim()).filter(Boolean)){
   const levels=classify(quote)
   const moved=differentProject.test(quote)
   const deniedOwner=/我(?:其实|当时|并)?(?:没有|未曾|并未|没)(?:负责|主导|设计|制作|执行|开发|编写)/.test(quote)
   const deniedCheck=verify.test(quote)&&/还没做|没做过|未曾|并未|没开始|没有做|未进行|没回访|没核对|尚未开展/.test(quote)
   const revision=moved||revised.test(quote)||deniedOwner||deniedCheck
   const targets=new Set()
   let revokedAction
   if(revision){
    if(deniedOwner||/不是我|并非我|换人|负责人|谁负责/.test(quote))targets.add(0)
    if(verify.test(quote))targets.add(4)
    if(scope.test(quote)||countedOnce.test(quote))targets.add(2)
    if(choice.test(quote))targets.add(3)
    if(!targets.size&&(result.test(quote)||metric.test(quote)))targets.add(1)
    if(!targets.size&&levels[0])targets.add(0)
    if(!targets.size){
     for(const d of current.length?current:previous)targets.add(d)
    }
    // Correcting the action can also retract the only evidence of ownership.
    if(targets.has(4)&&hits[0].length&&hits[0].at(-1).entry===hits[4].at(-1)?.entry){
     revokedAction=hits[0].at(-1)
     targets.add(0)
    }
   }
   const entry={i,quote}
   const mentioned=[]
   for(let d=0;d<dims.length;d++){
    const revisionHere=targets.has(d)
    if(!levels[d]&&!revisionHere)continue
    const replacement=levels[d]===2&&!moved&&!deniedCheck&&!deniedOwner&&!/不是我|并非我|撤回|并未|还没/.test(quote)
    const level=moved||revisionHere&&!replacement?1:levels[d]
    if(d===0&&revokedAction&&level===1&&!deniedOwner&&!/不是我|并非我/.test(quote)){
     // An unrelated personal contribution can survive withdrawal of a later check.
     revokedAction.revoked=true
     const earlier=hits[0].slice(0,-1).reverse().find(x=>!x.revoked&&(x.level===2||x.revision))
     if(earlier?.level===2){
      hits[0].push({level:1,i,quote,entry,revoked:true})
      continue
     }
    }
    hits[d].push({level,i,quote,revision:revisionHere,entry})
    mentioned.push(d)
   }
   if(mentioned.length)current=mentioned
  }
  previous=current
 })
 return hits.map(h=>{
  let best
  for(const item of h){
   if(item.revoked)continue
   if(!best||item.revision||item.level>=best.level)best=item
  }
  return {level:best?.level||0,source:best?.i??-1,quote:best?.quote||'',revised:!!best?.revision,note:'',confirmed:false,hits:h}
 })
}
function followup(s,d){
 const q=s.items[d].quote
 const lead=s.project?'在「'+s.project+'」中，':''
 const role=/用户研究|用研/.test(s.role)?'研究结论':/数据/.test(s.role)?'指标定义':'产品方案'
 if(s.items[d].revised&&s.items[d].level===1){
  return lead+['这次你本人实际负责了哪些工作？','这次已经取得了什么结果？','这次实际使用的统计口径是什么？','这次最终选了哪个方案，主要考虑了什么？','这次验证进行到哪一步了？'][d]
 }
 if(d===2&&/分母/.test(q))return lead+'哪些记录应该计入分母，哪些应该排除？'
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
  if(v.revised)lines.push('候选人已更正相关陈述，请结合上下文核对。')
  if(v.savedSource>=0)lines.push('此前人工引用 ['+lineNo(v.savedSource)+'] 已标记为待复核')
  if(v.note)lines.push('面试官备注　'+v.note)
  if(v.level<2)lines.push('待核实　'+(s.custom?.[i]||followup(s,i)))
  lines.push('')
 })
 if(s.summary.trim())lines.push('## 面试官补充',s.summary)
 return lines.join('\n')
}
function lineNo(i){return 'L'+String(i+1).padStart(2,'0')}
