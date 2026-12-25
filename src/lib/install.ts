import { useSyncExternalStore } from 'react'
import { useOffice } from '../contexts/office-context'

type InstallPrompt=Event & { prompt:()=>Promise<void>; userChoice:Promise<{outcome:'accepted'|'dismissed'}> }
const display=window.matchMedia('(display-mode: standalone), (display-mode: minimal-ui), (display-mode: window-controls-overlay)')
export const standalone=()=>display.matches||(navigator as Navigator & {standalone?:boolean}).standalone===true
export const installLink=new URL('/?install=1',location.origin).href
const listeners=new Set<()=>void>()
const subscribe=(fn:()=>void)=>{listeners.add(fn);return ()=>{listeners.delete(fn)}}
const notify=()=>listeners.forEach(fn=>fn())
let deferred:InstallPrompt|undefined
let installed=false,busy=false
const status=()=>installed||standalone()?'installed':busy?'prompting':deferred?'ready':'guide'

// Capture the browser's single-use prompt before any dialogs or routes mount.
window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();deferred=event as InstallPrompt;installed=false;notify()
})
window.addEventListener('appinstalled',()=>{installed=true;deferred=undefined;notify()})
display.addEventListener?.('change',notify)

if(import.meta.env.PROD && 'serviceWorker' in navigator && window.isSecureContext){
  void navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(()=>{
    console.warn('3PAYE: offline screen unavailable in this browser.')
  })
}

export function useInstall(){
  const {open,pop,toast,t,panel}=useOffice()
  const state=useSyncExternalStore(subscribe,status)
  async function install(){
    if(busy||installed||standalone())return
    const prompt=deferred
    const guide=()=>{if(panel?.view!=='install')open({view:'install'})}
    if(!prompt)return guide()
    busy=true;deferred=undefined;notify()
    try{
      await prompt.prompt()
      if((await prompt.userChoice).outcome==='accepted'){
        installed=true
        if(panel?.view==='install')pop()
        toast(t('درخواست نصب ۳پایه تأیید شد.','3PAYE installation accepted.'))
      }else toast(t('نصب لغو شد.','Installation cancelled.'))
    }catch{guide()}
    finally{busy=false;notify()}
  }
  return {state,install}
}
