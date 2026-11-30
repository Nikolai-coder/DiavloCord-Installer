// ==UserScript==
// @name         DiavloCord (tema) - iOS
// @namespace    diavlo
// @version      1.2.0
// @description  Tema chill de DiavloCord en Discord web. SOLO aspecto: NO toca el audio, el micro ni las llamadas.
// @match        https://discord.com/*
// @match        https://*.discord.com/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

/*
 * IMPORTANTE: este userscript es SOLO VISUAL.
 * No usa getUserMedia, ni RTCPeerConnection, ni Web Audio, ni ningún EQ.
 * No puede cambiar, comprimir ni procesar tu audio en una llamada:
 * literalmente no hay una sola línea de código de sonido aquí abajo.
 * Solo inyecta CSS (colores) y renombra "Equicord" -> "DiavloCord".
 */
(function () {
    "use strict";
    if (window.__diavlocordIosTheme) return;
    window.__diavlocordIosTheme = true;

    // --- tema chill (solo variables de color; sin blur, no carga la GPU) ---
    var CHILL_ID = "diavlocord-ios-chill";
    // Forzamos las variables con !important y en selectores AMPLIOS (:root, html, body,
    // cualquier clase theme-/app-) para que pille también la versión MÓVIL de Discord web,
    // que usa otra estructura que la de escritorio. Si una variable no existe, no pasa nada.
    var CHILL_CSS = [
        ":root, html, body, [class*=\"theme-\"], [class*=\"app-\"], [class*=\"mobile\"] {",
        "  --dvl-accent: #e8384f !important; --dvl-accent-hi: #ff6b5e !important;",
        "  --background-primary: #121216 !important;",
        "  --background-secondary: #0d0d10 !important;",
        "  --background-secondary-alt: #0d0d10 !important;",
        "  --background-tertiary: #08080a !important;",
        "  --background-floating: #0d0d10 !important;",
        "  --background-nested-floating: #0d0d10 !important;",
        "  --channeltextarea-background: #18181d !important;",
        "  --modal-background: #0d0d10 !important;",
        "  --modal-footer-background: #08080a !important;",
        "  --background-base-lowest: #08080a !important;",
        "  --background-base-lower: #0d0d10 !important;",
        "  --background-base-low: #121216 !important;",
        "  --background-base-medium: #18181d !important;",
        "  --background-surface-high: #18181d !important;",
        "  --background-surface-higher: #1f1f25 !important;",
        "  --background-surface-highest: #1f1f25 !important;",
        "  --chat-background-default: #121216 !important;",
        "  --bg-overlay-app-frame: #121216 !important;",
        "  --background-mobile-primary: #121216 !important;",
        "  --background-mobile-secondary: #0d0d10 !important;",
        "  --background-modifier-selected: rgba(232, 56, 79, 0.14) !important;",
        "  --brand-500: #e8384f !important;",
        "  --brand-560: #cf2f45 !important;",
        "  --brand-600: #b8283b !important;",
        "  --brand-experiment: #e8384f !important;",
        "  --text-link: #ff6b5e !important;",
        "  --control-brand-foreground: #ff6b5e !important;",
        "  --control-brand-foreground-new: #ff6b5e !important;",
        "}",
        "::selection { background: rgba(232, 56, 79, 0.35) !important; }"
    ].join("\n");

    function ensureStyle() {
        try {
            var el = document.getElementById(CHILL_ID);
            if (!el) {
                el = document.createElement("style");
                el.id = CHILL_ID;
                (document.head || document.documentElement).appendChild(el);
            }
            if (el.textContent !== CHILL_CSS) el.textContent = CHILL_CSS;
        } catch (_) {}
    }

    // --- renombrar "Equicord" -> "DiavloCord" (solo texto, visual) ---
    function renameOne(n) {
        if (!n || n.nodeType !== 1 || n.childElementCount !== 0 || !n.textContent) return;
        var t = n.textContent.trim();
        if (t === "Equicord") n.textContent = "DiavloCord";
        else if (t === "Equicord Settings") n.textContent = "DiavloCord Settings";
    }
    function renameEquicord(root) {
        try {
            if (!root || root.nodeType !== 1) return;
            renameOne(root);
            var nodes = root.querySelectorAll ? root.querySelectorAll('[class*="item_"], [class*="header_"], [class*="title_"], h2, div, span') : [];
            for (var i = 0; i < nodes.length; i++) renameOne(nodes[i]);
        } catch (_) {}
    }

    // Marca visible: barra carmesí fina arriba del todo. Prueba que el script corre
    // (y le da un toque DiavloCord). Solo un <div>, nada de audio.
    function marker() {
        try {
            if (!document.body) return;
            var b = document.getElementById("dvl-ios-bar");
            if (!b) {
                b = document.createElement("div");
                b.id = "dvl-ios-bar";
                b.style.cssText = "position:fixed;top:0;left:0;right:0;height:4px;z-index:2147483647;"
                    + "background:linear-gradient(90deg,#e8384f,#ff6b5e);pointer-events:none;";
                document.body.appendChild(b);
            }
        } catch (_) {}
    }

    function start() {
        ensureStyle();
        if (!document.body) { setTimeout(start, 200); return; }
        marker();
        // Observer barato y coalescido: solo trabaja si aparece "Equicord".
        var pending = false, sawEqui = false;
        function runPass() {
            pending = false;
            ensureStyle();
            marker();
            if (sawEqui) { sawEqui = false; renameEquicord(document.body); }
        }
        function schedule() {
            if (pending) return;
            pending = true;
            var ric = window.requestIdleCallback || function (f) { return setTimeout(f, 800); };
            try { ric(runPass, { timeout: 1200 }); } catch (_) { setTimeout(runPass, 800); }
        }
        try {
            var mo = new MutationObserver(function (muts) {
                for (var i = 0; i < muts.length; i++) {
                    var added = muts[i].addedNodes;
                    for (var j = 0; j < added.length; j++) {
                        var nd = added[j];
                        if (nd.nodeType !== 1) continue;
                        var tx = nd.textContent;
                        if (tx && tx.length < 4000 && tx.indexOf("Equicord") !== -1) sawEqui = true;
                    }
                }
                schedule();
            });
            mo.observe(document.body, { childList: true, subtree: true });
        } catch (_) {}
        renameEquicord(document.body);
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
    else start();
    // también al arranque temprano, para pintar colores cuanto antes
    ensureStyle();
})();
