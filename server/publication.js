import supabase from '../api/db-client.js';
import { digest, pack, unpack } from './records.js';
import { checked, ensure, readCatalog } from './security.js';

export const destinations=['telegram','bale'];
export const releaseId=(code,channel)=>digest('release',code+':'+channel);
export function sealRelease(data){
  const {id,version,author,updated_at}=data;
  return {id,version,author,updated_at,envelope:pack('release:'+id+':'+version,data)};
}
export function readRelease(row){
  if(!row)return null;
  const data=unpack('release:'+row.id+':'+row.version,row.envelope);
  return data&&data.author===row.author&&data.id===row.id&&data.version===row.version?data:null;
}
export function queueView(data){
  const {stamp,log,...view}=data;
  return view;
}
export async function getRelease(id){
  ensure(typeof id==='string'&&/^[0-9a-f]{64}$/.test(id));
  return readRelease(checked(await supabase.from('publication_queue').select('*').eq('id',id).maybeSingle()));
}
export async function releaseLog(code){
  const rows=checked(await supabase.from('publication_queue').select('*').in('id',destinations.map(channel=>releaseId(code,channel))));
  return rows.flatMap(row=>readRelease(row)?.log||[]);
}
// Only fixed catalog vocabulary, amounts and a reference may cross the
// channel boundary. Never include a title, address, name, contact, free-text
// neighbourhood, document, image URL or customer-supplied message.
export async function safeCaption(source){
  const c=await readCatalog(['office','kinds','deals','districts','features','reasons']);
  const {kind,item,code}=source;
  const file=kind!=='request',brief=kind==='file'?item:item.buyer||item.offer||item.interest;
  const label=(list,id)=>list.find(v=>v.id===id)?.fa||'';
  const num=n=>Number(n).toLocaleString('fa-IR');
  const range=(a,b,unit)=>a||b?`${a?'از '+num(a):''}${a&&b?' ':''}${b?'تا '+num(b):''} ${unit}`:'';
  const title=file?'فایل ملک':item.buyer?'درخواست خرید':item.interest?'درخواست اجاره':label(c.reasons,item.reason);
  const lines=['۳پایه | '+title,(file?'کد ملک: ':'کد درخواست: ')+code];
  if(item.is_sample)lines.push('نمونه آموزشی • قابل معامله نیست');
  if(brief){
    const place=kind==='file'?[item]:(item.areas||[]);
    const zones=place.map(p=>(p.district!=='other'&&label(c.districts,p.district))||label(c.regions,p.region)).filter(Boolean);
    lines.push([label(c.kinds,brief.kind),file&&brief.deal==='buy'?'فروش':label(c.deals,brief.deal),c.office.city.fa,...new Set(zones.slice(0,3))].filter(Boolean).join(' · '));
    lines.push([brief.area?num(brief.area)+' متر مربع':range(brief.minArea,brief.maxArea,'متر مربع'),brief.rooms?num(brief.rooms)+(file?' خواب':' خواب به بالا'):''].filter(Boolean).join(' · '));
    if(brief.price)lines.push((brief.deal==='rent'?'ودیعه: ':'قیمت: ')+num(brief.price)+' تومان');
    if(brief.monthly)lines.push('اجاره ماهانه: '+num(brief.monthly)+' تومان');
    if(brief.minPrice||brief.maxPrice)lines.push((brief.deal==='rent'?'ودیعه: ':'بودجه: ')+range(brief.minPrice,brief.maxPrice,'تومان'));
    if(brief.features?.length)lines.push(brief.features.map(f=>label(c.features,f)).filter(Boolean).join('، '));
  }
  lines.push('برای پیگیری، همین کد را به مشاور ۳پایه اعلام کنید.');
  return lines.filter(Boolean).join('\n');
}
