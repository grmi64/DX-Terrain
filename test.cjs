const assert=require('node:assert/strict'),{parsePair,gridName,plan,sampler,rays,insertTile}=require('./terrain-data'),terrain=require('./engine'),fs=require('fs')
new (require('vm').Script)(fs.readFileSync('DX-Terrain.html','utf8').split('<script>')[1].split('</script>')[0])
assert.equal(gridName(37.7749,-122.4194),'CM87ss')
assert.deepEqual(parsePair(' -33.8, 151.2 '),{lat:-33.8,lon:151.2})
for(const s of ['','1','85,2','2,181','-122,37','37,N','37.0,','0x11,1'])assert.throws(()=>parsePair(s))
for(const [lat,lon] of [[0,0],[84.5,-179.999],[-84.5,179.999],[-33.8,151.2],[37.7749,-122.4194]]){
 const layers=plan(lat,lon),at=sampler(lat,layers)
 console.log(lat,layers.map(l=>l.jobs.length))
 for(const layer of layers){
  for(const {key} of layer.jobs){const [z,x,y]=key.split('/').map(Number);assert(x>=0&&x<2**z&&y>=0&&y<2**z)}
  layer.data.fill(100)
 }
 for(let i=0;i<360;i++)for(const d of [0,3000,12000,60000])assert(Math.abs(at(d,Math.sin(i),Math.cos(i))-100)<1e-6)
 if(lat===0){
  const arr=rays(at);assert.equal(arr.length,8061120);const model=terrain(arr,100)
  assert(model.solve(10).profile(0).angle<0)
  const layer=layers[0],pixels=Buffer.alloc(262144,Buffer.from([128,123,128,255]))
  insertTile(layer,layer.jobs[0],pixels);assert.equal(layer.data[0],123.5)
 }
}
const vm=require('vm')
let reply,requests=[]
const mock={window:{chrome:{webview:{addEventListener:(name,fn)=>reply=fn,postMessage:q=>requests.push(q)}}}}
vm.runInNewContext(fs.readFileSync('platform.js','utf8')+';window.handlers=bridge',mock)
const first=mock.window.handlers.tile.postMessage('10/1/2')
const second=mock.window.handlers.cached.postMessage('10/1/3')
reply({data:{id:requests[1].id,result:'two'}})
reply({data:{id:requests[0].id,result:'one'}})
Promise.all([first,second]).then(a=>assert.deepEqual(a,['one','two']))

const page=fs.readFileSync('DX-Terrain.html','utf8')
for(const text of ['<b>DX Caliber</b> Terrain explorer','© 2026 NY6C','data-ft="75"','4/3 Earth — Standard refraction','id=earthHelp',' = antenna level'])assert(page.includes(text),text)

assert(page.includes('Terrain analysis powered by DX Terrain<br>Developed by Gregory Miller, NY6C<br>https://dxcaliber.com'))
assert(page.includes('DX Terrain Public License 1.0') && page.includes('## 8. Other terms'))
assert(!page.includes('DRAFT FOR REVIEW') && !page.includes('SOURCE_URL_HERE'))
