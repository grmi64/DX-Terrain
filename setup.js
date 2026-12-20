let current,nearMap,farMap
function preview(){
 try{
  const {lat,lon}=parsePair($('coords').value)
  put('gridPreview',gridName(lat,lon)+'   ·   '+Math.abs(lat)+'° '+(lat<0?'S':'N')+'   /   '+Math.abs(lon)+'° '+(lon<0?'W':'E'))
 }catch{put('gridPreview','')}
}
function showSetup(visible){
 $('setup').hidden=!visible;$('panel').hidden=visible;$('editSite').hidden=visible
 $('save').disabled=visible;$('cancel').hidden=!current;$('forget').hidden=!current
 if(!visible)draw()
}
$('editSite').onclick=()=>{fill(current);put('progress','');showSetup(true)}
$('cancel').onclick=()=>showSetup(false)
$('coords').oninput=preview
function fill(s){$('coords').value=s.lat+', '+s.lon;$('stationName').value=s.name;preview()}
async function loadSite(site,offline){
 const {lat,lon,name}=site, layers=plan(lat,lon)
 const queue=layers.flatMap(layer=>layer.jobs.map(job=>({layer,job})))
 const total=queue.length
 let done=0,problem
 const report=txt=>put('progress',txt)
 const busy=flag=>{for(const input of $('siteForm').elements)input.disabled=flag}
 busy(true)
 try{
  const worker=async()=>{
   const cv=document.createElement('canvas');cv.width=cv.height=256
   const ctx=cv.getContext('2d',{willReadFrequently:true})
   while(queue.length&&!problem){
    const {layer,job}=queue.shift()
    try{
     const b64=await bridge[offline?'cached':'tile'].postMessage(job.key)
     const img=new Image();img.src='data:image/png;base64,'+b64;await img.decode()
     if(img.width!==256||img.height!==256)throw Error('Invalid tile dimensions.')
     ctx.clearRect(0,0,256,256);ctx.drawImage(img,0,0)
     insertTile(layer,job,ctx.getImageData(0,0,256,256).data)
     report('Preparing terrain · '+(++done)+' / '+total+' tiles')
    }catch(e){problem=e}
   }
  }
  report(offline?'Opening saved terrain…':'Getting regional elevation tiles…')
  await Promise.all(Array.from({length:5},worker))
  if(problem)throw problem
  report('Calculating 2,880 bearings and shaded relief…')
  await new Promise(r=>setTimeout(r,60))
  const at=sampler(lat,layers),ground=at(0,0,1)
  const next=terrainModel(rays(at),ground),near=relief(at,20000),far=relief(at,60000)
  if(!offline)await bridge.station.postMessage(JSON.stringify(site))
  model=next;nearMap=near;farMap=far;current=site
  put('siteName',(name||'My station')+'  /  '+gridName(lat,lon))
  $('info').hidden=false;units();showSetup(false);solve()
  window.onresize=()=>{if(!$('panel').hidden)draw()}
 }catch(e){report('Could not open terrain. '+e.message+' Your saved station is unchanged.')}
 finally{busy(false)}
}
$('siteForm').onsubmit=e=>{
 e.preventDefault()
 try{loadSite({...parsePair($('coords').value),name:$('stationName').value.trim()},false)}
 catch(e){put('progress',e.message)}
}
async function start(){
 restoreProfileMode();showSetup(true)
 $('metric').setAttribute('aria-pressed',String(metric))
 $('imperial').setAttribute('aria-pressed',String(!metric))
 const saved=await bridge.station.postMessage('read')
 if(saved){
  const site=JSON.parse(saved);fill(site);await loadSite(site,true)
 }
}
start().catch(e=>put('progress',e.message))

$('forget').onclick=async()=>{
 await bridge.station.postMessage('')
 window.location.reload()
}
