import supabase from './db-client.js';
import { checked, clean, ensure, finishError, grant, identify, privateResponse, requireTeam } from '../server/security.js';
import { notifyChanges } from '../server/activity.js';
import { publicMember, readMember, sealMember } from '../server/records.js';
import { officePage } from '../server/office.js';
import { includesBankDetails } from '../shared/sensitive.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  privateResponse(res);
  try {
    if (req.method === 'POST') {
      const actor = await identify(req,true);
      const name = clean(req.body?.name,70);
      ensure(!actor.member && actor.email && name.length > 2 && !includesBankDetails(name));
      const row = checked(await supabase.from('team_access').insert(sealMember({ user_id:actor.uid, name, email:actor.email, permission:'pending' })).select('permission').single());
      await notifyChanges(actor.uid);
      return res.status(201).json(row);
    }
    await requireTeam(req,true);
    if (req.method === 'GET') {
      const query=supabase.from('team_access').select('user_id,name,email,permission').order('user_id');
      return res.status(200).json(await officePage(req,query,row=>{
        const member=readMember(row);
        return member && publicMember(member);
      }));
    }
    if (req.method === 'PUT') {
      const { user_id, permission } = req.body || {};
      ensure(typeof user_id === 'string' && /^[a-f0-9-]{36}$/.test(user_id) && ['advisor','revoked'].includes(permission));
      const previous=readMember(checked(await supabase.from('team_access').select('*').eq('user_id',user_id).maybeSingle()));
      ensure(previous && previous.permission!=='manager',403);
      const result=await grant(previous,permission);
      await notifyChanges(user_id);
      return res.status(200).json(publicMember(result));
    }
    return res.status(405).json({ error:'Method not allowed' });
  } catch (err) { return finishError(err,res); }
}
