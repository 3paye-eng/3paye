import supabase from './db-client.js';
import { checked, finishError } from '../server/security.js';
import { trustedDirectory } from '../server/records.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    if (req.method === 'GET') {
      const result = checked(await supabase.from('office_catalog').select('key,payload').order('key'));
      res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=180');
      return res.status(200).json(trustedDirectory(result));
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) { return finishError(err, res); }
}
