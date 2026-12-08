import React,{useState,useRef,useEffect,useCallback} from 'react';
import {createRoot} from 'react-dom/client';
import {Excalidraw,CaptureUpdateAction,exportToSvg,serializeAsJSON,restore,viewportCoordsToSceneCoords} from '@excalidraw/excalidraw';
import {Mic,Pause,ArrowUp,Plus,MoreHorizontal,Layers,Scan,Undo2,Redo2,X,Workflow,StickyNote,ChevronDown,Check,MessageSquareText} from './icons';
import '@excalidraw/excalidraw/index.css';
import './style.css';
import './harmony.css';
import {catalog,makeComponent,defaultAppState,componentObjects,sampleScene} from './components';
import {STORAGE_KEY,V2_KEY,LEGACY_KEY,id,createProject,validateProject,validateScene} from './project';
import {objectsOf,sceneSignature,applyOperations,attachMetadata,objectFingerprint,migrateStickyNotes,syncStickyLabels} from './scene';
import {CanvasLive} from './live';
import {visibleCamera} from './camera';
import {jsonLines} from './stream-json';
import {SpeechScheduler} from './speech-scheduler';
import {validateTransaction,semanticSnapshot,noteLabels} from './stream-protocol';
const labels={flow:'流程图',meeting:'会议纪要'};
const download=(data,name,type='application/json')=>{const url=URL.createObjectURL(data instanceof Blob?data:new Blob([typeof data==='string'?data:JSON.stringify(data,null,2)],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
function load(){try{const saved=localStorage.getItem(STORAGE_KEY);if(saved)return {project:validateProject(JSON.parse(saved))};const v2=localStorage.getItem(V2_KEY);if(v2)return {project:validateProject(JSON.parse(v2))};const old=localStorage.getItem(LEGACY_KEY);if(old){const scene=validateScene(JSON.parse(old));return {project:createProject(scene)};}return {project:createProject()};}catch{return {project:createProject(),blocked:true,error:'本地数据未能恢复，原文件已保留。请导入完整项目，或在更多菜单新建项目。'};}}
function Board({mode,board,onChange,onReady}){
 const [initial]=useState(()=>{if(mode==='meeting')migrateStickyNotes(board);const restored=restore({elements:board.elements,appState:board.appState,files:board.files},null,null);return {...restored,appState:{...defaultAppState,...restored.appState,viewBackgroundColor:defaultAppState.viewBackgroundColor,frameRendering:{...defaultAppState.frameRendering,outline:mode!=='meeting'}},scrollToContent:!board.appState?.zoom};});
 return <Excalidraw initialData={initial} excalidrawAPI={api=>onReady(mode,api)} onChange={(els,state,files)=>onChange(mode,els,state,files)} langCode="zh-CN" UIOptions={{canvasActions:{loadScene:false,saveToActiveFile:false,export:false,changeViewBackgroundColor:false,toggleTheme:false}}}/>;
}
function App(){
 const [loaded]=useState(load);const project=useRef(loaded.project);const blocked=useRef(loaded.blocked);const [mode,setMode]=useState(loaded.project.active);const modeRef=useRef(mode);modeRef.current=mode;
 const [epoch,setEpoch]=useState(0);const [,tick]=useState(0);const redraw=()=>tick(n=>n+1);const [error,setError]=useState(loaded.error||'');const [saved,setSaved]=useState('已保存到本机');const [menu,setMenu]=useState(false);const [panel,setPanel]=useState(null);const [sourcesOpen,setSourcesOpen]=useState(false);const [phase,setPhase]=useState('idle');const [interim,setInterim]=useState({text:'',owner:null});const [status,setStatus]=useState({});const [statusKind,setStatusKind]=useState({});const [selected,setSelected]=useState({});
 const programmatic=useRef({});const scheduler=useRef(null);const follow=useRef(true);const apis=useRef({});const voice=useRef(null);const selections=useRef({});const jobs=useRef({});const attempts=useRef({});const saveTimer=useRef(null);const input=useRef(null);const stage=useRef(null);const handlers=useRef({});
 const board=project.current.boards[mode];const objects=componentObjects(board.elements);const target=objects.find(o=>o.id===selected[mode]);const live=phase==='listening'||phase==='starting';const pendingSource=board.fragments.find(f=>board.pending.includes(f.id));const visibleInterim=interim.owner?.mode===mode?interim.text:'';const composerText=(board.draftTouched||board.draft)?board.draft+visibleInterim:visibleInterim||pendingSource?.text||'';const sourceObject=objects.find(o=>o.id===sourcesOpen);
 const persist=useCallback(()=>{clearTimeout(saveTimer.current);saveTimer.current=setTimeout(()=>{if(blocked.current)return;try{localStorage.setItem(STORAGE_KEY,JSON.stringify(project.current));setSaved('已保存到本机');}catch{setSaved('保存失败，请导出项目');setError('本机存储空间不足，请导出完整项目。');}},300);},[]);
 const flushSave=()=>{if(!blocked.current)try{localStorage.setItem(STORAGE_KEY,JSON.stringify(project.current));}catch{setSaved('保存失败，请导出项目');setError('本机存储空间不足，请导出完整项目。');}};
 const ensureVisible=(m,items)=>{if(m!==modeRef.current||!follow.current)return;const api=apis.current[m],rect=stage.current?.getBoundingClientRect();if(!api||!rect)return;const camera=visibleCamera(items,api.getAppState(),rect.width,rect.height);if(camera)api.updateScene({appState:camera,captureUpdate:CaptureUpdateAction.NEVER});};
 const setModeStatus=(m,text,kind='info')=>{setStatus(s=>({...s,[m]:text}));setStatusKind(s=>({...s,[m]:kind}));};
 const requestFor=(m,b,f)=>({requestId:id(),mode:m,boardId:b.id,epoch:b.streamEpoch,sessionId:f.sessionId,utterance:{id:f.id,revision:f.revision,text:f.text,final:f.final},recentTranscript:b.fragments.filter(v=>v.id!==f.id).slice(-8).map(v=>({id:v.id,text:v.text})),targetId:f.targetId||null,objects:objectsOf(b.elements).map(o=>({...o,manualVersion:b.objectVersions[o.id]||0,locked:!!b.locks[o.id]}))});
 async function process(m,force=false){
  const b=project.current.boards[m];if(jobs.current[m]||blocked.current)return;
  const f=b.pending.map(fid=>b.fragments.find(v=>v.id===fid)).find(v=>v&&(force||attempts.current[v.id]!==v.revision));if(!f)return;
  attempts.current[f.id]=f.revision;const request=requestFor(m,b,f);const controller=new AbortController();controller.request=request;jobs.current[m]=controller;setModeStatus(m,'正在整理','processing');redraw();
  let done=false,unsafe=false;
  try{
   const res=await fetch('/api/canvas/live',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(request),signal:controller.signal});if(!res.ok)throw Error('模型连接失败，文字已保留，请重试');
   for await(const event of jsonLines(res.body)){
    const current=project.current.boards[m];if(controller.signal.aborted||current.id!==request.boardId||current.streamEpoch!==request.epoch)break;
    if(event.type==='error')throw Error(event.message);
    if(event.type==='transaction.commit'){
     try{const checked=validateTransaction(event,current,request,objectsOf(current.elements));if(checked.skip)continue;
      const elements=attachMetadata(applyOperations(current.elements,checked.operations,current,{...request,fragments:[f]}),checked.metadata);
      programmatic.current[m]=true;current.elements=structuredClone(elements);current.revision++;current.applied.push(event.eventId);current.semantic=semanticSnapshot(objectsOf(elements),current);
      apis.current[m]?.updateScene({elements,captureUpdate:CaptureUpdateAction.IMMEDIATELY});const added=new Set(checked.operations.filter(o=>o.kind==='add').map(o=>o.id));ensureVisible(m,elements.filter(e=>added.has(e.id)&&e.type!=='frame').slice(-2));persist();redraw();
     }catch(e){unsafe=true;setModeStatus(m,e.message,'error');}
    }else if(event.type==='pending'&&!unsafe)setModeStatus(m,'这段意思还未完整，继续说即可','waiting');
    else if(event.type==='done'){done=true;const latest=current.fragments.find(v=>v.id===f.id);if(latest?.revision===request.utterance.revision&&!event.pending&&!unsafe)current.pending=current.pending.filter(v=>v!==f.id);if(!unsafe)setModeStatus(m,event.pending?'这段内容等待补充或明确对象':'已整理',event.pending?'waiting':'info');persist();redraw();}
   }
   if(!done&&!controller.signal.aborted)throw Error('连接中断，已完成节点保留，请重试余下文字');
  }catch(e){if(e.name!=='AbortError')setModeStatus(m,e.message||'连接失败，文字已保留，请重试','error');}
  finally{if(jobs.current[m]===controller)delete jobs.current[m];redraw();scheduler.current?.push(m,null);}
 }
 function acceptUtterance(value,owner){
  if(blocked.current||!value.text.trim())return;const b=project.current.boards[owner.mode];let f=b.fragments.find(f=>f.id===value.id);
  if(f&&f.text===value.text){f.final=value.final||f.final;persist();return;}
  const at=new Date().toISOString();if(!f){f={...value,at,targetId:owner.targetId||null,revisions:[]};b.fragments.push(f);}else Object.assign(f,value);
  f.revisions.push({revision:f.revision,text:f.text,at});if(!b.pending.includes(f.id))b.pending.push(f.id);
  const job=jobs.current[owner.mode];if(job?.request.utterance.id===f.id&&!f.text.startsWith(job.request.utterance.text))job.abort();
  scheduler.current?.push(owner.mode,null);persist();redraw();
 }
 function enqueue(text,owner){acceptUtterance({id:id(),sessionId:id(),revision:1,text,final:true},owner);}
 function addDraft(text,owner){const b=project.current.boards[owner.mode];b.draft=[b.draft,text].filter(Boolean).join(' ');persist();redraw();}
 function invalidate(m){const b=project.current.boards[m];b.streamEpoch++;jobs.current[m]?.abort();scheduler.current?.cancel(m);}
 handlers.current={process,enqueue,acceptUtterance,addDraft,invalidate,owner:()=>({mode:modeRef.current,targetId:selections.current[modeRef.current]||null})};
 useEffect(()=>{
  scheduler.current=new SpeechScheduler(m=>handlers.current.process(m));
  voice.current=new CanvasLive({owner:()=>handlers.current.owner(),phase:setPhase,error:setError,interim:(text,owner)=>setInterim({text,owner}),utterance:(value,owner)=>handlers.current.acceptUtterance(value,owner)});
  const stop=()=>{voice.current?.cancel();flushSave();};const hide=()=>{if(document.hidden)stop();};window.addEventListener('pagehide',stop);window.addEventListener('blur',stop);document.addEventListener('visibilitychange',hide);
  const key=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!e.shiftKey&&!['TEXTAREA','INPUT'].includes(e.target.tagName))handlers.current.invalidate(modeRef.current);programmatic.current[modeRef.current]=false;};window.addEventListener('keydown',key,true);
  for(const m of ['flow','meeting'])if(project.current.boards[m].pending.length)setModeStatus(m,'有未处理文字，可重试整理','error');
  return()=>{voice.current?.cancel();scheduler.current?.clear();clearTimeout(saveTimer.current);Object.values(jobs.current).forEach(c=>c.abort());window.removeEventListener('pagehide',stop);window.removeEventListener('blur',stop);window.removeEventListener('keydown',key,true);document.removeEventListener('visibilitychange',hide);};
 },[]);
 const onChange=useCallback((m,elements,state,files)=>{
  const b=project.current.boards[m];const anchored=syncStickyLabels(elements);if(anchored!==elements){apis.current[m]?.updateScene({elements:anchored,captureUpdate:CaptureUpdateAction.NEVER});elements=anchored;}const before=sceneSignature(b.elements),after=sceneSignature(elements);
  if(before!==after){
   const old=objectsOf(b.elements),next=objectsOf(elements);
   if(!programmatic.current[m]){for(const o of next)if(b.tombstones[o.id]&&!old.some(v=>v.id===o.id)){delete b.tombstones[o.id];b.objectVersions[o.id]=(b.objectVersions[o.id]||0)+1;b.locks[o.id]=true;}for(const o of old){const exists=next.some(n=>n.id===o.id);if(!exists){b.tombstones[o.id]=true;b.objectVersions[o.id]=(b.objectVersions[o.id]||0)+1;}else if(objectFingerprint(b.elements,o.id)!==objectFingerprint(elements,o.id)){b.locks[o.id]=true;b.objectVersions[o.id]=(b.objectVersions[o.id]||0)+1;}}}
   b.revision++;b.elements=structuredClone(elements);b.semantic=semanticSnapshot(next,b);
  }
  b.semantic=semanticSnapshot(objectsOf(elements),b);
  const snapshot=JSON.parse(serializeAsJSON(elements,state,files,'local'));b.appState={...snapshot.appState,scrollX:state.scrollX,scrollY:state.scrollY,zoom:state.zoom};b.files=files;
  const hit=elements.find(e=>!e.isDeleted&&state.selectedElementIds[e.id]);let sid=hit?.containerId||hit?.customData?.componentId||hit?.id||null;
  if(hit?.customData?.role==='root')sid=hit.id;
  if(selections.current[m]!==sid){selections.current[m]=sid;setSelected(s=>({...s,[m]:sid}));}
  if(before!==after)redraw();persist();
 },[persist]);
 const ready=useCallback((m,api)=>{if(apis.current[m]!==api)programmatic.current[m]=true;apis.current[m]=api;},[]);
 function switchMode(m){project.current.active=m;setMode(m);setMenu(false);setPanel(null);setSourcesOpen(false);persist();}
 function selectObject(object){apis.current[mode]?.updateScene({appState:{selectedElementIds:{[object.id]:true},selectedGroupIds:Object.fromEntries((object.element.groupIds||[]).map(g=>[g,true]))},captureUpdate:CaptureUpdateAction.NEVER});}
 function clearTarget(){selections.current[mode]=null;setSelected(s=>({...s,[mode]:null}));apis.current[mode]?.updateScene({appState:{selectedElementIds:{},selectedGroupIds:{}},captureUpdate:CaptureUpdateAction.NEVER});}
 function add(type,noteKind){const api=apis.current[mode];if(!api)return;if(type==='connector'){api.setActiveTool({type:'arrow'});setPanel(null);return;}const rect=stage.current.getBoundingClientRect();const p=viewportCoordsToSceneCoords({clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2},api.getAppState());programmatic.current[mode]=false;const oid=id();const added=noteKind?attachMetadata(applyOperations([],[{kind:'add',id:oid,type:'annotation',label:'新'+noteLabels[noteKind],noteKind,sourceIds:[]}],board,{mode,fragments:[]}),{[oid]:{noteKind,fields:{},sources:[]}}).map(e=>({...e,x:e.x+p.x-210,y:e.y+p.y-160})):makeComponent(type,p.x-100,p.y-45);api.updateScene({elements:[...api.getSceneElements(),...added],appState:{selectedElementIds:{[added.find(e=>e.customData?.role==='root').id]:true}},captureUpdate:CaptureUpdateAction.IMMEDIATELY});setPanel(null);}
 function submit(){if(!composerText.trim())return;const source=board.fragments.find(f=>f.id===board.editorSourceId)||(!board.draft&&!board.draftTouched?pendingSource:null);if(source){if(source.text!==composerText)acceptUtterance({...source,text:composerText,revision:source.revision+1,final:true},{mode,targetId:source.targetId});else void process(mode,true);}else enqueue(composerText,{mode,targetId:selected[mode]});board.draft='';board.draftTouched=false;board.editorSourceId=null;persist();redraw();}
 async function toggleLive(){if(blocked.current)return;if(live){await voice.current.stop();for(const m of ['flow','meeting'])void process(m);}else {follow.current=true;voice.current.start();}}
 function history(action){const node=document.querySelector(`[data-board="${mode}"] .excalidraw`);node?.dispatchEvent(new KeyboardEvent('keydown',{key:'z',code:'KeyZ',ctrlKey:true,metaKey:navigator.platform.includes('Mac'),shiftKey:action==='redo',bubbles:true}));}
 function replaceProject(next){follow.current=true;voice.current.cancel();Object.values(jobs.current).forEach(c=>c.abort());scheduler.current?.clear();jobs.current={};attempts.current={};project.current=next;setEpoch(n=>n+1);blocked.current=false;selections.current={};setSelected({});setMode(next.active);setInterim({text:'',owner:null});setStatus({});setStatusKind({});setError('');persist();redraw();}
 async function importFile(file){if(!file)return;try{const data=JSON.parse(await file.text());if(data.type==='voice-canvas-project'){validateProject(data);for(const b of Object.values(data.boards))restore({elements:b.elements,appState:b.appState,files:b.files},null,null);replaceProject(data);}else {if(data.type!=='excalidraw')throw Error('请选择完整项目或 .excalidraw 文件');validateScene(data);const restored=restore(data,null,null);const next=structuredClone(project.current);next.boards[mode]={...next.boards[mode],id:id(),elements:restored.elements,files:restored.files||{},appState:{...defaultAppState,...restored.appState},revision:0,fragments:[],pending:[],locks:{},applied:[],draft:'',semantic:{},objectVersions:{},tombstones:{},streamEpoch:0};replaceProject(next);}setMenu(false);}catch(e){setError(e.message||'文件无效，当前画布已保留');}}
 async function exportFile(kind){const api=apis.current[mode];if(!api)return;try{if(kind==='project')download(project.current,`${board.name}.canvas.json`);else if(kind==='scene')download(serializeAsJSON(api.getSceneElements(),api.getAppState(),api.getFiles(),'local'),`${board.name}.excalidraw`);else {const svg=await exportToSvg({elements:api.getSceneElements(),appState:{...api.getAppState(),exportBackground:true},files:api.getFiles()});download(new XMLSerializer().serializeToString(svg),`${board.name}.svg`,'image/svg+xml');}setMenu(false);}catch{setError('导出失败，请重试');}}
 useEffect(()=>{if(import.meta.env.DEV){window.__diagramQA={apis:()=>apis.current,project:()=>project.current,enqueue:(text,m=modeRef.current)=>handlers.current.enqueue(text,{mode:m}),utterance:(value,m=modeRef.current)=>handlers.current.acceptUtterance(value,{mode:m}),manual:(m)=>{programmatic.current[m]=false;},process:(m=modeRef.current)=>handlers.current.process(m,true),storageKey:STORAGE_KEY};return()=>delete window.__diagramQA;}},[]);
 return <div className="app">
  <header className="topbar"><div className="identity"><span className="brand-icon"><Workflow size={20}/></span><input aria-label="画布名称" value={board.name} onChange={e=>{board.name=e.target.value;persist();redraw();}}/></div>
   <nav className="mode-switch" aria-label="画布模式">{['flow','meeting'].map(m=><button key={m} aria-pressed={mode===m} onClick={()=>switchMode(m)}>{m==='flow'?<Workflow size={16}/>:<StickyNote size={16}/>}<span>{labels[m]}</span></button>)}</nav>
   <div className="top-actions"><span className="saved">{saved==='已保存到本机'&&<Check size={13}/>} {saved}</span><button className="icon" aria-label="更多" aria-expanded={menu} onClick={()=>setMenu(!menu)}><MoreHorizontal size={22}/></button></div>
   {menu&&<div className="menu file-menu"><button onClick={()=>input.current.click()}>打开文件…</button><button onClick={()=>exportFile('project')}>导出完整项目</button><button onClick={()=>exportFile('scene')}>导出 Excalidraw</button><button onClick={()=>exportFile('svg')}>导出 SVG</button><hr/><button onClick={()=>{setSourcesOpen(false);setPanel(panel==='layers'?null:'layers');setMenu(false);}}>图层</button><button onClick={()=>{setPanel(null);setSourcesOpen('all');setMenu(false);}}>口述记录</button><button onClick={()=>{setSourcesOpen(false);setPanel('about');setMenu(false);}}>关于与资源</button><button onClick={()=>{if(confirm('当前项目已自动保存。新建前请导出要保留的项目，继续新建？')){replaceProject(createProject());setMenu(false);}}}>新建项目</button><button onClick={()=>{const api=apis.current[mode];if(api&&confirm('在当前画布添加示例流程？')){const used=api.getSceneElements().some(e=>e.id==='sample-user');if(used){setError('示例已存在');return;}api.updateScene({elements:[...api.getSceneElements(),...sampleScene()],captureUpdate:CaptureUpdateAction.IMMEDIATELY});api.scrollToContent();setMenu(false);}}}>添加流程示例</button></div>}
  </header>
  <main className="workspace" ref={stage} onWheelCapture={()=>{follow.current=false;}} onPointerDownCapture={e=>{programmatic.current[mode]=false;if(e.target instanceof HTMLCanvasElement)follow.current=false;}}>
   {['flow','meeting'].map(m=><form onSubmit={e=>e.preventDefault()} key={`${m}-${project.current.boards[m].id}-${epoch}`} data-board={m} className="board" style={{display:mode===m?'block':'none'}}><Board mode={m} board={project.current.boards[m]} onChange={onChange} onReady={ready}/></form>)}
   {!board.elements.some(e=>!e.isDeleted)&&<div className="empty-state"><span>{mode==='flow'?<Workflow size={34} strokeWidth={1}/>:<StickyNote size={34} strokeWidth={1}/>}</span><h1>{mode==='flow'?'把思路连起来':'让想法慢慢成形'}</h1><p>{mode==='flow'?'流程图':'会议纪要'}</p></div>}

   <div className="canvas-tools"><button className="pill" aria-label="添加组件" aria-expanded={panel==='add'} onClick={()=>setPanel(panel==='add'?null:'add')}><Plus size={19}/><span>添加</span><ChevronDown size={13}/></button><button className="icon" aria-label="撤销" onClick={()=>history('undo')}><Undo2 size={18}/></button><button className="icon" aria-label="重做" onClick={()=>history('redo')}><Redo2 size={18}/></button></div>
   <button className="fit icon" aria-label="适合画布" onClick={()=>apis.current[mode]?.scrollToContent(undefined,{fitToContent:true,viewportZoomFactor:.8})}><Scan size={20}/></button>
   {panel==='add'&&<div className="menu palette">{(mode==='meeting'?[{type:'container',name:'主题容器'},...Object.entries(noteLabels).map(([noteKind,name])=>({type:'annotation',noteKind,name}))]:catalog).map(c=><button key={c.noteKind||c.type} onClick={()=>add(c.type,c.noteKind)}><img src={`./components/${c.type}.svg`} alt=""/><span>{c.name}</span></button>)}</div>}
   {panel==='layers'&&<aside className="floating-panel"><div className="panel-heading">图层<button className="icon" aria-label="关闭图层" onClick={()=>setPanel(null)}><X size={16}/></button></div>{objects.map(o=><button key={o.id} className={selected[mode]===o.id?'chosen':''} onClick={()=>selectObject(o)}>{o.label}</button>)}</aside>}
   {panel==='about'&&<aside className="source-panel resource-panel"><div className="panel-heading">关于与资源<button className="icon" aria-label="关闭资源说明" onClick={()=>setPanel(null)}><X size={16}/></button></div><p>界面使用 HarmonyOS Sans 字体。</p><p>常用图标取自 OpenHarmony HMSymbol；流程与几何扩展采用同规范自绘 SVG。</p><a href="./harmony/HarmonyOS-Sans-LICENSE.txt" target="_blank" rel="noreferrer">HarmonyOS Sans 许可</a><a href="./harmony/OpenHarmony-LICENSE.txt" target="_blank" rel="noreferrer">HMSymbol 来源许可</a><a href="./harmony/icons.json" target="_blank" rel="noreferrer">图标来源清单</a></aside>}
   {sourcesOpen&&<aside className="source-panel"><div className="panel-heading">{sourceObject?'便签原话':'口述记录'}<button className="icon" aria-label="关闭原话" onClick={()=>setSourcesOpen(false)}><X size={16}/></button></div>{board.fragments.filter(f=>!sourceObject||(sourceObject.element.customData?.sourceIds||[]).includes(f.id)).map(f=><div className="source" key={f.id}><time>{new Date(f.at).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})}</time><p>{f.text}</p>{f.revisions?.length>1&&<details><summary>修订记录 · {f.revisions.length}</summary>{f.revisions.map(r=><p key={r.revision}>v{r.revision} · {r.text}</p>)}</details>}</div>)}{!board.fragments.length&&<p className="muted">暂无口述记录</p>}</aside>}
  </main>
  <div className="composer-wrap"><div className="composer">
   {target&&<div className="target-row"><button className="target-chip" onClick={()=>{setPanel(null);setSourcesOpen(sourcesOpen===target.id?false:target.id);}}><span>{target.label}</span><ChevronDown size={12}/></button><button className="icon small" aria-label="取消目标" onClick={clearTarget}><X size={14}/></button></div>}
   <div className="input-row"><textarea rows={1} aria-label="描述想法" placeholder={mode==='flow'?'描述你的流程…':'说说你的想法…'} readOnly={live} value={composerText} onChange={e=>{if(!board.draft&&!board.draftTouched&&pendingSource)board.editorSourceId=pendingSource.id;board.draftTouched=true;board.draft=e.target.value;persist();redraw();}} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&!live){e.preventDefault();submit();}}}/>{jobs.current[mode]&&<span className="generation-indicator" role="status" aria-label="正在整理" title="正在整理"/>}<button className={`live ${live?'on':''}`} aria-label={live?'暂停 Live':'开启 Live'} aria-pressed={live} onClick={toggleLive}>{live?<Pause size={18}/>:<Mic size={18}/>}<span>Live</span>{live&&<i className="live-dot"/>}</button><button className="send" aria-label="发送" disabled={!composerText.trim()||live||blocked.current} onClick={submit}><ArrowUp size={19}/></button></div>
   <span className="sr-only" aria-live="polite">{phase==='starting'?'正在连接麦克风':status[mode]}</span>
   {statusKind[mode]==='waiting'&&board.pending.length>0&&<div className="composer-notice" role="status">{status[mode]}</div>}
   {statusKind[mode]==='error'&&board.pending.length>0&&<div className="composer-notice" role="status"><span className="voice-status">{status[mode]}</span><button onClick={()=>process(mode,true)} disabled={!!jobs.current[mode]}>重试整理</button></div>}
   {interim.owner&&interim.owner.mode!==mode&&<div className="composer-notice">当前语句仍属于{labels[interim.owner.mode]}</div>}
  </div></div>
  {error&&<div className="error-toast" role="alert"><span>{error}</span>{saved.startsWith('保存失败')&&error.startsWith('本机存储')&&<button className="export-recovery" onClick={()=>exportFile('project')}>导出项目</button>}<button aria-label="关闭提示" onClick={()=>setError('')}><X size={16}/></button></div>}
  <input ref={input} type="file" accept=".json,.excalidraw" hidden onChange={e=>{void importFile(e.target.files?.[0]);e.target.value='';}}/>
 </div>;
}
createRoot(document.getElementById('root')).render(<App/>);
