import { compress } from '../lib/photos'
import { lazy, Suspense, useState, type FormEvent } from 'react'
import { BarChart3, BellRing, Building2, CalendarPlus, Check, ChevronLeft, CircleUserRound, ClipboardList, Clock3, Copy, ContactRound, Film, History, Pencil, Phone, Plus, RefreshCw, Search, Sparkles, Trash2, Upload, UserRoundPlus, Users, X } from 'lucide-react'
import { useOffice } from '../contexts/office-context'
import { api, friendly } from '../lib/api'
import { nextAction, suggestedHomes } from '../lib/assistant'
import { ascii, displayCode, dueLead, fmt, humanDate, isOpenLead, label, money, normalize, ticketCode, titleOf, type Estate, type Lead, type Member } from '../lib/types'
import { ErrorLine, Frame, Loading, Select, Spin } from './Common'
import { MiniEstate } from './Properties'
import { BuyerSummary, QualifyBuyer } from './Buyers'
import { areaName, areaNames, blankPlace, leadPlaces, placeFrom, selectedPlaces, validPlaces } from '../lib/areas'
import { includesBankDetails } from '../../shared/sensitive'
import AreaPicker from './AreaPicker'
import Manager from './Manager'
import { validAddress } from '../../shared/intake'
import { contactOf, validContact } from '../lib/intake'
import { AddressField, ContactFields, Reference } from './IntakeFields'
import { CustomerHistory, RecordBar } from './RecordDesk'
const Studio=lazy(()=>import('./Publishing').then(m=>({default:m.Studio})))

