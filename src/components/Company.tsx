import { lazy } from 'react'
import { Check, ChevronLeft, Globe2, HousePlus, Mail, MessageCircle, Phone, Send, ShieldCheck } from 'lucide-react'
import { useAuth } from '../contexts/auth-context'
import { useOffice } from '../contexts/office-context'
import { ascii, defaultFilters, fmt } from '../lib/types'
import { Arrow, Brand, Frame } from './Common'
import { Artwork } from './Artwork'

const callLink=(phone:string)=>'tel:'+ascii(phone).replace(/[^+0-9]/g,'')
const emailLink=(email:string)=>'mailto:'+encodeURIComponent(email.trim()).replace('%40','@')

const ServiceGuide=lazy(()=>import('./ServiceGuide'))

export function Services(){
  const {catalog,lang,open,ready,t,browse}=useOffice()
  const copy:Record<string,{title:string;caption:string;action:string}>={
    engineering:{title:t('مهندسی و پیمانکاری','Engineering & contracting'),caption:t('طراحی، نظارت، اجرا و مدیریت پیمان','Design, supervision, construction and contract management'),action:t('انتخاب خدمات پروژه','Choose project services')},
    appraisal:{title:t('کارشناسی و حقوقی','Assessment & contracts'),caption:t('بررسی فنی ملک و مشاوره قراردادها','Technical property review and contract advice'),action:t('چک‌لیست پیش از معامله','Pre-deal checklist')},
    estate:{title:t('خرید و فروش ملک','Buying & selling property'),caption:t('مشاوره خرید، فروش، رهن و اجاره','Advice on buying, selling, deposits and rentals'),action:t('مشاهده املاک','Browse properties')},
  }
  return <section className="services" id="services" aria-label={t('خدمات ۳پایه','Our services')}><div className="wrap service-strip">
    {ready?catalog.services.map(s=>{
      const portfolio=s.id==='estate'||s.id==='property'
      const card=copy[portfolio?'estate':s.id]
      return <button type="button" className="service" key={s.id} onClick={()=>portfolio?browse(defaultFilters('')):open({view:'service',code:s.id})}>
        <Artwork name={s.id}/><span className="service-copy"><strong>{card?.title??s[lang]}</strong><span>{card?.caption??s.caption[lang]}</span><b>{card?.action??t('مشاهده خدمات','View services')} <Arrow size={20}/></b></span>
      </button>
    }):Array.from({length:3},(_,i)=><div key={i} className="service-placeholder"/>)}
  </div></section>
}
export function ServicePanel(){
  const {catalog,lang,open,panel,t,browse}=useOffice()
  const service=catalog.services.find(s=>s.id===(panel?.code==='contract'?'appraisal':panel?.code))!
  if(!['estate','property'].includes(service.id))return <ServiceGuide service={service}/>
  return <Frame title={service[lang]}><div className="form-stack service-detail">
    <div className="service-intro"><Artwork name={service.id}/><p>{service.text[lang]}</p></div>
    <ul>{service.items.map(item=><li key={item.en}><Check size={18}/>{item[lang]}</li>)}</ul>
    <div className="form-actions"><button className="btn primary grow" onClick={()=>browse(defaultFilters(''))}>{t('همه املاک','All properties')}<Arrow/></button><button className="btn gold" onClick={()=>open({view:'request',code:'property'})}>{t('ثبت درخواست خرید','Request to buy')}</button><button className="btn pale" onClick={()=>open({view:'request',code:'sale'})}>{t('ثبت ملک','List property')}</button>
    </div>
  </div></Frame>
}
export function About(){
  const {catalog,lang,open,t}=useOffice()
  return <section id="about" className="about wrap">
    <div className="list-cta"><div><h2>{t('ملکی برای فروش یا اجاره دارید؟','Ready to sell or let your property?')}</h2><p>{t('مشخصات ملک را ثبت کنید تا برای بررسی و بازدید با شما تماس بگیریم.','Share your details and our advisors will arrange a consultation.')}</p></div><button className="btn gold" onClick={()=>open({view:'request',code:'sale'})}><HousePlus size={21}/>{t('ثبت ملک','List a property')}</button></div>
    <div className="section-title"><h2>{t('بنیان‌گذاران ۳پایه','Meet the founders')}</h2></div>
    <div className="people">{catalog.people.map(p=><article key={p.id} className="person">
      <img src={p.photo} alt={p[lang]} loading="lazy"/>
      <div><h3>{p[lang]}</h3><strong>{p.title[lang]}</strong><p>{p.bio[lang]}</p><a dir="ltr" href={callLink(p.phone)} aria-label={t('تماس با ','Call ')+p[lang]}><Phone size={16}/>{fmt(p.phone,lang)}</a></div>
    </article>)}</div>
  </section>
}
export function ChannelLinks(){
  const {catalog,t}=useOffice()
  return <div className="channel-links">
    <a href={catalog.channel_links.bale} target="_blank" rel="noopener noreferrer"><MessageCircle size={17}/>{t('کانال بله','Bale channel')}</a>
    <a href={catalog.channel_links.telegram} target="_blank" rel="noopener noreferrer"><Send size={17}/>{t('کانال تلگرام','Telegram channel')}</a>
  </div>
}
export function ContactPanel(){
  const {catalog,lang,t,open}=useOffice()
  return <Frame title={t('تماس با ۳پایه','Contact 3PAYE')}><div className="form-stack contacts">
    {catalog.people.map(p=><a href={callLink(p.phone)} key={p.id}><img src={p.photo} alt=""/><span>{p[lang]}<small dir="ltr">{fmt(p.phone,lang)}</small></span><b className="contact-action">{t('تماس','Call')}</b><Phone size={21}/></a>)}
    <a href={emailLink(catalog.office.email)}><Mail size={20}/><span dir="ltr">{catalog.office.email}</span><b className="contact-action">{t('ارسال ایمیل','Email')}</b></a>
    <ChannelLinks/>
    <button className="btn primary" onClick={()=>open({view:'request',code:'advice'})}>{t('درخواست تماس با من','Request a callback')}<Arrow/></button>
  </div></Frame>
}
export function Footer(){
  const {t,catalog,lang,open,jump,staff,setWorkspace,browse}=useOffice()
  const {session}=useAuth()
  function enter(){if(staff)setWorkspace(true);else open({view:session?'account':'auth',staffLogin:true})}
  return <footer id="contact"><div className="wrap footer-top">
    <div className="foot-brand"><div className="foot-lockup"><Brand/><p className="foot-slogan"><span>{t('سه تخصص','Three pillars')}</span><strong>{t('یک اعتماد','one trust')}</strong></p></div><span>{catalog.office.city[lang]} · {t('ایران','Iran')}</span><ChannelLinks/></div>
    <div><h3>{t('دسترسی سریع','Explore')}</h3><button onClick={()=>browse(defaultFilters(''))}>{t('همه املاک','All properties')}</button><button onClick={()=>jump('services')}>{t('خدمات ما','Our services')}</button><button onClick={()=>jump('about')}>{t('درباره ما','About us')}</button></div>
    <div><h3>{t('حساب کاربری','Accounts')}</h3><button onClick={()=>open({view:'account'})}>{t('پیگیری درخواست‌ها','Track requests')}</button><button onClick={enter}>{t('پنل مشاوران','Advisor workspace')}</button><button onClick={()=>open({view:'install'})}>{t('راهنمای نصب اپلیکیشن','App installation guide')}</button></div>
    <div><h3>{t('تماس با ما','Contact')}</h3>{catalog.people.map(p=><a key={p.id} href={callLink(p.phone)}>{p[lang]} <bdi dir="ltr">{fmt(p.phone,lang)}</bdi></a>)}<a href={emailLink(catalog.office.email)}><Mail size={15}/>{catalog.office.email}</a><a href="https://3paye.ir" target="_blank" rel="noopener noreferrer"><Globe2 size={15}/><bdi dir="ltr">3paye.ir</bdi></a></div>
  </div><div className="wrap footer-tail"><span>{t('تمام حقوق این وب‌سایت برای ۳پایه محفوظ است.','© 3PAYE. All rights reserved.')}</span><button onClick={()=>open({view:'privacy'})}><ShieldCheck size={16}/>{t('حریم خصوصی','Privacy')}<ChevronLeft size={14} className="direction-arrow"/></button></div></footer>
}
export function Privacy(){
  const {t,catalog,open}=useOffice()
  const {session}=useAuth()
  return <Frame title={t('حریم خصوصی','Privacy')}><div className="form-stack prose">
    <div className="manager-intro"><ShieldCheck size={26}/><div><strong>{t('امنیت پرونده‌ها','Case security')}</strong><p>{t('ورود به پنل مدیر و مشاوران نیاز به تأیید دومرحله‌ای دارد. اطلاعات تماس و یادداشت‌های پرونده پیش از ذخیره رمزگذاری می‌شوند.','The manager and advisors must use two-step verification. Contact details and case notes are encrypted before storage.')}</p></div></div>
    <p>{t('نام و تلفن شما فقط برای ارتباط درباره درخواست ثبت‌شده در اختیار مدیر و مشاور مسئول قرار می‌گیرد. در فرم‌ها تصویر اسناد، رمز یا اطلاعات بانکی ارسال نکنید.','Your name and phone are available to the manager and assigned advisor for your request. Do not send deeds, passwords or banking information in forms.')}</p>
    <p>{t('برای جلوگیری از ثبت تکراری، شماره همراه و نشانی ملک با شناسه‌های یک‌طرفه مقایسه می‌شوند. مدیر سوابق تغییرات را با کد پیگیری می‌بیند. متن معرفی در تلگرام و بله فقط با درخواست مشاور و تأیید مدیر آماده ارسال می‌شود؛ نام، شماره، نشانی دقیق و توضیحات شخصی در این متن قرار نمی‌گیرند.','One-way identifiers detect duplicate phones and property addresses. Managers can review changes by reference. Telegram and Bale introductions require an advisor request and manager approval. They omit your name, phone, exact address and private notes.')}</p>
    <p>{t('شناسه تصادفی مرورگر برای نگهداری علاقه‌مندی‌ها و پیگیری درخواست مهمان استفاده می‌شود. درخواست‌های مهمان در همان مرورگر و در حالت خروج قابل پیگیری‌اند. برای جلوگیری از ثبت مکرر درخواست از کد یک‌طرفه نشانی شبکه استفاده می‌کنیم.','A random browser identifier lets guests view saves and request status on this browser while signed out. A one-way code derived from the network address helps limit abuse.')}</p>
    <p>{t('گفت‌وگو با دستیار، مقایسه املاک و انتخاب پرسش‌ها در مرورگر انجام می‌شود. فقط با ارسال فرم، اطلاعات آن در سامانه پیگیری ثبت می‌شود. برای اصلاح یا حذف درخواست با ما تماس بگیرید.','The assistant, property comparison and checklist run in your browser. Only submitted form details enter the CRM. Contact us to correct or remove a request.')}</p>
    <a className="text-link" href={emailLink(catalog.office.email)}>{catalog.office.email}</a>
    <button className="btn pale" onClick={()=>open({view:session?'account':'auth'})}><ShieldCheck size={17}/>{t('امنیت حساب کاربری','Account security')}</button>
  </div></Frame>
}
