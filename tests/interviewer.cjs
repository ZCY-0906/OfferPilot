const assert=require('node:assert/strict')
const {evaluate,results,samples}=require('../interviewer/build.cjs')
const prior=require('../interviewer/v1.2/replay.json').results
const isNum=q=>q.includes('这个数字是怎样得到的')
const normal=q=>q.replace(/「[^」]*」/g,'').replace(/[\s，。？：；！]/g,'')
// Frozen v1.2 conditions. Each checks ONE property only.
function check(x,out){
 const [key,...bad]=x.rule.split(','),q=out.q
 switch(key){
  case '禁词':return !bad.some(s=>q.includes(s))
  case '数字':return isNum(q)&&/「[^」]*\d/.test(q)
  case '回忆':return q.includes('回忆')||q.includes('回查')
  case '术语':return !/回忆|回查/.test(q)
  case '个人':return out.label==='个人贡献'
  case '冲突':return out.label==='事实核对'&&q.includes('统计范围')
  case '换题':return normal(q)!==normal(x.q)
  case '验证':return /验证|判断|排查/.test(q)&&/刷新|重载|重复/.test(q)
  case '不归因':return !/你会怎样用订单号验证/.test(q)
  case '开放':return null
  default:throw new Error(x.rule)
 }
}
let before=0,after=0,n=0
for(const [i,t] of samples.entries()){
 const r=evaluate(t)
 assert.equal(check(t,r.before),prior[i].pass[2],t.id)
 const outcome=check(t,r.after)
 if(outcome!==null){n++;before+=Number(prior[i].pass[2]);after+=Number(outcome)}
}
console.log('Frozen checks',before,'->',after,'of',n)
assert.deepEqual([before,after,n],[19,25,25])
const get=id=>results.find(x=>x.id===id).current
for(const [id,expect] of Object.entries({AI01:/换货和退款/,AI02:/条款/,DP10:/签收/,AI08:/转写.*摘要/,DP09:/付款/,UX04:/补招后/,AI09:/标为/}))assert.match(get(id),expect)
for(const id of ['AI01','AI02','DP10'])assert.doesNotMatch(get(id),/转写|摘要|报名/)
for(const id of ['DP05','DP06'])assert.doesNotMatch(get(id),/验证页面刷新/)
const variants=[
 ['AI','客服咨询被模型误分到错误类别，我在检查结果。',/转写|摘要/,false],
 ['AI','审核协议引用时，我发现条款已失效。',/条款/,true],
 ['AI','我记不清为什么合同引用了旧版条款。',/回忆/,true],
 ['AI','我们发现模型把换货请求分到了退款类。',/你本人/,true],
 ['AI','我把语气不确定的句子列为边界案例，但我不确定谁审核的。',/回忆/,true],
 ['DP','我看了26次发货记录，核对了快递签收状态。',/签收/,true],
 ['DP','导出17个订单后发现重新加载页面可能让事件上报两遍，我比对过订单编号。',/验证页面刷新/,true],
 ['DP','我已经排除刷新时重复上报的可能，核对了订单号和65次请求。',/验证页面刷新/,false],
 ['DP','刷新可能导致重复上报，我准备核对订单号，系统显示101次。',/验证页面刷新/,false],
 ['UX','我补招后补齐了样本，目前已完成补招。',/补招后/,true]
]
for(const [role,a,re,want] of variants){
 const t=samples.find(x=>x.id.startsWith(role))
 const value=evaluate({...t,a}).after.q
 assert.equal(re.test(value),want,a+' -> '+value)
}
console.log('PASS scenario guards and',variants.length,'additional variants')
