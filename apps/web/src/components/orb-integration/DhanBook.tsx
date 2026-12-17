import {useEffect,useMemo,useRef} from "react";
import {whenIST,type DhanState} from "./useDhan";
import type {DhanDepthLevel} from "./dhanFlowModel";

const price=(n:number)=>n.toFixed(2);
export const activeRows=(rows:DhanDepthLevel[])=>rows.filter(x=>x.quantity>0&&x.price>0);

export function DhanBook({feed,now,live}:{feed:NonNullable<DhanState["stream"]>;now:number;live:boolean}){
 const level=feed.depth_level??5;
 const deep=feed.book;
 const tick=feed.ticks.at(-1);
 const book=level===5?tick:deep?.level===level&&deep.security_id===feed.security_id&&
   deep.exchange_segment===(feed.exchange_segment==="NSE_FNO"?2:1)?deep:null;
 const stamp=level===5?tick?.time:deep?.observed_at;
 const bids=activeRows(book?.bids??[]), asks=activeRows(book?.asks??[]);
 const count=Math.max(bids.length,asks.length);
 const current=(level===5?live:feed.depth_state==="RECEIVED")&&stamp&&now>=stamp-2&&now-stamp<=15&&bids.length>0&&asks.length>0;
 const scale=Math.max(1,...bids.concat(asks).map(r=>r.quantity));
 const total=(a:DhanDepthLevel[])=>a.reduce((x,r)=>x+r.quantity,0);
 const buy=total(bids),sell=total(asks);
 return <div className="dh-book" aria-label="Dhan order book">
  <p><b>{level} levels requested · {bids.length} bids / {asks.length} asks</b> · {current?(level===5?"Fresh":"Recently received · "+feed.depthCheck):count?"Last snapshot only":feed.depth_state==="ERROR"||feed.depth_state==="CLOSED"?"Depth connection failed":"Waiting for depth"}
  {stamp?" · "+(level===5?"Trade ":"Received ")+whenIST(stamp):""}</p>
  {level>5&&!count&&<p className="dh-warning">No populated {level}-level book received. Check during the session or try 5 levels. The chart uses the separate five-level feed.</p>}
  {!!count&&<><div className="dh-line"><strong>Bid {buy.toLocaleString("en-IN")}</strong>
   <span className="dh-meter"><i style={{width:100*buy/(buy+sell)+"%"}}/></span>
   <strong>Ask {sell.toLocaleString("en-IN")}</strong>
   {bids.length>0&&asks.length>0&&<span>Spread ₹{price(asks[0].price-bids[0].price)}</span>}</div>
   <div className="dh-table"><table><thead><tr><th>Orders</th><th>Bid qty</th><th>Bid ₹</th><th>Ask ₹</th><th>Ask qty</th><th>Orders</th></tr></thead>
   <tbody>{Array.from({length:count},(_,k)=>{
    const b=bids[k],a=asks[k];
    return <tr key={k}><td>{b?.orders??"—"}</td><td style={{background:b?"linear-gradient(to left,#1b6257 "+100*b.quantity/scale+"%,transparent 0)":""}}>{b?.quantity??"—"}</td>
    <td style={{color:"#66e0bc"}}>{b?price(b.price):"—"}</td><td style={{color:"#fc9195"}}>{a?price(a.price):"—"}</td>
    <td style={{background:a?"linear-gradient(to right,#733141 "+100*a.quantity/scale+"%,transparent 0)":""}}>{a?.quantity??"—"}</td><td>{a?.orders??"—"}</td></tr>
   })}</tbody></table></div></>}
 </div>
}

// Unverified deep quotes use a separate scale and never set a trade price.
export function DepthHistory({books,end,watching=false}:{books:{observed_at:number;received_at?:number;bids:DhanDepthLevel[];asks:DhanDepthLevel[]}[];end:number;watching?:boolean}){
 const canvas=useRef<HTMLCanvasElement>(null);
 const recent=useMemo(()=>books.filter(b=>b.observed_at<end&&(b.received_at??0)<end&&b.observed_at>=end-300),[books,end]);
 useEffect(()=>{
  const c=canvas.current?.getContext("2d");
  if(!c)return;
  c.clearRect(0,0,1080,176);
  const levels=recent.flatMap(b=>[...b.bids,...b.asks]);
  if(!levels.length)return;
  let lo=Infinity,hi=-Infinity,max=1;
  for(const r of levels){lo=Math.min(lo,r.price);hi=Math.max(hi,r.price);max=Math.max(max,r.quantity)}
  c.fillStyle="#b2d2ea";c.font="13px monospace";
  c.fillText(hi.toFixed(2),8,14);c.fillText(lo.toFixed(2),8,146);
  c.fillText("−5 min",86,171);c.fillText(watching?"Now":"Cursor",1020,171);
  for(const b of recent){
    const x=84+(b.observed_at-end+300)*3.3;
    for(const side of ["bids","asks"] as const)for(const row of b[side]){
      const v=Math.sqrt(row.quantity/max);
      c.fillStyle=side==="bids"?"rgba(30,214,181,"+v+")":"rgba(255,158,72,"+v+")";
      c.fillRect(x,4+(hi-row.price)/Math.max(.0001,hi-lo)*140,3.4,4);
    }
  }
 },[recent,watching]);
 if(!books.length)return null;
 return <details><summary>Raw depth heatmap · unverified · {recent.length} seconds captured in previous 5 minutes</summary>
   <small>Unverified feed · green bids, amber asks. Blank columns have no capture. Deep quotes can differ from trades.</small>
   <canvas ref={canvas} width={1080} height={176} style={{display:"block",width:"100%",background:"#07111c"}} aria-label={watching?"Recent depth receipts":"Raw depth history at replay cursor"}/>
 </details>;
}
