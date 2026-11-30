"use strict";
/*
 * DiavloCord loader (version para amigos) - 2026-11-30
 * Se ejecuta como punto de entrada de Discord (resources/app/index.js -> este archivo).
 * Qué hace:
 *   1. Elige modo (ligero por defecto / ultra / normal) desde diavlocord-modo.txt o la linea de comandos.
 *   2. Pone los interruptores de Chromium del modo (menos RAM/CPU), igual que en DiavloCord de Diavlo.
 *   3. Marca: icono DiavloCord en la ventana e inyecta la interfaz DiavloCord (tema chill, voz RAW, etc.).
 *   4. Carga Equicord (gratis) desde equicord/desktop.asar; Equicord carga el Discord original (_app.asar).
 *      Si Equicord falta, carga el Discord original directamente para que nunca se quede en gris.
 * No incluye lightcord.dll ni ninguna licencia: todo esto es gratis y libre.
 */
const { app, nativeImage } = require("electron");
const path = require("path");
let fs; try { fs = require("original-fs"); } catch (_) { fs = require("fs"); }

const DIR = __dirname;                         // resources/app/diavlocord
const RES = path.join(DIR, "..", "..");        // resources
const EQ_DIR = path.join(DIR, "equicord");
const LOG = path.join(DIR, "diavlocord.log");
function log(m) {
    try { fs.appendFileSync(LOG, "[" + new Date().toISOString() + "] " + m + "\n"); } catch (_) {}
    try { console.log("[DiavloCord]", m); } catch (_) {}
}

// ---- Modo ----
const MODE_FILES = [
    path.join(path.dirname(process.execPath), "diavlocord-modo.txt"),
    path.join(RES, "diavlocord-modo.txt"),
    path.join(DIR, "diavlocord-modo.txt")
];
function readModeFile() {
    for (const f of MODE_FILES) {
        try {
            const w = fs.readFileSync(f, "utf8").trim().toLowerCase().split(/\s+/)[0];
            if (w === "ultra" || w === "ligero" || w === "normal") return w;
        } catch (_) {}
    }
    return "";
}
const cliMode = process.argv.includes("--diavlocord-normal") || process.argv.includes("--diavlocord-stock") ? "normal"
    : process.argv.includes("--diavlocord-ultra") ? "ultra"
    : process.argv.includes("--diavlocord-lite") ? "ligero" : "";
const runMode = cliMode || readModeFile() || "ligero";
const fullMode = runMode === "normal";
const ultraMode = runMode === "ultra";
// La interfaz detecta el modo por argv: dejamos la bandera equivalente para que lo vea.
const RENDER_FLAG = fullMode ? "--diavlocord-stock" : ultraMode ? "--diavlocord-ultra" : "--diavlocord-lite";
if (!process.argv.includes(RENDER_FLAG)) process.argv.push(RENDER_FLAG);
log("Mode: " + runMode + (cliMode ? " (linea de comandos)" : " (archivo/por defecto)"));

// ---- Interruptores de Chromium del modo ----
try {
    const flags = [];
    if (!ultraMode) flags.push("ignore-gpu-blocklist", "enable-gpu-rasterization", "enable-zero-copy");
    if (fullMode) flags.push("disable-renderer-backgrounding", "disable-background-timer-throttling", "disable-backgrounding-occluded-windows");
    if (ultraMode) flags.push("enable-low-end-device-mode");
    for (const f of flags) { try { app.commandLine.appendSwitch(f); } catch (_) {} }
    if (!fullMode) {
        const prev = app.commandLine.getSwitchValue("disable-features") || "";
        const merged = [...new Set(prev.split(",").concat("SpareRendererForSitePerProcess").filter(Boolean))].join(",");
        app.commandLine.appendSwitch("disable-features", merged);
    }
} catch (e) { log("flags error: " + e); }

// ---- Marca e inyeccion de la interfaz ----
const ICO = path.join(DIR, "diavlocord.ico");
let UI_CODE = "";
let EQ_CODE = "";
try { UI_CODE = fs.readFileSync(path.join(DIR, "diavlocord-ui.js"), "utf8"); } catch (e) { log("no UI: " + e); }
try { EQ_CODE = fs.readFileSync(path.join(DIR, "diavlocord-eq.js"), "utf8"); } catch (e) { log("no EQ: " + e); }

