import { compact, defaultFilters, dueLead, findEstates, isOpenLead, label, normalize, type Catalog, type Estate, type Filters, type Lang, type Lead } from './types'

// A small on-device bilingual retrieval model. Word and character TF-IDF vectors
// are fitted to the office's examples. No user messages leave this browser.
function tokens(s:string){
  const words=normalize(s).split(' ').filter(w=>w.length>1)
  const all:string[]=[]
  for(const w of words){all.push(w,w);const p='^'+w+'$';for(let i=0;i<p.length-2;i++)all.push('~'+p.slice(i,i+3))}
  return all
}
export function fit<T extends {examples:string[]}>(topics:T[]){
  const docs=topics.flatMap(topic=>topic.examples.map(example=>({topic,tokens:tokens(example)})))
  const df=new Map<string,number>()
  for(const d of docs)for(const word of new Set(d.tokens))df.set(word,(df.get(word)||0)+1)
  function vector(words:string[]){
    const v=new Map<string,number>()
    for(const w of words)v.set(w,(v.get(w)||0)+Math.log(1+docs.length/(1+(df.get(w)||0))))
    const length=Math.sqrt(Array.from(v.values()).reduce((x,y)=>x+y*y,0))||1
    for(const [k,n] of v)v.set(k,n/length)
    return v
  }
  const table=docs.map(d=>({topic:d.topic,v:vector(d.tokens)}))
  return (q:string)=>{
    const v=vector(tokens(q));let best:T|undefined;let confidence=.16
    for(const row of table){let sim=0;for(const [k,x] of v)sim+=x*(row.v.get(k)||0);if(sim>confidence){confidence=sim;best=row.topic}}
    return best
  }
}
export function parseRequest(input:string,c:Catalog):Filters {
  const text=normalize(input).replace(/میلیاردی/g,'میلیارد').replace(/یک |\bone /g,'1 ').replace(/دو |\btwo /g,'2 ').replace(/سه |\bthree /g,'3 ').replace(/چهار |\bfour /g,'4 ')
  const f=defaultFilters('')
  const full=compact(text)
  const district=c.districts.filter(d=>[d.fa,d.en,...(d.aliases||'').split('|')].some(term=>term&&(term.length>4?full.includes(compact(term)):text.split(' ').includes(normalize(term))))).sort((a,b)=>b.fa.length-a.fa.length)[0]
  const region=text.match(/(?:منطقه(?: شهرداری)?|district)\s*(10|[1-9])(?!\d)/)?.[1]
  if(district)f.query=/[\u0600-\u06ff]/.test(input)?district.fa:district.en
  else if(region)f.query=label(c.regions,region,/[\u0600-\u06ff]/.test(input)?'fa':'en')
  for(const p of c.kinds)if(compact(text).includes(compact(p.fa))||compact(text).includes(compact(p.en))){f.kind=p.id;break}
  if(!f.kind&&/ویلا|detached/.test(text))f.kind='villa'
  if(/رهن|اجاره|rent|lease/i.test(text))f.deal='rent'
  else if(/پیش\s*فروش|pre\s*sale|off\s*plan/i.test(text))f.deal='presale'
  else if(/خرید|buy|for sale/.test(text))f.deal='buy'
  const beds=text.match(/(\d+)\s*(?:خواب|bed)/);if(beds)f.beds=beds[1]
  const area=text.match(/(\d+)\s*(?:متر|sqm|m²)/);if(area){if(/(?:حداکثر|تا|کمتر از|زیر|under|max)\s*\d+\s*(?:متر|sqm|m²)/.test(text))f.max=area[1];else f.min=area[1]}
  const budget=text.match(/(\d+(?:[.٫]\d+)?)\s*(میلیارد|میلیون|billion|million|b\b|m\b)/i)
  if(budget){const amount=+budget[1].replace('٫','.')*(/میلیارد|^b/i.test(budget[2])?1000:1);if(f.deal==='rent'&&amount<150)f.monthly=String(amount);else {f.high=String(amount);if(!f.deal&&amount>1500)f.deal='buy'}}
  for(const feature of c.features)if(text.includes(normalize(feature.fa))||text.includes(normalize(feature.en)))f.features.push(feature.id)
  const code=text.match(/(?:کد|code)\s*(\d{4,})/);if(code)f.query=code[1]
  return f
}
export function suggestedHomes(text:string,rows:Estate[],c:Catalog){
  const f=parseRequest(text,c)
  return findEstates(rows,f,c).sort((a,b)=>f.high?b.price-a.price:0).slice(0,3)
}
export function nextAction(lead:Lead,c:Catalog,l:Lang){
  const t=(a:string,b:string)=>l==='fa'?a:b
  if(!isOpenLead(lead))return t('پرونده بسته شده است. نتیجه تماس را در یادداشت‌ها بررسی کنید.','This inquiry has been closed. Review the last contact notes.')
  const timing=dueLead(lead)?t('موعد پیگیری رسیده است. ','Follow-up is due. '):''
  if(lead.buyer){
    const b=lead.buyer
    if(lead.stage==='negotiation')return timing+t('قیمت نهایی، نحوه پرداخت و زمان تحویل را با خریدار مرور کنید.','Review the final price, payment terms and handover date with the buyer.')
    if(lead.stage==='meeting')return timing+t('زمان و نشانی بازدید را با خریدار تأیید کنید و نظر او را پس از بازدید ثبت کنید.','Confirm the viewing time and address, then record the buyer’s feedback.')
    if(!b.maxPrice)return timing+t('پیش از معرفی ملک، سقف بودجه خریدار را بپرسید.','Ask for the buyer’s maximum budget before suggesting listings.')
    if(!b.districts.length&&!lead.areas?.length)return timing+t('برای محدود کردن نتایج، محله‌های دلخواه خریدار را مشخص کنید.','Ask which districts the buyer prefers to narrow the matches.')
    if(!b.timing)return timing+t('از خریدار بپرسید تا چه زمانی قصد خرید دارد.','Ask when the buyer plans to complete the purchase.')
    const method=label(c.channels,b.preferred,l)
    return timing+t(`از طریق ${method} گزینه‌های مناسب را با خریدار بررسی و زمان بازدید را هماهنگ کنید.`,`Use the buyer’s preferred channel (${method}) to review suitable listings and arrange a viewing.`)
  }
  if(lead.reason==='engineering')return timing+t('آدرس، متراژ و مرحله پیشرفت پروژه را بپرسید و زمان بازدید فنی را هماهنگ کنید.','Ask about location, project area and construction stage, then arrange a technical visit.')
  if(lead.reason==='appraisal'||lead.reason==='contract')return timing+t('هدف بررسی و نوع سند را بپرسید. برای بررسی حضوری وقت بگذارید.','Clarify the assessment goal and document type. Arrange an in-person review.')
  if(lead.reason==='sale')return timing+t('مالکیت، وضعیت سکونت و قیمت پیشنهادی را پیش از ثبت فایل بررسی کنید.','Verify ownership, occupancy and asking price before listing.')
  return timing+(lead.stage==='new'?t('برای ','For ')+label(c.reasons,lead.reason,l)+t('، بودجه و محله را تأیید و زمان تماس بعدی را مشخص کنید.',', confirm budget and district, then set a follow-up date.'):t('نتیجه تماس قبلی را مرور و زمان بازدید را تأیید کنید.','Review the previous call and confirm a viewing time.'))
}
