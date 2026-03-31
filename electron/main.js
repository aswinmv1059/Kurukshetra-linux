const crypto = require("crypto");
const { execFile } = require("child_process");
const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const { app, BrowserWindow, dialog, Menu, shell, ipcMain } = require("electron");

const CUSTOM_SIGNAL_NAMES_RELATIVE_PATH = path.join("data", "custom-signal-names.json");
const SIGNAL_CODE_PATTERN = /^[A-Z0-9]{2,12}$/;
const SIGNAL_NAME_PATTERN = /^[A-Z0-9][A-Z0-9 /&().-]{1,63}$/;
const DEFAULT_MIRROR_PORT = 18455;

let mirrorServer = null;
let mirrorClients = new Set();
let mirrorState = null;
let mirrorServerPort = DEFAULT_MIRROR_PORT;

if (process.platform === "win32") {
  // Runtime tuning for Windows 10 class hardware (including Intel i5 systems).
  app.commandLine.appendSwitch("enable-gpu-rasterization");
  app.commandLine.appendSwitch("num-raster-threads", "4");
  app.commandLine.appendSwitch("disable-background-timer-throttling");
  app.commandLine.appendSwitch("disable-renderer-backgrounding");
}

function sha256File(filePath) {
  const data = fs.readFileSync(filePath);
  return crypto.createHash("sha256").update(data).digest("hex");
}

function normalizeSignalCode(value) {
  return String(value || "")
    .toUpperCase()
    .replace(/\s+/g, "")
    .trim();
}

function normalizeSignalName(value) {
  return String(value || "")
    .toUpperCase()
    .replace(/\s+/g, " ")
    .trim();
}

function sanitizeSignalNameMap(rawMap) {
  if (!rawMap || typeof rawMap !== "object" || Array.isArray(rawMap)) {
    return {};
  }

  const sanitized = {};
  for (const [rawCode, rawName] of Object.entries(rawMap)) {
    const code = normalizeSignalCode(rawCode);
    const name = normalizeSignalName(rawName);
    if (!SIGNAL_CODE_PATTERN.test(code)) continue;
    if (!SIGNAL_NAME_PATTERN.test(name)) continue;
    sanitized[code] = name;
  }

  return Object.fromEntries(
    Object.entries(sanitized).sort((a, b) => a[0].localeCompare(b[0]))
  );
}

function getSignalNameMapPaths() {
  return {
    sourcePath: path.join(app.getAppPath(), CUSTOM_SIGNAL_NAMES_RELATIVE_PATH),
    userDataPath: path.join(app.getPath("userData"), "custom-signal-names.json")
  };
}

function ensureParentDir(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function writeJsonAtomic(filePath, payload) {
  ensureParentDir(filePath);
  const tempPath = `${filePath}.tmp`;
  fs.writeFileSync(tempPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  fs.renameSync(tempPath, filePath);
}

function readJsonFileSafe(filePath) {
  if (!fs.existsSync(filePath)) {
    return {};
  }

  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return {};
  }
}

function loadSignalNameMapFromDisk() {
  const { sourcePath, userDataPath } = getSignalNameMapPaths();
  const sourceMap = sanitizeSignalNameMap(readJsonFileSafe(sourcePath));
  if (Object.keys(sourceMap).length) {
    return sourceMap;
  }
  return sanitizeSignalNameMap(readJsonFileSafe(userDataPath));
}

function persistSignalNameMap(rawMap) {
  const sanitized = sanitizeSignalNameMap(rawMap);
  const { sourcePath, userDataPath } = getSignalNameMapPaths();
  const status = {
    ok: true,
    sourceUpdated: false,
    userDataUpdated: false,
    data: sanitized
  };

  try {
    writeJsonAtomic(sourcePath, sanitized);
    status.sourceUpdated = true;
  } catch (error) {
    status.sourceError = error.message;
  }

  try {
    writeJsonAtomic(userDataPath, sanitized);
    status.userDataUpdated = true;
  } catch (error) {
    status.userDataError = error.message;
  }

  status.ok = status.sourceUpdated || status.userDataUpdated;
  return status;
}

function verifyIntegrity() {
  const appRoot = app.getAppPath();
  const manifestPath = path.join(appRoot, "security", "integrity-manifest.json");

  if (!fs.existsSync(manifestPath)) {
    return { ok: false, reason: "Integrity manifest missing." };
  }

  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  } catch (error) {
    return { ok: false, reason: `Integrity manifest invalid: ${error.message}` };
  }

  if (!Array.isArray(manifest.files)) {
    return { ok: false, reason: "Integrity manifest malformed." };
  }

  for (const entry of manifest.files) {
    const relativePath = entry.path;
    const expectedHash = entry.sha256;
    const absolutePath = path.join(appRoot, relativePath);

    if (!fs.existsSync(absolutePath)) {
      return { ok: false, reason: `Protected file missing: ${relativePath}` };
    }

    const actualHash = sha256File(absolutePath);
    if (actualHash !== expectedHash) {
      return { ok: false, reason: `Protected file changed: ${relativePath}` };
    }
  }

  return { ok: true };
}

