import { useEffect, useRef } from 'react'

// Latest-callback ref keeps the listeners stable while always calling the newest handler.
export function useOutside<T extends HTMLElement>(outside:()=>void){
  const box=useRef<T>(null)
  const callback=useRef(outside)
  useEffect(()=>{callback.current=outside})
  useEffect(()=>{
    const handle=(e:Event)=>{if(!box.current?.contains(e.target as Node))callback.current()}
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape')callback.current()}
    document.addEventListener('pointerdown',handle);document.addEventListener('keydown',key)
    return()=>{document.removeEventListener('pointerdown',handle);document.removeEventListener('keydown',key)}
  },[])
  return box
}
