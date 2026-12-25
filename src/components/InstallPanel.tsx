import { useState } from 'react'
import { Check, CircleCheck, Compass, Copy, Download, EllipsisVertical, ExternalLink, Globe2, Laptop, MonitorDown, Share, Smartphone, SquarePlus } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useOffice } from '../contexts/office-context'
import { installLink, useInstall } from '../lib/install'
import { Frame, Spin } from './Common'
import '../styles/install.css'

function platform(){
  if(/iPad|iPhone|iPod/i.test(navigator.userAgent)||(/Macintosh/i.test(navigator.userAgent)&&navigator.maxTouchPoints>1))return 'ios'
  return /Android/i.test(navigator.userAgent)?'android':'web'
}

export default function InstallPanel(){
  const {t}=useOffice()
  const {state,install}=useInstall()
  const device=platform()
  const [tab,choose]=useState(device)
  const [copy,setCopy]=useState<'idle'|'done'|'manual'>('idle')
  const embedded=window.self!==window.top
  async function copyLink(){
    try{await navigator.clipboard.writeText(installLink);setCopy('done')}
    catch{setCopy('manual')}
  }
  return <Frame title={t('نصب اپلیکیشن ۳پایه','Install 3PAYE')} className="install-dialog">
    <div className="form-stack">
      <div className="app-identity">
        <img width="66" height="66" src="/icons/app-192.png" alt="3PAYE"/>
        <div><h3>{t('مهندسی و املاک ۳پایه','3PAYE Real Estate')}</h3><p>{t('با همان حساب مشتری، مشاور یا مدیر وارد شوید.','Use your existing customer, advisor or manager account.')}</p></div>
      </div>
      <div className="auth-tabs platform-switch" role="group" aria-label={t('انتخاب دستگاه','Choose a device')}>
        <button type="button" aria-pressed={tab==='ios'} onClick={()=>choose('ios')}><Smartphone size={16}/>iOS</button>
        <button type="button" aria-pressed={tab==='android'} onClick={()=>choose('android')}><Smartphone size={16}/>{t('اندروید','Android')}</button>
        <button type="button" aria-pressed={tab==='web'} onClick={()=>choose('web')}><Laptop size={17}/>{t('رایانه','Desktop')}</button>
      </div>
      {tab===device&&state==='installed'&&<p className="install-confirm" role="status"><CircleCheck size={20}/>{t('۳پایه روی این دستگاه نصب شده است.','3PAYE is installed on this device.')}</p>}
      {tab===device&&(state==='ready'||state==='prompting')&&<button className="btn primary" disabled={state==='prompting'} onClick={install}>{state==='ready'?<Download size={18}/>:<Spin/>}{t('نصب روی این دستگاه','Install on this device')}</button>}
      {embedded&&tab===device&&state==='guide'&&<a className="btn primary" target="_blank" rel="noopener noreferrer" href={installLink}><ExternalLink size={18}/>{t('باز کردن سایت برای نصب','Open site to install')}</a>}
      {tab===device&&state==='installed'?null:tab==='ios'?<ol className="install-steps">
        <li><Compass/><span>{t('سایت ۳پایه را در مرورگر Safari باز کنید.','Open the 3PAYE website in Safari.')}</span></li>
        <li><Share/><span>{t('روی دکمه اشتراک‌گذاری','Tap')} <b dir="ltr">Share</b> {t('بزنید.','in the browser toolbar.')}</span></li>
        <li><SquarePlus/><span>{t('گزینه','Choose')} <b dir="ltr">Add to Home Screen</b> {t('را انتخاب کنید و سپس','and confirm with')} <b dir="ltr">Add</b> {t('را بزنید.','')}</span></li>
      </ol>:tab==='android'?<ol className="install-steps">
        <li><Globe2/><span>{t('سایت ۳پایه را در Chrome باز کنید.','Open the 3PAYE website in Chrome.')}</span></li>
        <li><EllipsisVertical/><span>{t('در منوی سه‌نقطه، «نصب برنامه» یا «افزودن به صفحه اصلی» را انتخاب کنید.','Open the three-dot menu and choose Install app or Add to Home screen.')}</span></li>
        <li><Download/><span>{t('برای تأیید، روی «نصب» بزنید.','Tap Install to confirm.')}</span></li>
      </ol>:<ol className="install-steps">
        <li><Globe2/><span>{t('سایت را در Chrome یا Edge باز کنید.','Open the site in Chrome or Edge.')}</span></li>
        <li><MonitorDown/><span>{t('روی نماد نصب در نوار آدرس کلیک و «نصب» را تأیید کنید.','Click the install icon in the address bar and confirm Install.')}</span></li>
        <li><Compass/><span>{t('در Safari مک از منوی File گزینه','In Safari on Mac, go to File and choose')} <b dir="ltr">Add to Dock</b> {t('را بزنید.','')}</span></li>
      </ol>}
      <div className="install-transfer">
        {device==='web'&&<QRCodeSVG value={installLink} size={92} fgColor="#102441" marginSize={2} level="M" title={t('کد نصب روی گوشی','Mobile installation QR code')}/>}
        <div>
          <p>{device==='web'?t('برای نصب روی گوشی، کد را با دوربین گوشی اسکن کنید.','Scan with your phone’s camera to install on mobile.'):t('بدون نصب هم می‌توانید از نسخه وب استفاده کنید.','You can also use the web version without installing.')}</p>
          {copy==='manual'?<input readOnly dir="ltr" aria-label={t('لینک نصب','Installation link')} value={installLink} onFocus={e=>e.target.select()} autoFocus/>:<button className="text-link small" onClick={copyLink} aria-live="polite">{copy==='done'?<><Check size={15}/>{t('لینک کپی شد','Link copied')}</>:<><Copy size={15}/>{t('کپی لینک نصب','Copy install link')}</>}</button>}
        </div>
      </div>
    </div>
  </Frame>
}
