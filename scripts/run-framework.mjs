import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readExecutionProfile } from "./execution-profile.mjs";

const [command, ...rest] = process.argv.slice(2);
const args = rest.filter((arg) => arg !== "--mock");
if (!["dev", "build"].includes(command)) throw new Error("Expected dev or build.");
const managedLinux = readExecutionProfile() === "managed-linux";

if (managedLinux && command === "build") {
  const result = spawnSync("bash", [
    fileURLToPath(new URL("./build-verified.sh", import.meta.url)), ...args,
  ], { stdio: "inherit" });
  if (result.error) throw result.error;
  process.exit(result.status ?? 1);
}

if (command === "dev" && !managedLinux) {
  if (rest.includes("--mock")) {
    process.env.VITE_CENTRAL_MOCK = "1";
    console.log("[central] Mock em memória ativado.");
  } else {
    try {
      const { prepararLocal } = await import("./preparar-local.mjs");
      console.log("[central] " + (await prepararLocal()));
    } catch (error) {
      process.env.VITE_CENTRAL_MOCK = "1";
      console.warn("[central] Banco local indisponível. Usando o mock em memória.", error);
    }
  }
}

// Import in this process so the preview owner retains its PID and signals.
const cli = new URL(managedLinux
  ? "../node_modules/vite/bin/vite.js"
  : "../node_modules/vinext/dist/cli.js", import.meta.url);
process.argv = [process.execPath, fileURLToPath(cli), command,
  ...(!managedLinux && command === "dev" ? ["--port", "5173"] : []), ...args];
await import(cli.href);
