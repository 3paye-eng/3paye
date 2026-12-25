import { lazy, Suspense } from 'react'
import { AuthProvider } from './contexts/AuthContext'
import { OfficeProvider } from './contexts/Office'
import { useOffice } from './contexts/office-context'
import Header from './components/Header'
import { FilterPanel, Hero } from './components/Hero'
import { EstatePanel, Properties, SavedPanel } from './components/Properties'
import { About, ContactPanel, Footer, Privacy, ServicePanel, Services } from './components/Company'
import Assistant from './components/Assistant'
import { Frame, Loading } from './components/Common'
import { handleGoogleRedirect } from './lib/googleAuth'

void handleGoogleRedirect()
const Login=lazy(()=>import('./components/Account').then(m=>({default:m.Login})))
const Profile=lazy(()=>import('./components/Account').then(m=>({default:m.Profile})))
const InstallPanel=lazy(()=>import('./components/InstallPanel'))
const Compare=lazy(()=>import('./components/Compare'))
const Inquiry=lazy(()=>import('./components/Inquiry').then(m=>({default:m.Inquiry})))
const Receipt=lazy(()=>import('./components/Inquiry').then(m=>({default:m.Receipt})))
const Workspace=lazy(()=>import('./components/Workspace').then(m=>({default:m.Workspace})))
const BuyerForm=lazy(()=>import('./components/Buyers').then(m=>({default:m.BuyerForm})))
const LeadEditor=lazy(()=>import('./components/Workspace').then(m=>({default:m.LeadEditor})))
const EstateEditor=lazy(()=>import('./components/Workspace').then(m=>({default:m.EstateEditor})))
const Lookup=lazy(()=>import('./components/RecordDesk').then(m=>({default:m.Lookup})))
const Distribution=lazy(()=>import('./components/Publishing').then(m=>({default:m.Distribution})))
function Dialogs(){
  const {panel,ready,workspace,leads,error,load,t}=useOffice()
  if(!panel)return null
  if(panel.view==='install')return <InstallPanel/>
  if(!ready)return <Frame title="3PAYE">{error?<button className="btn primary" onClick={()=>void load()}>{t('تلاش دوباره','Try again')}</button>:<Loading/>}</Frame>
  switch(panel.view){
    case 'auth':case 'recovery':return <Login key={panel.managerLogin?'manager':panel.view}/>
    case 'account':return <Profile/>
    case 'estate':return <EstatePanel/>
    case 'compare':return <Compare/>
    case 'saved':return <SavedPanel/>
    case 'filters':return <FilterPanel/>
    case 'service':return <ServicePanel/>
    case 'request':return <Inquiry/>
    case 'success':return <Receipt/>
    case 'contact':return <ContactPanel/>
    case 'privacy':return <Privacy/>
    case 'editor':return workspace?<EstateEditor/>:null
    case 'lookup':return workspace?<Lookup key={panel.source||'code'}/>:null
    case 'distribution':return workspace?<Distribution/>:null
    case 'buyer':case 'lead':{
      const lead=leads.find(l=>l.id===panel.id)
      if(panel.view==='buyer')return workspace&&(!panel.id||lead)?<BuyerForm lead={lead}/>:null
      return workspace&&lead?<LeadEditor lead={lead}/>:null
    }
  }
}
function Website(){
  const {ready,workspace,manager,error,load,t,lang}=useOffice()
  return <div id="home" className="site" lang={lang} dir={lang==='fa'?'rtl':'ltr'}>
    <Header/>
    {workspace&&ready?<Suspense fallback={<Loading/>}><Workspace/></Suspense>:<><main><Hero/>{error?<div className="empty-state"><p>{error}</p><button className="btn primary" onClick={()=>void load()}>{t('تلاش دوباره','Retry')}</button></div>:<Services/>}{ready&&<><Properties/><About/></>}</main>{ready&&<Footer/>}</>}
    {ready&&!(workspace&&manager)&&<Assistant/>}
    <Suspense fallback={<Frame title="3PAYE"><Loading/></Frame>}><Dialogs/></Suspense>
  </div>
}
export default function App(){return <AuthProvider><OfficeProvider><Website/></OfficeProvider></AuthProvider>}
