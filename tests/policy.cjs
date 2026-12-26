const fs=require('node:fs'),assert=require('node:assert/strict')
const source=fs.readFileSync(require.resolve('../src/pilot.js'),'utf8')
const {comparison,repeated,memory}=Function(source.slice(source.indexOf('function facts('),source.indexOf('function diagnose('))+';return {comparison,repeated,memory}')()
const cases=[
 ['邀约10人','入职3人',false],['入职120+人','入职90人',true],
 ['迭代5轮','迭代3轮',true],['入职120人','入职20人',true],
 ['入职120人','入职90人',true],['入职120+人','入职130人',false],
 ['上月入职8人','本月入职9人',false],['接受率90%','接受率90％',false],
 ['接受率90%','接受率80%',true],['35条意见','21条意见',true],
 ['每岗入职3人','累计入职120人',false],['实际邀约10人','复试通过4人',false]]
for(const [before,after,expected] of cases)assert.equal(Boolean(comparison(after,before)),expected,before+' / '+after)
const rows=[{q:'你具体负责什么？',a:'累计入职120+人，邀约10人'}]
assert(repeated(rows,'你个人承担了哪些工作？'))
assert(!repeated(rows,'如何证明结果？'))
assert.equal(memory(rows)[0].事实.length,2)
console.log('PASS',cases.length,'metric cases, intent and memory checks')
