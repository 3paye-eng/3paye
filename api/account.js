import supabase from './db-client.js';
import { checked, ensure, finishError, identify, privateResponse, scoped } from '../server/security.js';
import { digest, readEstate, readLead, receipt } from '../server/records.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  privateResponse(res);
  try {
    const actor = await identify(req, false, req.method === 'GET');
    if (actor.challenge) return res.status(200).json({ role:'customer', challenge:true, protected:true, saves:[], requests:[] });
    if (actor.setupRequired) return res.status(200).json({role:'customer', setupRequired:true, saves:[], requests:[]});
    const owner = actor.uid ? 'user_id' : 'visitor';
    const value = actor.uid || actor.visitor;
    const db = actor.uid ? scoped(actor.token) : supabase;
    if (req.method === 'GET') {
      const [saves, leads] = await Promise.all([
        db.from('estate_saves').select('id,estate_id').eq(owner, value).order('created_at', { ascending:false }),
        supabase.from('inquiries').select('id,version,visitor,user_id,assignee,message').eq(owner, value).order('created_at', { ascending:false }).limit(100)
      ]);
      const saved = checked(saves).filter(row=>row.id===digest('save',`${value}:${row.estate_id}`)).map(x=>x.estate_id);
      const requests = checked(leads).map(readLead).filter(item=>item&&item[owner]===value).map(receipt);
      return res.status(200).json({ role:actor.role, name:actor.member?.name, protected:!!actor.protectedAccount, saves:saved, requests });
    }
    if (req.method === 'POST' || req.method === 'DELETE') {
      const estate_id = req.body?.id;
      ensure(Number.isSafeInteger(estate_id) && estate_id > 0);
      const id = digest('save',`${value}:${estate_id}`);
      if (req.method === 'DELETE') {
        checked(await db.from('estate_saves').delete().eq('id',id).eq(owner,value));
        return res.status(200).json({ ok:true });
      }
      ensure(readEstate(checked(await supabase.from('estates').select('*').eq('id',estate_id).eq('state','public').maybeSingle())), 404);
      const { data, error } = await db.from('estate_saves').insert({ id, [owner]:value, estate_id }).select('estate_id').single();
      if (error && error.code !== '23505') throw error;
      return res.status(201).json(data || { estate_id });
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) { return finishError(err, res); }
}
