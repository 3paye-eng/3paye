import { displayCode, fmt, label, money, type Catalog, type Estate, type Lang, type T } from './types'

export function getPicture(url:string){
  return new Promise<HTMLImageElement>((yes,no)=>{
    const image=new Image();image.crossOrigin='anonymous';image.onload=()=>yes(image);image.onerror=no;image.src=url
  })
}
interface Design {e:Estate;c:Catalog;lang:Lang;t:T;price:boolean;theme:Catalog['studio']['themes'][number];format:Catalog['studio']['formats'][number];photo:number;images:HTMLImageElement[]}
// Only catalog values and public numeric facts are drawn. In particular, even
// listing titles, descriptions and manually entered locality names are omitted.
export function drawDesign(canvas:HTMLCanvasElement,{e,c,lang,t,price,theme,format,photo,images}:Design,time:number){
  const ctx=canvas.getContext('2d')!,{width:w,height:h}=canvas
  const rtl=lang==='fa',portrait=h>w*1.5,isReel=format.id==='reel'
  const pad=74,edge=rtl?w-pad:pad
  function rect(x:number,y:number,width:number,height:number,color:string,r=0){ctx.beginPath();ctx.roundRect(x,y,width,height,r);ctx.fillStyle=color;ctx.fill()}
  function text(s:string,x:number,y:number,size:number,weight:number,color:string,align:CanvasTextAlign=rtl?'right':'left',max=w-2*pad,latin=false){
    ctx.direction=latin||!rtl?'ltr':'rtl';ctx.textAlign=align;ctx.fillStyle=color;ctx.textBaseline='middle'
    ctx.font=`${weight} ${size}px "${latin?'Manrope Variable':'Vazirmatn Variable'}",sans-serif`
    ctx.fillText(s,x,y,max)
  }
  const top=portrait?172:76,base=h-(portrait?625:420),imageHeight=base+72
  rect(0,0,w,h,theme.surface)
  function picture(index:number,z:number){
    const image=images[(photo+index)%images.length]
    const scale=Math.max(w/image.naturalWidth,imageHeight/image.naturalHeight)*(1+z*.105)
    const width=image.naturalWidth*scale,height=image.naturalHeight*scale
    ctx.drawImage(image,(w-width)/2,(imageHeight-height)/2,width,height)
  }
  const cycle=isReel?time*Math.min(images.length,4):0
  const slide=Math.floor(cycle),p=cycle-slide
  picture(slide,p)
  if(slide&&p<.2){ctx.globalAlpha=1-p*5;picture(slide-1,1);ctx.globalAlpha=1}
  const shade=ctx.createLinearGradient(0,0,0,imageHeight);shade.addColorStop(0,'#061934b8');shade.addColorStop(.4,'#15274200');shade.addColorStop(1,'#061a3840');ctx.fillStyle=shade;ctx.fillRect(0,0,w,imageHeight)
  text('3',pad,top,64,850,theme.accent,'left',90,true);text('PAYE',pad+40,top,64,850,'white','left',185,true)
  const deal=e.deal==='buy'?t('فروش','For sale'):label(c.deals,e.deal,lang)
  rect(w-320,top-43,246,82,theme.accent,41);text(deal,w-197,top,39,800,'#102544','center',215)
  if(e.is_sample){rect(pad,top+51,235,52,'#0b2036b8',16);text(t('ملک نمونه','Sample'),pad+117,top+78,28,600,'#fff','center',213)}
  rect(0,base,w,h-base,theme.surface)
  rect(rtl?w-pad-155:pad,base,155,11,theme.accent)
  const y=base+(portrait?99:78)
  const district=e.district==='other'?'':label(c.districts,e.district,lang)
  const area=fmt(e.area,lang,true)+t(' متری',' m²')
  const first=[label(c.kinds,e.kind,lang),area].join(' ')
  const meta=[district||c.office.city[lang],e.rooms?fmt(e.rooms,lang)+t(' خواب',' beds'):'',...e.features.slice(0,2).map(id=>label(c.features,id,lang))].filter(Boolean).join('  ·  ')
  text(first,edge,y,portrait?81:68,850,theme.ink)
  text(meta,edge,y+(portrait?103:82),portrait?43:40,500,theme.ink)
  rect(pad,y+(portrait?177:140),w-2*pad,2,theme.ink+'42')
  const amount=price?(e.deal==='rent'?t('ودیعه ','Deposit '):'')+money(e.price,lang)+t(' تومان',' toman')+(e.monthly?t('  ·  اجاره ','  ·  Rent ')+money(e.monthly,lang):''):t('مشاوره با کد ملک','Ask for this property by code')
  text(amount,edge,y+(portrait?251:199),portrait?58:50,800,theme.ink)
  const codeY=y+(portrait?365:282)
  rect(rtl?w-pad-420:pad,codeY-42,420,80,theme.accent,19)
  text(t('کد ملک  ','Listing  ')+fmt(displayCode(e.id),lang),rtl?w-pad-210:pad+210,codeY,41,800,'#102544','center',378)
  text(c.office.domain,rtl?pad:w-pad,codeY,35,650,theme.ink,rtl?'left':'right',425,true)
}

export function exportMovie(canvas:HTMLCanvasElement,draw:(t:number)=>void,report:(v:number)=>void,signal:AbortSignal){
  return new Promise<Blob>((resolve,reject)=>{
    if(typeof MediaRecorder==='undefined'||!canvas.captureStream)return reject(new Error('unsupported'))
    const mimeType=['video/mp4;codecs=avc1.420028','video/mp4','video/webm;codecs=vp9','video/webm'].find(x=>MediaRecorder.isTypeSupported(x))
    if(!mimeType)return reject(new Error('unsupported'))
    const stream=canvas.captureStream(25)
    let recorder:MediaRecorder
    try{recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:6500000})}catch(err){stream.getTracks().forEach(t=>t.stop());return reject(err)}
    const chunks:Blob[]=[]
    let frame=0
    const cleanup=()=>{cancelAnimationFrame(frame);stream.getTracks().forEach(track=>track.stop());signal.removeEventListener('abort',stop)}
    const stop=()=>{cancelAnimationFrame(frame);if(recorder.state!=='inactive')recorder.stop()}
    recorder.ondataavailable=event=>{if(event.data.size)chunks.push(event.data)}
    recorder.onerror=()=>{cleanup();reject(new Error('render'))}
    recorder.onstop=()=>{cleanup();resolve(new Blob(chunks,{type:mimeType.split(';')[0]}))}
    signal.addEventListener('abort',stop,{once:true})
    try{recorder.start()}catch(e){cleanup();return reject(e)}
    const start=performance.now()
    function tick(now:number){
      const fraction=Math.max(0,(now-start)/8000)
      if(fraction>=1||signal.aborted)return stop()
      draw(fraction);report(fraction);frame=requestAnimationFrame(tick)
    }
    frame=requestAnimationFrame(tick)
  })
}
