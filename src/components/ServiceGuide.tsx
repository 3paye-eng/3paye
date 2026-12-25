import { Check, ClipboardCheck, Copy, Scale } from 'lucide-react'
import { useOffice } from '../contexts/office-context'
import { displayCode, fmt, type Service } from '../lib/types'
import { Arrow, Frame } from './Common'
import { Artwork } from './Artwork'

export default function ServiceGuide({service}:{service:Service}){
  const {catalog,lang,t,panel,updatePanel,open,toast,estates}=useOffice()
  const technical=service.id==='appraisal'
  const legal=panel?.code==='contract'
  const category=legal?'contract':service.id
  const listing=estates.find(e=>e.id===panel?.id)
  const plans=catalog.service_paths.filter(p=>p.section===category)
  const initial=category==='appraisal'&&listing?.deal==='rent'?'handover':listing?.deal
  const chosen=plans.find(p=>p.id===panel?.topic)||plans.find(p=>p.id===initial)||plans[0]
  if(!chosen)return <Frame title={service[lang]}><p>{service.text[lang]}</p></Frame>
  const selected=panel?.choices||[]
  const questions=chosen.checks.filter((_,i)=>!selected.length||selected.includes(i))
  const subject=(legal?t('مشاوره قرارداد','Contract review'):service[lang])+' · '+chosen[lang]
  const outline=[subject,...questions.map(q=>'• '+q[lang])].join('\n')
  const copy=async()=>{
    try{await navigator.clipboard.writeText(outline);toast(t('فهرست پرسش‌ها کپی شد.','Questions copied.'))}
    catch{toast(t('کپی خودکار ممکن نیست. متن پرسش‌ها را انتخاب کنید.','Please select and copy the questions manually.'))}
  }
  const request=()=>open({view:'request',id:listing?.id,code:category,draft:outline})
  return <Frame title={technical?t('کارشناسی و حقوقی','Assessment & contracts'):service[lang]} className="service-guide">
    <div className="form-stack">
      {technical&&<div role="group" aria-label={t('نوع مشاوره','Consultation type')} className="auth-tabs guide-tabs">
        <button aria-pressed={!legal} onClick={()=>{if(legal)updatePanel({code:'appraisal',topic:undefined,choices:[]})}}><ClipboardCheck size={17}/>{t('کارشناسی فنی','Inspection')}</button>
        <button aria-pressed={legal} onClick={()=>{if(!legal)updatePanel({code:'contract',topic:undefined,choices:[]})}}><Scale size={17}/>{t('بررسی قرارداد','Contract review')}</button>
      </div>}
      <div className="guide-focus">
        <div className="spread"><strong>{legal?t('نوع قرارداد','Contract type'):technical?t('هدف بازدید','Inspection purpose'):t('خدمت موردنیاز','Required service')}</strong>{listing&&<span className="badge">{t('ملک ','Property ')}{fmt(displayCode(listing.id),lang)}</span>}</div>
        <div className="choice-row">{plans.map(plan=><button key={plan.id} aria-pressed={chosen.id===plan.id} onClick={()=>{if(chosen!==plan)updatePanel({topic:plan.id,choices:[]})}}>{plan[lang]}</button>)}</div>
      </div>
      <div className="guide-intro" aria-live="polite">{legal?<Scale size={40} strokeWidth={1.4}/>:<Artwork name={service.id}/>}<p>{chosen.summary[lang]}</p></div>
      <p className="guide-note">{t('پرسش‌های دلخواه را انتخاب کنید. اگر موردی انتخاب نکنید، همهٔ پرسش‌های این بخش در فهرست می‌آیند.','Select any questions you want. If none are selected, the list includes all questions in this section.')}</p>
      <fieldset className="guide-checks">
        <legend>{technical?t('چک‌لیست پیش از معامله','Pre-deal checklist'):t('پرسش‌های انتخاب خدمات پروژه','Project service questions')} <small>{t('اختیاری','Optional')}</small></legend>
        {chosen.checks.map((item,i)=><label key={item.en} className="check-field"><input type="checkbox" checked={selected.includes(i)} onChange={e=>updatePanel({choices:e.target.checked?[...selected,i]:selected.filter(v=>v!==i)})}/>{item[lang]}</label>)}
      </fieldset>
      {technical&&<small className="guide-note">{t('این فهرست برای آماده شدن پیش از مشاوره است و جای نظر وکیل یا گزارش کارشناس رسمی را نمی‌گیرد.','These questions help you prepare, not replace legal advice or a certified report.')}</small>}
      <div className="form-actions"><button className="btn primary grow" onClick={request}>{t('درخواست مشاوره','Request consultation')}<Arrow/></button><button className="btn pale" onClick={copy}><Copy size={16}/>{t('کپی فهرست','Copy list')}</button></div>
      {!legal&&<details className="service-detail"><summary>{t('دامنه خدمات دفتر','Our services')}</summary><p className="muted">{service.text[lang]}</p><ul>{service.items.map(item=><li key={item.en}><Check size={15}/>{item[lang]}</li>)}</ul></details>}
    </div>
  </Frame>
}
