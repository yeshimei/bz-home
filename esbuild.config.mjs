// bz-home 构建：入口 src/main.ts，产物直出测试库插件目录（可用 BZ_HOME_VAULT_DIR 覆盖）。
import esbuild from "esbuild";
import fs from "fs";
import path from "path";

const mode = process.argv[2] === "production" ? "production" : process.argv[2] === "once" ? "once" : "watch";
const prod = mode === "production";
const OUT_DIR = process.env.BZ_HOME_VAULT_DIR || "E:/Obsidian/bz/.obsidian/plugins/bz-home";
fs.mkdirSync(OUT_DIR, { recursive: true });

const ctx = await esbuild.context({
  entryPoints: ["src/main.ts"],
  bundle: true,
  external: ["obsidian", "electron", "@codemirror/*", "os", "node:fs", "node:path"],
  format: "cjs",
  target: "es2018",
  logLevel: "info",
  sourcemap: prod ? false : "inline",
  treeShaking: true,
  minify: prod,
  charset: "utf8",
  define: {
    __BZ_DEV__: "false",
    __BZ_USAGE_URL__: '""',
    __BZ_USAGE_PROJECT__: '""',
  },
  outfile: path.join(OUT_DIR, "main.js"),
});

if (mode === "once") {
  await ctx.rebuild();
  await ctx.dispose();
  process.exit(0);
} else if (prod) {
  await ctx.rebuild();
  await ctx.dispose();
  process.exit(0);
} else {
  await ctx.watch();
  console.log(`[bz-home] watching -> ${OUT_DIR}`);
}
