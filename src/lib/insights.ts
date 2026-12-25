import { areaNames, leadPlaces, placeFrom } from './areas'
import { compact, dueLead, fmt, humanDate, isOpenLead, label, money, normalize, ticketCode, type Catalog, type Estate, type Lang, type Lead, type Member, type T } from './types'

export type Scope={start:string;end:string;owner:string;region:string;channel:string}
export const fullScope=():Scope=>({start:'',end:'',owner:'',region:'',channel:''})
const tehran=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'})
export const officeDay=(date:Date|string)=>tehran.format(new Date(date))
const days=(value:string)=>Date.parse(value+'T12:00:00Z')/86400000
const shift=(value:string,n:number)=>new Date((days(value)+n)*86400000).toISOString().slice(0,10)
export function interval(length:number){
  const end=officeDay(new Date())
  return length?{start:shift(end,1-length),end}:{start:'',end:''}
}
export function totals(rows:Lead[]){
  const open=rows.filter(isOpenLead),won=rows.filter(l=>l.stage==='won')
  const sales=won.filter(l=>l.saleValue)
  return {count:rows.length,open:open.length,due:open.filter(dueLead).length,won:won.length,sales:sales.length,
    volume:sales.reduce((s,l)=>s+(l.saleValue||0),0),buyers:rows.filter(l=>l.buyer).length,
    conversion:rows.length?Math.round(won.length*1000/rows.length)/10:0}
}
export interface OfficeData {leads:Lead[];team:Member[];stock:Estate[];catalog:Catalog;lang:Lang;t:T}

// Local nearest-neighbour model. Only non-identifying intake features are used.
// Do not forecast from a handful of cases, or count pending outcomes as lost.
function similarCases(rows:Lead[],opportunities:Lead[]){
  const past=rows.filter(l=>!isOpenLead(l))
  if(past.length<12||!opportunities.length)return null
  const vector=(l:Lead)=>({reason:l.reason,channel:l.channel,kind:l.buyer?.kind,deal:l.buyer?.deal,timing:l.buyer?.timing,purpose:l.buyer?.purpose,finance:l.buyer?.financing,region:l.areas?.at(0)?.region,district:l.areas?.at(0)?.district})
  const samples=past.map(l=>({v:vector(l),won:l.stage==='won'}))
  const features=Object.keys(samples[0].v) as (keyof ReturnType<typeof vector>)[]
  let best:{id:number;won:number;n:number}|null=null
  for(const item of opportunities.slice(0,100)){
    const x=vector(item)
    const close=samples.filter(s=>s.v.reason===x.reason).map(s=>{
      let matched=0,all=0
      for(const key of features){if(!x[key]&&!s.v[key])continue;all++;if(x[key]===s.v[key])matched++}
      return {won:s.won,similarity:matched/all}
    }).filter(x=>x.similarity>=.5).sort((a,b)=>b.similarity-a.similarity).slice(0,12)
    if(close.length<5)continue
    const won=close.filter(n=>n.won).length
    if(!best||won/close.length>best.won/best.n)best={id:item.id,won,n:close.length}
  }
  return best
}

