const fs=require('node:fs'),assert=require('node:assert/strict')
const version=process.argv.includes('--v15')?'v1.5':'v1.4'
const policy=fs.readFileSync(require.resolve('../interviewer/'+version+'/evidence.js'),'utf8')
const {examples,parse,identify,draft,followup}=Function(policy+';return {examples,parse,identify,draft,followup}')()
const read=text=>identify(parse(text)),level=t=>read(t).map(x=>x.level)
const tests=[
 ['默认演示',examples[0].text,[1,2,1,2,0]],
 ['计划验收',examples[1].text,[2,0,2,0,1]],
 ['研究样本',examples[2].text,[2,2,2,0,0]],
 ['团队与个人','候选人：我们团队通过优化，将接口耗时降低了30%。',[1,2,1,0,0]],
 ['个人动作','答：我独立设计了表单。',[2,0,0,0,0]],
 ['提问不作证据','Q: 我负责了开发，增长50%。\nA: 嗯。',[0,0,0,0,0]],
 ['时间戳','[02:31] 面试官：由谁负责？\n02:33 候选人：我主导了评审。',[2,0,0,0,0]],
 ['否定','候选人：我没有负责方案设计，也没有验收记录。',[1,0,0,0,1]],
 ['预期','候选人：预计上线后转化率提升 5%。',[0,1,1,0,0]],
 ['记忆缺失','候选人：我记不清当时转化率提升了多少。',[0,1,1,0,0]],
 ['信息缺口','候选人：我们团队完成了迁移。',[1,0,0,0,0]],
 ['取舍','候选人：考虑到维护成本更低，选择方案乙。',[0,0,0,2,0]],
 ['验证依据','候选人：抽查了20条工单记录。',[0,0,0,0,2]],
 ['仅是计划','候选人：我准备在验收时抽查门店的核销流水。',[1,0,0,0,1]],
 ['未实施','候选人：暂时还没改文案。',[0,0,0,0,0]],
 ['更正','候选人：我主导了上线。\n候选人：更正，实际上不是我负责的。',[1,1,0,0,0]],
 ['不清楚','候选人：我不确定这次是否验证了方案。',[0,1,0,0,1]]
]
for(const [label,text,expected] of tests){
 const actual=level(text)
 assert.deepEqual(actual,expected,label)
 const rows=parse(text)
 for(const t of identify(rows)){
  if(t.level)assert.ok(t.quote&&rows[t.source].candidate&&rows[t.source].text.includes(t.quote),label)
  else assert.equal(t.source,-1,label)
 }
}
for(const x of ['无标签','Q: 只有面试官','答：','答：可以\n其他：我负责上线'])assert.throws(()=>parse(x))
const s={...examples[0],items:read(examples[0].text),summary:''}
assert.match(followup(s,2),/89%/)
assert.match(draft(s),/原话 \[L06\]/)
assert.doesNotMatch(draft(s),/能介绍一下/)
assert.match(draft(s),/草稿/)
s.items.forEach(x=>x.confirmed=true)
assert.match(draft(s),/已逐项复核/)
console.log('PASS',tests.length,'coverage fixtures, citation checks, invalid input and draft states')
