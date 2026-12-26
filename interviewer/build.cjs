// node interviewer/build.cjs [--check] · no external dependencies
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const file=f=>path.resolve(__dirname,f)
const read=f=>fs.readFileSync(file(f),'utf8').replace(/\r\n/g,'\n')
const old=read('v1.2/OfferPilot-Review-1.2.html')
const core=old.split('<script>')[1].split('function replay(')[0]
assert(core.includes('function suggest('))
const policy=core+'\n'+read('../src/scene.js')+'\n'+read('evaluate.js')
const {evaluate}=Function(policy+'\nreturn {evaluate}')()
const samples=JSON.parse(read('v1.2/fixed-inputs.json')).cases
const previous=JSON.parse(read('v1.2/replay.json')).results
const results=samples.map((t,i)=>{
  const r=evaluate(t)
  assert.equal(previous[i].id,t.id)
  assert.equal(r.before.q,previous[i].questions[2],t.id+' baseline drift')
  return {id:t.id,previous:r.before.q,current:r.after.q,changed:r.before.q!==r.after.q,rule:r.after.label,why:r.after.why}
})
const html=read('template.html')
 .replace('/*DATA*/',()=>JSON.stringify(samples).replaceAll('<','\\u003c'))
 .replace('/*POLICY*/',()=>policy)
 .replace('/*UI*/',()=>read('view.js'))
for(const [dest,content] of [['v1.3/index.html',html],['v1.3/replay.json',JSON.stringify(results,null,2)+'\n']]){
 if(process.argv.includes('--check'))assert.equal(read(dest)===content,true,'Regenerate '+dest)
 else {fs.mkdirSync(path.dirname(file(dest)),{recursive:true});fs.writeFileSync(file(dest),content)}
}
console.log('30 matching v1.2 inputs and outputs. Changed:',results.filter(t=>t.changed).map(t=>t.id))
module.exports={evaluate,results,samples}
