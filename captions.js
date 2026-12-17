const yt=require('youtube-transcript')

async function captionTrack(id,signal,language='auto'){
 for(let attempt=0;attempt<3;attempt++){
  // Give slow first downloads two minutes. The last attempt uses the remaining overall budget.
  const timeout=attempt===2?signal:AbortSignal.any([signal,AbortSignal.timeout(attempt===0?120000:60000)])
  let status
  const started=Date.now()
  const options={lang:language==='auto'?undefined:language,fetch:async(url,opts)=>{
   const response=await fetch(url,{...opts,signal:timeout})
   status=response.status
   return response
  }}
  try{
   const track=await yt.fetchTranscript(id,options)
   if(track.length)return track
   throw Error('Empty track')
  }catch(error){
   console.warn('Caption lookup',id,attempt+1,status,error.constructor.name,error.cause?.code||error.name,Date.now()-started+'ms')
   if(status===429||error instanceof yt.YoutubeTranscriptTooManyRequestError)
    throw Object.assign(Error('YouTube is limiting requests. Please try again later.'),{status:429})
   if(error instanceof yt.YoutubeTranscriptNotAvailableLanguageError)
    throw Object.assign(Error('This caption language is unavailable. Try Auto or attach subtitles. '+(error.message.match(/Available languages:.*/)?.[0]||'')),{status:422})
   if(attempt===2||signal.aborted){
    if(timeout.aborted)throw Object.assign(Error('The YouTube caption request timed out.'),{status:504})
    if(status===200&&error instanceof yt.YoutubeTranscriptDisabledError)
     throw Object.assign(Error('YouTube returned no caption tracks. Attach an SRT or VTT file.'),{status:422})
    if(!status)throw Object.assign(Error('No response from YouTube. Check the server connection and retry.'),{status:502})
    throw Object.assign(Error('YouTube did not deliver captions after retries. Try again later or attach subtitles.'),{status:502})
   }
   await new Promise(resolve=>setTimeout(resolve,1000*(attempt+1)))
  }
 }
}
module.exports=captionTrack
