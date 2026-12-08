import test from 'node:test';
import assert from 'node:assert/strict';
const core = await import('../src/project.js').catch(()=>({}));
test('project migrates the old scene without replacing it, modes remain independent',()=>{
 assert.equal(typeof core.createProject,'function');
 const p=core.createProject({elements:[{id:'old',type:'rectangle',x:1,y:2,width:20,height:20}],appState:{}});
 assert.equal(p.boards.flow.elements[0].id,'old'); assert.equal(p.boards.meeting.elements.length,0);
 assert.equal(core.validateProject(JSON.parse(JSON.stringify(p))).version,3);
});
test('malformed project fails before replacing current data',()=>{
 assert.equal(typeof core.validateProject,'function'); assert.throws(()=>core.validateProject({version:2,boards:{}}));
});
test('analysis refuses unknown references, invalid actions and invented source IDs',()=>{
 assert.equal(typeof core.validateOperations,'function');
 const req={objects:[],fragments:[{id:'f1',text:'注册过于繁琐'}]};
 assert.throws(()=>core.validateOperations({operations:[{kind:'connect',id:'e',from:'missing',to:'missing',sourceIds:['f1']}]},req));
 assert.throws(()=>core.validateOperations({operations:[{kind:'add',id:'n',type:'annotation',label:'x',sourceIds:['invented']}]},req));
 assert.equal(core.validateOperations({operations:[{kind:'add',id:'n',type:'annotation',label:'减少注册步骤',sourceIds:['f1']}]},req).operations.length,1);
});
test('invalid record maps are rejected without replacing data',()=>{const p=core.createProject();p.boards.flow.locks='invalid';assert.throws(()=>core.validateProject(p));});
test('negated deletion cannot authorize destructive operations',()=>{const req={targetId:'n',objects:[{id:'n',type:'node-card'}],fragments:[{id:'f',text:'不要删除选中的节点，只改为提交申请'}]};assert.throws(()=>core.validateOperations({operations:[{kind:'delete',id:'n',sourceIds:['f']}]},req));});
test('branch layout separates alternatives and routes loops below nodes',async()=>{const m=await import('../src/layout.js').catch(()=>({}));assert.equal(typeof m.layoutAdditions,'function');const ops=[...['a','b','c','d'].map(id=>({kind:'add',id,type:'node-card'})),...[['a','b'],['b','c'],['b','d'],['d','a']].map(([from,to])=>({kind:'connect',from,to}))];const pos=m.layoutAdditions(ops,[]);assert.ok(pos.c.y!==pos.d.y);assert.ok(pos.b.x>pos.a.x);assert.ok(pos.c.x>pos.b.x);const a={...pos.d,width:200,height:80},b={...pos.a,width:200,height:80};const route=m.routeConnection(a,b,[a,b]);assert.ok(route.points.length>=4);assert.ok(route.points.some(p=>p[1]+route.y>a.y+a.height));});
