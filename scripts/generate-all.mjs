import { spawn } from "node:child_process";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { PEOPLE } from "../people.mjs";

const currentFilePath = fileURLToPath(import.meta.url);
const projectRoot = path.resolve(path.dirname(currentFilePath), "..");

function run(command, args, env = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: projectRoot,
      env: { ...process.env, ...env },
      stdio: "inherit",
    });

    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(`${command} ${args.join(" ")} exited with code ${code}`));
    });
  });
}

async function generateAll() {
  for (const person of PEOPLE) {
    console.log(`Generating downloads for ${person}...`);
    await run("npx", ["astro", "build"], {
      CV_PERSON: person,
      CV_MULTI: "1",
    });
    await run("node", ["./scripts/generate-rtf.mjs"], { CV_PERSON: person });
    await run("node", ["./scripts/generate-pdf.mjs"], { CV_PERSON: person });
  }

  console.log(`Generated downloads for: ${PEOPLE.join(", ")}`);
}

generateAll().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
