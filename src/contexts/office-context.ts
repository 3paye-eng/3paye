import { createContext, useContext, type Dispatch, type SetStateAction } from 'react'
import type { Account, Catalog, Estate, Filters, Lang, Lead, Member, Panel, Publication, T } from '../lib/types'

export interface Site {
  publications:Publication[]
  lang:Lang; t:T; language:()=>void; catalog:Catalog; estates:Estate[]; ready:boolean; error:string; load:()=>Promise<void>; loadEstates:()=>Promise<void>
  account:Account; refreshAccount:()=>Promise<void>; accountBusy:boolean; toggleSave:(id:number)=>Promise<void>; saving:number|null
  panel?:Panel; open:(p:Panel)=>void; close:()=>void; pop:()=>void; replace:(p:Panel)=>void; updatePanel:(change:Partial<Panel>)=>void; toast:(s:string)=>void
  jump:(id:string)=>void; browse:(f:Filters|null)=>void; draft:Filters; setDraft:Dispatch<SetStateAction<Filters>>; search:Filters|null
  manager:boolean; staff:boolean; workspace:boolean; setWorkspace:(s:boolean)=>void; leads:Lead[]; stock:Estate[]; team:Member[]; refreshTeam:()=>Promise<void>; teamBusy:boolean; teamError:string; chat:boolean; setChat:(v:boolean)=>void
}
export const OfficeContext=createContext<Site|null>(null)
export const useOffice=()=>useContext(OfficeContext)!
