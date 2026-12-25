import { createClient } from '@supabase/supabase-js';
import { createHash, createHmac, randomUUID } from 'node:crypto';
import supabase from '../api/db-client.js';
import { backup, readMember, sealMember, trustedDirectory } from './records.js';

export const checked = (result) => {
  if (result.error) throw result.error;
  return result.data;
};
export function ensure(condition, status = 400) {
  if (!condition) throw Object.assign(new Error('Request refused'), { httpStatus: status });
}
export const clean = (v, n = 180) => typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, n) : '';
export const digits = v => String(v || '').replace(/[۰-۹٠-٩]/g, c => String(c.charCodeAt(0) & 15));
export const hash = value => createHash('sha256').update(value).digest('hex');
export function limitKey(req) {
  const ip = req.headers['x-vercel-forwarded-for'] || req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '';
  return createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY).update(String(ip).split(',')[0]).digest('hex');
}
export const finishError = (err, res) => {
  const status = err.httpStatus || (err.code === '23505' ? 409 : 500);
  if (status === 500) console.error('Database operation failed', err.code || err.name);
  return res.status(status).json({ error: status === 500 ? 'Service unavailable' : 'Request refused', status });
};
export const readCatalog = async keys => {
  let q = supabase.from('office_catalog').select('key,payload');
  if (keys?.includes('districts')) keys = [...keys,'tabriz','tabriz_local_names'];
  if (keys) q = q.in('key', keys);
  return trustedDirectory(checked(await q),keys);
};
// An approval is bound to an independent, service-managed stamp in Auth.
// A mutable profile or a database row alone cannot grant access or restore
// the former permissions of a revoked advisor.
export async function grant(member,permission) {
  const stamp=randomUUID();
  const {user}=checked(await supabase.auth.admin.updateUserById(member.user_id,{app_metadata:{office_stamp:stamp}}));
  ensure(user.email===member.email,409);
  const record=sealMember({...member,permission,stamp});
  const stored=checked(await supabase.from('team_access').upsert(record).select('*').single());
  await backup('team',member.user_id,stored);
  return readMember(stored);
}
export function scoped(token) {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}
export async function identify(req, required = false, allowChallenge = false) {
  // Authenticated and guest data flows originate on this deployment. Requests
  // without browser metadata still have to pass all identity and ownership checks.
  const site=req.headers['sec-fetch-site'];
  ensure(!site || site==='same-origin' || site==='none',403);
  if(req.headers.origin){
    const host=req.headers.host;
    ensure(host && (req.headers.origin===`https://${host}` || (process.env.NODE_ENV!=='production' && req.headers.origin===`http://${host}`)),403);
  }
  if(['POST','PUT','DELETE'].includes(req.method)){
    ensure(/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''),415);
    ensure(req.body && typeof req.body==='object' && !Array.isArray(req.body));
    const path=req.url?.split('?')[0];
    const upload=path==='/api/upload'||(path==='/api/leads'&&req.method==='POST'&&req.body.reason==='sale'&&Array.isArray(req.body.images));
    ensure(Buffer.byteLength(JSON.stringify(req.body))<=(upload?2700100:100000),413);
  }
  const header = req.headers.authorization || '';
  if (!required && /^Visitor [a-f0-9]{64}$/.test(header)) return { visitor: hash(header), role: 'visitor' };
  ensure(typeof header==='string' && header.length<=16384 && /^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(header), 401);
  const token = header.slice(7);
  const { data: { user }, error } = await supabase.auth.getUser(token);
  ensure(user && !error, 401);
  // Inspect assurance claims only after Supabase has authenticated this JWT.
  const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
  ensure(claims.sub===user.id && claims.role==='authenticated',401);
  const protectedAccount = !!user.factors?.some(f => f.factor_type === 'totp' && f.status === 'verified');
  if (protectedAccount && claims.aal !== 'aal2') {
    ensure(allowChallenge, 401);
    return { role:'customer', challenge:true, protectedAccount };
  }
  let member = readMember(checked(await supabase.from('team_access').select('user_id,name,permission,email').eq('user_id', user.id).maybeSingle()));
  if (member && (member.email !== user.email || (member.permission !== 'pending' && (!member.stamp || member.stamp !== user.app_metadata?.office_stamp)))) member=null;
  // Bootstrap requires actual mailbox proof, never an address sent from a form,
  // editable metadata, or an automatically confirmed password registration.
  const googleIdentity = user.identities?.find(i => i.provider === 'google' && i.identity_data?.email_verified === true && i.identity_data.email?.toLowerCase() === user.email?.toLowerCase());
  const mailProof = !user.phone && claims.amr?.some(a => a.method === 'otp');
  const googleProof=googleIdentity && claims.amr?.some(a => a.method==='oauth');
  if ((googleProof || mailProof) && user.email_confirmed_at && member?.permission !== 'manager') {
    const { office } = await readCatalog(['office']);
    if (user.email?.toLowerCase() === office.email.toLowerCase() && claims.email?.toLowerCase() === office.email.toLowerCase()) {
      member = await grant({user_id:user.id,name:clean(googleIdentity?.identity_data?.name,70)||'3PAYE',email:user.email},'manager');
    }
  }
  const role=member?.permission||'customer';
  if(role==='manager'||role==='advisor'){
    ensure(user.email_confirmed_at && user.email===claims.email,401);
    if(!protectedAccount){
      ensure(allowChallenge,401);
      return {role:'customer',setupRequired:true};
    }
  }
  return { uid: user.id, email: user.email, member, role, token, protectedAccount };
}
export async function requireTeam(req, managerOnly = false) {
  const actor = await identify(req, true);
  ensure(actor.protectedAccount && (actor.role === 'manager' || (!managerOnly && actor.role === 'advisor')), 403);
  return actor;
}
export function privateResponse(res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('Vary', 'Origin, Authorization');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'; base-uri 'none'");
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Content-Type-Options', 'nosniff');
}
