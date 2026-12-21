import test from 'node:test';import assert from 'node:assert/strict';import {Script} from 'node:vm';import {makeOperatorHTTP} from '../lib/blogger-bridge/operator-http.mjs';
const key='a'.repeat(40),env={BLOGGER_OPERATOR_UI:'YES',BLOGGER_OPERATOR_KEY:key,BLOGGER_APPROVAL_SIGNING_KEY:'b'.repeat(40)};
const headers={host:'blog-factory-omega.vercel.app',origin:'https://blog-factory-omega.vercel.app','content-type':'application/json'};
function setup(overrides={}){
 let calls=[];
 const h=makeOperatorHTTP({env:{...env,...overrides},operations:{status:async()=>({approvalCount:0}),review:async x=>{calls.push('review');return x.queueId},approveReview:async x=>{calls.push('approve');return x.confirmed}},listQueue:async()=>{calls.push('list');return []},readQueue:async()=>{calls.push('item');return {id:'q',title:'Title',content:'Text',sources:[]}}});
 async function request({method='POST',body={action:'list',key},head=headers}={}){const res={headers:{},setHeader(k,v){this.headers[k]=v},status(c){this.code=c;return this},json(d){this.data=d;return this},send(d){this.data=d;return this}};await h({method,headers:head,body},res);return res}
 return {request,calls};
}
test('GET shell contains valid script and no-store CSP',async()=>{const {request}=setup();const r=await request({method:'GET'});assert.equal(r.code,200);assert.equal(r.headers['Cache-Control'],'no-store');assert.match(r.headers['Content-Security-Policy'],/frame-ancestors 'none'/);const script=r.data.match(/<script nonce="[^"]+">([\s\S]*?)<\/script>/)[1];new Script(script);assert.ok(!r.data.includes(key))});
test('wrong origin, wrong key and wrong host rejected before lookup',async()=>{const {request,calls}=setup();assert.equal((await request({head:{...headers,origin:'https://evil.example'}})).code,403);assert.equal((await request({body:{action:'list',key:'wrong'}})).code,403);assert.equal((await request({head:{...headers,host:'preview.example'}})).code,403);assert.deepEqual(calls,[])});
test('review interface closed unless enabled and distinct keys configured',async()=>{for(const changes of [{BLOGGER_OPERATOR_UI:'NO'},{BLOGGER_APPROVAL_SIGNING_KEY:key}]){const {request,calls}=setup(changes);assert.equal((await request()).code,503);assert.deepEqual(calls,[])}});
test('operator may list, retrieve, review and record approval; execute is not exposed',async()=>{const {request,calls}=setup();for(const action of ['list','item','review','approve'])assert.equal((await request({body:{action,key,queueId:'q',confirmed:true}})).code,200);assert.equal((await request({body:{action:'execute',key,queueId:'q'}})).code,400);assert.deepEqual(calls,['list','item','review','approve'])});

test('live switch alone cannot enable first-test job',async()=>{const {request}=setup({BLOGGER_BRIDGE_LIVE:'YES'});const r=await request({body:{action:'status',key}});assert.equal(r.code,200);assert.equal(r.data.execution.enabled,false)});
