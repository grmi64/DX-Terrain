const R=6371008.8,pi=Math.PI,degree=pi/180
function parsePair(input){
 const parts=input.trim().replaceAll('−','-').split(/\s*[,;]\s*|\s+/)
 if(parts.length!==2||parts.some(x=>!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(x)))throw Error('Paste two decimal numbers, latitude first, separated by a comma.')
 const [lat,lon]=parts.map(Number)
 if(Math.abs(lat)>84.5)throw Error('Latitude must be between −84.5 and 84.5 for full terrain coverage. Check the coordinate order.')
 if(Math.abs(lon)>180)throw Error('Longitude must be between −180 and 180.')
 return {lat,lon:lon===180?-180:lon}
}
function gridName(lat,lon){
 const A='ABCDEFGHIJKLMNOPQRSTUVWX'
 function parts(v){return [A[Math.floor(v/10)],Math.floor(v%10),A[Math.min(23,Math.floor(v%1*24))].toLowerCase()]}
 const x=parts((lon+180)/2), y=parts(lat+90)
 return x.map((v,i)=>v+''+y[i]).join('')
}
function plan(lat,lon){
 const p=lat*degree
 return [60000,12000,3000].map((radius,i)=>{
  const z=[10,12,14][i]+Math.round(Math.log2(Math.cos(p))),size=256*2**z
  const cx=(lon+180)/360*size,dy=t=>(1-Math.asinh(Math.tan(t))/pi)*size/2
  const dx=size*Math.asin(Math.sin(radius/R)/Math.cos(p))/(2*pi)
  const tile=x=>Math.floor(x/256)
  const x0=tile(cx-dx-2),x1=tile(cx+dx+2),y0=tile(dy(p+radius/R)-2),y1=tile(dy(p-radius/R)+2)
  const width=256*(x1-x0+1),height=256*(y1-y0+1)
  if(y0<0||y1>=2**z||width*height>8e6)throw Error('This region is outside map coverage.')
  const data=new Float32Array(width*height),jobs=[]
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)jobs.push({key:[z,(x+2**z)%2**z,y].join('/'),offset:256*((y-y0)*width+x-x0)})
  function lookup(dl,merc){
   const x=cx-x0*256-.5+dl*size/(2*pi),y=merc*size-y0*256-.5
   const j=Math.floor(x),k=Math.floor(y),u=x-j,v=y-k,t=k*width+j
   if(j<0||k<0||j>=width-1||k>=height-1)throw Error('Missing terrain at map edge.')
   return (1-v)*((1-u)*data[t]+u*data[t+1])+v*((1-u)*data[t+width]+u*data[t+width+1])
  }
  return {radius,width,data,jobs,lookup}
 })
}
function insertTile(layer,job,rgba){
 if(rgba.length!==262144)throw Error('Unexpected tile size.')
 for(let i=0;i<65536;i++){
  let z=rgba[4*i]*256+rgba[4*i+1]+rgba[4*i+2]/256-32768
  if(rgba[i*4+3]!==255||z<-12000||z>10000)throw Error('The elevation tile has missing data.')
  layer.data[job.offset+(i>>8)*layer.width+(i&255)]=Math.max(0,z)
 }
}
function sampler(lat,layers){
 const sp=Math.sin(lat*degree),cp=Math.cos(lat*degree)
 return function at(d,sa,ca){
  const s=Math.sin(d/R),c=Math.cos(d/R),sinY=sp*c+cp*s*ca
  const dl=Math.atan2(sa*s*cp,c-sp*sinY),merc=(1-Math.atanh(sinY)/pi)/2
  const i=d<=3000?2:d<=12000?1:0
  let z=layers[i].lookup(dl,merc)
  if(i && d>layers[i].radius*.86){
   const mix=(1-d/layers[i].radius)/.14
   z=z*mix+(1-mix)*layers[i-1].lookup(dl,merc)
  }
  return z
 }
}
function rays(at){
 const out=new Float32Array(2880*2799)
 for(let j=0;j<2880;j++){
  const a=j*degree/8,sa=Math.sin(a),ca=Math.cos(a)
  for(let i=0;i<2799;i++)out[j*2799+i]=at(i<1198?20+i*10:12000+(i-1198)*30,sa,ca)
 }
 return out
}
function relief(at,radius){
 const n=1001,m=500,step=radius/m,canvas=document.createElement('canvas')
 canvas.width=canvas.height=n
 const ctx=canvas.getContext('2d'),img=ctx.createImageData(n,n),z=new Float32Array(n*n)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=i-m,y=m-j,d=Math.hypot(x,y)
  if(d<=m+2)z[j*n+i]=at(Math.min(radius,d*step),x/(d||1),y/(d||1))
 }
 const base=z[m*n+m]
 for(let t=0;t<z.length;t++){
  const light=Math.max(.42,Math.min(1.65,1+1.9*((z[t+1]??0)-(z[t-1]??0)+(z[t+n]??0)-(z[t-n]??0))/(2*step)))
  const f=Math.max(0,Math.min(1,(z[t]-base+60)/900)),k=t*4
  img.data[k]=z[t]?(28+190*f)*light:13
  img.data[k+1]=z[t]?(91+110*Math.sqrt(f))*light:57
  img.data[k+2]=z[t]?(95+62*f)*light:89
  img.data[k+3]=255
 }
 ctx.putImageData(img,0,0);return canvas
}
if(typeof module!=='undefined')module.exports={parsePair,gridName,plan,sampler,rays,insertTile}
