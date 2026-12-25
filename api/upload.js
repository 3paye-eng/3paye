import supabase from './db-client.js';
import { bucket, newPhoto, withPhotoLinks } from '../server/photos.js';
import { checked, ensure, finishError, privateResponse, requireTeam } from '../server/security.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  privateResponse(res);
  try {
    const actor = await requireTeam(req);
    if (req.method === 'POST') {
      const payload = req.body?.image;
      ensure(typeof payload === 'string' && payload.length < 2700000 && /^[A-Za-z0-9+/]+={0,2}$/.test(payload));
      const bytes = Buffer.from(payload, 'base64');
      ensure(bytes.length <= 2000000 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 && bytes.at(-2) === 255 && bytes.at(-1) === 217);
      const {default:sharp}=await import('sharp');
      // Decode and re-encode on the server; never keep the original metadata.
      const image=sharp(bytes,{limitInputPixels:4000000,failOn:'warning'});
      let stripped;
      try{
        const meta=await image.metadata();
        ensure(meta.format==='jpeg'&&meta.width<=1700&&meta.height<=1700);
        stripped=await image.rotate().jpeg({quality:85}).toBuffer();
      }catch{ensure(false);}
      ensure(stripped.length<=2000000,413);
      const key=newPhoto(actor.uid);
      checked(await supabase.storage.from(bucket).upload(key,stripped,{contentType:'image/jpeg',cacheControl:'60',upsert:false}));
      const [file]=await withPhotoLinks([{photos:[key]}]);
      return res.status(201).json({url:file.photos[0]});
    }
    return res.status(405).json({error:'Method not allowed'});
  } catch (err) { return finishError(err,res); }
}
