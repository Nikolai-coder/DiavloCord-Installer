// ==UserScript==
// @name         DiavloCord (tema) - iOS
// @namespace    diavlo
// @version      1.0.0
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
    var CHILL_CSS = [
        ".theme-dark.theme-dark, .theme-darker.theme-darker, .theme-midnight.theme-midnight, .theme-onyx.theme-onyx {",
        "  --dvl-bg-0: #08080a; --dvl-bg-1: #0d0d10; --dvl-bg-2: #121216; --dvl-bg-3: #18181d; --dvl-bg-4: #1f1f25;",
        "  --dvl-accent: #e8384f; --dvl-accent-hi: #ff6b5e; --dvl-accent-soft: rgba(232, 56, 79, 0.14);",
        "  --background-primary: var(--dvl-bg-2);",
        "  --background-secondary: var(--dvl-bg-1);",
        "  --background-secondary-alt: var(--dvl-bg-1);",
        "  --background-tertiary: var(--dvl-bg-0);",
        "  --background-floating: var(--dvl-bg-1);",
        "  --background-nested-floating: var(--dvl-bg-1);",
        "  --channeltextarea-background: var(--dvl-bg-3);",
        "  --modal-background: var(--dvl-bg-1);",
        "  --modal-footer-background: var(--dvl-bg-0);",
        "  --background-base-lowest: var(--dvl-bg-0);",
        "  --background-base-lower: var(--dvl-bg-1);",
        "  --background-base-low: var(--dvl-bg-2);",
        "  --background-surface-high: var(--dvl-bg-3);",
        "  --background-surface-higher: var(--dvl-bg-4);",
        "  --background-surface-highest: var(--dvl-bg-4);",
        "  --chat-background-default: var(--dvl-bg-2);",
        "  --background-modifier-hover: rgba(255, 255, 255, 0.035);",
        "  --background-modifier-active: rgba(255, 255, 255, 0.055);",
        "  --background-modifier-selected: var(--dvl-accent-soft);",
        "  --brand-500: var(--dvl-accent);",
        "  --brand-560: #cf2f45;",
        "  --brand-600: #b8283b;",
        "  --brand-experiment: var(--dvl-accent);",
        "  --text-link: var(--dvl-accent-hi);",
        "  --control-brand-foreground: var(--dvl-accent-hi);",
        "  --control-brand-foreground-new: var(--dvl-accent-hi);",
        "  --scrollbar-thin-thumb: rgba(255, 255, 255, 0.08);",
        "  --scrollbar-auto-thumb: rgba(255, 255, 255, 0.08);",
        "  --scrollbar-auto-track: transparent;",
        "}",
        "::selection { background: rgba(232, 56, 79, 0.35); }"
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

    function start() {
        ensureStyle();
        if (!document.body) { setTimeout(start, 200); return; }
        // Observer barato y coalescido: solo trabaja si aparece "Equicord".
        var pending = false, sawEqui = false;
        function runPass() {
            pending = false;
            ensureStyle();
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
