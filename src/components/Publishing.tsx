import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Copy, Download, ExternalLink, Film, MessageCircle, QrCode, Send, ShieldCheck } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useOffice } from '../contexts/office-context'
import { api, friendly } from '../lib/api'
import { displayCode, fmt, humanDate, label, stateLabel, ticketCode, type Publication, type RecordCard, type T } from '../lib/types'
import { ErrorLine, Frame, Loading, Spin } from './Common'
import { ChannelLinks } from './Company'
import { Reference } from './IntakeFields'
import Instagram from './Instagram'
import '../styles/studio.css'

const destination=(v:string,t:T)=>v==='telegram'?t('تلگرام','Telegram'):t('بله','Bale')
export function Studio(){
  const {t,publications,manager}=useOffice()
  const [page,go]=useState(manager&&publications.some(r=>r.state==='pending')?'queue':'instagram')
  return <div className="form-stack"><div className="studio-head"><h2>{t('استودیو و انتشار','Media studio')}</h2><div className="auth-tabs">
    <button onClick={()=>go('instagram')} aria-pressed={page==='instagram'}><Film size={17}/>{t('اینستاگرام','Instagram')}</button><button onClick={()=>go('queue')} aria-pressed={page==='queue'}><Send size={16}/>{t('تلگرام و بله','Telegram & Bale')}</button>
  </div></div>{page==='instagram'?<Instagram/>:<Queue/>}</div>
}

function ChannelInvites(){
  const {catalog,t,toast}=useOffice()
  const codes=useRef<Record<string,SVGSVGElement|null>>({})
  const [copied,setCopied]=useState('')
  useEffect(()=>{
    if(!copied)return
    const timer=window.setTimeout(()=>setCopied(''),2200)
    return ()=>window.clearTimeout(timer)
  },[copied])
  async function copy(link:string){
    try{await navigator.clipboard.writeText(link);setCopied(link)}
    catch{setCopied('');window.prompt(t('لینک دعوت را کپی کنید.','Copy the invite link.'),link)}
  }
  async function download(id:string){
    const source=codes.current[id]
    if(!source)return
    try{
      const svg=source.cloneNode(true) as SVGSVGElement
      // Keep every QR module an integer number of pixels, including the white margin.
      const side=source.viewBox.baseVal.width*32
      svg.setAttribute('width',String(side));svg.setAttribute('height',String(side))
      const image=new Image()
      image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg))
      await image.decode()
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=side
      const ctx=canvas.getContext('2d')
      if(!ctx)throw new Error('canvas')
      ctx.drawImage(image,0,0)
      const a=document.createElement('a')
      a.download=`3PAYE-${id}-QR.png`;a.href=canvas.toDataURL('image/png');a.click()
    }catch{toast(t('ذخیره تصویر کد دعوت انجام نشد. دوباره تلاش کنید.','Could not save the QR image. Please try again.'))}
  }
  return <details className="group">
    <summary><span className="flex items-center gap-2"><QrCode size={17}/>{t('بررسی مقصد و کپی لینک کانال‌ها','Check channels and copy invite links')}</span><ChevronDown size={16} className="group-open:rotate-180"/></summary>
    <p className="muted">{t('پیش از انتشار، کد را با گوشی اسکن کنید یا لینک را در پیام‌رسان باز کنید و نام مقصد را بررسی کنید. هر کد فقط حاوی لینک دعوت است.','Before posting, scan the code or open the link in the app to check the destination name. Each QR code contains only the invite link.')}</p>
    <div className="mt-3 grid gap-3 lg:grid-cols-2">
      {Object.entries(catalog.channel_links).map(([id,link])=><div key={id} className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--line)] p-3">
        <QRCodeSVG ref={node=>{codes.current[id]=node}} value={link} size={112} marginSize={4} level="M" fgColor="#102441" title={t('کد دعوت ','Invitation QR: ')+destination(id,t)}/>
        <div className="flex min-w-0 flex-[1_1_9rem] flex-col gap-2">
          <strong>{destination(id,t)}</strong>
          <a dir="ltr" className="w-fit break-all text-xs underline underline-offset-4" href={link} target="_blank" rel="noopener noreferrer">{link}</a>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <button type="button" className="text-link small min-h-9" aria-live="polite" onClick={()=>void copy(link)}>{copied===link?<><Check size={15}/>{t('لینک کپی شد','Link copied')}</>:<><Copy size={15}/>{t('کپی لینک ','Copy link: ')}{destination(id,t)}</>}</button>
            <button type="button" className="text-link small min-h-9" aria-label={t('دانلود کد QR ','Download QR for ')+destination(id,t)+' (PNG)'} onClick={()=>void download(id)}><Download size={15}/>{t('دانلود کد QR','Download QR')}</button>
          </div>
        </div>
      </div>)}
    </div>
  </details>
}

