import { useMemo, useState } from 'react'
import { AlarmClock, ChartNoAxesCombined, ChevronLeft, CircleCheckBig, Download, Printer, RotateCcw, Sparkles, UsersRound, WalletCards } from 'lucide-react'
import { useOffice } from '../contexts/office-context'
import { fit } from '../lib/assistant'
import { askedScope, fullScope, getReport, interval, officeDay, type Scope } from '../lib/insights'
import { fmt, money, normalize, type Option } from '../lib/types'
import Assistant from './Assistant'
import { ErrorLine, Select } from './Common'
import '../styles/manager.css'

export default function Manager({active,navigate}:{active:boolean;navigate:(tab:string,owner?:string)=>void}){
  const {leads,team,stock,catalog,t,lang,open,setChat}=useOffice()
  const [scope,set]=useState(fullScope),[period,select]=useState('0')
  const data=useMemo(()=>({leads,team,stock,catalog,t,lang}),[leads,team,stock,catalog,t,lang])
  const current=useMemo(()=>active?scope:fullScope(),[scope,active])
  const change=(patch:Partial<Scope>)=>set(old=>({...old,...patch}))
  const invalid=!!(current.start&&current.end&&current.start>current.end)
  const report=useMemo(()=>getReport(data,current),[data,current])
  const classify=useMemo(()=>fit(catalog.manager_queries),[catalog])
  const num=(n:number)=>fmt(n,lang,true)
  const {total,scope:description}=report
  const owners:Option[]=team.filter(m=>m.permission!=='pending').map(m=>({id:m.user_id,fa:m.name,en:m.name}))
  owners.push({id:'free',fa:'بدون مشاور',en:'Unassigned'})
  const invalidText=t('تاریخ پایان باید بعد از تاریخ شروع یا برابر آن باشد.','End date must be on or after start date.')
  const assistant={scope:description,welcome:invalid?invalidText:report.summary+' '+(total.count?report.task:''),topics:catalog.manager_queries,answer:(query:string)=>{
    if(invalid)return {text:invalidText}
    const text=normalize(query)
    let intent=classify(query)?.id
    if(intent==='predict'&&!/مشابه|پیش بین|احتمال|شانس|گذشته مشتری|similar|predict|probab|likelihood/.test(text)){
      intent=/پیگیری|سررسید|follow|overdue/.test(text)?'follow':/فروش|sale/.test(text)?'sales':'overview'
    }
    const next=askedScope(query,current,data)
    if(!intent&&JSON.stringify(next)===JSON.stringify(current))return undefined
    return (JSON.stringify(next)===JSON.stringify(current)?report:getReport(data,next)).answer(intent||'overview')
  }}
  const max=Math.max(1,...report.channels.map(r=>r.count))
  return <>
    <Assistant analyst={assistant}/>
    {active&&<div className="manager-report">
      <div className="manager-head"><div><h2>{t('گزارش فروش و عملکرد دفتر','Sales & office performance')}</h2><p>{description}</p></div>
        <div className="form-actions"><button className="btn pale" disabled={invalid} onClick={()=>window.print()}><Printer size={16}/>{t('چاپ / PDF','Print / PDF')}</button><button disabled={invalid} className="btn primary" onClick={report.download}><Download size={16}/>{t('خروجی CSV','Export CSV')}</button></div>
      </div>
      <div className="report-filters">
        <label className="field">{t('تاریخ ثبت','Created')}<select value={period} onChange={e=>{select(e.target.value);if(e.target.value!=='custom')change(interval(+e.target.value))}}>
          <option value="0">{t('همه تاریخ‌ها','All dates')}</option><option value="1">{t('امروز','Today')}</option><option value="7">{t('۷ روز اخیر','Last 7 days')}</option><option value="30">{t('۳۰ روز اخیر','Last 30 days')}</option><option value="90">{t('۹۰ روز اخیر','Last 90 days')}</option><option value="custom">{t('بازه دلخواه','Custom dates')}</option>
        </select></label>
        <Select items={owners} label={t('مشاور','Advisor')} value={current.owner} change={owner=>change({owner})} empty={t('همه همکاران','All staff')}/>
        <Select items={catalog.regions} label={t('منطقه شهرداری','Municipal district')} value={current.region} change={region=>change({region})} empty={t('همه مناطق','All districts')}/>
        <Select items={catalog.channels} label={t('کانال جذب','Source')} value={current.channel} change={channel=>change({channel})} empty={t('همه کانال‌ها','All channels')}/>
        <button className="btn pale" onClick={()=>{set(fullScope());select('0')}}><RotateCcw size={16}/>{t('پاک کردن','Reset')}</button>
        {period==='custom'&&<><label className="field">{t('از تاریخ','From')}<input type="date" max={officeDay(new Date())} value={scope.start} onChange={e=>change({start:e.target.value})}/></label><label className="field">{t('تا تاریخ','Until')}<input type="date" value={scope.end} max={officeDay(new Date())} onChange={e=>change({end:e.target.value})}/></label></>}
      </div>
      {invalid?<ErrorLine text={invalidText}/>:<>
        <div className="manager-kpis">
          <article><span><UsersRound/>{t('کل پرونده‌ها','Total cases')}</span><b>{num(total.count)}</b><small>{report.trend||t(`${num(total.buyers)} خریدار ملک`,`${num(total.buyers)} property buyers`)}</small></article>
          <article><span><AlarmClock/>{t('پیگیری سررسیدشده','Due now')}</span><b className={total.due?'danger':''}>{num(total.due)}</b><small>{t(`${num(report.missing)} پرونده بدون مشاور فعال`,`${num(report.missing)} need an advisor`)}</small></article>
          <article><span><CircleCheckBig/>{t('پرونده موفق','Won cases')}</span><b>{num(total.won)}</b><small>{t('نرخ تبدیل: ','Conversion: ')}{total.count?num(total.conversion)+t('٪','%'):'—'}</small></article>
          <article><span><WalletCards/>{t('مجموع فروش ثبت‌شده','Recorded sales')}</span><b className="kpi-money" title={num(total.volume)}>{report.volumeText}</b><small>{num(total.sales)} {t('فروش با مبلغ قطعی','transactions with value')}</small></article>
        </div>
        <div className="manager-ai"><div className="manager-ai-title"><Sparkles size={21}/><h3>{t('تحلیل دستیار هوش مصنوعی مدیر','Manager AI insights')}</h3></div>
          {report.analysis.map((text,i)=><p key={i}>{text}</p>)}
          <div className="ai-tools"><button className="btn gold" onClick={()=>setChat(true)}>{t('از دستیار مدیر بپرسید','Ask the manager assistant')}<ChevronLeft size={16} className="direction-arrow"/></button>
            {report.first&&<button className="text-link small" onClick={()=>open({view:'lead',id:report.first!.id})}>{t('باز کردن پرونده اولویت‌دار','Open priority case')}</button>}
            <small>{t('تحلیل محلی در مرورگر · بدون ارسال داده به سرویس خارجی','On-device analysis · No third-party data sharing')}</small>
          </div>
        </div>
        <div className="report-columns">
          <section><h3>{t('مراحل فروش','Sales pipeline')}</h3>
            {report.stages.map(s=><div className="meter-line" key={s.name}><span>{s.name}</span><i><b style={{width:`${100*s.count/(total.count||1)}%`}}/></i><strong>{num(s.count)}</strong></div>)}
            <p>{t('نرخ تبدیل: تعداد پرونده‌های موفق تقسیم بر کل پرونده‌های ثبت‌شده در بازه انتخابی.','Conversion is won cases divided by all inquiries created within the date range.')}</p>
          </section>
          <section><h3>{t('ورودی کانال‌ها','Lead sources')}<small>{t('کل / موفق','Total / won')}</small></h3>
            {report.channels.map(s=><div className="meter-line by-channel" key={s.id}><span>{s.name}</span><i><b style={{width:`${100*s.count/max}%`}}/></i><strong dir="ltr">{num(s.count)} / {num(s.won)}</strong></div>)}
          </section>
        </div>
        <section className="office-team"><h3>{t('عملکرد مشاوران','Advisor performance')}<button className="text-link small" onClick={()=>navigate('team')}>{t('مدیریت مشاوران','Manage advisors')}<ChevronLeft size={15} className="direction-arrow"/></button></h3>
          <div className="office-scroll"><table><thead><tr><th>{t('مسئول فعلی','Current owner')}</th><th>{t('کل','Total')}</th><th>{t('باز','Open')}</th><th>{t('سررسید','Due')}</th><th>{t('موفق','Won')}</th><th>{t('نرخ تبدیل','Conversion')}</th><th>{t('فروش (تومان)','Sales (toman)')}</th></tr></thead>
            <tbody>{report.agents.map(a=><tr key={a.id}><th><button title={t('همه پرونده‌های این مشاور','All cases for this advisor')} onClick={()=>navigate('pipeline',a.id)}>{a.name}<ChevronLeft size={13} className="direction-arrow"/></button></th><td>{num(a.count)}</td><td>{num(a.open)}</td><td className={a.due?'danger':''}>{num(a.due)}</td><td>{num(a.won)}</td><td>{a.count?num(a.conversion)+t('٪','%'):'—'}</td><td>{a.volume?money(a.volume,lang):'—'}</td></tr>)}</tbody>
          </table></div>
        </section>
        <section className="office-areas"><h3><span><ChartNoAxesCombined size={20}/>{t('تقاضای خرید در مناطق شهری','Buyer demand by district')}</span><small>{t('خریدار فعال / فایل فروش','Active buyers / listings')}</small></h3>
          <div>{report.regions.map(v=><button key={v.id} aria-pressed={current.region===v.id} onClick={()=>change({region:current.region===v.id?'':v.id})}>{v.name}<b dir="ltr">{num(v.count)} / {num(v.listings)}</b></button>)}</div>
          <p>{t('هر خریدار باز در تمام مناطق انتخابی‌اش شمرده می‌شود. فایل‌ها، املاک فعلی فروش و پیش‌فروش کل دفتر بدون فایل‌های نمونه هستند.','An open buyer counts in each selected district. Supply is the office’s current public sale and presale inventory, excluding samples.')}</p>
        </section>
        <p className="report-caption">{t('مبنای گزارش: تاریخ ثبت به وقت تبریز و آخرین وضعیت پرونده. فقط فروش‌های دارای مبلغ قطعی در جمع فروش محاسبه می‌شوند.','Based on registration date in Tabriz and the current case status. Sales totals include only confirmed, recorded amounts.')}</p>
      </>}
    </div>}
  </>
}
