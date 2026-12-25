import { checked, clean, ensure } from './security.js';
import { includesBankDetails } from '../shared/sensitive.js';

// Page the private lists, including a stable tie-break when timestamps coincide.
export async function officePage(req, query, unpack) {
  const paged = req.query?.page != null;
  const page = paged ? Number(req.query.page) : 0;
  ensure(Number.isSafeInteger(page) && page >= 0 && page < 1000000);
  const size = paged ? 80 : 1000;
  const raw = checked(await query.range(page * size, (page + 1) * size - 1));
  const items = raw.map(unpack).filter(Boolean);
  return paged ? { items, more:raw.length === size } : items;
}

// Only accept catalog codes; a local name is allowed for the explicit other option.
export function areaFields(input, catalog) {
  ensure(input && typeof input.district === 'string' && typeof (input.region ?? '') === 'string');
  const district = catalog.districts.find(d => d.id === input.district);
  const region = input.region || district?.region || '';
  ensure(!region || catalog.regions.some(r => r.id === region));
  ensure(district || (!input.district && region));
  ensure(!district?.region || district.region === region);
  const locality = input.district === 'other' ? clean(input.locality,60) : '';
  ensure(input.district !== 'other' || (locality.length >= 2 && !includesBankDetails(locality)));
  return { region, district:input.district, locality };
}
export function inquiryAreas(values, catalog) {
  ensure(Array.isArray(values) && values.length <= catalog.districts.length);
  const result = new Map();
  for (const value of values) {
    const area = areaFields(value,catalog);
    result.set(JSON.stringify(area),area);
  }
  return [...result.values()];
}
