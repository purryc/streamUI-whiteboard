import {convertToExcalidrawElements, FONT_FAMILY} from '@excalidraw/excalidraw';

export const C={ink:'#25334a',muted:'#65758d',line:'#9cabc0',blue:'#2563eb',paper:'#f7f9fc',white:'#ffffff'};
export const catalog=[
  {type:'node-card',name:'节点卡片',en:'NodeCard',label:'新步骤'},
  {type:'decision-node',name:'判断节点',en:'DecisionNode',label:'是否满足条件？'},
  {type:'terminal-node',name:'起止节点',en:'TerminalNode',label:'开始'},
  {type:'actor-node',name:'角色节点',en:'ActorNode',label:'用户'},
  {type:'data-store-node',name:'数据存储',en:'DataStoreNode',label:'数据库'},
  {type:'container',name:'分组容器',en:'Container',label:'新分组'},
  {type:'connector',name:'连接线',en:'Connector',label:'连接'},
  {type:'annotation',name:'注释',en:'Annotation',label:'补充说明'},
];
const base={strokeColor:C.line,backgroundColor:C.white,fillStyle:'solid',strokeWidth:1.5,strokeStyle:'solid',roughness:0,opacity:100};
const font={fontFamily:FONT_FAMILY.Helvetica,fontSize:18,strokeColor:C.ink};
const uid=()=>crypto.randomUUID();

export function skeleton(type,x,y,label,providedId){
  const id=providedId||uid(),gid=`group-${id}`;
  const item=catalog.find(c=>c.type===type);
  const name=label||item?.label||'节点';
  const data={componentId:id,componentType:type};
  const root={...base,id,customData:{...data,role:'root'}};
  const textLabel={text:name,...font,customData:{...data,role:'label'}};
  const shape=(attrs)=>({...root,...attrs,x,y});
  const part=(suffix,attrs)=>({...base,id:`${id}-${suffix}`,customData:{...data,role:suffix},groupIds:[gid],...attrs});
  switch(type){
    case 'node-card':return [shape({type:'rectangle',width:208,height:82,roundness:{type:3},label:textLabel})];
    case 'decision-node':return [shape({type:'diamond',width:188,height:132,label:{...textLabel,fontSize:17}})];
    case 'terminal-node':return [shape({type:'rectangle',width:144,height:58,roundness:{type:3,value:29},label:textLabel})];
    case 'actor-node':return [
      shape({type:'rectangle',width:120,height:146,strokeColor:'transparent',backgroundColor:'transparent',groupIds:[gid],label:{...textLabel,verticalAlign:'bottom',fontSize:17}}),
      part('head',{type:'ellipse',x:x+42,y:y+6,width:36,height:36}),
      part('body',{type:'rectangle',x:x+24,y:y+54,width:72,height:50,roundness:{type:3,value:20}}),
    ];
    case 'data-store-node':return [
      part('bottom',{type:'ellipse',x,y:y+80,width:164,height:40}),
      shape({type:'rectangle',y,width:164,height:100,groupIds:[gid],label:{...textLabel,fontSize:17}}),
      part('top',{type:'ellipse',x,y:y-20,width:164,height:40}),
    ];
    case 'container':return [shape({type:'frame',width:440,height:260,name,children:[]})];
    case 'annotation':return [
      shape({type:'rectangle',width:208,height:126,strokeColor:'transparent',backgroundColor:'transparent',groupIds:[gid]}),
      part('outline',{type:'line',x,y,width:208,height:126,points:[[0,0],[184,0],[208,24],[208,126],[0,126],[0,0]],polygon:true}),
      part('fold',{type:'line',x:x+184,y,width:24,height:24,points:[[0,0],[0,24],[24,24]],backgroundColor:'transparent'}),
      part('label',{type:'text',x:x+18,y:y+44,text:name,...font,fontSize:17}),
    ];
    case 'connector':return [shape({type:'arrow',width:192,height:80,points:[[0,0],[96,0],[96,80],[192,80]],backgroundColor:'transparent',strokeColor:C.muted,roundness:{type:2},endArrowhead:'arrow',startArrowhead:null})];
    default:throw new Error('Unknown component type');
  }
}

