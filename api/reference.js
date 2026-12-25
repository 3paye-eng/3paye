import supabase from './db-client.js';
import { checked, digits, ensure, finishError, privateResponse, requireTeam } from '../server/security.js';
import { resolveCode } from '../server/intake.js';
import { readEstate } from '../server/records.js';
import { releaseLog, safeCaption } from '../server/publication.js';
import { displayCode, ticketCode } from '../shared/intake.js';

export default async function handler(req,res){
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  privateResponse(res);
  try{
    if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
    const history=req.query.history==='1';
    const actor=await requireTeam(req,history);
    const code=digits(req.query.code);
    const source=await resolveCode(code,actor);
    const {item,kind,lead,permitted,canRequest}=source;
    const info={code,kind,caption:await safeCaption(source),canRequest,sourceVersion:item.version};
    if(permitted)info.id=item.id;
    if(history){
      // A seller's intake and completed file are one customer journey. Include
      // both codes so either lookup shows the whole management timeline.
      const records=[];
      if(lead)records.push({item:lead,code:ticketCode(lead.id)});
      if(kind==='file')records.push({item,code});
      else if(lead?.file_id){
        const file=readEstate(checked(await supabase.from('estates').select('*').eq('id',lead.file_id).maybeSingle()));
        if(file)ensure(file.source_id===lead.id,409);
        records.push({item:file,code:displayCode(lead.file_id)});
      }
      const sets=await Promise.all(records.map(async row=>{
        const revisions=row.item?.audit||[];
        return [...revisions,...await releaseLog(row.code)].map(event=>({...event,code:row.code}));
      }));
      info.history=sets.flat().sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
    }
    return res.status(200).json(info);
  }catch(err){return finishError(err,res)}
}
