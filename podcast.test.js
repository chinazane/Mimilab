const {test}=require('node:test')
const assert=require('node:assert/strict')
const {episode,resolveEpisode}=require('./podcast')
test('only the requested public audio enclosure is used',()=>{
 const entry={adamId:'23',title:'News',entitlementState:'free',mediaEnclosures:[{mediaKinds:['audio'],streamUrl:'https://example.com/news.mp3',duration:300}]}
 const html=()=>'<script id="serialized-server-data">'+JSON.stringify({data:[entry]})+'</script>'
 assert.equal(episode(html(),'23').audio,'https://example.com/news.mp3')
 assert.equal(episode(html(),'22'),undefined)
 entry.entitlementState='paid'
 assert.equal(episode(html(),'23'),undefined)
})
test('requires an Apple episode URL',async()=>{
 await assert.rejects(resolveEpisode('https://podcasts.apple.com/jp/podcast/id123'))
 await assert.rejects(resolveEpisode('https://example.com/jp/podcast/id123?i=23'))
})
const link='https://podcasts.apple.com/jp/podcast/news/id123?i=456'
test('retries a timed out Apple page using the short link and caches success',async t=>{
 const calls=[]
 t.mock.method(global,'fetch',async url=>{
  calls.push(String(url))
  if(String(url).includes('/news/'))throw new DOMException('timeout','TimeoutError')
  if(String(url).includes('itunes.apple.com'))return Response.json({results:[]})
  return new Response('<script id="serialized-server-data">{"adamId":"456","entitlementState":"free","mediaEnclosures":[{"mediaKinds":["audio"],"streamUrl":"https://example.org/audio"}]}</script>')
 })
 assert.equal((await resolveEpisode(link)).audio,'https://example.org/audio')
 const count=calls.length
 await resolveEpisode(link.replace('/news',''))
 assert.equal(calls.length,count)
})
test('show lookup matches the exact episode only',async t=>{
 t.mock.method(global,'fetch',async url=>String(url).includes('lookup?id=123&')?Response.json({results:['12','457'].map(trackId=>({trackId,kind:'podcast-episode',episodeUrl:'https://example.org/'+trackId}))}):new Response('',{status:503}))
 assert.equal((await resolveEpisode(link.replace('456','457'))).audio,'https://example.org/457')
})
test('temporary failure is different from missing audio',async t=>{
 t.mock.method(global,'fetch',async()=>{throw new DOMException('timeout','TimeoutError')})
 await assert.rejects(resolveEpisode(link.replace('456','458')),{status:503})
})
