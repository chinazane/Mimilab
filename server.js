const app=require('express')(), {fetchTranscript}=require('youtube-transcript')
const fs=require('node:fs/promises')
async function captions(id){
 const path=__dirname+'/.captions/'+id+'.json'
 try{return JSON.parse(await fs.readFile(path,'utf8'))}catch{}
 const signal=AbortSignal.timeout(240000)
 const track=await fetchTranscript(id,{lang:'ja',fetch:(url,opts)=>fetch(url,{...opts,signal})})
 if(track.length){
 await fs.mkdir(__dirname+'/.captions',{recursive:true})
 await fs.writeFile(path,JSON.stringify(track)).catch(console.warn)
 }
 return track
}
const {toHiragana,toRomaji}=require('wanakana')
const {translate}=require('@vitalets/google-translate-api')
app.use(require('express').static('public'),require('express').json({limit:'1mb'}))
app.get('/icons.js',(_,res)=>res.sendFile(__dirname+'/node_modules/lucide/dist/umd/lucide.min.js'))
require('kuromoji').builder({dicPath:'node_modules/kuromoji/dict'}).build((err,tokenizer)=>{
 if(err) throw err
 app.post('/lesson',async({body:{id,lines}},res)=>{
 try{
 if(id && !/^[\w-]{11}$/.test(id)) throw Error()
 if(!id) lines=require('./lesson.json').map(([text,zh,note],i)=>({text,zh,note,t:i*5}))
 else if(!lines){
 const track=await captions(id)
 const scale=track.some(c=>c.duration>100)||track.every(c=>Number.isInteger(c.duration)&&Number.isInteger(c.offset))&&track.some(c=>c.duration>30)?1000:1
 lines=track.map(c=>({text:c.text,t:c.offset/scale,end:(c.offset+c.duration)/scale}))
 }
 if(!lines.length) throw Error()
 res.json(lines.map(line=>({...line,words:tokenizer.tokenize(line.text).map(w=>{
 const s=w.surface_form,k=toHiragana(w.reading||s)
 return [s,/[一-龯々]/.test(s)?k:'',w.pos==='記号'?'':toRomaji(w.pronunciation&&w.pos==='助詞'?w.pronunciation:k),w.pos,w.basic_form==='*'?s:w.basic_form]
 })})))
 }catch{res.status(422).json({error:'Cannot access Japanese captions. Attach a Japanese SRT or VTT file and try again.'})}
 })
 app.post('/translate',async(req,res)=>{
 try{res.json((await translate(req.body.join('\n'),{from:'ja',to:'zh-CN',fetchOptions:{signal:AbortSignal.timeout(10000)}})).text.split('\n'))}
 catch{res.json([])}
 })
 const port=Number(process.env.PORT||3142)
 app.listen(port,process.env.PORT?'0.0.0.0':'127.0.0.1',()=>console.log('MimiLab listening on',port))
})
