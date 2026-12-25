import supabase from '../api/db-client.js';
import { checked, clean, ensure } from './security.js';
import { digest, readEstate, readLead } from './records.js';
import { addressKey, displayCode, mobile, ticketCode, validAddress, validMobile, validPart, words } from '../shared/intake.js';
import { includesBankDetails } from '../shared/sensitive.js';

export function contact(input, previous){
  const legacy=words(input.name??previous?.name).split(' ');
  const firstName=words(input.firstName??(input.name===undefined&&previous?.firstName||legacy[0]));
  const lastName=words(input.lastName??(input.name===undefined&&previous?.lastName||legacy.slice(1).join(' ')));
  const phone=input.phone??previous?.phone;
  ensure(validPart(firstName)&&validPart(lastName)&&validMobile(phone));
  return {firstName,lastName,name:firstName+' '+lastName,phone:mobile(phone)};
}
export function address(value){
  ensure(validAddress(value)&&!includesBankDetails(value));
  return words(clean(value,300));
}
export function offerFields(offer,catalog){
  ensure(offer && catalog.deals.some(d=>d.id===offer.deal)&&catalog.kinds.some(k=>k.id===offer.kind));
  const {deal,kind,area,price,monthly,rooms}=offer;
  ensure(Number.isSafeInteger(area)&&area>0&&area<=10000000);
  ensure(Number.isSafeInteger(price)&&price>=0&&price<=900000000000000);
  ensure(Number.isSafeInteger(monthly)&&monthly>=0&&monthly<=1000000000000);
  ensure(Number.isInteger(rooms)&&rooms>=0&&rooms<=100);
  const extra={};
  for(const [key,max] of [['title',125],['about',2400]]){
    if(offer[key]===undefined)continue;
    ensure(typeof offer[key]==='string'&&offer[key].length<=max&&!includesBankDetails(offer[key]));
    extra[key]=clean(offer[key],max);
  }
  if(kind!=='land'){
    for(const [key,min,max] of [['year',0,1600],['floor',-2,11]]){
      if(offer[key]===undefined)continue;
      ensure(Number.isInteger(offer[key])&&offer[key]>=min&&offer[key]<=max);
      extra[key]=offer[key];
    }
    if(offer.features!==undefined){
      ensure(Array.isArray(offer.features)&&offer.features.length<=catalog.features.length&&offer.features.every(id=>catalog.features.some(f=>f.id===id)));
      extra.features=[...new Set(offer.features)];
    }
  }
  return {...extra,deal,kind,area,price,monthly:deal==='rent'?monthly:0,rooms:kind==='land'?0:rooms};
}

// All signals are blind indexes. A single multi-row insert makes competing
// intake submissions conflict even on different application instances.
const codeKey=code=>digest('intake:code',code);
function keys(type,item){
  if(!item||item.is_sample||item.source_id)return [];
  const file=type==='estate';
  const claims=[codeKey(file?displayCode(item.id):ticketCode(item.id))];
  if(file||item.reason==='sale'){
    claims.push(digest('intake:seller',item.phone),digest('intake:address',addressKey(item.address)));
    if(!file)claims.push(codeKey(displayCode(item.file_id)));
  }else{
    const category=item.buyer||item.reason==='property'?'buyer':item.reason==='visit'?'visit:'+(item.estate_id||''):item.reason;
    claims.push(digest('intake:'+category,item.phone));
  }
  return claims;
}
export async function registeredWrite(type,previous,next,write){
  const before=keys(type,previous),after=keys(type,next);
  const add=after.filter(k=>!before.includes(k)),drop=before.filter(k=>!after.includes(k));
  const source_id=(previous||next).id;
  const release=async signals=>{
    if(signals.length)checked(await supabase.from('intake_registry').delete().eq('source',type).eq('source_id',source_id).in('fingerprint',signals));
  };
  if(add.length){
    const result=await supabase.from('intake_registry').insert(add.sort().map(fingerprint=>({fingerprint,source:type,source_id}))).select('fingerprint');
    // No matches, record identifiers or contact details are exposed to submitters.
    ensure(result.error?.code!=='23505',422);
    checked(result);
  }
  let saved;
  try{saved=await write();ensure(saved,409)}catch(err){
    // A lost network response might mask a committed write. In that case
    // retain the claim rather than allow another copy of an existing record.
    if(err.httpStatus||/^\d{5}$/.test(err.code||''))await release(add);
    throw err;
  }
  await release(drop);
  return saved;
}
export async function sellerIntake(id,actor){
  ensure(Number.isSafeInteger(id));
  const lead=readLead(checked(await supabase.from('inquiries').select('*').eq('id',id).maybeSingle()));
  ensure(lead?.file_id&&lead.reason==='sale'&&(actor.role==='manager'||lead.assignee===actor.uid),403);
  return lead;
}

