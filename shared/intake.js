// Shared parsing keeps the public form, CRM and the server on the same rules.
export const displayCode=id=>String(3000+id);
export const ticketCode=id=>String(30000+id);
export const latinDigits=value=>String(value??'').replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)&15));
export const mobile=value=>latinDigits(value).replace(/[\s()\u200b-\u200f-]/g,'').replace(/^(?:\+98|0098)/,'0');
export const validMobile=value=>typeof value==='string' && /^09\d{9}$/.test(mobile(value));
export const words=value=>typeof value==='string'?value.normalize('NFKC').replace(/ي|ى/g,'ی').replace(/ك/g,'ک').trim().replace(/\s+/g,' '):'';
export function validPart(value){
  const part=words(value);
  return part.length<=40 && /^\p{L}[\p{L}\p{M}\u200c ’'\-]*\p{L}\p{M}*$/u.test(part) && !/(.)\1{4}/u.test(part);
}
export const addressKey=value=>latinDigits(words(value)).toLowerCase().replace(/[\p{M}ـ]/gu,'').replace(/آ/g,'ا').replace(/[^\p{L}\d]+/gu,'').replace(/^(?:ایران)?(?:استاناذربایجانشرقی)?(?:شهر)?تبریز/,'');
export const validAddress=value=>words(value).length<=300 && addressKey(value).length>=8 && /\p{L}/u.test(addressKey(value));
