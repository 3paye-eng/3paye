import { createHash, createHmac, createCipheriv, createDecipheriv, hkdfSync, randomBytes, randomInt } from 'node:crypto';
import supabase from '../api/db-client.js';

// Public editorial content is pinned to the reviewed database revisions. This
// prevents changes to destinations, phone numbers or office identity outside
// the application from silently appearing on the site.
const directory = {
  buyer_options: 'OPGcT3H1b7CZ0WWbk7svBpVLs9Vkgor1Wl7NhHgamUI',
  channel_links: 'UYr5av9WtgpGgADA0F7lqjwp-gr2XxAdacL0TCB0aS4',
  channels: 'uYJKHy211Rb84gDLyIbi6xEohhBtMi1ju-1NjzcpIRY',
  deals: '60ZiZL8N8UAukhXMcV-eauvMeadfu4oVxG5ViOQNqrw',
  districts: 'H_YvyPBTYoQdmJmB3Eo72b7zWFm9kfizyVCT-Wval6Y',
  features: 'Zy8oMwMLmjFEC3JUdxBCmRc9vZKC3mLmpZMjrokFjhI',
  kinds: 'MBRALLvF2N2Y48kzu-PFKuWwF430f3wxT3NV6zjCXKQ',
  manager_queries: 'YJFU6vKM85OgeWnQ2mLtQIJaXh8lrLgozbKtBDRfCnE',
  office: 'Nbj4HeeAul-1U-OF1kHuD89H0p9JDmTGmOMz1cJj14g',
  people: 'ryZnXOiVtOX5Uu57-j-nVaq4kEkOJMOv3YQJnbmtUnw',
  reasons: 'iMINeJETHaUw91F19C2KB2WMksKZ192lTgPaj8clC6s',
  scenes: 'QF7LhzKQ-hPkLN0Jxe32SlDoOjZiJ8Q7qkmwGjJQhYE',
  service_paths: 'srjvJamZF7ySSj73O4fTGnUfedDTCNPAJ2aXj0fsjXg',
  services: 'BprkLjm-YB6-fT_9q9Ac45rktQBzHzlQ78GJ0ecNm30',
  stages: 'qYW_t58-5TA2P2nbKPQ-nugeij8C6tQPW6JQO9kwkn4',
  studio: 'Vtdqb2v5tE-16Nm7dHjhO-7oLdkQjdZ2x33Ab9dI5fs',
  tabriz: 'm0zvqUfndM3pwCm60ObJeXDUK6nRWt6hYe6xdILl-8c',
  tabriz_local_names: 'sjwox30UtK0245tgc6G7LGPW6MYkkQ7QiWD2miQMGY0',
  topics: 'i6tNvxPZ98mw_1Zt1fjwyV-EGPNIwC--BAvRPZOfWzk'
};
const templates = {
  1:'7Z3P-22JBOc7ib6HVMafVIiEyvdn7BFyJ1nUUUCu6K8',
  2:'hei8uyXDEqiO4z1fKOnV0GujloyBeOpZZGopsGKLfdY',
  3:'dBOGGCyfxVAL0CdXzynk37HndY-inub6R7oqszJPQOw',
  4:'NaPvNh6t76eEGYKoD-gx4SbQXCN8XhkEOS3k-GxvrW8',
  5:'MawuxczVVmkEhM8MtBRWWHbSHCxlNS95P85_omJ-3iI',
  6:'bY4JQsNNhY8HM0i_TDcuaDCrpbEVmMnZovscW9LmAes',
  7:'Mld5LK-G41zUYxQ0n4JCLAeZsoNicEgZqaih9ykaJTs',
  8:'0Tc4ApWpxCL6Uxfn0yGXzj9Puvgofr-iGZ2yLHRgpRM',
  9:'vFskSqOWiMPcBF0NU9EMFXg8Mrku-X0xU80IBJHVGmQ'
};
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
const fingerprint=v=>createHash('sha256').update(JSON.stringify(canonical(v))).digest('base64url');
export function trustedDirectory(rows, keys=Object.keys(directory)) {
  const entries = rows.filter(r=>Object.hasOwn(directory,r.key)&&directory[r.key]===fingerprint(r));
  if(!keys.every(key=>entries.some(r=>r.key===key)))throw new Error('Unrecognised directory revision');
  const catalog=Object.fromEntries(entries.map(r=>[r.key,r.payload]));
  if(catalog.tabriz){
    // Keep existing property IDs and popular shortcuts stable when expanding the directory.
    const places=new Map(catalog.districts.map(d=>[d.id,d]));
    const add=(items,region='')=>{
      for(const [slug,fa,en,aliases] of items){
        const id=slug.replace(/\s/g,'');
        places.set(id,{...places.get(id),id,fa,en,region,aliases});
      }
    };
    catalog.regions=catalog.tabriz.regions.map(({places,...r})=>{add(places,r.id);return r});
    add(catalog.tabriz.additional);
    add(catalog.tabriz_local_names);
    catalog.districts=Array.from(places.values());
    delete catalog.tabriz;
    delete catalog.tabriz_local_names;
  }
  return catalog;
}

