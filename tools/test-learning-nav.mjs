// 初回・旧利用者・明示的な級選択、目的別導線の回帰検査。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolveGradeSelection,gradeGroups,initialChoiceMode,gradeCaption,gradeReason} from '../js/learning-nav.js';
import {initializeGrade,getRecordedGrades,gradeUrl} from '../js/grade-runtime.js';
import {renderHomeGuide,getHomeActions} from '../js/action-cards.js';
const root=new URL('../',import.meta.url),json=async p=>JSON.parse(await readFile(new URL(p,root),'utf8'));
const registry=await json('data/grades.json');
function testNav(assert,registry){
 const p=registry.grades;
 const scenarios=[
  [null,null,[],null,"choose"],["7",null,[],7,"explicit"],["2.5","4",[4],2.5,"explicit"],["1.5","6",[6],6,"saved"],["1",null,[],null,"choose"],[null,null,[4],4,"legacy"],[null,null,[7],7,"legacy"],[null,null,[4,7],null,"choose"],[null,"9",[4,7,9],9,"saved"],["bad","bad",[4],4,"legacy"],["",null,[],null,"choose"],[null,null,[1,4,4],4,"legacy"],["07",null,[],null,"choose"],["2e0",null,[],null,"choose"],[null,"2.5",[],2.5,"saved"]
 ];
 for(const [requested,saved,existing,g,source] of scenarios){const out=resolveGradeSelection(p,requested,saved,existing);assert.equal(out.grade,g);assert.equal(out.source,source);}
 const groups=gradeGroups(p);
 assert.equal(groups.length,3);
 assert.equal(groups.flatMap(x=>x.profiles).length,10);
 assert.equal(groups[0].profiles.map(p=>p.schoolYear).join(","),"1,2,3,4,5,6");
 assert.equal(groups[0].profiles.map(p=>p.grade).join(","),"10,9,8,7,6,5");
 assert.equal(gradeCaption(groups[0].profiles[0],"school"),"小学1年生");
 assert.equal(gradeCaption(groups[0].profiles[3],"exam"),"漢検7級");
 assert.equal(initialChoiceMode(null,true),"school");
 assert.equal(initialChoiceMode(groups[0].profiles[2],false),"school");
 assert.equal(initialChoiceMode(groups[1].profiles[0],false),"exam");
 assert.ok(gradeReason("review",{urgentCount:1}).includes("先に"));
 assert.ok(gradeReason("review",{dueCount:3}).includes("今日の復習"));
 assert.ok(gradeReason("step",{}).includes("新しい漢字"));
}
testNav(assert,registry);
const memory=new Map();let writes=[];
globalThis.localStorage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>{writes.push(k);memory.set(k,String(v));}};
globalThis.fetch=async()=>({ok:true,json:async()=>registry});
globalThis.window={location:new URL('https://example.test/kanken/')};
assert.equal(await initializeGrade(),null);assert.deepEqual(writes,[]);
const legacy='{"learning":{"completedSteps":7}}';memory.set('kanken4_progress_v2',legacy);
assert.equal((await initializeGrade()).grade,4);assert.equal(memory.get('kanken4_progress_v2'),legacy);
assert.deepEqual(writes,['kanken_selected_grade']);
assert.deepEqual(getRecordedGrades(),[4]);
window.location=new URL('https://example.test/kanken/?grade=7#/home');
assert.equal((await initializeGrade()).grade,7);assert.equal(memory.get('kanken4_progress_v2'),legacy);
assert.equal(memory.has('kanken7_progress_v2'),false);
assert.equal(new URL(gradeUrl(9)).searchParams.get('grade'),'9');
assert.equal(new URL(gradeUrl(9)).hash,'#/home');
for(const p of registry.grades){
 const opts={nextStepCount:4,stepNumber:1,stepDone:false,dueCount:0,urgentCount:0,durationMinutes:60,totalPoints:200};
 const html=renderHomeGuide(p,opts);
 assert.equal((html.match(/data-study-action=/g)||[]).length,getHomeActions(p,opts).length);
 assert.equal((html.match(/class="study-action [^"]*is-primary/g)||[]).length,1);
 assert.ok(html.indexOf('study-next-title')<html.indexOf('study-choices-title'));
 assert.ok(renderHomeGuide(p,{...opts,urgentCount:1,dueCount:1}).includes('もう一度取り組む問題'));
}
const main=await readFile(new URL('js/main.js',root),'utf8');
assert.ok(main.indexOf('if(!profile)')<main.indexOf('configureStoreForGrade(profile)'));
assert.ok(main.includes('renderGrades({outlet,initial:true})'));
assert.ok(main.includes('buildRouter().start()'));
const sw=await readFile(new URL('sw.js',root),'utf8');assert.ok(sw.includes('./js/learning-nav.js'));
process.stdout.write('learning navigation tests passed\n');
