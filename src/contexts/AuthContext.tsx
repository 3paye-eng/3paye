import { useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import supabase from '../lib/supabase'
import { AuthContext } from './auth-context'

export function AuthProvider({children}:{children:ReactNode}) {
  const [session,setSession]=useState<Session|null>(null)
  const [loading,setLoading]=useState(true)
  const [recovery,recover]=useState(false)
  useEffect(()=>{
    supabase.auth.getSession().then(({data})=>{setSession(data.session);setLoading(false)})
    const {data:{subscription}}=supabase.auth.onAuthStateChange((event,next)=>{
      if(event==='PASSWORD_RECOVERY')recover(true)
      setSession(next);setLoading(false)
    })
    return ()=>subscription.unsubscribe()
  },[])
  return <AuthContext.Provider value={{session,loading,recovery,endRecovery:()=>recover(false)}}>{children}</AuthContext.Provider>
}
