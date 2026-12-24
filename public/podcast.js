function podcastLink(){
 const value=$('url').value.trim()
 if(!/^https:\/\/podcasts\.apple\.com\//i.test(value))return
 let url
 try{url=new URL(value)}catch{return}
 const id=url.searchParams.get('i')
 return {link:url.href,id:/^\d+$/.test(id)?'podcast-'+id:null}
}

async function lookupPodcast(link,allowPending){
 for(let attempt=1;attempt<=2;attempt++){
  const button=$('load')
  button.textContent=attempt===1?'Finding episode…':'Retrying Apple…'
  const response=await fetch('/podcast',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({link}),signal:AbortSignal.timeout(35000)}).catch(()=>null)
  const info=await response?.json().catch(()=>null)
  if(info?.audio)return info
  if(response?.status===400||response?.status===422)throw Error(info?.error||'Check the episode link.')
  if(allowPending)return null
  if(attempt===2)throw Error('Apple is unavailable. Save for later to keep this link and retry from Library.')
  await new Promise(resolve=>setTimeout(resolve,1500))
  if(!dialog.open||podcastLink()?.link!==link)return null
 }
}

async function openPodcast(item){
 const source=item.source==='auto'&&/[ぁ-ゖァ-ヺ]/.test(item.title)?'ja':item.source
 const regenerate=item.generated&&source==='ja'&&item.generatedLang!=='ja'
 pause()
 captionController?.abort()
 current=''
 player?.destroy()
 const controller=captionController=new AbortController()
 const {signal}=controller
 const audio=new Audio()
 const cover=new Image()
 if(item.artwork)cover.src=item.artwork
 cover.alt=''
 const stage=document.createElement('div')
 stage.className='podcast'
 stage.append(cover)
 $('stage').append(stage)
 let worker
 player={
  playVideo:()=>audio.play().catch(()=>{if(!signal.aborted){playing=false;paint();stage.textContent='Unable to play this episode. Try importing the link again.'}}),
  pauseVideo:()=>audio.pause(),getCurrentTime:()=>audio.currentTime,
  getDuration:()=>audio.duration||item.duration,seekTo:value=>{audio.currentTime=value},
  getAvailablePlaybackRates:()=>[.5,.75,1,1.25,1.5,2],setPlaybackRate:r=>{audio.playbackRate=r},
  destroy:()=>{controller.abort();audio.pause();audio.removeAttribute('src');audio.load();stage.remove()}
 }
 signal.onabort=()=>worker?.terminate()
 audio.onloadedmetadata=()=>{if(!signal.aborted){$('bar').max=audio.duration;sync()}}
 audio.onended=()=>{if(!signal.aborted){pause();seek(0);saveProgress()}}
 audio.onerror=()=>{if(!signal.aborted)stage.textContent='Audio unavailable. Try importing the episode again.'}
 audio.src=item.audio
 audio.currentTime=item.time
 current=item.id;lastSaved=item.time;rate=1;$('speed').firstChild.textContent='1×'
 $('titleText').textContent=item.title
 $('tag').textContent='APPLE PODCASTS'
 $('bar').max=item.duration||item.time+1
 render([],item.time,item.target)
 dialog.close()
 const status=$('list').firstChild
 const report=text=>{status.textContent=text}
 const fail=message=>{
  if(signal.aborted)return
  worker?.terminate()
  report(message)
  const retry=document.createElement('button')
  retry.textContent='Retry or attach SRT / VTT'
  retry.onclick=()=>$('add').click()
  status.append(retry)
 }
 const collected=[]
 let queue=Promise.resolve()
 async function update(batch,finished){
  if(signal.aborted)return
  const data=batch.length?await api('lesson',{id:item.id,lang:source,lines:batch}):[]
  if(signal.aborted)return
  if(!Array.isArray(data))throw Error()
  collected.push(...data)
  if(!collected.length){
   if(finished)fail('No speech detected.')
   return
  }
  status.remove()
  render(collected,t,finished?item.target:'off')
  if(!finished)$('list').append(status)
  else translations(collected,item.target)
 }
 try{
  if(item.lines&&!regenerate){
   report('Preparing transcript…')
   await update(item.lines,true)
   return
  }
  report('Downloading episode for transcription…')
  const response=await fetch(item.audio,{signal})
  if(!response.ok)throw Error()
  const buffer=await response.arrayBuffer()
  if(signal.aborted)return
  report('Decoding audio…')
  const decoded=await new OfflineAudioContext(1,1,16000).decodeAudioData(buffer)
  if(signal.aborted)return
  const samples=decoded.getChannelData(0).slice()
  if(decoded.numberOfChannels>1){
   const right=decoded.getChannelData(1)
   for(let i=0;i<samples.length;i++)samples[i]=(samples[i]+right[i])/2
  }
  report(source==='ja'?'Transcribing in Japanese · 日本語…':'Loading Whisper and transcribing the first 25 seconds…')
  worker=new Worker('/transcribe.js')
  worker.onerror=()=>fail('Could not start Whisper.')
  const raw=[]
  worker.onmessage=({data})=>{
   if(signal.aborted)return
   if(data.error)return fail(data.error)
   const done=data.end>=data.duration
   raw.push(...data.lines)
   report('Transcribing · '+fmt(data.end)+' / '+fmt(data.duration))
   if(done){
    worker.terminate()
    if(raw.length){
     try{storeVideo({...readVideo(item.id),lines:raw,generated:true,generatedLang:source})}
     catch{alert('Browser storage full. This transcript is available for this session only.')}
    }
   }
   queue=queue.then(()=>update(data.lines,done)).catch(()=>fail('Could not prepare the transcript.'))
  }
  worker.postMessage({samples,source},[samples.buffer])
 }catch{fail(item.lines&&!regenerate?'Could not process subtitles.':'Cannot decode this audio. The publisher may block browser downloads.')}
}
