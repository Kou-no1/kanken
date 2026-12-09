// バックアップの既存互換・異級拒否・破損・危険なキーの検査。
import assert from 'node:assert/strict';
import {stateFromBackup,BACKUP_LIMIT} from '../js/backup.js';
import {getDefaultState,configureStoreForGrade} from '../js/store.js';
import {readFile} from 'node:fs/promises';
const {grades}=JSON.parse(await readFile(new URL('../data/grades.json',import.meta.url),'utf8'));
for(const p of grades){
 configureStoreForGrade(p);
 const state=getDefaultState(),pack={format:'kanken-grade-backup',version:1,grade:p.grade,state};
 assert.deepEqual(stateFromBackup(pack,p),state);
 assert.throws(()=>stateFromBackup({...pack,version:2},p));
 assert.throws(()=>stateFromBackup({...pack,state:{...state,grade:p.grade===4?5:4}},p));
 assert.throws(()=>stateFromBackup({...pack,grade:p.grade===4?5:4},p));
 assert.throws(()=>stateFromBackup({...pack,state:{}},p));
 assert.throws(()=>stateFromBackup({...pack,state:{...state,learning:null}},p));
 assert.throws(()=>stateFromBackup({...pack,state:{...state,stats:{sessions:null}}},p));
 assert.throws(()=>stateFromBackup({...pack,state:{...state,srs:JSON.parse('{"__proto__":{"x":1}}')}},p));
 assert.throws(()=>stateFromBackup({...pack,state:{...state,version:4}},p));
}
const legacy={version:2,learning:{completedSteps:7},srs:{}};
assert.deepEqual(stateFromBackup(legacy,{grade:4}),legacy);
assert.throws(()=>stateFromBackup(legacy,{grade:5}));
assert.throws(()=>stateFromBackup({format:'unknown',srs:{}},{grade:4}));
assert.ok(BACKUP_LIMIT>=10*1024*1024);
process.stdout.write('backup checks passed\n');
