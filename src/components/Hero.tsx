import { useState } from 'react'
import { ArrowLeft, ArrowRight, Building2, Check, ChevronDown, ListPlus, MapPin, Search, SlidersHorizontal, X } from 'lucide-react'
import { useOffice } from '../contexts/office-context'
import { ascii, compact, defaultFilters, findEstates, fmt, label, type Filters } from '../lib/types'
import { ErrorLine, Frame, Select } from './Common'
import { useOutside } from '../lib/hooks'

function extraCount(f:Filters){return [f.low,f.high,f.min,f.max,f.beds,f.monthly].filter(Boolean).length+f.features.length}
export function Hero(){
  const {lang,t,catalog,ready,draft,setDraft,browse,open}=useOffice()
  const [slide,move]=useState(0)
  const [menu,pick]=useState('')
  const box=useOutside<HTMLFormElement>(()=>pick(''))
  const scene=ready?catalog.scenes[slide]:null
  const shift=(by:number)=>move(i=>(i+by+catalog.scenes.length)%catalog.scenes.length)
  const popular=ready?catalog.districts.filter(d=>d.popular):[]
  const typed=compact(draft.query)
  const zones=ready?catalog.districts.concat(catalog.regions).filter(x=>!typed?x.popular:compact(x.fa+' '+x.en+' '+(x.aliases||'')).includes(typed)&&compact(x.fa)!==typed&&compact(x.en)!==typed).slice(0,6):[]
  const count=extraCount(draft)
  function submit(query?:string){pick('');browse({...draft,deal:draft.deal||'buy',query:query??draft.query})}
  return <section className={'hero '+(slide?'other-scene':'')} aria-labelledby="slogan">
    <div className="landscape" aria-hidden="true"/>
    <img className="balloon" src="/images/balloon.webp" width="482" height="654" alt={t('بالن ۳پایه بر فراز ائل‌گلی تبریز','3PAYE hot air balloon above El Goli in Tabriz')} fetchPriority="high"/>
    {slide!==0&&scene&&<img key={scene.id} className="hero-slide" alt={scene[lang]} src={scene.photo}/>}
    <div className="hero-shade"/>
    <div className="wrap hero-inner">
      <div className="hero-copy">
        <div className="eyebrow"><span/>{t('گروه مهندسی و املاک ۳پایه','3PAYE Engineering & Real Estate')}</div>
        <h1 id="slogan"><span>{t('سه تخصص','Three pillars')}</span><strong>{t('یک اعتماد','one trust')}</strong></h1>
        <p>{t('ملک را با سه نگاه ببینید؛','Your property through the eyes of')} <span>{t('مهندس، کارشناس، مشاور','an engineer, assessor and advisor.')}</span></p>
      </div>
      <form className="finder" ref={box} onSubmit={e=>{e.preventDefault();submit()}}>
        <div className="deal-tabs" role="group" aria-label={t('نوع معامله','Transaction type')}>
          {ready?catalog.deals.map(d=><button key={d.id} type="button" aria-pressed={(draft.deal||'buy')===d.id} onClick={()=>{pick('');setDraft({...draft,deal:d.id,monthly:'',low:'',high:''})}}>{d[lang]}</button>):<div className="hero-loading"/>}
        </div>
        <div className="find-bar">
          <div className="find-zone">
            <MapPin className="map-icon" size={23} strokeWidth={1.8}/>
            <input aria-label={t('جستجوی محله یا کد ملک','Search by neighbourhood or code')} value={draft.query} onChange={e=>{setDraft({...draft,query:e.target.value});pick('zone')}} placeholder={t('شهر، محله یا کد ملک','City, area or code')} onClick={()=>pick('zone')} onFocus={()=>pick('zone')} autoComplete="off" maxLength={75}/>
            {draft.query&&<button type="button" className="mini-clear" aria-label={t('پاک کردن','Clear')} onClick={()=>setDraft({...draft,query:''})}><X size={15}/></button>}
            {menu==='zone'&&zones.length>0&&<div className="popover find-menu zone-menu">
              <strong>{t('محله‌های تبریز','Tabriz neighbourhoods')}</strong>
              {zones.map(z=><button type="button" key={z.id} onClick={()=>{setDraft({...draft,query:z[lang]});pick('')}}><MapPin size={16}/>{z[lang]}</button>)}
            </div>}
          </div>
          <span className="find-rule first-rule"/>
          <div className="kind-field">
            <button type="button" className="kind-trigger" aria-expanded={menu==='kind'} onClick={()=>pick(menu==='kind'?'':'kind')}><Building2 size={21} strokeWidth={1.7}/><span>{(ready&&label(catalog.kinds,draft.kind,lang))||t('نوع ملک','Property type')}</span><ChevronDown size={16}/></button>
            {menu==='kind'&&ready&&<div className="popover find-menu kind-menu">
              <button type="button" onClick={()=>{setDraft({...draft,kind:''});pick('')}}>{t('همه املاک','All types')}</button>
              {catalog.kinds.map(k=><button type="button" key={k.id} onClick={()=>{setDraft({...draft,kind:k.id});pick('')}}>{k[lang]}{draft.kind===k.id&&<Check size={16}/>}</button>)}
            </div>}
          </div>
          <span className="find-rule"/>
          <button type="button" className="filter-trigger" aria-label={t('فیلترهای بیشتر','More filters')} onClick={()=>{pick('');open({view:'filters'})}}><SlidersHorizontal size={20} strokeWidth={1.75}/><span>{t('فیلترها','Filters')}</span>{count>0&&<b>{fmt(count,lang)}</b>}</button>
          <button type="submit" className="find-submit" disabled={!ready}><Search size={22} strokeWidth={2.2}/>{t('جستجو','Search')}</button>
        </div>
        <div className="quick-places">
          {ready&&<span>{t('محله‌های محبوب:','Popular areas:')}</span>}
          {popular.map(x=><button type="button" key={x.id} onClick={()=>submit(x[lang])}>{x[lang]}</button>)}
        </div>
        <div className="intake-shortcuts">
          <button type="button" onClick={()=>{pick('');open({view:'request',code:'property',preset:draft})}}><ListPlus size={17}/>{draft.deal==='rent'?t('ثبت درخواست اجاره','Request a rental'):t('ثبت درخواست خرید','Request to buy')}</button>
        </div>
      </form>
      {ready&&<div className="slide-controls" dir="ltr">
        <button type="button" onClick={()=>shift(-1)} aria-label={t('تصویر قبلی','Previous image')}><ArrowLeft size={20}/></button>
        <button type="button" onClick={()=>shift(1)} aria-label={t('تصویر بعدی','Next image')}><ArrowRight size={20}/></button>
        <div className="slide-dots">{catalog.scenes.map((s,i)=><button key={s.id} aria-label={s[lang]} aria-pressed={i===slide} onClick={()=>move(i)}/>)}</div>
      </div>}
    </div>
  </section>
}
export function FilterPanel(){
  const {draft,catalog,lang,t,browse,estates}=useOffice()
  const [f,edit]=useState(draft)
  const set=(v:Partial<Filters>)=>edit(old=>({...old,...v}))
  const results=findEstates(estates,f,catalog)
  const invalid=(f.low&&f.high&&+f.low>+f.high)||(f.min&&f.max&&+f.min>+f.max)
  const number=(key:'low'|'high'|'min'|'max'|'monthly',text:string)=><label className="field">{text}<input inputMode="numeric" value={fmt(f[key],lang)} onChange={e=>set({[key]:ascii(e.target.value).replace(/[^\d]/g,'').slice(0,9)})} placeholder={t('بدون محدودیت','No limit')}/></label>
  return <Frame title={t('فیلترهای جستجو','Search filters')}>
    <form className="form-stack" onSubmit={e=>{e.preventDefault();if(!invalid)browse(f)}}>
      <div className="pair"><Select items={catalog.deals} value={f.deal} change={deal=>set({deal,monthly:'',low:'',high:''})} label={t('نوع معامله','Transaction')} empty={t('همه','All')}/><Select items={catalog.kinds} value={f.kind} change={kind=>set({kind})} label={t('نوع ملک','Property type')} empty={t('همه','All')}/></div>
      <label className="field">{t('شهر، منطقه، محله یا کد ملک','City, district, neighbourhood or code')}<input list="zones" value={f.query} onChange={e=>set({query:e.target.value})} placeholder={t('همه محله‌های تبریز','All Tabriz neighbourhoods')}/><datalist id="zones">{catalog.regions.concat(catalog.districts).map(d=><option value={d[lang]} key={d.id}/>)}</datalist></label>
      <fieldset><legend>{f.deal==='rent'?t('ودیعه (میلیون تومان)','Deposit (million toman)'):t('قیمت (میلیون تومان)','Price (million toman)')}</legend><div className="pair">{number('low',t('حداقل','Minimum'))}{number('high',t('حداکثر','Maximum'))}</div></fieldset>
      {f.deal==='rent'&&number('monthly',t('حداکثر اجاره ماهانه (میلیون تومان)','Max monthly rent (million toman)'))}
      <div className="pair">{number('min',t('حداقل متراژ','Min. area (m²)'))}{number('max',t('حداکثر متراژ','Max. area (m²)'))}</div>
      <fieldset><legend>{t('حداقل تعداد اتاق خواب','Minimum bedrooms')}</legend><div className="choice-row"><button type="button" aria-pressed={!f.beds} onClick={()=>set({beds:''})}>{t('فرقی ندارد','Any')}</button>{Array.from({length:5},(_,i)=><button type="button" key={i} aria-pressed={f.beds===String(i+1)} onClick={()=>set({beds:String(i+1)})}>{fmt(i+1,lang)}+</button>)}</div></fieldset>
      <fieldset><legend>{t('امکانات','Amenities')}</legend><div className="choice-row">{catalog.features.map(a=><button type="button" key={a.id} aria-pressed={f.features.includes(a.id)} onClick={()=>set({features:f.features.includes(a.id)?f.features.filter(x=>x!==a.id):[...f.features,a.id]})}>{a[lang]}</button>)}</div></fieldset>
      <ErrorLine text={invalid?t('حداقل نباید از حداکثر بیشتر باشد.','Minimum must be lower than maximum.'):''}/>
      <div className="form-actions"><button type="submit" disabled={!!invalid} className="btn primary grow"><Search size={18}/>{t(`نمایش ${fmt(results.length,lang)} ملک`,`Show ${results.length} properties`)}</button><button className="btn pale" type="button" onClick={()=>edit(defaultFilters(''))}>{t('حذف فیلترها','Reset')}</button></div>
    </form>
  </Frame>
}
