import { useState, type FormEvent } from 'react'
import { Check, CheckCircle2, ClipboardList, Pencil, Send, Upload, X } from 'lucide-react'
import { useOffice } from '../contexts/office-context'
import { useAuth } from '../contexts/auth-context'
import { api, friendly } from '../lib/api'
import { compact, displayCode, fmt, label, money, ticketCode, type Buyer, type Offer, type Place, type Ticket } from '../lib/types'
import { areaNames, placeFrom, selectedPlaces, validPlaces } from '../lib/areas'
import AreaPicker from './AreaPicker'
import { Arrow, ErrorLine, Frame, Select, Spin } from './Common'
import { includesBankDetails } from '../../shared/sensitive'
import { validAddress } from '../../shared/intake'
import { buyerDefaults, contactOf, validContact } from '../lib/intake'
import { AddressField, ContactFields, OfferFields, Preferences, Reference } from './IntakeFields'

import { compress } from '../lib/photos'

export function Inquiry(){
  const {panel,catalog,t,lang,estates,replace,refreshAccount,refreshTeam,pop,toast}=useOffice()
  const internal=!!panel?.internal
  const [reason,why]=useState(panel?.code||'advice')
  const [channel,via]=useState(internal?'phone':panel?.source||'web')
  const [person,setPerson]=useState(()=>contactOf()),[address,writeAddress]=useState('')
  const [photos,setPhotos]=useState<string[]>([]),[reading,setReading]=useState(false),[photoError,setPhotoError]=useState('')
  const [review,showReview]=useState(false)
  const [message,type]=useState(panel?.draft||'')
  const linked=estates.find(e=>e.id===panel?.id)
  const preset=panel?.preset
  const [areas,locate]=useState<Place[]>(()=>{
    if(linked)return [placeFrom(linked,catalog)]
    const term=compact(preset?.query||panel?.draft||'')
    const region=catalog.regions.find(r=>compact(r.fa)===term||compact(r.en)===term)
    if(region)return [{district:'',region:region.id}]
    const district=catalog.districts.find(d=>compact(d.fa)===term||compact(d.en)===term)
    return district?[placeFrom({district:district.id},catalog)]:[]
  })
  const [b,update]=useState<Buyer>(()=>({...buyerDefaults(),deal:linked?.deal||preset?.deal||'buy',kind:linked?.kind||preset?.kind||'',
    minPrice:Number(preset?.low||0)*1e6,maxPrice:Number(preset?.high||0)*1e6,minArea:Number(preset?.min||0),maxArea:Number(preset?.max||0),rooms:preset?.kind==='land'?0:Number(preset?.beds||0),features:preset?.features||[]}))
  const [offer,editOffer]=useState<Offer>(()=>({deal:'buy',kind:catalog.kinds[0].id,area:0,rooms:0,price:0,monthly:0}))
  const [consent,agree]=useState(internal)
  const [busy,wait]=useState(false),[error,fail]=useState('')
  const [tried,check]=useState(false)
  const selling=reason==='sale',property=reason==='property'
  const stepped=selling||property,details=stepped&&!review
  const offerBankInfo=selling&&[offer.title,offer.about].some(includesBankDetails)
  const bankInfo=offerBankInfo||includesBankDetails(message)||selling&&includesBankDetails(address)
  const invalid=!validPlaces(areas)||property&&(b.maxPrice>0&&b.minPrice>b.maxPrice||b.maxArea>0&&b.minArea>b.maxArea)||selling&&(!validAddress(address)||!areas[0]?.district||!offer.area||offerBankInfo||includesBankDetails(address))
  const priceLine=b.minPrice||b.maxPrice?[b.minPrice?t('از ','From ')+money(b.minPrice,lang):'',b.maxPrice?t('تا ','Up to ')+money(b.maxPrice,lang):''].filter(Boolean).join(' ')+t(' تومان',' toman'):t('بدون محدودیت قیمت','No budget limit')
  const summary=[label(catalog.kinds,selling?offer.kind:b.kind,lang)||t('همه انواع','Any type'),areaNames(areas,catalog,lang)||catalog.office.city[lang],selling?fmt(offer.area,lang,true)+t(' مترمربع',' m²'):priceLine].join(' · ')
  async function addPhotos(files:File[]){
    setReading(true);setPhotoError('')
    const added=photos.slice()
    let skipped=files.length>8-photos.length
    try{
      for(const file of files.slice(0,8-photos.length)){
        try{
          const image=await compress(file)
          if(added.includes(image))continue
          if(added.reduce((sum,value)=>sum+value.length,image.length)>2200000){skipped=true;continue}
          added.push(image)
        }catch{skipped=true}
      }
      setPhotos(added)
      if(skipped)setPhotoError(t('بعضی عکس‌ها اضافه نشدند. حداکثر ۸ عکس JPG، PNG یا WebP انتخاب کنید و در صورت نیاز حجم عکس‌ها را کم کنید.','Some photos were skipped. Choose up to 8 JPG, PNG or WebP files and reduce their size if needed.'))
    }finally{setReading(false)}
  }
  function showInvalid(){
    check(true)
    requestAnimationFrame(()=>document.querySelector('.intake-dialog .buyer-pane :is(.invalid,.error-line)')?.scrollIntoView({block:'nearest'}))
  }
  function next(value:boolean){
    if(busy||reading)return
    if(value&&invalid)return showInvalid()
    check(false);fail('');showReview(value)
  }
  async function send(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    if(busy||reading)return
    if(details)return next(true)
    if(bankInfo||invalid||!validContact(person)||!consent)return showInvalid()
    wait(true);fail('')
    try{
      const result=await api<Ticket>('leads','POST',{reason,channel,...person,message,consent,internal,areas:selectedPlaces(areas),interest:property?b:undefined,...(selling?{address,offer,images:photos}:{}),estate_id:selling?undefined:panel?.id,website:new FormData(e.currentTarget).get('website')})
      if(internal){await refreshTeam();replace({view:'lead',id:result.id});toast(t('مشتری ثبت شد.','Lead added.'))}
      else {await refreshAccount();replace({view:'success',id:result.id,file_id:result.file_id})}
    }catch(err){fail((err as Error).message==='422'&&!selling?t('درخواست تکراری است. با این شماره قبلاً درخواست ثبت شده است؛ برای اصلاح با دفتر تماس بگیرید.','Duplicate blocked. A request for this mobile already exists. Contact the office for changes.'):friendly(err,t))}finally{wait(false)}
  }
  return <Frame wide className="buyer-dialog intake-dialog" title={selling?t('ثبت ملک','List your property'):property?(b.deal==='rent'?t('ثبت درخواست اجاره','Request a rental'):t('ثبت درخواست خرید','Request to buy')):internal?t('ثبت مشتری جدید','Add a lead'):t('درخواست مشاوره','Request a consultation')}>
    <form onSubmit={send} noValidate>
      {stepped&&<nav className="buyer-steps"><button type="button" aria-current={details?'step':undefined} onClick={()=>next(false)}><span>{review?<Check size={15}/>:fmt(1,lang)}</span>{selling?t('مشخصات ملک','Property details'):t('سلیقه و بودجه','Preferences & budget')}</button><button type="button" aria-current={review?'step':undefined} onClick={()=>next(true)}><span>{fmt(2,lang)}</span>{t('اطلاعات تماس','Contact details')}</button></nav>}
      <div className="buyer-pane form-stack" key={String(review)}>
        {!review&&(internal||!stepped||!['sale','property'].includes(panel?.code||''))&&<Select label={t('موضوع درخواست','Request type')} items={catalog.reasons} value={reason} change={id=>{why(id);check(false);fail('');if(message===panel?.draft)type('');if(id!=='property')locate(areas.slice(0,1))}}/>}
        {panel?.id&&!selling&&<div className="hint">{label(catalog.reasons,reason,lang)} · {t('کد ملک','Property code')} {fmt(displayCode(panel.id),lang)}</div>}
        {details?property?<>
          <p className="intake-context">{t('چند محله و امکانات دلخواهتان را انتخاب کنید. هر کدام از دو مبلغ بودجه را می‌توانید خالی بگذارید.','Choose your areas and must-haves. Leave either end of the budget range open.')}</p>
          <Preferences b={b} change={patch=>update({...b,...patch})} areas={areas} locate={locate} customer/>
        </>:<>
          <p className="intake-context">{t('ملک پس از بررسی دفتر منتشر می‌شود. هر آدرس و شماره مالک فقط یک بار قابل ثبت است.','Your listing is reviewed by the office. Each address and owner mobile may only be registered once.')}</p>
          <OfferFields offer={offer} change={editOffer} areas={areas} locate={locate} tried={tried}/>
          {offerBankInfo&&<ErrorLine text={t('اطلاعات بانکی را از عنوان و توضیحات ملک حذف کنید.','Remove banking information from the listing title and description.')}/>}
          <AddressField value={address} change={writeAddress} tried={tried}/>
          <fieldset><legend>{t('عکس‌های ملک (اختیاری)','Property photos (optional)')}</legend>
            <p className="hint">{t('تا ۸ عکس اضافه کنید. عکس‌ها پس از ارسال فقط برای بررسی دفتر در دسترس‌اند. از مدارک و اطلاعات شخصی عکس نگذارید.','Add up to 8 photos. Submissions are private to the office for review. Do not include documents or personal details.')}</p>
            <div className="photo-edit">{photos.map((image,i)=><button key={image} type="button" disabled={reading} aria-label={t('حذف عکس ','Remove photo ')+fmt(i+1,lang)} onClick={()=>setPhotos(photos.filter((_,index)=>index!==i))}><img src={'data:image/jpeg;base64,'+image} alt={t('عکس ملک ','Property photo ')+fmt(i+1,lang)}/><X size={17}/></button>)}
            {photos.length<8&&<label className="btn pale"><Upload size={17}/>{reading?t('در حال آماده‌سازی…','Preparing…'):t('انتخاب عکس‌ها','Choose photos')}<input className="hidden" type="file" multiple disabled={reading} accept="image/jpeg,image/png,image/webp" onChange={e=>{const files=Array.from(e.target.files||[]);e.target.value='';if(files.length)void addPhotos(files)}}/></label>}</div>
            <ErrorLine text={photoError}/>
          </fieldset>
        </>:<>
          {review&&<div className="intake-summary"><div className="spread"><b>{selling?t('ملک شما','Your property'):label(catalog.deals,b.deal,lang)}</b><button className="text-link small" type="button" onClick={()=>next(false)}><Pencil size={14}/>{t('ویرایش','Edit')}</button></div><p>{summary}</p></div>}
          <p className="hint preview-notice">{t('نسخه آزمایشی است. تا پایان بررسی امنیت، اطلاعات واقعی مشتریان را وارد نکنید.','Preview only. Do not enter real customer details until the security review is complete.')}</p>
          {internal&&<Select label={t('کانال ارتباطی','Contact channel')} items={catalog.channels} value={channel} change={via}/>}
          <ContactFields data={person} change={setPerson} tried={tried} owner={selling} personal={!internal}/>
          {!stepped&&<AreaPicker values={areas} onChange={locate}/>}
          <input name="website" className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true"/>
          <label className="field">{t('توضیحات (اختیاری)','Notes (optional)')}<textarea rows={3} value={message} maxLength={1600} onChange={e=>type(e.target.value)} placeholder={property?t('مثلاً نورگیر، رو به پارک و نزدیک مدرسه…','For example, bright, facing a park, near a school…'):t('در مورد درخواستتان بنویسید…','Tell us what you need…')}/></label>
          {bankInfo?<ErrorLine text={t('پیش از ارسال، شماره کارت یا شبای بانکی را حذف کنید.','Remove card or IBAN details before submitting.')}/>:<small className="guide-note">{t('رمز، شماره کارت، کد ملی یا مشخصات سند را اینجا ننویسید.','Never enter passwords, card numbers, identity numbers or deed details here.')}</small>}
          {!internal&&<label className="check-field"><input type="checkbox" checked={consent} onChange={e=>agree(e.target.checked)}/>{t('نام، نام خانوادگی و شماره تماس را درست وارد کرده‌ام و با ذخیره اطلاعات و تماس ۳پایه برای پیگیری موافقم.','I confirm that my name and mobile are correct and agree to 3PAYE storing these details and contacting me.')}</label>}
          {tried&&!consent&&<small className="invalid">{t('تأیید رضایت برای ثبت درخواست لازم است.','Consent is required.')}</small>}
        </>}
      </div>
      <ErrorLine text={error}/>
      <div className="buyer-actions"><button type="button" className="btn pale" disabled={busy} onClick={()=>review?next(false):pop()}>{review?t('قبلی','Back'):t('انصراف','Cancel')}</button>
        <button className="btn primary" type="submit" disabled={busy||reading}>{busy?<Spin/>:details?<>{t('ادامه','Continue')}<Arrow/></>:<><Send size={17}/>{selling?t('ثبت ملک','Submit property'):internal?t('ثبت مشتری','Save lead'):t('ثبت درخواست','Submit request')}</>}</button>
      </div>
    </form>
  </Frame>
}
export function Receipt(){
  const {t,panel,replace,close}=useOffice()
  const {session}=useAuth()
  return <Frame title={t('تأیید درخواست','Confirmation')}><div className="empty-state receipt"><CheckCircle2/><h3>{t('درخواست شما ثبت شد','We received your request')}</h3><div className="record-bar"><Reference code={ticketCode(panel!.id!)}/>{panel?.file_id&&<Reference file code={displayCode(panel.file_id)}/>}</div><p>{session?t('وضعیت درخواست را در حساب کاربری خود ببینید.','Track progress in your account.'):t('برای پیگیری درخواست از بخش «پیگیری درخواست‌ها» در همین مرورگر و در حالت مهمان استفاده کنید.','Track progress under Track requests on this browser while signed out.')}</p><button className="btn primary" onClick={()=>replace({view:'account'})}><ClipboardList size={17}/>{t('پیگیری درخواست‌ها','Track requests')}</button><button className="text-link" onClick={close}>{t('بستن','Close')}</button></div></Frame>
}
