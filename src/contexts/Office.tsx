import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useAuth } from './auth-context'
import { OfficeContext } from './office-context'
import { useUpdates } from './useUpdates'
import { useTeamTimeout } from './useTeamTimeout'
import supabase from '../lib/supabase'
import { api, friendly, officeRows } from '../lib/api'
import { defaultFilters, type Account, type Catalog, type Estate, type Filters, type Lang, type Lead, type Member, type Panel, type Publication, type T } from '../lib/types'

const blankAccount:Account={saves:[],requests:[],role:'visitor'}
export function OfficeProvider({children}:{children:ReactNode}) {
  const {session,loading,recovery}=useAuth()
  const [lang,changeLang]=useState<Lang>(()=>{try{return localStorage.getItem('3paye-lang')==='en'?'en':'fa'}catch{return 'fa'}})
  const t=useCallback<T>((fa,en)=>lang==='fa'?fa:en,[lang])
  const [catalog,setCatalog]=useState<Catalog|null>(null)
  const [estates,setEstates]=useState<Estate[]>([])
  const [ready,setReady]=useState(false)
  const [error,fail]=useState('')
  const [account,setAccount]=useState<Account>(blankAccount)
  const [accountBusy,checking]=useState(true)
  const [saving,save]=useState<number|null>(null)
  const [panels,stack]=useState<Panel[]>([])
  const panel=panels.at(-1)
  const [draft,setDraft]=useState<Filters>(()=>defaultFilters())
  const [search,setSearch]=useState<Filters|null>(null)
  const [message,setMessage]=useState('')
  const [workspace,viewTeam]=useState(false)
  const [team,setTeam]=useState<Member[]>([])
  const [stock,setStock]=useState<Estate[]>([])
  const [leads,setLeads]=useState<Lead[]>([])
  const [publications,setPublications]=useState<Publication[]>([])
  const [teamBusy,teamLoading]=useState(false)
  const [teamError,teamFail]=useState('')
  const [chat,setChat]=useState(false)
  const timer=useRef(0)
  const toast=useCallback((s:string)=>{setMessage(s);clearTimeout(timer.current);timer.current=window.setTimeout(()=>setMessage(''),3600)},[])
  const manager=!!session&&!!account.protected&&account.role==='manager'
  const staff=manager||!!session&&!!account.protected&&account.role==='advisor'
  const open=(p:Panel)=>{setChat(false);stack(old=>[...old,p])}
  const pop=useCallback(()=>stack(old=>old.slice(0,-1)),[])
  const close=()=>stack([])
  const replace=(p:Panel)=>stack([p])
  const updatePanel=(change:Partial<Panel>)=>stack(old=>old.length?[...old.slice(0,-1),{...old.at(-1)!,...change}]:old)
  const setWorkspace=(v:boolean)=>{close();setChat(false);viewTeam(v);window.scrollTo({top:0})}
  const jump=(id:string)=>{
    close();viewTeam(false);setChat(false)
    window.requestAnimationFrame(()=>window.requestAnimationFrame(()=>document.getElementById(id)?.scrollIntoView({behavior:'smooth'})))
  }
  const browse=(f:Filters|null)=>{setSearch(f);setDraft(f||defaultFilters());jump('properties')}
  const language=()=>{const n=lang==='fa'?'en':'fa';changeLang(n);try{localStorage.setItem('3paye-lang',n)}catch{/* Current tab only. */}}
  useEffect(()=>{document.documentElement.lang=lang;document.documentElement.dir=lang==='fa'?'rtl':'ltr';document.title=t('۳پایه | مهندسی، کارشناسی و املاک تبریز','3PAYE | Engineering, Assessment & Real Estate in Tabriz')},[lang,t])
  const loadEstates=async()=>{setEstates(await api<Estate[]>('estates'))}
  // Every state write lands in a callback, so loading never cascades renders.
  const boot=()=>Promise.all([api<Catalog>('catalog'),api<Estate[]>('estates')]).then(([c,e])=>{
    setCatalog(c);setEstates(e);setReady(true)
    const params=new URLSearchParams(location.search)
    const id=Number(params.get('estate'))
    if(params.get('manager')==='1'){
      open({view:'auth',managerLogin:true});window.history.replaceState({},'',location.pathname);return
    }
    if(params.get('install')==='1'){
      open({view:'install'});window.history.replaceState({},'',location.pathname);return
    }
    if(e.some(x=>x.id===id))open({view:'estate',id})
    if(id)window.history.replaceState({},'',location.pathname)
  }).catch(err=>fail(friendly(err,t)))
  const load=async()=>{fail('');setReady(false);await boot()}
  const userRef=useRef(0)
  const teamVersion=useRef(0)
  const wipeTeam=()=>{setTeam([]);setStock([]);setLeads([]);setPublications([]);teamFail('');teamLoading(false)}
  const forgetWorkspace=()=>{teamVersion.current++;wipeTeam()}
  useTeamTimeout(staff,session?.user.last_sign_in_at,()=>{
    // Cover and release private data immediately, including when sign-out cannot reach the network.
    userRef.current++;forgetWorkspace();checking(false);setWorkspace(false)
    setAccount({...blankAccount,role:'customer',protected:true,challenge:true})
    replace({view:'account',staffLogin:true})
    toast(t('پنل پس از ۱۵ دقیقه بی‌فعالیتی قفل شد.','Workspace locked after 15 minutes of inactivity.'))
    void supabase.auth.signOut({scope:'local'}).then(({error})=>{
      if(!error)replace({view:'auth',staffLogin:true})
    }).catch(()=>toast(t('برای ادامه دوباره هویت خود را تأیید کنید.','Verify your identity again to continue.')))
  })
  const fetchAccount=()=>{
    const version=++userRef.current
    checking(true)
    return api<Account>('account').then(a=>{
      if(userRef.current!==version)return
      setAccount(a)
      if(staff&&(!a.protected||a.role!==account.role)){
        forgetWorkspace();setWorkspace(false)
      }
    }).catch(err=>{
      if(userRef.current!==version)return
      if(staff&&['401','403'].includes((err as Error).message)){
        forgetWorkspace();setWorkspace(false);setAccount(blankAccount)
      }
      toast(friendly(err,t))
    }).finally(()=>{if(userRef.current===version)checking(false)})
  }
  const refreshAccount=(silent=false)=>{
    if(!silent)checking(true)
    return fetchAccount()
  }
  const fetchTeam=()=>{
    if(!staff||!workspace)return Promise.resolve()
    const version=++teamVersion.current
    return Promise.all([officeRows<Lead>('leads'),officeRows<Estate>('estates?scope=team'),manager?officeRows<Member>('team'):Promise.resolve([]),officeRows<Publication>('publications')]).then(([l,s,m,p])=>{
      if(version===teamVersion.current){setLeads(l);setStock(s);setTeam(m);setPublications(p);teamFail('')}
    }).catch(err=>{
      if(version===teamVersion.current){
        const code=(err as Error).message
        if(code==='unsupported'||code==='404')teamFail(t('این نسخه (استقرار استاتیک) بخش مدیریت (مشاوران، درخواست‌ها، گزارش فروش و انتشار) را پشتیبانی نمی‌کند؛ برای این بخش به بک‌اند کامل (پایگاه دادهٔ واقعی) نیاز است.','This static deployment cannot serve the management section (advisors, inquiries, sales reports and media studio). Full management requires a database-backed backend.'))
        else teamFail(friendly(err,t))
        if(code==='403'||code==='401')void refreshAccount()
      }
    }).finally(()=>{if(version===teamVersion.current)teamLoading(false)})
  }
  const refreshTeam=(silent=false)=>{
    if(!staff||!workspace)return Promise.resolve()
    if(!silent){teamLoading(true);teamFail('')}
    return fetchTeam()
  }
  const toggleSave=async(id:number)=>{
    if(account.challenge||account.setupRequired){replace({view:'account'});return}
    if(saving!==null)return
    const remove=account.saves.includes(id);save(id)
    try{await api('account',remove?'DELETE':'POST',{id});await refreshAccount();toast(remove?t('از علاقه‌مندی‌ها حذف شد','Removed from saved homes'):t('به علاقه‌مندی‌ها اضافه شد','Saved to your favourites'))}catch(err){toast(friendly(err,t))}finally{save(null)}
  }
  useUpdates({uid:account.challenge||account.setupRequired?undefined:session?.user.id,staff,workspace:workspace&&staff,editing:!!panel,refreshAccount,refreshTeam,loadEstates})
  useEffect(()=>{void boot()},[]) // eslint-disable-line react-hooks/exhaustive-deps -- initial fetch runs once; manual retries call load()
  const signedMedia=estates.some(e=>e.photos.some(url=>url.startsWith('https:')))
  useEffect(()=>{
    if(!signedMedia)return
    const renew=()=>{if(!document.hidden)void loadEstates().catch(()=>toast(t('تصویرها به‌روز نشدند.','Images could not be refreshed.')))}
    const timer=window.setInterval(renew,8*60_000)
    document.addEventListener('visibilitychange',renew)
    return ()=>{window.clearInterval(timer);document.removeEventListener('visibilitychange',renew)}
  },[signedMedia,t,toast])
  // Signed-in user settled or switched: cover private data first, then refresh the account.
  const sessionKey=loading?null:(session?.user.id??'')
  const [seenSession,setSeenSession]=useState<string|null>(null)
  if(sessionKey!==seenSession){
    setSeenSession(sessionKey)
    wipeTeam();setAccount(blankAccount);viewTeam(false);setChat(false)
    stack(old=>old.some(p=>p.internal||p.view==='lead'||p.view==='buyer'||p.view==='editor'||p.view==='lookup'||p.view==='distribution')?[]:old)
  }
  useEffect(()=>{if(loading)return;void fetchAccount()},[session?.user.id,loading]) // eslint-disable-line react-hooks/exhaustive-deps -- refetch only when the signed-in user changes
  // Leaving the advisor workspace clears every team record at once; entering it shows the loader.
  const teamOn=staff&&workspace
  const [seenTeam,setSeenTeam]=useState<boolean|null>(null)
  if(teamOn!==seenTeam){setSeenTeam(teamOn);if(teamOn){teamLoading(true);teamFail('')}else wipeTeam()}
  useEffect(()=>{void fetchTeam()},[staff,workspace]) // eslint-disable-line react-hooks/exhaustive-deps -- refires only when staff or the workspace toggle changes
  // Discard any team fetch still in flight the moment a wipe commits.
  useLayoutEffect(()=>{teamVersion.current++},[sessionKey,teamOn])
  const verify=!!(account.challenge||account.setupRequired)
  // Recovery and two-step challenge steer the open panel as soon as their state settles.
  const routeKey=`${recovery?'r':''}${verify?'v':''}:${session?.user.id??''}`
  const [seenRoute,setSeenRoute]=useState<string|null>(null)
  if(routeKey!==seenRoute){
    setSeenRoute(routeKey)
    if(recovery&&!verify)replace({view:'recovery'})
    else if(verify&&session)replace({view:'account',managerLogin:panel?.managerLogin,staffLogin:true})
  }
  // Workspace gate: once auth settles, route staff panels to the workspace or back to sign-in.
  const gateKey=panel?`${panel.view}:${panel.managerLogin?'m':''}${panel.staffLogin?'s':''}:${accountBusy?'b':''}:${account.role}:${verify?'v':''}${recovery?'r':''}:${session?.user.id??''}:${manager?'M':''}${staff?'A':''}`:'idle'
  const [seenGate,setSeenGate]=useState<string|null>(null)
  if(gateKey!==seenGate){
    setSeenGate(gateKey)
    if(panel&&!accountBusy&&session&&account.role!=='visitor'&&!verify&&!recovery){
      if(panel.managerLogin){
        if(manager){close();setChat(false);viewTeam(true)}
        else if(panel.view==='account')replace({view:'auth',managerLogin:true})
      }else if(panel.view==='auth'||(panel.view==='account'&&panel.staffLogin&&staff)){
        if(staff){close();setChat(false);viewTeam(true)}
        else replace({view:'account',staffLogin:panel.staffLogin})
      }
    }
  }
  // Entering the workspace always starts at the top of the page.
  useEffect(()=>{if(workspace)window.scrollTo({top:0})},[workspace])
  const visibleAccount={...account,saves:account.saves.filter(id=>estates.some(e=>e.id===id))}
  return <OfficeContext.Provider value={{lang,t,language,catalog:catalog!,estates,ready,error,load,loadEstates,account:visibleAccount,refreshAccount,accountBusy,toggleSave,saving,panel,open,close,pop,replace,updatePanel,toast,jump,browse,draft,setDraft,search,manager,staff,workspace:workspace&&staff,setWorkspace,leads,stock,team,publications,refreshTeam,teamBusy,teamError,chat,setChat}}>
    {children}
    {message&&<div className="toast" role="status">{message}</div>}
  </OfficeContext.Provider>
}
