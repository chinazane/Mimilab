const test=require('node:test')
const assert=require('node:assert/strict')
const yt=require('youtube-transcript')
const load=require('./captions')
test('transient error and empty result recover on the next attempt',async t=>{
 const mock=t.mock.method(yt,'fetchTranscript',async()=>[{text:'日本語'}])
 mock.mock.mockImplementationOnce(async()=>{throw Error('Network')},0)
 mock.mock.mockImplementationOnce(async()=>[],1)
 assert.equal((await load('test',new AbortController().signal))[0].text,'日本語')
 assert.equal(mock.mock.callCount(),3)
})
for(const [status,error] of [[422,new yt.YoutubeTranscriptNotAvailableLanguageError('ja',['en'],'test')],[429,new yt.YoutubeTranscriptTooManyRequestError()]]){
 test('reports '+status+' without retrying',async t=>{
 const mock=t.mock.method(yt,'fetchTranscript',async()=>{throw error})
 await assert.rejects(load('test',new AbortController().signal),{status})
 assert.equal(mock.mock.callCount(),1)
 })
}
test('Auto accepts the first track and explicit choices request the exact language',async t=>{
 const mock=t.mock.method(yt,'fetchTranscript',async(id,opts)=>[{lang:opts.lang||'en',text:'test'}])
 const signal=new AbortController().signal
 for(const lang of ['auto','ja','es','ar','zh-Hant']){
 const track=await load('test',signal,lang)
 assert.equal(track[0].lang,lang==='auto'?'en':lang)
 }
 assert.equal(mock.mock.callCount(),5)
})
test('a 90-second first download fits inside the overall deadline',async t=>{
 const deadline=AbortSignal.timeout(240000)
 let budget
 const original=AbortSignal.timeout.bind(AbortSignal)
 t.mock.method(AbortSignal,'timeout',ms=>{budget=ms;return original(ms)})
 t.mock.method(yt,'fetchTranscript',async()=>{
  assert.ok(budget>=90000&&budget<240000)
  return [{text:'long lesson'}]
 })
 assert.equal((await load('test',deadline))[0].text,'long lesson')
})
