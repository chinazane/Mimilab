const $=id=>document.getElementById(id), dialog=document.querySelector('dialog')
const api=async(path,data)=>(await fetch('/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})).json()
let lessonURL='/lesson'
const names=new Intl.DisplayNames(['en'],{type:'language'})
function languageName(code){
 if(code==='auto')return 'Auto'
 try{return names.of(code)||code}catch{return code}
}
const codes='af am ar as az be bg bn bo br bs ca ceb co cs cy da de el en eo es et eu fa fi fil fr fy ga gd gl gu ha haw he hi hmn hr ht hu hy id ig is it ja jv ka kk km kn ko ku ky la lb lo lt lv mg mi mk ml mn mr ms mt my ne nl no ny pa pl ps pt pt-BR ro ru sd si sk sl sm sn so sq sr st su sv sw ta te tg th tk tl tr tt ug uk ur uz vi xh yi yo zh zh-CN zh-Hans zh-Hant zh-TW zu'.split(' ')
for(const select of [$('sourceLang'),$('targetLang')]){
 for(const code of codes.sort((a,b)=>languageName(a).localeCompare(languageName(b))))select.add(new Option(languageName(code),code))
 select.add(new Option('Other language code…','other'))
 const input=document.createElement('input')
 input.placeholder='e.g. en-GB';input.hidden=true
 select.after(input)
 select.onchange=()=>{input.hidden=select.value!=='other'}
}
function setLanguages(item={}){
 for(const [select,code] of [[$('sourceLang'),item.source||'auto'],[$('targetLang'),item.target||'zh-CN']]){
 select.value=code
 if(!select.value){select.value='other';select.nextSibling.value=code}
 select.onchange()
 }
}
function language(id){
 const select=$(id)
 if(select.value!=='other')return select.value
 const code=select.nextSibling.value.trim()
 if(!/^[a-z]{2,3}(-[a-zA-Z0-9]{2,8}){0,3}$/.test(code))throw Error('Enter a language code such as en or en-GB.')
 return Intl.getCanonicalLocales(code)[0]
}
setLanguages()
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
 if(!row)return
 if(window.matchMedia('(max-width:850px) and (orientation:portrait)').matches){
 const stageBottom=$('stage').getBoundingClientRect().bottom
 window.scrollBy({top:row.getBoundingClientRect().top-Math.max(72,stageBottom+8),behavior:'smooth'})
 }else $('list').scrollTop+=row.getBoundingClientRect().top-$('list').getBoundingClientRect().top-(window.innerWidth<=850?4:65)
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
function render(data,position=0,target='zh-CN'){
 const japanese=!!data[0]?.words
 for(const key of ['furi','roma'])document.querySelector('[data-key='+key+']').hidden=!japanese
 $('explain').hidden=!japanese
 if(!japanese)$('explain').classList.remove('on')
 const toggle=document.querySelector('[data-key=zh]')
 toggle.hidden=target==='off'||!data.length
 toggle.textContent=target==='off'?'Translation':languageName(target)

 lines=data;idx=-1;t=position;$('list').replaceChildren()
 for(const id of ['repeat','pin','prev','next','explain'])$(id).disabled=!data.length
 if(!data.length){
 span('zh','Captions unavailable. Import again with an SRT or VTT file to study along.',$('list'))
 $('detail').hidden=true
 }
 data.forEach(({words,t,zh,text,lang},i)=>{
 const row=document.createElement('button');row.className='row'
 span('stamp',fmt(t),row)
 const body=span('','',row),group=span(words?'words':'original',words?'':text,body)
 if(!words){group.dir='auto';if(lang!=='auto')group.lang=lang}

 for(const [s,k,r,p] of words||[]){
 const word=span('word','',group)
 word.style.setProperty('--mark',({'名詞':'#ffdb75','助詞':'#8edbd0','動詞':'#abd98e','助動詞':'#fcb69d'})[p]||'transparent')
 for(const [type,value] of [['em',k],['u',s],['sub',r]]){
 const el=document.createElement(type);el.textContent=value;word.append(el)}
 }
 if(target!=='off')span('zh',zh||'Translating…',body).dir='auto'
 row.onclick=()=>{seek(t);if(!playing)start()}
 const cue=document.createElement('div')
 cue.className='cue'
 const mark=document.createElement('button')
 mark.className='mark'
 mark.innerHTML='<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg>'
 mark.onclick=()=>newCard(i)
 cue.append(row,mark)
 $('list').append(cue)
 })
 refreshMarks()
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
function videoId(){
 const podcast=podcastLink()
 if(podcast)return podcast.id
 return $('url').value.trim().match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/|^)([\w-]{11})(?:[?&#/]|$)/)?.[1]
}
$('url').oninput=()=>{ $('podHint').hidden=!podcastLink();setLanguages(readVideo(videoId())||{}) }
$('add').onclick=()=>{pause();$('err').textContent='';$('url').value=current?readVideo(current)?.link||'https://youtu.be/'+current:'';$('url').oninput();dialog.showModal()}
$('closeBtn').onclick=()=>dialog.close()
function subtitles(text){
 const seconds=s=>s.replace(',','.').split(':').reduce((a,n)=>a*60+Number(n),0)
 return text.replaceAll('\r','').split(/\n\s*\n/).flatMap(block=>{
 const m=block.match(/([\d:.,]+)\s*-->\s*([\d:.,]+).*\n([\s\S]+)/)
 return m?[{t:seconds(m[1]),end:seconds(m[2]),text:m[3].replace(/<[^>]*>/g,'').trim()}]:[]
 })
}
async function translateBatch(text,from,to){
 if(!['localhost','127.0.0.1'].includes(location.hostname))return api('translate',{text,from,to})
 const url=new URL('https://translate.googleapis.com/translate_a/single')
 url.search=new URLSearchParams({client:'gtx',sl:from,tl:to,dt:'t',q:text.join('\n')})
 const response=await fetch(url,{signal:AbortSignal.timeout(10000),referrerPolicy:'no-referrer'})
 const result=await response.json()
 return result[0].map(part=>part[0]).join('').split('\n')
}
async function translations(data,to){
 if(to==='off')return
 const source=data[0].lang||'auto'
 const normalize=code=>code==='zh-Hant'?'zh-TW':code==='zh-Hans'?'zh-CN':code.startsWith('zh-')?code:code.split('-')[0]
 const from=normalize(source)
 to=normalize(to)

 for(let i=0;i<data.length;i+=20){
 const batch=data.slice(i,i+20)
 const result=from===to?batch.map(l=>l.text):await translateBatch(batch.map(l=>l.text.replace(/\s+/g,' ')),from,to).catch(()=>[])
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
 if(!videos.length)entries.textContent='Import a YouTube or Apple Podcasts link to save your first lesson.'
 for(const item of videos){
 const row=document.createElement('button')
 const img=new Image()
 if(item.link)img.className='podCover'
 img.src=item.link?item.artwork||'':'https://i.ytimg.com/vi/'+item.id+'/mqdefault.jpg';img.alt=''
 row.append(img)
 const label=span('',item.title||item.id,row)
 span('status',(item.time?'Resume at '+fmt(item.time):'Saved')+' · '+new Date(item.updated).toLocaleDateString(),label)
 row.onclick=()=>{
 $('shelf').close();setLanguages(item);$('url').value=item.link||'https://youtu.be/'+item.id;$('podHint').hidden=!item.link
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
let captionController
async function waitForCaptions(item,report){
 captionController?.abort()
 const controller=captionController=new AbortController()
 const started=Date.now()
 const deadline=started+240000
 const timeout=setTimeout(()=>controller.abort(),240000)
 let attempt=0,retryAt=0,reason=''
 const update=()=>{
 const now=Date.now()
 const task=item.lines?'Processing subtitles':'Requesting captions'
 const status=retryAt?reason+' Retrying in '+Math.max(1,Math.ceil((retryAt-now)/1000))+'s':task
 report(status+' · Attempt '+attempt+' · '+fmt(Math.floor((now-started)/1000))+' elapsed')
 }
 const timer=setInterval(update,1000)
 const body=JSON.stringify({id:item.id,lines:item.lines,lang:item.source})
 try{
 const key='/saved-captions/'+item.id+'/'+item.source
 const cache=!item.lines&&window.caches?await caches.open('mimilab-captions-v1').catch(()=>null):null
 if(cache){
 const saved=await cache.match(key).catch(()=>null)
 if(saved)return saved.json()
 }
 while(!controller.signal.aborted&&Date.now()<deadline){
 attempt++
 retryAt=0
 update()
 try{
 const response=await fetch(lessonURL,{method:'POST',headers:{'Content-Type':'application/json'},body,signal:controller.signal})
 const data=await response.json()
 if(controller.signal.aborted||Date.now()>=deadline)break
 if(Array.isArray(data)&&data.some(line=>line.text?.trim())){
 if(cache)cache.put(key,new Response(JSON.stringify(data))).catch(()=>{})
 return data
 }
 if(response.status>=400&&response.status<500&&response.status!==408)return data
 reason=data?.error||'No caption text received.'
 }catch(error){
 if(controller.signal.aborted)break
 reason=error.name==='SyntaxError'?'Incomplete caption response.':'Cannot reach MimiLab.'
 }
 const delay=Math.min(2000*2**(attempt-1),15000,deadline-Date.now())
 if(delay<=0)break
 retryAt=Date.now()+delay
 update()
 await new Promise(resolve=>{
 const done=()=>{clearTimeout(id);controller.signal.removeEventListener('abort',done);resolve()}
 const id=setTimeout(done,delay)
 controller.signal.addEventListener('abort',done,{once:true})
 })
 }
 return {error:'No captions received within 4 minutes. Playback is still available.'}
 }finally{
 clearTimeout(timeout)
 clearInterval(timer)
 }
}
async function importVideo(later,position){
 $('save').disabled=$('load').disabled=true;$('err').textContent=''
 try{
 const id=videoId()
 const podcast=podcastLink()
 if(!id)throw Error(podcast?'Share an individual episode, not the show page.':'Enter a YouTube or Apple Podcasts episode link.')
 const item={id,time:0,...readVideo(id),source:language('sourceLang'),target:language('targetLang'),updated:Date.now()}
 if(podcast){
 if(!item.audio||item.resolvedAt<=Date.now()-3600000||!item.resolvedAt){
 const info=await lookupPodcast(podcast.link,later||!!item.audio)
 if(!dialog.open||podcastLink()?.link!==podcast.link)return
 if(info?.audio)Object.assign(item,info,{resolvedAt:Date.now()})
 else if(!item.audio)item.title='Apple Podcasts · Episode '+id.slice(8)+' (pending)'
 }
 item.link=podcast.link
 if(item.generated&&readVideo(id)?.source!==item.source)delete item.lines
 }
 if(position!==undefined)item.time=position
 const file=$('file').files[0]
 if(file){
 delete item.generated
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
 if(podcast)return openPodcast(item)
 $('load').textContent='Loading video…'
 let progress='Requesting captions…',statusLabel
 function report(message){
 progress=message
 if(statusLabel)statusLabel.textContent=message
 }
 const firstRequest=waitForCaptions(item,report)
 if(!window.YT?.Player)await new Promise((resolve,reject)=>{
 window.onYouTubeIframeAPIReady=resolve
 const s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';s.onerror=()=>reject(Error('YouTube unavailable'));document.head.append(s)
 setTimeout(()=>reject(Error('YouTube did not respond.')),15000)
 })
 pause();current='';player?.destroy()
 if(!$('embed')){const embed=document.createElement('div');embed.id='embed';$('stage').append(embed)}
 player=new YT.Player('embed',{videoId:id,playerVars:{playsinline:1,start:Math.floor(item.time)},events:{
 onReady:async({target})=>{
 if(target!==player)return
 $('bar').max=target.getDuration()||item.time+1
 $('tag').textContent='YOUTUBE';$('titleText').textContent=target.getVideoData().title||'YouTube listening'
 current=id;lastSaved=item.time
 storeVideo({...item,title:target.getVideoData().title||item.title})
 rate=1;$('speed').firstChild.textContent='1×';render([],item.time)
 statusLabel=$('list').firstChild
 statusLabel.textContent=progress
 dialog.close()
 async function showCaptions(request){
 const data=await request
 if(target!==player||current!==id)return
 if(!Array.isArray(data)||!data.length){
 const status=$('list').firstChild
 status.textContent=data?.error||'Could not reach the MimiLab server. Playback is still available.'
 const retry=document.createElement('button')
 retry.textContent='Retry captions'
 if(data?.retryAfter){
 const available=Date.now()+data.retryAfter*1000
 const tick=()=>{
 const left=Math.ceil((available-Date.now())/1000)
 retry.disabled=left>0
 retry.textContent=left>0?'Retry in '+fmt(left):'Retry captions'
 if(left>0&&target===player)setTimeout(tick,1000)
 }
 tick()
 }
 retry.onclick=()=>{
 status.textContent='Loading captions…'
 showCaptions(waitForCaptions(item,report))
 }
 const attach=document.createElement('button')
 attach.textContent='Attach SRT or VTT'
 attach.onclick=()=>{$('add').click();$('file').click()}
 status.append(retry,attach)
 return
 }
 $('bar').max=target.getDuration()||data.at(-1).end||1
 $('tag').textContent='YOUTUBE　 /　 '+languageName(data[0].lang||'auto').toUpperCase()
 render(data,t,item.target)
 translations(data,item.target)
 }
 await showCaptions(firstRequest)
 },
 onStateChange:e=>{playing=e.data===1;if(e.data===2||playing||e.data===0){t=e.data===0?0:e.target.getCurrentTime();sync();saveProgress()}paint()},
 onError:()=>{captionController?.abort();$('err').textContent='YouTube cannot play this embed. Try another video.';dialog.showModal()}
 }})
 }catch(e){if($('load').textContent==='Loading video…')captionController?.abort();$('err').textContent=e.message}
 finally{$('save').disabled=$('load').disabled=false;$('load').textContent='Open lesson'}
}
paint();fetch('/lesson',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}).then(async response=>{
 if(['3141','3142','3145'].includes(location.port)&&!response.headers?.has('X-MimiLab-Captions'))lessonURL='http://127.0.0.1:3147/lesson'
 const data=await response.json()
 const sample=Number(new URLSearchParams(location.search).get('sample'))
 if(current)return
 render(data,data.some(l=>l.t===sample)?sample:0)
 const video=new URLSearchParams(location.search).get('v')
 if(video){$('add').click();$('url').value=video;$('url').oninput();$('load').click()}
})

// Flashcards stay in the same browser as the video library.
const cardKey='mimilab.cards.v1'
let cards=JSON.parse(localStorage.getItem(cardKey)||'[]')
let draft,cardIndex=0,showAnswer=false
function refreshMarks(){
 $('cardCount').textContent=cards.length
 $('cardCount').hidden=!cards.length
 const saved=new Set(cards.filter(c=>c.video===current).map(c=>c.time))
 $('list').querySelectorAll('.mark').forEach((mark,i)=>{
 const marked=saved.has(lines[i].t)
 mark.classList.toggle('saved',marked)
 mark.title=(marked?'Saved here · Add another flashcard':'Add flashcard')+' · '+fmt(lines[i].t)
 mark.setAttribute('aria-label',mark.title)
 })
}
function writeCards(next){
 try{localStorage.setItem(cardKey,JSON.stringify(next))}
 catch{alert('Browser storage is full or unavailable. Your cards have not changed.');return false}
 cards=next
 refreshMarks()
 return true
}
function newCard(i){
 pause()
 const line=lines[i]
 const translation=$('list').children[i].querySelector('.zh')?.textContent
 const meaning=translation&&!['Translating…','Translation unavailable'].includes(translation)?translation:''
 draft={video:current,time:line.t,title:$('titleText').textContent,sentence:line.text,context:meaning}
 $('editorTitle').textContent='New flashcard'
 $('cardSource').textContent=fmt(line.t)+' · Select a word or edit the front to save a phrase.'
 $('cardChoices').hidden=false
 const choices=$('wordChoices')
 choices.replaceChildren()
 function choose(button,text,answer){
 $('cardChoices').querySelector('.on')?.classList.remove('on')
 button.classList.add('on')
 $('frontText').value=text
 $('backText').value=answer
 $('cardMessage').textContent=''
 }
 $('wholeLine').onclick=()=>choose($('wholeLine'),line.text,meaning)
 $('wholeLine').click()
 const tokens=line.words||(Intl.Segmenter
 ?[...new Intl.Segmenter(undefined,{granularity:'word'}).segment(line.text)].filter(part=>part.isWordLike).map(part=>[part.segment])
 :line.text.split(/\s+/).map(word=>[word]))
 for(const [word,kana,romaji,part] of tokens){
 if(part==='記号')continue
 const button=document.createElement('button')
 button.textContent=word
 button.dir='auto'
 button.onclick=()=>choose(button,word,[kana,romaji].filter(Boolean).join(' · '))
 choices.append(button)
 }
 $('cardEditor').showModal()
}
$('cardForm').onsubmit=e=>{
 e.preventDefault()
 const front=$('frontText').value.trim(),back=$('backText').value.trim()
 const next={...draft,front,back}
 const duplicate=cards.some((c,i)=>i!==draft.edit&&c.video===draft.video&&c.time===draft.time&&c.front===front)
 if(!front||duplicate){
 $('cardMessage').textContent=duplicate?'This card is already saved for this line.':'Enter a word or sentence.'
 return
 }
 if(!back&&front===draft.sentence&&!draft.context){
 $('cardMessage').textContent='Add a meaning or note for the answer.'
 return
 }
 const editing=draft.edit!==undefined
 delete next.edit
 if(!writeCards(editing?cards.map((c,i)=>i===draft.edit?next:c):[next,...cards]))return
 $('cardEditor').close()
 if(editing)reviewCard(cardIndex)
}
function reviewCard(index){
 showAnswer=false
 $('review').hidden=!cards.length
 if(!cards.length){
 $('cardPosition').textContent='Tap the bookmark beside a transcript line to save a sentence, word or phrase. Cards stay in this browser.'
 return
 }
 cardIndex=(index+cards.length)%cards.length
 const card=cards[cardIndex]
 $('cardPosition').textContent=(cardIndex+1)+' of '+cards.length+' · Saved in this browser'
 $('previousCard').disabled=$('nextCard').disabled=cards.length===1
 $('cardOrigin').textContent='▶ '+fmt(card.time)+' · '+card.title
 $('flip').onclick=()=>{showAnswer=!showAnswer;draw()}
 function draw(){
 $('cardSide').textContent=showAnswer?'Answer':'Front'
 $('face').textContent=showAnswer?card.back||card.context||card.sentence:card.front
 $('example').textContent=showAnswer&&card.front!==card.sentence?
 [card.sentence,card.context].filter(s=>s&&s!==$('face').textContent).join('\n'):''
 $('flipHint').textContent=showAnswer?'Show front':'Reveal answer'
 }
 draw()
}
$('deckBtn').onclick=()=>{pause();reviewCard(0);$('deck').showModal()}
$('previousCard').onclick=()=>reviewCard(cardIndex-1)
$('nextCard').onclick=()=>reviewCard(cardIndex+1)
$('editCard').onclick=()=>{
 draft={...cards[cardIndex],edit:cardIndex}
 $('cardChoices').hidden=true
 $('editorTitle').textContent='Edit flashcard'
 $('cardSource').textContent=draft.sentence
 $('frontText').value=draft.front
 $('backText').value=draft.back
 $('cardMessage').textContent=''
 $('cardEditor').showModal()
}
$('removeCard').onclick=()=>{
 if(confirm('Remove this flashcard?')&&writeCards(cards.filter((_,i)=>i!==cardIndex)))reviewCard(Math.min(cardIndex,cards.length-1))
}
$('cardOrigin').onclick=()=>{
 const card=cards[cardIndex]
 $('deck').close()
 if(card.video===current){seek(card.time);start();focusLine();return}
 if(!card.video){location.href=location.pathname+'?sample='+card.time;return}
 const item=readVideo(card.video)
 setLanguages(item||{})
 $('url').value=item?.link||'https://youtu.be/'+card.video;$('podHint').hidden=!item?.link
 $('file').value=''
 dialog.showModal()
 importVideo(false,card.time)
}
for(const button of document.querySelectorAll('.cardClose'))button.onclick=()=>button.closest('dialog').close()
refreshMarks()
