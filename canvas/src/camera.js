export function visibleCamera(items,state,width,height){
 if(!items.length||width<200||height<300)return null;
 const left=Math.min(...items.map(e=>e.x)),right=Math.max(...items.map(e=>e.x+e.width)),top=Math.min(...items.map(e=>e.y)),bottom=Math.max(...items.map(e=>e.y+e.height));
 const current=state.zoom?.value||1,topInset=width<700?205:180,bottomInset=160;
 if((left+state.scrollX)*current>=35&&(right+state.scrollX)*current<=width-35&&(top+state.scrollY)*current>=topInset&&(bottom+state.scrollY)*current<=height-bottomInset)return null;
 const zoom=Math.min(current,Math.max(.2,Math.min((width-90)/Math.max(1,right-left),(height-topInset-bottomInset)/Math.max(1,bottom-top))));
 return {zoom:{value:zoom},scrollX:width/2/zoom-(left+right)/2,scrollY:(topInset+(height-topInset-bottomInset)/2)/zoom-(top+bottom)/2};
}
