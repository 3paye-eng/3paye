import { useEffect, useId, useRef, type ReactNode } from 'react'
import { ArrowLeft, ChevronDown, LoaderCircle, X } from 'lucide-react'
import { useOffice } from '../contexts/office-context'
import type { Option } from '../lib/types'

export function Brand({onClick}:{onClick?:()=>void}){
  const {jump,t}=useOffice()
  return <button className="brand" onClick={()=>{onClick?.();jump('home')}} aria-label={t('خانه ۳پایه','3PAYE home')}>
    <img width="52" height="61" src="/images/mark.svg" alt=""/>
    <span dir="ltr" className="wordmark"><b>3</b>PAYE</span>
  </button>
}
export const Arrow=({size=18}:{size?:number})=><ArrowLeft className="direction-arrow" size={size}/>
export const Spin=()=> <LoaderCircle className="animate-spin" size={21} aria-hidden="true"/>
export function Loading(){const {t}=useOffice();return <div className="loading" role="status"><Spin/>{t('در حال دریافت اطلاعات…','Loading…')}</div>}
export function Select({items,value,change,empty,label,disabled}:{items:Option[];value:string;change:(s:string)=>void;empty?:string;label?:string;disabled?:boolean}){
  const {lang}=useOffice()
  return <label className="field">{label}<span className="select-wrap"><select aria-label={label||empty} disabled={disabled} value={value} onChange={e=>change(e.target.value)}>{empty&&<option value="">{empty}</option>}{items.map(x=><option key={x.id} value={x.id}>{x[lang]}</option>)}</select><ChevronDown size={16}/></span></label>
}
export function Frame({title,children,wide=false,className=''}:{title:string;children:ReactNode;wide?:boolean;className?:string}){
  const {pop,close,t}=useOffice()
  const ref=useRef<HTMLDivElement>(null)
  const id=useId()
  useEffect(()=>{
    const prev=document.activeElement as HTMLElement|null
    const before=document.body.style.overflow
    document.body.style.overflow='hidden'
    const root=ref.current
    root?.focus({preventScroll:true})
    const keys=(e:KeyboardEvent)=>{
      if(e.key==='Escape'){e.preventDefault();pop()}
      if(e.key!=='Tab'||!root)return
      const nodes=Array.from(root.querySelectorAll<HTMLElement>('input:not(:disabled),textarea,button:not(:disabled),a[href],select,[tabindex="0"]')).filter(x=>x.offsetParent)
      if(!nodes.length)return
      if(e.shiftKey&&(document.activeElement===nodes[0]||document.activeElement===root)){nodes.at(-1)?.focus();e.preventDefault()}
      else if(!e.shiftKey&&document.activeElement===nodes.at(-1)){nodes[0].focus();e.preventDefault()}
    }
    window.addEventListener('keydown',keys)
    return ()=>{window.removeEventListener('keydown',keys);document.body.style.overflow=before;prev?.focus?.({preventScroll:true})}
  },[pop])
  return <div className="veil" onMouseDown={e=>{if(e.target===e.currentTarget)close()}}>
    <div role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} ref={ref} className={`dialog ${wide?'wide':''} ${className}`}>
      <div className="dialog-top"><h2 id={id}>{title}</h2><button className="icon-btn soft" aria-label={t('بستن','Close')} onClick={pop}><X size={20}/></button></div>
      <div className="dialog-body">{children}</div>
    </div>
  </div>
}
export function ErrorLine({text}:{text:string}){return text?<div className="error-line" role="alert">{text}</div>:null}

