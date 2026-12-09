// CanvasでKanjiVGの原線を表示する。図形の描き直し・筆順推測はしない。
import {strokeCount} from './stroke-reference.js';
function contextFor(canvas){
 const ctx=canvas.getContext('2d');
 if(!ctx||typeof Path2D!=='function')throw Error('筆順の描画に対応していません。');
 ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
 ctx.setTransform(canvas.width/109,0,0,canvas.height/109,0,0);
 ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=3.1;
 return ctx;
}
function line(ctx,d,color,width=3.1){
 ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(new Path2D(d));
}
export function drawStrokeModel(canvas,item,shown,guide=true){
 const ctx=contextFor(canvas),count=strokeCount(shown,item.strokes.length);
 ctx.fillStyle='#fff';ctx.fillRect(0,0,109,109);
 ctx.save();ctx.strokeStyle='#d0d5d9';ctx.lineWidth=.45;ctx.setLineDash([2,2]);ctx.beginPath();ctx.moveTo(54.5,0);ctx.lineTo(54.5,109);ctx.moveTo(0,54.5);ctx.lineTo(109,54.5);ctx.stroke();ctx.restore();
 if(guide)item.strokes.forEach(d=>line(ctx,d,'#d3d9df',3.1));
 for(let i=0;i<count;i++)line(ctx,item.strokes[i],i===count-1?'#a44905':'#173f5f',i===count-1?3.8:3.1);
 // オレンジ色だけに頼らず、始点の丸・数字と文章で何画目か示す。
 const at=count?count-1:0,p=item.starts[at];
 if(p){
  ctx.fillStyle='#a44905';ctx.beginPath();ctx.arc(p.x,p.y,1.7,0,Math.PI*2);ctx.fill();
  const bx=Math.max(7,Math.min(102,p.x+6)),by=Math.max(7,Math.min(102,p.y-6));
  ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(bx,by,5.5,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#a44905';ctx.lineWidth=.8;ctx.stroke();
  ctx.fillStyle='#783400';ctx.font='bold 6.4px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(at+1),bx,by+.25);
 }
}
export function drawTraceGuide(canvas,item,visible){
 const ctx=contextFor(canvas);
 if(visible)item.strokes.forEach(d=>line(ctx,d,'#c9d0d5',3.1));
}
