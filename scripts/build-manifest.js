#!/usr/bin/env node
/* Builds audio/manifest.json from the .mp3 files in audio/ and prints a coverage report.
   Usage: node scripts/build-manifest.js */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.join(__dirname, "..");
const dir = path.join(root, "audio");

const files = fs.readdirSync(dir).filter(f => !f.startsWith("._") && f !== ".DS_Store");
const mp3 = files.filter(f => /\.mp3$/i.test(f));
const good = mp3.filter(f => /^[a-z0-9_]+\.mp3$/.test(f));
const bad = files.filter(f => !good.includes(f) && f !== "manifest.json");

const ids = good.map(f => f.slice(0, -4)).sort();
fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(ids) + "\n");
console.log(`audio/manifest.json: ${ids.length} clips`);

if (bad.length) {
  console.log("\n⚠️  Files with an unexpected name (not added; rename them to <id>.mp3):");
  bad.forEach(f => console.log("   - " + JSON.stringify(f)));
}

/* read SCRIPT out of story.js without running the rest of the story */
const src = fs.readFileSync(path.join(root, "story.js"), "utf8");
const m = /const SCRIPT=(\{[\s\S]*?\n\});/.exec(src);
if (!m) { console.log("\n(could not find SCRIPT in story.js — skipping report)"); process.exit(0); }
const SCRIPT = vm.runInNewContext("(" + m[1] + ")");

/* same choice as engine.js pickClip(): <id>_b / <id>_g, then <id> */
const have = new Set(ids);
const pick = (id, girl) => have.has(id + (girl ? "_g" : "_b")) ? id + (girl ? "_g" : "_b") : have.has(id) ? id : null;

const missing = [];
for (const id of Object.keys(SCRIPT)) {
  const b = pick(id, false), g = pick(id, true);
  if (!b && !g) missing.push(`${id}  (boy + girl)`);
  else if (!b) missing.push(`${id}  (boy only)`);
  else if (!g) missing.push(`${id}  (girl only)`);
}
const keys = new Set(Object.keys(SCRIPT));
const orphans = ids.filter(c => !keys.has(c) && !keys.has(c.replace(/_[bg]$/, "")));

console.log(`\nSCRIPT lines without a recording (device voice is used): ${missing.length}`);
missing.forEach(x => console.log("   - " + x));
console.log(`\nRecordings with no matching SCRIPT id: ${orphans.length}`);
orphans.forEach(x => console.log("   - " + x + ".mp3"));
