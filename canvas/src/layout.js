export function layoutAdditions(operations,objects){
 const nodes=operations.filter(o=>o.kind==='add'&&o.type!=='container'&&!o.groupId);const ids=new Set(nodes.map(o=>o.id));const edges=operations.filter(o=>o.kind==='connect');const positions={},occupied=new Set();let row=0;
 const right=objects.length?Math.max(...objects.map(o=>o.x+o.width))+100:100;
 const visit=(root,col,r)=>{const queue=[[root,col,r]];while(queue.length){let [node,c,y]=queue.shift();if(positions[node])continue;while(occupied.has(`${c}/${y}`))y++;occupied.add(`${c}/${y}`);positions[node]={x:right+c*300,y:150+y*210};row=Math.max(row,y+1);const out=edges.filter(e=>e.from===node&&ids.has(e.to)&&!positions[e.to]);out.forEach((e,i)=>queue.push([e.to,c+1,y+i]));}};
 const roots=nodes.filter(n=>!edges.some(e=>e.to===n.id&&ids.has(e.from)));for(const n of [...roots,...nodes])if(!positions[n.id])visit(n.id,0,row);
 for(const node of nodes){const incoming=edges.find(e=>e.to===node.id&&objects.some(o=>o.id===e.from&&o.type!=='connector'));if(!incoming)continue;const parent=objects.find(o=>o.id===incoming.from);const siblings=objects.filter(o=>o.type==='connector'&&o.from===parent.id).map(e=>objects.find(o=>o.id===e.to)).filter(Boolean);let x=parent.x+parent.width+100,y=parent.y;
 while([...objects.filter(o=>o.type!=='connector'&&o.type!=='container'),...Object.entries(positions).filter(([id])=>id!==node.id).map(([,p])=>({...p,width:220,height:140}))].some(o=>Math.abs(o.x-x)<230&&Math.abs(o.y-y)<160))y+=210;
 positions[node.id]={x,y};
 }
 return positions;
}
export function routeConnection(a,b,objects){
 if(b.x>a.x+a.width){const x=a.x+a.width+6,y=a.y+a.height/2,dx=b.x-6-x,dy=b.y+b.height/2-y;return {x,y,points:Math.abs(dy)<1?[[0,0],[dx,dy]]:[[0,0],[dx/2,0],[dx/2,dy],[dx,dy]]};}
 const x=a.x+a.width/2,y=a.y+a.height+6,ex=b.x+b.width/2,ey=b.y+b.height+6;const bottom=Math.max(...objects.map(o=>o.y+o.height),y,ey)+65;
 return {x,y,points:[[0,0],[0,bottom-y],[ex-x,bottom-y],[ex-x,ey-y]]};
}
