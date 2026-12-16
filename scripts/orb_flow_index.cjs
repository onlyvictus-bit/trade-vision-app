// Inventory every standalone function, anonymous callback, event registration and HTML control.
const fs=require("node:fs"),ts=require("typescript"),crypto=require("node:crypto");
const relative_path="apps/web/public/quantum-order-flow.html";
const raw=fs.readFileSync(relative_path,"utf8"), source=raw.replace(/\r\n/g,"\n");
const sha256=crypto.createHash("sha256").update(source).digest("hex");
const entries=[], seen=new Map();
function add(kind,name,line,element,expression){
 const ordinal=(seen.get(name)||0)+1;seen.set(name,ordinal);
 const occurrence_id="QOF-"+crypto.createHash("sha256").update([kind,name,line,ordinal].join("|")).digest("hex").slice(0,16);
 entries.push({kind,relative_path,function_name:name,panel_ids:["D03"],panel_mapping:"D03",line,element,field_or_event:name,expression:expression.slice(0,145),purpose:name,evidence_class:"local simulation source",occurrence_id,occurrence_ordinal:ordinal});
}
const lineAt=i=>source.slice(0,i).split("\n").length;
const markup=source.split("<script")[0];
for(const m of markup.matchAll(/<([\w-]+)\b([^>]*?)>/g)){
 const key=m[2].match(/\b(?:id|data-layer|data-scope)="([^"]+)"/)?.[1];
 if(!key&&m[1]!=="button")continue;
 add(/^(button|input|select|canvas)$/.test(m[1])?"interactive_control":"rendered_output",key||"dialog close",lineAt(m.index),m[1],m[0]);
}
for(const m of source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)){
 const start=lineAt(m.index+m[0].indexOf(">")+1);
 const tree=ts.createSourceFile("flow.js",m[1],ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);
 if(tree.parseDiagnostics.length)throw Error("Cannot parse standalone script");
 function walk(n,owner){
  const fn=ts.isFunctionLike(n),event=ts.isCallExpression(n)&&n.expression.getText(tree).endsWith(".addEventListener");
  if(fn||event){
   const name=event?n.expression.getText(tree).replace(".addEventListener","")+" "+n.arguments[0].getText(tree):
    n.name?.getText(tree)||n.parent.name?.getText(tree)||owner+" callback";
   add("bound_attribute",name,start+tree.getLineAndCharacterOfPosition(n.getStart(tree)).line,event?"event":"function",n.getText(tree));
   owner=name;
  }
  ts.forEachChild(n,c=>walk(c,owner));
 }
 walk(tree,"session");
}
if(!entries.some(x=>x.function_name==="drawHeat")||!entries.some(x=>x.function_name==="footprint"))throw Error("Incomplete inventory");
module.exports={relative_path,sha256,entries};
if(require.main===module)console.log(JSON.stringify(module.exports));
