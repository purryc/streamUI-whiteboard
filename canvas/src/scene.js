import {convertToExcalidrawElements,newElementWith} from '@excalidraw/excalidraw';
import {layoutAdditions,routeConnection} from './layout';
import {noteLabels,mergeSources} from './stream-protocol';
import {makeComponent,componentObjects,C} from './components';
export const objectsOf=(elements)=>componentObjects(elements).map(o=>({id:o.id,type:o.type,label:o.label,groupId:o.element.frameId||null,x:o.element.x,y:o.element.y,width:o.element.width,height:o.element.height,sourceIds:o.element.customData?.sourceIds||[],sources:o.element.customData?.sources||[],origin:o.element.customData?.origin||null,noteKind:o.element.customData?.noteKind||null,fields:o.element.customData?.fields||{},transactionId:o.element.customData?.transactionId||null,relation:o.element.customData?.relation||null,...(o.type==='connector'?{from:o.element.startBinding?.elementId,to:o.element.endBinding?.elementId}:{})}));
export const sceneSignature=(elements)=>JSON.stringify(elements);
const wrap=(text,n=13)=>text.split('\n').flatMap(line=>{const a=Array.from(line);return a.length?Array.from({length:Math.ceil(a.length/n)},(_,i)=>a.slice(i*n,(i+1)*n).join('')):[''];}).join('\n');
const member=(e,id)=>e.id===id||e.containerId===id||e.customData?.componentId===id;
export function applyOperations(elements,operations,board,request){
 let next=elements.map(e=>({...e,boundElements:e.boundElements?.map(b=>({...b}))}));
 const positions=request.mode==='flow'?layoutAdditions(operations,objectsOf(next)):{};
 const lookup=id=>next.find(e=>e.id===id&&!e.isDeleted);
 const targetEdit=request.targetId&&/(改|换|移|修改|更名|rename|change|replace|move|update)/i.test(request.fragments.map(f=>f.text).join(' '));
 for(const op of operations){
  const root=lookup(op.id);
  if(root&&board.locks[op.id]&&!(targetEdit&&request.targetId===op.id)&&op.kind!=='delete'&&!op.authorizedEdit){
   // Duplicate utterances can add provenance without replacing protected content.
   if(root.customData?.noteDesign&&op.noteKind){next=next.map(e=>e.id===op.id?newElementWith(e,{backgroundColor:noteColors[op.noteKind]}):e);const badge=next.find(e=>e.customData?.componentId===op.id&&e.customData?.role==='badge');if(badge)next=next.map(e=>e.id===badge.id?newElementWith(e,{text:noteLabels[op.noteKind],originalText:noteLabels[op.noteKind]}):e);}
   next=next.map(e=>e.id===op.id?newElementWith(e,{customData:{...e.customData,sourceIds:[...new Set([...(e.customData?.sourceIds||[]),...op.sourceIds])]}}):e);continue;
  }
  if(op.kind==='add'){
   const objs=objectsOf(next);const group=op.groupId&&lookup(op.groupId);
   const count=group?objs.filter(o=>o.groupId===group.id).length:objs.filter(o=>o.type!=='container'&&o.type!=='connector').length;
   let x=group?group.x+28:100+(count%4)*300,y=group?Math.max(group.y+64,...next.filter(e=>e.frameId===group.id&&!e.isDeleted).map(e=>e.y+e.height+24)):100+Math.floor(count/4)*220;
   if(positions[op.id]&&!group){x=positions[op.id].x;y=positions[op.id].y;}
   if(op.type==='container'){x=80+objs.filter(o=>o.type==='container').length*900;y=80;}
   let added;
   if(op.type==='annotation'){
    added=makeSticky(op.id,x,y,op.label,op.noteKind,op.fields);
   }else added=makeComponent(op.type,x,y,op.label,op.id);
   added=added.map(e=>({...e,frameId:group?.id||null,customData:{...e.customData,componentId:op.id,componentType:op.type,role:e.id===op.id?'root':e.customData?.role==='badge'?'badge':e.type==='text'?'label':'part',sourceIds:op.sourceIds},...(e.id===op.id&&op.type==='container'?{width:800,height:240}:{})}));
   // Frames precede children so native object selection stays independent.
   if(op.type==='container')next.unshift(...added);else next.push(...added);
  }else if(op.kind==='update'){
   if(!root)throw Error('修改对象已不存在');
   const parts=next.filter(e=>member(e,op.id));const text=parts.find(e=>e.type==='text'&&e.customData?.role!=='badge');
   if(root.type==='text')next=next.map(e=>e.id===root.id?newElementWith(e,{text:op.label,originalText:op.label}):e);
   else if(root.type==='frame')next=next.map(e=>e.id===root.id?newElementWith(e,{name:op.label}):e);
   else if(text){const body=root.customData?.noteKind||op.noteKind?noteBody(op.label,op.noteKind??root.customData?.noteKind,op.fields??root.customData?.fields):op.label;const value=wrap(body,root.type==='diamond'?9:11);const height=value.split('\n').length*(text.fontSize||17)*1.25;const rootHeight=Math.max(root.height,height+(root.customData?.noteDesign?64:32));next=next.map(e=>e.id===root.id?newElementWith(e,{height:rootHeight}):e);
    next=next.map(e=>e.id===text.id?newElementWith(e,{text:value,originalText:body,height,y:root.y+Math.max(14,(rootHeight-height)/2)}):e);
   }
   if(op.groupId!==undefined&&op.groupId!==root.frameId){const group=op.groupId&&lookup(op.groupId);const siblings=objectsOf(next).filter(o=>o.groupId===op.groupId&&o.id!==op.id);const index=siblings.length;const row=Math.floor(index/3);const priorRows=siblings.slice(0,row*3);const dx=group?group.x+28+(index%3)*248-root.x:0,dy=group?(row?Math.max(group.y+64,...priorRows.map(o=>o.y+o.height+24)):group.y+64)-root.y:0;next=next.map(e=>member(e,op.id)?newElementWith(e,{x:e.x+dx,y:e.y+dy,frameId:group?.id||null}):e);}
   if(root.customData?.noteDesign&&op.noteKind){next=next.map(e=>e.id===op.id?newElementWith(e,{backgroundColor:noteColors[op.noteKind]}):e);const badge=next.find(e=>e.customData?.componentId===op.id&&e.customData?.role==='badge');if(badge)next=next.map(e=>e.id===badge.id?newElementWith(e,{text:noteLabels[op.noteKind],originalText:noteLabels[op.noteKind]}):e);}
   next=next.map(e=>e.id===op.id?newElementWith(e,{customData:{...e.customData,sourceIds:[...new Set([...(e.customData?.sourceIds||[]),...op.sourceIds])]}}):e);
  }else if(op.kind==='connect'){
   const a=lookup(op.from),b=lookup(op.to);if(!a||!b)throw Error('连接对象已不存在');if(root)next=next.filter(e=>!member(e,op.id));
   const routed=routeConnection(a,b,objectsOf(next).filter(o=>o.type!=='connector'&&o.type!=='container'));const {x,y,points}=routed;
   const raw={id:op.id,type:'arrow',x,y,points,strokeColor:C.muted,strokeWidth:1.5,roughness:0,endArrowhead:'arrow',...(op.label?{label:{text:op.label,fontFamily:2,fontSize:15}}:{}),customData:{componentId:op.id,componentType:'connector',role:'root',sourceIds:op.sourceIds}};
   const edge=convertToExcalidrawElements([raw],{regenerateIds:false}).map(e=>({...e,customData:{...raw.customData,role:e.type==='text'?'label':'root'},...(e.id===op.id?{...(root?{version:root.version+1}:{}),startBinding:{elementId:a.id,focus:0,gap:6},endBinding:{elementId:b.id,focus:0,gap:6}}:{})}));
   next=next.map(e=>[a.id,b.id].includes(e.id)?newElementWith(e,{boundElements:[...(e.boundElements||[]).filter(v=>v.id!==op.id),{id:op.id,type:'arrow'}]}):e);next.push(...edge);
  }else if(op.kind==='delete'){
   const removed=new Set(next.filter(e=>member(e,op.id)||e.startBinding?.elementId===op.id||e.endBinding?.elementId===op.id).map(e=>e.id));
   next=next.map(e=>removed.has(e.id)||removed.has(e.containerId)?newElementWith(e,{isDeleted:true}):e);
  }
 }
 for(const frame of next.filter(e=>e.type==='frame'&&!e.isDeleted&&!board.locks[e.id])){
  const children=next.filter(e=>e.frameId===frame.id&&!e.isDeleted);const height=Math.max(240,...children.map(e=>e.y+e.height-frame.y+30));next=next.map(e=>e.id===frame.id?newElementWith(e,{height}):e);
 }
 return syncStickyLabels(next);
}

