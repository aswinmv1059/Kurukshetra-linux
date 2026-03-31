"use strict";

const fs = require("fs");
const path = require("path");

const rootDir = path.resolve(__dirname, "..");
const outDir = path.join(rootDir, "ios-web");

const entriesToCopy = [
  "assets",
  "css",
  "data",
  "fonts",
  "js",
  "security",
  "combined.js",
  "index.html"
];

function removeDir(targetPath) {
  fs.rmSync(targetPath, { recursive: true, force: true });
}

function ensureDir(targetPath) {
  fs.mkdirSync(targetPath, { recursive: true });
}

function copyEntry(relativePath) {
  const sourcePath = path.join(rootDir, relativePath);
  const targetPath = path.join(outDir, relativePath);

  fs.cpSync(sourcePath, targetPath, {
    recursive: true,
    force: true
  });
}

removeDir(outDir);
ensureDir(outDir);
entriesToCopy.forEach(copyEntry);

console.log(`Prepared Capacitor web assets in ${outDir}`);
