import { createContext, useContext } from 'react'
import type { Session } from '@supabase/supabase-js'

export interface AuthState { session:Session|null; loading:boolean; recovery:boolean; endRecovery:()=>void }
export const AuthContext=createContext<AuthState>({session:null,loading:true,recovery:false,endRecovery:()=>{}})
export const useAuth=()=>useContext(AuthContext)