export const noteColors={idea:'#FFE66C',fact:'#91BEF6',question:'#B2A0F0',risk:'#FFB367',decision:'#A6D9B7',action:'#FFE081'};
export function noteBody(label,kind,fields={}){return [label,kind==='action'&&fields?.owner?`负责人：${fields.owner}`:null,kind==='action'&&fields?.due?`截止：${fields.due}`:null].filter(Boolean).join('\n');}
export function makeSticky(id,x,y,label,kind,fields={}){
 const body=noteBody(label,kind,fields),height=Math.max(224,body.split('\n').reduce((n,line)=>n+Math.max(1,Math.ceil(Array.from(line).length/11)),0)*23+70),groupIds=[`sticky-${id}`];
 const data={componentId:id,componentType:'annotation',noteKind:kind||null,noteDesign:2,fields};
 const els=convertToExcalidrawElements([{id,type:'rectangle',x,y,width:224,height,strokeColor:'transparent',backgroundColor:noteColors[kind]||'#FFE66C',fillStyle:'solid',strokeWidth:1,roughness:0,roundness:null,groupIds,label:{text:body,fontFamily:2,fontSize:18,strokeColor:'#28303B',textAlign:'center',verticalAlign:'middle'},customData:{...data,role:'root'}},{id:`${id}-kind`,type:'text',x:x+182,y:y+height-28,text:noteLabels[kind]||'未分类',fontFamily:2,fontSize:12,strokeColor:'#42464D',opacity:72,textAlign:'right',groupIds,customData:{...data,role:'badge'}}],{regenerateIds:false});
 return syncStickyLabels(els.map(e=>({...e,groupIds,customData:{...data,role:e.id===id?'root':e.id===`${id}-kind`?'badge':'label'}})));
}
export function syncStickyLabels(elements){
 let changed=false;const roots=new Map(elements.filter(e=>!e.isDeleted&&e.customData?.noteDesign===2&&e.customData?.role==='root').map(e=>[e.id,e]));
 const next=elements.map(e=>{if(e.isDeleted||e.customData?.role!=='badge')return e;const r=roots.get(e.customData.componentId);if(!r)return e;const a=r.angle||0,dx=r.width/2-14-e.width/2,dy=r.height/2-14-e.height/2;
 const x=r.x+r.width/2+dx*Math.cos(a)-dy*Math.sin(a)-e.width/2,y=r.y+r.height/2+dx*Math.sin(a)+dy*Math.cos(a)-e.height/2;
 if(Math.abs(e.x-x)<.1&&Math.abs(e.y-y)<.1&&e.angle===a&&e.frameId===r.frameId)return e;changed=true;return newElementWith(e,{x,y,angle:a,frameId:r.frameId});});
 return changed?next:elements;
}
// Presentation migration keeps semantic IDs, source data and manual placement.
export function migrateStickyNotes(board){
 let elements=board.elements;let changed=false;const migrated=new Set();
 for(const root of elements.filter(e=>!e.isDeleted&&e.customData?.componentType==='annotation'&&e.customData?.role==='root'&&e.customData?.noteDesign!==2)){
  const body=elements.find(e=>!e.isDeleted&&e.type==='text'&&(e.containerId===root.id||e.customData?.componentId===root.id));if(!body)continue;
  const kind=root.customData.noteKind,original=(body.originalText||body.text).replace(/^【(?:观点|事实|问题|风险|决策|待办)】\n?/,'');
  const locked=board.locks[root.id]||board.locks[root.frameId];const height=locked?root.height:Math.max(224,body.height+70);const groupIds=[...new Set([...(root.groupIds||[]),`sticky-${root.id}`])];
  const badge=makeSticky(root.id,root.x,root.y,original,kind).find(e=>e.customData.role==='badge');
  elements=elements.map(e=>{if(e.id===root.id)return newElementWith(e,{height,groupIds,...(!locked?{roundness:null,strokeColor:'transparent',backgroundColor:noteColors[kind]||'#FFE66C'}:{}),customData:{...e.customData,noteDesign:2}});if(e.id===body.id)return newElementWith(e,{groupIds,text:original,originalText:original,...(!locked?{textAlign:'center',verticalAlign:'middle',x:root.x+5,y:root.y+(height-e.height)/2}:{}),customData:{...e.customData,componentId:root.id,componentType:'annotation',role:'label'}});return e;});
  elements.push({...badge,groupIds,frameId:root.frameId});migrated.add(root.id);changed=true;
 }
 if(changed){
  for(const frame of elements.filter(e=>!e.isDeleted&&e.type==='frame'&&!board.locks[e.id])){
   const notes=elements.filter(e=>!e.isDeleted&&e.frameId===frame.id&&e.customData?.role==='root');
   for(let i=0;i<notes.length;i++){const r=notes[i];if(!migrated.has(r.id)||board.locks[r.id])continue;const x=frame.x+28+(i%3)*248;let y=frame.y+64;const row=Math.floor(i/3);if(row)y=Math.max(...notes.slice(0,row*3).map(n=>n.y+n.height))+24;
    const protectedNotes=notes.filter(n=>board.locks[n.id]);while(protectedNotes.some(n=>x<n.x+n.width+12&&x+224+12>n.x&&y<n.y+n.height+12&&y+r.height+12>n.y))y+=248;
    const dx=x-r.x,dy=y-r.y;elements=elements.map(e=>member(e,r.id)?newElementWith(e,{x:e.x+dx,y:e.y+dy}):e);r.x=x;r.y=y;
   }
   const height=Math.max(frame.height,...notes.map(n=>n.y+n.height-frame.y+28)),width=Math.max(frame.width,...notes.map(n=>n.x+n.width-frame.x+28));elements=elements.map(e=>e.id===frame.id?newElementWith(e,{height,width}):e);
  }
  board.elements=syncStickyLabels(elements);board.revision++;
 }
return board;
}
export function attachMetadata(elements,metadata){return elements.map(e=>{const data=metadata[e.id];if(!data)return e;const {id,type,label,...rest}=data;return newElementWith(e,{customData:{...e.customData,...rest,sourceIds:[...new Set([...(e.customData?.sourceIds||[]),...(data.sources||[]).map(s=>s.utteranceId)])]}});});}
export function objectFingerprint(elements,id){return JSON.stringify(elements.filter(e=>!e.isDeleted&&(e.id===id||e.containerId===id||e.customData?.componentId===id)).map(e=>({id:e.id,x:e.x,y:e.y,width:e.width,height:e.height,angle:e.angle,text:e.originalText||e.text,name:e.name,frameId:e.frameId,points:e.points,strokeColor:e.strokeColor,backgroundColor:e.backgroundColor,fontSize:e.fontSize,fontFamily:e.fontFamily,strokeWidth:e.strokeWidth,strokeStyle:e.strokeStyle,fillStyle:e.fillStyle,opacity:e.opacity,roundness:e.roundness,startBinding:e.startBinding,endBinding:e.endBinding,startArrowhead:e.startArrowhead,endArrowhead:e.endArrowhead})));}
