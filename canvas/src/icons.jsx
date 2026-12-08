import React from 'react';
export function Icon({name,size=20,className='',style,...props}){return <span {...props} aria-hidden="true" className={`harmony-icon ${className}`} data-icon={name} style={{width:size,height:size,'--icon-url':`url("${import.meta.env.BASE_URL}harmony/${name}.svg")`,...style}}/>;}
const glyph=name=>function Glyph(props){const {strokeWidth,...rest}=props;return <Icon name={name} {...rest}/>;};
export const Mic=glyph('mic'),Pause=glyph('pause'),ArrowUp=glyph('send'),Plus=glyph('plus'),MoreHorizontal=glyph('more'),Layers=glyph('layers'),Scan=glyph('fit'),Undo2=glyph('undo'),Redo2=glyph('redo'),X=glyph('close'),Workflow=glyph('workflow'),StickyNote=glyph('meeting'),ChevronDown=glyph('chevron-down'),Check=glyph('check'),MessageSquareText=glyph('history');
