export const STORAGE_KEY='voice-diagram-canvas:project:v3';
export const V2_KEY='voice-diagram-canvas:project:v2';
export const LEGACY_KEY='voice-diagram-canvas:scene:v1';
export const types=['node-card','decision-node','terminal-node','actor-node','data-store-node','container','connector','annotation'];
export const modes=['flow','meeting'];
export const id=()=>crypto.randomUUID();
export function emptyBoard(name){return {id:id(),name,elements:[],appState:{},files:{},revision:0,fragments:[],pending:[],locks:{},draft:'',applied:[],semantic:{},objectVersions:{},tombstones:{},streamEpoch:0};}
export function createProject(old){const flow=emptyBoard(old?.name||'未命名流程图'); if(old)Object.assign(flow,{elements:old.elements,appState:old.appState||{},files:old.files||{}});return {type:'voice-canvas-project',version:3,active:'flow',boards:{flow,meeting:emptyBoard('未命名会议纪要')}};}
export function validateScene(scene){
 if(!scene||!Array.isArray(scene.elements)||scene.elements.length>20000)throw Error('画布文件不完整');
 const ids=new Set();for(const e of scene.elements){if(!e||typeof e.id!=='string'||ids.has(e.id)||!['rectangle','diamond','ellipse','arrow','line','freedraw','text','image','frame','magicframe','embeddable','iframe'].includes(e.type)||!['x','y','width','height'].every(k=>Number.isFinite(e[k])))throw Error('图形数据无效');for(const field of ['groupIds','boundElements','points'])if(e[field]!=null&&!Array.isArray(e[field]))throw Error('图形结构无效');if(e.points&&e.points.some(p=>!Array.isArray(p)||p.length!==2||p.some(n=>!Number.isFinite(n))))throw Error('连接线坐标无效');if(e.type==='text'&&(typeof e.text!=='string'||!Number.isFinite(e.fontSize)))throw Error('文字对象无效');ids.add(e.id);}return scene;
}
const record=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
export function validateProject(p){
 if(p?.type!=='voice-canvas-project'||![2,3].includes(p.version)||!modes.includes(p.active))throw Error('请选择有效的完整项目文件');
 for(const mode of modes){const b=p.boards?.[mode];validateScene(b);if(typeof b.name!=='string'||typeof b.id!=='string'||!Number.isInteger(b.revision)||!Array.isArray(b.fragments)||!Array.isArray(b.pending)||!Array.isArray(b.applied)||typeof b.draft!=='string'||!record(b.locks)||!record(b.files)||!record(b.appState)||Object.values(b.locks).some(v=>typeof v!=='boolean'))throw Error('项目数据不完整');const sources=new Set();for(const f of b.fragments){if(typeof f.id!=='string'||typeof f.text!=='string'||sources.has(f.id))throw Error('原话记录无效');sources.add(f.id);}if(b.pending.some(s=>!sources.has(s)))throw Error('待处理记录无效');}
 for(const b of Object.values(p.boards)){b.semantic??={};b.objectVersions??={};b.tombstones??={};b.streamEpoch??=0;if(!record(b.semantic)||!record(b.objectVersions)||!record(b.tombstones)||!Number.isInteger(b.streamEpoch))throw Error('语义数据无效');for(const f of b.fragments){f.revision??=1;f.revisions??=[{revision:f.revision,text:f.text,at:f.at}];f.final??=true;f.sessionId??='legacy';}}p.version=3;return p;
}
export function validateOperations(result,request){
 if(!result||!Array.isArray(result.operations)||result.operations.length>60)throw Error('生成结果不完整，请重试');
 const known=new Map(request.objects.map(o=>[o.id,o.type]));const sources=new Set(request.fragments.map(f=>f.id));
 for(const op of result.operations){
  if(!['add','update','connect','delete'].includes(op.kind)||typeof op.id!=='string'||!op.id||op.id.length>120)throw Error('生成操作无效');
  if(!Array.isArray(op.sourceIds)||!op.sourceIds.length||op.sourceIds.some(s=>!sources.has(s)))throw Error('生成结果缺少有效原话依据');
  if(op.kind==='add'||op.kind==='connect'){if(known.has(op.id))throw Error('生成结果使用重复对象编号');if(op.kind==='add'&&(!types.includes(op.type)||op.type==='connector'))throw Error('图形类型无效');known.set(op.id,op.kind==='connect'?'connector':op.type);}
  else if(!known.has(op.id))throw Error('修改对象不存在');
  if(op.kind==='add'||op.kind==='update'){if(typeof op.label!=='string'||!op.label.trim()||op.label.length>350)throw Error('便签文字无效');}
 }
 for(const op of result.operations){if(op.kind==='connect'&&(!known.has(op.from)||!known.has(op.to)||op.from===op.to))throw Error('连接对象不存在');if(op.groupId&&known.get(op.groupId)!=='container')throw Error('主题分组不存在');if(op.kind==='delete'&&(op.id!==request.targetId||!/(删除|删掉|移除|delete|remove)/i.test(request.fragments.filter(f=>op.sourceIds.includes(f.id)).map(f=>f.text).join(' '))||/(不要|别|不许|不能|不.*删|保留|do not|don't|never)/i.test(request.fragments.filter(f=>op.sourceIds.includes(f.id)).map(f=>f.text).join(' '))))throw Error('删除需要明确指定选中对象');}
 const consumed=result.consumedSourceIds??(result.defer?[...new Set(result.operations.flatMap(o=>o.sourceIds))]:request.fragments.map(f=>f.id));
 if(!Array.isArray(consumed)||consumed.some(s=>!sources.has(s))||result.operations.some(o=>o.sourceIds.some(s=>!consumed.includes(s))))throw Error('生成结果的片段归属无效');
 if(!result.defer&&consumed.length===0&&request.fragments.length)throw Error('生成结果未处理任何片段');
 return {operations:result.operations,consumedSourceIds:[...new Set(consumed)],defer:result.defer===true,message:typeof result.message==='string'?result.message.slice(0,160):''};
}
