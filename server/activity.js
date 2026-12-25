import supabase from '../api/db-client.js';

// Only invalidate private dashboards. No contact, inquiry or property data is
// ever carried by realtime events; clients have to refetch through the API.
export async function notifyChanges(...users) {
  try {
    const { data, error } = await supabase.from('team_access').select('user_id').eq('permission','manager');
    if(error) throw error;
    const ids = new Set([...users, ...data.map(m=>m.user_id)].filter(Boolean));
    if (!ids.size) return;
    const changed_at = new Date().toISOString();
    const result = await supabase.from('private_refresh').upsert(Array.from(ids, user_id=>({user_id,changed_at}))).select('user_id');
    if(result.error) throw result.error;
  } catch (err) {
    console.error('Update signal delayed',err.code || err.name);
  }
}