function Queue(){
  const {manager,publications,leads,stock,estates,catalog,t,lang,open}=useOffice()
  const [code,pick]=useState(''),[filter,select]=useState('')
  const files=new Map([...stock,...estates].map(e=>[displayCode(e.id),label(catalog.kinds,e.kind,lang)]))
  for(const l of leads)if(l.file_id&&!files.has(displayCode(l.file_id)))files.set(displayCode(l.file_id),t('در حال تکمیل','Intake'))
  const rows=publications.filter(x=>!filter||x.state===filter)
  return <>
    <div className="flex flex-wrap items-center gap-3">
      <p className="hint flex-[1_1_24rem]">{manager?t('درخواست مشاور را بررسی و برای هر کانال جداگانه تأیید کنید. ارسال نهایی را در پیام‌رسان انجام دهید.','Review the advisor’s request separately for each channel. Finish publishing in the messenger.'):t('فایل یا درخواست را با کد انتخاب کنید. پس از تأیید مدیر، متن بدون مشخصات شخصی را در کانال ارسال کنید.','Choose a code. Send the redacted text in the channel only after manager approval.')}</p>
      <div className="contacts grow sm:grow-0"><ChannelLinks/></div>
    </div>
    <ChannelInvites/>
    <div className="crm-filter"><select className="source-code" aria-label={t('انتخاب کد','Select code')} value={code} onChange={e=>pick(e.target.value)}>
      <option value="">{t('انتخاب کد ملک یا درخواست','Select listing or request code')}</option>
      <optgroup label={t('املاک','Listings')}>{Array.from(files).map(([value,name])=><option key={value} value={value}>{fmt(value,lang)} · {name}</option>)}</optgroup>
      <optgroup label={t('درخواست‌ها','Inquiries')}>{leads.map(l=><option key={l.id} value={ticketCode(l.id)}>{fmt(ticketCode(l.id),lang)} · {label(catalog.reasons,l.reason,lang)}</option>)}</optgroup>
    </select><button className="btn primary" disabled={!code} onClick={()=>open({view:'distribution',code})}><Send size={16}/>{manager?t('مشاهده پیش‌نمایش','Preview'):t('درخواست انتشار','Request approval')}</button>
    <select aria-label={t('وضعیت انتشار','Publication status')} value={filter} onChange={e=>select(e.target.value)}><option value="">{t('همه وضعیت‌ها','All statuses')}</option>{Array.from(new Set(publications.map(x=>x.state))).map(s=><option value={s} key={s}>{stateLabel(s,t)}</option>)}</select></div>
    {rows.map(row=><Review key={row.id} row={row}/>)}
    {!rows.length&&<p className="muted">{t('درخواستی برای نمایش نیست.','No publication requests to show.')}</p>}
  </>
}

