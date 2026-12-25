import { prepareIntakePhotos, storeIntakePhotos, removePhotos, withPhotoLinks } from '../server/photos.js';
import supabase from './db-client.js';
import { checked, clean, ensure, finishError, identify, limitKey, privateResponse, readCatalog, requireTeam } from '../server/security.js';
import { notifyChanges } from '../server/activity.js';
import { backup, newReference, readEstate, readLead, readMember, receipt, sealLead, staffView } from '../server/records.js';
import { inquiryAreas, officePage } from '../server/office.js';
import { address, contact, logRevision, offerFields, registeredWrite } from '../server/intake.js';
import { includesBankDetails } from '../shared/sensitive.js';

// The buyer brief stays inside the encrypted inquiry, never in public receipts.
async function buyerProfile(input,allowRent=false) {
  ensure(input && typeof input === 'object' && !Array.isArray(input));
  const { buyer_options:options, channels, kinds, districts, features } = await readCatalog(['buyer_options','channels','kinds','districts','features']);
  const valid = (list,id) => list.some(v => v.id === id);
  const optional = (list,id) => id === '' || valid(list,id);
  const selected = (list,ids) => Array.isArray(ids) && ids.length <= list.length && ids.every(id => valid(list,id));
  const { purpose, financing, timing, preferred, kind, deal, minPrice, maxPrice, minArea, maxArea, rooms } = input;
  const email = clean(input.email,254);
  ensure(!email || (!includesBankDetails(email) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)));
  ensure(optional(options.purposes,purpose) && optional(options.financing,financing) && optional(options.timings,timing));
  ensure(valid(channels,preferred) && !['assistant','web'].includes(preferred) && (preferred !== 'email' || email));
  ensure((['buy','presale'].includes(deal)||allowRent&&deal==='rent') && optional(kinds,kind));
  ensure(selected(districts,input.districts) && selected(features,input.features));
  const range = (min,max,limit) => Number.isSafeInteger(min) && Number.isSafeInteger(max) && min>=0 && max>=0 && Math.max(min,max)<=limit && (!max||min<=max);
  ensure(range(minPrice,maxPrice,900000000000000) && range(minArea,maxArea,10000000));
  ensure(Number.isInteger(rooms) && rooms>=0 && rooms<=6 && (kind!=='land'||rooms===0));
  return { email,purpose,financing,timing,preferred,kind,deal,minPrice,maxPrice,minArea,maxArea,rooms,
    districts:[...new Set(input.districts)],features:[...new Set(input.features)] };
}
const active = stage => stage!=='closed' && stage!=='won';
function buyerDate(body,previous) {
  if(!active(body.stage)||!body.next_at)return null;
  const time=Date.parse(body.next_at);
  ensure(typeof body.next_at==='string' && Number.isFinite(time) &&
    (time>=Date.now()-60000 || (previous && Math.floor(time/60000)===Math.floor(Date.parse(previous)/60000))));
  return new Date(time).toISOString();
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  privateResponse(res);
  try {
    const body = req.body || {};
    if (req.method === 'POST') {
      const internal = body.internal === true;
      ensure(body.buyer===undefined || (internal && body.reason==='property'),403);
      const actor = internal ? await requireTeam(req) : await identify(req);
      const directory = await readCatalog(['channels','reasons','districts','kinds','deals','features']);
      const { channels, reasons } = directory;
      const person=contact(body);
      const message = clean(body.message, 1600);
      ensure(!includesBankDetails(message)&&!includesBankDetails(body.note));
      ensure(!body.website && (internal || body.consent === true));
      ensure(reasons.some(item => item.id === body.reason));
      ensure(channels.some(item => item.id === body.channel) && (internal || ['web','assistant'].includes(body.channel)));
      const rate_key = limitKey(req);
      if (!internal) {
        const recent = checked(await supabase.from('inquiries').select('id').eq('rate_key',rate_key).gt('created_at', new Date(Date.now() - 600000).toISOString()).limit(8));
        ensure(recent.length < 8, 429);
      }
      if (body.estate_id != null) {
        ensure(Number.isInteger(body.estate_id));
        ensure(readEstate(checked(await supabase.from('estates').select('*').eq('state','public').eq('id',body.estate_id).maybeSingle())),404);
      }
      const now = new Date().toISOString();
      const entry = { id:newReference(), version:1, ...person, message, reason:body.reason, estate_id:body.estate_id || null, channel:body.channel, user_id:internal ? null : actor.uid || null, visitor: internal ? null : actor.visitor || null, assignee:internal ? actor.uid : null, rate_key, stage:'new', history:[], next_at:null, created_at:now, updated_at:now };
      if(body.areas!==undefined) entry.areas=inquiryAreas(body.areas,directory);
      if(body.reason==='sale'){
        ensure(entry.areas?.length===1&&entry.areas[0].district);
        entry.address=address(body.address);
        entry.offer=offerFields(body.offer,directory);
        entry.file_id=newReference();
      }
      // The customer may specify purchase criteria, never staff notes, assignment or stage.
      if(body.interest!==undefined){
        ensure(body.reason==='property' && body.buyer===undefined && body.interest);
        const profile=await buyerProfile({minPrice:0,minArea:0,maxArea:0,rooms:0,timing:'',purpose:'',financing:'',features:[],...body.interest,email:'',preferred:'phone',districts:[]},true);
        if(profile.deal==='rent')entry.interest=profile;
        else entry.buyer=profile;
      }
      if (body.buyer!==undefined) {
        const {stages}=await readCatalog(['stages']);
        ensure(stages.some(s=>s.id===body.stage));
        entry.buyer=await buyerProfile(body.buyer);
        entry.stage=body.stage;
        entry.next_at=buyerDate(body);
        entry.history.push({actor:actor.member.name,date:now,note:clean(body.note,1200),stage:entry.stage,assignee:actor.uid,next_at:entry.next_at,buyerAction:'created'});
      }
      if(entry.areas && entry.buyer)entry.buyer.districts=[...new Set(entry.areas.map(p=>p.district).filter(Boolean))];
      ensure(body.images===undefined||body.reason==='sale');
      const photos=await prepareIntakePhotos(body.images);
      logRevision(entry,null,internal?actor:null,entry.history[0]?.note);
      const data = await registeredWrite('inquiry',null,entry,async()=>{
        if(photos.length)entry.photos=await storeIntakePhotos(photos,entry.id);
        try{return checked(await supabase.from('inquiries').insert(sealLead(entry)).select('*').single());}
        catch(err){if(/^\d{5}$/.test(err.code||''))await removePhotos(entry.photos||[]);throw err;}
      });
      await Promise.all([notifyChanges(actor.uid), backup('inquiry',data.id,data)]);
      return res.status(201).json(receipt(readLead(data)));
    }
    const actor = await requireTeam(req);
    const manager = actor.role === 'manager';
    if (req.method === 'GET') {
      let q = supabase.from('inquiries').select('*').order('updated_at',{ascending:false}).order('id');
      if (!manager) q = q.eq('assignee',actor.uid);
      const page=await officePage(req,q,row=>{
        const item=readLead(row);
        return item && (manager||item.assignee===actor.uid) ? staffView(item) : null;
      });
      // A manager or a former assignee may already have completed this intake.
      // Signal completion without disclosing another advisor's private file.
      if(!manager){
        const offers=(Array.isArray(page)?page:page.items).filter(item=>item.file_id);
        if(offers.length){
          const found=checked(await supabase.from('estates').select('id').in('id',offers.map(l=>l.file_id)));
          const ids=new Set(found.map(row=>row.id));
          for(const item of offers)item.fileReady=ids.has(item.file_id);
        }
      }
      const rows=Array.isArray(page)?page:page.items;
      const linked=await withPhotoLinks(rows.filter(item=>item.photos?.length));
      const byId=new Map(linked.map(item=>[item.id,item]));
      const items=rows.map(item=>byId.get(item.id)||item);
      return res.status(200).json(Array.isArray(page)?items:{...page,items});
    }
    if (req.method === 'PUT' || req.method === 'DELETE') {
      ensure(Number.isSafeInteger(body.id) && Number.isSafeInteger(body.version));
      const previous = readLead(checked(await supabase.from('inquiries').select('*').eq('id',body.id).maybeSingle()));
      ensure(previous && (manager || previous.assignee === actor.uid), 403);
      ensure(previous.version === body.version, 409);
      if (req.method === 'DELETE') {
        ensure(manager,403);
        if(previous.file_id)ensure(!checked(await supabase.from('estates').select('id').eq('id',previous.file_id).maybeSingle()),412);
        await registeredWrite('inquiry',previous,null,async()=>checked(await supabase.from('inquiries').delete().eq('id',body.id).eq('version',body.version).select('id').maybeSingle()));
        await Promise.all([notifyChanges(previous.assignee, previous.user_id),backup('inquiry',previous.id,null),removePhotos(previous.photos||[])]);
        return res.status(200).json({ok:true});
      }
      const { stages } = await readCatalog(['stages']);
      ensure(stages.some(s => s.id === body.stage));
      const assignee = manager ? body.assignee || null : actor.uid;
      if (assignee && assignee !== previous.assignee) {
        ensure(typeof assignee === 'string' && /^[0-9a-f-]{36}$/.test(assignee));
        ensure(readMember(checked(await supabase.from('team_access').select('*').eq('user_id',assignee).in('permission',['manager','advisor']).maybeSingle())));
      }
      if (body.next_at) ensure(Number.isFinite(Date.parse(body.next_at)));
      const person=contact(body,previous);
      const {name,phone}=person;
      ensure(!includesBankDetails(body.note));
      const updated_at = new Date().toISOString();
      const areas=body.areas===undefined?previous.areas:inquiryAreas(body.areas,await readCatalog(['districts']));
      if(previous.file_id)ensure(areas?.length===1&&areas[0].district);
      const saleValue=body.stage==='won'?(body.saleValue??previous.saleValue??0):0;
      ensure(Number.isSafeInteger(saleValue)&&saleValue>=0&&saleValue<=900000000000000);
      ensure(!saleValue || previous.buyer || (previous.interest?.deal!=='rent' && ['property','sale','visit'].includes(previous.reason)));
      const event = { actor:actor.member.name, date:updated_at, note:clean(body.note, 1200), contactEdited:previous.name !== name || previous.phone !== phone, stage:body.stage, assignee, saleValue, next_at:active(body.stage)?body.next_at||null:null };
      let buyer=previous.buyer;
      if (body.buyer!==undefined) {
        ensure(['property','visit','advice'].includes(previous.reason));
        buyer=await buyerProfile(body.buyer);
        event.buyerAction=previous.buyer?'updated':'created';
      }
      if(buyer){
        if(areas)buyer.districts=[...new Set(areas.map(p=>p.district).filter(Boolean))];
        event.next_at=buyerDate(body,previous.next_at);
      }
      const changes = { ...person, buyer, areas, saleValue, updated_at, assignee, stage:body.stage, next_at:event.next_at, version:body.version + 1, history:[event, ...previous.history].slice(0,150) };
      if(previous.file_id)changes.address=address(body.address??previous.address);
      const next=logRevision({...previous,...changes},previous,actor,event.note);
      const changed=await registeredWrite('inquiry',previous,next,async()=>{
        let q=supabase.from('inquiries').update(sealLead(next)).eq('id',body.id).eq('version',body.version);
        if(!manager)q=q.eq('assignee',actor.uid);
        return checked(await q.select('*').maybeSingle());
      });
      await Promise.all([notifyChanges(previous.assignee,previous.user_id,assignee),backup('inquiry',changed.id,changed)]);
      return res.status(200).json({id:changed.id,version:changed.version});
    }
    return res.status(405).json({error:'Method not allowed'});
  } catch (err) { return finishError(err, res); }
}