function createMainWindow() {
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1000,
    minHeight: 680,
    fullscreen: true,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      devTools: false
    }
  });

  Menu.setApplicationMenu(null);
  mainWindow.removeMenu();
  mainWindow.setFullScreen(true);

  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith("file://")) {
      event.preventDefault();
    }
  });

  mainWindow.webContents.on("before-input-event", (event, input) => {
    const ctrlOrCmd = input.control || input.meta;
    const blockedShortcut =
      input.key === "F12" ||
      (ctrlOrCmd && input.shift && ["I", "J", "C"].includes(input.key.toUpperCase()));

    if (blockedShortcut) {
      event.preventDefault();
    }
  });

  mainWindow.webContents.on("will-attach-webview", (event) => {
    event.preventDefault();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) {
      shell.openExternal(url);
    }
    return { action: "deny" };
  });

  mainWindow.loadFile(path.join(app.getAppPath(), "index.html"));
}

function getLanAddresses() {
  const interfaces = os.networkInterfaces();
  const addresses = [];
  for (const records of Object.values(interfaces)) {
    (records || []).forEach((record) => {
      if (record && record.family === "IPv4" && !record.internal) {
        addresses.push(record.address);
      }
    });
  }
  return Array.from(new Set(addresses));
}

function writeJsonResponse(res, statusCode, payload) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": "no-store"
  });
  res.end(JSON.stringify(payload));
}

function broadcastMirrorState() {
  if (!mirrorState) return;
  const body = `data: ${JSON.stringify({ type: "state", payload: mirrorState })}\n\n`;
  for (const client of Array.from(mirrorClients)) {
    try {
      client.write(body);
    } catch {
      mirrorClients.delete(client);
    }
  }
}

function stopMirrorServer() {
  for (const client of Array.from(mirrorClients)) {
    try {
      client.end();
    } catch {}
  }
  mirrorClients = new Set();
  if (!mirrorServer) {
    return { ok: true, running: false };
  }
  const server = mirrorServer;
  mirrorServer = null;
  return new Promise((resolve) => {
    server.close(() => resolve({ ok: true, running: false }));
  });
}