function Review({row}:{row:Publication}){
  const {t,lang,manager,toast,team,refreshTeam,open,catalog}=useOffice()
  const [busy,wait]=useState(false),[error,fail]=useState('')
  const channel=destination(row.channel,t)
  const change=async(state:string)=>{
    if(busy)return
    if(state==='approved'&&!window.confirm(t(`متن بدون مشخصات را برای ${channel} تأیید می‌کنید؟`,`Approve this redacted text for ${channel}?`)))return
    if(state==='confirmed'&&!window.confirm(t(`آیا ارسال در کانال ${channel} را شخصاً انجام داده‌اید؟`,`Did you finish sending in the ${channel} channel yourself?`)))return
    wait(true);fail('')
    try{await api('publications','PUT',{id:row.id,version:row.version,state,confirmed:state==='confirmed'});await refreshTeam();toast(stateLabel(state,t))}
    catch(e){fail((e as Error).message==='409'?t('نسخه پرونده یا مجوز تغییر کرده است. درخواست را تازه کنید.','Record or approval changed. Request a fresh review.'):friendly(e,t));await refreshTeam()}finally{wait(false)}
  }
  const send=async(copyOnly=false)=>{
    wait(true);fail('')
    try{
      const verified=await api<Publication>('publications?id='+encodeURIComponent(row.id))
      if(verified.version!==row.version)throw new Error('409')
      const text=verified.caption
      try{await navigator.clipboard.writeText(text);toast(t('متن تأییدشده کپی شد.','Approved text copied.'))}catch{window.prompt(t('متن تأییدشده را کپی کنید.','Copy the approved text.'),text)}
      if(!copyOnly)window.open(catalog.channel_links[verified.channel],'_blank','noopener,noreferrer')
    }catch(e){const err=e as Error;if(err.name!=='AbortError')fail(err.message==='409'||err.message==='403'?t('مجوز معتبر نیست یا محتوا تغییر کرده است.','Approval expired or content changed.'):t('ارسال انجام نشد. مجوز را بررسی یا متن تأییدشده را کپی کنید.','Could not share. Check approval or copy the approved text.'))}finally{wait(false)}
  }
  return <article className="release-row">
    <div className="spread"><strong>{row.channel==='telegram'?<Send size={18}/>:<MessageCircle size={18}/>}{channel} · {fmt(row.code,lang)}</strong><span className={'badge status-'+row.state}>{stateLabel(row.state,t)}</span></div>
    <small>{manager&&(team.find(m=>m.user_id===row.author)?.name||t('مشاور','Advisor'))}{manager?' · ':''}{humanDate(row.updated_at,lang,true)}</small>
    <p className="channel-caption">{row.caption}</p>
    {row.state==='approved'&&<p className="private-caption"><span>{t('ارسال خودکار نیست. متن کپی‌شده را در ','Posting is manual. Paste the copied text into the ')}<a className="underline" href={catalog.channel_links[row.channel]} target="_blank" rel="noopener noreferrer">{t(`کانال ${channel}`,`${channel} channel`)}</a>{t(' جای‌گذاری و ارسال کنید، سپس ارسال را اینجا ثبت کنید.',' and send it, then log it here.')}</span></p>}
    <div className="release-actions">
      {busy?<Spin/>:<>
        {row.state==='pending'&&(manager?<><button className="btn primary" onClick={()=>void change('approved')}><Check size={16}/>{t('تأیید انتشار','Approve')}</button><button className="btn pale danger" onClick={()=>void change('rejected')}>{t('رد درخواست','Decline')}</button></>:<button className="btn pale danger" onClick={()=>void change('cancelled')}>{t('لغو درخواست','Withdraw')}</button>)}
        {row.state==='approved'&&<><button className="btn primary" onClick={()=>void send()}><ExternalLink size={16}/>{t('ارسال در ','Share to ')}{channel}</button><button className="btn pale" onClick={()=>void send(true)}><Copy size={15}/>{t('کپی متن','Copy text')}</button><button className="text-link small" onClick={()=>void change('confirmed')}>{t('ارسال را انجام دادم','I sent it')}</button>{manager&&<button className="text-link small danger" onClick={()=>void change('revoked')}>{t('لغو مجوز','Revoke')}</button>}</>}
        {manager&&<button className="text-link small" onClick={()=>open({view:'lookup',source:'history',code:row.code})}>{t('سوابق کد','History')}</button>}
      </>}
    </div><ErrorLine text={error}/>
  </article>
}
export function Distribution(){
  const {t,panel,manager,publications,refreshTeam,toast}=useOffice()
  const code=panel!.code!
  const [source,set]=useState<RecordCard>(),[error,fail]=useState(''),[consent,agree]=useState(false),[busy,wait]=useState('')
  const rows=publications.filter(row=>row.code===code)
  useEffect(()=>{
    let active=true
    api<RecordCard>('reference?code='+encodeURIComponent(code)).then(data=>{if(active)set(data)}).catch(e=>{if(active)fail(friendly(e,t))})
    return ()=>{active=false}
  },[code,t])
  async function request(channel:string){
    if(!consent||busy)return
    wait(channel);fail('')
    try{await api('publications','POST',{code,channel,consent});await refreshTeam();toast(t('برای بررسی مدیر ارسال شد.','Sent for manager review.'))}
    catch(e){fail((e as Error).message==='409'?t('برای این نسخه قبلاً درخواست انتشار ثبت شده است.','This revision has already been submitted.'):friendly(e,t));await refreshTeam()}finally{wait('')}
  }
  function button(channel:string){
    if(rows.some(row=>row.channel===channel&&row.sourceVersion===source?.sourceVersion&&row.sourceKind===source?.kind&&['pending','approved','confirmed'].includes(row.state)))return null
    return <button className="btn primary grow" disabled={!consent||!!busy} onClick={()=>void request(channel)}>{busy===channel?<Spin/>:<Send size={15}/>}{t('درخواست ','Request ')}{destination(channel,t)}</button>
  }
  return <Frame title={t('انتشار در تلگرام و بله','Telegram & Bale')}><div className="form-stack">
    {!source&&!error?<Loading/>:source&&<>
      <div className="record-bar"><Reference file={source.kind!=='request'} code={code}/><span className="private-caption"><ShieldCheck size={16}/>{t('بدون مشخصات شخصی','No personal details')}</span></div>
      <p className="channel-caption">{source.caption}</p>
      {manager?<p className="hint">{t('انتشار تنها با درخواست مشاور و تأیید مدیر برای همین نسخه مجاز است.','Publication requires an advisor request and manager approval for this revision.')}</p>:source.canRequest?<>
        {(button('telegram')||button('bale'))&&<label className="check-field"><input type="checkbox" checked={consent} onChange={e=>agree(e.target.checked)}/>{t('رضایت مشتری برای معرفی بدون نام را دارم و متن را بررسی کردم.','I have consent for an anonymous introduction and have reviewed this text.')}</label>}
        <div className="form-actions">{button('telegram')}{button('bale')}</div>
      </>:<p className="hint">{t('درخواست انتشار با مشاور مسئول است.','Only the responsible advisor can request publication.')}</p>}
    </>}
    <ErrorLine text={error}/>{rows.map(row=><Review row={row} key={row.id}/>)}</div></Frame>
}
