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
  if(!/^[A-Za-z0-9_-]{1,80}$/.test(String(client_id)) || !/^[A-Za-z0-9_-]{1,80}$/.test(String(security_id)) || typeof token!=="string" || token.length<8 || token.length>2048){ fail("invalid_config"); return; }
  const url="wss://api-feed.dhan.co?version=2&token="+encodeURIComponent(token)+"&clientId="+encodeURIComponent(client_id)+"&authType=2";
  let socket;
  try { socket=new WebSocket(url); } catch { fail("socket_unavailable"); return; }
  socket.binaryType="arraybuffer";
  socket.addEventListener("open",()=>{
    socket.send(JSON.stringify({RequestCode:21,InstrumentCount:1,InstrumentList:[{ExchangeSegment:"NSE_EQ",SecurityId:String(security_id)}]}));
    output({type:"state",state:"CONNECTED"});
  });
  socket.addEventListener("message",event=>{
    if(event.data instanceof ArrayBuffer) output({type:"packet",data:Buffer.from(event.data).toString("base64")});
  });
  socket.addEventListener("close",()=>output({type:"state",state:"CLOSED"}));
  socket.addEventListener("error",()=>fail("connection_failed"));
});
