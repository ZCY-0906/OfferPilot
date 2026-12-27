const fs=require('node:fs'),assert=require('node:assert/strict')
const {parse,identify,draft,followup}=Function(fs.readFileSync(require.resolve('../../interviewer/v1.5/evidence.js'),'utf8')+';return {parse,identify,draft,followup}')()
const read=text=>identify(parse(text))
const input='答：我负责设计了活动图标。\n答：我上周回访了三名用户。\n问：是这次吗？\n答：说错了，那是另一个项目的事。'
const items=read(input)
assert.equal(items[0].source,0)
assert.equal(items[0].level,2)
assert.equal(items[4].level,1)
assert.equal(items[4].source,3)
const s={items,role:'产品',project:'报名',summary:''}
assert.match(followup(s,4),/哪一步/)
assert.doesNotMatch(draft(s),/三名用户/)
const next=read(input+'\n答：这次我核对了提交日志。')
assert.equal(next[4].source,4)
assert.equal(next[4].level,2)
assert.equal(read('答：我主导了设计。\n答：我其实没有主导。')[0].level,1)
assert.equal(read('答：我主导了设计。\n问：不是你负责的吗？')[0].level,2)
assert.equal(read('答：我负责了设计。\n答：我上周回访了两名用户。\n答：更正，回访还没做。')[0].source,0)
assert.equal(read('答：我核对了发票记录。\n答：其实没核对记录。')[4].level,1)
assert.equal(read('答：我上周回访了两名用户。\n答：更正，是五名用户，已经回访过。')[4].source,1)
for(const text of ['我让小王负责设计。','他们两个人负责方案。','我负责的团队完成了迁移。','我听说同事完成了复测。','我会负责设计。','我和同事共同负责。']){
 assert.notEqual(read('答：'+text)[0].level,2,text)
}
console.log('PASS: revision scope, recovery, attribution, sources and draft')
