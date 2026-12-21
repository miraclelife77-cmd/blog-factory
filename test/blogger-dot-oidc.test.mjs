import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {verifyDotStatus,verifyDotOperations} from '../lib/blogger-bridge/dot-oidc.mjs';
import {makeAgentHTTP} from '../lib/blogger-bridge/execution-http.mjs';
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const jwk={...publicKey.export({format:'jwk'}),kid:'test',alg:'RS256',use:'sig'};
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const now=Date.now(),sec=Math.floor(now/1000);
const claims={iss:'https://token.actions.githubusercontent.com',aud:'https://blog-factory-omega.vercel.app/dot-status',repository:'miraclelife77-cmd/blog-factory',repository_id:'1406564098',repository_owner_id:'296376926',actor_id:'296376926',ref:'refs/heads/main',event_name:'workflow_dispatch',workflow_ref:'miraclelife77-cmd/blog-factory/.github/workflows/dot-status.yml@refs/heads/main',runner_environment:'github-hosted',iat:sec,nbf:sec,exp:sec+300};
function token(changes={},header={}){
 const a=b64({alg:'RS256',kid:'test',...header})+'.'+b64({...claims,...changes});
 return 'Bearer '+a+'.'+sign('RSA-SHA256',Buffer.from(a),privateKey).toString('base64url');
}
const opts={clock:()=>now,fetchImpl:async url=>{assert.equal(url,'https://token.actions.githubusercontent.com/.well-known/jwks');return Response.json({keys:[jwk]})}};
test('GitHub status identity validates signature, scope and expiry',async()=>{
 assert.equal(await verifyDotStatus(token(),opts),true);
 for(const c of [{iss:'evil'},{aud:'wrong'},{repository_id:'other'},{actor_id:'other'},{ref:'refs/heads/other'},{workflow_ref:'other'},{event_name:'pull_request'},{runner_environment:'self-hosted'},{exp:sec-1},{iat:sec-601},{nbf:sec+60}])assert.equal(await verifyDotStatus(token(c),opts),false);
 assert.equal(await verifyDotStatus(token({},{alg:'none'}),opts),false);
 const t=token().split('.');t[2]='A'.repeat(342);assert.equal(await verifyDotStatus(t.join('.'),opts),false);
});
test('OIDC probe exposes no ledger data and does not unlock posting',async()=>{
 let reads=0,writes=0;
 const handler=makeAgentHTTP({env:{BLOGGER_AGENT_ENABLED:'NO'},oidcVerify:async a=>a==='Bearer valid',operations:{status:async()=>{reads++;return {secret:'not returned'}},createApprovedDraft:async()=>writes++,reserveApprovedDraft:async()=>writes++}});
 const req=async(body,authorization='Bearer valid')=>{const r={setHeader(){},status(code){this.code=code;return this},json(data){this.data=data;return this}};await handler({method:'POST',headers:{host:'blog-factory-omega.vercel.app','content-type':'application/json',authorization},body},r);return r};
 const valid=await req({action:'oidc-status'});assert.equal(valid.code,200);assert.deepEqual(valid.data,{ok:true,scope:'status-only'});
 assert.equal((await req({action:'oidc-status'},'Bearer invalid')).code,403);
 assert.equal((await req({action:'oidc-status',queueId:'not-allowed'})).code,403);
 for(const action of ['status','draft','reserve','verify','approve'])assert.equal((await req({action})).code,503);
 assert.equal(reads,1);assert.equal(writes,0);
});

test('private operations identity cannot use public identity and rejects changed visibility',async()=>{
 const privateClaims={aud:'https://blog-factory-omega.vercel.app/dot-operations',repository:'miraclelife77-cmd/blog-factory-operations',repository_id:'1505717031',repository_visibility:'private',event_name:'issues',workflow_ref:'miraclelife77-cmd/blog-factory-operations/.github/workflows/dot-operations.yml@refs/heads/main'};
 assert.equal(await verifyDotOperations(token(privateClaims),opts),true);
 assert.equal(await verifyDotStatus(token(privateClaims),opts),false);
 assert.equal(await verifyDotOperations(token(),opts),false);
 for(const c of [{repository_visibility:'public'},{actor_id:'other'},{event_name:'workflow_dispatch'},{ref:'refs/heads/untrusted'}])assert.equal(await verifyDotOperations(token({...privateClaims,...c}),opts),false);
});
test('private operations endpoint checks identity, read-only shape and live gate',async()=>{
 let writes=0;
 const env={BLOGGER_BRIDGE_LIVE:'NO'},digest='a'.repeat(64);
 const handler=makeAgentHTTP({env,opsVerify:async a=>a==='Bearer private',operations:{status:async()=>({locked:false,approvedJobs:[{queueId:'queue-a',approvalDigest:digest,scheduledKst:'future',state:'APPROVED',title:'omit me'}]}),verify:async({queueId})=>({queueId,observedStatus:'SCHEDULED'}),executeDotApproved:async({queueId})=>{writes++;return {queueId,state:'SCHEDULE_CONFIRMED'}}}});
 const req=async(body,authorization='Bearer private')=>{const r={setHeader(){},status(code){this.code=code;return this},json(data){this.data=data;return this}};await handler({method:'POST',headers:{host:'blog-factory-omega.vercel.app','content-type':'application/json',authorization},body},r);return r};
 const status=await req({action:'oidc-ops-status'});assert.equal(status.code,200);assert.equal(status.data.live,false);assert.equal(status.data.jobs[0].title,undefined);
 assert.equal((await req({action:'oidc-ops-status'},'Bearer public')).code,403);
 assert.equal((await req({action:'oidc-ops-verify',queueId:'queue-a'})).code,200);
 assert.equal((await req({action:'oidc-ops-reserve',queueId:'queue-a',approvalDigest:digest})).code,503);
 env.BLOGGER_DOT_LIVE='YES';env.BLOGGER_BRIDGE_LIVE='YES';
 assert.equal((await req({action:'oidc-ops-reserve',queueId:'queue-a',approvalDigest:digest,body:'unapproved'})).code,400);
 assert.equal((await req({action:'oidc-ops-reserve',queueId:'queue-a',approvalDigest:digest})).code,200);
 assert.equal(writes,1);
});
