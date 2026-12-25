import { useState, type FormEvent } from 'react'
import { CalendarClock, Check, ChevronDown, House, Pencil, UserRoundPlus } from 'lucide-react'
import { useOffice } from '../contexts/office-context'
import { api, friendly } from '../lib/api'
import { fmt, humanDate, isOpenLead, label, money, type Buyer, type Catalog, type Estate, type Lead, type Place, type Ticket } from '../lib/types'
import { areaNames, includesPlace, leadPlaces, selectedPlaces, validPlaces } from '../lib/areas'
import { mobile } from '../../shared/intake'
import { buyerDefaults, contactOf, validContact } from '../lib/intake'
import { ContactFields, Preferences } from './IntakeFields'
import { Arrow, ErrorLine, Frame, Select, Spin } from './Common'
import { MiniEstate } from './Properties'
import { includesBankDetails } from '../../shared/sensitive'

const localTime = (date:Date) => new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16)

function buyerMatches(b:Buyer, estates:Estate[], areas:Place[], c:Catalog, linked?:number|null) {
  return estates.filter(e=>e.id!==linked && e.deal===b.deal && (!b.kind||b.kind===e.kind) &&
    includesPlace(e,areas,c) && e.price>=b.minPrice && (!b.maxPrice||e.price<=b.maxPrice) &&
    e.area>=b.minArea && (!b.maxArea||e.area<=b.maxArea) && e.rooms>=b.rooms && b.features.every(key=>e.features.includes(key)))
}

function useBrief(b:Buyer,areas:Place[]) {
  const {catalog,lang,t}=useOffice()
  const range=(low:number,high:number,price=false)=>{
    const format=(n:number)=>price?money(n,lang):fmt(n,lang,true)
    if(!low&&!high)return ''
    return (low&&high?format(low)+t(' تا ',' – ')+format(high):low?t('از ','From ')+format(low):t('تا ','Up to ')+format(high))+(price?t(' تومان',' toman'):t(' مترمربع',' m²'))
  }
  const place=areaNames(areas,catalog,lang)||catalog.office.city[lang]
  const property=[label(catalog.deals,b.deal,lang),label(catalog.kinds,b.kind,lang),place].filter(Boolean).join(' · ')
  const specs=[range(b.minArea,b.maxArea),b.rooms?fmt(b.rooms,lang)+t(' خواب یا بیشتر','+ bedrooms'):'',...b.features.map(f=>label(catalog.features,f,lang))].filter(Boolean).join(' · ')
  return {property,specs,budget:range(b.minPrice,b.maxPrice,true)}
}

