import { useState, type FormEvent } from 'react'
import { KeyRound, ShieldCheck } from 'lucide-react'
import { useOffice } from '../contexts/office-context'
import supabase from '../lib/supabase'
import { demoMode } from '../lib/googleAuth'
import { ascii } from '../lib/types'
import { ErrorLine, Spin } from './Common'

interface Enrolment { id:string; qr:string; secret:string }
export default function AccountSecurity(){
  const {account,t,refreshAccount,toast,staff}=useOffice()
  const [enrol,setEnrol]=useState<Enrolment|null>(null)
  const [removing,confirmRemoval]=useState(false)
  const [code,type]=useState('')
  const [busy,wait]=useState(false)
  const [error,fail]=useState('')
  const required=!!account.challenge, enabled=!!account.protected
  const begin=async()=>{
    wait(true);fail('')
    try {
      const {data}=await supabase.auth.mfa.listFactors()
      for(const item of data?.all||[]){
        if(item.status==='unverified'&&item.friendly_name==='3PAYE')await supabase.auth.mfa.unenroll({factorId:item.id})
      }
      const res=await supabase.auth.mfa.enroll({factorType:'totp',issuer:'3PAYE',friendlyName:'3PAYE'})
      if(res.error)throw res.error
      setEnrol({id:res.data.id,qr:res.data.totp.qr_code,secret:res.data.totp.secret})
    }catch{fail(t('راه‌اندازی انجام نشد. دوباره وارد حساب شوید و تلاش کنید.','Could not start setup. Sign in again and retry.'))}finally{wait(false)}
  }
  const cancel=async()=>{
    if(enrol){wait(true);await supabase.auth.mfa.unenroll({factorId:enrol.id});wait(false)}
    confirmRemoval(false);setEnrol(null);type('');fail('')
  }
  const verify=async(e:FormEvent)=>{
    e.preventDefault();fail('')
    if(code.length!==6)return fail(t('کد ۶ رقمی را وارد کنید.','Enter a six-digit code.'))
    wait(true)
    try {
      const factorId=enrol?.id||(await supabase.auth.mfa.listFactors()).data?.totp[0]?.id
      if(!factorId)throw new Error()
      const {error}=await supabase.auth.mfa.challengeAndVerify({factorId,code})
      if(error)throw error
      if(removing&&!staff){
        const result=await supabase.auth.mfa.unenroll({factorId})
        if(result.error)throw result.error
        await supabase.auth.refreshSession()
      }
      toast(required?t('هویت شما تأیید شد.','Identity verified.'):removing?t('تأیید دومرحله‌ای غیرفعال شد.','Two-step verification disabled.'):t('تأیید دومرحله‌ای فعال شد.','Two-step verification enabled.'))
      setEnrol(null);type('');confirmRemoval(false)
      await refreshAccount()
    }catch{fail(t('کد معتبر نیست یا منقضی شده است. کد جدید را امتحان کنید.','Invalid or expired code. Try the next code.'))}finally{wait(false)}
  }
  if(required||enrol||removing)return <form onSubmit={verify} className="form-stack two-step">
    <h3><KeyRound size={18}/>{removing?t('غیرفعال‌سازی تأیید دومرحله‌ای','Disable two-step verification'):t('تأیید دومرحله‌ای','Two-step verification')}</h3>
    {required&&!enrol&&!removing&&<button className="btn pale" type="button" disabled={busy} onClick={()=>void begin()}>{busy?<Spin/>:t('تأیید دومرحله‌ای را فعال کنید','Enable two-step verification')}</button>}
    {enrol&&<><p className="muted">{t('در برنامه رمزساز، کد زیر را اسکن کنید. دسترسی به رمزساز را حفظ کنید و این تصویر را با دیگران به اشتراک نگذارید.','Scan the QR code in your authenticator app. Keep the app accessible and never share this image.')}</p><img width="200" height="200" src={enrol.qr} alt={t('کد راه‌اندازی رمزساز','Authenticator setup QR code')}/></>}
    {enrol&&<details><summary>{t('نمی‌توانید اسکن کنید؟ نمایش کلید ورود دستی','Can’t scan? Show manual setup key')}</summary><p className="hint">{t('این کلید را فقط در برنامه رمزساز شخصی خود وارد کنید.','Enter this key only in your own authenticator app.')}<bdi className="block select-all break-all text-center" dir="ltr">{enrol.secret}</bdi></p></details>}
    <label className="field">{t('کد شش رقمی برنامه رمزساز','Six-digit authenticator code')}<input dir="ltr" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" value={code} onChange={e=>type(ascii(e.target.value).replace(/\D/g,'').slice(0,6))}/></label>
    <ErrorLine text={error}/><div className="form-actions"><button className="btn primary grow" disabled={busy} type="submit">{busy?<Spin/>:removing?t('تأیید و غیرفعال کردن','Confirm removal'):t('تأیید کد','Verify code')}</button>{!required&&<button className="btn pale" disabled={busy} type="button" onClick={()=>void cancel()}>{t('انصراف','Cancel')}</button>}</div>
  </form>
  return <div className="security-setting"><ShieldCheck size={20}/><div><strong>{t('تأیید دومرحله‌ای','Two-step verification')}</strong><small>{demoMode?t('در این بیلد دمو غیرفعاله است؛ در استقرار واقعی، مدیران و مشاوران را ملزم به تأیید دومرحله‌ای می‌کند.','Unavailable in this demo build; it enforces two-step verification for managers and advisors in production.'):staff?t('فعال و الزامی است. پس از ۱۵ دقیقه بی‌فعالیتی از پنل خارج می‌شوید.','Enabled and required. You will be signed out after 15 idle minutes.'):enabled?t('فعال است','Enabled'):t('برای حفاظت از حساب، رمزساز را فعال کنید.','Protect your account with an authenticator.')}</small></div>{!demoMode&&!staff&&<button disabled={busy} className="text-link small" onClick={()=>enabled?confirmRemoval(true):void begin()}>{busy?<Spin/>:enabled?t('غیرفعال کردن','Disable'):t('فعال‌سازی','Enable')}</button>}<ErrorLine text={error}/></div>
}
