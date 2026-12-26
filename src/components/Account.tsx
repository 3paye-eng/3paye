import { useState, type FormEvent } from 'react'
import { ChevronDown, Heart, LayoutDashboard, LogOut, ShieldCheck } from 'lucide-react'
import { useOffice } from '../contexts/office-context'
import { useAuth } from '../contexts/auth-context'
import { api, friendly } from '../lib/api'
import supabase from '../lib/supabase'
import { demoMode } from '../lib/googleAuth'
import { displayCode, fmt, humanDate, label, ticketCode } from '../lib/types'
import { Reference } from './IntakeFields'
import { Arrow, ErrorLine, Frame, Loading, Spin } from './Common'
import AccountSecurity from './AccountSecurity'

export function Login(){
  const {panel,t,toast,close,replace,catalog,account,accountBusy,refreshAccount}=useOffice()
  const {endRecovery,session}=useAuth()
  const managing=!!panel?.managerLogin
  const [mode,choose]=useState(panel?.view==='recovery'?'reset':'login')
  const [email,mail]=useState(managing?catalog.office.email:''),[password,pass]=useState('')
  const [error,fail]=useState(''),[busy,wait]=useState(false),[message,info]=useState('')
  const previewAuth=demoMode
  const signup=mode==='signup', link=mode==='link', forgot=mode==='forgot', reset=mode==='reset'
  const change=(m:string)=>{choose(m);info('');fail('')}
  async function submit(e:FormEvent){
    e.preventDefault();fail('');info('')
    if(!reset&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))return fail(t('ایمیل معتبر وارد کنید.','Enter a valid email.'))
    if(!forgot&&!link&&password.length<(signup||reset?12:6))return fail(t('رمز عبور را کامل وارد کنید.','Enter a complete password.'))
    if(previewAuth)return fail(t('ورود و ارسال ایمیل در این پیش‌نمایش فعال نیست. برای امتحان ثبت ملک یا درخواست خرید، بدون ورود ادامه دهید.','Sign-in and email are not enabled in this preview. You can test property and purchase requests as a guest.'))
    wait(true)
    try{
      if(link){const {error}=await supabase.auth.signInWithOtp({email:email.trim(),options:{shouldCreateUser:!(managing||panel?.staffLogin),emailRedirectTo:location.origin+(managing?'/?manager=1':'')}});if(error)throw error;info(t('پیوند یک‌بارمصرف ورود را در ایمیلتان بررسی کنید.','Check your email for a one-time sign-in link.'))}
      else if(forgot){const {error}=await supabase.auth.resetPasswordForEmail(email.trim(),{redirectTo:location.origin});if(error)throw error;info(t('اگر حسابی با این ایمیل وجود داشته باشد، پیوند بازیابی ارسال می‌شود.','If this address is registered, a reset link will be sent.'))}
      else if(reset){const {error}=await supabase.auth.updateUser({password});if(error)throw error;endRecovery();close();toast(t('رمز عبور تغییر کرد.','Password updated.'))}
      else if(signup){const {data,error}=await supabase.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:location.origin}});if(error)throw error;if(!data.session)info(t('برای ادامه، پیوند تأیید ایمیل را بررسی کنید.','Check your email for a confirmation link.'))}
      else {const {error}=await supabase.auth.signInWithPassword({email:email.trim(),password});if(error)throw error}
    }catch(e){if((e as {status?:number}).status===429)fail(t('کمی بعد دوباره امتحان کنید.','Please wait before trying again.'));else if(link||forgot)fail(t('ارسال پیوند انجام نشد. آدرس ایمیل را بررسی کنید و بعداً دوباره تلاش کنید. برای ارسال پیوند به رمز عبور نیاز نیست.','Could not send the link. Check the email address and try again later. No password is required.'));else fail(mode==='login'?t('ایمیل یا رمز عبور درست نیست یا ایمیل تأیید نشده است.','Check your credentials and email verification.'):t('درخواست انجام نشد. ایمیل و رمز عبور را بررسی کنید.','Could not proceed. Check your email and password.'))}finally{wait(false)}
  }
  if(session&&(account.challenge||account.setupRequired))return <Profile/>
  if(managing&&session)return <Frame title={t('ورود مدیر','Manager login')}>
    {accountBusy||account.role==='manager'||account.challenge?<Loading/>:<div className="form-stack">
      <strong dir="ltr" className="break-all">{session.user.email}</strong>
      <ErrorLine text={account.role==='visitor'?t('بررسی سطح دسترسی کامل نشد.','Could not verify your role.'):t('این حساب دسترسی مدیریت ندارد. با حساب تأییدشده دفتر وارد شوید.','This account has no management access. Use the verified office account.')}/>
      <p className="hint">{demoMode?t('در این بیلد دمو ورود و ثبت‌نام با ایمیل فعال نیست.','Email sign-in and sign-up are unavailable in this demo build.'):signup?t('با ایمیل ثبت‌نام کنید؛ حساب شما پس از تأیید ایمیل فعال می‌شود.','Sign up with email; your account is activated after email confirmation.'):t('برای اولین ورود با ایمیل دفتر وارد شوید.','For first access, sign in with the office email.')}</p>
      {account.role==='visitor'&&<button className="btn pale" onClick={()=>void refreshAccount()}>{t('بررسی دوباره','Retry')}</button>}
      <button className="btn primary" disabled={busy} onClick={async()=>{wait(true);try{const {error}=await supabase.auth.signOut({scope:'local'});if(error)throw error;pass('');change('login')}catch(err){fail(friendly(err,t))}finally{wait(false)}}}><LogOut size={18}/>{t('خروج و تغییر حساب','Sign out and switch account')}</button><ErrorLine text={error}/>
    </div>}
  </Frame>
  return <Frame title={reset?t('رمز جدید','New password'):forgot?t('بازیابی رمز عبور','Reset password'):managing?t('ورود مدیر','Manager login'):panel?.staffLogin?t('ورود همکاران','Staff sign-in'):t('حساب کاربری ۳پایه','3PAYE account')}>
    <form className="form-stack" onSubmit={submit} noValidate>
      {managing&&<div className="manager-intro"><ShieldCheck size={27}/><div><strong>{t('مدیریت مشاوران، پرونده‌ها و گزارش فروش','Team, CRM & sales reports')}</strong><p>{t('ورود مدیر و مشاوران نیاز به تأیید دومرحله‌ای با برنامه رمزساز (Google Authenticator) دارد.','Manager and advisor sign-in requires two-step verification with an authenticator app (Google Authenticator).')}</p><p>{demoMode?t('در این بیلد دمو ورود غیرفعاله است.','Sign-in is disabled in this demo build.'):t('بار اول با ایمیل رسمی دفتر وارد شوید. اگر حساب هنوز ثبت نشده است، ابتدا در تب ورود/ثبت‌نام با ایمیل دفتر ثبت‌نام کنید و ایمیل تأیید را دریافت کنید، سپس دوباره از اینجا وارد شوید.','For first access, sign in with the official office email. If the account does not exist yet, create it in the sign-in/sign-up tab with the office email and confirm the email, then come back here.')}</p></div></div>}
      {managing&&!session&&!demoMode&&!reset&&!link&&!forgot&&<button type="button" className="text-link small center-link" onClick={()=>change('signup')}>{signup?t('بازگشت به ورود مدیر','Back to manager sign-in'):t('ایجاد حساب دفتر با ایمیل (ثبت‌نام)','Create the office account with email (sign up)')}</button>}
      {!link&&!forgot&&!reset&&<>{!managing&&<div className="auth-tabs">
        <button type="button" aria-pressed={!signup} onClick={()=>change('login')}>{t('ورود','Sign in')}</button>
        <button type="button" aria-pressed={signup} onClick={()=>change('signup')}>{t('ثبت‌نام','Sign up')}</button>
        {!panel?.staffLogin&&<button className="account-manager" type="button" onClick={()=>replace({view:'auth',managerLogin:true})}><ShieldCheck size={16}/>{t('ورود مدیر','Manager login')}</button>}
      </div>}</>}
      {!reset&&<label className="field">{t('ایمیل','Email')}<input type="email" value={email} onChange={e=>mail(e.target.value)} dir="ltr" autoComplete="email" required/></label>}
      {!forgot&&!link&&<label className="field">{t('رمز عبور','Password')}<input type="password" required autoComplete={signup||reset?'new-password':'current-password'} dir="ltr" maxLength={128} value={password} onChange={e=>pass(e.target.value)}/>{(signup||reset)&&<small>{t('حداقل ۱۲ نویسه؛ از یک رمز منحصربه‌فرد استفاده کنید.','Use a unique password with at least 12 characters.')}</small>}</label>}
      {mode==='login'&&<button type="button" className="text-link small" onClick={()=>change('forgot')}>{t('رمز عبور را فراموش کرده‌ام','Forgot password?')}</button>}
      {demoMode&&<p className="hint">{managing?t('در این بیلد دمو، ورود مدیر و مشاوران فعال نیست — این بخش فقط در استقرار واقعی کار می‌کند.','Manager and advisor sign-in is unavailable in this demo build — it runs only in a real deployment.'):t('در این بیلد دمو، ورود به حساب و ارسال ایمیل فعال نیست. برای فهرست عمومی، بدون ورود ادامه دهید.','Demo build: sign-in and email are unavailable. Continue without signing in.')}</p>}
      <ErrorLine text={error}/>{message&&<p className="hint">{message}</p>}
      <button className="btn primary" disabled={busy||demoMode} type="submit">{busy?<Spin/>:link?t('ارسال پیوند ورود','Email sign-in link'):reset?t('ثبت رمز عبور','Set password'):forgot?t('ارسال پیوند بازیابی','Send reset link'):signup?t('ایجاد حساب','Create account'):managing?t('ورود به پنل مدیریت','Enter management workspace'):t('ورود به حساب','Sign in')}<Arrow/></button>
      {forgot||link?<button type="button" className="text-link" onClick={()=>change('login')}>{t('بازگشت به ورود','Back to sign in')}</button>:!reset&&<small className="auth-note"><ShieldCheck size={17}/>{panel?.staffLogin?t('برای ثبت و پیگیری خریداران ملک در CRM، دسترسی مشاور یا مدیر لازم است.','The buyer CRM is available to approved advisors and managers.'):t('دسترسی مدیر و مشاوران پس از ورود بررسی می‌شود.','Staff access is checked after sign-in.')}</small>}
      {mode==='login'&&(managing||panel?.staffLogin?<button type="button" className="text-link small center-link" onClick={()=>change('link')}>{t('ورود با پیوند یک‌بارمصرف ایمیل','Sign in with an email link')}</button>:<button type="button" className="text-link small center-link" onClick={()=>replace({view:'account'})}>{t('پیگیری درخواست‌های مهمان','Track guest requests')}</button>)}
    </form>
  </Frame>
}
export function Profile(){
  const {session}=useAuth()
  const {t,lang,catalog,account,staff,manager,open,close,panel,replace,setWorkspace,accountBusy,refreshAccount,toast}=useOffice()
  const [busy,wait]=useState(false),[name,type]=useState(''),[error,fail]=useState('')
  async function join(e:FormEvent){e.preventDefault();if(name.trim().length<3)return fail(t('نام کامل را بنویسید.','Enter your full name.'));wait(true);try{await api('team','POST',{name});await refreshAccount()}catch(err){fail(friendly(err,t))}finally{wait(false)}}
  async function signOut(){const {error}=await supabase.auth.signOut({scope:'local'});if(error)toast(friendly(error,t));else {close();setWorkspace(false)}}
  if(session&&(account.challenge||account.setupRequired))return <Frame title={t('تأیید ورود','Verify sign-in')}><div className="form-stack">
    {account.setupRequired&&<div className="manager-intro"><ShieldCheck size={26}/><div><strong>{t('محافظت از اطلاعات مشتریان','Protect client information')}</strong><p>{t('برای ورود به پنل مدیر یا مشاور، تأیید دومرحله‌ای را فعال کنید. ابتدا یک برنامه رمزساز روی گوشی خود آماده کنید.','Managers and advisors must enable two-step verification. Have an authenticator app ready on your phone.')}</p></div></div>}
    <AccountSecurity/><button className="text-link danger" onClick={()=>void signOut()}><LogOut size={17}/>{t('خروج از حساب','Sign out')}</button></div></Frame>
  return <Frame title={session?t('حساب کاربری','My account'):t('پیگیری درخواست‌های مهمان','Guest requests')}>
    {accountBusy?<Loading/>:<div className="form-stack profile">
      {session&&<strong dir="ltr">{session.user.email}</strong>}
      {staff&&<button className="btn primary" onClick={()=>setWorkspace(true)}><LayoutDashboard size={18}/>{manager?t('پنل مدیریت','Management workspace'):t('پنل مشاوران','Advisor workspace')}</button>}
      <button className="btn pale" onClick={()=>open({view:'saved'})}><Heart size={17}/>{t('علاقه‌مندی‌ها','Saved properties')} ({fmt(account.saves.length,lang)})</button>
      <div className="spread"><h3>{t('درخواست‌های من','My requests')}</h3><button className="text-link small" onClick={()=>void refreshAccount()}>{t('به‌روزرسانی','Refresh')}</button></div>
      {account.requests.length?account.requests.map(x=><div key={x.id} className="tracking-row"><div><b>{label(catalog.reasons,x.reason,lang)}</b><small>{humanDate(x.created_at,lang)}</small><div className="record-bar"><Reference code={ticketCode(x.id)}/>{x.file_id&&<Reference file code={displayCode(x.file_id)}/>}</div></div><span className="badge">{label(catalog.stages,x.stage,lang)}</span></div>):<p className="hint">{t('درخواستی در این حساب ثبت نشده است.','No requests have been submitted here.')}</p>}
      {!staff&&<div className="form-actions"><button className="btn primary grow" onClick={()=>open({view:'request',code:'property'})}>{t('ثبت درخواست خرید','Request to buy')}</button><button className="btn pale" onClick={()=>open({view:'request',code:'sale'})}>{t('ثبت ملک','List property')}</button></div>}
      {!session?<><p className="muted">{t('فقط درخواست‌های مهمان در همین مرورگر نمایش داده می‌شوند.','Only guest requests from this browser appear here.')}</p><button className="btn primary" onClick={()=>replace({view:'auth'})}>{t('ورود به حساب کاربری','Sign in')}</button></>:<>
        {account.role==='customer'&&<details open={panel?.staffLogin}><summary>{t('درخواست دسترسی مشاور','Request advisor access')} <ChevronDown size={17}/></summary><form onSubmit={join} className="form-stack"><p className="muted">{t('ویژه همکاران دفتر؛ درخواست پس از تأیید مدیر فعال خواهد شد.','For office staff only. A manager must approve access.')}</p><input value={name} maxLength={70} onChange={e=>type(e.target.value)} placeholder={t('نام و نام خانوادگی','Full name')}/><ErrorLine text={error}/><button className="btn pale" disabled={busy}>{busy?<Spin/>:t('ارسال برای مدیر','Submit for approval')}</button></form></details>}
        {account.role==='pending'&&<p className="hint">{t('درخواست همکاری در انتظار تأیید مدیر است.','Staff access is awaiting approval.')}</p>}
        <AccountSecurity/>
        <div className="spread">
          <button className="text-link danger" onClick={()=>void signOut()}><LogOut size={17}/>{t('خروج از حساب','Sign out')}</button>
          {!manager&&<button className="text-link" onClick={()=>open({view:'auth',managerLogin:true})}><ShieldCheck size={16}/>{t('ورود مدیر','Manager login')}</button>}
        </div></>}
    </div>}
  </Frame>
}
