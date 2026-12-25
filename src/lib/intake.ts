import { validPart, validMobile } from '../../shared/intake'
import type { Buyer, Contact } from './types'

export function contactOf(row?:Partial<Contact>&{name?:string}):Contact{
  const [first,...last]=(row?.name||'').trim().split(/\s+/)
  return {firstName:row?.firstName||first,lastName:row?.lastName||last.join(' '),phone:row?.phone||''}
}
export function validContact(data:Contact){return validPart(data.firstName)&&validPart(data.lastName)&&validMobile(data.phone)}
export function buyerDefaults():Buyer{return {email:'',purpose:'',financing:'',timing:'',preferred:'phone',deal:'buy',kind:'',districts:[],features:[],minPrice:0,maxPrice:0,minArea:0,maxArea:0,rooms:0}}
