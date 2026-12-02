export const RUN_KEY='for-content.run-record.v1';
// Separate from checkpoint snapshots: retry can never roll this ledger back.
export class RunRecord {
 constructor(storage=globalThis.localStorage){this.storage=storage;this.memory=null;}
 read(){try{const d=JSON.parse(this.storage.getItem(RUN_KEY));if(d?.version===1&&typeof d.id==='string'&&Number.isSafeInteger(d.deaths)&&d.deaths>=0)return d;}catch{}return this.memory;}
 begin(id=globalThis.crypto?.randomUUID?.()||String(Date.now())){return this.write({version:1,id,deaths:0});}
 write(d){this.memory={...d};try{this.storage.setItem(RUN_KEY,JSON.stringify(d));this.failed=false;}catch{this.failed=true;}return this.memory;}
 ensure(id){const d=this.read();return d&&(!id||d.id===id)?d:this.begin(id);}
 death(id){const d=this.ensure(id);return this.write({...d,deaths:d.deaths+1});}
}
