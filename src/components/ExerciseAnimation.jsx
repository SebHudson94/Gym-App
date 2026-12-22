import React, { useEffect, useMemo, useState } from 'react';
import animationData from '../animations/animations_data.json';

const FLOOR = { back_squat:350,goblet_squat:350,hack_squat:350,split_squat:350,bb_row:350,db_row:350,rdl:350,db_rdl:350,ohp:350,db_lat_raise:350,cable_lat_raise:350,ab_wheel:350,push_up:285,plank:285 };
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]], sub=(a,b)=>[a[0]-b[0],a[1]-b[1]], mul=(a,k)=>[a[0]*k,a[1]*k];
const len=v=>Math.hypot(v[0],v[1]), unit=(v,f=[0,1])=>len(v)>.001?mul(v,1/len(v)):f;
const dist=(a,b)=>len(sub(a,b)), pt=(p,f)=>Array.isArray(p)&&p.length===2?p:f;

function solve(a,b,L1,L2,guide) {
  const axis=sub(b,a), raw=len(axis); if(raw<.001)return guide||a;
  const scale=Math.min(1.12,Math.max(1,raw/(L1+L2-.01))), u=L1*scale,v=L2*scale;
  const d=Math.max(Math.abs(u-v)+.01,Math.min(u+v-.01,raw)), dir=unit(axis);
  const along=(u*u-v*v+d*d)/(2*d), h=Math.sqrt(Math.max(0,u*u-along*along));
  const base=add(a,mul(dir,along)), n=[-dir[1],dir[0]];
  const c=[add(base,mul(n,h)),add(base,mul(n,-h))], ref=guide||c[0];
  return c.sort((x,y)=>dist(x,ref)-dist(y,ref))[0];
}
function rigFor(frames) {
  const j=frames[0]?.j||{}, shoulder=pt(j.shoulder,[135,125]), hip=pt(j.hip,[135,205]);
  const quantile=xs=>{const a=xs.filter(Number.isFinite).sort((x,y)=>x-y);return a.length?a[Math.floor((a.length-1)*.88)]:60;};
  const segment=(a,b,f)=>quantile(frames.map(x=>x.j?.[a]&&x.j?.[b]?dist(x.j[a],x.j[b]):null))||f;
  const torso=Math.max(48,dist(shoulder,hip)), thigh=segment('hip','knee',65), shin=segment('knee','ankle',65);
  return {torso,upperArm:torso*.4,forearm:torso*.4,thigh,shin,rearThigh:segment('rearHip','rearKnee',thigh),rearShin:segment('rearKnee','rearAnkle',shin)};
}
function poseFor(frame,rig,id) {
  const j=frame?.j||{}, hip=pt(j.hip,[135,205]), rawShoulder=pt(j.shoulder,[135,125]);
  const spine=unit(sub(hip,rawShoulder)); const shoulder=sub(hip,mul(spine,rig.torso));
  const head=sub(shoulder,mul(spine,rig.torso*.34));
  const wrist=pt(j.wrist,add(shoulder,[0,-70])), elbow=solve(shoulder,wrist,rig.upperArm,rig.forearm,pt(j.elbow,add(shoulder,[30,-30])));
  const floor=FLOOR[id]||350;
  let ankle=pt(j.ankle,[128,340]), foot=pt(j.foot,[ankle[0]+28,ankle[1]+6]);
  if(id==='push_up'||id==='plank'){ankle=[ankle[0]-15,floor-25];foot=[ankle[0]+28,floor];}
  else if(FLOOR[id]){ankle=[ankle[0],floor-8];foot=[ankle[0]+28,floor];}
  const knee=solve(hip,ankle,rig.thigh,rig.shin,pt(j.knee,add(hip,[0,60])));
  let rear=null;
  if(j.rearHip||j.rearKnee||j.rearAnkle){
    const rh=pt(j.rearHip,hip), ra=FLOOR[id]===350?[pt(j.rearAnkle,ankle)[0],342]:pt(j.rearAnkle,ankle);
    const rf=FLOOR[id]===350?[ra[0]+28,350]:pt(j.rearFoot,[ra[0]+28,floor]);
    rear={hip:rh,knee:solve(rh,ra,rig.rearThigh,rig.rearShin,pt(j.rearKnee,knee)),ankle:ra,foot:rf};
  }
  let equipment=frame?.e||[];
  if(['bench_press','ohp','rdl','bb_row'].includes(id))equipment=equipment.map(e=>e.type==='bar'?{...e,y1:wrist[1],y2:wrist[1]}:e);
  return {head,shoulder,elbow,wrist,hip,knee,ankle,foot,rear,equipment};
}
function Segment({a,b,width,fill='#cbd5e1',opacity=1}){return a&&b?<line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={fill} strokeWidth={width} strokeLinecap="round" opacity={opacity}/>:null;}
function Foot({ankle,toe}) {
  if(!ankle||!toe)return null; const d=unit(sub(toe,ankle),[1,0]),n=[-d[1],d[0]],heel=add(ankle,mul(d,-7)),tip=add(toe,mul(d,3));
  const p=[add(heel,mul(n,-5)),add(tip,mul(n,-4)),add(tip,mul(n,4)),add(heel,mul(n,5))];
  return <polygon points={p.map(x=>x.join(',')).join(' ')} fill="#94a3b8" stroke="#e2e8f0" strokeWidth="1.5"/>;
}
function Person({p}) {
  const spine=unit(sub(p.hip,p.shoulder)),n=[-spine[1],spine[0]], sl=add(p.shoulder,mul(n,10)),sr=add(p.shoulder,mul(n,-10)),hl=add(p.hip,mul(n,15)),hr=add(p.hip,mul(n,-15));
  return <g>
    {p.rear&&<><Segment a={p.rear.hip} b={p.rear.knee} width={13} fill="#64748b"/><Segment a={p.rear.knee} b={p.rear.ankle} width={11} fill="#64748b"/><Foot ankle={p.rear.ankle} toe={p.rear.foot}/></>}
    <polygon points={[sl,sr,hr,hl].map(x=>x.join(',')).join(' ')} fill="#94a3b8" stroke="#e2e8f0" strokeWidth="2"/>
    <Segment a={add(p.shoulder,mul(spine,5))} b={add(p.head,mul(spine,16))} width={13}/>
    <ellipse cx={p.head[0]} cy={p.head[1]} rx="14" ry="18" fill="#cbd5e1" stroke="#f1f5f9" strokeWidth="1.5"/>
    <Segment a={p.hip} b={p.knee} width={16}/><Segment a={p.knee} b={p.ankle} width={13}/><Foot ankle={p.ankle} toe={p.foot}/>
    <Segment a={p.shoulder} b={p.elbow} width={12}/><Segment a={p.elbow} b={p.wrist} width={10}/>
    {[p.shoulder,p.hip,p.knee,p.elbow,p.wrist].map((x,i)=><circle key={i} cx={x[0]} cy={x[1]} r={i===1||i===2?7:5.5} fill="#e2e8f0" stroke="#64748b" strokeWidth="1.5"/>)}
  </g>;
}
function Equipment({items=[]}) {
  const colours={bar:'#aeb8c5',dumbbell:'#aeb8c5',bench:'#64748b',machine:'#64748b',cable:'#94a3b8',wheel:'#38bdf8'};
  return items.map((e,i)=><g key={i}><line x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2} stroke={colours[e.type]||'#94a3b8'} strokeWidth={e.type==='bar'?7:4} strokeLinecap="round"/>
    {e.type==='wheel'&&<circle cx={e.x2} cy={e.y2} r="9" fill="#0f172a" stroke="#38bdf8" strokeWidth="4"/>}
    {(e.type==='bar'||e.type==='dumbbell')&&<><circle cx={e.x1} cy={e.y1} r="6" fill="#64748b"/><circle cx={e.x2} cy={e.y2} r="6" fill="#64748b"/></>}</g>);
}
export default function ExerciseAnimation({exerciseId,cue}) {
  const animation=animationData.exercises[exerciseId],frames=animation?.frames||[];
  const rig=useMemo(()=>rigFor(frames),[exerciseId]);
  const [frame,setFrame]=useState(0),[playing,setPlaying]=useState(false);
  useEffect(()=>{if(!playing||frames.length<2)return;const t=window.setInterval(()=>setFrame(x=>(x+1)%frames.length),120);return()=>window.clearInterval(t);},[playing,frames.length]);
  useEffect(()=>{setFrame(0);setPlaying(false);},[exerciseId]);
  if(!animation)return null;
  const current=frames[frame]||frames[0],p=poseFor(current,rig,exerciseId),floor=FLOOR[exerciseId]||350;
  const phase=cue?.phases?.[Math.min(4,Math.floor(frame/Math.max(1,frames.length-1)*5))]||'Controlled repetition';
  return <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3 space-y-2">
    <div className="flex items-center justify-between gap-2"><span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Anatomical movement guide · side view</span><span className="text-[10px] text-sky-300">{phase}</span></div>
    <svg viewBox="0 0 400 360" role="img" aria-label={`Anatomical schematic movement demonstration for ${exerciseId.replaceAll('_',' ')}`} className="w-full h-44 rounded-lg bg-slate-950/70">
      <line x1="18" y1={floor} x2="382" y2={floor} stroke="#475569" strokeWidth="2"/><Equipment items={p.equipment}/><Person p={p}/>
    </svg>
    <div className="flex items-center gap-2">
      <button type="button" onClick={()=>{setPlaying(false);setFrame(0);}} className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] text-slate-200">Reset</button>
      <button type="button" onClick={()=>setFrame(x=>Math.max(0,x-1))} className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] text-slate-200">− Frame</button>
      <button type="button" onClick={()=>setPlaying(x=>!x)} className="rounded-lg bg-sky-600 px-3 py-1.5 text-[11px] font-semibold text-white">{playing?'Pause':'Play'}</button>
      <button type="button" onClick={()=>setFrame(x=>Math.min(frames.length-1,x+1))} className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] text-slate-200">+ Frame</button>
      <span className="ml-auto text-[10px] tabular-nums text-slate-500">{frame+1}/{frames.length}</span>
    </div>
    <div className="h-1.5 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-sky-500" style={{width:`${(frame+1)/frames.length*100}%`}}/></div>
    {cue&&<div className="grid gap-1 pt-1 text-[11px] leading-relaxed text-slate-400"><p><span className="font-semibold text-slate-300">Setup:</span> {cue.setup}</p><p><span className="font-semibold text-slate-300">Execution:</span> {cue.execute}</p><p><span className="font-semibold text-slate-300">Avoid:</span> {cue.avoid}</p></div>}
    <p className="text-[10px] text-slate-500">Proportioned 2D schematic. Individual anatomy and technique vary; this is a coaching illustration, not motion-capture validation.</p>
  </div>;
}
