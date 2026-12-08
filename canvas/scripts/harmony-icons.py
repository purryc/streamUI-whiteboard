"""Extract only used HMSymbol glyphs as SVG; requires fontTools.
Source: OpenHarmony global_system_resources, OpenHarmony-5.0.0-Release.
Run with --source-dir pointing to HMSymbolVF.ttf, symbols.json and LICENSE.
No remote assets are needed at runtime or for ordinary npm builds.
"""
import argparse,json,hashlib,shutil
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
root=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser();parser.add_argument('--source-dir',type=Path,required=True);args=parser.parse_args()
out=root/'public'/'harmony';out.mkdir(parents=True,exist_ok=True)
font=TTFont(args.source_dir/'HMSymbolVF.ttf');glyphs=font.getGlyphSet();cmap=font.getBestCmap();names={x['name']:int(x['value'],16) for x in json.loads((args.source_dir/'symbols.json').read_text())['symbol']}
mapping={'mic':'mic','pause':'pause','send':'arrow_up','plus':'plus','layers':'layer','undo':'undo','redo':'redo','close':'xmark','meeting':'notepad','chevron-down':'chevron_down','check':'checkmark','history':'doc_plaintext_and_pencil','hand':'hand_raised_fingers_spread','rectangle':'square','ellipse':'ohos_circle','arrow':'arrow_right','line':'minus','freedraw':'pencil_line','text':'textformat','image':'picture','eraser':'eraser_line','lock':'lock','unlock':'lock_open','folder':'folder','download':'arrow_down','link':'link','search':'magnifyingglass','trash':'trash','duplicate':'plus_square_on_square','copy':'square_and_square','chevron-right':'chevron_right','menu':'line_3_horizontal','warning':'exclamationmark_circle'}
records={}
for alias,name in mapping.items():
 if name not in names or names[name] not in cmap: print('missing',alias,name);continue
 g=glyphs[cmap[names[name]]];p=SVGPathPen(glyphs);g.draw(p);b=BoundsPen(glyphs);g.draw(b)
 if not b.bounds: print('empty',alias,name);continue
 x0,y0,x1,y1=b.bounds;scale=20/max(x1-x0,y1-y0);tx=12-(x0+x1)*scale/2;ty=12+(y0+y1)*scale/2
 svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="currentColor" transform="matrix({scale:.6f} 0 0 {-scale:.6f} {tx:.6f} {ty:.6f})" d="{p.getCommands()}"/></svg>\n'
 (out/f'{alias}.svg').write_text(svg);records[alias]={'source':'HMSymbol','name':name,'unicode':hex(names[name])}
custom={
 'layer-up':'<rect x="3" y="12" width="11" height="9" rx="2"/><path d="M7 12V5a2 2 0 0 1 2-2h11M18 16V6m-3 3 3-3 3 3"/>',
 'layer-down':'<rect x="3" y="3" width="11" height="9" rx="2"/><path d="M7 12v7a2 2 0 0 0 2 2h11M18 8v10m-3-3 3 3 3-3"/>',
 'layer-top':'<path d="M3 4h18M12 20V8m-4 4 4-4 4 4"/>',
 'layer-bottom':'<path d="M3 20h18M12 4v12m-4-4 4 4 4-4"/>',
 'more':'<circle cx="4" cy="12" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="20" cy="12" r="1" fill="currentColor"/>',
 'diamond':'<path d="m12 2 10 10-10 10L2 12z"/>',
 'fit':'<path d="M9 3H5a2 2 0 0 0-2 2v4m12-6h4a2 2 0 0 1 2 2v4M3 15v4a2 2 0 0 0 2 2h4m12-6v4a2 2 0 0 1-2 2h-4"/>',
 'selection':'<path d="m5 3 14 9-7 1.3-3 6.7zM12 14l5 6"/>',
 'workflow':'<rect x="2.5" y="3" width="7" height="6" rx="1.5"/><rect x="14.5" y="15" width="7" height="6" rx="1.5"/><path d="M6 9v8a1 1 0 0 0 1 1h7.5M11.5 15l3 3-3 3"/>',
 'tools':'<path d="m7 3-4 7h8z"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><circle cx="17" cy="16.5" r="4"/>',
 'frame':'<path d="M5 2v20M19 2v20M2 5h20M2 19h20"/>',
 'laser':'<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',
 'embed':'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m9 9-3 3 3 3m6-6 3 3-3 3"/>',
}
for alias,body in custom.items():
 (out/f'{alias}.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">'+body+'</g></svg>\n');records[alias]={'source':'Custom SVG following HarmonyOS icon geometry; not an official symbol'}
shutil.copyfile(args.source_dir/'LICENSE',out/'OpenHarmony-LICENSE.txt')
manifest={'upstream':'https://github.com/openharmony/global_system_resources/tree/OpenHarmony-5.0.0-Release','fontSha256':hashlib.sha256((args.source_dir/'HMSymbolVF.ttf').read_bytes()).hexdigest(),'transform':'Default weight 400; outlines normalized to 20px optical box inside 24px SVG. Geometry only; no native Symbol animations.','icons':records}
(out/'icons.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
print('Generated',len(records),'icons')
