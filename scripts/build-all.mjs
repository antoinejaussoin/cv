import { cp, mkdir, readdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { PEOPLE } from "../people.mjs";

const currentFilePath = fileURLToPath(import.meta.url);
const projectRoot = path.resolve(path.dirname(currentFilePath), "..");
const distRoot = path.join(projectRoot, "dist");
const downloadsRoot = path.join(projectRoot, "downloads");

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

async function pathExists(targetPath) {
  try {
    await stat(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function copyDownloads(person) {
  const sourceDirectory = path.join(downloadsRoot, person);
  const targetDirectory = path.join(distRoot, person, "downloads");

  if (!(await pathExists(sourceDirectory))) {
    return;
  }

  const entries = await readdir(sourceDirectory);
  if (entries.length === 0) {
    return;
  }

  await mkdir(targetDirectory, { recursive: true });

  for (const entry of entries) {
    await cp(
      path.join(sourceDirectory, entry),
      path.join(targetDirectory, entry),
      { recursive: true },
    );
  }

  console.log(`Copied downloads for ${person} into dist/${person}/downloads`);
}

async function buildAll() {
  await rm(distRoot, { recursive: true, force: true });

  for (const person of PEOPLE) {
    console.log(`Building site for ${person}...`);
    await run("npx", ["astro", "build"], {
      CV_PERSON: person,
      CV_MULTI: "1",
    });
    await copyDownloads(person);
  }

  console.log(`Built sites for: ${PEOPLE.join(", ")}`);
}

buildAll().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
