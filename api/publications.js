import supabase from './db-client.js';
import { checked, digits, ensure, finishError, privateResponse, requireTeam } from '../server/security.js';
import { readMember } from '../server/records.js';
import { notifyChanges } from '../server/activity.js';
import { officePage } from '../server/office.js';
import { resolveCode } from '../server/intake.js';
import { destinations, getRelease, queueView, readRelease, releaseId, safeCaption, sealRelease } from '../server/publication.js';

// Approval covers one immutable redacted text, one source revision and one
// channel. The app never claims delivery on behalf of an external service.
async function current(record,actor){
  const source=await resolveCode(record.code,actor);
  ensure(source.stamp===record.stamp,409);
  const member=readMember(checked(await supabase.from('team_access').select('*').eq('user_id',record.author).maybeSingle()));
  ensure(member?.permission==='advisor',403);
  ensure(record.caption===await safeCaption(source),409);
  if(actor.role==='advisor')ensure(source.canRequest,403);
}
export default async function handler(req,res){
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  privateResponse(res);
  try{
    const actor=await requireTeam(req);
    const manager=actor.role==='manager';
    if(req.method==='GET'){
      if(req.query.id){
        const record=await getRelease(req.query.id);
        ensure(record&&record.state==='approved'&&(manager||record.author===actor.uid),403);
        await current(record,actor);
        return res.status(200).json(queueView(record));
      }
      let query=supabase.from('publication_queue').select('*').order('updated_at',{ascending:false}).order('id');
      if(!manager)query=query.eq('author',actor.uid);
      const page=await officePage(req,query,row=>{
        const release=readRelease(row);
        return release&&(manager||release.author===actor.uid)?queueView(release):null;
      });
      return res.status(200).json(page);
    }
    const body=req.body||{};
    const now=new Date().toISOString();
    let previous,change;
    if(req.method==='POST'){
      ensure(!manager&&body.consent===true,403);
      const code=digits(body.code),channel=body.channel;
      ensure(destinations.includes(channel));
      const source=await resolveCode(code,actor);
      ensure(source.canRequest,403);
      const id=releaseId(code,channel);
      previous=await getRelease(id);
      ensure(!previous||previous.stamp!==source.stamp||['rejected','cancelled','revoked'].includes(previous.state),409);
      change={id,code,channel,author:actor.uid,stamp:source.stamp,caption:await safeCaption(source),state:'pending',created_at:now,sourceVersion:source.item.version,sourceKind:source.kind};
    }else if(req.method==='PUT'){
      previous=await getRelease(body.id);
      ensure(previous&&(manager||previous.author===actor.uid),403);
      ensure(previous.version===body.version,409);
      const state=body.state;
      if(state==='approved'||state==='rejected'){
        ensure(manager&&previous.author!==actor.uid&&previous.state==='pending',403);
        if(state==='approved')await current(previous,actor);
      }else if(state==='revoked')ensure(manager&&previous.state==='approved',403);
      else if(state==='cancelled')ensure(!manager&&previous.state==='pending',403);
      else if(state==='confirmed'){
        ensure(previous.state==='approved'&&body.confirmed===true,403);
        await current(previous,actor);
      }else ensure(false);
      change={...previous,state};
    }else return res.status(405).json({error:'Method not allowed'});
    const event={date:now,role:actor.role,actor:actor.member.name,channel:change.channel,publication:change.state};
    const row=sealRelease({...change,updated_at:now,version:(previous?.version||0)+1,log:[event,...(previous?.log||[])]});
    const op=previous?supabase.from('publication_queue').update(row).eq('id',row.id).eq('version',previous.version):supabase.from('publication_queue').insert(row);
    const result=readRelease(checked(await op.select('*').maybeSingle()));
    ensure(result,409);
    await notifyChanges(result.author);
    return res.status(req.method==='POST'?201:200).json(queueView(result));
  }catch(err){return finishError(err,res)}
}
