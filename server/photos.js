import { randomUUID } from 'node:crypto';
import supabase from '../api/db-client.js';
import { digest } from './records.js';
import { checked, ensure } from './security.js';

export const bucket='listing-media-private';
const keyPattern=/^[a-f0-9-]{36}_[a-f0-9]{32}\.jpg$/;
const signedPrefix=process.env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/,'')+'/storage/v1/object/sign/'+bucket+'/';
const ownerTag=(uid,id)=>digest('image-owner',uid+':'+id).slice(0,32);
export function newPhoto(uid){
  const id=randomUUID();
  return `${id}_${ownerTag(uid,id)}.jpg`;
}
// Persist opaque object keys only. An editor may retain existing images, but can
// only add photos issued for their own account. Never follow a submitted URL.
export function photoKey(url,uid,existing){
  ensure(typeof url==='string'&&url.length<2500);
  if(existing?.photos.includes(url))return url;
  ensure(url.startsWith(signedPrefix));
  const key=url.slice(signedPrefix.length).split('?')[0];
  ensure(keyPattern.test(key));
  ensure(existing?.photos.includes(key)||key.slice(37,69)===ownerTag(uid,key.slice(0,36)),403);
  return key;
}
// Called only after permission checks and filtering published vs. private files.
export async function withPhotoLinks(items){
  const keys=[...new Set(items.flatMap(item=>item.photos).filter(key=>keyPattern.test(key)))];
  if(!keys.length)return items;
  const links=new Map();
  for(let i=0;i<keys.length;i+=100){
    const rows=checked(await supabase.storage.from(bucket).createSignedUrls(keys.slice(i,i+100),600));
    for(const row of rows){
      ensure(row.signedUrl?.startsWith(signedPrefix),503);
      links.set(row.path,row.signedUrl);
    }
  }
  return items.map(item=>({...item,photos:item.photos.map(key=>{
    if(!keyPattern.test(key))return key;
    ensure(links.has(key),503);
    return links.get(key);
  })}));
}
export async function removePhotos(oldPhotos,retained=[]){
  const keys=oldPhotos.filter(key=>keyPattern.test(key)&&!retained.includes(key));
  if(!keys.length)return;
  const {error}=await supabase.storage.from(bucket).remove(keys);
  if(error)console.error('Private media cleanup deferred.');
}

export async function prepareIntakePhotos(images){
  if(images===undefined)return [];
  ensure(Array.isArray(images)&&images.length<=8&&images.every(value=>typeof value==='string'));
  ensure(images.reduce((sum,value)=>sum+value.length,0)<=2200000,413);
  if(!images.length)return [];
  const {default:sharp}=await import('sharp');
  const result=[];
  for(const value of images){
    ensure(/^[A-Za-z0-9+/]+={0,2}$/.test(value));
    const image=sharp(Buffer.from(value,'base64'),{limitInputPixels:2890000,failOn:'warning'});
    try{
      const info=await image.metadata();
      ensure(info.format==='jpeg'&&info.width<=1700&&info.height<=1700);
      result.push(await image.rotate().jpeg({quality:82}).toBuffer());
    }catch{ensure(false);}
  }
  return result;
}
export async function storeIntakePhotos(images,id){
  const keys=[];
  try{
    for(const image of images){
      const key=newPhoto(`intake:${id}`);
      checked(await supabase.storage.from(bucket).upload(key,image,{contentType:'image/jpeg',cacheControl:'60',upsert:false}));
      keys.push(key);
    }
    return keys;
  }catch(err){await removePhotos(keys);throw err;}
}
