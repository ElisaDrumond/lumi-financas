'use client';

import {useEffect,useRef,useState,type ReactNode} from 'react';
import {ArrowDown,ArrowUp,ChevronDown,ChevronRight,Eye,EyeOff,GripVertical,LayoutGrid,List,Maximize2,Minimize2,RotateCcw,SlidersHorizontal,type LucideIcon} from 'lucide-react';

export type PlanningWidget={
 id:string;
 title:string;
 description:string;
 icon:LucideIcon;
 count?:number;
 initialSize?:'half'|'full';
 initialExpanded?:boolean;
 content:ReactNode;
};
export type PlanningAttention={id:string;title:string;description:string;count:number;tone?:'warning'|'info'|'positive'};
type Preferences={
 order:string[];
 hidden:string[];
 sizes:Record<string,'half'|'full'>;
 expanded:Record<string,boolean>;
 view:'grid'|'list';
};
const STORAGE_KEY='lumi-planning-workspace-v1';
const defaults=(widgets:PlanningWidget[]):Preferences=>({
 order:widgets.map(w=>w.id),
 hidden:[],
 sizes:Object.fromEntries(widgets.map(w=>[w.id,w.initialSize??'half'])),
 expanded:Object.fromEntries(widgets.map(w=>[w.id,w.initialExpanded??false])),
 view:'grid'
});

