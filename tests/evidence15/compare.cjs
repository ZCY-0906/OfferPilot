const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const load=v=>Function(fs.readFileSync(path.join(__dirname,'../../interviewer',v,'evidence.js'),'utf8')+';return {dims,parse,identify,labels,draft,followup}')()
const versions=['v1.4','v1.5'].map(load)
function assess(api,input,dimension,expected){
 const rows=api.parse(input)
 const items=api.identify(rows)
 for(const t of items) {
  if(t.level)assert(t.quote&&rows[t.source].candidate&&rows[t.source].text.includes(t.quote))
  else assert.equal(t.source,-1)
 }
 const item=items[api.dims.indexOf(dimension)]
 const match=(item.level===2)===expected
 return {match,label:api.labels[item.level],quote:item.quote,source:item.source+1}
}
function compare(name){
 const data=[]
 for(const [id,dim,q,a,b] of require('./'+name+'.json')){
  for(const [suffix,answer,expected] of [['A',a,true],['B',b,false]]){
   const input='面试官：'+q+'\n候选人：'+answer
   const [before,after]=versions.map(v=>assess(v,input,dim,expected))
   data.push({id:id+suffix,dim,input,expected,before,after})
  }
 }
 const report=['before','after'].map(v=>({
  correct:data.filter(x=>x[v].match).length,
  falsePositive:data.filter(x=>!x.expected&&!x[v].match).length,
  missed:data.filter(x=>x.expected&&!x[v].match).length,
  pairs:data.filter((x,i)=>i%2===0&&x[v].match&&data[i+1][v].match).length
 }))
 console.log(name,report)
 for(const row of data.filter(x=>!x.after.match))console.log(row)
 if(process.argv.includes('--write'))fs.writeFileSync(path.join(__dirname,name+'.results.json'),JSON.stringify({report,data},null,2)+'\n')
 assert.equal(data.length,20)
 assert.equal(report[1].correct,20)
}
compare('regression')
compare('contrast')
