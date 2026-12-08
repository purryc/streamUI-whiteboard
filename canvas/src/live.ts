import {BrowserDictation,type RecognitionEngine} from './browser-dictation';
export class CanvasLive {
 engine:BrowserDictation; owner:any=null; finalLength=0; visible=''; running=false; current:any=null; sessionId='';
 constructor(private sink:any){
 this.engine=new BrowserDictation(()=>{const w=window as any;const Engine=w.SpeechRecognition||w.webkitSpeechRecognition;if(!Engine)throw Error('unsupported');return new Engine() as RecognitionEngine;},{
 phase:(phase)=>{this.running=phase==='starting'||phase==='listening';sink.phase(phase);},error:(message)=>{this.preserve();sink.error(message);},
 interrupted:()=>{this.preserve(false);},
 text:(text)=>{this.visible=text;this.publish(text.slice(this.finalLength),false);},
 finalized:(text)=>{this.publish(text,true);this.finalLength+=text.length;this.current=null;this.owner=null;const pending=this.visible.slice(this.finalLength);if(pending.trim())this.publish(pending,false);else sink.interim('',null);}
 },{keepListeningOnSilence:true});
 }
 publish(text:string,final:boolean){if(!text.trim())return;if(!this.current){this.owner=this.sink.owner();this.current={id:crypto.randomUUID(),revision:0,text:'',sessionId:this.sessionId};}const changed=this.current.text!==text;if(changed)this.current.revision++;Object.assign(this.current,{text,final});this.sink.utterance({...this.current},this.owner);this.sink.interim(final?'':text,final?null:this.owner);}
 start(){this.finalLength=0;this.visible='';this.owner=null;this.current=null;this.sessionId=crypto.randomUUID();this.engine.start('zh-CN');}
 async stop(){await this.engine.stop();this.preserve();}
 preserve(reset=true){const pending=this.visible.slice(this.finalLength);if(pending.trim())this.publish(pending,true);this.current=null;this.owner=null;if(reset){this.visible='';this.finalLength=0;}else this.visible=this.visible.slice(0,this.finalLength);this.sink.interim('',null);}
 cancel(){this.preserve();this.engine.cancel();}
}
