import {useEffect,useRef,useState} from "react";
import {api} from "../../api/client";

// Client pacing uses the recorded event-step endpoint. It never advances D03.
export function SeededReplaySpeed({session,onChange}:{session:any,onChange:(row:any)=>void}){
 const [speed,setSpeed]=useState(1),[running,run]=useState(false),[error,fail]=useState("");
 const current=useRef(session);current.current=session;
 const update=useRef(onChange);update.current=onChange;
 const generation=useRef(0),inflight=useRef(false);
 const id=session?.session_id;
 useEffect(()=>{generation.current++;run(false);fail("")},[id]);
 useEffect(()=>{if(session?.state==="paused")run(false)},[session?.state]);
 useEffect(()=>{
  if(!running||!id)return;
  let active=true,timer:ReturnType<typeof setTimeout>|undefined;
  const seq=++generation.current;
  async function tick(){
   if(!active||seq!==generation.current)return;
   if(inflight.current){timer=setTimeout(tick,100);return}
   inflight.current=true;
   try{
    const before=current.current;
    if(before?.session_id!==id)throw Error("Session changed.");
    const times=before.events?.map((e:any)=>e.virtual_timestamp_ns)??[];
    if(!times.length||before.current_timestamp_ns>=times[times.length-1]){run(false);return}
    const {data}=await api.stepReplay(id,1);
    if(!active||seq!==generation.current)return;
    if(data.session_id!==id||data.current_timestamp_ns<=before.current_timestamp_ns)throw Error("Replay did not advance.");
    update.current(data);
    timer=setTimeout(tick,1000/speed);
   }catch{if(active){run(false);fail("Replay pacing failed. Inspect the session before retrying.")}}
   finally{inflight.current=false}
  }
  timer=setTimeout(tick,1000/speed);
  return ()=>{active=false;clearTimeout(timer);generation.current++};
 },[running,id,speed]);
 return <div><label>Seeded replay speed<select aria-label="Seeded replay speed" value={speed} disabled={running} onChange={e=>setSpeed(Number(e.target.value))}>
  <option value={0.5}>0.5 events / second</option><option value={1}>1 event / second</option><option value={2}>2 events / second</option></select></label>
  <button disabled={!id} onClick={()=>{fail("");run(v=>!v)}}>{running?"Stop event pacing":"Start event pacing"}</button>
  {error&&<p role="alert">{error}</p>}<p>Independent seeded events. Stop pacing before changing the replay position.</p></div>
}
