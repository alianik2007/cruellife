import { spawn } from "node:child_process";

const mode = process.argv[2] === "start" ? "start" : "dev";
const port = process.env.PORT || "3000";
const host = process.env.HOST || "0.0.0.0";
const nextArgs =
  mode === "start"
    ? ["node_modules/next/dist/bin/next", "start", "-p", port, "-H", host]
    : ["node_modules/next/dist/bin/next", "dev", "-p", port, "-H", host];

const web = spawn(process.execPath, nextArgs, { stdio: "inherit" });
const bot = spawn(process.execPath, ["bot/index.mjs"], { stdio: "inherit" });

function shutdown() {
  web.kill();
  bot.kill();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

web.on("exit", (code) => {
  bot.kill();
  process.exit(code ?? 0);
});

bot.on("exit", (code) => {
  if (code && code !== 0) {
    console.error(`[Cruellife] Bot exited with code ${code}`);
  }
});
