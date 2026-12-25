import { useState } from 'react'
import { ArrowLeft, ArrowRight, Bath, BedDouble, Building2, CalendarDays, Check, ClipboardCheck, Columns2, Copy, Heart, House, Layers3, MapPin, Maximize, Phone, Ruler, Scale, SearchX, SlidersHorizontal, X } from 'lucide-react'
import { useOffice } from '../contexts/office-context'
import { defaultFilters, displayCode, findEstates, fmt, label, money, titleOf, type Estate } from '../lib/types'
import { areaName, placeFrom } from '../lib/areas'
import { Arrow, Frame, Spin } from './Common'
import { Reference } from './IntakeFields'

export function SaveButton({id}:{id:number}){
  const {account,t,toggleSave,saving}=useOffice()
  const saved=account.saves.includes(id)
  return <button className={'save-btn '+(saved?'is-saved':'')} disabled={saving!==null} aria-pressed={saved} aria-label={saved?t('حذف از علاقه‌مندی‌ها','Remove from favourites'):t('ذخیره ملک','Save property')} onClick={()=>void toggleSave(id)}>{saving===id?<Spin/>:<Heart fill={saved?'currentColor':'none'} size={20} strokeWidth={1.8}/>}</button>
}
export function Price({estate:e}:{estate:Estate}){
  const {lang,t}=useOffice()
  return <div className="price">{e.deal==='rent'&&<span>{t('ودیعه: ','Deposit: ')}</span>}{money(e.price,lang)} <small>{t('تومان','toman')}</small>{e.deal==='rent'&&<span> · {e.monthly?`${money(e.monthly,lang)} ${t('اجاره','rent')}`:t('رهن کامل','Full deposit')}</span>}</div>
}
export function MiniEstate({estate:e,save=false}:{estate:Estate;save?:boolean}){
  const {t,lang,open}=useOffice()
  return <div className="mini-estate"><button onClick={()=>open({view:'estate',id:e.id})}><img src={e.photos[0]} alt=""/><span>{titleOf(e,lang)}{e.is_sample&&<small> · {t('نمونه','Sample')}</small>}<Price estate={e}/></span></button>{save&&<SaveButton id={e.id}/>}</div>
}
function Card({estate:e}:{estate:Estate}){
  const {t,lang,catalog,open}=useOffice()
  return <article className="property-card">
    <div className="card-photo"><img src={e.photos[0]} loading="lazy" alt={titleOf(e,lang)}/><div className="deal-label">{label(catalog.deals,e.deal,lang)}</div><SaveButton id={e.id}/></div>
    <div className="card-body">
      <div className="place-line"><MapPin size={16}/>{catalog.office.city[lang]}{t('، ', ', ')}{e.locality||label(catalog.districts,e.district,lang)}{e.is_sample&&<span>{t('نمونه','Sample')}</span>}<Reference file code={displayCode(e.id)}/></div>
      <h3><button onClick={()=>open({view:'estate',id:e.id})}>{titleOf(e,lang)}</button></h3>
      <div className="facts"><span><Maximize/>{fmt(e.area,lang)} {t('متر','m²')}</span>{e.rooms>0&&<span><BedDouble/>{fmt(e.rooms,lang)} {t('خواب','beds')}</span>}<span><Building2/>{label(catalog.kinds,e.kind,lang)}</span></div>
      <div className="card-tail"><Price estate={e}/><Arrow size={20}/></div>
    </div>
  </article>
}
export function Properties(){
  const {lang,t,catalog,search,estates,browse,open,jump,setDraft}=useOffice()
  const [order,sort]=useState('best')
  const [limit,setLimit]=useState(6)
  // New search: reset paging and ordering together with the results.
  const [seenSearch,setSeenSearch]=useState(search)
  if(seenSearch!==search){setSeenSearch(search);setLimit(6);sort('best')}
  const rows=search?findEstates(estates,search,catalog):estates.slice(0,3)
  if(order==='price')rows.sort((a,b)=>a.price-b.price)
  if(order==='high')rows.sort((a,b)=>b.price-a.price)
  if(order==='large')rows.sort((a,b)=>b.area-a.area)
  if(order==='recent')rows.sort((a,b)=>b.id-a.id)
  return <section className="properties-block" id="properties">
    <div className="wrap">
      <div className="section-title">
        <h2>{search?t('نتایج جستجو','Search results'):t('املاک منتخب','Featured properties')}{search&&<span> ({fmt(rows.length,lang)})</span>}</h2>
        <div className="listing-actions">
          {estates.length>1&&rows.length>0&&<button className="text-link compare-start" aria-label={t('مقایسه املاک','Compare properties')} onClick={()=>open({view:'compare',choices:rows.filter(e=>e.deal===rows[0].deal).slice(0,2).map(e=>e.id)})}><Columns2 size={17}/>{t('مقایسه','Compare')}<span>{t('املاک','properties')}</span></button>}
          {!search?<button className="text-link" onClick={()=>browse(defaultFilters(''))}>{t('مشاهده همه املاک','View all properties')}<Arrow/></button>:<button className="text-link" onClick={()=>{setDraft(search);open({view:'filters'})}}><SlidersHorizontal size={17}/>{t('ویرایش جستجو','Edit search')}</button>}
        </div>
      </div>
      {search&&<div className="results-bar"><div className="choice-row">
        <button aria-pressed={!search.deal} onClick={()=>browse({...search,deal:'',monthly:''})}>{t('همه','All')}</button>{catalog.deals.map(d=><button key={d.id} aria-pressed={d.id===search.deal} onClick={()=>browse({...search,deal:d.id,monthly:d.id==='rent'?search.monthly:''})}>{d[lang]}</button>)}
        {search.query&&<button onClick={()=>browse({...search,query:''})}>{search.query} <X size={14}/></button>}
        {search.kind&&<button onClick={()=>browse({...search,kind:''})}>{label(catalog.kinds,search.kind,lang)} <X size={14}/></button>}
      </div><select aria-label={t('مرتب‌سازی','Sort by')} value={order} onChange={e=>sort(e.target.value)}><option value="best">{t('پیشنهاد ۳پایه','Recommended')}</option><option value="recent">{t('جدیدترین','Newest')}</option><option value="price">{t('کمترین قیمت','Lowest price')}</option><option value="high">{t('بیشترین قیمت','Highest price')}</option><option value="large">{t('بیشترین متراژ','Largest area')}</option></select></div>}
      {rows.length?<div className="property-grid">{rows.slice(0,limit).map(e=><Card estate={e} key={e.id}/>)}</div>:<div className="empty-state"><SearchX/><h3>{t('ملکی با این مشخصات پیدا نشد','No properties match these filters')}</h3><p>{t('فیلترها را تغییر دهید یا مشخصات ملک مورد نظرتان را برای ما بفرستید.','Adjust your filters or send your requirements to an advisor.')}</p><div className="form-actions"><button className="btn primary" onClick={()=>browse(defaultFilters(''))}>{t('مشاهده همه','See all')}</button><button className="btn pale" onClick={()=>open({view:'request',code:'property',preset:search||undefined})}>{t('ثبت درخواست ملک','Request a property')}</button></div></div>}
      {rows.length>limit&&<button className="btn pale load-more" onClick={()=>setLimit(limit+6)}>{t('نمایش بیشتر','Show more')}</button>}
      {search&&<button className="text-link reset-results" onClick={()=>{browse(null);jump('home')}}>{t('بازگشت به جستجوی اصلی','Back to main search')}<Arrow/></button>}
    </div>
  </section>
}
export function EstatePanel(){
  const {t,lang,catalog,estates,panel,open,toast}=useOffice()
  const [photo,show]=useState(0)
  const e=estates.find(x=>x.id===panel?.id)
  if(!e)return <Frame title={t('ملک','Property')}><p>{t('این ملک در دسترس نیست.','This property is no longer available.')}</p></Frame>
  const copy=async()=>{try{await navigator.clipboard.writeText(`${location.origin}${location.pathname}?estate=${e.id}`);toast(t('پیوند ملک کپی شد','Property link copied'))}catch{toast(t('مرورگر اجازه کپی نداد.','Clipboard access denied by browser.'))}}
  return <Frame title={titleOf(e,lang)} className="detail-dialog" wide>
    <div className="gallery"><img key={photo} src={e.photos[photo]} alt={titleOf(e,lang)}/>
      <SaveButton id={e.id}/><button onClick={copy} className="save-btn share-btn" aria-label={t('کپی لینک','Copy link')}><Copy size={18}/></button>
      {e.photos.length>1&&<div className="gallery-arrows" dir="ltr"><button onClick={()=>show((photo+e.photos.length-1)%e.photos.length)} aria-label={t('قبلی','Previous')}><ArrowLeft size={18}/></button>{fmt(photo+1,lang)} / {fmt(e.photos.length,lang)}<button onClick={()=>show((photo+1)%e.photos.length)} aria-label={t('بعدی','Next')}><ArrowRight size={18}/></button></div>}
    </div>
    <div className="details">
      <div className="spread"><div className="place-line"><MapPin size={17}/>{catalog.office.city[lang]} · {areaName(placeFrom(e,catalog),catalog,lang)}</div><Reference file code={displayCode(e.id)}/></div>
      <div className="spread"><Price estate={e}/><span className="badge">{label(catalog.deals,e.deal,lang)}</span></div>
      {e.deal!=='rent'&&e.area>0&&<small>{t('قیمت هر متر مربع: ','Price per m²: ')}{fmt(Math.round(e.price/e.area),lang,true)} {t('تومان','toman')}</small>}
      <div className="detail-specs"><span><House/>{label(catalog.kinds,e.kind,lang)}</span><span><Ruler/>{fmt(e.area,lang)} {t('متر مربع','m²')}</span>{!!e.rooms&&<span><BedDouble/>{fmt(e.rooms,lang)} {t('خواب','beds')}</span>}{!!e.floor&&<span><Layers3/>{t('طبقه ','Floor ')}{fmt(e.floor,lang)}</span>}{!!e.year&&<span><CalendarDays/>{t('ساخت ','Built ')}{fmt(e.year,lang)}{t('',' SH')}</span>}</div>
      <p>{t(e.about,e.about_en)}</p>
      <div className="choice-row">{e.features.map(k=><span className="badge" key={k}>{k==='bathtub'?<Bath size={15}/>:<Check size={15}/>}{label(catalog.features,k,lang)}</span>)}</div>
      {e.is_sample&&<small className="hint">{t('این فایل برای معرفی امکانات جستجو است. اطلاعات و قیمت آن نمونه‌اند و ملک برای معامله عرضه نشده است.','This is an illustrative listing with sample pricing, not an offer for sale or rent.')}</small>}
      <div className="listing-support">
        {estates.length>1&&panel?.source!=='compare'&&<button onClick={()=>open({view:'compare',choices:[e.id]})}><Columns2 size={17}/>{t('مقایسه','Compare')}</button>}
        <button onClick={()=>open({view:'service',code:'appraisal',id:e.id})}><ClipboardCheck size={17}/>{t('کارشناسی فنی','Inspection')}</button>
        <button onClick={()=>open({view:'service',code:'contract',id:e.id})}><Scale size={17}/>{t('بررسی قرارداد','Contract review')}</button>
      </div>
      <div className="form-actions"><button className="btn primary grow" onClick={()=>open({view:'request',code:e.is_sample?'property':'visit',id:e.id})}>{e.is_sample?t('درخواست ملک مشابه','Find a similar property'):t('درخواست بازدید','Arrange a viewing')}</button><a className="btn pale" href={'tel:'+catalog.people.at(-1)?.phone}><Phone size={17}/>{t('تماس با مشاور','Call advisor')}</a></div>
    </div>
  </Frame>
}
export function SavedPanel(){
  const {account,t,estates,browse,jump,open}=useOffice()
  const saved=estates.filter(e=>account.saves.includes(e.id))
  return <Frame title={t('علاقه‌مندی‌های من','My saved properties')}>{saved.length?<div className="form-stack">
    {saved.length>1&&<button className="btn primary" onClick={()=>open({view:'compare',source:'saved',choices:account.saves.slice(0,2)})}><Columns2 size={18}/>{t('مقایسه املاک ذخیره‌شده','Compare saved properties')}</button>}
    {saved.map(e=><MiniEstate save key={e.id} estate={e}/>)}<button className="btn pale" onClick={()=>browse(defaultFilters(''))}>{t('مشاهده همه املاک','Explore properties')}</button></div>:<div className="empty-state"><Heart/><h3>{t('هنوز ملکی ذخیره نکرده‌اید','No saved properties yet')}</h3><p>{t('با انتخاب قلب روی هر ملک، آن را اینجا نگه دارید.','Tap the heart on a property to keep it here.')}</p><button className="btn primary" onClick={()=>jump('properties')}>{t('مشاهده املاک','Explore homes')}<Arrow/></button></div>}</Frame>
}
