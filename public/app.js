const $=id=>document.getElementById(id), dialog=document.querySelector('dialog')
const api=async(path,data)=>(await fetch('/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})).json()
const fmt=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
let lines=[],idx=-1,t=0,playing=false,rate=1,player,last=0,rec,spoken=-1
const on=id=>$(id).classList.contains('on')
function paint(){
 $('play').innerHTML='<i data-lucide="'+(playing?'pause':'play')+'"></i>'
 $('play').ariaLabel=playing?'Pause':'Play'
 $('center').hidden=!!player||playing
 lucide.createIcons()
}
function speak(){
 speechSynthesis.cancel()
 const u=new SpeechSynthesisUtterance(lines[idx].text)
 u.lang='ja-JP';u.rate=rate;spoken=idx
 u.onerror=e=>{if(!player&&spoken===idx&&!['interrupted','canceled'].includes(e.error)){pause();alert('Enable a Japanese speech voice in your browser or system for this sample.')}}
 speechSynthesis.speak(u)
}
function pause(){
 saveProgress()
 playing=false;spoken=-1;speechSynthesis.cancel();player?.pauseVideo();paint()
}
function start(){
 if(t>=+$('bar').max) seek(0)
 playing=true;last=performance.now()
 if(player)player.playVideo()
 else speak()
 paint()
}
function focusLine(){
 const row=$('list').children[idx]
 if(row)$('list').scrollTop+=row.getBoundingClientRect().top-$('list').getBoundingClientRect().top-65
}
const pos={'名詞':'Noun','助詞':'Particle','形容詞':'Adjective','動詞':'Verb','助動詞':'Auxiliary','副詞':'Adverb','感動詞':'Interjection'}
function explainLine(){
 const line=lines[idx]
 $('detail').hidden=false
 $('detail').textContent=(line.note?line.note+'\n':'')+line.words.filter(w=>w[3]!=='記号').map(([s,k,r,p,b])=>s+'   ·   '+(pos[p]||p)+(b!==s?'   →   '+b:'')).join('\n')
}
function sync(){
 $('bar').value=t;$('now').textContent=fmt(t);$('total').textContent=fmt(+$('bar').max)
 if(!lines.length)return
 let i=Math.max(0,lines.findLastIndex(l=>l.t<=t))
 if(idx!==i){
 $('list').children[idx]?.classList.remove('active')
 idx=i;$('list').children[idx].classList.add('active')
 if(on('follow')&&!on('pin'))focusLine()
 if(on('explain'))explainLine()
 if(!player&&playing)speak()
 }
}
function seek(value){
 t=value;player?.seekTo(t,true);spoken=-1;sync()
 if(!player&&playing&&spoken!==idx)speak()
}
setInterval(()=>{
 if(!playing)return
 const clock=performance.now()
 if(player){t=player.getCurrentTime();if(Math.abs(t-lastSaved)>=5)saveProgress();$('bar').max=player.getDuration()||$('bar').max}
 else t+=(clock-last)*rate/1000
 last=clock
 if(!lines.length)return sync()
 const end=lines[idx+1]?.t??+$('bar').max
 if(on('repeat')&&t>=Math.min(lines[idx].end||end,end))return seek(lines[idx].t)
 if(t>=+$('bar').max){t=+$('bar').max;pause()}
 sync()
},80)
function span(cls,text,parent){
 const el=document.createElement('span');el.className=cls;el.textContent=text;parent.append(el);return el
}
function render(data){
 lines=data;idx=-1;t=0;$('list').replaceChildren()
 for(const id of ['repeat','pin','prev','next','explain'])$(id).disabled=!data.length
 if(!data.length){
 span('zh','Japanese captions unavailable. Import again with an SRT or VTT file to study along.',$('list'))
 $('detail').hidden=true
 }
 data.forEach(({words,t,zh},i)=>{
 const row=document.createElement('button');row.className='row'
 span('stamp',fmt(t),row)
 const body=span('','',row),group=span('words','',body)
 for(const [s,k,r,p] of words){
 const word=span('word','',group)
 word.style.setProperty('--mark',({'名詞':'#ffdb75','助詞':'#8edbd0','動詞':'#abd98e','助動詞':'#fcb69d'})[p]||'transparent')
 for(const [type,value] of [['em',k],['u',s],['sub',r]]){
 const el=document.createElement(type);el.textContent=value;word.append(el)}
 }
 span('zh',zh||'Translating…',body)
 row.onclick=()=>{seek(t);if(!playing)start()}
 $('list').append(row)
 })
 sync();paint()
}
$('play').onclick=()=>playing?pause():start()
$('center').onclick=start
$('bar').oninput=e=>seek(+e.target.value)
for(const [id,d] of [['prev',-1],['next',1]])$(id).onclick=()=>seek(lines[Math.max(0,Math.min(lines.length-1,idx+d))].t)
for(const id of ['pin','repeat','follow','explain'])$(id).onclick=()=>{
 $(id).classList.toggle('on')
 if(id==='pin')$('pin').lastChild.textContent=on(id)?'Unpin':'Pin line'
 if(id==='follow'||id==='pin')focusLine()
 if(id==='explain')on(id)?explainLine():$('detail').hidden=true
}
$('speed').onclick=()=>{
 const rates=player?player.getAvailablePlaybackRates():[.5,.75,1,1.25,1.5]
 rate=rates[(rates.indexOf(rate)+1)%rates.length]||1
 $('speed').firstChild.textContent=rate+'×';player?.setPlaybackRate(rate)
 if(!player&&playing)speak()
}
document.querySelectorAll('[data-key]').forEach(b=>b.onclick=()=>{
 b.classList.toggle('off');$('list').classList.toggle('no'+b.dataset.key);if(on('follow'))focusLine()
})
$('mic').onclick=async()=>{
 if(rec?.state==='recording')return rec.stop()
 pause()
 try{
 const stream=await navigator.mediaDevices.getUserMedia({audio:true})
 rec=new MediaRecorder(stream)
 rec.ondataavailable=e=>{
 const audio=new Audio(URL.createObjectURL(e.data));audio.controls=true
 $('explain').classList.remove('on');$('detail').hidden=false;$('detail').replaceChildren(audio)
 }
 rec.onstop=()=>{stream.getTracks().forEach(track=>track.stop());$('mic').lastChild.textContent='Shadow'}
 rec.start();$('mic').lastChild.textContent='Stop'
 }catch{alert('Allow microphone access to record your voice.')}
}
$('add').onclick=()=>{pause();dialog.showModal()}
$('closeBtn').onclick=()=>dialog.close()
function subtitles(text){
 const seconds=s=>s.replace(',','.').split(':').reduce((a,n)=>a*60+Number(n),0)
 return text.replaceAll('\r','').split(/\n\s*\n/).flatMap(block=>{
 const m=block.match(/([\d:.,]+)\s*-->\s*([\d:.,]+).*\n([\s\S]+)/)
 return m?[{t:seconds(m[1]),end:seconds(m[2]),text:m[3].replace(/<[^>]*>/g,'').trim()}]:[]
 })
}
async function translations(data){
 for(let i=0;i<data.length;i+=20){
 const batch=data.slice(i,i+20)
 const result=await api('translate',batch.map(l=>l.text.replace(/\s+/g,' '))).catch(()=>[])
 if(lines!==data)return
 batch.forEach((l,j)=>$('list').children[i+j].querySelector('.zh').textContent=result.length===batch.length?result[j]:'Translation unavailable')
 }
}
const prefix='kiku.video.'
let current='',lastSaved=0
const readVideo=id=>JSON.parse(localStorage.getItem(prefix+id)||'null')
function storeVideo(item){
 localStorage.setItem(prefix+item.id,JSON.stringify(item))
}
function saveProgress(){
 if(!current)return
 const item=readVideo(current)
 if(!item||item.time===t)return
 lastSaved=t
 storeVideo({...item,time:t,updated:Date.now()})
}
window.addEventListener('pagehide',saveProgress)
function showLibrary(){
 pause()
 const entries=$('entries')
 entries.replaceChildren()
 const videos=Object.keys(localStorage).filter(k=>k.startsWith(prefix))
 .map(k=>readVideo(k.slice(prefix.length))).sort((a,b)=>b.updated-a.updated)
 if(!videos.length)entries.textContent='Import a YouTube link to save your first video.'
 for(const item of videos){
 const row=document.createElement('button')
 const img=new Image()
 img.src='https://i.ytimg.com/vi/'+item.id+'/mqdefault.jpg';img.alt=''
 row.append(img)
 const label=span('',item.title||item.id,row)
 span('status',(item.time?'Resume at '+fmt(item.time):'Saved')+' · '+new Date(item.updated).toLocaleDateString(),label)
 row.onclick=()=>{
 $('shelf').close();$('url').value='https://youtu.be/'+item.id
 $('file').value='';dialog.showModal();$('load').click()
 }
 entries.append(row)
 }
 $('shelf').showModal()
}
$('library').onclick=showLibrary
$('dismiss').onclick=()=>$('shelf').close()
$('save').onclick=()=>importVideo(true)
$('load').onclick=()=>importVideo(false)
async function importVideo(later){
 $('save').disabled=$('load').disabled=true;$('err').textContent=''
 try{
 const id=$('url').value.trim().match(/(?:v=|youtu\.be\/|shorts\/|embed\/|^)([\w-]{11})(?:[?&#/]|$)/)?.[1]
 if(!id)throw Error('Enter a YouTube video link.')
 const item={id,time:0,...readVideo(id),updated:Date.now()}
 const file=$('file').files[0]
 if(file){
 item.lines=subtitles(await file.text())
 if(!item.lines.length)throw Error('No readable subtitles. Check the SRT or VTT file.')
 }
 storeVideo(item)
 $('file').value=''
 if(later){
 dialog.close();showLibrary()
 if(!item.title)fetch('https://www.youtube.com/oembed?format=json&url='+encodeURIComponent('https://youtu.be/'+id))
 .then(r=>r.json()).then(({title})=>{
 storeVideo({...readVideo(id),title})
 if($('shelf').open)showLibrary()
 }).catch(()=>{})
 return
 }
 $('load').textContent='Loading captions…'
 let data=await api('lesson',{id,lines:item.lines})
 if(data.error)data=[]
 if(!window.YT?.Player)await new Promise((resolve,reject)=>{
 window.onYouTubeIframeAPIReady=resolve
 const s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';s.onerror=()=>reject(Error('YouTube unavailable'));document.head.append(s)
 setTimeout(()=>reject(Error('YouTube did not respond.')),15000)
 })
 pause();current='';player?.destroy()
 player=new YT.Player('embed',{videoId:id,playerVars:{playsinline:1,start:Math.floor(item.time)},events:{
 onReady:({target})=>{
 $('bar').max=target.getDuration()||data.at(-1)?.end||1
 $('tag').textContent='YOUTUBE　 /　 JAPANESE';$('titleText').textContent=target.getVideoData().title||'YouTube listening'
 current=id;lastSaved=item.time
 storeVideo({...item,title:target.getVideoData().title||item.title})
 rate=1;$('speed').firstChild.textContent='1×';render(data)
 t=item.time;sync();if(on('follow')&&idx>=0)focusLine()
 dialog.close();translations(data)
 },
 onStateChange:e=>{playing=e.data===1;if(e.data===2||playing||e.data===0){t=e.data===0?0:e.target.getCurrentTime();sync();saveProgress()}paint()},
 onError:()=>{$('err').textContent='YouTube cannot play this embed. Try another video.';dialog.showModal()}
 }})
 }catch(e){$('err').textContent=e.message}
 finally{$('save').disabled=$('load').disabled=false;$('load').textContent='Load video'}
}
paint();api('lesson',{}).then(data=>{
 render(data)
 const video=new URLSearchParams(location.search).get('v')
 if(video){$('url').value=video;$('add').click();$('load').click()}
})
