import { useState } from 'react'
import { Check, ChevronDown, Copy, LockKeyhole } from 'lucide-react'
import { useOffice } from '../contexts/office-context'
import { validAddress, validMobile, validPart } from '../../shared/intake'
import { includesBankDetails } from '../../shared/sensitive'
import { ascii, fmt, money, type Buyer, type Contact, type Offer, type Place } from '../lib/types'
import { ErrorLine, Select } from './Common'
import AreaPicker from './AreaPicker'

export function Reference({code,file=false}:{code:string;file?:boolean}){
  const {lang,t,toast}=useOffice()
  const [copied,mark]=useState(false)
  const copy=async()=>{
    try{await navigator.clipboard.writeText(code);mark(true);toast(t('فقط کد کپی شد.','Only the reference was copied.'));setTimeout(()=>mark(false),1700)}
    catch{window.prompt(t('کد را کپی کنید','Copy the reference'),code)}
  }
  return <button className="reference-tag" type="button" onClick={copy} title={t('کپی کد','Copy code')} aria-label={t('کپی کد ','Copy code ')+code}>{file?t('کد ملک','Listing'):t('کد درخواست','Request')} <bdi dir="ltr">{fmt(code,lang)}</bdi>{copied?<Check size={14}/>:<Copy size={14}/>}</button>
}

