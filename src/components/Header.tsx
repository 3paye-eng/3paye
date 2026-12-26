import { useState } from 'react'
import { ChevronDown, Download, Globe2, Heart, LayoutDashboard, Menu, ShieldCheck, UserRound, X } from 'lucide-react'
import { useOffice } from '../contexts/office-context'
import { useAuth } from '../contexts/auth-context'
import { useInstall } from '../lib/install'
import { defaultFilters, fmt } from '../lib/types'
import { Brand, Spin } from './Common'
import { useOutside } from '../lib/hooks'

export default function Header(){
  const {t,lang,language,ready,catalog,open,account,jump,browse,workspace,staff,manager,setWorkspace}=useOffice()
  const {session}=useAuth()
  const [mobile,show]=useState(false)
  const [more,expand]=useState(false)
  const shut=()=>{show(false);expand(false)}
  const ref=useOutside<HTMLElement>(shut)
  function act(fn:()=>void){shut();fn()}
  const showAccount=()=>act(()=>open({view:session?'account':'auth'}))
  const {state,install}=useInstall()
  const installTitle=t('نصب اپلیکیشن','Install app')
  return <header className="site-header" ref={ref}>
    <div className="wrap top-row">
      {!workspace&&<button className="icon-btn menu-toggle" aria-expanded={mobile} aria-label={t('منو','Menu')} onClick={()=>show(!mobile)}>{mobile?<X/>:<Menu/>}</button>}
      <Brand onClick={shut}/>
      {!workspace?<nav className={mobile?'primary-nav expanded':'primary-nav'} aria-label={t('منوی اصلی','Main navigation')}>
        <button className="current" onClick={()=>act(()=>jump('home'))}>{t('خانه','Home')}</button>
        <div className="nav-estates">
          <button onClick={()=>expand(v=>!v)} aria-expanded={more}>{t('املاک','Properties')} <ChevronDown size={15}/></button>
          {more&&ready&&<div className="popover nav-menu">
            <button onClick={()=>act(()=>browse(defaultFilters('')))}>{t('همه املاک','All properties')}</button>
            {catalog.deals.map(d=><button key={d.id} onClick={()=>act(()=>browse(defaultFilters(d.id)))}>{d[lang]}</button>)}
            <button onClick={()=>act(()=>open({view:'request',code:'property'}))}>{t('ثبت درخواست خرید یا اجاره','Request a property')}</button>
            <button className="nav-list" onClick={()=>act(()=>open({view:'request',code:'sale'}))}>{t('ثبت ملک','List a property')}</button>
          </div>}
        </div>
        <button onClick={()=>act(()=>open({view:'service',code:'engineering'}))}>{t('خدمات مهندسی','Engineering')}</button>
        <button onClick={()=>act(()=>open({view:'service',code:'appraisal'}))}>{t('کارشناسی و حقوقی','Assessments')}</button>
        <button onClick={()=>act(()=>jump('about'))}>{t('درباره ما','About us')}</button>
        <button onClick={()=>act(()=>open({view:'contact'}))}>{t('تماس با ما','Contact')}</button>
        <button className="mobile-only" onClick={()=>act(()=>open({view:'request',code:'sale'}))}>{t('ثبت ملک','List a property')}</button>
        <button className="mobile-only" onClick={showAccount}>{t('حساب کاربری','My account')}<UserRound size={18}/></button>
      </nav>:<button className="back-site" onClick={()=>setWorkspace(false)}>{t('بازگشت به سایت','Back to site')}</button>}
      <div className="header-tools">
        <button dir="ltr" className="language" aria-label={t('English','فارسی')} onClick={()=>act(language)}>{t('EN','فا')}<Globe2 size={20} strokeWidth={1.75}/></button>
        <span className="header-rule"/>
        <button className="icon-btn saved-trigger" aria-label={t('علاقه‌مندی‌ها','Saved properties')} onClick={()=>act(()=>open({view:'saved'}))}><Heart size={23} strokeWidth={1.7}/>{account.saves.length>0&&<span>{fmt(account.saves.length,lang)}</span>}</button>
        {staff&&!manager&&!workspace&&<button onClick={()=>setWorkspace(true)} className="icon-btn desk-icon" aria-label="CRM"><LayoutDashboard size={20}/></button>}
        {state!=='installed'&&<button className="install-entry" onClick={()=>act(install)} disabled={state==='prompting'} aria-label={installTitle} title={installTitle}>
          {state==='prompting'?<Spin/>:<Download size={18} strokeWidth={1.9}/>}<span>{t('نصب','Install')}<span className="install-suffix">{t(' اپلیکیشن',' app')}</span></span>
        </button>}
        <button className="manager-btn" title={t('ورود مدیر','Manager login')} aria-label={t('ورود مدیر','Manager login')} onClick={()=>act(()=>open({view:'auth',managerLogin:true}))}><ShieldCheck size={17} strokeWidth={1.9}/><span>{t('مدیر','Manager')}</span></button>
        <button className="login-btn" title={t('حساب کاربری','Account')} aria-label={session?t('حساب کاربری','Account'):t('ورود و ثبت‌نام','Sign in or sign up')} onClick={showAccount}>
          <UserRound size={20} strokeWidth={1.75}/><span>{session?t('حساب من','Account'):<>{t('ورود','Sign in')}<i/>{t('ثبت‌نام','Sign up')}</>}</span>
        </button>
      </div>
    </div>
  </header>
}
