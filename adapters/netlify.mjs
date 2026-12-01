import {handleArchiveRequest} from './readonly.mjs'
export default request=>handleArchiveRequest(request,{CYPHR_ENABLE_READONLY:process.env.CYPHR_ENABLE_READONLY})
export const config={path:'/api/*'}
