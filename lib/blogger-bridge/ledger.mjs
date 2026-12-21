import {mkdir,open,readFile,rename,unlink,readdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
const safe=id=>{if(!/^[a-zA-Z0-9_-]{1,80}$/.test(id))throw Error('invalid id');return id};
export class FileLedger{
 constructor(dir){this.dir=resolve(dir)}
 async withLock(id,fn){await mkdir(this.dir,{recursive:true,mode:0o700});const path=join(this.dir,'jobs.lock');let fd;try{fd=await open(path,'wx',0o600)}catch(e){throw Error('Lock exists; check for concurrent or interrupted job, do not remove automatically')};try{return await fn()}finally{await fd.close();await unlink(path)}}
 async load(id){try{return JSON.parse(await readFile(join(this.dir,safe(id)+'.json'),'utf8'))}catch(e){if(e.code==='ENOENT')return null;throw e}}
 async findDuplicate(plan){for(const file of await readdir(this.dir)){if(!file.endsWith('.json'))continue;const e=JSON.parse(await readFile(join(this.dir,file),'utf8'));if(e.queueId!==plan.queueId&&(e.titleKey===plan.titleKey||e.originalTitleKey===plan.originalTitleKey||e.bodyKey===plan.bodyKey))return e.queueId}return null}
 async save(entry){const path=join(this.dir,safe(entry.queueId)+'.json'),temp=path+'.'+randomUUID()+'.tmp';const fd=await open(temp,'wx',0o600);try{await fd.writeFile(JSON.stringify(entry,null,2));await fd.sync();}finally{await fd.close()};await rename(temp,path);}
}
