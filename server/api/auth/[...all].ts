import { getAuth } from '../../utils/auth'

export default defineEventHandler((event) => getAuth().handler(toWebRequest(event)))
