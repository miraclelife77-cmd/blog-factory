import test from 'node:test';import assert from 'node:assert/strict';import {probeStorage} from '../lib/blogger-bridge/storage-probe.mjs';
class Precondition extends Error{}
function mock({staleAllowed=false}={}){
 let current=null,etag=0,removed=false;
 return {async put(path,value,options){assert.match(path,/^blogger-ops-probe\//);assert.equal(options.ttlDays,1);assert.equal(options.access,'private');if(current!==null&&!options.allowOverwrite)throw Error('collision');if(options.ifMatch&&options.ifMatch!==String(etag)&&!staleAllowed)throw new Precondition();current=value;return {etag:String(++etag)}},async get(path,options){assert.equal(options.useCache,false);return {statusCode:200,blob:{etag:String(etag)},stream:new Response(current).body}},async del(path,options){assert.equal(options.ifMatch,String(etag));removed=true;current=null},isPrecondition:e=>e instanceof Precondition,removed:()=>removed};
}
test('private isolated storage probe verifies CAS and cleanup',async()=>{const b=mock();assert.deepEqual(await probeStorage(b),{created:true,duplicateBlocked:true,staleWriteBlocked:true,consistentRead:true,cleanupRequested:true});assert.ok(b.removed())});
test('probe fails if stale write not rejected',async()=>{const b=mock({staleAllowed:true});await assert.rejects(probeStorage(b),/stale ETag/);assert.equal(b.removed(),false)});