// ---- Auto-update de los mods (como Discord) ----
// Al arrancar, baja la ultima version del tema/EQ del repo. Si lo consigue, la usa; si
// no (sin internet, error...), se queda con la que trae el instalador. Asi, cuando Diavlo
// hace push al repo, a todos se les actualiza en el siguiente arranque, sin reinstalar.
// Corre en el proceso principal (sin CSP). Solo acepta respuestas que parezcan JS valido.
const RAW_BASE = "https://raw.githubusercontent.com/Nikolai-coder/DiavloCord-Installer/main/installer/assets/app/diavlocord/";
function fetchLatest(url, cb) {
    try {
        const https = require("https");
        const req = https.get(url, { timeout: 5000, headers: { "User-Agent": "DiavloCord" } }, (res) => {
            if (res.statusCode !== 200) { res.resume(); return cb(null); }
            let d = ""; res.setEncoding("utf8");
            res.on("data", (c) => { d += c; if (d.length > 3000000) req.destroy(); });
            res.on("end", () => cb(d && d.length > 800 ? d : null));
        });
        req.on("timeout", () => { try { req.destroy(); } catch (_) {} cb(null); });
        req.on("error", () => cb(null));
    } catch (_) { cb(null); }
}
try {
    fetchLatest(RAW_BASE + "diavlocord-ui.js", (t) => { if (t) { UI_CODE = t; log("UI auto-actualizada"); } });
    fetchLatest(RAW_BASE + "diavlocord-eq.js", (t) => { if (t) { EQ_CODE = t; log("EQ auto-actualizada"); } });
} catch (_) {}
try { app.setAppUserModelId("com.diavlo.diavlocord"); } catch (_) {}

function brandWindow(win) {
    if (!win || win.__dvlBranded) return;
    win.__dvlBranded = true;
    try { if (fs.existsSync(ICO)) win.setIcon(nativeImage.createFromPath(ICO)); } catch (_) {}
    const wc = win.webContents;
    const inject = () => {
        if (UI_CODE) { try { wc.executeJavaScript(UI_CODE, false).catch(() => {}); } catch (_) {} }
        if (EQ_CODE) { try { wc.executeJavaScript(EQ_CODE, false).catch(() => {}); } catch (_) {} }
    };
    try {
        wc.on("dom-ready", inject);
        wc.on("did-finish-load", inject);
    } catch (_) {}
}
try {
    const { BrowserWindow } = require("electron");
    for (const w of BrowserWindow.getAllWindows()) brandWindow(w);
    app.on("browser-window-created", (_e, w) => brandWindow(w));
} catch (e) { log("brand hook error: " + e); }

// ---- Cargar Equicord, que a su vez carga el Discord original ----
function newestEquicord() {
    try {
        const re = /^desktop-(\d+)\.asar$/;
        const files = fs.readdirSync(EQ_DIR)
            .map((n) => { const m = re.exec(n); return m ? { n, t: +m[1] } : null; })
            .filter(Boolean).sort((a, b) => b.t - a.t);
        for (const f of files) {
            const p = path.join(EQ_DIR, f.n);
            try { if (fs.statSync(p).size > 100000) return p; } catch (_) {}
        }
    } catch (_) {}
    const fixed = path.join(EQ_DIR, "desktop.asar");
    try { if (fs.statSync(fixed).size > 100000) return fixed; } catch (_) {}
    return "";
}
function loadOriginalDirectly() {
    // Copia de seguridad: si Equicord falta, arrancamos Discord igual (sin mods).
    try {
        const asar = path.join(RES, "_app.asar");
        const pkg = require(path.join(asar, "package.json"));
        require.main.filename = path.join(asar, pkg.main);
        app.setAppPath(asar);
        log("Equicord ausente: cargando Discord original directamente");
        require(require.main.filename);
        return true;
    } catch (e) { log("fallo al cargar _app.asar: " + e); return false; }
}

const eq = process.argv.includes("--no-equicord") ? "" : newestEquicord();
if (eq) {
    try {
        log("Cargando Equicord desde " + eq);
        require(eq);   // Equicord (patcher) carga el Discord original _app.asar por si mismo
    } catch (e) {
        log("fallo al cargar Equicord: " + e + " -> cargo Discord directamente");
        loadOriginalDirectly();
    }
} else {
    loadOriginalDirectly();
}
