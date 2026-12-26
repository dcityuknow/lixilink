import { build } from "esbuild";
await build({ entryPoints: ["scripts/smoke.mjs"], bundle: true, platform: "node", format: "esm", outfile: "scripts/smoke.bundle.mjs", banner: { js: "import{createRequire as __cr}from'module';const require=__cr(import.meta.url);" }, logLevel: "error" });
console.log("smoke bundle ready");