export function makeComponent(type,x,y,label,id){
  const raw=skeleton(type,x,y,label,id);
  const elements=convertToExcalidrawElements(raw,{regenerateIds:false});
  const root=raw.find(e=>e.customData?.role==='root');
  return elements.map(e=>({...e,customData:{...root.customData,role:e.type==='text'?'label':'part',...e.customData},...(root.groupIds&&e.type==='text'?{groupIds:root.groupIds}:{})}));
}

export function sampleScene(){
  const items=[
    {...base,type:'frame',id:'sample-frame',x:512,y:106,width:590,height:390,name:'申请处理',children:['sample-check','sample-approve','sample-note','sample-note-outline','sample-note-fold','sample-note-label'],customData:{componentId:'sample-frame',componentType:'container',role:'root'}},
    ...skeleton('actor-node',48,168,'用户','sample-user'),
    ...skeleton('node-card',248,198,'提交资料','sample-submit'),
    ...skeleton('decision-node',550,174,'资料\n齐全？','sample-check'),
    ...skeleton('node-card',844,198,'进入审批','sample-approve'),
    ...skeleton('node-card',248,398,'补充资料','sample-complete'),
    ...skeleton('annotation',844,340,'需提交完整申请资料','sample-note'),
  ];
  const edge=(id,x,y,points,start,end,label)=>({...base,type:'arrow',id,x,y,points,start:{id:start},end:{id:end},endArrowhead:'arrow',backgroundColor:'transparent',strokeColor:C.muted,roundness:null,customData:{componentId:id,componentType:'connector',role:'root'},...(label?{label:{text:label,...font,fontSize:15}}:{})});
  items.push(
    edge('edge-user-submit',172,239,[[0,0],[72,0]],'sample-user','sample-submit'),
    edge('edge-submit-check',460,239,[[0,0],[86,0]],'sample-submit','sample-check'),
    edge('edge-check-approve',742,239,[[0,0],[98,0]],'sample-check','sample-approve','是'),
    edge('edge-check-complete',644,310,[[0,0],[0,129],[-184,129]],'sample-check','sample-complete','否'),
    edge('edge-complete-submit',352,394,[[0,0],[0,-110]],'sample-complete','sample-submit'),
  );
  const converted=convertToExcalidrawElements(items,{regenerateIds:false});
  const metadata=new Map(items.filter(i=>i.customData).map(i=>[i.id,i.customData]));
  return converted.map(e=>{
    const owner=e.containerId&&metadata.get(e.containerId);
    return owner?{...e,customData:{...owner,role:'label'}}:e;
  });
}

export const defaultAppState={theme:'light',viewBackgroundColor:C.paper,currentItemStrokeColor:C.line,currentItemBackgroundColor:C.white,currentItemFillStyle:'solid',currentItemRoughness:0,currentItemStrokeWidth:1.5,currentItemFontFamily:FONT_FAMILY.Helvetica,currentItemFontSize:18,currentItemRoundness:'round',gridSize:20,gridModeEnabled:false,frameRendering:{enabled:true,clip:false,name:true,outline:true}};

export function componentObjects(elements){
  return elements.filter(e=>!e.isDeleted&&(e.customData?.role==='root'||(!e.customData?.componentId&&!e.containerId))).map(e=>{
    const label=elements.find(t=>!t.isDeleted&&t.type==='text'&&(t.containerId===e.id||(e.customData?.componentId&&t.customData?.componentId===e.customData.componentId&&t.customData?.role==='label')));
    const type=e.customData?.componentType||e.type;
    const displayLabel=e.name||label?.originalText||label?.text||e.text||catalog.find(c=>c.type===type)?.name||({arrow:'连接线',rectangle:'矩形',ellipse:'椭圆',line:'线条',frame:'分组',freedraw:'自由绘制',image:'图片'}[type])||e.type;
    const semanticLabel=e.customData?.noteKind?displayLabel.replace(/^【[^】]+】\n?/, '').replace(/\n(?:负责人|截止)：[^\n]*/g,''):displayLabel;
    return {id:e.id,type,label:semanticLabel,element:e};
  });
}
