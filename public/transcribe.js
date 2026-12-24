self.onmessage=async({data:{samples,source}})=>{
 try{
  const {pipeline,env}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/transformers.min.js')
  env.allowLocalModels=false
  env.backends.onnx.wasm.numThreads=1
  const recognize=await pipeline('automatic-speech-recognition','Xenova/whisper-base',{dtype:'q8',device:'wasm'})
  const options={return_timestamps:true,task:'transcribe'}
  if(source!=='auto')options.language=source.split('-')[0]
  const duration=samples.length/16000
  for(let start=0;start<duration;start+=25){
   const end=Math.min(start+25,duration)
   const result=await recognize(samples.subarray(start*16000,end*16000),options)
   const chunks=result.chunks?.length?result.chunks:[{text:result.text,timestamp:[0,null]}]
   const lines=chunks.map(({text,timestamp:[a,b]})=>({
    text:text.trim(),t:start+a,end:b==null?end:Math.min(start+b,end)
   })).filter(l=>l.text&&l.end>l.t)
   postMessage({lines,end,duration})
  }
 }catch(e){postMessage({error:'Whisper could not run. Check your connection and browser memory, or attach subtitles.'})}
}
