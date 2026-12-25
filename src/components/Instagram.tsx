import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, Clapperboard, Download, Image as Picture, Images, Play, Square, ShieldCheck } from 'lucide-react'
import { useOffice } from '../contexts/office-context'
import { displayCode, fmt, label, type Estate } from '../lib/types'
import { drawDesign, exportMovie, getPicture } from '../lib/artboard'
import { ErrorLine, Loading, Spin } from './Common'
import { Reference } from './IntakeFields'

export default function Instagram(){
  const {t,catalog:c,lang,stock,estates}=useOffice()
  const listings=Array.from(new Map([...estates,...stock].map(e=>[e.id,e])).values()).filter(e=>e.state!=='archived'&&e.photos.length)
  const [id,pick]=useState<number>()
  const e=listings.find(x=>x.id===id)||listings[0]
  if(!e)return <p className="hint">{t('برای شروع یک فایل دارای عکس ثبت کنید.','Start by adding a listing with photos.')}</p>
  return <Composer key={e.id} listing={e} choose={<label className="field">{t('انتخاب فایل با کد','Choose listing code')}<select value={e.id} onChange={ev=>pick(Number(ev.target.value))}>{listings.map(v=><option value={v.id} key={v.id}>{fmt(displayCode(v.id),lang)} · {label(c.kinds,v.kind,lang)} · {label(c.districts,v.district,lang)||c.office.city[lang]}{v.is_sample?t(' · نمونه',' · Sample'):''}</option>)}</select></label>}/>
}
function Composer({listing:e,choose}:{listing:Estate;choose:React.ReactNode}){
  const {t,catalog:c,lang}=useOffice()
  const {formats,themes}=c.studio
  const [format,select]=useState(formats[0]),[theme,style]=useState(themes[0])
  const [price,showPrice]=useState(true),[checked,review]=useState(false),[photo,pick]=useState(0)
  const [playing,play]=useState(false),[loaded,ready]=useState(false),[err,fail]=useState(''),[progress,status]=useState(-1)
  const [file,set]=useState<{url:string;name:string}>()
  const canvas=useRef<HTMLCanvasElement>(null),pictures=useRef<HTMLImageElement[]>([]),cancel=useRef<AbortController|null>(null)
  const reel=format.id==='reel',working=progress>=0
  const urls=e.photos.join('\n')
  const paint=useCallback((time=0)=>{if(canvas.current&&pictures.current.length)drawDesign(canvas.current,{e,c,lang,t,price,theme,photo,format,images:pictures.current},time)},[e,c,lang,t,price,theme,photo,format])
  // Photo set or language changed: drop the loaded pictures before the new ones arrive.
  const loadKey=`${lang}:${urls}`
  const [seenLoad,setSeenLoad]=useState(loadKey)
  if(seenLoad!==loadKey){setSeenLoad(loadKey);ready(false);fail('')}
  // Design options changed: discard any rendered export.
  const designKey=`${format.id}:${theme.id}:${photo}:${price?1:0}:${lang}:${e.id}:${e.version}`
  const [seenDesign,setSeenDesign]=useState(designKey)
  if(seenDesign!==designKey){setSeenDesign(designKey);set(undefined);play(false);review(false)}
  useEffect(()=>{
    let live=true
    pictures.current=[]
    Promise.all([document.fonts.ready,Promise.all(urls.split('\n').map(getPicture))]).then(([,images])=>{
      if(live){pictures.current=images;ready(true)}
    }).catch(()=>{if(live)fail(t('عکس بارگیری نشد. فهرست فایل‌ها را به‌روز کنید.','Could not load the photos. Refresh your inventory.'))})
    return ()=>{live=false;cancel.current?.abort()}
  },[urls,t])
  useEffect(()=>()=>{if(file)URL.revokeObjectURL(file.url)},[file])
  useEffect(()=>{
    if(!loaded||working)return
    if(!playing||!reel){paint();return}
    let frame=0
    const start=performance.now()
    const loop=(now:number)=>{paint((now-start)%8000/8000);frame=requestAnimationFrame(loop)}
    frame=requestAnimationFrame(loop)
    return ()=>cancelAnimationFrame(frame)
  },[loaded,playing,reel,working,paint])
  async function create(){
    if(!canvas.current||!loaded||working)return
    const signal=new AbortController();cancel.current=signal
    status(0);play(false);fail('');set(undefined)
    try{
      const el=canvas.current;paint()
      const blob=reel?await exportMovie(el,paint,status,signal.signal):await new Promise<Blob|null>(resolve=>el.toBlob(resolve,'image/png'))
      if(!blob?.size)throw new Error('export')
      if(signal.signal.aborted)return
      const name=`3PAYE-${displayCode(e.id)}-${format.id}.${reel?blob.type.includes('mp4')?'mp4':'webm':'png'}`
      const url=URL.createObjectURL(blob);set({url,name})
      const a=document.createElement('a');a.href=url;a.download=name;a.click()
    }catch(error){if(!signal.signal.aborted)fail((error as Error).message==='unsupported'?t('برای خروجی ویدیو از مرورگری با پشتیبانی ضبط ویدیو استفاده کنید.','Use a browser with video recording support for Reels.'):t('ساخت خروجی انجام نشد. دوباره تلاش کنید.','Could not render the file. Please retry.'))}finally{status(-1)}
  }
  return <div className="ig-layout">
    <fieldset className="ig-settings" disabled={working}>
      {choose}
      <div className="format-row">{formats.map(f=><button key={f.id} aria-pressed={f.id===format.id} onClick={()=>select(f)}>{f.id==='reel'?<Clapperboard/>:f.id==='story'?<Images/>:<Picture/>}{f[lang]}<small dir="ltr">{f.width} × {f.height}</small></button>)}</div>
      <div><strong>{reel?t('تصویر آغازین ریلز','Reel cover'):t('انتخاب تصویر','Photo')}</strong><div className="ig-photos">{e.photos.map((url,i)=><button aria-label={t('تصویر ','Photo ')+fmt(i+1,lang)} aria-pressed={i===photo} key={i} onClick={()=>pick(i)}><img src={url} alt=""/>{i===photo&&<Check size={16}/>}</button>)}</div></div>
      <div><strong>{t('طرح گرافیکی','Design')}</strong><div className="ig-themes">{themes.map(v=><button key={v.id} onClick={()=>style(v)} aria-pressed={theme.id===v.id}><i style={{background:v.surface,borderColor:v.accent}}/>{v[lang]}</button>)}</div></div>
      <label className="check-field"><input type="checkbox" checked={price} onChange={ev=>showPrice(ev.target.checked)}/>{t('قیمت را نشان بده','Include price')}</label>
      <div className="private-caption"><ShieldCheck size={17}/>{t('نام، نشانی دقیق و تماس در طرح وارد نمی‌شوند. عکس‌ها را از نظر چهره، پلاک و نوشته بررسی کنید.','Names, exact addresses and contacts are omitted. Review photos for faces, plates and private text.')}</div>
      {!e.is_sample&&<label className="check-field"><input type="checkbox" checked={checked} onChange={ev=>review(ev.target.checked)}/>{t('مجوز معرفی را دارم و تصاویر فاقد اطلاعات شخصی هستند.','I have permission and checked all photos for private information.')}</label>}
      {reel&&<small className="muted">{t('ویدیوی ۸ ثانیه‌ای با حرکت تصاویر؛ MP4 یا در صورت محدودیت مرورگر WebM.','8-second animated video. MP4, or WebM if required by your browser.')}</small>}
      <button className="btn primary" disabled={!loaded||working||(!e.is_sample&&!checked)} onClick={()=>void create()}>{working?<><Spin/>{fmt(Math.round(100*progress),lang)}٪</>:<><Download size={17}/>{t('ساخت و دانلود ','Create and download ')}{format[lang]}</>}</button>
      {file&&<a className="text-link small" href={file.url} download={file.name}><Download size={15}/>{file.name}</a>}
      <ErrorLine text={err}/>
    </fieldset>
    <div className="ig-preview"><div className="spread"><b>{t('پیش‌نمایش','Preview')}</b><Reference file code={displayCode(e.id)}/></div>
      {!loaded&&!err&&<Loading/>}<canvas className={loaded?'':'hidden'} width={format.width} height={format.height} ref={canvas} aria-label={t('پیش‌نمایش طرح','Graphic preview')}/>
      {reel&&loaded&&<button className="text-link small" onClick={()=>working?cancel.current?.abort():play(!playing)}>{playing||working?<Square size={15}/>:<Play size={16}/>}{working?t('توقف ساخت','Cancel render'):playing?t('توقف پیش‌نمایش','Stop preview'):t('پخش ریلز','Play Reel')}</button>}
    </div>
  </div>
}
