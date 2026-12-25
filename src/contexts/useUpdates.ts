import { useEffect, useRef } from 'react'
import supabase from '../lib/supabase'

interface Options { uid?:string; staff:boolean; workspace:boolean; editing:boolean; refreshAccount:(silent?:boolean)=>Promise<void>; refreshTeam:(silent?:boolean)=>Promise<void>; loadEstates:()=>Promise<void> }
export function useUpdates(options:Options){
  const {uid,workspace,staff}=options
  const current=useRef(options)
  useEffect(()=>{current.current=options})
  useEffect(()=>{
    if(!uid)return
    let timer=0,dirty=false
    const refresh=()=>{
      if(document.hidden){dirty=true;return}
      if(current.current.editing){
        dirty=true
        if(current.current.staff)void current.current.refreshAccount(true)
        return
      }
      dirty=false
      void current.current.refreshAccount(true)
      if(current.current.workspace)void current.current.refreshTeam(true)
    }
    const schedule=()=>{window.clearTimeout(timer);timer=window.setTimeout(refresh,700)}
    const bus=supabase.channel(`office-updates-${uid}`)
      .on('postgres_changes',{schema:'public',table:'private_refresh',event:'*',filter:`user_id=eq.${uid}`},schedule)
      .on('postgres_changes',{schema:'public',table:'estate_saves',event:'*',filter:`user_id=eq.${uid}`},schedule)
      .subscribe()
    // Raw inventory rows are private. Always retrieve published photos and
    // listings through the filtered API, not a table-wide subscription.
    const focus=()=>{
      if(document.hidden)return
      if(staff||dirty)schedule()
      if(!current.current.workspace)void current.current.loadEstates().catch(()=>{dirty=true})
    }
    document.addEventListener('visibilitychange',focus)
    // Revalidate access and catch missed changes after suspended browser tabs.
    const periodic=window.setInterval(()=>{if(workspace||dirty)refresh()},45000)
    return ()=>{window.clearTimeout(timer);window.clearInterval(periodic);document.removeEventListener('visibilitychange',focus);void supabase.removeChannel(bus)}
  },[uid,staff,workspace])
}
