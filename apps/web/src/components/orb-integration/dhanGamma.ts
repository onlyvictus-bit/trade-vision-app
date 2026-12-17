// Relative GEX avoids assuming whether a provider OI unit is a lot or a share.
// Each scope uses one underlying. Sign is a scenario, not observed dealer inventory.
export type GammaLeg={strike:number;side:string;gamma:number;open_interest:number;implied_volatility:number|null};
export type Slice={expiry:string;spot:number;contracts:GammaLeg[];received:number};
export type GammaMark={kind:"call"|"put"|"negative"|"zero";price:number};
export function estimateGamma(slices:Slice[]){
 if(!slices.length||new Set(slices.map(x=>x.expiry)).size!==slices.length)return;
 const spot=slices.at(-1)!.spot;
 if(!Number.isFinite(spot)||spot<=0)return;
 const call=new Map<number,number>(),put=new Map<number,number>(),net=new Map<number,number>();
 let gross=0,covered=0;
 const terms:{k:number;v:number;signOI:number}[]=[];
 for(const s of slices){
  if(!s.contracts.length||!Number.isFinite(s.spot)||Math.abs(s.spot/spot-1)>.02)return;
  const years=(Date.parse(s.expiry+"T15:30:00+05:30")/1000-s.received)/(365*86400);
  if(!(years>0))return;
  for(const r of s.contracts){
   if(!["CALL","PUT"].includes(r.side)||![r.strike,r.gamma,r.open_interest].every(Number.isFinite)||
    r.strike<=0||r.gamma<0||r.open_interest<0)return;
   const isCall=r.side==="CALL",oi=isCall?call:put;
   oi.set(r.strike,(oi.get(r.strike)??0)+r.open_interest);
   const absExposure=r.gamma*r.open_interest*spot*spot*.01;
   gross+=absExposure;
   net.set(r.strike,(net.get(r.strike)??0)+(isCall?1:-1)*absExposure);
   const v=(r.implied_volatility??0)/100*Math.sqrt(years);
   if(Number.isFinite(v)&&v>0&&r.open_interest>0){
    terms.push({k:r.strike,v,signOI:(isCall?1:-1)*r.open_interest});covered+=absExposure;
   }
  }
 }
 if(!Number.isFinite(gross)||gross<=0)return;
 const levels:GammaMark[]=[];
 function peak(kind:GammaMark["kind"],rows:Map<number,number>,sign=1){
  let best=0,price=0;
  for(const [k,v] of rows)if(v*sign>best){best=v*sign;price=k}
  if(price)levels.push({kind,price});
 }
 peak("call",call);peak("put",put);peak("negative",net,-1);
 // Reprice using Black-Scholes gamma with flat IV per leg, zero carry and constant OI.
 // Require material IV coverage and a sign change, never extrapolate a crossing.
 const gamma=(p:number)=>terms.reduce((sum,t)=>{
  const d1=Math.log(p/t.k)/t.v+t.v/2;
  return sum+t.signOI*Math.exp(-.5*d1*d1)/(p*t.v*Math.sqrt(2*Math.PI));
 },0);
 let nearest=Infinity;
 if(covered/gross>=.95&&terms.some(t=>t.signOI<0)&&terms.some(t=>t.signOI>0)){
  let left=.8*spot, y=gamma(left);
  for(let j=1;j<=160;j++){
   const right=spot*(.8+j*.0025),z=gamma(right);
   if(y*z<0){
    let a=left,b=right;
    for(let k=0;k<25;k++){const m=(a+b)/2;if(gamma(m)*y>0)a=m;else b=m}
    const root=(a+b)/2;
    if(Math.abs(root-spot)<Math.abs(nearest-spot))nearest=root;
   }
   if(z!==0){left=right;y=z}
  }
 }
 if(Number.isFinite(nearest))levels.push({kind:"zero",price:Number(nearest.toFixed(2))});
 const profile=Array.from(net,([price,n])=>({price,netExposure:n/gross*100})).sort((a,b)=>a.price-b.price);
 return {levels,profile,spot,coverage:covered/gross,net:profile.reduce((v,x)=>v+x.netExposure,0),
  asOf:new Date(Math.max(...slices.map(s=>s.received))*1000).toISOString(),
  exposureUnit:"% of gross estimated GEX",model:"Call + / put − · relative OI-weighted gamma"};
}