function startMirrorServer(requestedPort = DEFAULT_MIRROR_PORT) {
  const port = Number(requestedPort) || DEFAULT_MIRROR_PORT;
  if (mirrorServer) {
    mirrorServerPort = port || mirrorServerPort;
    return Promise.resolve({
      ok: true,
      running: true,
      port: mirrorServerPort,
      addresses: getLanAddresses()
    });
  }

  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const url = new URL(req.url, `http://${req.headers.host || "127.0.0.1"}`);
      if (req.method === "OPTIONS") {
        res.writeHead(204, {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type"
        });
        res.end();
        return;
      }

      if (req.method === "GET" && url.pathname === "/mirror/status") {
        writeJsonResponse(res, 200, {
          ok: true,
          running: true,
          port: mirrorServerPort,
          addresses: getLanAddresses(),
          hasState: !!mirrorState
        });
        return;
      }

      if (req.method === "GET" && url.pathname === "/mirror/state") {
        writeJsonResponse(res, 200, {
          ok: true,
          state: mirrorState
        });
        return;
      }

      if (req.method === "GET" && url.pathname === "/mirror/stream") {
        res.writeHead(200, {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
          "Access-Control-Allow-Origin": "*"
        });
        res.write("\n");
        mirrorClients.add(res);
        if (mirrorState) {
          res.write(`data: ${JSON.stringify({ type: "state", payload: mirrorState })}\n\n`);
        }
        req.on("close", () => {
          mirrorClients.delete(res);
        });
        return;
      }

      if (req.method === "POST" && url.pathname === "/mirror/state") {
        let body = "";
        req.on("data", (chunk) => {
          body += chunk;
          if (body.length > 2_000_000) {
            req.destroy();
          }
        });
        req.on("end", () => {
          try {
            const parsed = JSON.parse(body || "{}");
            mirrorState = parsed;
            broadcastMirrorState();
            writeJsonResponse(res, 200, { ok: true });
          } catch (error) {
            writeJsonResponse(res, 400, { ok: false, error: error.message });
          }
        });
        return;
      }

      writeJsonResponse(res, 404, { ok: false, error: "not_found" });
    });

    server.on("error", (error) => {
      resolve({ ok: false, error: error.message });
    });

    server.listen(port, "0.0.0.0", () => {
      mirrorServer = server;
      mirrorServerPort = port;
      resolve({
        ok: true,
        running: true,
        port,
        addresses: getLanAddresses()
      });
    });
  });
}

function speakTextDesktop(rawText) {
  const text = String(rawText || "").replace(/\s+/g, " ").trim().slice(0, 1200);
  if (!text) {
    return Promise.resolve({ ok: false, reason: "empty_text" });
  }

  return new Promise((resolve) => {
    let command;
    let args;

    if (process.platform === "darwin") {
      command = "/usr/bin/say";
      args = ["-r", "185", text];
    } else if (process.platform === "win32") {
      command = "powershell.exe";
      const escaped = text.replace(/'/g, "''");
      args = [
        "-NoProfile",
        "-Command",
        `Add-Type -AssemblyName System.Speech; ` +
          `$speak = New-Object System.Speech.Synthesis.SpeechSynthesizer; ` +
          `$speak.Rate = 1; ` +
          `$speak.Speak('${escaped}');`
      ];
    } else {
      command = "/usr/bin/env";
      args = ["sh", "-lc", `if command -v espeak >/dev/null 2>&1; then espeak ${JSON.stringify(text)}; elif command -v spd-say >/dev/null 2>&1; then spd-say ${JSON.stringify(text)}; else exit 127; fi`];
    }

    execFile(command, args, { timeout: 15000 }, (error) => {
      if (error) {
        resolve({ ok: false, reason: error.message });
        return;
      }
      resolve({ ok: true });
    });
  });
}

app.on("web-contents-created", (_, contents) => {
  contents.on("will-attach-webview", (event) => event.preventDefault());
});

ipcMain.handle("signal-names:load", () => {
  return {
    ok: true,
    data: loadSignalNameMapFromDisk()
  };
});

ipcMain.handle("signal-names:save", (_event, rawMap) => {
  return persistSignalNameMap(rawMap);
});

ipcMain.handle("speech:speak", (_event, text) => {
  return speakTextDesktop(text);
});

ipcMain.handle("mirror:startServer", (_event, port) => {
  return startMirrorServer(port);
});

ipcMain.handle("mirror:stopServer", () => {
  return stopMirrorServer();
});

ipcMain.handle("mirror:getInfo", () => {
  return {
    ok: true,
    running: !!mirrorServer,
    port: mirrorServerPort,
    addresses: getLanAddresses(),
    hasState: !!mirrorState
  };
});

ipcMain.handle("mirror:pushState", (_event, payload) => {
  mirrorState = payload;
  broadcastMirrorState();
  return { ok: true };
});

app.whenReady().then(() => {
  const integrity = verifyIntegrity();
  if (!integrity.ok) {
    dialog.showErrorBox("Security validation failed", integrity.reason);
    app.quit();
    return;
  }

  createMainWindow();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
