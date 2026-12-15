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
