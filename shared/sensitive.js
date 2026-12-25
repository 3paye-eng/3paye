// Reject common card-number and IBAN formats before storing free text.
export function includesBankDetails(value) {
  if(typeof value!=='string')return false;
  const normalized=value.replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)&15)).replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,'');
  return /(?:^|\D)\d{4}(?:[ -]?\d{4}){3}(?!\d)|IR(?:[ -]?\d){24}(?!\d)/i.test(normalized);
}