export function getReport({catalog:c,leads,stock,team,lang,t}:OfficeData,f:Scope){
  const num=(v:number)=>fmt(v,lang,true)
  const contacts=team.filter(m=>m.permission!=='pending')
  const unassigned=t('بدون مشاور','Unassigned')
  const ownerName=(id:string|null)=>contacts.find(m=>m.user_id===id)?.name||unassigned
  const free=(l:Lead)=>!l.assignee||!contacts.some(m=>m.user_id===l.assignee&&m.permission!=='revoked')
  const locations=new Map(leads.map(l=>[l.id,leadPlaces(l,c,stock)]))
  const cohort=leads.filter(l=>(!f.owner||(f.owner==='free'?!l.assignee:l.assignee===f.owner))&&(!f.channel||l.channel===f.channel)&&(!f.region||locations.get(l.id)!.some(a=>a.region===f.region)))
  const inRange=(l:Lead,start:string,end:string)=>{const date=officeDay(l.created_at);return (!start||date>=start)&&(!end||date<=end)}
  const rows=cohort.filter(l=>inRange(l,f.start,f.end))
  const total=totals(rows)
  const before=f.start&&f.end?cohort.filter(l=>inRange(l,shift(f.start,days(f.start)-days(f.end)-1),shift(f.start,-1))).length:null
  const trend=before===null?'':total.count===before?t('بدون تغییر نسبت به دوره قبل','Unchanged vs previous period'):total.count>before?t(`${num(total.count-before)} ورودی بیشتر از دوره قبل`,`${num(total.count-before)} more than previous period`):t(`${num(before-total.count)} ورودی کمتر از دوره قبل`,`${num(before-total.count)} fewer than previous period`)
  const open=rows.filter(isOpenLead)
  const missing=open.filter(free),unscheduled=open.filter(l=>!l.next_at)
  const urgent=open.filter(dueLead).sort((a,b)=>Date.parse(a.next_at!)-Date.parse(b.next_at!))
  const oldest=(a:Lead,b:Lead)=>Date.parse(a.created_at)-Date.parse(b.created_at)
  const first=urgent[0]||missing.sort(oldest)[0]||unscheduled.sort(oldest)[0]
  const agents=contacts.map(m=>({id:m.user_id,name:m.name})).concat({id:'free',name:unassigned}).filter(m=>!f.owner||m.id===f.owner).map(m=>({...m,...totals(rows.filter(l=>(l.assignee||'free')===m.id))})).sort((a,b)=>b.won-a.won||b.count-a.count)
  const channels=c.channels.filter(o=>!f.channel||o.id===f.channel).map(o=>({id:o.id,name:o[lang],...totals(rows.filter(l=>l.channel===o.id))})).sort((a,b)=>b.count-a.count)
  const stages=c.stages.map(s=>({name:s[lang],count:rows.filter(l=>l.stage===s.id).length}))
  const supply=stock.filter(e=>!e.is_sample&&e.state==='public'&&e.deal!=='rent'&&(!f.region||placeFrom(e,c).region===f.region))
  const regions=c.regions.filter(r=>!f.region||r.id===f.region).map(r=>({id:r.id,name:r[lang],count:open.filter(l=>l.buyer&&locations.get(l.id)!.some(x=>x.region===r.id)).length,listings:supply.filter(e=>placeFrom(e,c).region===r.id).length})).sort((a,b)=>b.count-a.count||b.listings-a.listings)
  const districtCounts=new Map<string,number>()
  for(const l of open)if(l.buyer)for(const a of locations.get(l.id)!){if(a.district&&a.district!=='other'&&(!f.region||a.region===f.region))districtCounts.set(a.district,(districtCounts.get(a.district)||0)+1)}
  const hot=Array.from(districtCounts.entries()).sort((a,b)=>b[1]-a[1])[0]
  const comparison=similarCases(rows,open)
  const day=(s:string)=>humanDate(s+'T12:00:00Z',lang)
  const scope=[f.start||f.end?(f.start?day(f.start):t('ابتدا','Start'))+t(' تا ',' – ')+(f.end?day(f.end):t('امروز','Today')):t('همه تاریخ‌ها','All dates'),f.owner?ownerName(f.owner):t('کل دفتر','Entire office'),label(c.regions,f.region,lang),label(c.channels,f.channel,lang)].filter(Boolean).join(' · ')
  const ref=(id:number)=>fmt(ticketCode(id),lang)
  const none=leads.length?t('در این محدوده پرونده‌ای ثبت نشده است. بازه یا فیلترها را تغییر دهید.','No inquiries in this selection. Try changing the dates or filters.'):t('هنوز پرونده‌ای ثبت نشده است. برای شروع، «مشتری جدید» یا «ثبت خریدار» را انتخاب کنید.','There are no cases yet. Start with New lead or New buyer.')
  const summary=total.count?t(`از ${num(total.count)} پرونده، ${num(total.won)} مورد موفق بوده است. نرخ تبدیل ${num(total.conversion)}٪ است. ${trend}`,`${num(total.won)} of ${num(total.count)} inquiries were won, a ${num(total.conversion)}% conversion rate. ${trend}`):none
  const task=first?(urgent.length?t(`موعد ${num(urgent.length)} پیگیری رسیده است. ابتدا پرونده ${ref(first.id)} را بررسی کنید.`,`${num(urgent.length)} follow-ups due. Review case ${ref(first.id)} first.`):missing.length?t(`برای ${num(missing.length)} پرونده مشاور فعال تعیین نشده است. از پرونده ${ref(first.id)} شروع کنید.`,`${num(missing.length)} open inquiries need an active advisor. Start with case ${ref(first.id)}.`):t(`${num(unscheduled.length)} پرونده باز، موعد پیگیری ندارند. برای پرونده ${ref(first.id)} وقت بگذارید.`,`${num(unscheduled.length)} open cases have no next date. Schedule case ${ref(first.id)}.`)):open.length?t('همه پرونده‌های باز مشاور و موعد پیگیری دارند و هنوز موعدشان نرسیده است.','All open cases are assigned and scheduled. None are due yet.'):t('پرونده بازی برای پیگیری نیست.','No open cases to follow up.')
  const similar=comparison?t(`از ${num(comparison.n)} پرونده مشابه پرونده ${ref(comparison.id)}، ${num(comparison.won)} مورد موفق بوده است. این مقایسه تضمین فروش نیست.`,`${num(comparison.won)} of ${num(comparison.n)} historical neighbours of case ${ref(comparison.id)} were won. This is not a guarantee of sale.`):''
  const leading=channels[0],agent=agents.find(a=>a.id!=='free'&&a.count),area=regions[0]
  const acquisition=leading?.count?t(`${leading.name} با ${num(leading.count)} ورودی و ${num(leading.won)} پرونده موفق، بیشترین ورودی را دارد.`,`${leading.name} leads in volume: ${num(leading.count)} inquiries and ${num(leading.won)} wins.`):none
  const sales=total.sales?t(`برای ${num(total.sales)} پرونده، مبلغ فروش قطعی ثبت شده است: ${num(total.volume)} تومان.`,`Recorded sales: ${num(total.sales)}, totalling ${num(total.volume)} toman.`):t('برای این پرونده‌ها مبلغ فروش ثبت نشده است. مبلغ را در مرحله «انجام شده» وارد کنید.','No sale values recorded. Enter the amount on a won case.')
  const teamInsight=agent?t(`${agent.name}: ${num(agent.count)} پرونده، ${num(agent.won)} موفق و ${num(agent.due)} پیگیری سررسیدشده.`,`${agent.name}: ${num(agent.count)} cases, ${num(agent.won)} wins, ${num(agent.due)} due.`):t('پرونده‌ای به مشاوران ارجاع نشده است.','No assigned inquiries in this selection.')
  const demand=(area?.count?t(`${area.name} با ${num(area.count)} خریدار فعال و ${num(area.listings)} فایل فروش منتشرشده، بیشترین تقاضا را دارد.`,`${area.name} leads demand, with ${num(area.count)} active buyers and ${num(area.listings)} published listings.`):t('برای خریداران فعال، منطقه‌ای در این گزارش ثبت نشده است.','No district recorded for active buyers in this report.'))+(hot?t(` محله پرتکرار: ${label(c.districts,hot[0],lang)} (${num(hot[1])} خریدار).`,` Most requested neighbourhood: ${label(c.districts,hot[0],lang)} (${num(hot[1])} buyers).`):'')
  const gap=regions.find(r=>r.count&&!r.listings)
  const action=gap?t(`برای ${gap.name} فایل فروش جدید جذب کنید؛ ${num(gap.count)} خریدار فعال و هیچ فایل فروش منتشرشده‌ای ندارد.`,`Source new listings in ${gap.name}: ${num(gap.count)} active buyers, no published sale listings.`):acquisition
  const analysis=rows.length?[task,action,similar].filter(Boolean):[none]
  const data={total,rows,agents,channels,regions,stages,missing:missing.length,unscheduled:unscheduled.length,activeStock:supply.length,first,scope,trend,analysis,summary,teamInsight,demand,acquisition,sales,similar,task,comparison}
  function answer(intent:string){
    if(!total.count)return {text:scope+'\n'+none}
    let result=summary+' '+task,lead:number|undefined
    if(intent==='follow'){result=task+' '+t(`بدون مشاور فعال: ${num(missing.length)}؛ بدون موعد: ${num(unscheduled.length)}.`,`Without an active advisor: ${num(missing.length)}; unscheduled: ${num(unscheduled.length)}.`);lead=first?.id}
    if(intent==='team')result=agents.filter(a=>a.count).map(a=>t(`${a.name}: ${num(a.count)} پرونده، ${num(a.won)} موفق (${num(a.conversion)}٪)، ${num(a.due)} سررسید.`,`${a.name}: ${num(a.count)} cases, ${num(a.won)} won (${num(a.conversion)}%), ${num(a.due)} due.`)+(a.sales?t(` فروش: ${money(a.volume,lang)} تومان.`,` Sales: ${money(a.volume,lang)} toman.`):'')).join('\n')||teamInsight
    if(intent==='sales')result=summary+' '+sales
    if(intent==='area')result=demand+(gap?' '+action:'')
    if(intent==='channel')result=acquisition+'\n'+channels.filter(a=>a.count).map(a=>`${a.name} · ${num(a.count)} · ${num(a.conversion)}${t('٪ تبدیل','% conversion')}`).join('\n')
    if(intent==='predict'){result=similar||t('مقایسه قابل اتکا نیازمند پرونده باز، حداقل ۱۲ پرونده مختومه و ۵ نمونه مشابه در این محدوده است.','Comparison requires an open case, at least 12 concluded cases and five similar examples in this selection.');lead=comparison?.id}
    return {text:scope+'\n'+result,lead,action:lead?'lead':undefined}
  }
  function download(){
    const sheet:(string|number)[][]=[['3PAYE',scope],[t('پرونده‌ها بر اساس تاریخ ثبت و وضعیت فعلی','Cases by registration date and current stage')],[summary],[sales],...analysis.map(v=>[v])]
    const metrics=(name:string,r:ReturnType<typeof totals>)=>[name,r.count,r.open,r.due,r.won,r.conversion,r.sales,r.volume]
    const headings=[t('پرونده','Cases'),t('باز','Open'),t('سررسید','Due'),t('موفق','Won'),t('نرخ تبدیل ٪','Conversion %'),t('تعداد فروش','Sales'),t('فروش (تومان)','Sales (toman)')]
    sheet.push([],[t('مشاور','Advisor'),...headings],metrics(t('مجموع','Total'),total),...agents.map(a=>metrics(a.name,a)))
    sheet.push([],[t('کانال جذب','Lead source'),...headings],...channels.map(a=>metrics(a.name,a)))
    sheet.push([],[t('مرحله فروش','Stage'),t('تعداد پرونده','Cases')],...stages.map(s=>[s.name,s.count]))
    sheet.push([],[t('منطقه','District'),t('خریدار فعال','Active buyers'),t('فایل فروش فعلی دفتر','Current sale listings')],...regions.map(r=>[r.name,r.count,r.listings]),[],[t('کد پرونده','Reference'),t('تاریخ ثبت','Created'),t('مشاور','Advisor'),t('موضوع','Type'),t('مرحله','Stage'),t('کانال','Source'),t('محدوده','Area'),t('موعد بعدی','Next follow-up'),t('مبلغ فروش (تومان)','Sale (toman)')])
    for(const l of rows)sheet.push([ticketCode(l.id),humanDate(l.created_at,lang),ownerName(l.assignee),l.buyer?t('خریدار ملک','Property buyer'):label(c.reasons,l.reason,lang),label(c.stages,l.stage,lang),label(c.channels,l.channel,lang),areaNames(locations.get(l.id)!,c,lang),l.next_at?humanDate(l.next_at,lang,true):'',l.saleValue||''])
    const cell=(s:string|number)=>'"'+String(s).replace(/^\s*[=+@-]/,"'$&").replace(/"/g,'""')+'"'
    const csv='\ufeff'+sheet.map(line=>line.map(cell).join(',')).join('\r\n')
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8;'}))
    const a=document.createElement('a');a.href=url;a.download='3paye-report-'+officeDay(new Date())+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
  }
  return {...data,answer,download,volumeText:total.sales?money(total.volume,lang)+t(' تومان',' toman'):t('ثبت نشده','Not recorded')}
}

export function askedScope(text:string,base:Scope,{catalog,team}:OfficeData){
  const q=normalize(text),next={...base}
  const period=q.match(/(?:^|\s)([1-9]\d{0,2})\s*(?:روز|days?)/)
  if(/امروز|today/.test(q))Object.assign(next,interval(1))
  else if(period)Object.assign(next,interval(+period[1]))
  else if(/هفته|هفت روز|week/.test(q))Object.assign(next,interval(7))
  else if(/ماه|سی روز|month/.test(q))Object.assign(next,interval(30))
  const region=q.match(/(?:منطقه(?: شهرداری)?|district)\s*(10|[1-9])(?!\d)/)?.[1]
  if(region)next.region=region
  const person=team.find(m=>m.permission!=='pending'&&m.name.length>=3&&compact(q).includes(compact(m.name)))
  if(person)next.owner=person.user_id
  const channel=catalog.channels.find(o=>compact(q).includes(compact(o.fa))||compact(q).includes(compact(o.en)))
  if(channel)next.channel=channel.id
  return next
}
