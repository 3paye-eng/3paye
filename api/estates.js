import supabase from './db-client.js';
import { checked, clean, ensure, finishError, privateResponse, readCatalog, requireTeam } from '../server/security.js';
import { backup, newReference, publicEstate, readEstate, sealEstate } from '../server/records.js';
import { areaFields, officePage } from '../server/office.js';
import { address, contact, inventoryView, logRevision, registeredWrite, sellerIntake } from '../server/intake.js';
import { notifyChanges } from '../server/activity.js';
import { addressKey, mobile } from '../shared/intake.js';
import { photoKey, removePhotos, withPhotoLinks } from '../server/photos.js';
import { includesBankDetails } from '../shared/sensitive.js';

async function fields(body, actor, existing) {
  const manager=actor.role==='manager';
  const catalog = await readCatalog(['deals', 'kinds', 'districts', 'features']);
  const option = (key, id) => catalog[key].some(item => item.id === id);
  ensure(option('deals', body.deal) && option('kinds', body.kind) && option('districts', body.district));
  const row = { title: clean(body.title, 125), title_en: clean(body.title_en, 160), about: clean(body.about, 2400), about_en: clean(body.about_en, 2800), deal: body.deal, kind: body.kind, ...areaFields(body,catalog) };
  ensure(row.title.length > 2 && row.title_en.length > 2);
  ensure(![row.title,row.title_en,row.about,row.about_en,row.locality].some(includesBankDetails));
  let sourcePhotos=[];
  if(!existing?.is_sample){
    // Linked files keep contact details only on the original intake, so a
    // re-assignment never exposes an owner's data through the inventory.
    const sourceId=existing?existing.source_id:body.source_id;
    let owner;
    if(sourceId!=null){
      owner=await sellerIntake(sourceId,actor);
      sourcePhotos=owner.photos||[];
      if(!existing)row.id=owner.file_id;
      row.source_id=sourceId;
    }else{
      owner={...contact(body,existing),address:address(body.address??existing?.address)};
      Object.assign(row,owner);
    }
    for(const field of [row.title,row.title_en,row.about,row.about_en,row.locality]){
      const text=addressKey(field);
      ensure(!text.includes(addressKey(owner.name))&&!text.includes(addressKey(owner.address))&&!mobile(field).includes(owner.phone.slice(1)),406);
    }
  }
  for (const [key, min, max] of [['area',1,10000000],['rooms',0,100],['floor',-5,150],['year',0,1600],['price',1,900000000000000],['monthly',0,1000000000000]]) {
    ensure(Number.isSafeInteger(body[key]) && body[key] >= min && body[key] <= max);
    row[key] = body[key];
  }
  if (row.deal !== 'rent') row.monthly = 0;
  ensure(Array.isArray(body.features) && body.features.every(f => option('features', f)));
  row.features = [...new Set(body.features)];
  ensure(Array.isArray(body.photos) && body.photos.length > 0 && body.photos.length <= 8);
  row.photos = [...new Set(body.photos.map(image=>photoKey(image,actor.uid,{photos:[...(existing?.photos||[]),...sourcePhotos]})))];
  row.state = manager && ['public','draft','archived'].includes(body.state) ? body.state : 'draft';
  row.featured = manager ? body.featured === true : false;
  row.updated_at = new Date().toISOString();
  return row;
}
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  privateResponse(res);
  try {
    if (req.method === 'GET' && req.query.scope !== 'team') {
      const records = checked(await supabase.from('estates').select('*').eq('state', 'public').order('is_sample').order('featured', { ascending:false }).order('created_at', { ascending:false }).order('id',{ascending:false}).limit(1000));
      const rows=records.map(readEstate).filter(row=>row?.state==='public').map(publicEstate);
      const active = rows.some(row => !row.is_sample) ? rows.filter(row => !row.is_sample) : rows;
      return res.status(200).json(await withPhotoLinks(active));
    }
    const actor = await requireTeam(req);
    const manager = actor.role === 'manager';
    if (req.method === 'GET') {
      let query = supabase.from('estates').select('*').order('updated_at', { ascending:false }).order('id');
      if (!manager) query = query.eq('created_by', actor.uid);
      const page=await officePage(req,query,row=>{
        const item=readEstate(row);
        return item && (manager||item.created_by===actor.uid) ? inventoryView(item) : null;
      });
      return res.status(200).json(Array.isArray(page)?await withPhotoLinks(page):{...page,items:await withPhotoLinks(page.items)});
    }
    const body = req.body || {};
    if (req.method === 'POST') {
      const row = await fields(body, actor);
      const item=logRevision({...row,id:row.id||newReference(),version:1,created_by:actor.uid,is_sample:false,created_at:row.updated_at},null,actor);
      const data=await registeredWrite('estate',null,item,async()=>{
        const result=await supabase.from('estates').insert(sealEstate(item)).select('*').single();
        ensure(!item.source_id||result.error?.code!=='23505',422);
        return checked(result);
      });
      await Promise.all([backup('estate',data.id,data),notifyChanges(actor.uid)]);
      return res.status(201).json((await withPhotoLinks([inventoryView(readEstate(data))]))[0]);
    }
    if (req.method === 'DELETE' || req.method === 'PUT') {
      ensure(Number.isInteger(body.id) && Number.isInteger(body.version));
      const existing = readEstate(checked(await supabase.from('estates').select('*').eq('id', body.id).maybeSingle()));
      ensure(existing && (manager || (existing.created_by === actor.uid && existing.state === 'draft')), 403);
      ensure(existing.version === body.version, 409);
      if (req.method === 'DELETE') {
        ensure(manager, 403);
        const sourcePhotos=existing.source_id?(await sellerIntake(existing.source_id,actor)).photos||[]:[];
        await registeredWrite('estate',existing,null,async()=>checked(await supabase.from('estates').delete().eq('id',body.id).eq('version',body.version).select('id').maybeSingle()));
        await Promise.all([backup('estate',existing.id,null),removePhotos(existing.photos,sourcePhotos),notifyChanges(existing.created_by)]);
        return res.status(200).json({ ok:true });
      }
      const row = await fields(body, actor, existing);
      const sourcePhotos=existing.source_id?(await sellerIntake(existing.source_id,actor)).photos||[]:[];
      const item=logRevision({...existing,...row,version:body.version+1},existing,actor);
      const result=await registeredWrite('estate',existing,item,async()=>checked(await supabase.from('estates').update(sealEstate(item)).eq('id',body.id).eq('version',body.version).select('*').maybeSingle()));
      await Promise.all([backup('estate',result.id,result),removePhotos(existing.photos,[...row.photos,...sourcePhotos]),notifyChanges(existing.created_by)]);
      return res.status(200).json((await withPhotoLinks([inventoryView(readEstate(result))]))[0]);
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) { return finishError(err, res); }
}
