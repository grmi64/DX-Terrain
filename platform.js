// WebKit provides native handlers. WebView2 uses asynchronous numbered requests.
function nativeHandlers(host){
 if(host.webkit?.messageHandlers)return host.webkit.messageHandlers
 const web=host.chrome.webview,pending=new Map()
 let seq=0
 web.addEventListener('message',({data})=>{
  const task=pending.get(data.id)
  if(!task)return
  pending.delete(data.id)
  if(data.error)task.reject(new Error(data.error))
  else task.resolve(data.result)
 })
 const handlers={}
 for(const name of ['station','tile','cached','saveCSV']){
  handlers[name]={postMessage(value){
   return new Promise((resolve,reject)=>{
    const id=++seq
    pending.set(id,{resolve,reject})
    web.postMessage({id,name,value})
   })
  }}
 }
 return handlers
}
const bridge=nativeHandlers(window)
