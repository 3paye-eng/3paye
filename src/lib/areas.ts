import { compact, label, type Catalog, type Estate, type Lead, type Lang, type Place } from './types'

export const blankPlace=():Place=>({region:'',district:''})
export const selectedPlaces=(places:Place[])=>places.filter(p=>p.district||p.region)
export const validPlaces=(places:Place[])=>places.every(p=>p.district!=='other'||(p.locality?.trim().length||0)>=2)
export const placeFrom=(p:{district:string;region?:string;locality?:string},c:Catalog):Place=>({district:p.district,region:p.region||c.districts.find(d=>d.id===p.district)?.region||'',locality:p.locality||''})
export function leadPlaces(l:Lead,c:Catalog,stock:Estate[]=[]):Place[]{
  if(l.areas)return l.areas
  if(l.buyer?.districts.length)return l.buyer.districts.map(district=>placeFrom({district},c))
  const property=l.estate_id&&stock.find(e=>e.id===l.estate_id)
  return property?[placeFrom(property,c)]:[]
}
export const areaName=(p:Place,c:Catalog,lang:Lang)=>[p.locality||label(c.districts,p.district,lang),label(c.regions,p.region,lang)].filter(Boolean).join(' · ')
export const areaNames=(places:Place[],c:Catalog,lang:Lang)=>selectedPlaces(places).map(p=>areaName(p,c,lang)).join(lang==='fa'?'، ':', ')
export const includesPlace=(e:Estate,areas:Place[],c:Catalog)=>!areas.length||areas.some(p=>{
  if(!p.district)return p.region===placeFrom(e,c).region
  return p.district===e.district&&(!p.region||p.region===placeFrom(e,c).region)&&(!p.locality||compact(p.locality)===compact(e.locality||''))
})