export function BuyerForm({lead}:{lead?:Lead}) {
  const {t,lang,catalog,estates,leads,pop,replace,toast,refreshTeam}=useOffice()
  const options=catalog.buyer_options
  const [step,go]=useState(0),[tried,check]=useState(false),[busy,wait]=useState(false),[error,fail]=useState('')
  const [contact,editContact]=useState(()=>contactOf(lead))
  const name=contact.firstName.trim()+' '+contact.lastName.trim(),phone=contact.phone
  const [channel,via]=useState(lead?.channel||'phone'),[stage,move]=useState(lead?.stage||'new')
  const [date,schedule]=useState(lead?.next_at?localTime(new Date(lead.next_at)):'')
  const [note,write]=useState('')
  const [b,update]=useState<Buyer>(()=>lead?.buyer||buyerDefaults())
  const change=(patch:Partial<Buyer>)=>update(prev=>({...prev,...patch}))
  const [areas,locate]=useState<Place[]>(()=>lead?leadPlaces(lead,catalog,estates):[])
  const [now]=useState(()=>Date.now())
  const brief=useBrief(b,areas)
  const matches=buyerMatches(b,estates,selectedPlaces(areas),catalog,lead?.estate_id)
  const validPhone=/^09\d{9}$/.test(mobile(phone))
  const validEmail=!b.email.trim()||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email.trim())
  const active=stage!=='closed'&&stage!=='won'
  const sameNumber=validPhone?leads.find(item=>item.id!==lead?.id&&(item.buyer||item.reason==='property')&&item.phone===mobile(phone)):undefined
  const badBudget=b.maxPrice>0&&b.minPrice>b.maxPrice
  const badArea=b.maxArea>0&&b.minArea>b.maxArea
  const changedDate=date!==(lead?.next_at?localTime(new Date(lead.next_at)):'')
  const dateError=(clock:number)=>!Number.isFinite(Date.parse(date))||(changedDate&&Date.parse(date)<clock-60000)
  const invalidDate=active&&date&&dateError(now)
  const bankInfo=step===0?(includesBankDetails(name)||includesBankDetails(b.email)):step===2&&includesBankDetails(note)
  const invalid=bankInfo||(step===0?(!validContact(contact)||!validEmail||!!sameNumber):step===1?(badBudget||badArea||!validPlaces(areas)):invalidDate)
  const jump=(n:number)=>{if(busy)return;if(n>step&&invalid){check(true);return}check(false);fail('');go(n)}
  function shortcut(days:number){const d=new Date();d.setDate(d.getDate()+days);d.setHours(10,0,0,0);schedule(localTime(d))}
  async function submit(e:FormEvent){
    e.preventDefault()
    if(busy)return
    if(step<2)return jump(step+1)
    if(sameNumber)return jump(0)
    if(active&&date&&dateError(Date.now())){check(true);return}
    if(invalid){check(true);return}
    wait(true);fail('')
    try{
      const result=await api<Pick<Ticket,'id'>>('leads',lead?'PUT':'POST',{
        internal:true,id:lead?.id,version:lead?.version,assignee:lead?.assignee,reason:'property',...contact,
        channel,stage,next_at:active&&date?new Date(date).toISOString():null,note,areas:selectedPlaces(areas),buyer:{...b,email:b.email.trim()}
      })
      await refreshTeam()
      replace({view:'lead',id:result.id})
      toast(lead?.buyer?t('پرونده خریدار به‌روز شد.','Buyer profile updated.'):t('خریدار ثبت شد.','Buyer registered.'))
    }catch(err){
      const code=(err as Error).message
      if(code==='422'){go(0);await refreshTeam();fail(t('ثبت تکراری مجاز نیست. برای این شماره قبلاً پرونده ثبت شده است.','Duplicate blocked. This number is already registered.'))}
      else if(code==='409'){await refreshTeam();pop();toast(friendly(err,t))}
      else fail(friendly(err,t))
    }finally{wait(false)}
  }
  const tab=(i:number,title:string)=><button type="button" aria-current={step===i?'step':undefined} disabled={i>step+1||busy} onClick={()=>jump(i)}><span>{step>i?<Check size={15}/>:fmt(i+1,lang)}</span>{title}</button>
  return <Frame wide className="buyer-dialog" title={lead?.buyer?t('ویرایش پرونده خریدار','Edit buyer profile'):t('ثبت خریدار ملک','Register a property buyer')}>
    <form noValidate onSubmit={submit} autoComplete="off">
      <nav className="buyer-steps" aria-label={t('مراحل ثبت خریدار','Buyer registration steps')}>{tab(0,t('مشخصات فردی','Contact'))}{tab(1,t('ملک و بودجه','Preferences'))}{tab(2,t('پیگیری','Follow-up'))}</nav>
      <div className="buyer-pane form-stack" key={step}>
        {step===0&&<>
          <p className="hint preview-notice">{t('نسخه آزمایشی است. تا پایان بررسی امنیت، اطلاعات واقعی مشتریان را وارد نکنید.','Preview only. Do not enter real customer details until the security review is complete.')}</p>
          <ContactFields data={contact} change={editContact} tried={tried}/>
          {sameNumber&&<div role="alert" className="error-line">{t('برای این شماره قبلاً پرونده ثبت شده است. ثبت تکراری مجاز نیست.','This number is already registered. Duplicates are not allowed.')} <button type="button" className="text-link small" onClick={()=>replace({view:'lead',id:sameNumber.id})}>{t('مشاهده پرونده','View profile')}<Arrow size={15}/></button></div>}
          <div className="pair">
            <label className="field">{t('ایمیل (اختیاری)','Email (optional)')}<input name="email" type="email" dir="ltr" maxLength={254} value={b.email} onChange={e=>change({email:e.target.value,preferred:!e.target.value.trim()&&b.preferred==='email'?'phone':b.preferred})}/>{tried&&!validEmail&&<small className="invalid">{t('ایمیل معتبر وارد کنید.','Enter a valid email.')}</small>}</label>
            <Select label={t('کانال جذب','Lead source')} items={catalog.channels} value={channel} change={via} disabled={!!lead}/>
            <Select label={t('هدف خرید','Buying purpose')} items={options.purposes} empty={t('مشخص نشده','Not specified')} value={b.purpose} change={purpose=>change({purpose})}/>
            <Select label={t('روش تأمین بودجه','Financing')} items={options.financing} empty={t('مشخص نشده','Not specified')} value={b.financing} change={financing=>change({financing})}/>
          </div>
        </>}
        {step===1&&<Preferences b={b} change={change} areas={areas} locate={locate}/>}
        {step===2&&<>
          <div className="buyer-review"><House size={21}/><div><strong>{name} · <bdi dir="ltr">{fmt(mobile(phone),lang)}</bdi></strong><p>{[brief.property,brief.budget,brief.specs].filter(Boolean).join(' · ')}</p></div><button type="button" className="icon-btn soft" aria-label={t('ویرایش نیازها','Edit preferences')} onClick={()=>jump(1)}><Pencil size={16}/></button></div>
          <div className="pair">
            <Select label={t('زمان مورد نظر برای خرید','Purchase timeline')} items={options.timings} empty={t('مشخص نشده','Not specified')} value={b.timing} change={timing=>change({timing})}/>
            <Select label={t('راه ارتباطی ترجیحی','Preferred contact')} items={catalog.channels.filter(c=>c.id!=='assistant'&&c.id!=='web'&&(c.id!=='email'||b.email.trim()))} value={b.preferred} change={preferred=>change({preferred})}/>
            <Select label={t('مرحله فروش','Sales stage')} items={catalog.stages} value={stage} change={move}/>
            {active&&<label className="field">{t('پیگیری بعدی (زمان محلی)','Next follow-up (local time)')}<input type="datetime-local" dir="ltr" value={date} onChange={e=>schedule(e.target.value)}/></label>}
          </div>
          {active&&<div className="choice-row buyer-dates"><CalendarClock size={17}/><button type="button" onClick={()=>shortcut(1)}>{t('فردا ساعت ۱۰','Tomorrow, 10 am')}</button><button type="button" onClick={()=>shortcut(3)}>{t('سه روز دیگر','In 3 days')}</button><button type="button" onClick={()=>shortcut(7)}>{t('هفته آینده','In a week')}</button>{date&&<button type="button" onClick={()=>schedule('')}>{t('پاک کردن','Clear')}</button>}</div>}
          {tried&&invalidDate?<ErrorLine text={t('زمانی در آینده انتخاب کنید.','Select a time in the future.')}/>:active&&date&&<small>{humanDate(new Date(date).toISOString(),lang,true)}</small>}
          <label className="field">{t('یادداشت مشاور','Advisor note')}<textarea value={note} rows={2} maxLength={1200} onChange={e=>write(e.target.value)} placeholder={t('جزئیات گفتگو، اولویت‌ها یا اقدام بعدی…','Conversation, preferences or next steps…')}/></label>
        </>}
      </div>
      <ErrorLine text={bankInfo?t('شماره کارت یا شبا را از پرونده حذف کنید.','Remove card numbers or IBANs from the case.'):error}/>
      <div className="buyer-actions"><button className="btn pale" type="button" disabled={busy} onClick={()=>step?jump(step-1):pop()}>{step?t('قبلی','Back'):t('انصراف','Cancel')}</button>
        {step>0&&!badArea&&!badBudget&&<span aria-live="polite">{fmt(matches.length,lang)} {t('ملک منطبق',matches.length===1?'match':'matches')}</span>}
        <button className="btn primary" disabled={busy} type="submit">{busy?<Spin/>:step===2?<><Check size={18}/>{lead?.buyer?t('ذخیره تغییرات','Save changes'):t('ثبت خریدار','Save buyer')}</>:<>{t('ادامه','Continue')}<Arrow size={18}/></>}</button>
      </div>
    </form>
  </Frame>
}

