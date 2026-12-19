// Builds the static export that the Android app bundles, without clobbering the web build.
//
// `output: "export"` cannot contain server routes, so src/app/api (the cloud-backup endpoint, which only the
// website serves) is set aside for the duration of the export and always put back.
//
// `output: "export"` only moves the *exported files* (to .next-native). Next's working files still go to
// .next, which is also where `next start` serves the web app from. So: set the web build aside, run the
// export, discard the export's scratch files, and put the web build back.
import { spawnSync } from "node:child_process";
import fs from "node:fs";

const STASH = ".next-web";
const API = "src/app/api";
const API_STASH = ".app-api-stash"; // outside src/, so the build never compiles it
if (fs.existsSync(STASH)) {
  console.error(`${STASH} is left over from an interrupted run. Move it back to .next (or delete it), then retry.`);
  process.exit(1);
}
if (fs.existsSync(API_STASH)) {
  console.error(`${API_STASH} is left over from an interrupted run. Move it back to ${API} (or delete it), then retry.`);
  process.exit(1);
}
if (fs.existsSync(".next")) fs.renameSync(".next", STASH);
if (fs.existsSync(API)) fs.renameSync(API, API_STASH);

let status = 1;
try {
  status = spawnSync("npx", ["next", "build"], {
    stdio: "inherit",
    env: { ...process.env, BUILD_TARGET: "native", NEXT_PUBLIC_NATIVE: "1" },
  }).status ?? 1;
} finally {
  fs.rmSync(".next", { recursive: true, force: true }); // scratch from the export, not the web build
  if (fs.existsSync(STASH)) fs.renameSync(STASH, ".next");
  if (fs.existsSync(API_STASH)) fs.renameSync(API_STASH, API);
}
process.exit(status);
