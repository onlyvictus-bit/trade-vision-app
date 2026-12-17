// Market-data bridge only. Credentials arrive once through anonymous stdin.
// stdout carries JSON lines with base64 binary packets. stderr stays silent.
"use strict";
const readline=require("node:readline");

function output(value){ process.stdout.write(JSON.stringify(value)+"\n"); }
function fail(code){ output({type:"state",state:"ERROR",code}); }
const input=readline.createInterface({input:process.stdin,terminal:false});
input.once("line", line=>{
  let config;
  try { config=JSON.parse(line); } catch { fail("invalid_config"); return; }
  const {client_id,token,security_id}=config;
  // Existing callers are NSE equities.  F&O callers must explicitly send the
  // matching segment so an option contract never subscribes as an equity.
  const segment=config.segment===undefined ? "NSE_EQ" : config.segment==="NSE_FNO" ? "NSE_FNO" : config.segment==="NSE_EQ" ? "NSE_EQ" : null;
  const depth_level=config.depth_level===20 || config.depth_level===200 ? config.depth_level : null;
  if(!/^[A-Za-z0-9_-]{1,80}$/.test(String(client_id)) || !/^[A-Za-z0-9_-]{1,80}$/.test(String(security_id)) || typeof token!=="string" || token.length<8 || token.length>2048 || !segment || (config.depth_level!==undefined && config.depth_level!==5 && !depth_level)){ fail("invalid_config"); return; }
  const url="wss://api-feed.dhan.co?version=2&token="+encodeURIComponent(token)+"&clientId="+encodeURIComponent(client_id)+"&authType=2";
  let socket,depthSocket,depthRetry,fullAlive=true;
  function closeDepth(){ if(depthSocket && depthSocket.readyState===WebSocket.OPEN){ try{depthSocket.close();}catch{} } }
  function scheduleDepthRetry(){
    if(!depth_level || !fullAlive || depthRetry) return;
    depthRetry=setTimeout(()=>{ depthRetry=null; if(fullAlive && socket && socket.readyState===WebSocket.OPEN) connectDepth(); },2000);
  }
  function connectDepth(){
    if(!depth_level || !fullAlive) return;
    const depthUrl=(depth_level===20 ? "wss://depth-api-feed.dhan.co/twentydepth" : "wss://full-depth-api.dhan.co/")+"?token="+encodeURIComponent(token)+"&clientId="+encodeURIComponent(client_id)+"&authType=2";
    try { depthSocket=new WebSocket(depthUrl); } catch { output({type:"depth_state",state:"ERROR",level:depth_level,code:"socket_unavailable"}); return; }
    depthSocket.binaryType="arraybuffer";
    depthSocket.addEventListener("open",()=>{
      const request=depth_level===200
        ? {RequestCode:23,ExchangeSegment:segment,SecurityId:String(security_id)}
        : {RequestCode:23,InstrumentCount:1,InstrumentList:[{ExchangeSegment:segment,SecurityId:String(security_id)}]};
      depthSocket.send(JSON.stringify(request));
      output({type:"depth_state",state:"CONNECTED",level:depth_level});
    });
    depthSocket.addEventListener("message",event=>{
      if(event.data instanceof ArrayBuffer) output({type:"depth",level:depth_level,received_at:Math.floor(Date.now()/1000),data:Buffer.from(event.data).toString("base64")});
    });
    depthSocket.addEventListener("close",()=>{ output({type:"depth_state",state:"CLOSED",level:depth_level}); scheduleDepthRetry(); });
    depthSocket.addEventListener("error",()=>output({type:"depth_state",state:"ERROR",level:depth_level,code:"connection_failed"}));
  }
  try { socket=new WebSocket(url); } catch { fail("socket_unavailable"); return; }
  socket.binaryType="arraybuffer";
  socket.addEventListener("open",()=>{
    socket.send(JSON.stringify({RequestCode:21,InstrumentCount:1,InstrumentList:[{ExchangeSegment:segment,SecurityId:String(security_id)}]}));
    output({type:"state",state:"CONNECTED"});
    connectDepth();
  });
  socket.addEventListener("message",event=>{
    if(event.data instanceof ArrayBuffer) output({type:"packet",data:Buffer.from(event.data).toString("base64")});
  });
  socket.addEventListener("close",()=>{ fullAlive=false; if(depthRetry) clearTimeout(depthRetry); closeDepth(); output({type:"state",state:"CLOSED"}); });
  socket.addEventListener("error",()=>fail("connection_failed"));
});
