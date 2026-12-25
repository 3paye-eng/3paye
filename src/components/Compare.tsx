import { useState } from 'react'
import { ChevronDown, MessageCircle, Minus, Plus } from 'lucide-react'
import { useOffice } from '../contexts/office-context'
import { areaName, placeFrom } from '../lib/areas'
import { displayCode, fmt, label, money, titleOf, type Estate } from '../lib/types'
import { Frame } from './Common'

export default function Compare(){
  const {panel,estates,catalog,t,lang,open,updatePanel,account}=useOffice()
  const [diff,showDiff]=useState(false)
  const savedOnly=panel?.source==='saved'
  const saved=estates.filter(e=>account.saves.includes(e.id))
  const options=savedOnly&&saved.length>1?saved:estates
  const items=(panel?.choices||[]).map(id=>options.find(e=>e.id===id)).filter((e):e is Estate=>!!e)
  const remaining=options.filter(e=>!items.includes(e)).sort((a,b)=>Number(b.deal===items[0]?.deal)-Number(a.deal===items[0]?.deal))
  while(items.length<2&&remaining.length)items.push(remaining.shift()!)
  const title=t('مقایسه املاک','Compare properties')
  if(items.length<2)return <Frame title={title}><p className="muted">{t('برای مقایسه به دو ملک در دسترس نیاز دارید.','At least two available listings are needed.')}</p></Frame>
  const choose=(ids:number[])=>updatePanel({choices:ids})
  const ids=items.map(e=>e.id)
  const number=(v:number)=>fmt(v,lang,true)
  // Keep enough precision for the differences filter to distinguish close prices.
  const costs=(n:number)=>n%(n>=1e9?1e6:1000)===0?money(n,lang):number(n)
  const rows:{key:string;values:string[];highlight:boolean}[]=[]
  function row(key:string,read:(e:Estate)=>string,highlight=false){
    const values=items.map(read)
    if(values.some(Boolean)&&(!diff||new Set(values).size>1))rows.push({key,values,highlight})
  }
  row(t('معامله','Deal'),e=>label(catalog.deals,e.deal,lang))
  row(t('محدوده','Location'),e=>areaName(placeFrom(e,catalog),catalog,lang))
  row(t('قیمت کل','Sale price'),e=>e.deal!=='rent'?costs(e.price):'',true)
  row(t('قیمت هر متر','Price / m²'),e=>e.deal!=='rent'&&e.area?number(Math.round(e.price/e.area)):'',true)
  row(t('ودیعه','Deposit'),e=>e.deal==='rent'?costs(e.price):'',true)
  row(t('اجاره ماهانه','Monthly rent'),e=>e.deal==='rent'?e.monthly?costs(e.monthly):t('رهن کامل','No rent'):'',true)
  row(t('مساحت','Size'),e=>number(e.area)+t(' متر مربع',' m²'))
  row(t('نوع ملک','Type'),e=>label(catalog.kinds,e.kind,lang))
  row(t('تعداد خواب','Bedrooms'),e=>e.rooms?number(e.rooms):'')
  row(t('طبقه','Floor'),e=>e.floor?number(e.floor):'')
  row(t('سال ساخت','Built (SH)'),e=>e.year?fmt(e.year,lang):'')
  for(const f of catalog.features)if(items.some(e=>e.features.includes(f.id)))row(f[lang],e=>e.features.includes(f.id)?t('دارد','Listed'):t('ذکر نشده','Not listed'))
  const codes=ids.map(id=>fmt(displayCode(id),lang)).join(t('، ',', '))
  const draft=t(`برای مقایسه گزینه‌های مشابه ملک‌های کد ${codes} راهنمایی می‌خواهم.`,`Please advise me on options similar to properties ${codes}.`)
  return <Frame title={title} wide className="compare-dialog">
    <div className="compare-tools">
      <label className="check-field"><input type="checkbox" checked={diff} onChange={e=>showDiff(e.target.checked)}/>{t('فقط تفاوت‌ها','Differences only')}</label>
      {saved.length>1&&<label className="check-field"><input type="checkbox" checked={savedOnly} onChange={e=>updatePanel({source:e.target.checked?'saved':'all',choices:e.target.checked?saved.slice(0,2).map(v=>v.id):ids})}/>{t('فقط ذخیره‌شده‌ها','Saved only')}</label>}
      {options.length>2&&<button className="text-link small" onClick={()=>choose(items.length===3?ids.slice(0,2):[...ids,remaining[0].id])}>{items.length===3?<><Minus size={16}/>{t('حذف ملک سوم','Remove third')}</>:<><Plus size={16}/>{t('افزودن ملک سوم','Add third property')}</>}</button>}
    </div>
    <div className="comparison-wrap" tabIndex={0} role="region" aria-label={title}>
      <table className="comparison" data-columns={items.length}>
        <thead><tr><th scope="col">{t('مشخصات','Details')}<small>{t('مبالغ به تومان','Prices in toman')}</small></th>{items.map((item,i)=><th scope="col" key={i}>
          <button className="compare-home" onClick={()=>open({view:'estate',id:item.id,source:'compare'})}><img src={item.photos[0]} alt=""/><span>{titleOf(item,lang)}</span></button>
          <label className="switch-home">{t('تغییر ملک','Change')}<ChevronDown size={14}/><select value={item.id} aria-label={t(`انتخاب ملک ${number(i+1)}`,`Choose property ${i+1}`)} onChange={e=>choose(ids.map((id,j)=>i===j?Number(e.target.value):id))}>{options.map(e=><option key={e.id} value={e.id} disabled={e!==item&&items.includes(e)}>{titleOf(e,lang)} · {label(catalog.deals,e.deal,lang)} · {fmt(displayCode(e.id),lang)}</option>)}</select></label>
        </th>)}</tr></thead>
        <tbody>{rows.map(r=><tr key={r.key} className={r.highlight?'compare-money':undefined}><th scope="row">{r.key}</th>{r.values.map((v,i)=><td key={i}>{v||'—'}</td>)}</tr>)}</tbody>
      </table>
    </div>
    {!rows.length&&<p className="hint">{t('تفاوتی در مشخصات درج‌شده وجود ندارد.','No differences in the listed details.')}</p>}
    {items.some(e=>e.is_sample)&&<small className="comparison-note">{t('این فایل‌ها نمونه‌اند و برای معامله عرضه نشده‌اند.','These examples are not available for sale or rent.')}</small>}
    <button className="btn primary w-full" onClick={()=>open({view:'request',code:'advice',draft})}><MessageCircle size={17}/>{t('مشاوره درباره این گزینه‌ها','Discuss these options')}</button>
  </Frame>
}
