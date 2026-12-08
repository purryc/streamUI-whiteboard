import {types} from './project.js';
export const noteLabels={idea:'观点',fact:'事实',question:'问题',risk:'风险',decision:'决策',action:'待办'};
const fail=message=>{throw Error(message);};
export const mergeSources=(a=[],b=[])=>[...new Map([...a,...b].map(s=>[`${s.utteranceId}:${s.revision}:${s.start}:${s.end}`,s])).values()];
// Validate the whole transaction before touching the editable scene.
export function validateTransaction(tx,board,request,objects){
 if(tx.type!=='transaction.commit'||tx.boardId!==board.id||tx.mode!==request.mode||tx.sessionId!==request.sessionId||tx.requestId!==request.requestId||tx.epoch!==board.streamEpoch||tx.epoch!==request.epoch)return {skip:true};
 if(board.applied.includes(tx.eventId))return {skip:true};
 const f=board.fragments.find(f=>f.id===tx.utteranceId);if(!f||tx.utteranceId!==request.utterance.id||tx.utteranceRevision!==request.utterance.revision||tx.requestText!==request.utterance.text)return {skip:true};
 if(f.revision<tx.utteranceRevision||!f.text.startsWith(tx.requestText))return {skip:true};
 if(!tx.source||tx.requestText.slice(tx.source.start,tx.source.end)!==tx.source.quote||!tx.source.quote)fail('模型结果缺少有效原话，文字已保留');
 if(!Array.isArray(tx.events)||!tx.events.length||tx.events.length>12||typeof tx.eventId!=='string'||!tx.expectedVersions)fail('模型事件格式无效');
 const known=new Map(objects.map(o=>[o.id,o]));const check=id=>{if(board.tombstones[id])fail('该内容已撤销或删除，自动结果已保留在原话中');};
 for(const [id,v] of Object.entries(tx.expectedVersions)){check(id);if(!known.has(id)||(board.objectVersions[id]||0)!==v)fail('相关对象已被修改，文字已保留，请重试');}
 // A newer model revision can exist even when no manual edit happened.
 for(const e of tx.events){const id=e.block?.id||e.edge?.id||e.id;const old=known.get(id);if(e.type!=='source.attach'&&old?.sources?.some(s=>s.utteranceId===tx.utteranceId&&s.revision>tx.utteranceRevision))return {skip:true};}
 const operations=[],metadata={};const sourceIds=[f.id];
 const protectedEdit=(id,authorized)=>{const o=known.get(id);if(o&&board.locks[id]&&!authorized)fail('已保留你的手动修改，请明确指定要修改的内容');};
 for(const e of tx.events){
  const data=e.block||e.edge;const id=data?.id||e.id;if(typeof id!=='string'||!id||id.length>120)fail('模型对象编号无效');check(id);
  if(e.type==='block.upsert'){
   const b=e.block,old=known.get(id);if(!types.includes(b.type)||b.type==='connector'||typeof b.label!=='string'||!b.label.trim()||b.label.length>350)fail('模块数据无效');
   if(b.noteKind!=null&&!noteLabels[b.noteKind])fail('便签类型无效');if(old&&!Object.hasOwn(tx.expectedVersions,id))fail('更新缺少对象版本');protectedEdit(id,b.authorizedEdit);
   if(old&&old.type!==b.type)fail('对象类型已改变');
   operations.push({kind:old?'update':'add',id,type:b.type,label:b.label,sourceIds,authorizedEdit:!!b.authorizedEdit,noteKind:b.noteKind,fields:b.fields});
   metadata[id]={...b,sources:mergeSources(old?.sources,b.sources),transactionId:tx.transactionId};known.set(id,{...old,...b});
  }else if(e.type==='edge.upsert'){
   const edge=e.edge,old=known.get(id);if(old){if(old.type!=='connector'||!Object.hasOwn(tx.expectedVersions,id))fail('连接修订缺少版本');protectedEdit(id,false);}for(const endpoint of [edge.from,edge.to]){check(endpoint);if(!known.has(endpoint))fail('连接对象已不存在');}if(edge.from===edge.to)fail('连接目标无效');
   operations.push({kind:'connect',...edge,sourceIds});metadata[id]={...edge,sources:mergeSources(old?.sources,edge.sources),type:'connector',transactionId:tx.transactionId};known.set(id,{...edge,type:'connector'});
  }else if(e.type==='source.attach'){
   const old=known.get(id);if(!old)fail('原话对应对象不存在');metadata[id]={...(metadata[id]||{}),sources:mergeSources(old.sources,e.sources)};
  }else if(e.type==='group.assign'){
   const o=known.get(id),g=known.get(e.groupId);check(e.groupId);if(!o||g?.type!=='container')fail('主题分组不存在');
   if(o.groupId!==e.groupId){protectedEdit(id,e.authorizedEdit);operations.push({kind:'update',id,label:o.label,noteKind:o.noteKind,fields:o.fields,groupId:e.groupId,sourceIds,authorizedEdit:!!e.authorizedEdit});o.groupId=e.groupId;}
  }else if(e.type==='edge.remove'){const old=known.get(id);if(old?.type!=='connector'||old.origin?.utteranceId!==tx.utteranceId||old.origin?.slot!==tx.slot||!Object.hasOwn(tx.expectedVersions,id))fail('不能自动移除这条连接');protectedEdit(id,false);operations.push({kind:'delete',id,sourceIds});known.delete(id);
  }else if(e.type==='block.remove'){
   if(!e.authorizedEdit||id!==request.targetId||!known.has(id))fail('删除缺少明确的选中目标');operations.push({kind:'delete',id,sourceIds});known.delete(id);
  }else fail('不支持的模型事件');
 }
 return {operations,metadata,sourceIds};
}
export function semanticSnapshot(objects,board){return Object.fromEntries(objects.map(o=>[o.id,{...o,manualVersion:board.objectVersions[o.id]||0,locked:!!board.locks[o.id]}]));}
