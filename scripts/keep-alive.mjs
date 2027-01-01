import { spawn } from "node:child_process";

const [, , label, cmdOrNode, ...args] = process.argv;
if (!label || !cmdOrNode) {
  console.error("Usage: node scripts/keep-alive.mjs <label> <cmd|node> [...args]");
  process.exit(1);
}

const cmd = cmdOrNode === "node" ? process.execPath : cmdOrNode;

function launch() {
  const child = spawn(cmd, args, {
    stdio: "inherit",
    windowsHide: true,
  });

  child.on("exit", (code, signal) => {
    console.log(
      `[${new Date().toISOString()}] [${label}] exited (code=${code}, signal=${signal}). Restarting in 3s...`
    );
    setTimeout(launch, 3000);
  });
}

launch();
