// Pure station model. Angles are true degrees, distances and heights are meters.
function terrainModel(elevations,ground){
 const n=2799, R=6371008.8, rad=Math.PI/180
 if(elevations.length!==2880*n||!Number.isFinite(ground))throw Error('Invalid terrain grid')
 const distance=Float64Array.from({length:n},(_,i)=>i<1198?20+i*10:12000+30*(i-1198))
 function solve(heightM,k=1){
  if(!Number.isFinite(heightM)||heightM<0||![1,4/3].includes(k))throw RangeError()
  const r=R*k, c=distance.map(d=>Math.cos(d/r)), s=distance.map(d=>Math.sin(d/r)),origin=r+ground+heightM
  function profile(deg,detail=true){
   if(!Number.isFinite(deg))throw RangeError()
   const row=(Math.round(deg*8)%2880+2880)%2880, offset=row*n
   let peak=-Infinity,index=0
   const curve=detail?new Float64Array(n):null
   for(let i=0;i<n;i++){
    const q=r+elevations[offset+i],y=q*c[i]-origin,m=y/(q*s[i])
    if(detail)curve[i]=y
    if(m>peak){peak=m;index=i}
   }
   return {bearing:row/8,angle:Math.atan(peak)/rad,range:distance[index],elevation:elevations[offset+index],index,curve}
  }
  return {profile,skyline:()=>Array.from({length:2880},(_,i)=>profile(i/8,false))}
 }
 return {solve,distance,ground}
}
if(typeof module!=='undefined')module.exports=terrainModel