export default function PlanningWorkspace({widgets,attention=[]}:{widgets:PlanningWidget[];attention?:PlanningAttention[]}){
 const [preferences,setPreferences]=useState<Preferences>(()=>defaults(widgets));
 const [loaded,setLoaded]=useState(false);
 const [editing,setEditing]=useState(false);
 const [dragTarget,setDragTarget]=useState<string|null>(null);
 const dragged=useRef<string|null>(null);
 useEffect(()=>{
  try{
   const saved=window.localStorage.getItem(STORAGE_KEY);
   if(saved){
    const parsed=JSON.parse(saved) as Partial<Preferences>;
    if(Array.isArray(parsed.order)&&Array.isArray(parsed.hidden)&&parsed.sizes&&parsed.expanded){
     setPreferences({...defaults(widgets),...parsed,
      order:parsed.order.filter((id):id is string=>typeof id==='string'),
      hidden:parsed.hidden.filter((id):id is string=>typeof id==='string'),
      view:parsed.view==='list'?'list':'grid'});
    }
   }
  }catch{/* Browser storage may be unavailable; the default board remains usable. */}
  setLoaded(true);
  // Preferences describe the board, not a particular month or account.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 useEffect(()=>{
  if(!loaded)return;
  try{window.localStorage.setItem(STORAGE_KEY,JSON.stringify(preferences));}catch{/* non-persistent browser */}
 },[loaded,preferences]);
 const ids=widgets.map(w=>w.id);
 const order=[...preferences.order.filter(id=>ids.includes(id)),...ids.filter(id=>!preferences.order.includes(id))];
 const lookup=new Map(widgets.map(w=>[w.id,w]));
 const visible=order.filter(id=>!preferences.hidden.includes(id)).map(id=>lookup.get(id)).filter((w):w is PlanningWidget=>!!w);
 const isExpanded=(w:PlanningWidget)=>preferences.expanded[w.id]??w.initialExpanded??false;
 const sizeOf=(w:PlanningWidget)=>preferences.sizes[w.id]??w.initialSize??'half';
 const setExpanded=(id:string,value:boolean)=>setPreferences(old=>({...old,expanded:{...old.expanded,[id]:value}}));
 const toggleHidden=(id:string)=>setPreferences(old=>({...old,hidden:old.hidden.includes(id)?old.hidden.filter(x=>x!==id):[...old.hidden,id]}));
 const toggleSize=(id:string)=>setPreferences(old=>({...old,sizes:{...old.sizes,[id]:old.sizes[id]==='full'?'half':'full'}}));
 const move=(id:string,offset:number)=>setPreferences(old=>{
  const keys=[...old.order.filter(x=>ids.includes(x)),...ids.filter(x=>!old.order.includes(x))];
  const from=keys.indexOf(id),to=from+offset;
  if(from<0||to<0||to>=keys.length)return old;
  keys.splice(from,1);keys.splice(to,0,id);
  return {...old,order:keys};
 });
 const dropOn=(id:string)=>{
  const from=dragged.current;dragged.current=null;setDragTarget(null);
  if(!from||from===id)return;
  setPreferences(old=>{
   const keys=[...old.order.filter(x=>ids.includes(x)),...ids.filter(x=>!old.order.includes(x))];
   const current=keys.indexOf(from),next=keys.indexOf(id);
   if(current<0||next<0)return old;
   keys.splice(current,1);keys.splice(next,0,from);
   return {...old,order:keys};
  });
 };
 const openAttention=(id:string)=>{
  setPreferences(old=>({...old,hidden:old.hidden.filter(x=>x!==id),expanded:{...old.expanded,[id]:true}}));
  window.requestAnimationFrame(()=>document.getElementById('lumi-widget-'+id)?.scrollIntoView({behavior:'smooth',block:'start'}));
 };
 const reset=()=>{setPreferences(defaults(widgets));setEditing(false);};
 return <section className="lumi-planning-workspace" aria-label="Quadro de planejamento personalizável">
  <div className="lumi-board-top">
   <div className="lumi-board-heading"><span className="lumi-board-kicker">SEU ESPAÇO DE PLANEJAMENTO</span><h3>Meu quadro <span>✦</span></h3><p>Seus compromissos e ferramentas organizados do seu jeito.</p></div>
   <div className="lumi-board-toolbar">
    <div className="lumi-board-view" role="group" aria-label="Modo de visualização">
     <button type="button" aria-pressed={preferences.view==='grid'} className={preferences.view==='grid'?'active':''} onClick={()=>setPreferences(old=>({...old,view:'grid'}))}><LayoutGrid size={15}/> Quadro</button>
     <button type="button" aria-pressed={preferences.view==='list'} className={preferences.view==='list'?'active':''} onClick={()=>setPreferences(old=>({...old,view:'list'}))}><List size={15}/> Lista</button>
    </div>
    <button type="button" className={'lumi-board-customize'+(editing?' is-active':'')} aria-pressed={editing} onClick={()=>setEditing(v=>!v)}><SlidersHorizontal size={16}/>{editing?'Concluir':'Personalizar quadro'}</button>
   </div>
  </div>
  {attention.some(a=>a.count>0)&&<div className="lumi-board-attention" aria-label="Itens que precisam de atenção">
   <div className="lumi-board-attention-title"><span className="lumi-attention-spark">✳</span><strong>Precisa da sua atenção</strong><small>Abra um bloco para resolver</small></div>
   <div className="lumi-board-attention-list">{attention.filter(a=>a.count>0).map(a=><button key={a.id} type="button" className={'lumi-attention-item tone-'+(a.tone??'info')} onClick={()=>openAttention(a.id)}>
    <span className="lumi-attention-number">{a.count}</span><span><strong>{a.title}</strong><small>{a.description}</small></span><ChevronRight size={16} aria-hidden="true"/>
   </button>)}</div>
  </div>}
  {editing&&<div className="lumi-board-settings"><div className="lumi-board-settings-title"><strong>Personalize seus módulos</strong><button type="button" onClick={reset}><RotateCcw size={14}/> Restaurar padrão</button></div>
   <p>Arraste os cards no computador ou use as setas para mudar a ordem. Escolha o tamanho e o que deseja exibir. As preferências ficam salvas neste navegador.</p>
   <div className="lumi-board-visibility">{widgets.map(w=><button key={w.id} type="button" className={preferences.hidden.includes(w.id)?'is-hidden':''} aria-pressed={!preferences.hidden.includes(w.id)} onClick={()=>toggleHidden(w.id)}>{preferences.hidden.includes(w.id)?<EyeOff size={14}/>:<Eye size={14}/>} {w.title}</button>)}</div>
  </div>}
  <div className={'lumi-board-grid'+(preferences.view==='list'?' is-list':'')+(editing?' is-editing':'')}>
   {visible.map((w,index)=>{const Icon=w.icon,expanded=isExpanded(w);return <article key={w.id} id={'lumi-widget-'+w.id} className={'lumi-board-widget size-'+sizeOf(w)+(dragTarget===w.id?' is-drop-target':'')} draggable={editing} onDragStart={event=>{if(!editing)return;dragged.current=w.id;event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',w.id);}} onDragEnd={()=>{dragged.current=null;setDragTarget(null);}} onDragOver={event=>{if(!editing)return;event.preventDefault();event.dataTransfer.dropEffect='move';setDragTarget(w.id);}} onDragLeave={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node))setDragTarget(old=>old===w.id?null:old);}} onDrop={event=>{event.preventDefault();dropOn(w.id);}}>
    <div className="lumi-board-widget-head">
     <button className="lumi-board-widget-open" type="button" onClick={()=>setExpanded(w.id,!expanded)} aria-expanded={expanded} aria-controls={'lumi-widget-content-'+w.id}>
      <span className="lumi-widget-icon"><Icon size={19} aria-hidden="true"/></span>
      <span className="lumi-widget-labels"><strong>{w.title}</strong><small>{w.description}</small></span>
      {typeof w.count==='number'&&<span className="lumi-widget-count">{w.count}</span>}
      <span className="lumi-widget-chevron">{expanded?<ChevronDown size={17}/>:<ChevronRight size={17}/>}</span>
     </button>
     {editing&&<div className="lumi-board-widget-actions">
      <span className="lumi-board-drag-label" title="Arraste este módulo"><GripVertical size={15}/></span>
      <button type="button" onClick={()=>move(w.id,-1)} disabled={index===0} aria-label={'Mover '+w.title+' para cima'} title="Mover para cima"><ArrowUp size={14}/></button>
      <button type="button" onClick={()=>move(w.id,1)} disabled={index===visible.length-1} aria-label={'Mover '+w.title+' para baixo'} title="Mover para baixo"><ArrowDown size={14}/></button>
      <button type="button" onClick={()=>toggleSize(w.id)} aria-label={sizeOf(w)==='full'?'Reduzir '+w.title:'Ampliar '+w.title} title={sizeOf(w)==='full'?'Meia largura':'Largura inteira'}>{sizeOf(w)==='full'?<Minimize2 size={14}/>:<Maximize2 size={14}/>}</button>
      <button type="button" onClick={()=>toggleHidden(w.id)} aria-label={'Ocultar '+w.title} title="Ocultar"><EyeOff size={14}/></button>
     </div>}
    </div>
    {expanded&&<div id={'lumi-widget-content-'+w.id} className="lumi-board-widget-content">{w.content}</div>}
   </article>})}
  </div>
  {!visible.length&&<div className="lumi-board-empty"><p>Todos os módulos estão ocultos.</p><button type="button" onClick={reset}>Restaurar quadro</button></div>}
  <p className="lumi-board-footer-note">Organizar os blocos muda apenas a apresentação. Valores, vencimentos e histórico financeiro permanecem intactos.</p>
 </section>;
}
