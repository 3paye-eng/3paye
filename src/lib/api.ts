import supabase from './supabase'
import type { T } from './types'
let temporaryKey=''
function visitorKey() {
  if(temporaryKey)return temporaryKey
  try { temporaryKey=window.localStorage.getItem('3paye-key')||'' } catch { temporaryKey='' }
  if(!/^[a-f0-9]{64}$/.test(temporaryKey)){
    temporaryKey=Array.from(crypto.getRandomValues(new Uint8Array(32))).map(n=>n.toString(16).padStart(2,'0')).join('')
    try { window.localStorage.setItem('3paye-key',temporaryKey) } catch { /* Session only when browser storage is disabled. */ }
  }
  return temporaryKey
}
export async function api<T>(path:string,method='GET',body?:unknown):Promise<T> {
  const headers:Record<string,string>={}
  if(!(method==='GET'&&(path==='catalog'||path==='estates'))){
    const {data}=await supabase.auth.getSession()
    headers.Authorization=data.session?`Bearer ${data.session.access_token}`:`Visitor ${visitorKey()}`
  }
  if(body)headers['Content-Type']='application/json'
  const res=await fetch('/api/'+path,{method,headers,body:body?JSON.stringify(body):undefined,cache:'no-store',mode:'same-origin',redirect:'error',referrerPolicy:'strict-origin'})
  if(!res.ok)throw new Error(String(res.status))
  return res.json()
}
export async function officeRows<T>(path:string):Promise<T[]>{
  const rows:T[]=[]
  for(let page=0;;page++){
    const result=await api<{items:T[];more:boolean}>(path+(path.includes('?')?'&':'?')+'page='+page)
    const items=result?.items
    if(!Array.isArray(items))throw new Error('unsupported')
    rows.push(...items)
    if(!result.more)return rows
  }
}
export function friendly(err:unknown,t:T){
  switch((err as Error)?.message){
    case '400':return t('اطلاعات واردشده را بررسی کنید.','Please check the information you entered.')
    case '401':return t('برای ادامه دوباره وارد شوید.','Please sign in again to continue.')
    case '403':return t('به این بخش دسترسی ندارید.','You do not have access to this section.')
    case '404':return t('این مورد دیگر در دسترس نیست.','This item is no longer available.')
    case '406':return t('نام، تلفن یا آدرس مالک را از متن عمومی ملک حذف کنید.','Remove the owner’s name, phone or exact address from public listing text.')
    case '409':return t('این مورد تغییر کرده است. دوباره آن را باز کنید.','This record has changed. Reopen it to continue.')
    case '412':return t('ابتدا فایل ملک مرتبط با این درخواست را حذف کنید.','Remove the linked property file before deleting its request.')
    case '413':return t('حجم اطلاعات زیاد است. آن را کاهش دهید.','Reduce the size of the submitted data.')
    case '422':return t('ثبت تکراری مجاز نیست. این شماره تماس یا آدرس ملک قبلاً ثبت شده است. برای اصلاح با دفتر تماس بگیرید.','Duplicate entry blocked. This mobile number or property address is already registered. Contact the office to make changes.')
    case '429':return t('درخواست مشابهی ثبت شده است. کمی بعد دوباره تلاش کنید.','Please wait a moment before sending another request.')
    default:return t('ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.','Could not reach the server. Please try again.')
  }
}