// Encrypt private fields before crossing the database boundary. Independent
// subkeys for authenticated records and deterministic, non-reversible indexes.
function keyFor(use) {
  return hkdfSync('sha256',process.env.SUPABASE_SERVICE_ROLE_KEY,'3paye.v1',use,32);
}
export const digest=(purpose,text)=>createHmac('sha256',keyFor('index')).update(purpose+'\0'+text).digest('hex');
export const newReference=()=>randomInt(1100000,998000000);
export function pack(purpose,payload){
  const nonce=randomBytes(12);
  const cipher=createCipheriv('aes-256-gcm',keyFor('records'),nonce);
  cipher.setAAD(Buffer.from(purpose));
  const bytes=Buffer.concat([cipher.update(JSON.stringify(payload),'utf8'),cipher.final()]);
  return 'v1.'+Buffer.concat([nonce,cipher.getAuthTag(),bytes]).toString('base64url');
}
export function unpack(purpose,value){
  if(typeof value!=='string'||!value.startsWith('v1.')||value.length>2500000)return null;
  try{
    const bytes=Buffer.from(value.slice(3),'base64url');
    const decipher=createDecipheriv('aes-256-gcm',keyFor('records'),bytes.subarray(0,12));
    decipher.setAAD(Buffer.from(purpose));decipher.setAuthTag(bytes.subarray(12,28));
    return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)),decipher.final()]).toString('utf8'));
  }catch{return null}
}
export function sealMember(person){
  return {user_id:person.user_id,permission:person.permission,name:pack('member:'+person.user_id,person),email:digest('member-email',person.email)};
}
export function readMember(row){
  if(!row)return null;
  const member=unpack('member:'+row.user_id,row.name);
  return member&&member.user_id===row.user_id&&member.permission===row.permission?member:null;
}
export function publicMember(person){
  return {user_id:person.user_id,name:person.name,email:person.email,permission:person.permission};
}
export function sealLead(record){
  const {id,version,user_id,visitor,assignee,rate_key,created_at,updated_at}=record;
  return {id,version,user_id,visitor,assignee,rate_key,created_at,updated_at,
    message:pack('inquiry:'+id,record),name:digest('record',id),phone:digest('mobile',record.phone),
    reason:digest('reason',record.reason),stage:digest('stage',record.stage),channel:digest('channel',record.channel),
    estate_id:null,history:[],next_at:null};
}
export function readLead(row){
  if(!row)return null;
  const lead=unpack('inquiry:'+row.id,row.message);
  if(!lead||lead.id!==row.id||lead.version!==row.version||lead.assignee!==row.assignee||lead.user_id!==row.user_id||lead.visitor!==row.visitor)return null;
  return lead;
}
export function receipt(item){
  const {id,reason,estate_id,stage,created_at,file_id}=item;
  return {id,reason,estate_id,stage,created_at,file_id};
}
export function staffView(item){
  const {user_id,visitor,rate_key,audit,...safe}=item;
  return safe;
}
export function sealEstate(item){
  const {id,version,state,featured,is_sample,created_at,updated_at,created_by}=item;
  return {id,version,state,featured,is_sample,created_at,updated_at,created_by,
    about:pack('estate:'+id,item),title:digest('estate-title',item.title),title_en:digest('en-title',item.title_en),
    kind:digest('kind',item.kind),district:digest('district',item.district),deal:digest('deal',item.deal),
    area:0,rooms:0,floor:0,year:0,price:0,monthly:0,photos:[],features:[],about_en:''};
}
export function readEstate(row){
  if(!row)return null;
  if(row.is_sample&&templates[row.id]===fingerprint(row))return row;
  const data=unpack('estate:'+row.id,row.about);
  if(!data||data.id!==row.id||data.version!==row.version||data.state!==row.state||data.created_by!==row.created_by)return null;
  return data;
}
export function publicEstate(data){
  const {id,title,title_en,about,about_en,deal,kind,district,region,locality,area,rooms,floor,year,price,monthly,features,photos,featured,is_sample,created_at}=data;
  return {id,title,title_en,about,about_en,deal,kind,district,region,locality,area,rooms,floor,year,price,monthly,features,photos,featured,is_sample,created_at};
}
// Keep an encrypted, server-only recovery copy independent of the exposed
// query indexes. It is removed along with the underlying record.
export async function backup(resource,id,row){
  const store=supabase.storage.from('office-recovery');
  const path=`${resource}/${digest(resource,id)}.bin`;
  try {
    const result=row?await store.upload(path,Buffer.from(pack(`snapshot:${path}`,row)),{contentType:'application/octet-stream',upsert:true}):await store.remove([path]);
    if(result.error)throw result.error;
  } catch (err){console.error('Recovery copy not updated',err.code||err.name)}
}
