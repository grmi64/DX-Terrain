const $=id=>document.getElementById(id), put=(id,t)=>$(id).textContent=t
const mint='#65efd2',gold='#ffc764',grid='#284251',white='#e6f5fa',rad=Math.PI/180
let model,solver,all,ref,p,b=90,h=35,k=1
let metric=false
try{metric=(window.terrainUnits || localStorage.getItem('terrainUnits'))==='metric'}catch{}
const short=()=>metric?'m':'ft',long=()=>metric?'km':'mi'
const num=(x,n=2)=>Number(x.toFixed(n))
const height=ft=>num(metric?ft*.3048:ft,4)
const labelFt=ft=>height(ft)+' '+short()
const range=km=>num(metric?km:km/1.609344)+' '+long()
// Keep the original selector keys so saved profile choices survive unit changes.
const milesByPreset={5:3,20:12,60:37}
const presetKm=key=>metric?Number(key):milesByPreset[key]*1.609344
const mapKm=()=>presetKm($('zoom').value)
function units(){
 $('imperial').setAttribute('aria-pressed',String(!metric))
 $('metric').setAttribute('aria-pressed',String(metric))
 put('ground',Math.round(model.ground/(metric?1:.3048))+' '+short())
 put('unit',short());put('extent',range(60));put('reference',labelFt(55))
 put('sampling',metric?'at 10 m intervals from 20 m to 12 km, then 30 m to 60 km':'at about 33 ft intervals from 66 ft to 7.46 mi, then 98 ft to 37.28 mi')
 $('agl').max=height(1000);$('agl').value=height(h)
 for(const btn of $('presets').children)btn.textContent=labelFt(+btn.dataset.ft)
 for(const id of ['span','zoom'])for(const opt of $(id).options)if(+opt.value)opt.textContent=range(presetKm(opt.value))+(id==='zoom'?' radius':'')
}
function changeUnits(useMetric){
 metric=useMetric
 $('metric').setAttribute('aria-pressed',String(metric))
 $('imperial').setAttribute('aria-pressed',String(!metric))
 const value=metric?'metric':'imperial'
 try{localStorage.setItem('terrainUnits',value)}catch{}
 window.webkit?.messageHandlers?.units?.postMessage(value)
 if(model){units();if(!$('panel').hidden)draw()}
}
$('imperial').onclick=()=>changeUnits(false)
$('metric').onclick=()=>changeUnits(true)
function canvas(id){
 const el=$(id),w=el.clientWidth,H=el.clientHeight,c=el.getContext('2d')
 el.width=w*2;el.height=H*2;c.scale(2,2);c.font='12px system-ui';c.textAlign='center'
 const line=(points,color,width=1,fill=false)=>{
  c.beginPath();for(const [x,y] of points)c.lineTo(x,y)
  c.strokeStyle=c.fillStyle=color;c.lineWidth=width;fill?c.fill():c.stroke()
 }
 const dot=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,7);c.fill()}
 const label=(x,y,t,color='#a3bdcd')=>{c.fillStyle=color;c.fillText(t,x,y)}
 return {c,w,H,line,dot,label}
}
function mapView(){
 const {c,w,H,line,dot,label}=canvas('map'),r=w*.437,z=mapKm()
 const img=z>20?farMap:nearMap,u=r*(z>20?60:20)/z
 c.translate(w/2,H/2);c.save();c.beginPath();c.arc(0,0,r,0,7);c.clip();c.drawImage(img,-u,-u,2*u,2*u);c.restore()
 const xy=(a,d)=>[Math.sin(a*rad)*d,-Math.cos(a*rad)*d]
 for(let i=1;i<=4;i++){
  c.strokeStyle='#d3ecee77';c.beginPath();c.arc(0,0,r*i/4,0,7);c.stroke()
  if(i<4){c.shadowColor='black';c.shadowBlur=3;label(0,-r*i/4+12,range(z*i/4),white);c.shadowBlur=0}
 }
 for(let a=0;a<360;a+=5){
  line([xy(a,r),xy(a,r+(a%15?3:7))],'#95b1bf')
  if(a%45===0){let [x,y]=xy(a,r+Math.min(19,w*.048));label(x,y+4,'N NE E SE S SW W NW'.split(' ')[a/45],white)}
 }
 line([[0,0],xy(b,r)],'#091b29',4);line([[0,0],xy(b,r)],gold,2)
 dot(0,0,7,'#081621');dot(0,0,4,mint)
 let inside=p.range<=z*1000
 if(inside){let pt=xy(b,r*p.range/(z*1000));dot(...pt,6,'#112633');dot(...pt,4,gold)}
 put('marker',inside?'● Horizon point':'Horizon beyond map · Zoom out')
}
function restoreProfileMode(){
 let mode=window.initialProfileMode
 if(!mode)try{mode=localStorage.getItem('terrainProfileMode')}catch{}
 $('span').value=['0','5','20','60'].includes(mode)?mode:'follow'
}
function profileLength(){
 const mode=$('span').value
 if(mode==='follow')return mapKm()*1000
 if(+mode)return presetKm(mode)*1000
 return ([5,10,20,40,60].find(x=>x*1000>=p.range*1.15)||60)*1000
}
function charts(){
 const {w,H,c,line,label,dot}=canvas('path'),D=model.distance,L=profileLength()
 let n=D.findIndex(x=>x>L);if(n<0)n=D.length
 const v=p.curve.slice(0,n),slope=Math.tan(p.angle*rad),end=Math.min(p.range,L)
 const lo=Math.min(-10,L*slope,...v),hi=Math.max(10,L*slope,...v),x=d=>57+(w-83)*d/L,y=m=>H-25-(H-45)*(m-lo)/(hi-lo)
 for(const m of [lo,0,hi]){line([[57,y(m)],[w-26,y(m)]],grid);if(m||Math.min(y(0)-y(hi),y(lo)-y(0))>14)label(27,y(m)+4,Math.round(m/(metric?1:.3048))+' '+short())}
 for(let i=0;i<=4;i++)label(x(L*i/4),H-5,num(L*i/4000/(metric?1:1.609344))+(i===4?' '+long():''))
 const pts=Array.from(v,(m,i)=>[x(D[i]),y(m)])
 line([[57,y(lo)],...pts,[x(L),y(lo)]],'#225252',1,true);line(pts,mint,1.5)
 c.setLineDash([3,4]);line([[57,y(0)],[w-26,y(0)]],'#e2edf5cf',1.3);c.setLineDash([])
 const tip=[x(end),y(end===p.range?p.curve[p.index]:end*slope)]
 line([[57,y(0)],tip],gold,1.8)
 if(p.range<L){
  c.setLineDash([6,5])
  line([tip,[x(L),y(L*slope)]],gold,1.6)
  c.setLineDash([])
 }
 if(end===p.range)dot(x(end),y(p.curve[p.index]),4,gold)
 put('note','0 '+short()+' = antenna level · '+(p.range<L?'Dashed line extends past the horizon':p.range===L?'Horizon at plot edge':'Horizon beyond plot'))
 const a=canvas('sky'),X=i=>28+(a.w-46)*i/2880,top=Math.max(1,Math.ceil(Math.max(...all.map(q=>q.angle),...ref.map(q=>q.angle)))),bottom=Math.min(0,Math.floor(Math.min(...all.map(q=>q.angle),...ref.map(q=>q.angle)))),Y=t=>a.H-30-(a.H-50)*(t-bottom)/(top-bottom)
 for(let m=bottom;m<=top;m+=Math.ceil((top-bottom)/3)){a.label(12,Y(m)+3,m+'°');a.line([[28,Y(m)],[X(2880),Y(m)]],grid)}
 for(let i=0;i<=8;i++)a.label(X(i*360),a.H-6,'N NE E SE S SW W NW N'.split(' ')[i])
 const points=arr=>arr.concat(arr[0]).map((q,i)=>[X(i),Y(q.angle)])
 a.line([[28,Y(0)],...points(all),[X(2880),Y(0)]],'#194046',1,true)
 a.line(points(all),mint,1.6);a.c.setLineDash([4,4]);a.line(points(ref),gold,1);a.c.setLineDash([])
 a.line([[X(b*8),6],[X(b*8),Y(0)]],white);a.dot(X(b*8),Y(p.angle),4,gold)
}
function draw(){
 if(!solver)return
 p=solver.profile(b)
 put('heading',b.toFixed(3).padStart(7,'0')+'°  '+ 'N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW'.split(' ')[Math.round(b/22.5)%16])
 put('angle',p.angle.toFixed(2)+'°');put('dist',range(p.range/1000));put('elev',Math.round(p.elevation/(metric?1:.3048))+' '+short())
 put('legend',labelFt(h))
 $('compare').innerHTML=[35,45,55].map(ft=>'<b>'+labelFt(ft)+'</b> &nbsp;'+model.solve(ft*.3048,k).profile(b,false).angle.toFixed(2)+'°').join(' &nbsp; · &nbsp; ')
 for(let el of $('presets').children)el.classList.toggle('on',Math.abs(+el.dataset.ft-h)<1e-7)
 mapView();charts()
}
function solve(){
 k=$('k').value==='4'?4/3:1;solver=model.solve(h*.3048,k);all=solver.skyline();ref=model.solve(55*.3048,k).skyline();draw()
}
function aim(d){b=(Math.round(d*8)%2880+2880)%2880/8;$('deg').value=$('aim').value=b;draw()}
$('deg').onchange=e=>aim(+e.target.value)
$('aim').oninput=e=>aim(+e.target.value)
$('agl').onchange=e=>{h=Math.min(1000,Math.max(0,+e.target.value/(metric ? .3048:1)));e.target.value=height(h);solve()}
$('targets').onclick=e=>{if(e.target.dataset.b)aim(+e.target.dataset.b)}
$('presets').onclick=e=>{if(e.target.tagName==='BUTTON'){h=+e.target.dataset.ft;$('agl').value=height(h);solve()}}
$('zoom').onchange=draw
$('span').onchange=()=>{
 const mode=$('span').value
 try{localStorage.setItem('terrainProfileMode',mode)}catch{}
 window.webkit?.messageHandlers?.profileMode?.postMessage(mode)
 draw()
}
$('k').onchange=solve
$('help').onclick=()=>{
 const km=mapKm()
 put('pathInfo',b.toFixed(3)+'° true · '+labelFt(h)+' AGL · Full '+range(60)+' search')
 for(const [key,factor] of [['geo',1],['radio',4/3]]){
  const peak=model.solve(h*.3048,factor).profile(b,false)
  put(key+'Angle',peak.angle.toFixed(3)+'°')
  put(key+'Range',range(peak.range/1000))
 }
 const drop=(km*1000)**2/(2*6371008.8)/(metric?1:.3048)
 put('dropInfo','At the map edge ('+range(km)+'), curvature alone accounts for about '+num(drop,1)+' '+short()+' of drop with geometric Earth and '+num(drop*.75,1)+' '+short()+' with 4/3 Earth. Terrain elevation stays the same.')
 $('earthHelp').showModal()
}
for(let id of ['map','sky']){
 const el=$(id)
 function move(e){const rect=el.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top
 aim(id==='map'?Math.atan2(x-rect.width/2,rect.height/2-y)/rad:Math.max(0,Math.min(1,(x-28)/(rect.width-46)))*360)}
 el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);move(e)}
 el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId))move(e)}
}
$('save').onclick=()=>{
 if(!model||$('panel').hidden)return
 const csv=['true_deg,height_'+short()+'_agl,radius_factor,horizon_deg,distance_'+long()+',terrain_'+short()+'_asl',...all.map(q=>[q.bearing,height(h),k,q.angle.toFixed(5),(q.range/(metric?1000:1609.344)).toFixed(6),(q.elevation/(metric?1:.3048)).toFixed(2)].join(','))].join('\n')
 Promise.resolve(bridge.saveCSV.postMessage(csv)).catch(err=>window.alert(err.message))
}
