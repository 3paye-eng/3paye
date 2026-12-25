import { displayCode, ticketCode } from '../../shared/intake'
export { displayCode, ticketCode }

export type Lang = 'fa' | 'en'
export type T = (fa: string, en: string) => string
export interface Label { fa:string; en:string }
export interface Option extends Label { id:string; popular?:boolean }
export interface District extends Option { region?:string; aliases?:string }
export interface Place { district:string; region:string; locality?:string }
export interface Person extends Option { title:Label; bio:Label; phone:string; photo:string }
export interface Service extends Option { caption:Label; text:Label; items:Label[] }
export interface ServicePath extends Option { section:string; summary:Label; checks:Label[] }
export interface Topic extends Option { examples:string[]; reply:Label; action:string; staff?:boolean; prompt?:boolean }
export interface Scene extends Option { photo:string }
export interface Catalog {
  office:{ email:string; domain:string; city:Label }
  channel_links:{bale:string;telegram:string}
  buyer_options:{purposes:Option[];financing:Option[];timings:Option[]}
  regions:Option[]; manager_queries:(Option & {examples:string[]})[]
  service_paths:ServicePath[]
  studio:{formats:(Option&{width:number;height:number})[];themes:(Option&{surface:string;ink:string;accent:string})[]}
  deals:Option[]; kinds:Option[]; districts:District[]; features:Option[]; reasons:Option[]; stages:Option[]; channels:Option[]; people:Person[]; services:Service[]; topics:Topic[]; scenes:Scene[]
}
export interface Contact {firstName:string;lastName:string;phone:string}
export interface Offer {deal:string;kind:string;rooms:number;area:number;price:number;monthly:number;title?:string;about?:string;year?:number;floor?:number;features?:string[]}
export interface Estate extends Partial<Contact> {
  name?:string;address?:string;source_id?:number;updated_at?:string
  region?:string; locality?:string; created_by?:string|null
  id:number; title:string; title_en:string; district:string; kind:string; deal:string; rooms:number; area:number; price:number; monthly:number; year:number; floor:number; about:string; about_en:string; featured:boolean; features:string[]; photos:string[]; created_at:string; is_sample:boolean; state?:string; version?:number
}
export interface Filters {
  deal:string; query:string; kind:string; low:string; high:string; min:string; max:string; beds:string; monthly:string; features:string[]
}
export type Role = 'customer'|'visitor'|'manager'|'advisor'|'pending'|'revoked'
export interface Member { user_id:string; email:string; permission:Role; name:string }
export interface Ticket { id:number; reason:string; created_at:string; stage:string; estate_id:number|null;file_id?:number }
export interface Buyer {
  email:string; purpose:string; financing:string; timing:string; preferred:string
  deal:string; kind:string; districts:string[]; features:string[]
  minPrice:number; maxPrice:number; minArea:number; maxArea:number; rooms:number
}
export interface Lead extends Ticket, Contact {
  address?:string;offer?:Offer;photos?:string[];updated_at?:string;fileReady?:boolean
  name:string; phone:string; message:string; assignee:string|null; channel:string; next_at:string|null; buyer?:Buyer; version:number
  areas?:Place[]; saleValue?:number; interest?:Buyer
  history:{actor:string; note:string; date:string; stage:string; assignee:string|null; next_at:string|null; buyerAction?:'created'|'updated'; saleValue?:number}[]
}
export interface Account { name?:string; role:Role; saves:number[]; requests:Ticket[]; protected?:boolean; challenge?:boolean; setupRequired?:boolean }
export interface Audit {code:string;actor:string;date:string;version?:number;channel?:string;publication?:string;note?:string;changes?:{key:string;from?:unknown;to?:unknown}[]}
export interface RecordCard {code:string;kind:'file'|'request'|'offer';id?:number;caption:string;canRequest:boolean;history?:Audit[];sourceVersion:number}
export interface Publication {id:string;code:string;caption:string;channel:keyof Catalog['channel_links'];author:string;state:string;updated_at:string;version:number;sourceVersion:number;sourceKind:string}
export type DialogName = 'auth'|'recovery'|'account'|'install'|'saved'|'estate'|'compare'|'service'|'request'|'success'|'filters'|'privacy'|'lead'|'buyer'|'editor'|'contact'|'lookup'|'distribution'
export interface Panel { view:DialogName; id?:number; file_id?:number; source_id?:number; code?:string; source?:string; internal?:boolean; draft?:string; staffLogin?:boolean; managerLogin?:boolean; topic?:string; choices?:number[]; preset?:Filters }
export const defaultFilters = (deal='buy'):Filters => ({ deal,query:'',kind:'',low:'',high:'',min:'',max:'',beds:'',monthly:'',features:[] })
export const ascii = (s:string) => s.replace(/[۰-۹٠-٩]/g, c=>String(c.charCodeAt(0)&15))
export const normalize = (s:string) => ascii(s.toLowerCase()).replace(/ي|ى/g,'ی').replace(/ك/g,'ک').replace(/آ/g,'ا').replace(/[\u064B-\u065F]/g,'').replace(/[،؛؟,;!?\u200c-]/g,' ').replace(/\s+/g,' ').trim()
export const compact = (s:string) => normalize(s).replace(/\s/g,'')
export const fmt = (val:number|string, lang:Lang, grouping=false) => typeof val === 'number' ? val.toLocaleString(lang === 'fa' ? 'fa-IR' : 'en-US',{useGrouping:grouping, maximumFractionDigits:3}) : lang === 'fa' ? val.replace(/\d/g,c=>'۰۱۲۳۴۵۶۷۸۹'[Number(c)]) : val
export const humanDate = (value:string,lang:Lang, time=false) => new Date(value).toLocaleString(lang==='fa' ? 'fa-IR':'en-GB', { day:'numeric', month:'short', year:'numeric', ...(time?{hour:'2-digit', minute:'2-digit'}:{}) })
export const label = (items:Option[],id:string,lang:Lang) => items.find(item=>item.id===id)?.[lang] || ''
export function stateLabel(state:string,t:T){
  switch(state){
    case 'pending':return t('در انتظار مدیر','Awaiting review')
    case 'approved':return t('تأیید شده','Approved')
    case 'rejected':return t('رد شده','Declined')
    case 'cancelled':return t('لغو شده','Cancelled')
    case 'confirmed':return t('ارسال دستی ثبت شد','Manually sent')
    case 'revoked':return t('مجوز لغو شد','Revoked')
    default:return t('نیاز به درخواست جدید','Request again')
  }
}
export const titleOf = (e:Estate,lang:Lang) => lang==='fa'?e.title:e.title_en
export const money = (value:number,lang:Lang) => {
  const billion=value>=1e9, million=value>=1e6
  const scale=billion?1e9:million?1e6:1
  const suffix=lang==='fa'?(billion?' میلیارد':million?' میلیون':''):(billion?'B':million?'M':'')
  return fmt(value/scale,lang,true) + suffix
}
export function findEstates(rows:Estate[],f:Filters,c:Catalog) {
  const search=compact(f.query).replace(/^(کدملک|کد|propertycode|code|#)/,'')
  const cityQuery=search.replace(compact(c.office.city.fa),'').replace(compact(c.office.city.en),'')
  const region=cityQuery.match(/^(?:منطقه(?:شهرداری)?|district)(\d+)$/)?.[1]
  return rows.filter(e=>{
    const zone=c.districts.find(d=>d.id===e.district)
    if(region&&region!==(e.region||zone?.region))return false
    const category=c.kinds.find(k=>k.id===e.kind)
    const key=compact([zone?.fa,zone?.en,zone?.aliases,e.locality,e.title,e.title_en,category?.fa,category?.en].join(' '))
    const byCode=/^\d{4,}$/.test(cityQuery)
    if(byCode)return displayCode(e.id)===cityQuery
    return (!f.deal||f.deal===e.deal) && (!!region||!cityQuery||key.includes(cityQuery)) && (!f.kind||f.kind===e.kind) && (!f.low||e.price>=+f.low*1e6) && (!f.high||e.price<=+f.high*1e6) && (!f.monthly||e.monthly<=+f.monthly*1e6) && (!f.min||e.area>=+f.min) && (!f.max||e.area<=+f.max) && (!f.beds||e.rooms>=+f.beds) && f.features.every(x=>e.features.includes(x))
  })
}
export const isOpenLead=(l:Lead)=>l.stage!=='won'&&l.stage!=='closed'
export const dueLead=(l:Lead)=>isOpenLead(l)&&!!l.next_at&&new Date(l.next_at).getTime()<=Date.now()
