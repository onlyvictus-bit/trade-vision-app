import { join } from "node:path";
import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import react from "@vitejs/plugin-react";

export default defineConfig({
  cacheDir: "./.vite-orb",
  resolve: { alias: { "@tradevision/contracts": fileURLToPath(new URL("../../packages/contracts/dist/index.js", import.meta.url)) } },
  plugins: [react(), {
    name: "orb-local-audit",
    apply: "serve",
    configureServer(server) {
      // Private snapshot fallback for offline research and older running companions.
      // Never expose the market-data directory as static files.
      server.middlewares.use("/orb-saved-replay", async (req,res)=>{
        res.setHeader("Cache-Control","no-store");
        res.setHeader("X-Content-Type-Options","nosniff");
        res.setHeader("Content-Type","application/json");
        if(req.method!=="POST"||!["127.0.0.1","::1","::ffff:127.0.0.1"].includes(req.socket.remoteAddress)||
           !["127.0.0.1:5197","localhost:5197"].includes(req.headers.host)||
           req.headers.origin!=="http://"+req.headers.host||req.headers["x-trade-vision"]!=="market-data"||
           !["/archive-list","/archive-read"].includes(req.url)||!(Number(req.headers["content-length"])<=512)){
          res.statusCode=403;return res.end("{}");
        }
        try{
          const root=join(process.env.LOCALAPPDATA,"TradeVision","DhanDepth","replay-snapshots");
          const index=JSON.parse(await readFile(join(root,"index.json"),"utf8"));
          if(req.url==="/archive-list")return res.end(JSON.stringify(index));
          let body="";
          for await(const chunk of req)body+=chunk;
          const {date,segment,security_id}=JSON.parse(body);
          if(!/^[0-9]{19}$/.test(index.batch)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||
             !["NSE_EQ","NSE_FNO"].includes(segment)||!/^\d{1,15}$/.test(security_id)||
             !index.sessions.some(e=>e.date===date&&e.instrument.security_id===security_id&&e.instrument.exchange_segment===segment))throw Error();
          res.end(await readFile(join(root,index.batch,date+"_"+segment+"_"+security_id+".json")));
        }catch{res.statusCode=404;res.end('{"error":"Local replay snapshot unavailable."}')}
      });
      server.middlewares.use("/orb-feature-registry.json", async (req, res) => {
        res.setHeader("Cache-Control", "no-store");
        if (!["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress) ||
            !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host ?? "") ||
            (req.headers.origin && req.headers.origin !== "http://" + req.headers.host)) {
          res.statusCode = 403;
          return res.end();
        }
        try {
          const json = await readFile(new URL("../../docs/fable/orb-integration/ORB_FEATURE_REGISTRY.json", import.meta.url));
          res.setHeader("Content-Type", "application/json");
          const document = JSON.parse(json);
          // No stale green after a code change, even before the local index is regenerated.
          const digests = new Map();
          for (const row of document.features.filter(r => r.last_verified_at)) {
            for (const [name, hash] of Object.entries(row.dependency_hashes)) {
              if (!/^(apps|scripts)\/[a-z0-9._/-]+$/i.test(name) || name.includes("..")) throw Error("Invalid dependency");
              if (!digests.has(name)) {
                const bytes = await readFile(new URL("../../" + name, import.meta.url));
                digests.set(name,createHash("sha256").update(bytes).digest("hex"));
              }
              if (digests.get(name)!==hash) {
                Object.assign(row,{overall_status:"AMBER",verification_status:"STALE",test_results:"STALE",status_reason:"Dependency changed. Repeat the affected check.",last_verified_at:null});
                break;
              }
            }
          }
          res.end(JSON.stringify(document));
        } catch {
          res.statusCode = 503;
          res.end("Registry unavailable");
        }
      });
    },
  }],
  build: {
    emptyOutDir: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/react") || id.includes("node_modules/react-dom")) {
            return "react-vendor";
          }
          if (id.includes("node_modules/zod")) {
            return "validation-vendor";
          }
        },
      },
    },
  },
  server: {
    host: "127.0.0.1",
    port: 5173,
    proxy: {
      "/api": process.env.TRADEVISION_API_PROXY || "http://127.0.0.1:8000",
      "/health": process.env.TRADEVISION_API_PROXY || "http://127.0.0.1:8000",
      "/ready": process.env.TRADEVISION_API_PROXY || "http://127.0.0.1:8000",
    },
  },
});
