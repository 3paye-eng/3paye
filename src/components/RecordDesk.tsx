import { useEffect, useState, type FormEvent } from 'react'
import { ChevronLeft, Clock3, History, Search, Send, ShieldCheck } from 'lucide-react'
import { useOffice } from '../contexts/office-context'
import { api, friendly } from '../lib/api'
import { areaNames } from '../lib/areas'
import { ascii, displayCode, fmt, humanDate, label, normalize, stateLabel, ticketCode, type Audit, type Place, type RecordCard } from '../lib/types'
import { ErrorLine, Frame, Loading } from './Common'
import { Reference } from './IntakeFields'

export function RecordBar({code,file=false}:{code:string;file?:boolean}){
  const {open,t,manager}=useOffice()
  return <div className="record-bar"><Reference code={code} file={file}/>
    {manager&&<button type="button" className="text-link small" onClick={()=>open({view:'lookup',code,source:'history'})}><History size={16}/>{t('تاریخچه تغییرات','Change history')}</button>}
    <button className="text-link small" type="button" onClick={()=>open({view:'distribution',code})}><Send size={15}/>{t('تلگرام و بله','Telegram & Bale')}</button>
  </div>
}

function Timeline({entries}:{entries:Audit[]}){
  const {catalog:c,lang,t,team}=useOffice()
  const fields:Record<string,string>={name:t('نام و نام خانوادگی','Full name'),phone:t('شماره همراه','Mobile'),address:t('آدرس دقیق','Address'),areas:t('محدوده','Location'),kind:t('نوع ملک','Type'),deal:t('معامله','Deal'),reason:t('موضوع','Reason'),channel:t('کانال','Channel'),message:t('توضیحات مشتری','Customer notes'),stage:t('مرحله','Stage'),assignee:t('مشاور','Advisor'),next_at:t('موعد پیگیری','Follow-up'),saleValue:t('فروش قطعی','Sale'),email:t('ایمیل','Email'),minPrice:t('حداقل بودجه','Min budget'),maxPrice:t('حداکثر بودجه','Max budget'),price:t('قیمت یا ودیعه','Price or deposit'),monthly:t('اجاره','Rent'),area:t('متراژ','Area'),minArea:t('حداقل متراژ','Min area'),maxArea:t('حداکثر متراژ','Max area'),rooms:t('تعداد خواب','Bedrooms'),preferred:t('راه ارتباطی','Contact method'),purpose:t('هدف خرید','Purpose'),financing:t('تأمین بودجه','Financing'),timing:t('زمان خرید','Timeline'),features:t('امکانات','Features'),title:t('عنوان','Title'),title_en:t('عنوان انگلیسی','English title'),about:t('معرفی','Description'),about_en:t('معرفی انگلیسی','English description'),state:t('وضعیت ملک','Visibility'),featured:t('ملک منتخب','Featured'),floor:t('طبقه','Floor'),year:t('سال ساخت','Year'),photos:t('تعداد عکس','Photos'),photoChange:t('تصاویر تغییر کرد','Photos changed'),file_id:t('کد فایل','Property code'),estate_id:t('ملک مرتبط','Related property')}
  const options={kind:c.kinds,deal:c.deals,reason:c.reasons,stage:c.stages,channel:c.channels,preferred:c.channels,...{purpose:c.buyer_options.purposes,financing:c.buyer_options.financing,timing:c.buyer_options.timings}}
  function value(key:string,v:unknown){
    if(v==null||v==='')return '—'
    if(key==='assignee')return team.find(m=>m.user_id===v)?.name||t('همکار سابق','Former advisor')
    if(key==='next_at')return humanDate(String(v),lang,true)
    if(key==='file_id'||key==='estate_id')return fmt(displayCode(Number(v)),lang)
    if(key==='areas')return areaNames(v as Place[],c,lang)||'—'
    if(key==='features')return (v as string[]).map(s=>label(c.features,s,lang)).join('، ')||'—'
    if(key==='state')return v==='public'?t('عمومی','Public'):v==='draft'?t('پیش‌نویس','Draft'):t('بایگانی','Archived')
    if(typeof v==='boolean')return v?t('بله','Yes'):t('خیر','No')
    if(Object.hasOwn(options,key))return label(options[key as keyof typeof options],String(v),lang)||'—'
    if(typeof v==='number'&&['price','monthly','minPrice','maxPrice','saleValue'].includes(key))return v?fmt(v,lang,true)+t(' تومان',' toman'):'—'
    return fmt(String(v),lang)
  }
  return <div className="revision-log">{entries.map((h,i)=><details key={i} open={i===0}>
    <summary><Clock3 size={17}/><span>{h.publication?(h.channel==='telegram'?t('تلگرام','Telegram'):t('بله','Bale'))+' · '+stateLabel(h.publication,t):h.version===1?t('ثبت اولیه','Created'):t('ویرایش پرونده','Updated')} · {fmt(h.code,lang)}<small>{h.actor||t('مشتری','Customer')} · {humanDate(h.date,lang,true)}</small></span><ChevronLeft size={16} className="direction-arrow"/></summary>
    {!!h.changes?.length&&<div className="diff-table">{h.changes.map(change=><div key={change.key}><span>{fields[change.key]||change.key}</span><span>{h.version!==1&&<del>{value(change.key,change.from)}</del>}<b>{value(change.key,change.to)}</b></span></div>)}</div>}
    {h.note&&<p className="hint whitespace-pre-line">{h.note}</p>}
    {h.version!==1&&!h.changes?.length&&!h.note&&!h.publication&&<p className="muted">{t('ذخیره بدون تغییر مشخصات','Saved without field changes')}</p>}
  </details>)}{!entries.length&&<p className="hint">{t('تغییری ثبت نشده است.','No recorded changes.')}</p>}</div>
}
export function Lookup(){
  const {t,lang,open,manager,panel,leads,stock,estates}=useOffice()
  const history=manager&&panel?.source==='history'
  const [q,input]=useState(panel?.code||''),[query,search]=useState(q)
  const [card,set]=useState<RecordCard>(),[error,fail]=useState(''),[busy,wait]=useState(!!query)
  // New lookup key: clear the previous record while the next one loads.
  const lookupKey=`${lang}:${history?'h':''}:${query}`
  const [seenLookup,setSeenLookup]=useState(lookupKey)
  if(seenLookup!==lookupKey){setSeenLookup(lookupKey);wait(!!query);set(undefined);fail('')}
  useEffect(()=>{
    if(!query)return
    let active=true
    api<RecordCard>('reference?code='+encodeURIComponent(query)+(history?'&history=1':'')).then(data=>{if(active)set(data)}).catch(err=>{if(active)fail(err.message==='404'?t('کد مورد نظر پیدا نشد.','No record with this code.'):friendly(err,t))}).finally(()=>{if(active)wait(false)})
    return ()=>{active=false}
  },[query,history,t])
  function submit(e:FormEvent){e.preventDefault();const value=ascii(q).trim();if(!/^\d{4,10}$/.test(value))return fail(t('کد عددی را کامل وارد کنید.','Enter a complete numeric code.'));fail('');search(value)}
  const lead=leads.find(l=>l.id===card?.id),listing=stock.find(e=>e.id===card?.id),visible=estates.find(e=>displayCode(e.id)===card?.code)
  return <Frame wide={history} title={history?t('تاریخچه تغییرات مشتری','Customer change history'):t('جستجو با کد','Find by reference')}><div className="form-stack">
    <form className="ref-search" onSubmit={submit}><input aria-label={t('کد درخواست یا ملک','Request or listing code')} inputMode="numeric" maxLength={10} placeholder={t('کد درخواست یا ملک','Request or listing code')} value={q} onChange={e=>{input(e.target.value);set(undefined);search('');fail('')}}/><button className="btn primary" disabled={busy}><Search size={17}/>{t('جستجو','Search')}</button></form>
    <ErrorLine text={error}/>{busy?<Loading/>:card?<>
      <div className="record-bar"><Reference code={card.code} file={card.kind!=='request'}/>
        {card.kind==='file'?(listing||visible)&&<button className="text-link small" onClick={()=>open(listing?{view:'editor',id:listing.id}:{view:'estate',id:visible!.id})}>{t('مشاهده ملک','View listing')}</button>:lead&&<button className="text-link small" onClick={()=>open({view:'lead',id:lead.id})}>{t('باز کردن پرونده','Open record')}</button>}
        {manager&&!history&&<button className="text-link small" onClick={()=>open({view:'lookup',code:card.code,source:'history'})}><History size={15}/>{t('تاریخچه','History')}</button>}
      </div>
      {history?<Timeline entries={card.history||[]}/>:<><p className="channel-caption">{card.caption}</p><small className="private-caption"><ShieldCheck size={16}/>{t('کد برای ارجاع است و دسترسی به اطلاعات شخصی نمی‌دهد.','A reference does not grant access to personal information.')}</small></>}
    </>:!error&&<p className="hint">{t('برای ارجاع به همکار فقط کد را بفرستید، نه مشخصات مشتری.','Share only the code with a colleague, not customer details.')}</p>}
  </div></Frame>
}
export function CustomerHistory(){
  const {t,lang,open,leads,stock,catalog}=useOffice()
  const [q,input]=useState('')
  const rows=leads.map(l=>({code:ticketCode(l.id),second:l.file_id?displayCode(l.file_id):'',name:l.name,phone:l.phone,subject:label(catalog.reasons,l.reason,lang),at:l.updated_at||l.created_at})).concat(stock.filter(e=>!e.is_sample&&!e.source_id).map(e=>({code:displayCode(e.id),second:'',name:e.name||'',phone:e.phone||'',subject:t('فایل ملک','Listing'),at:e.updated_at||e.created_at}))).filter(r=>normalize([r.code,r.second,r.name,r.phone].join(' ')).includes(normalize(q))).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at))
  return <div className="form-stack"><div className="spread"><h2>{t('تاریخچه مشتریان','Customer history')}</h2><span className="badge"><ShieldCheck size={14}/>{t('فقط مدیر','Manager only')}</span></div>
    <div className="search-plain"><Search size={18}/><input placeholder={t('کد ملک، کد درخواست، نام یا شماره همراه','Property or request code, name or phone')} value={q} onChange={e=>input(e.target.value)}/></div>
    {rows.map(row=><button key={row.code} className="crm-row" onClick={()=>open({view:'lookup',code:row.code,source:'history'})}><History size={20}/><span><b>{row.name}</b><small>{row.subject}</small></span><span>{fmt(row.code,lang)}{row.second&&<small>{t('ملک ','File ')}{fmt(row.second,lang)}</small>}</span><span>{humanDate(row.at,lang,true)}</span><ChevronLeft size={17} className="direction-arrow"/></button>)}
    {!rows.length&&<p className="hint">{t('پرونده‌ای برای نمایش نیست.','No customer records to display.')}</p>}
  </div>
}
