/*
 * DiavloCord UI  —  capa de interfaz para la versión de amigos.
 *
 * Código propio de DiavloCord (MIT). NO contiene nada del panel de voz de pago
 * ni de ningún producto con licencia: solo usa las APIs públicas de Discord de
 * escritorio (Electron + WebRTC del navegador) y las de Equicord/Vencord cuando
 * están presentes. Features: marca DiavloCord, tema "chill", voz RAW, voz HD
 * estéreo y purga de memoria temprana. Todo tolerante a fallos: si algo no está,
 * no rompe nada.
 */
(() => {
    "use strict";
    if (window.__diavlocordUi) return;
    window.__diavlocordUi = true;

    // ---------------------------------------------------------------- marca
    const DIAVLO_MARK_SVG = '<svg viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="dvlmk" x1="0.1" y1="0" x2="0.9" y2="1"><stop offset="0" stop-color="#fbf4ee"/><stop offset="1" stop-color="#f1c9b6"/></linearGradient></defs><g transform="translate(512 548)"><path d="M 10 -206 A 206 206 0 1 0 10 206 A 165 206 0 1 1 10 -206 Z" fill="url(#dvlmk)"/><path d="M -128 -150 q -58 -74 -18 -150 q 2 80 64 116 q -26 14 -46 34 z" fill="url(#dvlmk)"/><path d="M 86 -168 q 40 -84 108 -112 q -50 56 -36 128 q -36 -18 -72 -16 z" fill="url(#dvlmk)"/><circle cx="92" cy="24" r="27" fill="#e8384f"/></g></svg>';

    // --------------------------------------------------------- ajustes (locales)
    // Sin panel de pago: las features vienen ENCENDIDAS y se pueden apagar desde el
    // botón flotante de abajo. Se guardan en localStorage del propio cliente.
    const KEY = "diavlocord.settings";
    const DEF = { chillTheme: true, rawVoice: true, stereoVoice: true, earlyPurge: true, forceNoiseOff: false, lowCpu: false, glass: false, videoFix: true, fakeId: "" };
    function load() {
        try { return Object.assign({}, DEF, JSON.parse(localStorage.getItem(KEY) || "{}")); }
        catch (_) { return Object.assign({}, DEF); }
    }
    function save(s) {
        try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (_) {}
    }
    let S = load();
    // Compatibilidad: los hooks de voz/purga leen este global.
    window.__diavlocordSettings = S;

    function lcArg(flag) {
        try { return window.DiscordNative.processUtils.getMainArgvSync().indexOf(flag) !== -1; }
        catch (_) { return false; }
    }
    const lcFull = () => lcArg("--diavlocord-stock");

    // --------------------------------------------------------------- tema chill
    const CHILL_ID = "diavlocord-chill";
    const CHILL_CSS = `
.theme-dark.theme-dark, .theme-darker.theme-darker, .theme-midnight.theme-midnight, .theme-onyx.theme-onyx {
  --dvl-bg-0: #08080a; --dvl-bg-1: #0d0d10; --dvl-bg-2: #121216; --dvl-bg-3: #18181d; --dvl-bg-4: #1f1f25;
  --dvl-accent: #e8384f; --dvl-accent-hi: #ff6b5e; --dvl-accent-soft: rgba(232, 56, 79, 0.14);
  --background-primary: var(--dvl-bg-2);
  --background-secondary: var(--dvl-bg-1);
  --background-secondary-alt: var(--dvl-bg-1);
  --background-tertiary: var(--dvl-bg-0);
  --background-floating: var(--dvl-bg-1);
  --background-nested-floating: var(--dvl-bg-1);
  --channeltextarea-background: var(--dvl-bg-3);
  --modal-background: var(--dvl-bg-1);
  --modal-footer-background: var(--dvl-bg-0);
  --background-base-lowest: var(--dvl-bg-0);
  --background-base-lower: var(--dvl-bg-1);
  --background-base-low: var(--dvl-bg-2);
  --background-surface-high: var(--dvl-bg-3);
  --background-surface-higher: var(--dvl-bg-4);
  --background-surface-highest: var(--dvl-bg-4);
  --chat-background-default: var(--dvl-bg-2);
  --background-modifier-hover: rgba(255, 255, 255, 0.035);
  --background-modifier-active: rgba(255, 255, 255, 0.055);
  --background-modifier-selected: var(--dvl-accent-soft);
  --brand-500: var(--dvl-accent);
  --brand-560: #cf2f45;
  --brand-600: #b8283b;
  --brand-experiment: var(--dvl-accent);
  --text-link: var(--dvl-accent-hi);
  --control-brand-foreground: var(--dvl-accent-hi);
  --control-brand-foreground-new: var(--dvl-accent-hi);
  --scrollbar-thin-thumb: rgba(255, 255, 255, 0.08);
  --scrollbar-auto-thumb: rgba(255, 255, 255, 0.08);
  --scrollbar-auto-track: transparent;
}
::selection { background: rgba(232, 56, 79, 0.35); }
`;
    function applyChillTheme() {
        let el = document.getElementById(CHILL_ID);
        if (!S.chillTheme || lcFull()) { if (el) el.remove(); return; }
        if (!el) { el = document.createElement("style"); el.id = CHILL_ID; (document.head || document.documentElement).appendChild(el); }
        if (el.textContent !== CHILL_CSS) el.textContent = CHILL_CSS;
    }

    // Bajo consumo: recorta animaciones y transiciones (truco estándar de "reduced motion").
    // Es el mayor factor para que la CPU se quede baja y PLANA en reposo, porque corta el
    // repintado continuo de la interfaz. Opcional; si algo se ve raro, se apaga.
    const LOWCPU_ID = "diavlocord-lowcpu";
    const LOWCPU_CSS = "*,*::before,*::after{animation-duration:.001ms !important;animation-delay:0s !important;"
        + "animation-iteration-count:1 !important;transition-duration:.001ms !important;transition-delay:0s !important;"
        + "scroll-behavior:auto !important;}";
    function applyLowCpu() {
        let el = document.getElementById(LOWCPU_ID);
        if (!S.lowCpu || lcFull()) { if (el) el.remove(); return; }
        if (!el) { el = document.createElement("style"); el.id = LOWCPU_ID; (document.head || document.documentElement).appendChild(el); }
        if (el.textContent !== LOWCPU_CSS) el.textContent = LOWCPU_CSS;
    }

    // UI de compartir pantalla: minimalista, redondeada y limpia. Solo aplica de verdad en el
    // cliente Electron (el selector es HTML propio de Discord; en Rust/WebView2 es el del
    // sistema y no se puede tocar). Las clases de Discord son hashes que cambian, asi que NO
    // dependemos de ellas: detectamos el selector por estructura (un dialogo con pestañas y
    // miniaturas de pantalla en data:image) y lo marcamos con data-dvl-share / data-dvl-card.
    // Solo se tocan radios, bordes, sombras y fuentes; los colores de seleccion de Discord
    // (pestaña activa, tarjeta elegida) se respetan para no romper nada.
    const SHARE_ID = "diavlocord-share";
    const SHARE_CSS = [
        "[data-dvl-share]{border-radius:28px !important;border:1px solid rgba(255,255,255,.07) !important;",
        "  background-color:rgba(13,13,16,.94) !important;box-shadow:0 28px 90px rgba(0,0,0,.6) !important;overflow:hidden !important;}",
        "[data-dvl-share] [role='tablist']{border-radius:999px !important;gap:2px !important;}",
        "[data-dvl-share] [role='tab']{border-radius:999px !important;font-size:13px !important;letter-spacing:.01em !important;}",
        "[data-dvl-share] button{border-radius:999px !important;}",
        "[data-dvl-card]{border-radius:20px !important;box-shadow:none !important;transition:transform .15s ease !important;}",
        "[data-dvl-card]:hover{transform:translateY(-2px) !important;}",
        "[data-dvl-thumb]{border-radius:16px !important;overflow:hidden !important;",
        "  outline:1px solid rgba(255,255,255,.06) !important;outline-offset:-1px !important;transition:outline-color .15s ease !important;}",
        "[data-dvl-card] img,[data-dvl-card] video,[data-dvl-card] canvas{border-radius:16px !important;}",
        "[data-dvl-card]:hover [data-dvl-thumb]{outline:2px solid #e8384f !important;outline-offset:-2px !important;}",
        "[data-dvl-share] ::-webkit-scrollbar{width:6px !important;}",
        "[data-dvl-share] ::-webkit-scrollbar-thumb{background:rgba(255,255,255,.12) !important;border-radius:6px !important;}"
    ].join("");
    function applyShareUI() {
        let el = document.getElementById(SHARE_ID);
        if (lcFull()) { if (el) el.remove(); return; }
        if (!el) { el = document.createElement("style"); el.id = SHARE_ID; (document.head || document.documentElement).appendChild(el); }
        if (el.textContent !== SHARE_CSS) el.textContent = SHARE_CSS;
    }
    // Marca el selector de pantalla por estructura. Barato: sin dialogo abierto sale en 1 consulta.
    const THUMB = "img[src^='data:image'],img[src^='blob:']";
    function tagShare() {
        if (lcFull()) return;
        const dlgs = document.querySelectorAll("[role='dialog'],[aria-modal='true']");
        for (let i = 0; i < dlgs.length; i++) {
            const dlg = dlgs[i];
            if (dlg.hasAttribute("data-dvl-share")) continue;
            if (!dlg.querySelector("[role='tablist']")) continue;
            const thumbs = dlg.querySelectorAll(THUMB);
            if (thumbs.length < 1) continue;
            dlg.setAttribute("data-dvl-share", "1");
        }
        const shared = document.querySelectorAll("[data-dvl-share]");
        for (let i = 0; i < shared.length; i++) {
            const dlg = shared[i];
            const thumbs = dlg.querySelectorAll(THUMB);
            for (let j = 0; j < thumbs.length; j++) {
                let n = thumbs[j];
                if (n.closest("[data-dvl-card]")) continue;
                const maxW = dlg.offsetWidth * 0.85;
                while (n.parentElement && n.parentElement !== dlg && n.parentElement.offsetWidth <= maxW
                       && n.parentElement.querySelectorAll(THUMB).length <= 1) n = n.parentElement;
                if (n !== dlg) n.setAttribute("data-dvl-card", "1");
                if (thumbs[j].parentElement && thumbs[j].parentElement !== dlg) thumbs[j].parentElement.setAttribute("data-dvl-thumb", "1");
            }
        }
    }

    // Glass (blur): cristal esmerilado en superficies flotantes (menús, popouts, modales) y en
    // nuestros propios paneles. Si backdrop-filter no está, solo se ve traslúcido (no rompe nada).
    // OJO: el blur gasta GPU; por eso es opcional y apagado por defecto.
    const GLASS_ID = "diavlocord-glass";
    // Solo menús contextuales, tooltips y nuestros paneles. NADA de popouts/layers/modales
    // grandes (antes emborronaba el chat, la lista de miembros, hilos... = "se censura").
    const GLASS_CSS = "[class*='menu-'][role='menu'],[class*='tooltip'],#dvl-pop,#dvl-eq{"
        + "backdrop-filter:blur(18px) saturate(1.2) !important;-webkit-backdrop-filter:blur(18px) saturate(1.2) !important;}"
        + "[class*='menu-'][role='menu'],[class*='tooltip']{background-color:rgba(13,13,16,.72) !important;"
        + "border:1px solid rgba(255,255,255,.08) !important;}"
        + "#dvl-pop,#dvl-eq{background-color:rgba(13,13,16,.78) !important;}";
    function applyGlass() {
        let el = document.getElementById(GLASS_ID);
        if (!S.glass || lcFull()) { if (el) el.remove(); return; }
        if (!el) { el = document.createElement("style"); el.id = GLASS_ID; (document.head || document.documentElement).appendChild(el); }
        if (el.textContent !== GLASS_CSS) el.textContent = GLASS_CSS;
    }

    // ------------------------------------------------- helpers de Discord (flux)
    function flux() {
        try {
            const W = window.Vencord && window.Vencord.Webpack;
            return (W && W.Common && W.Common.FluxDispatcher) || (W && W.common && W.common.FluxDispatcher) || null;
        } catch (_) { return null; }
    }
    let noiseStoreRef = null, noiseTries = 0;
    function noiseStore() {
        if (noiseStoreRef || noiseTries >= 3) return noiseStoreRef;
        noiseTries++;
        try {
            const W = window.Vencord && window.Vencord.Webpack;
            noiseStoreRef = (W && W.Common && W.Common.MediaEngineStore)
                || (W && typeof W.findStore === "function" ? W.findStore("MediaEngineStore") : null) || null;
        } catch (_) { noiseStoreRef = null; }
        return noiseStoreRef;
    }

    // ------------------------------------------------------------ voz HD estéreo
    // Discord de escritorio usa WebRTC del navegador. Forzamos Opus a estéreo, 48 kHz
    // y máxima tasa de bits en la negociación (SDP), y pedimos el micro en 2 canales
    // sin procesado. Es el método estándar de los mods. NO es 7.1: la voz en Discord
    // es mono/estéreo como mucho; estéreo HD es el tope sin perder calidad.
    const STEREO_BR = 510000;
    function patchOpusFmtp(sdp) {
        if (!sdp || typeof sdp !== "string") return sdp;
        const m = sdp.match(/a=rtpmap:(\d+)\s+opus\/48000/i);
        const pt = m ? m[1] : null;
        return sdp.replace(/a=fmtp:(\d+) ([^\r\n]*)/g, (line, p, params) => {
            const isOpus = (pt && p === pt) || /useinbandfec=1/.test(params);
            if (!isOpus) return line;
            let x = params;
            if (!/stereo=1/.test(x)) x += ";stereo=1";
            if (!/sprop-stereo=1/.test(x)) x += ";sprop-stereo=1";
            if (/maxaveragebitrate=/.test(x)) x = x.replace(/maxaveragebitrate=\d+/, "maxaveragebitrate=" + STEREO_BR);
            else x += ";maxaveragebitrate=" + STEREO_BR;
            return "a=fmtp:" + p + " " + x;
        });
    }
    const stereoOn = () => !!(S && S.stereoVoice);
    const PCS = (window.__dvlPCs = window.__dvlPCs || []);
    // ------------------------------------------- arreglo de camaras (payload types de H264)
    // Sintoma (Phoenix/WebView2): desde la 2.ª camara de la llamada llegan miles de paquetes pero
    // no se decodifica ni un fotograma (Discord: Error 2012). El servidor manda H264 con el payload
    // type 102; el receptor de esa camara se quedo con otro numero (127) y el paquete se descarta
    // sin pedir keyframe. Dos capas, inertes si no se da ese caso exacto:
    //  1) al fijar la descripcion REMOTA de un video que este cliente solo recibe, el fmtp de H264 se
    //     iguala al que la descripcion local ya usa para ese mismo payload type (evita que Chrome
    //     lo vea como un codec distinto y renumere);
    //  2) al fijar/crear la descripcion LOCAL, en una seccion de video solo-recepcion cuyo H264 no usa
    //     el payload type que declaro el remoto, se renumera a ese (y se quita su rtx, que el
    //     servidor no usa).
    // Si Chrome rechazase la version modificada, se reintenta con la original. Apagable desde el
    // panel ("Arreglo de camaras") o con window.__dvlNoVideoFix = true. Cada aplicacion queda
    // anotada en window.__dvlVF y en el historial SDP del diagnostico.
    const vfOn = () => !(S && S.videoFix === false) && !window.__dvlNoVideoFix;
    const VF = (window.__dvlVF = window.__dvlVF || { remoteFmtp: 0, localPT: 0, errores: 0, ultimo: "" });
    const SDPLOG = (window.__dvlSdpLog = window.__dvlSdpLog || []);
    function sdpSplit(sdp) {
        const eol = sdp.indexOf("\r\n") >= 0 ? "\r\n" : "\n";
        const secs = [[]];
        sdp.split(eol).forEach((l) => { if (l.indexOf("m=") === 0) secs.push([l]); else secs[secs.length - 1].push(l); });
        return { eol: eol, secs: secs };
    }
    const sdpJoin = (o) => o.secs.map((x) => x.join(o.eol)).join(o.eol);
    function secInfo(sec) {
        const i = { kind: (sec[0].match(/^m=(\w+)/) || [])[1], mid: undefined, dir: "sendrecv", names: {}, fmtp: {}, order: [], apt: {} };
        for (let k = 0; k < sec.length; k++) {
            const l = sec[k];
            let m;
            if ((m = l.match(/^a=rtpmap:(\d+) ([^\/\s]+)/))) { i.names[m[1]] = m[2]; i.order.push(m[1]); }
            else if ((m = l.match(/^a=fmtp:(\d+) (.*)$/))) { i.fmtp[m[1]] = m[2]; const a = m[2].match(/apt=(\d+)/); if (a) i.apt[m[1]] = a[1]; }
            else if ((m = l.match(/^a=(sendrecv|sendonly|recvonly|inactive)\s*$/))) i.dir = m[1];
            else if ((m = l.match(/^a=mid:(\S+)/))) i.mid = m[1];
        }
        return i;
    }
    const isVideoSec = (sec) => sec.length > 0 && sec[0].indexOf("m=video") === 0;
    function localDescs(pc) {
        const r = [];
        ["pendingLocalDescription", "currentLocalDescription"].forEach((k) => { try { const d = pc[k]; if (d && d.sdp) r.push(d.sdp); } catch (_) {} });
        return r;
    }
    function sdpBrief(sdp) {
        const out = [];
        if (!sdp || typeof sdp !== "string") return out;
        sdpSplit(sdp).secs.forEach((sec) => {
            if (!isVideoSec(sec)) return;
            const i = secInfo(sec);
            const cs = i.order.filter((p) => !/^(rtx|red|ulpfec|flexfec)$/i.test(i.names[p])).map((p) => {
                let x = p + ":" + i.names[p];
                if (i.names[p] === "H264") { const f = i.fmtp[p] || ""; x += "{" + ((f.match(/profile-level-id=(\w+)/) || [])[1] || "?") + (/x-google-max-bitrate/.test(f) ? ",mb" : "") + "}"; }
                return x;
            });
            out.push("mid=" + i.mid + " " + i.dir + " [" + cs.join(" ") + "]");
        });
        return out;
    }
    function sdpLog(tag, sdp) {
        SDPLOG.push({ t: new Date().toISOString().slice(11, 23), tag: tag, v: sdpBrief(sdp) });
        if (SDPLOG.length > 40) SDPLOG.shift();
    }
    // 1) remoto -> iguala el fmtp de H264 al del lado local
    function fixRemoteVideoFmtp(pc, sdp) {
        if (typeof sdp !== "string" || sdp.indexOf("H264") < 0) return sdp;
        const loc = {}, locDir = {};
        localDescs(pc).forEach((d) => sdpSplit(d).secs.forEach((sec) => {
            if (!isVideoSec(sec)) return;
            const i = secInfo(sec);
            if (i.mid !== undefined && locDir[i.mid] === undefined) locDir[i.mid] = i.dir;
            i.order.forEach((p) => { if (i.names[p] === "H264" && i.fmtp[p] !== undefined && loc[p] === undefined) loc[p] = i.fmtp[p]; });
        }));
        if (!Object.keys(loc).length) return sdp;
        const o = sdpSplit(sdp);
        let n = 0;
        o.secs.forEach((sec) => {
            if (!isVideoSec(sec)) return;
            const i = secInfo(sec);
            const solo = i.dir === "sendonly" || i.dir === "inactive" || locDir[i.mid] === "recvonly";
            if (!solo) return;
            for (let k = 0; k < sec.length; k++) {
                const m = sec[k].match(/^a=fmtp:(\d+) (.*)$/);
                if (!m || i.names[m[1]] !== "H264" || loc[m[1]] === undefined || loc[m[1]] === m[2]) continue;
                sec[k] = "a=fmtp:" + m[1] + " " + loc[m[1]];
                n++;
            }
        });
        if (!n) return sdp;
        VF.remoteFmtp += n;
        VF.ultimo = "remoto: " + n + " fmtp de H264 igualados al local";
        return sdpJoin(o);
    }
    // 2) local -> el H264 de las secciones solo-recepcion usa el payload type que declaro el remoto
    function remoteH264Pt(pc) {
        let d;
        try { d = pc.pendingRemoteDescription || pc.currentRemoteDescription; } catch (_) {}
        if (!d || !d.sdp) return null;
        let P = null;
        const secs = sdpSplit(d.sdp).secs;
        for (let k = 0; k < secs.length; k++) {
            if (!isVideoSec(secs[k])) continue;
            const i = secInfo(secs[k]);
            const h = i.order.filter((p) => i.names[p] === "H264");
            if (!h.length) continue;
            if (P === null) P = h[0]; else if (P !== h[0]) return null;
        }
        return P;
    }
    function alignLocalVideoPT(pc, sdp) {
        if (typeof sdp !== "string" || sdp.indexOf("H264") < 0) return sdp;
        const P = remoteH264Pt(pc);
        if (!P) return sdp;
        const o = sdpSplit(sdp);
        let ref, clash = false;
        o.secs.forEach((sec) => {
            if (!sec.length || sec[0].indexOf("m=") !== 0) return;
            const i = secInfo(sec);
            if (i.names[P] === "H264") { if (ref === undefined) ref = i.fmtp[P]; }
            else if (i.names[P] !== undefined) clash = true;
        });
        if (clash) return sdp;
        let n = 0;
        const done = [];
        o.secs.forEach((sec) => {
            if (!isVideoSec(sec)) return;
            const i = secInfo(sec);
            if (i.dir !== "recvonly" || i.names[P] !== undefined) return;
            const h = i.order.filter((p) => i.names[p] === "H264")[0];
            if (!h) return;
            const drop = {};
            Object.keys(i.apt).forEach((rp) => { if (i.apt[rp] === h && i.names[rp] === "rtx") drop[rp] = 1; });
            const out = [];
            sec.forEach((l) => {
                if (l.indexOf("m=") === 0) {
                    const t = l.split(" ");
                    out.push(t.slice(0, 3).concat(t.slice(3).filter((p) => !drop[p]).map((p) => (p === h ? P : p))).join(" "));
                    return;
                }
                const m = l.match(/^a=(rtpmap|fmtp|rtcp-fb):(\d+)(.*)$/);
                if (m) {
                    if (drop[m[2]]) return;
                    if (m[2] === h) {
                        if (m[1] === "fmtp" && ref !== undefined) out.push("a=fmtp:" + P + " " + ref);
                        else out.push("a=" + m[1] + ":" + P + m[3]);
                        return;
                    }
                }
                out.push(l);
            });
            sec.length = 0;
            out.forEach((x) => sec.push(x));
            n++;
            done.push("mid=" + i.mid + " " + h + "->" + P);
        });
        if (!n) return sdp;
        VF.localPT += n;
        VF.ultimo = "local: " + done.join(", ");
        return sdpJoin(o);
    }
    window.__dvlVFfn = { alignLocalVideoPT: alignLocalVideoPT, fixRemoteVideoFmtp: fixRemoteVideoFmtp, sdpBrief: sdpBrief };
    function regPC(pc) { try { if (PCS.indexOf(pc) < 0) { PCS.push(pc); if (PCS.length > 8) PCS.shift(); } } catch (_) {} }

    function installStereo() {
        if (window.__dvlStereoHooked) return;
        window.__dvlStereoHooked = true;
        try {
            const RP = window.RTCPeerConnection || window.webkitRTCPeerConnection;
            if (RP && RP.prototype && !RP.prototype.__dvlStereo) {
                RP.prototype.__dvlStereo = true;
                const sld = RP.prototype.setLocalDescription;
                if (typeof sld === "function") {
                    RP.prototype.setLocalDescription = function (desc, ...rest) {
                        regPC(this);
                        try { if (stereoOn() && desc && desc.sdp) desc = { type: desc.type, sdp: patchOpusFmtp(desc.sdp) }; } catch (_) {}
                        const base = desc;
                        let fixed = false;
                        try {
                            if (vfOn() && desc && desc.sdp) {
                                const s2 = alignLocalVideoPT(this, desc.sdp);
                                if (s2 !== desc.sdp) { desc = { type: desc.type, sdp: s2 }; fixed = true; }
                            }
                        } catch (_) {}
                        try { if (desc && desc.sdp) sdpLog("SLD " + desc.type + (fixed ? " [ARREGLO PT]" : ""), desc.sdp); } catch (_) {}
                        try {
                            if (desc && desc.sdp && /m=audio/.test(desc.sdp)) {
                                window.__dvlVoiceProof = { stereo: /stereo=1/.test(desc.sdp), ts: Date.now() };
                                showProof();
                            }
                        } catch (_) {}
                        const pr = sld.call(this, desc, ...rest);
                        if (fixed && pr && pr.catch) {
                            return pr.catch((e) => { VF.errores++; VF.ultimo = "SLD con arreglo rechazado (" + e + "): reintento con el original"; return sld.call(this, base, ...rest); });
                        }
                        return pr;
                    };
                }
                const srd = RP.prototype.setRemoteDescription;
                if (typeof srd === "function") {
                    RP.prototype.setRemoteDescription = function (desc, ...rest) {
                        regPC(this);
                        const base = desc;
                        let fixed = false;
                        try {
                            if (vfOn() && desc && desc.sdp) {
                                const s2 = fixRemoteVideoFmtp(this, desc.sdp);
                                if (s2 !== desc.sdp) { desc = { type: desc.type, sdp: s2 }; fixed = true; }
                            }
                        } catch (_) {}
                        try { if (desc && desc.sdp) sdpLog("SRD " + desc.type + (fixed ? " [ARREGLO fmtp]" : ""), desc.sdp); } catch (_) {}
                        const pr = srd.call(this, desc, ...rest);
                        if (fixed && pr && pr.catch) {
                            return pr.catch((e) => { VF.errores++; VF.ultimo = "SRD con arreglo rechazado (" + e + "): reintento con el original"; return srd.call(this, base, ...rest); });
                        }
                        return pr;
                    };
                }
                for (const name of ["createOffer", "createAnswer"]) {
                    const orig = RP.prototype[name];
                    if (typeof orig !== "function") continue;
                    RP.prototype[name] = function (...a) {
                        const pr = orig.apply(this, a);
                        return (pr && pr.then) ? pr.then((d) => {
                            try {
                                if (d && d.sdp) {
                                    let t = d.sdp;
                                    if (stereoOn()) t = patchOpusFmtp(t);
                                    if (vfOn()) t = alignLocalVideoPT(this, t);
                                    if (t !== d.sdp) return { type: d.type, sdp: t };
                                }
                            } catch (_) {}
                            return d;
                        }) : pr;
                    };
                }
            }
        } catch (_) {}
        try {
            const md = navigator.mediaDevices;
            if (md && md.getUserMedia && !md.__dvlStereo) {
                md.__dvlStereo = true;
                const orig = md.getUserMedia.bind(md);
                md.getUserMedia = function (c) {
                    try {
                        const eqOn = !!(window.__dvlEqOn && window.__dvlEqOn());
                        if ((stereoOn() || eqOn) && c && c.audio) {
                            const a = (typeof c.audio === "object" && c.audio) ? c.audio : {};
                            if (stereoOn()) a.channelCount = 2;
                            a.sampleRate = 48000;
                            // Micro limpio para que el EQ/estéreo trabajen sobre señal sin procesar de Discord.
                            a.echoCancellation = false; a.noiseSuppression = false; a.autoGainControl = false;
                            c.audio = a;
                        }
                    } catch (_) {}
                    const p = orig(c);
                    if (!p || typeof p.then !== "function") return p;
                    // Si el EQ DiavloCord está activo, procesa el micro por Web Audio antes de Discord.
                    // Si algo falla, devuelve el micro crudo: la voz nunca se rompe por el EQ.
                    return p.then(function (stream) {
                        try {
                            if (window.__dvlProcessStream && c && c.audio) return window.__dvlProcessStream(stream);
                        } catch (_) {}
                        return stream;
                    });
                };
            }
            // Compartir pantalla CON sonido: pedimos audio en getDisplayMedia (si Discord no
            // lo pedía, por eso no se oía la pantalla). Si falla con audio, reintenta SIN audio:
            // compartir nunca se rompe. Esto NO toca el micro ni el EQ de la llamada.
            if (md && md.getDisplayMedia && !md.__dvlDisplay) {
                md.__dvlDisplay = true;
                const odm = md.getDisplayMedia.bind(md);
                md.getDisplayMedia = function (c) {
                    let cfg;
                    try {
                        cfg = Object.assign({}, c || {});
                        if (cfg.video === undefined) cfg.video = true;
                        if (!cfg.audio) cfg.audio = true;
                    } catch (_) { cfg = c; }
                    let pr;
                    try { pr = odm(cfg); } catch (_) { return odm(c || { video: true }); }
                    if (pr && pr.catch) return pr.catch(function () { return odm(c || { video: true }); });
                    return pr;
                };
            }
        } catch (_) {}
    }

    // Prueba visible: aviso flotante abajo-izquierda cuando se negocia una conexión de voz.
    let proofTimer = null;
    function showProof() {
        try {
            const p = window.__dvlVoiceProof;
            if (!p) return;
            let el = document.getElementById("dvl-proof");
            if (!el) {
                el = document.createElement("div");
                el.id = "dvl-proof";
                el.style.cssText = "position:fixed;left:14px;bottom:14px;z-index:99999;padding:9px 13px;border-radius:10px;"
                    + "background:#16161c;border:1px solid rgba(255,255,255,.08);font-size:12px;font-weight:700;"
                    + "font-family:inherit;box-shadow:0 8px 24px rgba(0,0,0,.45);transition:opacity .3s;";
                document.body.appendChild(el);
            }
            el.textContent = p.stereo ? "DiavloCord · Voz ESTÉREO HD (stereo=1)" : "DiavloCord · Voz mono";
            el.style.color = p.stereo ? "#67e29a" : "#e7b36b";
            el.style.opacity = "1";
            if (proofTimer) clearTimeout(proofTimer);
            proofTimer = setTimeout(() => { try { el.style.opacity = "0"; } catch (_) {} }, 6000);
        } catch (_) {}
    }
    try { installStereo(); } catch (_) {}

    // ------------------------------------------------------- purga de memoria temprana
    // Discord vacía las caches de la página 5 min tras perder el foco; aquí, a los 60 s,
    // una vez, si sigue sin foco. No toca voz ni cámara (van por el módulo nativo).
    const PURGE_AFTER_MS = 60000;
    let purgeTimer = null, purgeHooked = false;
    const purgeWanted = () => !!(S && S.earlyPurge) && !lcFull() && !lcArg("--diavlocord-no-early-purge");
    function purgeCancel() { if (purgeTimer) { clearTimeout(purgeTimer); purgeTimer = null; } }
    function purgeSoon() {
        purgeCancel();
        if (!purgeWanted()) return;
        purgeTimer = setTimeout(() => {
            purgeTimer = null;
            if (!purgeWanted() || document.hasFocus()) return;
            try { window.DiscordNative.processUtils.purgeMemory(); } catch (_) {}
        }, PURGE_AFTER_MS);
    }
    function purgeVis() { if (document.hidden) purgeSoon(); else if (document.hasFocus()) purgeCancel(); }
    function applyEarlyPurge() {
        const on = purgeWanted();
        if (on && !purgeHooked) {
            window.addEventListener("blur", purgeSoon);
            window.addEventListener("focus", purgeCancel);
            document.addEventListener("visibilitychange", purgeVis);
            purgeHooked = true;
            if (!document.hasFocus()) purgeSoon();
        } else if (!on && purgeHooked) {
            window.removeEventListener("blur", purgeSoon);
            window.removeEventListener("focus", purgeCancel);
            document.removeEventListener("visibilitychange", purgeVis);
            purgeHooked = false;
            purgeCancel();
        }
    }

    // ------------------------------------------------------------------- voz RAW
    // Perfil de entrada "Estudio" de Discord (sin supresión, sin eco, sin ganancia
    // automática) y sin el procesado de audio del sistema. Solo manda algo si hace
    // falta: al aplicar, cada 15 s y al entrar en voz.
    let rawTimer = null, rawProfileTries = 0, noiseTimer = null;
    function applyVoice() {
        if (noiseTimer) { clearInterval(noiseTimer); noiseTimer = null; }
        if (S.forceNoiseOff) {
            const kick = () => {
                try {
                    const d = flux(); if (!d) return;
                    const st = noiseStore();
                    const isOn = (fn) => !st || typeof st[fn] !== "function" || !!st[fn]();
                    if (isOn("getNoiseSuppression")) d.dispatch({ type: "AUDIO_SET_NOISE_SUPPRESSION", enabled: false });
                    if (isOn("getNoiseCancellation")) d.dispatch({ type: "AUDIO_SET_NOISE_CANCELLATION", enabled: false });
                } catch (_) {}
            };
            kick();
            noiseTimer = setInterval(kick, 15000);
            window.__dvlNoiseKick = kick;
        }
        if (rawTimer) { clearInterval(rawTimer); rawTimer = null; }
        if (S.rawVoice && !lcFull()) {
            const rawKick = () => {
                try {
                    const d = flux(); const st = noiseStore();
                    if (!d || !st) return;
                    const hasProfile = typeof st.getActiveInputProfile === "function";
                    if (hasProfile && rawProfileTries < 3) {
                        if (st.getActiveInputProfile() !== "STUDIO") {
                            rawProfileTries++;
                            d.dispatch({ type: "AUDIO_SET_ACTIVE_INPUT_PROFILE", inputProfile: "STUDIO" });
                        } else { rawProfileTries = 0; }
                    } else {
                        if (typeof st.getEchoCancellation === "function" && st.getEchoCancellation())
                            d.dispatch({ type: "AUDIO_SET_ECHO_CANCELLATION", enabled: false });
                        if (typeof st.getAutomaticGainControl === "function" && st.getAutomaticGainControl())
                            d.dispatch({ type: "AUDIO_SET_AUTOMATIC_GAIN_CONTROL", enabled: false });
                    }
                    if (typeof st.getBypassSystemInputProcessing === "function" && !st.getBypassSystemInputProcessing())
                        d.dispatch({ type: "AUDIO_SET_BYPASS_SYSTEM_INPUT_PROCESSING", bypassEnabled: true });
                } catch (_) {}
            };
            rawKick();
            rawTimer = setInterval(rawKick, 15000);
            window.__dvlRawKick = rawKick;
        }
        // Reaplicar al (re)conectar a voz.
        if (!window.__dvlVoiceHooked) {
            try {
                const d = flux();
                if (d && typeof d.subscribe === "function") {
                    window.__dvlVoiceHooked = true;
                    const later = () => setTimeout(() => {
                        if (S.rawVoice && window.__dvlRawKick) window.__dvlRawKick();
                        if (S.forceNoiseOff && window.__dvlNoiseKick) window.__dvlNoiseKick();
                    }, 700);
                    d.subscribe("RTC_CONNECTION_STATE", later);
                    d.subscribe("VOICE_CHANNEL_SELECT", later);
                }
            } catch (_) {}
        }
    }

    // ------------------------------------------------- renombrar Equicord -> DiavloCord
    function renameOne(n) {
        if (!n || n.nodeType !== 1 || n.childElementCount !== 0 || !n.textContent) return;
        const t = n.textContent.trim();
        if (t === "Equicord") n.textContent = "DiavloCord";
        else if (t === "Equicord Settings") n.textContent = "DiavloCord Settings";
    }
    function renameEquicord(root) {
        try {
            if (!root || root.nodeType !== 1) return;
            renameOne(root);
            const nodes = root.querySelectorAll ? root.querySelectorAll('[class*="item_"], [class*="header_"], [class*="title_"], h2, div, span') : [];
            for (const n of nodes) renameOne(n);
        } catch (_) {}
    }

    // ---------------------------------- marca en la barra de título (arriba-izquierda)
    function brandTitleBar() {
        try {
            const marks = document.querySelectorAll('[class*="wordmark"]');
            for (const m of marks) {
                if (m.__dvlBranded) continue;
                const r = m.getBoundingClientRect();
                if (r.top > 46 || r.left > 240 || r.width === 0) continue;
                m.__dvlBranded = true;
                m.innerHTML = '<span style="display:inline-flex;align-items:center;gap:7px;line-height:1;">'
                    + '<span style="width:16px;height:16px;display:inline-block;">' + DIAVLO_MARK_SVG + '</span>'
                    + '<span style="font-weight:700;color:#f4ede6;font-size:13px;letter-spacing:.2px;">DiavloCord</span></span>';
                try { m.style.width = "auto"; m.style.opacity = "1"; } catch (_) {}
            }
        } catch (_) {}
    }

    // --------------------------------------------- botón + popup de ajustes (propio)
    function toggleRow(label, hint, key) {
        const wrap = document.createElement("label");
        wrap.style.cssText = "display:flex;align-items:flex-start;gap:10px;padding:10px 4px;cursor:pointer;border-top:1px solid rgba(255,255,255,.05);";
        const cb = document.createElement("input");
        cb.type = "checkbox"; cb.checked = !!S[key];
        cb.style.cssText = "margin-top:3px;accent-color:#e8384f;width:16px;height:16px;flex:0 0 auto;";
        cb.addEventListener("change", () => { S[key] = cb.checked; save(S); window.__diavlocordSettings = S; applyAll(); });
        const txt = document.createElement("div");
        txt.innerHTML = '<div style="font-weight:600;color:#f4ede6;font-size:13px;">' + label + '</div>'
            + '<div style="color:#9aa0ab;font-size:11px;margin-top:2px;line-height:1.35;">' + hint + '</div>';
        wrap.appendChild(cb); wrap.appendChild(txt);
        return wrap;
    }
    // ------------------------------------------- diagnostico de video (camaras que no cargan)
    // Recoge los codecs de video que ESTE cliente puede decodificar y el estado real de cada
    // conexion WebRTC (paquetes recibidos vs fotogramas decodificados). Asi se distingue "no
    // llega video" de "llega pero no se decodifica". El diagnostico es de solo lectura.
    // (En Lightcord/Electron la voz y el video van por el motor nativo de Discord: ahi saldran
    // 0 conexiones y solo se vera la parte de codecs.)
    function sdpVideoSummary(sdp) {
        const out = [];
        if (!sdp || typeof sdp !== "string") return out;
        const parts = sdp.split(/\r?\nm=/);
        for (let i = 1; i < parts.length; i++) {
            const sec = "m=" + parts[i];
            if (!/^m=video/.test(sec)) continue;
            const mid = (sec.match(/a=mid:(\S+)/) || [])[1];
            const dir = (sec.match(/a=(sendrecv|sendonly|recvonly|inactive)/) || [])[1];
            const names = {}, order = [], fb = {}, ss = [];
            sec.replace(/a=rtpmap:(\d+) ([^\r\n\/]+)/g, (_, p, n) => { names[p] = n; order.push(p); return ""; });
            sec.replace(/a=rtcp-fb:(\S+) ([^\r\n]+)/g, (_, p, t) => {
                const k = t === "nack pli" ? "pli" : t === "ccm fir" ? "fir" : t === "goog-remb" ? "remb" : t === "transport-cc" ? "tcc" : t;
                (fb[p] = fb[p] || []).push(k);
                return "";
            });
            sec.replace(/a=ssrc:(\d+) /g, (_, x) => { if (ss.indexOf(x) < 0) ss.push(x); return ""; });
            const pts = order.filter((p) => !/^(rtx|red|ulpfec|flexfec)/i.test(names[p]))
                .map((p) => p + ":" + names[p] + "{" + ((fb[p] || fb["*"] || []).join(",")) + "}");
            out.push("mid=" + mid + " dir=" + dir + " codecs=[" + pts.join(" ") + "] ssrc=[" + ss.join(",") + "]");
        }
        return out;
    }
    function sdpVideoSections(sdp) {
        const res = {};
        if (!sdp || typeof sdp !== "string") return res;
        const parts = sdp.split(/\r?\nm=/);
        for (let i = 1; i < parts.length; i++) {
            const sec = "m=" + parts[i];
            if (!/^m=video/.test(sec)) continue;
            const mid = (sec.match(/a=mid:(\S+)/) || [])[1];
            const names = {}, fmtp = {}, order = [];
            sec.replace(/a=rtpmap:(\d+) ([^\r\n]+)/g, (_, p, n) => { names[p] = n.split("/")[0]; order.push(p); return ""; });
            sec.replace(/a=fmtp:(\d+) ([^\r\n]+)/g, (_, p, f) => { fmtp[p] = f; return ""; });
            res[mid] = { names: names, fmtp: fmtp, order: order };
        }
        return res;
    }
    function sdpPtCompare(remote, local) {
        const out = [];
        const R = sdpVideoSections(remote), Lc = sdpVideoSections(local);
        Object.keys(R).forEach((mid) => {
            R[mid].order.forEach((pt) => {
                if (/^(rtx|red|ulpfec|flexfec)/i.test(R[mid].names[pt])) return;
                const l = Lc[mid];
                const lname = l && l.names[pt];
                out.push("mid=" + mid + " pt=" + pt + " REMOTO=" + R[mid].names[pt] + " [" + (R[mid].fmtp[pt] || "") + "]"
                    + " | LOCAL=" + (lname ? lname + " [" + (l.fmtp[pt] || "") + "]" : "AUSENTE (este pt no existe en la respuesta)"));
            });
        });
        return out;
    }
    async function videoDiag() {
        const L = [];
        const add = (t) => L.push(t);
        add("DiavloCord diag video " + new Date().toISOString());
        add("UA: " + navigator.userAgent);
        try { const b = navigator.userAgentData && navigator.userAgentData.brands; if (b) add("Brands: " + b.map((x) => x.brand + " " + x.version).join(", ")); } catch (_) {}
        add("Nucleos CPU: " + navigator.hardwareConcurrency);
        try {
            const caps = window.RTCRtpReceiver && RTCRtpReceiver.getCapabilities && RTCRtpReceiver.getCapabilities("video");
            const names = {};
            ((caps && caps.codecs) || []).forEach((c) => { names[c.mimeType] = (names[c.mimeType] || 0) + 1; });
            add("Codecs de video que RECIBE (variantes): " + JSON.stringify(names));
        } catch (e) { add("getCapabilities fallo: " + e); }
        try {
            if (navigator.mediaCapabilities && navigator.mediaCapabilities.decodingInfo) {
                const types = ["video/VP8", "video/VP9", "video/H264", "video/H265", "video/AV1"];
                for (let i = 0; i < types.length; i++) {
                    try {
                        const r = await navigator.mediaCapabilities.decodingInfo({ type: "webrtc", video: { contentType: types[i], width: 1280, height: 720, bitrate: 2000000, framerate: 30 } });
                        add("decodingInfo " + types[i] + ": supported=" + r.supported + " smooth=" + r.smooth + " powerEfficient=" + r.powerEfficient);
                    } catch (e) { add("decodingInfo " + types[i] + ": error " + (e && e.name)); }
                }
            }
        } catch (_) {}
        const pcs = PCS.filter((p) => { try { return p.connectionState !== "closed"; } catch (_) { return false; } });
        add("Conexiones WebRTC vivas: " + pcs.length);
        for (let i = 0; i < pcs.length; i++) {
            const pc = pcs[i];
            try { add("PC#" + i + " conn=" + pc.connectionState + " ice=" + pc.iceConnectionState + " senders=" + pc.getSenders().length + " receivers=" + pc.getReceivers().length); } catch (_) {}
            try {
                const st = await pc.getStats();
                const codecs = {};
                st.forEach((r) => { if (r.type === "codec") codecs[r.id] = r.mimeType + (r.sdpFmtpLine ? " [" + String(r.sdpFmtpLine).slice(0, 60) + "]" : ""); });
                st.forEach((r) => {
                    const kind = r.kind || r.mediaType;
                    if (r.type === "inbound-rtp" && kind === "video") {
                        add("  VIDEO ENTRANTE mid=" + r.mid + " ssrc=" + r.ssrc + " codec=" + (codecs[r.codecId] || r.codecId) + " paquetes=" + r.packetsReceived + " perdidos=" + r.packetsLost
                            + " framesRecibidos=" + r.framesReceived + " decodificados=" + r.framesDecoded + " descartados=" + r.framesDropped
                            + " keyframes=" + r.keyFramesDecoded + " pli=" + r.pliCount + " nack=" + r.nackCount + " congelados=" + r.freezeCount
                            + " decoder=" + r.decoderImplementation + " " + r.frameWidth + "x" + r.frameHeight);
                    } else if (r.type === "outbound-rtp" && kind === "video") {
                        add("  VIDEO SALIENTE ssrc=" + r.ssrc + " codec=" + (codecs[r.codecId] || r.codecId) + " enviados=" + r.framesSent + " encoder=" + r.encoderImplementation);
                    }
                });
            } catch (e) { add("  getStats fallo: " + e); }
            try {
                const trs = pc.getTransceivers();
                for (let k = 0; k < trs.length; k++) {
                    const t = trs[k], r = t.receiver;
                    if (!r || !r.track || r.track.kind !== "video") continue;
                    let cs = "";
                    try { cs = (r.getParameters().codecs || []).map((c) => c.payloadType + ":" + String(c.mimeType).replace("video/", "")).join(","); } catch (_) {}
                    add("  TRANSCEPTOR mid=" + t.mid + " dir=" + t.direction + "/" + t.currentDirection + " track=" + r.track.readyState + (r.track.muted ? " muted" : " live") + " codecs=[" + cs + "]");
                }
            } catch (e) { add("  transceptores fallo: " + e); }
            try {
                const rd = pc.remoteDescription && pc.remoteDescription.sdp;
                sdpVideoSummary(rd).forEach((l) => add("  SDP remoto video: " + l));
                const ld = pc.localDescription && pc.localDescription.sdp;
                sdpPtCompare(rd, ld).forEach((l) => add("  COMPARA " + l));
            } catch (e) { add("  sdp fallo: " + e); }
        }
        try {
            add("ARREGLO camaras: " + (vfOn() ? "ACTIVO" : "APAGADO") + " remotoFmtp=" + VF.remoteFmtp + " localPT=" + VF.localPT + " errores=" + VF.errores + (VF.ultimo ? " ultimo=" + VF.ultimo : ""));
            add("HISTORIAL SDP (solo secciones de video, " + SDPLOG.length + " negociaciones):");
            SDPLOG.forEach((e) => { add("  " + e.t + " " + e.tag); e.v.forEach((x) => add("      " + x)); });
        } catch (e) { add("historial fallo: " + e); }
        return L.join("\n");
    }
    function showDiag() {
        let box = document.getElementById("dvl-diag");
        if (box) box.remove();
        box = document.createElement("div");
        box.id = "dvl-diag";
        box.style.cssText = "position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:100000;width:min(720px,92vw);"
            + "background:#0d0d10;border:1px solid rgba(255,255,255,.1);border-radius:18px;padding:16px;box-shadow:0 24px 80px rgba(0,0,0,.7);"
            + "font-family:inherit;color:#f4ede6;";
        const ta = document.createElement("textarea");
        ta.readOnly = true;
        ta.value = "Midiendo...";
        ta.style.cssText = "width:100%;height:320px;resize:none;box-sizing:border-box;background:#16161c;color:#d7dae0;border:1px solid rgba(255,255,255,.08);"
            + "border-radius:12px;padding:10px;font:11px/1.45 Consolas,monospace;";
        const row = document.createElement("div");
        row.style.cssText = "display:flex;gap:10px;margin-top:12px;align-items:center;";
        const cp = document.createElement("button");
        cp.textContent = "Copiar";
        cp.style.cssText = "padding:9px 16px;border:none;border-radius:10px;cursor:pointer;background:#e8384f;color:#fff;font-weight:700;font-size:13px;font-family:inherit;";
        const cl = document.createElement("button");
        cl.textContent = "Cerrar";
        cl.style.cssText = "padding:9px 16px;border:1px solid rgba(255,255,255,.12);border-radius:10px;cursor:pointer;background:transparent;color:#f4ede6;font-weight:600;font-size:13px;font-family:inherit;";
        const hint = document.createElement("span");
        hint.style.cssText = "color:#9aa0ab;font-size:11px;";
        hint.textContent = "Hazlo con la cámara que falla en pantalla y pega el resultado.";
        cp.addEventListener("click", () => {
            try { ta.select(); } catch (_) {}
            let ok = false;
            try { ok = document.execCommand("copy"); } catch (_) {}
            if (!ok) { try { navigator.clipboard.writeText(ta.value); ok = true; } catch (_) {} }
            cp.textContent = ok ? "Copiado" : "Selecciona y Ctrl+C";
        });
        cl.addEventListener("click", () => box.remove());
        row.appendChild(cp); row.appendChild(cl); row.appendChild(hint);
        box.appendChild(ta); box.appendChild(row);
        document.body.appendChild(box);
        videoDiag().then((t) => { ta.value = t; }, (e) => { ta.value = "El diagnostico fallo: " + e; });
    }

    // ----------------------------------------------- identidad visual (ID de usuario)
    // Pones el ID de un usuario y ESTE cliente te muestra con su nombre, avatar, banner y
    // etiqueta. Es solo visual y local: no cambia tu cuenta, no envia nada y los demas te ven
    // como siempre. Mantiene tu ID real (permisos, mensajes, voz siguen siendo tuyos); solo se
    // sustituyen campos cosmeticos. Se apoya en los modulos internos de Discord (webpack), asi
    // que si Discord los renombra, avisa en el panel en vez de romper nada. Va en try/catch,
    // se deshace entero con "Quitar" y, si el cliente se cierra justo al aplicarlo, la proxima
    // vez arranca sin aplicarlo.
    const FK = { id: null, myId: null, target: null, us: null, cache: new WeakMap(), undo: [], mods: {}, req: null, busy: false };
    const FK_COSMETIC = ["username", "globalName", "discriminator", "avatar", "banner", "bannerColor", "accentColor", "avatarDecorationData", "publicFlags", "primaryGuild", "clan"];
    const FK_GUARD = "diavlocord.fake.boot";
    function wpRequire() {
        if (FK.req) return FK.req;
        try {
            const ch = window.webpackChunkdiscord_app;
            if (!ch || typeof ch.push !== "function") return null;
            let req = null;
            ch.push([[Symbol("dvl")], {}, (r) => { req = r; }]);
            if (typeof ch.pop === "function") ch.pop();
            if (req && req.c) FK.req = req;
        } catch (_) {}
        return FK.req;
    }
    function wpFind(names, tag) {
        if (FK.mods[tag]) return FK.mods[tag];
        const req = wpRequire();
        if (!req || !req.c) return null;
        const keys = Object.keys(req.c);
        for (let i = 0; i < keys.length; i++) {
            let e;
            try { e = req.c[keys[i]].exports; } catch (_) { continue; }
            if (!e || e === window || (typeof e !== "object" && typeof e !== "function")) continue;
            const cands = [e];
            try {
                const ks = Object.keys(e);
                for (let j = 0; j < ks.length && j < 40; j++) {
                    let v;
                    try { v = e[ks[j]]; } catch (_) { continue; }
                    if (v && v !== window && (typeof v === "object" || typeof v === "function")) cands.push(v);
                }
            } catch (_) {}
            for (let j = 0; j < cands.length; j++) {
                try { if (names.every((n) => typeof cands[j][n] === "function")) { FK.mods[tag] = cands[j]; return cands[j]; } } catch (_) {}
            }
        }
        return null;
    }
    function patchProp(obj, name, make) {
        const own = Object.prototype.hasOwnProperty.call(obj, name);
        const desc = own ? Object.getOwnPropertyDescriptor(obj, name) : null;
        const orig = obj[name];
        try { obj[name] = make(orig); } catch (_) { return false; }
        if (obj[name] === orig) return false;
        FK.undo.push(() => { try { if (own) Object.defineProperty(obj, name, desc); else delete obj[name]; } catch (_) {} });
        return true;
    }
    function fakeOf(real) {
        try {
            if (!real || !FK.target || real.id !== FK.myId) return real;
            let f = FK.cache.get(real);
            if (!f) {
                f = Object.create(real);
                FK_COSMETIC.forEach((k) => {
                    if (k in real || k in FK.target) Object.defineProperty(f, k, { value: FK.target[k], writable: true, configurable: true, enumerable: true });
                });
                FK.cache.set(real, f);
            }
            return f;
        } catch (_) { return real; }
    }
    function fakeStatus(msg, bad) {
        window.__dvlFakeStatus = msg;
        try {
            const el = document.getElementById("dvl-fake-status");
            if (el) { el.textContent = msg; el.style.color = bad ? "#e7b36b" : (FK.target ? "#67e29a" : "#9aa0ab"); }
            const b = document.getElementById("dvl-btn");
            if (b) b.style.borderColor = FK.target ? "rgba(103,226,154,.7)" : "rgba(232,56,79,.35)";
        } catch (_) {}
    }
    function fakeGuard(on) { try { if (on) localStorage.setItem(FK_GUARD, String(Date.now())); else localStorage.removeItem(FK_GUARD); } catch (_) {} }
    function fakeAvatarSwap() {
        if (!FK.target || !FK.target.avatar || !FK.myId) return;
        const imgs = document.querySelectorAll('img[src*="/avatars/' + FK.myId + '/"]');
        const re = new RegExp("/avatars/" + FK.myId + "/[A-Za-z0-9_]+");
        for (let i = 0; i < imgs.length; i++) {
            const src = imgs[i].getAttribute("src");
            if (!src) continue;
            if (!imgs[i].hasAttribute("data-dvl-src")) imgs[i].setAttribute("data-dvl-src", src);
            imgs[i].setAttribute("src", src.replace(re, "/avatars/" + FK.id + "/" + FK.target.avatar));
        }
    }
    function fakeRemove(quiet, keepSaved) {
        FK.undo.splice(0).forEach((f) => { try { f(); } catch (_) {} });
        try {
            const imgs = document.querySelectorAll("img[data-dvl-src]");
            for (let i = 0; i < imgs.length; i++) { imgs[i].setAttribute("src", imgs[i].getAttribute("data-dvl-src")); imgs[i].removeAttribute("data-dvl-src"); }
        } catch (_) {}
        const us = FK.us;
        FK.target = null; FK.id = null; FK.cache = new WeakMap();
        try { if (us && typeof us.emitChange === "function") us.emitChange(); } catch (_) {}
        fakeGuard(false);
        if (!keepSaved) { S.fakeId = ""; save(S); }
        if (!quiet) fakeStatus("Identidad visual quitada. Ya te ves como tu cuenta.", false);
    }
    async function fakeApply(raw, fromBoot) {
        if (FK.busy) return;
        const id = String(raw || "").trim();
        if (!/^\d{15,21}$/.test(id)) { fakeStatus("Ese ID no vale: son solo dígitos (17–20).", true); return; }
        FK.busy = true;
        try {
            fakeRemove(true, true);
            const US = wpFind(["getCurrentUser", "getUser", "getUsers"], "users");
            if (!US) { fakeStatus("No encuentro el almacén de usuarios de Discord (¿ya cargó, o lo renombró?).", true); return; }
            const me = US.getCurrentUser();
            if (!me) { fakeStatus("Discord todavía no cargó tu cuenta. Prueba en unos segundos.", true); return; }
            if (me.id === id) { fakeStatus("Ese es tu propio ID.", true); return; }
            fakeStatus("Buscando a ese usuario…", false);
            let t = null;
            try { t = US.getUser(id); } catch (_) {}
            if (!t || !t.username) {
                const A = wpFind(["getUser", "fetchCurrentUser"], "uactions") || wpFind(["fetchProfile"], "uprofile");
                try {
                    if (A && typeof A.getUser === "function") await A.getUser(id);
                    else if (A && typeof A.fetchProfile === "function") await A.fetchProfile(id, {});
                } catch (_) {}
                try { t = US.getUser(id); } catch (_) {}
            }
            if (!t || !t.username) { fakeStatus("No pude obtener a ese usuario (¿ID inexistente, o Discord lo rechazó?).", true); return; }
            FK.us = US; FK.myId = me.id; FK.id = id; FK.target = t; FK.cache = new WeakMap();
            fakeGuard(true);
            const h = [];
            if (patchProp(US, "getCurrentUser", (o) => function () { return fakeOf(o.apply(this, arguments)); })) h.push("tu usuario");
            if (patchProp(US, "getUser", (o) => function () { return fakeOf(o.apply(this, arguments)); })) h.push("lista de usuarios");
            const IU = wpFind(["getUserAvatarURL", "getGuildBannerURL"], "icons");
            if (IU && patchProp(IU, "getUserAvatarURL", (o) => function () {
                const a = Array.prototype.slice.call(arguments);
                try {
                    const u = a[0];
                    if (u && u.id === FK.myId && FK.target) {
                        const u2 = Object.create(u);
                        Object.defineProperty(u2, "id", { value: FK.id });
                        Object.defineProperty(u2, "avatar", { value: FK.target.avatar });
                        a[0] = u2;
                    }
                } catch (_) {}
                return o.apply(this, a);
            })) h.push("avatar");
            if (h.indexOf("tu usuario") < 0) { fakeRemove(true, true); fakeStatus("Discord no deja sustituir tu usuario aquí (módulo de solo lectura). No se cambió nada.", true); return; }
            S.fakeId = id; save(S);
            try { if (typeof US.emitChange === "function") US.emitChange(); } catch (_) {}
            try { fakeAvatarSwap(); } catch (_) {}
            const nm = t.globalName || t.username;
            fakeStatus("Activa: te ves como " + nm + " (" + h.join(", ") + "). Solo lo ves tú." + (h.indexOf("avatar") < 0 ? " El avatar se cambia por otro método." : ""), false);
            setTimeout(() => fakeGuard(false), 12000);
        } catch (e) {
            try { fakeRemove(true, true); } catch (_) {}
            fakeStatus("Falló y se deshizo todo: " + (e && e.message ? e.message : e), true);
        } finally { FK.busy = false; }
    }
    function fakeBoot() {
        const id = S.fakeId;
        if (!id || lcFull()) return;
        try {
            const g = Number(localStorage.getItem(FK_GUARD) || 0);
            if (g && Date.now() - g < 15000) {
                S.fakeId = ""; save(S); fakeGuard(false);
                window.__dvlFakeStatus = "Se desactivó solo: el cliente se cerró justo después de aplicarlo la última vez.";
                return;
            }
        } catch (_) {}
        let tries = 0;
        const tick = () => {
            tries++;
            if (FK.id) return;
            const US = wpFind(["getCurrentUser", "getUser", "getUsers"], "users");
            let me = null;
            try { me = US && US.getCurrentUser(); } catch (_) {}
            if (me) { fakeApply(id, true); return; }
            if (tries < 45) setTimeout(tick, 2000);
        };
        setTimeout(tick, 3000);
    }
    window.__dvlFake = { apply: fakeApply, remove: fakeRemove, state: () => ({ id: FK.id, myId: FK.myId, activo: !!FK.target }) };

    function buildPanel() {
        if (document.getElementById("dvl-btn")) return;
        const btn = document.createElement("button");
        btn.id = "dvl-btn";
        btn.title = "DiavloCord";
        btn.style.cssText = "position:fixed;left:14px;bottom:54px;z-index:99998;width:38px;height:38px;border:none;"
            + "border-radius:12px;background:#16161c;box-shadow:0 6px 20px rgba(0,0,0,.45);cursor:pointer;padding:7px;"
            + "border:1px solid rgba(232,56,79,.35);";
        btn.innerHTML = DIAVLO_MARK_SVG;
        const pop = document.createElement("div");
        pop.id = "dvl-pop";
        pop.style.cssText = "position:fixed;left:14px;bottom:100px;z-index:99998;width:290px;display:none;"
            + "background:#0d0d10;border:1px solid rgba(255,255,255,.08);border-radius:16px;padding:16px;"
            + "box-shadow:0 18px 50px rgba(0,0,0,.6);font-family:inherit;";
        pop.innerHTML = '<div style="display:flex;align-items:center;gap:9px;margin-bottom:6px;">'
            + '<span style="width:22px;height:22px;display:inline-block;">' + DIAVLO_MARK_SVG + '</span>'
            + '<span style="font-weight:800;color:#f4ede6;font-size:15px;">DiavloCord</span>'
            + '<span style="margin-left:auto;color:#e8384f;font-size:10px;font-weight:700;letter-spacing:.6px;">AMIGOS</span></div>'
            + '<div style="color:#9aa0ab;font-size:11px;margin-bottom:4px;">chill · smooth · ligero</div>';
        pop.appendChild(toggleRow("Tema chill", "Colores oscuros y acento carmesí. Sin blur: no carga la GPU.", "chillTheme"));
        pop.appendChild(toggleRow("Voz RAW", "Perfil Estudio: sin supresión, sin eco, sin ganancia automática.", "rawVoice"));
        pop.appendChild(toggleRow("Voz HD estéreo", "Micro en estéreo, 48 kHz y 510 kbps. Se aplica al reconectar a la voz.", "stereoVoice"));
        pop.appendChild(toggleRow("Purga de memoria", "Libera caché a los 60 s sin foco. No toca voz ni cámara.", "earlyPurge"));
        pop.appendChild(toggleRow("Bajo consumo", "Recorta animaciones y transiciones. Mantiene la CPU baja y plana en reposo. Si algo se ve raro, apágalo.", "lowCpu"));
        pop.appendChild(toggleRow("Arreglo de cámaras", "Corrige cámaras que no cargan en la llamada (Error 2012). Apágalo para comparar.", "videoFix"));
        pop.appendChild(toggleRow("Glass (blur)", "Cristal esmerilado en paneles y menús. Bonito, pero gasta GPU: va contra el bajo consumo.", "glass"));
        if (!lcFull()) {
            const fk = document.createElement("div");
            fk.style.cssText = "margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,.05);";
            fk.innerHTML = '<div style="font-weight:600;color:#f4ede6;font-size:13px;">Identidad visual</div>'
                + '<div style="color:#9aa0ab;font-size:11px;margin:2px 0 8px;line-height:1.35;">Pon el ID de un usuario y tu cliente te muestra con su nombre y avatar. Solo lo ves tú: los demás te ven como siempre.</div>';
            const inp = document.createElement("input");
            inp.type = "text"; inp.inputMode = "numeric"; inp.placeholder = "ID del usuario"; inp.value = S.fakeId || "";
            inp.style.cssText = "width:100%;box-sizing:border-box;padding:8px 10px;border-radius:10px;border:1px solid rgba(255,255,255,.1);background:#16161c;color:#f4ede6;font:12px Consolas,monospace;outline:none;";
            const row = document.createElement("div");
            row.style.cssText = "display:flex;gap:8px;margin-top:8px;";
            const ok = document.createElement("button");
            ok.textContent = "Aplicar";
            ok.style.cssText = "flex:1;padding:8px;border:none;border-radius:10px;cursor:pointer;background:#e8384f;color:#fff;font-weight:700;font-size:12px;font-family:inherit;";
            const no = document.createElement("button");
            no.textContent = "Quitar";
            no.style.cssText = "flex:1;padding:8px;border:1px solid rgba(255,255,255,.12);border-radius:10px;cursor:pointer;background:transparent;color:#f4ede6;font-weight:600;font-size:12px;font-family:inherit;";
            const st = document.createElement("div");
            st.id = "dvl-fake-status";
            st.style.cssText = "margin-top:8px;font-size:11px;line-height:1.35;color:#9aa0ab;";
            st.textContent = window.__dvlFakeStatus || "";
            ok.addEventListener("click", () => { fakeApply(inp.value); });
            no.addEventListener("click", () => { fakeRemove(false); });
            inp.addEventListener("keydown", (e) => { if (e.key === "Enter") fakeApply(inp.value); e.stopPropagation(); });
            row.appendChild(ok); row.appendChild(no);
            fk.appendChild(inp); fk.appendChild(row); fk.appendChild(st);
            pop.appendChild(fk);
        }
        // Botón visible para abrir el EQ (por si F4 no llega en algún entorno).
        const eqBtn = document.createElement("button");
        eqBtn.textContent = "🎛  Abrir EQ  (F4)";
        eqBtn.style.cssText = "width:100%;margin-top:12px;padding:10px;border:none;border-radius:10px;cursor:pointer;"
            + "background:#e8384f;color:#fff;font-weight:700;font-size:13px;font-family:inherit;";
        eqBtn.addEventListener("click", function () { if (window.__dvlEqToggle) window.__dvlEqToggle(); else alert("El EQ no está cargado en esta versión. Recompila/actualiza DiavloCord."); });
        pop.appendChild(eqBtn);
        const dgBtn = document.createElement("button");
        dgBtn.textContent = "🔍  Diagnóstico de vídeo";
        dgBtn.style.cssText = "width:100%;margin-top:8px;padding:9px;border:1px solid rgba(255,255,255,.12);border-radius:10px;cursor:pointer;"
            + "background:transparent;color:#f4ede6;font-weight:600;font-size:12px;font-family:inherit;";
        dgBtn.addEventListener("click", showDiag);
        pop.appendChild(dgBtn);
        btn.addEventListener("click", () => { pop.style.display = pop.style.display === "none" ? "block" : "none"; });
        document.body.appendChild(btn);
        document.body.appendChild(pop);
    }

    // ---------------------------------------------------------------- aplicar todo
    function applyAll() {
        applyChillTheme();
        applyLowCpu();
        applyGlass();
        applyShareUI();
        applyEarlyPurge();
        applyVoice();
    }

    // ------------------------------------------------------------------ arranque
    function start() {
        if (!document.body) { setTimeout(start, 200); return; }
        applyAll();
        buildPanel();
        try { fakeBoot(); } catch (_) {}
        if (!window.__dvlObsHooked) {
            window.__dvlObsHooked = true;
            // Vigilante del DOM MUY barato: el churn normal del chat (mensajes nuevos, etc.)
            // no dispara nada caro. Solo agendamos trabajo si de verdad apareció texto
            // "Equicord" para renombrar, y la rebranding de la barra se coalesce a 1 pasada
            // como mucho por segundo. Antes se hacía en cada mutación -> picos de CPU al
            // escribir o recibir mensajes. Esto lo mata.
            let pending = false, sawEqui = false;
            const runPass = () => {
                pending = false;
                try { brandTitleBar(); } catch (_) {}
                try { tagShare(); } catch (_) {}
                try { if (FK.target) fakeAvatarSwap(); } catch (_) {}
                if (sawEqui) { sawEqui = false; try { renameEquicord(document.body); } catch (_) {} }
            };
            const schedule = () => {
                if (pending) return;
                pending = true;
                const ric = window.requestIdleCallback || function (f) { return setTimeout(f, 800); };
                try { ric(runPass, { timeout: 1200 }); } catch (_) { setTimeout(runPass, 800); }
            };
            try {
                const mo = new MutationObserver((muts) => {
                    for (let i = 0; i < muts.length; i++) {
                        const added = muts[i].addedNodes;
                        for (let j = 0; j < added.length; j++) {
                            const nd = added[j];
                            if (nd.nodeType !== 1) continue;
                            const t = nd.textContent;
                            if (t && t.length < 4000 && t.indexOf("Equicord") !== -1) sawEqui = true;
                        }
                    }
                    schedule();
                });
                mo.observe(document.body, { childList: true, subtree: true });
            } catch (_) {}
            renameEquicord(document.body);
            brandTitleBar();
        }
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
    else start();
})();
