function episode(html,id){
 const json=html.match(/<script[^>]+id=["']serialized-server-data["'][^>]*>([\s\S]*?)<\/script>/)?.[1]
 if(!json)return
 function find(value){
  if(!value||typeof value!=='object')return
  if(String(value.adamId)===id&&value.entitlementState==='free'){
   const audio=value.mediaEnclosures?.find(m=>m.mediaKinds?.includes('audio')&&m.streamUrl?.startsWith('https://'))
   if(audio){
    const art=value.episodeArtwork||value.showArtwork
    return {audio:audio.streamUrl,title:value.title,duration:audio.duration,
     artwork:art?.template?.replace('{w}','480').replace('{h}','480').replace('{f}','jpg')}
   }
  }
  for(const child of Object.values(value)){
   const result=find(child)
   if(result)return result
  }
 }
 return find(JSON.parse(json))
}

const cache=new Map()
async function resolveEpisode(link){
 const url=URL.canParse(link)?new URL(link):null
 const id=url?.searchParams.get('i')
 const path=url?.pathname.match(/^\/([a-z]{2})\/podcast\/(?:[^/]+\/)?id(\d+)\/?$/)
 if(url?.origin!=='https://podcasts.apple.com'||url.username||url.password||!path||!/^\d+$/.test(id))
  throw Object.assign(Error('Paste an Apple Podcasts episode link with an episode ID.'),{status:400})
 const [,country,show]=path
 const key=country+':'+show+':'+id
 const saved=cache.get(key)
 if(saved?.expires>Date.now())return saved.data
 for(const k of [...url.searchParams.keys()])if(!['i','l'].includes(k))url.searchParams.delete(k)
 async function page(address){
  const response=await fetch(address,{signal:AbortSignal.timeout(15000)})
  if(!response.ok)throw Error()
  const html=await response.text()
  const data=episode(html,id)
  if(data)return data
  if(!html.includes('serialized-server-data'))throw Error()
  throw Object.assign(Error('Apple did not list public audio for this episode. Check whether it is still available without a subscription.'),{status:422})
 }
 async function catalog(query){
  const response=await fetch('https://itunes.apple.com/lookup?'+query+'&country='+country+'&entity=podcastEpisode',{signal:AbortSignal.timeout(10000)})
  if(!response.ok)throw Error()
  const track=(await response.json()).results.find(t=>String(t.trackId)===id&&t.kind==='podcast-episode')
  if(!track?.episodeUrl?.startsWith('https://'))throw Error()
  return {audio:track.episodeUrl,title:track.trackName,artwork:track.artworkUrl600,duration:track.trackTimeMillis/1000}
 }
 let data
 try{data=await page(url)}
 catch(first){
  const retry=new URL('https://podcasts.apple.com/'+country+'/podcast/id'+show+'?i='+id)
  if(retry.href===url.href)retry.searchParams.set('l','en-US')
  try{data=await Promise.any([page(retry),catalog('id='+id),catalog('id='+show+'&limit=200')])}
  catch(err){
   if(first.status===422&&err.errors[0].status===422)throw first
   throw Object.assign(Error('Apple Podcasts lookup temporarily failed. Please retry in a moment.'),{status:503})
  }
 }
 if(cache.size>=128)cache.delete(cache.keys().next().value)
 cache.set(key,{data,expires:Date.now()+3600000})
 return data
}
module.exports={episode,resolveEpisode}
