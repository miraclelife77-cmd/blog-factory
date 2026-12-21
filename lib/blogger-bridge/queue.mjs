import {checkQueue} from './core.mjs';
// Matches api/queue.js GET by id (private Blob key), bypasses unauthenticated HTTP proxy.
// In production inject @vercel/blob get from server-only runtime; no imports or secrets needed for offline tests.
export async function readPrivateQueue(id,get){if(!/^[a-zA-Z0-9_-]{1,80}$/.test(id))throw new Error('invalid queue id');const r=await get('queue/'+id+'.json',{access:'private'});if(!r||r.statusCode!==200)throw new Error('queue item not available');const item=JSON.parse(await new Response(r.stream).text());if(item.id!==id)throw new Error('queue id mismatch');checkQueue(item);return item;}
