import test from 'node:test';
import assert from 'node:assert/strict';
import {linkedClient} from '../lib/blogger-linked-client.mjs';
import {seal,BLOG_ID,SCOPE,TOKEN_PATH} from '../lib/blogger-oauth.mjs';
const key='ab'.repeat(32),env={BLOGGER_BRIDGE_CONNECTED:'YES',BLOGGER_TOKEN_ENCRYPTION_KEY:key,GOOGLE_BLOGGER_CLIENT_ID:'test',GOOGLE_BLOGGER_CLIENT_SECRET:'test'};
const record={schema:'blogger-token/v2',blogId:BLOG_ID,ciphertext:seal({blogId:BLOG_ID,scopes:[SCOPE],refreshToken:'test-refresh'},key,'blogger-offline-token-v2:'+BLOG_ID)};
test('read-only linked client enforces private token path and has no posting capability',async()=>{let n=0;const c=await linkedClient({env,get:async (p,o)=>{assert.equal(p,TOKEN_PATH);assert.deepEqual(o,{access:'private'});return {statusCode:200,stream:JSON.stringify(record)}},fetchImpl:async()=>new Response(JSON.stringify(++n===1?{access_token:'test'}:{id:BLOG_ID,url:'https://neo-life-lab.blogspot.com'}))});assert.equal(n,2);assert.equal(c.draft,undefined);assert.equal(c.reserve,undefined);});
test('posting disabled unless separate flag; no token or network read',async()=>{let calls=0;await assert.rejects(linkedClient({env,posting:true,get:async()=>calls++,fetchImpl:async()=>calls++}),/publishing disabled/);assert.equal(calls,0);});
