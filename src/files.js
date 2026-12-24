// Local-only import. No network dependency and no document uploads.
const readMaterial = (() => {
  const decoder = new TextDecoder()
  let archive, pdfLib, ocrPromise, queue = Promise.resolve(), idle
  const problem = message => { throw new Error(message) }
  const pack = () => archive ||= JSON.parse(document.getElementById('file-pack').textContent)
  async function decompress(data,format,cap=24e6) {
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream(format)).getReader()
    const chunks=[]
    let size=0
    for (;;) {
      const {done,value}=await stream.read()
      if(done)break
      if((size+=value.length)>cap){await stream.cancel();problem('解压后内容过大，请精简文件。')}
      chunks.push(value)
    }
    return new Uint8Array(await new Blob(chunks).arrayBuffer())
  }
  const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
  const asset=key=>decompress(decode(pack()[key]),'gzip')
  const scriptURL=parts=>URL.createObjectURL(new Blob(parts,{type:'text/javascript'}))
  async function word(buf){
    // DOCX is a ZIP container. Only expand the document body, never macros or links.
    const view=new DataView(buf),u16=p=>view.getUint16(p,true),u32=p=>view.getUint32(p,true)
    let e=buf.byteLength-22
    while(e>=0 && e>=buf.byteLength-65558 && u32(e)!==0x06054b50)e--
    if(e<0||u32(e)!==0x06054b50)problem('无法打开此 Word 文件。请以未加密的 DOCX 格式另存。')
    let p=u32(e+16)
    for(let n=0;n<u16(e+10);n++){
      if(u32(p)!==0x02014b50)break
      const filename=decoder.decode(new Uint8Array(buf,p+46,u16(p+28)))
      if(filename==='word/document.xml'){
        const off=u32(p+42),compression=u16(p+10)
        if(u16(p+8)&1||![0,8].includes(compression))problem('不支持加密文档或此压缩方式。')
        const raw=new Uint8Array(buf,off+30+u16(off+26)+u16(off+28),u32(p+20))
        const xml=decoder.decode(compression?await decompress(raw,'deflate-raw',10e6):raw)
        if(/<!DOCTYPE/i.test(xml))problem('不支持此 XML 结构。')
        const doc=new DOMParser().parseFromString(xml,'application/xml')
        return [...doc.getElementsByTagNameNS('*','p')].map(par=>
          [...par.getElementsByTagNameNS('*','t')].map(t=>t.textContent).join('')).join('\n')
      }
      p+=46+u16(p+28)+u16(p+30)+u16(p+32)
    }
    problem('没有找到正文。请使用 DOCX、PDF 或粘贴文字。')
  }
  async function loadOCR(){
    const [api,runner,core,binary]=await Promise.all(['ocr','worker','core','wasm'].map(asset))
    if(!window.Tesseract){
      const url=scriptURL([api])
      try{
        await new Promise((resolve,reject)=>{
          const s=document.createElement('script')
          s.onload=resolve;s.onerror=reject;s.src=url
          document.head.append(s)
        })
      }finally{URL.revokeObjectURL(url)}
    }
    const data=pack()
    // Resolve the language paths entirely inside the worker. Block remote fallback.
    const prelude='const data='+JSON.stringify({eng:data.eng,chi_sim:data.chi_sim})+
      '; const decodeBase=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));'+
      'self.fetch=async url=>{const lang=String(url).split("/").pop().split(".")[0];if(!Object.hasOwn(data,lang))throw Error("offline");return new Response(decodeBase(data[lang]))};\n'
    let chars=''
    for(let i=0;i<binary.length;i+=0x4000)chars+=String.fromCharCode(...binary.subarray(i,i+0x4000))
    const wasm='const factory=TesseractCore; self.TesseractCore=opts=>factory({...opts,wasmBinary:decodeBase("'+btoa(chars)+'")});\n'
    const url=scriptURL([prelude,core,'\n;',wasm,runner])
    try {
      return await window.Tesseract.createWorker('chi_sim+eng',1,{
        workerPath:url,workerBlobURL:false,corePath:url,langPath:'https://offline.invalid',
        cacheMethod:'none',gzip:true,errorHandler:()=>{}
      })
    }finally{URL.revokeObjectURL(url)}
  }
  async function ocr(canvas,progress){
    progress('正在本机识别文字…')
    const task=async()=>{
      clearTimeout(idle)
      let timer
      try{
        const worker=ocrPromise ||= loadOCR()
        const result=await Promise.race([worker.then(w=>w.recognize(canvas)),
          new Promise((_,reject)=>timer=setTimeout(()=>reject(Error('识别超时，试试裁剪截图或粘贴文字。')),75000))])
        return result.data.text.replace(/([\u3400-\u9fff]) +(?=[\u3400-\u9fff])/g,'$1')
      }catch(e){
        ocrPromise?.then(w=>w.terminate()).catch(()=>{})
        ocrPromise=null
        throw e
      }finally{
        clearTimeout(timer)
        idle=setTimeout(()=>{ocrPromise?.then(w=>w.terminate()).catch(()=>{});ocrPromise=null},30000)
      }
    }
    const ready=queue.then(task);queue=ready.catch(()=>{})
    return ready
  }
  function canvas(w,h){
    const el=document.createElement('canvas')
    el.width=Math.ceil(w);el.height=Math.ceil(h)
    const ctx=el.getContext('2d',{alpha:false})
    ctx.fillStyle='#fff';ctx.fillRect(0,0,el.width,el.height)
    return el
  }
  async function photo(file,progress){
    const im=await createImageBitmap(file)
    const scale=Math.min(2,1800/im.width,3400/im.height)
    const el=canvas(im.width*scale,im.height*scale)
    el.getContext('2d').drawImage(im,0,0,el.width,el.height);im.close()
    return ocr(el,progress)
  }
  async function loadPDF(){
    const url=scriptURL([await asset('pdf')])
    try{
      const api=await import(url)
      api.GlobalWorkerOptions.workerSrc=scriptURL([await asset('pdfWorker')])
      return api
    }finally{URL.revokeObjectURL(url)}
  }
  async function pdf(buf,progress){
    const api=await (pdfLib ||= loadPDF())
    const job=api.getDocument({data:buf,isEvalSupported:false,disableAutoFetch:true,useSystemFonts:true,enableXfa:false,useWasm:false})
    try{
      const doc=await job.promise,out=[]
      if(doc.numPages>12)problem('最多支持 12 页，请选择需要分析的页面。')
      for(let n=1;n<=doc.numPages;n++){
        const note=s=>progress('第 '+n+' / '+doc.numPages+' 页 · '+s)
        note('提取文字…')
        const page=await doc.getPage(n),items=(await page.getTextContent()).items
        let text='',lastY
        for(const t of items){
          if(!t.str)continue
          const y=t.transform[5]
          if(lastY!==undefined&&Math.abs(y-lastY)>Math.max(3,t.height*.6))text+='\n'
          text+=t.str+(t.hasEOL?'\n':'')
          lastY=y
        }
        if(text.trim().length<25||text.includes('�')){
          const v=page.getViewport({scale:1})
          const viewport=page.getViewport({scale:Math.min(2.5,1800/v.width,3400/v.height)})
          const el=canvas(viewport.width,viewport.height)
          await page.render({viewport,canvasContext:el.getContext('2d')}).promise
          const result=await ocr(el,note)
          if(result.trim().length>text.trim().length||text.includes('�'))text=result
        }
        out.push(text);page.cleanup()
      }
      return out.join('\n')
    }finally{await job.destroy()}
  }
  return async function read(file,progress=()=>{}){
    if(!file||!file.size)problem('文件为空，请重新选择。')
    if(file.size>12*1024*1024)problem('文件超过 12 MB，请压缩后再试。')
    const ext=file.name.split('.').pop().toLowerCase()
    progress('正在读取文件…')
    let raw
    if(['png','jpg','webp','jpeg'].includes(ext))raw=await photo(file,progress)
    else if(ext==='pdf')raw=await pdf(await file.arrayBuffer(),progress)
    else if(ext==='docx')raw=await word(await file.arrayBuffer())
    else if(['md','txt'].includes(ext)){
      raw=await file.text()
      if(raw.includes('�'))raw=new TextDecoder('gb18030').decode(await file.arrayBuffer())
    }else problem('支持 PDF、DOCX、TXT、MD 和常见截图。旧版 .doc 请另存为 DOCX。')
    const out=raw.replace(/\r/g,'').replace(/\n{3,}/g,'\n\n').trim()
    if(!out)problem('没有识别出文字。请换用清晰截图、文字版 PDF 或直接粘贴。')
    if(out.length>20000)problem('超过 2 万字，请精简后再导入。')
    return out
  }
})()