// Revisions are included in the same authenticated ciphertext and version
// update as the customer data. The client cannot supply history or authors.
function snapshot(record){
  if(!record)return {};
  const result={};
  for(const key of ['name','phone','address','reason','message','channel','stage','assignee','next_at','saleValue','areas','estate_id','file_id','title','title_en','about','about_en','state','featured','area','kind','deal','price','monthly','rooms','floor','year','features']){
    if(record[key]!=null&&record[key]!==''&&!(key==='saleValue'&&!record[key]))result[key]=record[key];
  }
  if(record.district)result.areas=[{district:record.district,region:record.region,locality:record.locality}];
  const details=record.buyer||record.interest||record.offer;
  if(details)for(const [key,value] of Object.entries(details)){
    if(key!=='districts'&&value!==''&&value!=null&&(!Array.isArray(value)||value.length))result[key]=value;
  }
  if(record.photos)result.photos=record.photos.length;
  return result;
}
export function logRevision(next,previous,actor,note=''){
  const before=snapshot(previous),after=snapshot(next);
  const changes=[];
  for(const key of new Set([...Object.keys(before),...Object.keys(after)])){
    if(JSON.stringify(before[key])!==JSON.stringify(after[key]))changes.push({key,from:before[key],to:after[key]});
  }
  if(previous?.photos&&previous.photos.length===next.photos.length&&JSON.stringify(previous.photos)!==JSON.stringify(next.photos))changes.push({key:'photoChange'});
  const entry={date:next.updated_at,actor:actor?.member?.name||'',role:actor?.role||'customer',version:next.version,changes,note};
  next.audit=[entry,...(previous?.audit||[])];
  return next;
}
export function inventoryView(item){
  const {audit,...rest}=item;
  return rest;
}

// A code is a reference, not an authorization credential. The caller only
// receives the allowlisted card unless they already own the record.
export async function resolveCode(code,actor){
  ensure(typeof code==='string'&&/^\d{4,10}$/.test(code));
  const index=checked(await supabase.from('intake_registry').select('source,source_id').eq('fingerprint',codeKey(code)).maybeSingle());
  const fileId=Number(code)-3000;
  const estate=async id=>readEstate(checked(await supabase.from('estates').select('*').eq('id',id).maybeSingle()));
  let item,kind,lead;
  if(index?.source==='inquiry'){
    lead=readLead(checked(await supabase.from('inquiries').select('*').eq('id',index.source_id).maybeSingle()));
    ensure(lead,404);
    if(ticketCode(lead.id)===code){kind='request';item=lead}
    else{
      ensure(lead.file_id===fileId,404);
      const listing=await estate(fileId);
      if(listing){ensure(listing.source_id===lead.id,404);kind='file';item=listing}
      else{kind='offer';item=lead}
    }
  }else{
    item=await estate(fileId);
    ensure(item&&displayCode(item.id)===code,404);
    kind='file';
  }
  const owner=kind==='file'?item.created_by:item.assignee;
  const permitted=actor.role==='manager'||owner===actor.uid;
  const canRequest=actor.role==='advisor'&&(permitted||lead?.assignee===actor.uid||(kind==='file'&&item.state==='public'));
  const stamp=digest('release-source',[kind,item.id,item.created_at,item.version,code].join(':'));
  return {kind,item,permitted,canRequest,stamp,code,lead};
}