export function ContactFields({data,change,tried,owner=false,personal=false}:{data:Contact;change:(c:Contact)=>void;tried:boolean;owner?:boolean;personal?:boolean}){
  const {t}=useOffice()
  const invalid=t('حداقل دو حرف، بدون عدد یا علامت اضافی.','Use at least two letters, without numbers.')
  return <div className="contact-inputs">
    <label className="field">{owner?t('نام مالک *','Owner first name *'):t('نام *','First name *')}<input name="firstName" autoComplete={personal?'given-name':'off'} required value={data.firstName} maxLength={40} onChange={e=>change({...data,firstName:e.target.value})} aria-invalid={tried&&!validPart(data.firstName)}/>{tried&&!validPart(data.firstName)&&<small className="invalid">{invalid}</small>}</label>
    <label className="field">{owner?t('نام خانوادگی مالک *','Owner surname *'):t('نام خانوادگی *','Last name *')}<input name="lastName" autoComplete={personal?'family-name':'off'} required value={data.lastName} maxLength={40} onChange={e=>change({...data,lastName:e.target.value})} aria-invalid={tried&&!validPart(data.lastName)}/>{tried&&!validPart(data.lastName)&&<small className="invalid">{invalid}</small>}</label>
    <label className="field">{owner?t('موبایل مالک *','Owner mobile *'):t('شماره همراه *','Mobile number *')}<input name="phone" dir="ltr" type="tel" autoComplete={personal?'tel':'off'} required value={data.phone} maxLength={21} placeholder="09xx xxx xxxx" onChange={e=>change({...data,phone:e.target.value})} aria-invalid={tried&&!validMobile(data.phone)}/>{tried&&!validMobile(data.phone)&&<small className="invalid">{t('شماره همراه ۱۱ رقمی با ۰۹ وارد کنید.','Use an Iranian mobile number starting with 09.')}</small>}</label>
  </div>
}
export function AddressField({value,change,tried}:{value:string;change:(v:string)=>void;tried:boolean}){
  const {t}=useOffice()
  return <label className="field">{t('آدرس دقیق ملک *','Exact property address *')}<input name="address" required autoComplete="off" value={value} maxLength={300} onChange={e=>change(e.target.value)} placeholder={t('خیابان، کوچه، پلاک و واحد','Street, alley, building and unit')} aria-invalid={tried&&!validAddress(value)}/>{(tried&&!validAddress(value)||includesBankDetails(value))&&<small className="invalid">{t('نشانی کامل و بدون اطلاعات بانکی وارد کنید.','Enter the full address without banking information.')}</small>}<small className="private-caption"><LockKeyhole size={13}/>{t('فقط برای دفتر و تشخیص فایل تکراری؛ در آگهی نمایش داده نمی‌شود.','Private to the office for duplicate checks. Never shown in the ad.')}</small></label>
}
export function Amount({name,label,value,onChange,unit=false,limit,required=false}:{name:string;label:string;value:number;onChange:(value:number)=>void;unit?:boolean;limit?:number;required?:boolean}){
  const {lang,t}=useOffice()
  return <label className="field">{label}<input name={name} aria-label={label} inputMode="numeric" dir="ltr" required={required} value={value?fmt(value,lang,true):''} placeholder={required?'—':t('بدون محدودیت','Any')} onChange={e=>{
    const raw=ascii(e.target.value).replace(/[,٬\s]/g,'')
    if(/^\d*$/.test(raw)&&Number(raw)<=(limit??(unit?900000000000000:10000000)))onChange(Number(raw))
  }}/>{unit&&value>0&&<small className="buyer-money">{money(value,lang)} {t('تومان','toman')}</small>}</label>
}
export function Preferences({b,change,areas,locate,customer=false}:{b:Buyer;change:(v:Partial<Buyer>)=>void;areas:Place[];locate:(items:Place[])=>void;customer?:boolean}){
  const {catalog,t,lang}=useOffice()
  const rent=b.deal==='rent'
  return <>
    <div className="pair"><Select label={t('نوع معامله','Transaction')} items={customer?catalog.deals:catalog.deals.filter(v=>v.id!=='rent')} value={b.deal} change={deal=>change({deal,...(rent!==(deal==='rent')?{minPrice:0,maxPrice:0}:{})})}/><Select label={t('نوع ملک','Property type')} items={catalog.kinds} empty={t('همه انواع','Any type')} value={b.kind} change={kind=>change({kind,rooms:kind==='land'?0:b.rooms})}/></div>
    <AreaPicker values={areas} onChange={locate} multiple/>
    <div className="pair budget-pair">
      <Amount name="minPrice" label={rent?t('حداقل ودیعه (تومان)','Min deposit (toman)'):t('حداقل بودجه (تومان)','Min budget (toman)')} value={b.minPrice} onChange={minPrice=>change({minPrice})} unit/>
      <Amount name="maxPrice" label={rent?t('حداکثر ودیعه (تومان)','Max deposit (toman)'):t('حداکثر بودجه (تومان)','Max budget (toman)')} value={b.maxPrice} onChange={maxPrice=>change({maxPrice})} unit/>
    </div>
    {b.maxPrice>0&&b.minPrice>b.maxPrice&&<ErrorLine text={t('حداکثر بودجه نباید کمتر از حداقل باشد.','Maximum budget cannot be below minimum.')}/>}
    <div className={b.kind==='land'?'pair':'pair buyer-area'}>
      <Amount name="minArea" label={t('حداقل متراژ','Min area (m²)')} value={b.minArea} onChange={minArea=>change({minArea})}/>
      <Amount name="maxArea" label={t('حداکثر متراژ','Max area (m²)')} value={b.maxArea} onChange={maxArea=>change({maxArea})}/>
      {b.kind!=='land'&&<label className="field">{t('حداقل تعداد اتاق','Min rooms')}<span className="select-wrap"><select name="rooms" value={b.rooms} onChange={e=>change({rooms:Number(e.target.value)})}><option value="0">{t('فرقی ندارد','Any')}</option>{Array.from({length:6},(_,i)=><option key={i} value={i+1}>{fmt(i+1,lang)}+</option>)}</select><ChevronDown size={16}/></span></label>}
    </div>
    {b.maxArea>0&&b.minArea>b.maxArea&&<ErrorLine text={t('حداکثر متراژ نباید کمتر از حداقل باشد.','Maximum area cannot be below minimum.')}/>}
    <fieldset><legend>{t('امکانات ضروری','Required amenities')}</legend><div className="choice-row">{catalog.features.map(f=><button type="button" key={f.id} aria-pressed={b.features.includes(f.id)} onClick={()=>change({features:b.features.includes(f.id)?b.features.filter(key=>key!==f.id):[...b.features,f.id]})}>{b.features.includes(f.id)&&<Check size={14}/>}{f[lang]}</button>)}</div></fieldset>
    {customer&&!rent&&<Select items={catalog.buyer_options.financing} label={t('روش تأمین بودجه','Financing')} empty={t('مشخص نشده','Not specified')} value={b.financing} change={financing=>change({financing})}/>}
    {customer&&!rent&&<div className="pair"><Select items={catalog.buyer_options.timings} label={t('زمان خرید','Purchase timeline')} empty={t('مشخص نشده','Not specified')} value={b.timing} change={timing=>change({timing})}/><Select items={catalog.buyer_options.purposes} label={t('هدف خرید','Buying purpose')} empty={t('مشخص نشده','Not specified')} value={b.purpose} change={purpose=>change({purpose})}/></div>}
  </>
}
export function OfferFields({offer,change,areas,locate,tried}:{offer:Offer;change:(v:Offer)=>void;areas:Place[];locate:(items:Place[])=>void;tried:boolean}){
  const {t,catalog,lang}=useOffice()
  const set=(changes:Partial<Offer>)=>change({...offer,...changes})
  return <>
    <div className="pair"><Select label={t('نوع معامله','Transaction')} items={catalog.deals.map(d=>d.id==='buy'?{...d,fa:'فروش',en:'Sale'}:d)} value={offer.deal} change={deal=>set({deal})}/><Select label={t('نوع ملک *','Property type *')} items={catalog.kinds} value={offer.kind} change={kind=>set({kind,...(kind==='land'?{rooms:0,year:undefined,floor:undefined,features:[]}: {})})}/></div>
    <AreaPicker values={areas} onChange={locate} required/>
    {tried&&!areas[0]?.district&&<small className="invalid">{t('محله ملک را تعیین کنید.','Select the property neighbourhood.')}</small>}
    <div className="pair"><Amount name="area" label={t('متراژ *','Area (m²) *')} value={offer.area} onChange={area=>set({area})} required/>{offer.kind!=='land'&&<Amount name="rooms" label={t('تعداد اتاق خواب','Bedrooms')} value={offer.rooms} limit={100} onChange={rooms=>set({rooms})}/>}
    <Amount name="price" label={offer.deal==='rent'?t('ودیعه (تومان)','Deposit (toman)'):t('قیمت پیشنهادی (تومان)','Asking price (toman)')} value={offer.price} onChange={price=>set({price})} unit/>{offer.deal==='rent'&&<Amount name="monthly" label={t('اجاره ماهانه (تومان)','Monthly rent (toman)')} value={offer.monthly} limit={1000000000000} onChange={monthly=>set({monthly})} unit/>}</div>
    <label className="field">{t('عنوان پیشنهادی آگهی','Suggested listing title')}<input maxLength={125} value={offer.title||''} onChange={e=>set({title:e.target.value})}/></label>
    {offer.kind!=='land'&&<><div className="pair"><Amount name="year" label={t('سال ساخت (شمسی)','Construction year (Solar Hijri)')} value={offer.year||0} limit={1600} onChange={year=>set({year:year||undefined})}/><label className="field">{t('طبقه (همکف: صفر)','Floor (ground: zero)')}<select value={offer.floor??''} onChange={e=>set({floor:e.target.value===''?undefined:Number(e.target.value)})}><option value="">{t('مشخص نشده','Not specified')}</option>{Array.from({length:13},(_,i)=><option key={i} value={i-2}>{i===2?t('۰ — همکف','0 — Ground floor'):fmt(i-2,lang)}</option>)}<option value={11}>{t('بالاتر از ۱۰','Above 10')}</option></select></label></div>
    <fieldset><legend>{t('امکانات ملک','Property amenities')}</legend><div className="choice-row">{catalog.features.map(f=>{const selected=offer.features||[];return <button key={f.id} type="button" aria-pressed={selected.includes(f.id)} onClick={()=>set({features:selected.includes(f.id)?selected.filter(id=>id!==f.id):[...selected,f.id]})}>{f[lang]}</button>})}</div></fieldset></>}
    <label className="field">{t('توضیحات پیشنهادی آگهی؛ بدون شماره تماس، نشانی دقیق یا اطلاعات حساس','Suggested description; omit contact details, exact address and sensitive information')}<textarea rows={3} maxLength={2400} value={offer.about||''} onChange={e=>set({about:e.target.value})}/></label>
    {tried&&!offer.area&&<small className="invalid">{t('متراژ ملک را بنویسید.','Provide the property area.')}</small>}
  </>
}
