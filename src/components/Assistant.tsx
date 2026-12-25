import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { SendHorizontal, Sparkles, X } from 'lucide-react'
import { useOffice } from '../contexts/office-context'
import { defaultFilters, dueLead, findEstates, fmt, isOpenLead, type Filters, type Option } from '../lib/types'
import { fit, nextAction, parseRequest } from '../lib/assistant'
import { MiniEstate } from './Properties'

interface Message { me?:boolean; text:string; action?:string; properties?:number[]; lead?:number; filter?:Filters; query?:string }
interface Analyst { scope:string; welcome:string; topics:Option[]; answer:(query:string)=>Message|undefined }
export default function Assistant({analyst}:{analyst?:Analyst}){
  const {chat,setChat,t,lang,catalog,open,estates,leads,workspace,browse,manager}=useOffice()
  const [messages,set]=useState<Message[]>([]),[input,type]=useState('')
  const body=useRef<HTMLDivElement>(null)
  const topics=useMemo(()=>catalog.topics.filter(x=>workspace||!x.staff),[catalog,workspace])
  const classify=useMemo(()=>fit(topics),[topics])
  // New conversation context: clear the thread and the draft before the next paint.
  const threadKey=`${lang}:${workspace?'w':''}:${analyst?.scope||''}`
  const [seenThread,setSeenThread]=useState(threadKey)
  if(seenThread!==threadKey){setSeenThread(threadKey);set([]);type('')}
  useEffect(()=>{if(body.current)body.current.scrollTop=body.current.scrollHeight},[chat,messages])
  useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==='Escape')setChat(false)};if(chat)window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[chat,setChat])
  function answer(q:string):Message{
    const insight=analyst?.answer(q)
    if(insight)return insight
    const topic=classify(q)
    const f=parseRequest(q,catalog)
    if(workspace&&topic?.staff){
      const pending=leads.filter(isOpenLead)
      const due=pending.filter(dueLead)
      const first=due[0]||pending.filter(x=>x.stage==='new').at(-1)||pending.at(-1)
      if(topic.action==='report'){
        const best=catalog.channels.map(c=>({c,n:leads.filter(l=>l.channel===c.id).length})).sort((a,b)=>b.n-a.n)[0]
        return {text:t(`از ${fmt(leads.length,lang)} درخواست، ${fmt(pending.length,lang)} مورد باز و ${fmt(due.length,lang)} مورد نیازمند پیگیری است.`,`Of ${leads.length} inquiries, ${pending.length} are open and ${due.length} due.`)+(best?.n?t(` بیشترین ورودی: ${best.c.fa} با ${fmt(best.n,lang)} مورد.`,` Leading source: ${best.c.en} (${best.n}).`):'')}
      }
      return first?{text:first.name+' · '+nextAction(first,catalog,lang),action:'lead',lead:first.id}:{text:t('درخواست بازی برای پیگیری ندارید.','No open inquiries need follow-up.')}
    }
    if(topic?.action==='browse'||((f.query||f.deal||f.beds||f.kind||f.high||f.min||f.max||f.features.length)&&topic?.action!=='sale'&&topic?.action!=='contract'&&topic?.action!=='appraisal'&&topic?.action!=='engineering')){
      const found=findEstates(estates,f,catalog)
      return {text:found.length?t(`${fmt(found.length,lang)} ملک با این معیارها پیدا کردم. جزئیات را ببینید یا جستجو را دقیق‌تر کنید.`,`I found ${found.length} matching properties. View details or refine your search.`):t('ملکی با این معیارها پیدا نکردم. می‌توانید برای پیدا کردن ملک، درخواست ثبت کنید.','No current match. Send your preferences to an advisor.'),action:found.length?'browse':'property',properties:found.slice(0,2).map(e=>e.id),filter:f,query:q}
    }
    if(topic)return {text:topic.reply[lang],action:topic.action,query:q}
    return {text:t('درباره این موضوع پاسخ مطمئنی ندارم. محله، بودجه یا نوع خدمات را بنویسید یا از مشاور کمک بگیرید.','I’m not sure about that. Try a district, budget or service, or ask an advisor.'),action:'advice',query:q}
  }
  function send(q:string,e?:FormEvent){e?.preventDefault();if(!q.trim())return;set(old=>[...old.slice(-30),{me:true,text:q.trim()},answer(q.trim())]);type('')}
  function action(m:Message){if(m.action==='browse')browse(m.filter||defaultFilters(''));else if(m.action==='lead')open({view:'lead',id:m.lead});else if(m.action==='contact')open({view:'contact'});else open({view:'request',code:m.action,source:'assistant',draft:m.query})}
  const title=analyst?t('دستیار مدیر','Manager assistant'):t('دستیار هوشمند','Smart assistant')
  if(!chat)return <button className="assistant-launch" onClick={()=>setChat(true)} aria-label={title}><Sparkles size={21}/><span>{title}</span></button>
  return <aside className="assistant-box" aria-label={t('گفتگو با دستیار','Chat with assistant')}>
    <div className="assistant-head"><Sparkles/><div><strong>{workspace?(manager?t('دستیار مدیر','Manager assistant'):t('دستیار مشاور','Advisor assistant')):t('دستیار هوشمند ۳پایه','3PAYE assistant')}</strong><small>{t('راهنمای محلی · پردازش در مرورگر','Local guide · On-device processing')}</small></div><button className="icon-btn" onClick={()=>setChat(false)} aria-label={t('بستن','Close')}><X size={19}/></button></div>
    <div className="assistant-log" ref={body} aria-live="polite">
      <div className="bubble">{analyst?<><b>{analyst.scope}</b><br/>{analyst.welcome}</>:workspace?t('برای مرور درخواست‌ها، اولویت پیگیری یا یافتن ملک کمک می‌کنم.','I can prioritise follow-ups, summarise inquiries or find a property.'):t('سلام! چه کمکی از دستم برمی‌آید؟ برای جستجوی ملک می‌توانید بنویسید «آپارتمان دو خواب در ولیعصر».','Hello! Ask about our services or try “two-bedroom apartment in Valiasr”.')}</div>
      <div className="chat-prompts">{(analyst?.topics||topics.filter(x=>x.prompt&&!!x.staff===workspace)).map(p=><button key={p.id} onClick={()=>send(p[lang])}>{p[lang]}</button>)}</div>
      {messages.map((m,i)=><div key={i} className={'bubble '+(m.me?'me':'')}>{m.text}
        {m.properties?.map(id=>{const estate=estates.find(e=>e.id===id);return estate?<MiniEstate key={id} estate={estate}/>:null})}
        {!!m.action&&m.action!=='none'&&<button className="text-link small" onClick={()=>action(m)}>{m.action==='browse'?t('مشاهده نتایج','View results'):m.action==='lead'?t('باز کردن پرونده','Open inquiry'):m.action==='contact'?t('اطلاعات تماس','Contact details'):t('ثبت درخواست','Send a request')}</button>}
      </div>)}
    </div>
    <form className="assistant-form" onSubmit={e=>send(input,e)}><input aria-label={t('پیام شما','Your message')} autoFocus maxLength={400} placeholder={t('پیام خود را بنویسید…','Write a message…')} value={input} onChange={e=>type(e.target.value)}/><button disabled={!input.trim()} className="icon-btn" aria-label={t('ارسال','Send')}><SendHorizontal className="send-icon" size={20}/></button></form>
  </aside>
}
