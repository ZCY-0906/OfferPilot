const fs=require('node:fs'),path=require('node:path')
const file=name=>path.join(__dirname,name)
const read=name=>fs.readFileSync(file(name),'utf8').replace(/\r\n/g,'\n')
let html=read('page.html')
for(const [key,name] of Object.entries({STYLE:'style.css',CORE:'evidence.js',VIEW:'view.js'})){
 if(!html.includes('/*'+key+'*/'))throw Error('Missing '+key)
 html=html.replace('/*'+key+'*/',()=>read(name))
}
if(process.argv.includes('--check')){
 if(html!==read('index.html'))throw Error('Run node interviewer/v1.4/build.cjs')
}else fs.writeFileSync(file('index.html'),html)
