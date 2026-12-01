// Optional server module. The static offline application has no dependency on it.
import {onRequestGet as health} from './archive/health.mjs'
import {onRequestGet as klines} from './archive/klines.mjs'
import {onRequestGet as depth} from './archive/depth.mjs'
import {onRequestGet as funding} from './archive/funding.mjs'
import {onRequestGet as multi} from './archive/multi.mjs'
const handlers = new Map([['klines',klines],['depth',depth],['funding',funding],['multi',multi]])
const error=(message,status)=>Response.json({error:message},{status,headers:{'Cache-Control':'no-store'}})
const intervals=new Set(['1s','1m','3m','5m','15m','30m','1h','2h','4h','6h','8h','12h','1d','3d','1w','1M'])
export async function handleArchiveRequest(request,env={}){
  let url
  try {url=new URL(request.url)} catch {return error('Invalid request URL.',400)}
  if(!/^\/api\/[a-z]+$/.test(url.pathname))return error('Unknown API route.',404)
  if(request.method!=='GET')return error('Only read-only routes are available.',405)
  const route=url.pathname.slice(5)
  if(route==='health')return health()
  const handler=handlers.get(route)
  if(!handler)return error('Unknown API route.',404)
  if(env.CYPHR_ENABLE_READONLY!=='1')return error('External market data is disabled.',503)
  if(request.headers.get('X-Cyphr-Data-Opt-In')!=='1')return error('Market-data opt-in is required.',403)
  const allowed=new Set(['symbol',...(['klines','depth'].includes(route)?['limit']:[]),...(route==='klines'?['interval']:[])])
  const params=url.searchParams
  if([...params.keys()].some(k=>!allowed.has(k)||params.getAll(k).length!==1))return error('Unknown or repeated market-data parameter.',400)
  if(params.has('symbol')&&!/^[a-z0-9]{2,28}$/i.test(params.get('symbol')))return error('Invalid symbol.',400)
  if(params.has('limit')&&(!/^[1-9]\d{0,3}$/.test(params.get('limit'))||Number(params.get('limit'))>(route==='depth'?100:1000)))return error('Invalid limit.',400)
  if(params.has('interval')&&!intervals.has(params.get('interval')))return error('Invalid interval.',400)
  try {
    const response=await handler({request})
    if(!response.ok)return error('Market data unavailable.',502)
    const data=await response.json()
    if((route==='funding'&&[data.fundingRate,data.markPrice,data.openInterest,data.longShort].every(v=>v==null))||(route==='multi'&&data.avg==null))return error('Market data unavailable.',502)
    return Response.json(data,{headers:{'Cache-Control':'private, no-store','X-Cyphr-Observed-At':new Date().toISOString(),'X-Cyphr-Data-Origin':'external'}})
  } catch {return error('Market data unavailable.',502)}
}
