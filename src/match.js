// Transparent local matching: preserve source sentences, distinguish evidence from ability.
function materialDesk({esc,ic,btn,base,cur,notes,start,toast}){
  const rules=[
    ['用户洞察',/用户研究|用户调研|用户需求|用户访谈|需求[分挖洞调]|用户反馈|用户体验|客户需求|用户痛点|体验问题|体验分析|用研|发现.{0,9}(问题|用户|同学)|用户行为/, '你如何发现问题？举出一条原始反馈，并说明它怎样改变了设计。'],
    ['产品策略',/产品策略|功能策略|产品[设方规]|产品.{0,4}策略|策略.{0,4}设计|产品及|原型|PRD|答疑策略|功能设计|交互设计|策略优化|产品经理.{0,5}经验/i,'当时有哪些备选方案？为什么保留这个方案，舍弃另一个？'],
    ['效果评估',/效果.{0,5}[评定验]|评测|模型选型|评价标准|衡量|评估|验证效果|测试集|测试用例|指标体系|AB实验|A\/B/i,'你如何定义好坏？举一个容易误判的样本，说明打分规则和对照方案。'],
    ['跨团队协作',/协同|跨团队|跨部门|沟通[协能]|团队合作|协作|协调|推动.{0,6}团队|对接|联动|合作推进/,'请讲一次你和其他角色意见不同的经历，你提供了什么证据，最终如何决定？'],
    ['产品落地',/落地|功能上线|上线|交付|迭代|推进项目|灰度|推动方案|原型开发|实现.{0,8}功能/,'从需求确认到交付，你亲手推动了哪一步？有哪些上线后才发现的问题？'],
    ['数据分析',/数据分析|数据敏感|数据驱动|数据洞察|数据复盘|数据能力|数据监控|埋点|人均浏览|转化率|留存率|看板|报表|SQL|Excel/i,'你如何定义指标的分子、分母和观察周期？哪些因素可能导致误判？'],
    ['SQL',/\bSQL\b|SQL查询|MySQL/i,'如果要统计首次使用后次日回访的用户比例，你会用哪些字段和去重规则？'],
    ['Python',/Python/i,'你用 Python 解决过哪一个具体问题？可以讲讲输入、处理步骤和验证方式吗？'],
    ['AI 应用',/大模型|模型能力|智能体|AI\s*(应用|工具|产品|助手|功能|老师)|生成式|LLM|Agent/i,'在这个场景里，直接用通用模型有什么不足？你如何验证额外的产品设计有价值？'],
    ['提示词设计',/提示词|prompt/i,'请举一个提示词改动前后的例子，你如何判断效果差异来自这次改动？'],
    ['智能体开发',/智能体|agent|工具调用|工作流|function calling/i,'你会把哪些环节写成固定规则，哪些决策交给模型？失败时怎么恢复？'],
    ['运营与增长',/运营|用户增长|拉新|获客|转化|留存|活动策划/i,'用户从首次接触到再次使用，哪个环节最容易流失？你会先验证什么？'],
    ['内容策划',/文案|内容策划|新媒体|创作|选题|短视频/,'你怎么判断内容是否吸引了目标受众？请说明一个选题的依据。'],
    ['设计工具',/Figma|Axure|墨刀|界面设计|交互原型/i,'你如何用原型暴露设计问题？哪处交互因为试用反馈而修改？'],
    ['英语沟通',/英语|英文|雅思|托福|English/i,'哪段经历最能体现你在真实场景中用英语交流的能力？'],
    ['项目管理',/项目管理|进度管理|排期|里程碑|风险管理/,'项目资源紧张时，你如何识别依赖、安排优先级？举一个具体例子。'],
    ['软件开发',/前端|后端|开发经验|JavaScript|React|TypeScript|Java开发|软件工程/i,'说说你实现过的一个功能。需求改变时，怎样验证它没有破坏原有能力？']
  ]
  const blank=()=>({jd:'',resume:'',kind:'业务一面',company:'',role:'',year:'',memo:'',days:'',months:''})
  let draft=blank(),screen='input',result=null,files={},token=0,manual=new Set()
  const which={resume:'简历',jd:'岗位 JD'}
  const text=s=>String(s||'').normalize('NFKC').replace(/[\u200b\uFEFF]/g,'').trim()
  const collapse=t=>text(t).replace(/([\u3400-\u9fff])[ \t]*\n[ \t]*(?=[\u3400-\u9fff])/g,'$1').replace(/([\u3400-\u9fff])[ \t]+(?=[\u3400-\u9fff])/g,'$1')
  const lines=s=>collapse(s).split(/[。！？；;\n]+/).map(v=>v.trim()).filter(Boolean)
  const privacy=s=>s.replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi,'[邮箱]').replace(/(?:\+?86[- ]?)?1[3-9]\d[- ]?\d{4}[- ]?\d{4}(?!\d)/g,'[电话]')
  const cut=(s,n)=>s.length>n?s.slice(0,n)+'…':s
  const view=(s,rx)=>{let a=Math.max(0,s.search(rx)-28);return (a?'…':'')+cut(s.slice(a),104)}
  function terms(raw){
    const s=collapse(raw).replace(/\s/g,'').replace(/[一二三四五六七八九](?=个?月|天)/g,c=>'一二三四五六七八九'.indexOf(c)+1)
    const years=[...s.matchAll(/(20\d{2})(?=(?:届|年毕业|[/、或至—-]20\d{2}届))/g)].map(m=>+m[1])
    const days=s.match(/(?:每周|一周|周实习|周到岗|周出勤|周可)[^\d。，;；]{0,10}([1-7])(?:[-~至—]([1-7]))?天/)
    const months=s.match(/(?:实习|持续|连续|到岗|在岗|至少|时长)[^\d。，;；]{0,7}(\d{1,2})(?:[-~至—](\d{1,2}))?个?月/)
    const degree=/博士/.test(s)?3:/硕士|研究生/.test(s)?2:/本科|学士/.test(s)?1:0
    return {s,years:[...new Set(years)],days:days?.[1],months:months?.[1]||(/(?:实习|到岗|连续).{0,4}半年/.test(s)?'6':''),degree}
  }
  function checks(d){
    const j=terms(d.jd),r=terms(d.resume),out=[]
    const add=(k,a,b,valid,prefer=false)=>out.push({k,a,b:b||'未说明',level:!b?'待确认':valid?'符合':prefer?'核对偏好':'需核对'})
    const y=+d.year
    if(j.years.length&&!/不限届|届别不限|毕业年份不限/.test(j.s)){
      const lower=/届及以后|届及之后/.test(j.s),range=j.years.length===2&&/20\d\d[-至—]20\d\d届/.test(j.s)
      add('毕业届别',j.years.join(range?'–':' / ')+' 届'+(lower?'及以后':''),y?y+' 届':'',j.years.includes(y)||lower&&y>=j.years[0]||range&&y>=j.years[0]&&y<=j.years[1],/届.{0,4}优先/.test(j.s))
    }
    const deg=['','本科','硕士','博士']
    const req=j.s.match(/(本科|硕士|研究生|博士)(?:及以上|以上|在读|学历|优先|学位)/)
    if(req){
      const level=req[1]==='研究生'?2:deg.indexOf(req[1])
      add('学历',deg[level]+'及以上',deg[r.degree],r.degree>=level,/优先/.test(req[0]))
    }
    if(j.days)add('每周到岗',j.days+' 天起',d.days?d.days+' 天':'',+d.days>=+j.days,/天.{0,3}优先/.test(j.s))
    if(j.months)add('实习时长',j.months+' 个月起',d.months?d.months+' 个月':'',+d.months>=+j.months,/月.{0,3}优先/.test(j.s))
    return out
  }
  function analyse(d){
    const resume=lines(d.resume+'\n'+d.memo),jd=lines(d.jd)
    const items=[]
    for(const [label,re,question] of rules){
      const requirement=jd.find(s=>re.test(s))
      if(!requirement)continue
      const evidence=resume.filter(s=>re.test(s)&&!/(未接触|不熟悉|未使用|不掌握|没有学|暂不会|尚未|无相关|不了解|不会|没接触|未学)/.test(s))
       .sort((a,b)=>score(b)-score(a))[0]
      function score(s){return Number(/负责|主导|参与|对比|设计|分析|实现|提出|制定|选型|搭建|跟踪|推动|整理|完成|验证|协同|产出/.test(s))*2+Number(s.length>15)}
      const grade=evidence?(score(evidence)>=2?'有经历线索':'仅提及'):'待补充'
      const hook=evidence?'结合你提到的「'+evidence.match(re)[0]+'」，':'这个岗位关注'+label+'。'
      items.push({label,requirement:view(requirement,re),evidence:evidence?view(evidence,re):'',grade,question:hook+question})
    }
    const risks=checks(d)
    return {items,risks}
  }
  const el=id=>document.getElementById(id)
  const uploadIcon='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V3m-5 5 5-5 5 5M4 14v5q0 2 2 2h12q2 0 2-2v-5"/></svg>'
  const issue=()=>Object.values(files).some(f=>f?.busy)
  function box(k){
    const r=k==='resume'
    return '<section class="card pad mat-card"><div class="between"><h2>'+ic(r?'FileText':'BriefcaseBusiness',19)+(r?'我的简历':'目标岗位 JD')+'</h2>'+btn('clear-'+k,'清空',null,'ghost')+'</div>'+
      '<label class="drop" id="drop-'+k+'"><input type="file" aria-label="上传'+which[k]+'" id="file-'+k+'" accept=".pdf,.docx,.txt,.md,.jpg,.jpeg,.png,.webp">'+uploadIcon+
      '<b>上传'+which[k]+'</b><span>点击选择或拖入文件</span></label>'+
      '<div class="load-msg" id="load-'+k+'" role="status"></div>'+
      '<textarea rows="7" maxlength="20000" class="mat-content" id="mat-'+k+'" aria-label="'+which[k]+'正文" placeholder="'+(r?'也可以直接粘贴简历或项目经历…':'也可以粘贴岗位职责、招聘要求或 JD 截图…')+'">'+esc(draft[k])+'</textarea>'+
      '<div class="between"><small id="size-'+k+'">'+draft[k].length+' 字</small>'+btn('expand-'+k,'展开校对'+ic('ArrowUpRight',14),null,'link')+'</div></section>'
  }
  function input(k,label,ph,len=60){
    return '<label>'+label+'<input id="mat-'+k+'" value="'+esc(draft[k])+'" placeholder="'+ph+'" maxlength="'+len+'"></label>'
  }
  function entry(){
    return '<div class="mat-title between"><div><h1>简历与岗位分析</h1><p>上传两份材料，找出可用的项目证据和需要补充的经历。</p></div><div class="row">'+
      btn('load-current','用当前面试资料','History','ghost')+btn('load-demo','体验示例','Sparkles','btn')+'</div></div>'+
      '<div class="mat-pair">'+box('resume')+box('jd')+'</div>'+
      '<div class="mat-file-info">支持 PDF、DOCX、TXT、MD、PNG、JPG 和 WebP，每份最多 12 MB。截图可直接粘贴，识别后请校对。</div>'+
      '<section class="card pad setup"><div class="mat-fields">'+input('role','目标岗位','可选，默认从 JD 提取')+input('company','目标公司','选填')+input('year','毕业年份','如 2028',4)+input('days','每周到岗（天）','选填',1)+input('months','实习时长（月）','选填',2)+'</div>'+
      '<div class="between mat-end"><small>'+ic('ShieldCheck',17)+'在本机解析，不上传文件。手机号和邮箱会尝试自动遮盖。</small>'+btn('analyse','生成匹配分析'+ic('ArrowRight',18),null,'primary')+'</div><div id="match-error" role="alert"></div></section>'
  }
  function changed(k){
    const value=el('mat-'+k).value
    draft[k]=value
    if(k in which){
      el('size-'+k).textContent=value.length+' 字'
      const suggest={}
      if(k==='resume'){
        const t=terms(value)
        Object.assign(suggest,{year:t.years.length===1?t.years[0]:'',days:t.days,months:t.months})
      }else{
        suggest.role=text(value).split('\n').slice(0,6).map(x=>x.trim().replace(/^[《〈<【#\s]+|[★*】》〉>].*$/g,'').replace(/^岗位(名称)?[:： ]+/,'').trim()).find(x=>x.length<=38&&/实习生|产品经理|工程师|分析师|专员|设计师|运营经理/.test(x))
        suggest.company=''
      }
      for(const [name,a] of Object.entries(suggest))if(!manual.has(name))el('mat-'+name).value=draft[name]=String(a||'')
    }else manual.add(k)
    el('match-error').textContent=''
    result=null
  }
  function status(k){
    if(!el('load-'+k))return
    const f=files[k]||{}
    const node=el('load-'+k)
    node.textContent=f.msg||''
    node.className='load-msg'+(f.err?' failed':f.busy?' loading':'')
    el('drop-'+k).classList.toggle('working',!!f.busy)
    el('mat-'+k).readOnly=!!f.busy
    document.querySelector('[data-do="analyse"]').disabled=issue()
  }
  async function pick(k,file){
    if(!file)return
    const id=++token
    files[k]={id,busy:true}
    function update(msg){
      if(id!==files[k]?.id)return
      files[k].msg=msg
      status(k)
    }
    try{
      const raw=await readMaterial(file,update)
      if(id!==files[k]?.id)return
      const t=privacy(raw)
      draft[k]=t
      files[k].busy=false
      if(el('mat-'+k)){el('mat-'+k).value=t;changed(k)}
      update(file.name+' · 已提取 '+t.length+' 字，请核对')
      result=null
    }catch(e){
      if(id!==files[k]?.id)return
      files[k].busy=false;files[k].err=true
      update((/[\u4e00-\u9fa5]/.test(e.message)?e.message:'读取失败，请换成未加密的文档、清晰截图或直接粘贴。')+(draft[k]?' 下方原文仍保留。':''))
    }
  }
  function bind(){
    if(screen!=='input')return
    for(const k of ['role','company','year','days','months','jd','resume']){
      el('mat-'+k).oninput=()=>changed(k)
      if(!(k in which))continue
      const file=el('file-'+k),drop=el('drop-'+k)
      file.onchange=()=>{pick(k,file.files[0]);file.value=''}
      drop.ondragover=e=>{e.preventDefault();drop.classList.add('over')}
      drop.ondragleave=()=>drop.classList.remove('over')
      drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');pick(k,e.dataTransfer.files[0])}
      el('mat-'+k).onpaste=e=>{
        const f=e.clipboardData.files[0]
        if(f){e.preventDefault();pick(k,f)}
      }
      status(k)
    }
  }
  function report(){
    const {items,risks}=result,found=items.filter(x=>x.grade==='有经历线索'),gaps=items.filter(x=>x.grade!=='有经历线索')
    const checks=risks.filter(x=>x.level!=='符合')
    const attention=checks.map(c=>c.k).join('、')
    const summary=attention?'投递前先确认'+attention+'。':''
    const fixes={
      '跨团队协作':'补上一段分工与决策。你和谁协作、意见分歧在哪里、最后谁使用了你的交付物？',
      '效果评估':'补一条真实案例，交代判定规则、对照方案和观察结果。未做实测时请明确是验证计划。',
      '产品策略':'挑一个功能，说明你面对的两个方案、取舍理由，以及对用户的影响。',
      '用户洞察':'说明从什么材料中发现了哪类用户的问题，并写出你为此做的改动。',
      '数据分析':'选择一个你实际跟踪过的指标，补充统计口径以及数据如何影响决定。',
      'SQL':'如做过查询，说明数据表、去重方法与业务问题。未实践过可先用模拟数据练习，不必写进技能栏。',
      '产品落地':'区分原型、内测和上线。写明你亲手完成的阶段和可复查的交付物。'
    }
    const role=esc(draft.role)
    const review=items.map((r,i)=>'<article class="evid"><div class="between"><h3>'+r.label+'</h3><span class="'+(r.grade==='有经历线索'?'chip ok':'warm')+'">'+r.grade+'</span></div>'+
      '<div class="match-line"><b>岗位</b><span>'+esc(r.requirement)+'</span></div><div class="match-line"><b>简历</b><span>'+esc(r.evidence||'没有找到直接表述。若有相关实践，请补充具体场景和个人动作。')+'</span></div>'+
      '<div class="mat-tip"><span>'+esc(r.question)+'</span>'+btn('target:'+i,'练这题'+ic('ArrowRight',14),null,'link')+'</div></article>').join('')
    const list=risks.map(r=>'<div class="cond"><div class="between"><b>'+r.k+'</b><span class="'+(r.level==='符合'?'chip ok':'warm')+'">'+r.level+'</span></div><p>岗位 '+esc(r.a)+'　个人 '+esc(r.b)+'</p></div>').join('')
    return '<div class="between mat-title"><div><h1>'+role+'</h1><p>'+esc(draft.company||'岗位匹配报告')+'　·　本地分析</p></div>'+btn('back-edit','修改材料','Pencil')+'</div>'+
      '<div class="match-summary"><div><h2>'+(items.length?found.length+' / '+items.length+' 项能力找到经历线索':'暂未找到可对照的能力项')+'</h2><p>'+summary+(gaps.length?'优先准备'+gaps.slice(0,3).map(x=>x.label).join('、')+'的真实案例。':items.length?'建议挑一段经历，补足决策依据和结果。':'暂未提取到常见能力，请对照岗位原文判断。')+'</p></div>'+btn('train','开始模拟面试'+ic('ArrowRight',17),null,'primary')+'</div>'+
      '<div class="grid mat-results"><section class="card pad"><h2>'+ic('Target',19)+'能力与经历对照</h2><p class="muted">按岗位关键词和行动表述匹配，未提及不代表不具备。数量不等于录用概率。</p>'+
      (review||'<p class="info">可以直接开始面试，也可以补充更详细的岗位职责。</p>')+'</section>'+
      '<aside class="stack"><section class="card pad"><h2>'+ic('ClipboardCheck',20)+'申请条件</h2>'+(list||'<p class="source">没有提取到明确的届别、学历或到岗门槛。请核对岗位原文。</p>')+
      '<details><summary>查看岗位原文</summary><p class="long">'+esc(draft.jd)+'</p></details></section>'+
      '<section class="card pad"><h2>'+ic('Lightbulb',18)+'简历修改建议</h2>'+
      (found.length?'<p class="source">把「'+found[0].label+'」的案例提前，用一条具体的判断和结果支撑它。</p>':'')+
      gaps.slice(0,3).map(g=>'<p class="source"><b>'+g.label+'</b>　'+(fixes[g.label]||(g.grade==='仅提及'?'已出现关键词，补上你的具体动作。':'如有相关经历，补写一个例子。没有实际做过的内容可以先列为学习计划。'))+'</p>').join('')+
      '<details><summary>查看简历原文</summary><p class="long">'+esc(draft.resume)+'</p></details></section>'+
      '<section class="card pad"><label>面试类型<select id="mat-type"><option>业务一面</option><option '+(draft.kind==='HR 面'?'selected':'')+'>HR 面</option></select></label>'+
      (notes().length?'<label>额外引用本人已确认的经历<select id="mat-memo"><option value="">不引用</option>'+notes().map((n,i)=>'<option value="'+i+'">'+esc(cut(n.text,35))+'</option>').join('')+'</select></label>':'')+
      btn('train','开始五轮练习','MessagesSquare','subtle')+'</section></aside></div>'
  }
  function reset(c=blank()){
    draft={...blank(),...c,memo:''};files={};manual=new Set()
    result=null;screen='input'
  }
  function act(a,index,redraw){
    if(a==='load-current'||a==='load-demo'){
      const c=a==='load-demo'?base:cur().c
      const t=terms(c.resume)
      reset({...c,days:c.days||t.days||'',months:c.months||t.months||''})
      redraw();return
    }
    if(a==='back-edit'){screen='input';redraw();return}
    if(a.startsWith('clear-')){
      const k=a.slice(6)
      delete files[k]
      el('mat-'+k).value=el('file-'+k).value='';changed(k);status(k);return
    }
    if(a.startsWith('expand-')){
      const node=el('mat-'+a.slice(7))
      node.classList.toggle('expanded')
      node.nextElementSibling.querySelector('button').textContent=node.classList.contains('expanded')?'收起':'展开校对 ↗'
      node.focus();return
    }
    if(a==='analyse'){
      const fail=m=>el('match-error').textContent=m
      if(issue())return
      if(!draft.resume.trim()||!draft.jd.trim())return fail('请上传或粘贴简历和岗位 JD 两份材料。')
      if(draft.year&&!/^20\d\d$/.test(draft.year))return fail('毕业年份请填写四位数字，或留空。')
      if(draft.days&&!/^[1-7]$/.test(draft.days)||draft.months&&!/^[1-9]\d?$/.test(draft.months))return fail('每周填写 1 至 7 天，时长填写整月，未知请留空。')
      draft.role=draft.role.trim()||'目标岗位'
      for(const k of ['resume','jd'])draft[k]=privacy(draft[k].trim())
      result=analyse(draft)
      screen='report';redraw();return
    }
    if(a==='train'||a==='target'){
      const memo=el('mat-memo')?.value
      const c={...draft,kind:el('mat-type').value,memo:memo?notes()[+memo]?.text||'':'',sample:draft.resume===base.resume&&draft.role===base.role}
      start(c,a==='target'?result.items[index]:null)
    }
  }
  return {html:()=>screen==='input'?entry():report(),bind,act,reset,issue,isReport:()=>screen==='report'}
}
