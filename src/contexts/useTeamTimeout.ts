import { useEffect, useRef } from 'react'

const idle=15*60_000
const key='3paye-office-activity'

// Only relay activity times between tabs. No account or client details are stored here.
export function useTeamTimeout(enabled:boolean, signedInAt:string|undefined, expire:()=>void){
  const latest=useRef(expire)
  useEffect(()=>{latest.current=expire})
  useEffect(()=>{
    if(!enabled)return
    let last=Date.now(),published=0,done=false
    // Closing a tab or restarting the installed app must not restart the idle period.
    try{
      const previous=Number(localStorage.getItem(key)),login=Date.parse(signedInAt||'')
      if(previous>0&&Number.isFinite(login))last=Math.min(last,Math.max(previous,login))
      localStorage.setItem(key,String(last))
    }catch{/* Storage is optional. */}
    const check=()=>{
      if(done)return
      const now=Date.now()
      if(now-last>=idle){done=true;latest.current()}
    }
    const activity=()=>{
      check()
      if(done||document.hidden)return
      last=Date.now()
      if(last-published>5000){
        try{localStorage.setItem(key,String(last))}catch{/* A private tab still locks independently. */}
        published=last
      }
    }
    const sync=(e:StorageEvent)=>{if(e.key===key&&Number(e.newValue)>last)last=Math.min(Number(e.newValue),Date.now())}
    check()
    if(done)return
    window.addEventListener('storage',sync)
    window.addEventListener('pointerdown',activity,true)
    window.addEventListener('keydown',activity,true)
    window.addEventListener('scroll',activity,true)
    document.addEventListener('visibilitychange',check)
    window.addEventListener('pageshow',check)
    const timer=window.setInterval(check,5000)
    return ()=>{
      window.clearInterval(timer)
      window.removeEventListener('storage',sync)
      window.removeEventListener('pointerdown',activity,true)
      window.removeEventListener('keydown',activity,true)
      window.removeEventListener('scroll',activity,true)
      document.removeEventListener('visibilitychange',check)
      window.removeEventListener('pageshow',check)
    }
  },[enabled,signedInAt])
}