function Pipeline({buyersOnly,owner}:{buyersOnly:boolean;owner:string}){
  const {catalog,t,lang,leads:all,stock,open,manager,team}=useOffice()
  const leads=buyersOnly?all.filter(l=>l.buyer):all
  const [q,type]=useState(''),[stage,set]=useState(''),[channel,pick]=useState(''),[due,focus]=useState(false)
  const [assigned,who]=useState(owner),[region,zone]=useState('')
  const [timing,when]=useState('')
  const timings=catalog.buyer_options.timings
  const rank=(lead:Lead)=>!isOpenLead(lead)?timings.length+1:lead.buyer?.timing?timings.findIndex(x=>x.id===lead.buyer?.timing):timings.length
  const rows=leads.filter(x=>{
    const b=x.buyer
    const locations=leadPlaces(x,catalog,stock)
    if(region&&!locations.some(p=>p.region===region))return false
    const preferences=[x.file_id?displayCode(x.file_id):'',b?.email,label(catalog.kinds,b?.kind||x.interest?.kind||x.offer?.kind||'',lang),areaNames(locations,catalog,lang)].join(' ')
    return (!timing||b?.timing===timing)&&(!assigned||(assigned==='free'?!x.assignee:x.assignee===assigned))&&(!stage||stage===x.stage)&&(!channel||channel===x.channel)&&(!due||dueLead(x))&&normalize(`${x.name} ${x.phone} ${ticketCode(x.id)} ${preferences}`).includes(normalize(q))
  }).sort((a,b)=>Number(dueLead(b))-Number(dueLead(a))||(buyersOnly?rank(a)-rank(b):0))
  return <div className="form-stack">
    <div className="stage-grid">{catalog.stages.map(s=><button key={s.id} aria-pressed={s.id===stage} onClick={()=>set(s.id===stage?'':s.id)}><b>{fmt(leads.filter(x=>x.stage===s.id).length,lang)}</b>{s[lang]}</button>)}</div>
    <div className="crm-filter"><div className="search-plain"><Search size={18}/><input placeholder={buyersOnly?t('نام، همراه، محله یا نوع ملک','Name, mobile, district or type'):t('نام، شماره همراه یا کد پیگیری','Name, phone or reference')} value={q} onChange={e=>type(e.target.value)}/></div>
      {buyersOnly&&<Select items={timings} value={timing} change={when} empty={t('زمان خرید','Purchase timeline')}/>}
      <Select items={catalog.regions} value={region} change={zone} empty={t('همه مناطق','All districts')}/>
      {manager&&<select value={assigned} aria-label={t('مسئول پرونده','Assigned to')} onChange={e=>who(e.target.value)}><option value="">{t('همه همکاران','All staff')}</option><option value="free">{t('بدون مشاور','Unassigned')}</option>{team.filter(m=>m.permission!=='pending').map(m=><option value={m.user_id} key={m.user_id}>{m.name}</option>)}</select>}
      <Select items={catalog.channels} value={channel} change={pick} empty={t('همه کانال‌ها','All channels')}/><button className={'btn '+(due?'primary':'pale')} onClick={()=>focus(!due)}><BellRing size={16}/>{t('موعد پیگیری','Due')} ({fmt(leads.filter(dueLead).length,lang)})</button></div>
    {rows.length?rows.map(l=><button key={l.id} className="crm-row lead-row" onClick={()=>open({view:'lead',id:l.id})}>
      <CircleUserRound/><span><b>{l.name}</b><small dir="ltr">{fmt(l.phone,lang)}</small></span><span>{l.buyer?t('خریدار ملک','Property buyer'):label(catalog.reasons,l.reason,lang)}<small>{label(catalog.channels,l.channel,lang)} · {t('کد ','Ref. ')}{fmt(ticketCode(l.id),lang)}</small>{l.file_id&&<small>{t('کد ملک ','Listing ')}{fmt(displayCode(l.file_id),lang)}</small>}</span>
      {buyersOnly&&l.buyer&&<span className="buyer-row-needs">{label(catalog.kinds,l.buyer.kind,lang)||t('همه انواع','Any type')}<small>{areaNames(leadPlaces(l,catalog,stock),catalog,lang)||catalog.office.city[lang]}</small></span>}
      {!buyersOnly&&!!leadPlaces(l,catalog,stock).length&&<span className="buyer-row-needs"><small>{areaNames(leadPlaces(l,catalog,stock),catalog,lang)}</small></span>}
      {buyersOnly&&l.buyer&&<span>{l.buyer.maxPrice?t('تا ','Up to ')+money(l.buyer.maxPrice,lang)+t(' تومان',' toman'):t('بدون سقف قیمت','No price limit')}<small>{label(timings,l.buyer.timing,lang)||t('زمان نامشخص','Timeline open')}</small></span>}
      {manager&&<span>{team.find(x=>x.user_id===l.assignee)?.name||t('بدون مشاور','Unassigned')}{team.find(x=>x.user_id===l.assignee)?.permission==='revoked'&&<small className="danger">{t('نیاز به ارجاع مجدد','Reassign required')}</small>}</span>}
      <span className={dueLead(l)?'danger':''}>{l.next_at?humanDate(l.next_at,lang,true):humanDate(l.created_at,lang)}<small>{l.next_at?t('پیگیری','Next follow-up'):t('تاریخ ثبت','Received')}</small></span>
      <span className="badge">{label(catalog.stages,l.stage,lang)}</span><ChevronLeft className="direction-arrow" size={17}/>
    </button>):<div className="empty-state">{buyersOnly&&!leads.length?<><ContactRound/><h3>{t('هنوز خریداری ثبت نشده است.','No buyers yet.')}</h3><p>{t('با ثبت بودجه و محله‌های دلخواه خریدار، ملک‌های منطبق را در پرونده او ببینید.','Record a buyer’s budget and preferred districts to see matching listings in their profile.')}</p></>:<><ClipboardList/><h3>{leads.length?t('موردی با این فیلترها نیست.','No matching inquiries.'):t('هنوز درخواستی در این بخش نیست.','No inquiries here yet.')}</h3></>}</div>}
  </div>
}
function StaffList({navigate}:{navigate:(page:string,owner?:string)=>void}){
  const {team,t,lang,leads,stock,refreshTeam,refreshAccount,toast}=useOffice()
  const [busy,set]=useState(false)
  const [q,search]=useState('')
  async function permission(m:Member,revoke=m.permission==='advisor'){
    if(!window.confirm(revoke?m.permission==='pending'?t('درخواست مشاور رد شود؟','Decline this request?'):t('دسترسی مشاور لغو شود؟ پرونده‌های او برای ارجاع مجدد باقی می‌مانند.','Revoke this advisor’s access? Their cases will remain for reassignment.'):t('هویت همکار را بررسی کرده‌اید؟ دسترسی مشاور فعال شود؟','Have you verified this person? Grant advisor access?')))return
    set(true);try{await api('team','PUT',{user_id:m.user_id,permission:revoke?'revoked':'advisor'});await Promise.all([refreshTeam(),refreshAccount()]);toast(t('دسترسی تغییر کرد.','Access updated.'))}catch(err){toast(friendly(err,t))}finally{set(false)}
  }
  return <div className="form-stack"><div className="hint">{t('همکار پس از ثبت‌نام از بخش حساب من، درخواست دسترسی می‌دهد. پس از احراز هویت حضوری، دسترسی مشاور را فعال کنید. مشاور فقط پرونده‌های ارجاع‌شده را می‌بیند.','Staff apply through My account. Verify each applicant in person before granting access. Advisors see only their assigned inquiries.')}</div>
    <div className="search-plain"><Search size={18}/><input value={q} placeholder={t('جستجوی نام یا ایمیل همکار','Find staff by name or email')} onChange={e=>search(e.target.value)}/></div>
    {team.filter(m=>normalize(m.name+' '+m.email).includes(normalize(q))).sort((a,b)=>Number(b.permission==='pending')-Number(a.permission==='pending')).map(m=>{
      const cases=leads.filter(l=>l.assignee===m.user_id)
      return <div className="crm-row employee-row" key={m.user_id}><CircleUserRound/><span><b>{m.name}</b><small dir="ltr">{m.email}</small></span><span className="badge">{m.permission==='manager'?t('مدیر','Manager'):m.permission==='advisor'?t('مشاور','Advisor'):m.permission==='pending'?t('منتظر بررسی','Pending'):t('غیرفعال','Revoked')}</span>
        {m.permission!=='pending'&&<><button className="text-link small" onClick={()=>navigate('pipeline',m.user_id)}>{fmt(cases.length,lang)} {t('پرونده','cases')} · {fmt(cases.filter(dueLead).length,lang)} {t('سررسید','due')}</button><button className="text-link small" onClick={()=>navigate('stock',m.user_id)}>{fmt(stock.filter(e=>e.created_by===m.user_id).length,lang)} {t('ملک','listings')}</button></>}
        {m.permission!=='manager'&&<button className="btn pale" disabled={busy} onClick={()=>void permission(m)}>{m.permission==='advisor'?t('لغو دسترسی','Revoke'):m.permission==='revoked'?t('فعال‌سازی مجدد','Restore access'):t('تأیید مشاور','Approve')}</button>}
        {m.permission==='pending'&&<button className="btn pale danger" disabled={busy} onClick={()=>void permission(m,true)}>{t('رد درخواست','Decline')}</button>}
      </div>
    })}
    {q&&!team.some(m=>normalize(m.name+' '+m.email).includes(normalize(q)))&&<p className="hint">{t('همکاری با این مشخصات پیدا نشد.','No staff member matches your search.')}</p>}
  </div>
}
function Reports(){
  const {catalog,t,lang,leads}=useOffice()
  return <div className="form-stack"><h2>{t('عملکرد ۹ کانال ارتباطی','Performance by contact channel')}</h2><p className="muted">{t('ورودی وب‌سایت و دستیار مستقیم ثبت می‌شود؛ سایر کانال‌ها بر اساس ثبت مشاوران هستند.','Web and assistant requests are captured directly. Other sources are logged by staff.')}</p>
    {catalog.channels.map(c=>{const rows=leads.filter(l=>l.channel===c.id);return <div className="report" key={c.id}><span>{c[lang]}</span><div><i style={{width:`${100*rows.length/(leads.length||1)}%`}}/></div><b>{fmt(rows.length,lang)} {t('درخواست','leads')}</b><span>{fmt(rows.filter(l=>l.stage==='won').length,lang)} {t('موفق','won')}</span></div>})}
  </div>
}
function Inventory({owner}:{owner:string}){
  const {stock,leads,t,lang,open,catalog,team,manager}=useOffice()
  const [person,who]=useState(owner),[region,where]=useState(''),[q,search]=useState('')
  const pending=leads.filter(l=>l.file_id&&!l.fileReady&&!stock.some(e=>e.id===l.file_id)&&(!person||l.assignee===person)&&(!region||l.areas?.some(p=>p.region===region))&&normalize(`${displayCode(l.file_id)} ${ticketCode(l.id)} ${areaNames(l.areas||[],catalog,lang)}`).includes(normalize(q)))
  const rows=stock.filter(e=>(!person||e.created_by===person)&&(!region||placeFrom(e,catalog).region===region)&&normalize(`${e.title} ${e.title_en} ${displayCode(e.id)} ${areaName(placeFrom(e,catalog),catalog,lang)}`).includes(normalize(q)))
  return <div className="form-stack"><div className="hint">{t('پس از انتشار اولین ملک واقعی، فایل‌های نمونه در سایت عمومی پنهان می‌شوند. انتشار با تأیید مدیر انجام می‌شود.','Sample listings disappear from the public site when the first real listing goes live. Only managers can publish.')}</div>
    <div className="crm-filter"><div className="search-plain"><Search size={18}/><input value={q} placeholder={t('عنوان، محله یا کد ملک','Title, neighbourhood or code')} onChange={e=>search(e.target.value)}/></div>
      {manager&&<Select items={team.filter(m=>m.permission!=='pending').map(m=>({id:m.user_id,fa:m.name,en:m.name}))} empty={t('همه همکاران','All staff')} change={who} value={person}/>}
      <Select items={catalog.regions} empty={t('همه مناطق','All districts')} change={where} value={region}/>
    </div>
    {pending.map(l=><div className="pending-file" key={l.id}><Reference file code={displayCode(l.file_id!)}/><span>{label(catalog.kinds,l.offer!.kind,lang)} · {areaNames(l.areas||[],catalog,lang)}</span><button className="text-link small" onClick={()=>open({view:'lead',id:l.id})}>{t('درخواست ','Request ')}{fmt(ticketCode(l.id),lang)}</button><button className="btn pale" onClick={()=>open({view:'editor',source_id:l.id})}><Pencil size={15}/>{t('تکمیل فایل','Complete file')}</button></div>)}
    {rows.map(e=><button className="crm-row" key={e.id} onClick={()=>open({view:'editor',id:e.id})}><img src={e.photos[0]} alt=""/><span><b>{titleOf(e,lang)}</b><small>{t('کد ملک ','Listing ')}{fmt(displayCode(e.id),lang)} · {money(e.price,lang)} {t('تومان','toman')}</small><small>{areaName(placeFrom(e,catalog),catalog,lang)} {manager&&(e.is_sample?t('· نمونه','· Sample'):team.find(m=>m.user_id===e.created_by)?.name)}</small></span><span className="badge">{e.state==='public'?t('منتشر شده','Published'):e.state==='archived'?t('بایگانی','Archived'):t('پیش‌نویس','Draft')}</span><Pencil size={17}/></button>)}
    {!rows.length&&!pending.length&&<p className="hint">{t('ملکی برای نمایش نیست.','No matching listings.')}</p>}
  </div>
}
export function Workspace(){
  const {manager,t,open,teamBusy,teamError,refreshTeam,account,team,leads,stock,lang,publications}=useOffice()
  const [tab,choose]=useState(manager?'reports':'pipeline'),[owner,who]=useState('')
  function go(page:string,id=''){who(id);choose(page);if(id||page==='team')window.scrollTo({top:0,behavior:'smooth'})}
  const pending=team.filter(m=>m.permission==='pending').length
  const reviews=publications.filter(item=>item.state===(manager?'pending':'approved')).length
  return <main className="crm-area"><div className="wrap">
    <div className="spread"><div><span className="muted">{account.name}</span><h1>{manager?t('مدیریت دفتر ۳پایه','Office management'):t('پنل مشاوران','Advisor workspace')}</h1></div><div className="form-actions">
      <button className="icon-btn soft" disabled={teamBusy} onClick={()=>void refreshTeam()} title={t('به‌روزرسانی','Refresh')}><RefreshCw size={18} className={teamBusy?'animate-spin':''}/></button>
      <button className="btn pale find-reference" onClick={()=>open({view:'lookup'})}><Search size={17}/>{t('جستجو با کد','Find by code')}</button>
      {tab!=='buyers'&&<button className="btn primary" onClick={()=>open(tab==='stock'?{view:'editor'}:{view:'request',internal:true})}><Plus size={18}/>{tab==='stock'?t('ملک جدید','New property'):t('مشتری جدید','New lead')}</button>}
      {(tab==='buyers'||tab==='pipeline'||manager&&tab==='reports')&&<button className="btn gold" onClick={()=>open({view:'buyer'})}><UserRoundPlus size={18}/>{t('ثبت خریدار','New buyer')}</button>}
    </div></div>
    <nav className={'crm-tabs'+(manager?' manager-tabs':'')}>
      {manager&&<button aria-pressed={tab==='reports'} onClick={()=>go('reports')}><BarChart3/>{t('گزارش و تحلیل','Reports & insights')}</button>}
      <button aria-pressed={tab==='pipeline'} onClick={()=>go('pipeline')}><ClipboardList/>{t('پیگیری مشتریان','Inquiries')}</button>
      <button aria-pressed={tab==='buyers'} onClick={()=>go('buyers')}><ContactRound/>{t('خریداران ملک','Buyers')}</button>
      <button aria-pressed={tab==='stock'} onClick={()=>go('stock')}><Building2/>{t('مدیریت املاک','Inventory')}</button>
      {manager?<button aria-pressed={tab==='team'} onClick={()=>go('team')}><Users/>{t('مدیریت مشاوران','Manage advisors')}{pending>0&&<b>{fmt(pending,lang)}</b>}</button>:<button aria-pressed={tab==='reports'} onClick={()=>go('reports')}><BarChart3/>{t('گزارش کانال‌ها','Channels')}</button>}
      <button aria-pressed={tab==='studio'} onClick={()=>go('studio')}><Film/>{t('استودیو و انتشار','Media studio')}{reviews>0&&<b>{fmt(reviews,lang)}</b>}</button>
      {manager&&<button aria-pressed={tab==='history'} onClick={()=>go('history')}><History/>{t('تاریخچه مشتریان','Customer history')}</button>}
    </nav>
    <section className="crm-content"><ErrorLine text={teamError}/>{teamBusy&&!team.length&&!stock.length&&!leads.length?<Loading/>:!teamError&&<>
      {manager&&<Manager active={tab==='reports'} navigate={go}/>}
      {tab==='studio'?<Suspense fallback={<Loading/>}><Studio/></Suspense>:tab==='history'&&manager?<CustomerHistory/>:tab==='stock'?<Inventory owner={owner} key={owner}/>:tab==='team'&&manager?<StaffList navigate={go}/>:tab==='reports'?(!manager&&<Reports/>):<Pipeline key={tab+owner} owner={owner} buyersOnly={tab==='buyers'}/>}
    </>}</section>
  </div></main>
}
const localInput=(date:string|null)=>{if(!date)return '';const d=new Date(date);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}
function addReminder(lead:Lead,subject:string){
  if(!lead.next_at)return
  const start=new Date(lead.next_at)
  const stamp=(d:Date)=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z')
  const entry=`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//3PAYE//CRM//EN\r\nBEGIN:VEVENT\r\nUID:${lead.id}@3paye.ir\r\nDTSTAMP:${stamp(new Date())}\r\nDTSTART:${stamp(start)}\r\nDTEND:${stamp(new Date(start.getTime()+1800000))}\r\nSUMMARY:3PAYE - ${subject} #${ticketCode(lead.id)}\r\nBEGIN:VALARM\r\nTRIGGER:-PT10M\r\nACTION:DISPLAY\r\nDESCRIPTION:3PAYE\r\nEND:VALARM\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`
  const url=URL.createObjectURL(new Blob([entry],{type:'text/calendar;charset=UTF-8'}))
  const link=document.createElement('a');link.href=url;link.download=`3PAYE-${ticketCode(lead.id)}.ics`;link.click();window.setTimeout(()=>URL.revokeObjectURL(url),3000)
}
export function LeadEditor({lead}:{lead:Lead}){
  const {t,lang,catalog,manager,team,estates,stock,refreshTeam,pop,toast,open}=useOffice()
  const [stage,set]=useState(lead.stage),[advisor,assign]=useState(lead.assignee||'')
  const [areas,locate]=useState(()=>leadPlaces(lead,catalog,stock))
  const [value,amount]=useState(lead.saleValue||0)
  const canRecordSale=stage==='won'&&(lead.buyer||(lead.interest?.deal!=='rent'&&['property','sale','visit'].includes(lead.reason)))
  const [date,schedule]=useState(localInput(lead.next_at)),[note,write]=useState('')
  const [person,edit]=useState(()=>contactOf(lead)),[address,writeAddress]=useState(lead.address||'')
  const [tried,mark]=useState(false)
  const name=person.firstName+' '+person.lastName
  const file=stock.find(e=>e.id===lead.file_id)
  const [error,fail]=useState(''),[busy,wait]=useState(false)
  const options=team.filter(m=>m.permission==='advisor'||m.permission==='manager').map(m=>({id:m.user_id,fa:m.name,en:m.name}))
  const target=estates.find(e=>e.id===lead.estate_id)
  const matches=!lead.buyer&&(lead.reason==='property'||lead.reason==='visit')?suggestedHomes(lead.message,estates,catalog).filter(e=>e.id!==lead.estate_id):[]
  const reason=lead.buyer?t('خرید ملک','Buying a property'):lead.interest?label(catalog.deals,lead.interest.deal,lang):label(catalog.reasons,lead.reason,lang)
  const followup=date?humanDate(new Date(date).toISOString(),lang,true):''
  const draft=t(`سلام ${name}، از دفتر ۳پایه برای پیگیری درخواست «${reason}» با کد ${fmt(ticketCode(lead.id),lang)} پیام می‌دهم. ${followup?'آیا '+followup+' برای گفت‌وگو مناسب است؟':'چه زمانی برای تماس با شما مناسب است؟'}`,`Hello ${name}, this is 3PAYE following up on your request for ${reason.toLowerCase()} (ref. ${ticketCode(lead.id)}). ${followup?'Would '+followup+' work for a call?':'When would be a good time to call you?'}`)
  const copy=async()=>{try{await navigator.clipboard.writeText(draft);toast(t('متن پیگیری کپی شد','Follow-up copied'))}catch{toast(t('برای کپی، متن را انتخاب کنید.','Select the text to copy it.'))}}
  async function submit(remove=false){
    if(remove&&!window.confirm(t('این پرونده و یادداشت‌های آن برای همیشه حذف شوند؟','Permanently delete this inquiry and notes?')))return
    mark(true)
    if(!remove&&(!validContact(person)||lead.file_id&&(!validAddress(address)||!areas[0]?.district||includesBankDetails(address))))return fail(t('نام، نام خانوادگی، شماره همراه و مشخصات ملک را بررسی کنید.','Check the full name, mobile and property details.'))
    if(!remove&&(includesBankDetails(name)||includesBankDetails(note)))return fail(t('شماره کارت یا شبا را از پرونده حذف کنید.','Remove card numbers or IBANs from the case.'))
    if(!remove&&!lead.buyer&&!validPlaces(areas))return fail(t('نام محله را وارد کنید.','Enter the neighbourhood name.'))
    wait(true);fail('')
    try{await api('leads',remove?'DELETE':'PUT',{id:lead.id,version:lead.version,stage,assignee:advisor||null,next_at:date?new Date(date).toISOString():null,note,...person,address:lead.file_id?address:undefined,areas:lead.buyer?undefined:selectedPlaces(areas),saleValue:canRecordSale?value:0});await refreshTeam();pop();toast(t('تغییرات ثبت شد','Changes saved'))}catch(err){
      const code=(err as Error).message
      fail(friendly(err,t))
      if(code==='409'){await refreshTeam();pop();toast(friendly(err,t))}
    }finally{wait(false)}
  }
  return <Frame title={lead.name+' · '+fmt(ticketCode(lead.id),lang)} wide><div className="form-stack">
    <RecordBar code={ticketCode(lead.id)}/>
    <div className="spread"><span>{reason} · {label(catalog.channels,lead.channel,lang)} {lead.estate_id&&' · '+fmt(displayCode(lead.estate_id),lang)}</span><a href={'tel:'+lead.phone} className="text-link" dir="ltr"><Phone size={16}/>{fmt(lead.phone,lang)}</a></div>
    {lead.buyer?<BuyerSummary lead={lead} buyer={lead.buyer}/>:<details><summary>{t('ویرایش اطلاعات مشتری','Edit contact')}<Pencil size={15}/></summary><div className="form-stack"><ContactFields data={person} change={edit} tried={tried} owner={!!lead.file_id}/>{lead.file_id&&<AddressField value={address} change={writeAddress} tried={tried}/>}</div></details>}
    {lead.file_id&&lead.offer&&<div className="buyer-brief"><div className="spread"><Reference file code={displayCode(lead.file_id)}/><button type="button" className="text-link small" onClick={()=>open(file?{view:'editor',id:file.id}:lead.fileReady?{view:'lookup',code:displayCode(lead.file_id!)}:{view:'editor',source_id:lead.id})}><Building2 size={16}/>{file||lead.fileReady?t('مشاهده فایل','Open listing'):t('تکمیل فایل ملک','Complete listing')}</button></div><p>{label(catalog.kinds,lead.offer.kind,lang)} · {fmt(lead.offer.area,lang)} {t('مترمربع','m²')}{lead.offer.price>0&&' · '+money(lead.offer.price,lang)+t(' تومان',' toman')}</p><p>{lead.address}</p></div>}
    {!lead.buyer&&<details><summary>{areaNames(areas,catalog,lang)||t('محدوده ملک','Property location')}<Pencil size={15}/></summary><AreaPicker values={areas} onChange={locate} multiple={lead.reason==='property'} required={!!lead.file_id}/></details>}
    {!lead.buyer&&lead.interest&&<p className="hint">{label(catalog.kinds,lead.interest.kind,lang)||t('همه انواع','Any type')} · {lead.interest.maxPrice?t('سقف ودیعه: ','Max deposit: ')+money(lead.interest.maxPrice,lang)+t(' تومان',' toman'):t('بدون سقف ودیعه','No deposit limit')}{lead.interest.minPrice>0&&' · '+t('از ','From ')+money(lead.interest.minPrice,lang)}{lead.interest.minArea>0&&' · '+t('از ','From ')+fmt(lead.interest.minArea,lang)+t(' متر',' m²')}{lead.interest.maxArea>0&&' · '+t('تا ','Up to ')+fmt(lead.interest.maxArea,lang)+t(' متر',' m²')}{lead.interest.rooms>0&&' · '+fmt(lead.interest.rooms,lang)+t(' خواب',' beds')}{lead.interest.features?.map(id=>' · '+label(catalog.features,id,lang))}</p>}
    {!lead.buyer&&isOpenLead(lead)&&['advice','property','visit'].includes(lead.reason)&&<QualifyBuyer id={lead.id}/>}
    {lead.message&&<p className="hint whitespace-pre-line">{lead.message}</p>}
    {target&&<MiniEstate estate={target}/>}
    <div className="advice-box"><Sparkles size={20}/><p>{nextAction(lead,catalog,lang)}</p></div>
    {!!matches.length&&isOpenLead(lead)&&<details><summary>{t('ملک‌های پیشنهادی از متن درخواست','Property matches based on notes')}</summary>{matches.map(e=><MiniEstate key={e.id} estate={e}/>)}</details>}
    <div className="pair"><Select label={t('مرحله پیگیری','Stage')} items={catalog.stages} value={stage} change={set}/>{manager&&<Select label={t('مسئول پرونده','Assigned to')} items={options} value={advisor} change={assign} empty={t('بدون مشاور','Unassigned')}/>}</div>
    {canRecordSale&&<label className="field">{t('مبلغ فروش قطعی (تومان)','Confirmed sale value (toman)')}<input dir="ltr" inputMode="numeric" value={value?fmt(value,lang,true):''} onChange={e=>{const n=Number(ascii(e.target.value).replace(/\D/g,''));if(n<=900000000000000)amount(n)}}/><small className="muted">{value?money(value,lang)+t(' تومان',' toman'):t('فقط برای فروش قطعی و یک بار برای هر معامله ثبت کنید.','Record once per completed sale only.')}</small></label>}
    {stage!=='won'&&stage!=='closed'&&<label className="field">{t('پیگیری بعدی (زمان محلی)','Next follow-up (local time)')}<input type="datetime-local" dir="ltr" value={date} onChange={e=>schedule(e.target.value)}/></label>}
    {lead.next_at&&<button className="text-link small" onClick={()=>addReminder(lead,t('پیگیری','Follow-up'))}><CalendarPlus size={17}/>{t('افزودن موعد ثبت‌شده به تقویم','Add saved follow-up to calendar')}</button>}
    {isOpenLead(lead)&&<details><summary>{t('پیش‌نویس پیام پیگیری','Suggested follow-up message')}<Sparkles size={16}/></summary><p className="hint">{draft}</p><button className="text-link small" onClick={()=>void copy()}><Copy size={15}/>{t('کپی پیام','Copy message')}</button></details>}
    <label className="field">{t('یادداشت داخلی','Internal note')}<textarea maxLength={1200} value={note} onChange={e=>write(e.target.value)} rows={3}/></label>
    <ErrorLine text={error}/><div className="form-actions"><button className="btn primary grow" disabled={busy} onClick={()=>void submit()}>{busy?<Spin/>:<Check size={17}/>}{t('ذخیره پیگیری','Save follow-up')}</button>{manager&&<button className="btn pale danger" disabled={busy} onClick={()=>void submit(true)}><Trash2 size={16}/>{t('حذف','Delete')}</button>}</div>
    {lead.history.map((h,i)=><div className="history" key={i}><small><Clock3 size={15}/>{humanDate(h.date,lang,true)} · {h.actor} · {label(catalog.stages,h.stage,lang)}{h.buyerAction&&' · '+(h.buyerAction==='created'?t('ثبت خریدار','Buyer registered'):t('ویرایش پرونده خریدار','Buyer updated'))}{manager&&' · '+t('مسئول: ','Assigned: ')+(team.find(m=>m.user_id===h.assignee)?.name||t('بدون مشاور','Unassigned'))}{!!h.saleValue&&' · '+money(h.saleValue,lang)+t(' تومان',' toman')}</small><p>{h.note}</p></div>)}
  </div></Frame>
}
export function EstateEditor(){
  const {panel,manager,stock,catalog,lang,t,pop,refreshTeam,loadEstates,toast,leads,open}=useOffice()
  const old=stock.find(e=>e.id===panel?.id)
  const sourceId=old?.source_id||panel?.source_id
  const source=leads.find(l=>l.id===sourceId)
  const [person,edit]=useState(()=>contactOf(old||source)),[address,writeAddress]=useState(old?.address||source?.address||'')
  const [tried,mark]=useState(false)
  const [photos,images]=useState<string[]>(old?.photos||source?.photos||[])
  const [features,featuresChange]=useState<string[]>(old?.features||source?.offer?.features||[])
  const [deal,choose]=useState(old?.deal||source?.offer?.deal||catalog.deals[0].id),[kind,pick]=useState(old?.kind||source?.offer?.kind||catalog.kinds[0].id)
  const [place,zone]=useState(()=>old?placeFrom(old,catalog):source?.areas?.[0]||blankPlace())
  const [error,fail]=useState(''),[busy,wait]=useState(false)
  const editable=(manager||!old||old.state==='draft')&&(!sourceId||!!source)
  async function upload(file:File){
    fail('');wait(true)
    try{const preview='data:image/jpeg;base64,'+await compress(file);images(prev=>[...prev,preview])}catch{fail(t('تصویر بارگذاری نشد. فایل JPG، PNG یا WebP زیر ۱۲ مگابایت انتخاب کنید.','Could not upload. Choose JPG, PNG or WebP below 12 MB.'))}finally{wait(false)}
  }
  async function save(e?:FormEvent<HTMLFormElement>){
    e?.preventDefault();if(!editable||busy)return
    if(!e&&!window.confirm(t('این ملک حذف شود؟','Delete this property?')))return
    mark(true)
    if(e&&!old?.is_sample&&!sourceId&&(!validContact(person)||!validAddress(address)||includesBankDetails(address)))return fail(t('نام، نام خانوادگی، موبایل مالک و آدرس دقیق ملک را تکمیل کنید.','Enter the owner’s full name, mobile number and exact address.'))
    if(e&&(!place.district||!validPlaces([place])))return fail(t('محله ملک را مشخص کنید.','Select a neighbourhood.'))
    if(e&&!photos.length)return fail(t('یک تصویر برای ملک اضافه کنید.','Add a photo first.'))
    wait(true);fail('')
    try{
      const data=e?new FormData(e.currentTarget):null
      if(data&&['title','title_en','about','about_en'].some(key=>includesBankDetails(data.get(key))))return fail(t('اطلاعات بانکی را از عنوان و توضیحات ملک حذف کنید.','Remove banking information from the listing title and description.'))
      const num=(key:string)=>Number(ascii(String(data?.get(key)||'0')).replace(/[٬,]/g,''))
      const stored=photos.slice()
      if(e){
        for(const [index,photo] of photos.entries())if(photo.startsWith('data:image/jpeg;base64,')){
          const {url}=await api<{url:string}>('upload','POST',{image:photo.split(',')[1]})
          stored[index]=url;images(stored.slice())
        }
      }
      const saved=await api<Estate>('estates',!e?'DELETE':old?'PUT':'POST',{id:old?.id,version:old?.version,source_id:sourceId,...(data?Object.fromEntries(data.entries()):{}),photos:e?stored:[],features,deal,kind,...place,featured:!!data?.has('featured'),price:num('price'),monthly:num('monthly'),area:num('area'),rooms:num('rooms'),year:num('year'),floor:num('floor')})
      await Promise.all([loadEstates(),refreshTeam()]);pop();toast(e?t('ذخیره شد · کد ملک ','Saved · Listing ')+fmt(displayCode(saved.id),lang):t('ملک حذف شد','Listing deleted'))
    }catch(err){fail(friendly(err,t))}finally{wait(false)}
  }
  const preset:Partial<Estate>=old||source?.offer||{}
  const field=(key:keyof Estate,text:string,required=false,number=true)=><label className="field">{text}<input name={key} inputMode={number?'numeric':'text'} required={required} defaultValue={String(preset[key]??'')} maxLength={number?18:125} minLength={number?1:3}/></label>
  return <Frame title={old?t('ویرایش ملک','Edit property'):t('ثبت ملک جدید','New listing')} wide>
    {(old||source?.file_id)&&<div className="mb-4"><RecordBar file code={displayCode(old?.id||source!.file_id!)}/></div>}
    <form onSubmit={e=>void save(e)} autoComplete="off"><fieldset className="form-stack" disabled={!editable}>
      {!editable&&<p className="hint">{t('تغییر فایل منتشر شده فقط توسط مدیر انجام می‌شود.','Only the manager may edit a published listing.')}</p>}
      {old?.is_sample&&<p className="hint">{t('این فایل نمونه است. برای فایل واقعی از «ملک جدید» استفاده کنید.','This is a sample. Use New property for a live listing.')}</p>}
      {sourceId?<div className="hint">{t('مشخصات مالک و نشانی خصوصی در پرونده اصلی ثبت شده است.','Owner details and address are kept on the original request.')} {source&&<button type="button" className="text-link small" onClick={()=>open({view:'lead',id:source.id})}>{t('درخواست ','Request ')}{fmt(ticketCode(source.id),lang)}</button>}</div>:!old?.is_sample&&<><ContactFields data={person} change={edit} tried={tried} owner/><AddressField value={address} change={writeAddress} tried={tried}/></>}
      <div className="pair">{field('title',t('عنوان فارسی','Persian title'),true,false)}{field('title_en',t('عنوان انگلیسی','English title'),true,false)}</div>
      <div className="pair"><Select items={catalog.deals} value={deal} change={choose} label={t('معامله','Deal')}/><Select items={catalog.kinds} value={kind} change={pick} label={t('نوع ملک','Property type')}/></div>
      <AreaPicker values={[place]} onChange={values=>zone(values[0])} required/>
      <div className="pair">{field('area',t('متراژ','Area (m²)'),true)}{field('price',deal==='rent'?t('ودیعه (تومان)','Deposit (toman)'):t('قیمت (تومان)','Price (toman)'),true)}{deal==='rent'&&field('monthly',t('اجاره ماهانه (تومان)','Monthly rent (toman)'))}{field('rooms',t('تعداد خواب','Bedrooms'))}{field('floor',t('طبقه','Floor'))}{field('year',t('سال ساخت (شمسی)','Year (Solar Hijri)'))}</div>
      <div className="choice-row">{catalog.features.map(f=><button type="button" aria-pressed={features.includes(f.id)} key={f.id} onClick={()=>featuresChange(features.includes(f.id)?features.filter(x=>x!==f.id):[...features,f.id])}>{f[lang]}</button>)}</div>
      <div className="pair"><label className="field">{t('توضیحات فارسی','Persian description')}<textarea rows={3} name="about" maxLength={2400} dir="rtl" defaultValue={preset.about}/></label><label className="field">{t('توضیحات انگلیسی','English description')}<textarea name="about_en" rows={3} dir="ltr" maxLength={2800} defaultValue={old?.about_en}/></label></div>
      <div className="photo-edit">{photos.map(p=><button type="button" key={p} onClick={()=>images(photos.filter(x=>x!==p))} aria-label={t('حذف تصویر','Remove photo')}><img src={p} alt=""/><X size={17}/></button>)}{photos.length<8&&<label className="btn pale"><Upload size={17}/>{t('تصویر ملک','Add photo')}<input className="hidden" disabled={busy} type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const file=e.target.files?.[0];if(file)void upload(file);e.target.value=''}}/></label>}</div>
      <small className="muted">{t('عکس‌ها هنگام ذخیره به فضای خصوصی منتقل می‌شوند. بعد از انتشار ملک، عکس‌ها برای همه قابل مشاهده‌اند. عکس سند یا اطلاعات شخصی را انتخاب نکنید.','Photos are uploaded privately when you save. They are visible to everyone once the listing is published. Never include deeds or personal details.')}</small>
      {manager&&<div className="pair"><select aria-label={t('وضعیت انتشار','Visibility')} name="state" defaultValue={old?.state||'draft'}><option value="draft">{t('پیش‌نویس','Draft')}</option><option value="public">{t('منتشر شده','Published')}</option><option value="archived">{t('بایگانی','Archived')}</option></select><label className="check-field"><input type="checkbox" name="featured" defaultChecked={old?.featured}/>{t('نمایش در املاک منتخب','Feature this listing')}</label></div>}
      <ErrorLine text={error}/><div className="form-actions"><button className="btn primary grow" disabled={busy} type="submit">{busy?<Spin/>:manager?t('ذخیره ملک','Save property'):t('ذخیره پیش‌نویس','Save draft')}</button>{manager&&old&&<button type="button" className="btn pale danger" onClick={()=>void save()} disabled={busy}><Trash2 size={16}/>{t('حذف','Delete')}</button>}</div>
    </fieldset></form>
  </Frame>
}
