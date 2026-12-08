// Scheduling only: no local semantic classification or sentence splitting.
export class SpeechScheduler {
 constructor(run,{quietMs=500,maxMs=1000,now=()=>Date.now()}={}){this.run=run;this.quietMs=quietMs;this.maxMs=maxMs;this.now=now;this.states=new Map();}
 push(key,value){let s=this.states.get(key);if(!s){s={first:this.now(),last:0,timer:null};this.states.set(key,s);}s.value=value;clearTimeout(s.timer);const wait=Math.max(0,Math.min(this.quietMs,this.maxMs-(this.now()-s.first)));s.timer=setTimeout(()=>{s.first=this.now();s.last=this.now();s.timer=null;this.run(key,s.value);},wait);}
 cancel(key){const s=this.states.get(key);if(s)clearTimeout(s.timer);this.states.delete(key);}
 clear(){for(const k of this.states.keys())this.cancel(k);}
}
