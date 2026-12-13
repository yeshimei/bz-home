// bz-home 构建：入口 src/main.ts，产物直出测试库插件目录（可用 BZ_HOME_VAULT_DIR 覆盖）。
import esbuild from "esbuild";
import fs from "fs";
import path from "path";
import { assertNoSecrets } from "./scripts/check-secrets.mjs";

const mode = process.argv[2] === "production" ? "production" : process.argv[2] === "once" ? "once" : "watch";
const prod = mode === "production";
const OUT_DIR = process.env.BZ_HOME_VAULT_DIR || "D:/ob/bz home/.obsidian/plugins/bz-home";
const OUT_FILE = path.join(OUT_DIR, "main.js");
const RELEASE_MAIN = path.join(process.cwd(), "main.js");
fs.mkdirSync(OUT_DIR, { recursive: true });

// 源码先扫一遍；产物写入后再扫一遍。任何旧码/私钥命中都直接阻断构建。
assertNoSecrets();

const secretGuard = {
  name: "secret-guard",
  setup(build) {
    build.onEnd((result) => {
      if (result.errors.length) return;
      try {
        assertNoSecrets([OUT_FILE]);
      } catch (e) {
        console.error(e instanceof Error ? e.message : String(e));
        process.exit(1);
      }
    });
  },
};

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
  outfile: OUT_FILE,
  plugins: [secretGuard],
});

if (mode === "once") {
  await ctx.rebuild();
  await ctx.dispose();
  assertNoSecrets([OUT_FILE]);
  process.exit(0);
} else if (prod) {
  await ctx.rebuild();
  await ctx.dispose();
  assertNoSecrets([OUT_FILE]);
  fs.copyFileSync(OUT_FILE, RELEASE_MAIN);
  console.log("[bz-home] production → 仓库根 main.js + 测试库");
  process.exit(0);
} else {
  await ctx.watch();
  console.log(`[bz-home] watching -> ${OUT_DIR}`);
}