export function BuyerSummary({lead,buyer:b}:{lead:Lead;buyer:Buyer}){
  const {t,lang,catalog,estates,open}=useOffice()
  const areas=leadPlaces(lead,catalog,estates)
  const brief=useBrief(b,areas)
  const options=catalog.buyer_options
  const matches=buyerMatches(b,estates,areas,catalog,lead.estate_id)
  const info=[label(options.purposes,b.purpose,lang),label(options.financing,b.financing,lang),label(options.timings,b.timing,lang)].filter(Boolean).join(' · ')
  return <>
    <div className="buyer-brief">
      <div className="spread"><strong>{t('پرونده خریدار','Buyer profile')}</strong><button className="text-link small" onClick={()=>open({view:'buyer',id:lead.id})}><Pencil size={15}/>{t('ویرایش پرونده','Edit profile')}</button></div>
      <p>{brief.property}</p>{brief.budget&&<p>{t('بودجه: ','Budget: ')}{brief.budget}</p>}{brief.specs&&<p>{brief.specs}</p>}{info&&<p>{info}</p>}
      <p>{t('راه ارتباطی ترجیحی: ','Preferred contact: ')}{label(catalog.channels,b.preferred,lang)} {b.email&&<> · <a dir="ltr" href={'mailto:'+encodeURIComponent(b.email).replace('%40','@')}>{b.email}</a></>}</p>
    </div>
    {isOpenLead(lead)&&<details className="buyer-matches"><summary><span><House size={17}/>{t('ملک‌های منطبق با نیاز خریدار','Matching properties')} ({fmt(matches.length,lang)})</span><ChevronDown size={16}/></summary>
      {matches.length?matches.map(e=><MiniEstate estate={e} key={e.id}/>):<p className="muted">{t('در حال حاضر فایل دیگری مطابق این شرایط وجود ندارد.','No other listings currently meet these requirements.')}</p>}
    </details>}
  </>
}

export function QualifyBuyer({id}:{id:number}){
  const {open,t}=useOffice()
  return <button className="text-link small" onClick={()=>open({view:'buyer',id})}><UserRoundPlus size={17}/>{t('تکمیل پرونده به عنوان خریدار ملک','Qualify as a property buyer')}</button>
}
