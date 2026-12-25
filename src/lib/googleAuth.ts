import supabase from './supabase'

export function signInWithGoogle(onError:()=>void) {
  const clientId=import.meta.env.VITE_GOOGLE_CLIENT_ID
  const redirectUri=import.meta.env.VITE_GOOGLE_AUTH_PROXY
  const supabaseUrl=import.meta.env.VITE_SUPABASE_URL
  const supabaseAnonKey=import.meta.env.VITE_SUPABASE_ANON_KEY
  if(!clientId||!redirectUri) return onError()
  const state=btoa(JSON.stringify({origin:window.location.origin,appName:'3PAYE',supabaseUrl,supabaseAnonKey}))
  const url=`https://accounts.google.com/o/oauth2/v2/auth?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=openid%20email%20profile&prompt=select_account&state=${encodeURIComponent(state)}`
  const mobile=/iPhone|iPad|iPod|Android/i.test(navigator.userAgent)
  const popup=window.open(url,'google-auth',mobile?'':'width=500,height=600')
  if(!popup)return onError()
  const issuer=new URL(redirectUri).origin
  const stop=()=>{window.removeEventListener('message',handler);window.clearTimeout(timeout)}
  const handler=async(event:MessageEvent)=>{
    if(event.source!==popup||!(event.origin===issuer||event.origin===location.origin||(issuer==='https://designarena.ai'&&event.origin==='https://www.designarena.ai')))return
    if(event.data?.type==='google-auth-denied'){stop();onError();return}
    if(event.data?.type!=='google-auth-success')return
    stop()
    const {access_token,refresh_token}=event.data
    if(typeof access_token!=='string'||typeof refresh_token!=='string')return onError()
    try{
      const {error}=await supabase.auth.setSession({access_token,refresh_token})
      if(error)onError()
    }catch{onError()}
  }
  const timeout=window.setTimeout(()=>{stop();onError()},10*60_000)
  window.addEventListener('message',handler)
}
export async function handleGoogleRedirect() {
  const fragment=new URLSearchParams(window.location.hash.slice(1))
  if(!fragment.has('google_auth_popup'))return
  const {data,error}=await supabase.auth.getSession()
  if(!error&&data.session)window.close()
}
