import test from 'node:test';import assert from 'node:assert/strict';
import {queueAccess,validAsset,validId,allowedImageMime,safeQueueHeaders} from '../lib/blogger-bridge/queue-auth.mjs';
import {readFileSync} from 'node:fs';import {Script,createContext} from 'node:vm';
const key='q'.repeat(40),env={BLOG_FACTORY_QUEUE_AUTH:'YES',BLOGGER_OPERATOR_KEY:key};
const origin='https://blog-factory-omega.vercel.app';
const req=(method='GET',headers={})=>({method,headers:{origin,...headers}});
test('protected GET and POST require operator key before work',()=>{for(const method of ['GET','POST']){assert.equal(queueAccess(req(method),env),401);assert.equal(queueAccess(req(method,{'x-blog-factory-queue-key':'wrong'}),env),401);assert.equal(queueAccess(req(method,{'x-blog-factory-queue-key':key}),env),0)}});
test('missing operator config fails closed, migration off preserves legacy',()=>{assert.equal(queueAccess(req(),{BLOG_FACTORY_QUEUE_AUTH:'YES'}),503);assert.equal(queueAccess(req(),{}),0)});
test('preflight and approved origins; reject foreign origin',()=>{assert.equal(queueAccess(req('OPTIONS'),env),204);assert.equal(queueAccess(req('GET',{origin:'https://miraclelife77-cmd.github.io','x-blog-factory-queue-key':key}),env),0);assert.equal(queueAccess(req('POST',{origin:'https://not-authorized.example','x-blog-factory-queue-key':key}),env),403)});
test('image and object path restrictions',()=>{for(const p of ['queue-assets/prep-123/00-thumbnail.png','queue-assets/queue-test/03-body.jpg','queue-assets/item/01-body.webp'])assert.equal(validAsset(p),true);for(const p of ['queue-assets/../x.png','blogger-auth-v02/token.sealed.json','queue-assets/id/01-body.svg','queue-assets/id/04-body.png'])assert.equal(validAsset(p),false);assert.equal(validId('a-b_1'),true);assert.equal(validId('../secret'),false);assert.equal(allowedImageMime('image/svg+xml'),false);assert.equal(allowedImageMime('image/jpeg'),true)});
test('CORS is exact, no cache or sniff',()=>{const h={};safeQueueHeaders(req(),{setHeader:(k,v)=>h[k]=v});assert.equal(h['Access-Control-Allow-Origin'],origin);assert.equal(h['Cache-Control'],'no-store');assert.equal(h['X-Content-Type-Options'],'nosniff')});
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const fragment=app.slice(app.indexOf('let queueAccessKey='),app.indexOf('function currentQueuePayload()'));
function browser(mock){const ctx=createContext({URL,Headers,Response,location:{href:origin},fetch:mock,console});new Script(fragment).runInContext(ctx);new Script("requestQueueKey=async()=>"+JSON.stringify(key)).runInContext(ctx);return ctx}
test('browser retries only auth challenge, key stays on canonical queue route',async()=>{
 const calls=[];const ctx=browser(async(url,options)=>{calls.push({url,options});return new Response(calls.length===1?'{"code":"QUEUE_AUTH_REQUIRED"}':'{}',{status:calls.length===1?401:200})});
 await ctx.queueFetch(origin+'/api/queue',{method:'POST',body:'{}'});
 assert.equal(calls.length,2);assert.equal(calls[0].options.headers.get('X-Blog-Factory-Queue-Key'),null);assert.equal(calls[1].options.headers.get('X-Blog-Factory-Queue-Key'),key);assert.equal(calls[1].options.redirect,'error');
 await ctx.queueFetch('https://custom.example/api/queue',{});assert.equal(calls[2].options.headers,undefined);
});
test('browser never retries uncertain network errors or unrelated errors',async()=>{let n=0;const ctx=browser(async()=>{n++;throw Error('network')});await assert.rejects(ctx.queueFetch(origin+'/api/queue',{method:'POST'}),/network/);assert.equal(n,1);const ctx2=browser(async()=>{n++;return new Response('{}',{status:500})});assert.equal((await ctx2.queueFetch(origin+'/api/queue')).status,500);assert.equal(n,2)});
