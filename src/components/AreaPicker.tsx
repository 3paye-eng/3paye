import { useId, useMemo, useState } from 'react'
import { ChevronDown, MapPinPlus, Search, X } from 'lucide-react'
import { useOffice } from '../contexts/office-context'
import { blankPlace, placeFrom, selectedPlaces } from '../lib/areas'
import { compact, type Place, type District } from '../lib/types'
import { Select } from './Common'

function LocationRow({value,change,remove,required}:{value:Place;change:(p:Place)=>void;remove?:()=>void;required?:boolean}){
  const {catalog:c,lang,t}=useOffice()
  const [searching,toggle]=useState(false),[term,query]=useState('')
  const id=useId()
  const sorted=useMemo(()=>c.districts.filter(d=>d.id!=='other').sort((a,b)=>a[lang].localeCompare(b[lang],lang)),[c,lang])
  const local=sorted.filter(d=>!value.region||value.region===d.region)
  const extra=value.region?sorted.filter(d=>!d.region):[]
  const hits=searching?local.concat(extra).filter(d=>compact(d.fa+' '+d.en+' '+(d.aliases||'')).includes(compact(term))):[]
  const option=(d:District)=><option key={d.id} value={d.id}>{d[lang]}</option>
  function region(r:string){
    const known=c.districts.find(d=>d.id===value.district)?.region
    change(known&&known!==r?{district:'',region:r}:{...value,region:r})
    query('')
  }
  function choose(district:string){
    change(placeFrom({district,region:value.region},c));query('');toggle(false)
  }
  return <div className="place-row">
    <div className="pair">
      <Select label={t('منطقه شهرداری','Municipal district')} empty={t('همه مناطق تبریز','All Tabriz districts')} value={value.region} items={c.regions} change={region}/>
      <div className="field"><div className="place-tools"><label htmlFor={id}>{t('محله','Neighbourhood')}{required?' *':''}</label>
        <button className="place-search" type="button" aria-expanded={searching} aria-label={t('جستجوی محله','Search neighbourhoods')} onClick={()=>{toggle(!searching);query('')}}>{searching?<X size={15}/>:<Search size={15}/>} {searching?t('بستن','Close'):t('جستجو','Search')}</button>
      </div>
      <span className="select-wrap"><select id={id} value={value.district} onChange={e=>choose(e.target.value)} required={required}>
        <option value="">{required?t('انتخاب محله','Choose a neighbourhood'):t('همه محله‌ها','All neighbourhoods')}</option>
        {local.map(option)}
        {!!extra.length&&<optgroup label={t('نام‌های محلی و محدوده‌های دیگر','Additional local names')}>{extra.map(option)}</optgroup>}
        <option value="other">{t('محله دیگر (ورود دستی)','Other (enter name)')}</option>
      </select><ChevronDown size={16}/></span></div>
    </div>
    {searching&&<div className="place-finder">
      <input type="search" autoFocus aria-label={t('نام محله','Find by name')} value={term} onChange={e=>query(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();if(hits.length)choose(hits[0].id)}}} placeholder={t('نام محله یا نام محلی آن را بنویسید…','Type a neighbourhood or its local name…')}/>
      <div>{hits.map(d=><button type="button" key={d.id} onClick={()=>choose(d.id)}>{d[lang]}<small>{c.regions.find(r=>r.id===d.region)?.[lang]}</small></button>)}
        {!hits.length&&<button type="button" onClick={()=>{change({district:'other',region:value.region,locality:term.trim().slice(0,60)});toggle(false);query('')}}>{t('ثبت دستی نام محله','Enter the name manually')}</button>}
      </div>
    </div>}
    {value.district==='other'&&<label className="field">{t('نام محله یا شهرک','Neighbourhood or township')}<input value={value.locality||''} onChange={e=>change({...value,locality:e.target.value})} minLength={2} maxLength={60} required/>{(value.locality?.trim().length||0)<2&&<small className="invalid">{t('نام محله را وارد کنید.','Enter the neighbourhood name.')}</small>}</label>}
    {remove&&<button type="button" className="text-link small danger" onClick={remove}><X size={15}/>{t('حذف محدوده','Remove location')}</button>}
  </div>
}

export default function AreaPicker({values,onChange,multiple,required}:{values:Place[];onChange:(values:Place[])=>void;multiple?:boolean;required?:boolean}){
  const {t}=useOffice()
  const rows=values.length?values:[blankPlace()]
  return <div className="area-picker">
    {rows.map((p,i)=><LocationRow key={i} value={p} change={v=>onChange(rows.map((r,j)=>i===j?v:r))} required={required} remove={rows.length>1?()=>onChange(rows.filter((_,j)=>j!==i)):undefined}/>)}
    {multiple&&rows.length<10&&selectedPlaces(rows).length===rows.length&&<button type="button" className="text-link small" onClick={()=>onChange([...rows,blankPlace()])}><MapPinPlus size={16}/>{t('افزودن محله یا منطقه دیگر','Add another neighbourhood or district')}</button>}
  </div>
}
