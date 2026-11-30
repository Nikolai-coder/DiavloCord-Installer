/*
 * DiavloCord EQ — ecualizador paramétrico + compresor para el micro, con Web Audio.
 *
 * Se mete en la cadena del micro ANTES de que salga a Discord (WebRTC). Código propio,
 * nada de VSTs ni DLLs de pago: un VST nativo no se puede cargar aquí. Esto da EQ de
 * varias bandas (estilo Pro-Q, curva arrastrable), compresor y presets por micro
 * (NT1, NT2A, PodMic) y por voz (grave/media/aguda), más un modo "micro malo → limpio".
 *
 * OPCIONAL y apagado por defecto. Si algo falla, se devuelve el micro crudo: la voz
 * nunca se rompe por culpa del EQ. Actívalo ANTES de entrar a la llamada.
 *
 * Abrir/cerrar el panel: tecla F4.
 */
(function () {
    "use strict";
    if (window.__diavlocordEq) return;
    window.__diavlocordEq = true;

    var KEY = "diavlocord.eq";

    // ---- Presets (bandas: type, freq, gain dB, q) ----
    // Bloques pensados para voz hablada en llamada. Suaves a propósito.
    var MIC = {
        "NT1":   [["highpass",75,0,0.7],["peaking",300,-2,1.0],["peaking",5000,-2,1.4],["peaking",7500,-3,3.5],["highshelf",12000,1.5,0.7]],
        "NT2A":  [["highpass",70,0,0.7],["peaking",250,-1.5,1.0],["peaking",4000,2,1.2],["peaking",8000,-2,3.0],["highshelf",14000,2,0.7]],
        "PodMic":[["highpass",70,0,0.7],["peaking",200,-2,1.0],["peaking",4500,4,1.1],["peaking",9000,2,2.0],["highshelf",10000,3,0.7]]
    };
    var VOICE = {
        "grave":[["highpass",70,0,0.7],["peaking",120,-2,1.2],["peaking",3000,3,1.2],["peaking",7000,-2,3.0],["highshelf",12000,1.5,0.7]],
        "media":[["highpass",80,0,0.7],["peaking",300,-1.5,1.0],["peaking",4000,2,1.2],["peaking",7500,-2,3.0],["highshelf",12000,2,0.7]],
        "aguda":[["highpass",90,0,0.7],["lowshelf",200,2,0.7],["peaking",3500,-1,1.2],["peaking",8000,-3,3.5],["highshelf",12000,1,0.7]]
    };
    var SPECIAL = {
        // Micro malo -> limpio: corte agresivo de graves/mud, presencia, de-ess, aire + compresión fuerte.
        "limpio":[["highpass",100,0,0.8],["peaking",300,-4,1.2],["peaking",4000,4,1.2],["peaking",7500,-4,4.0],["highshelf",11000,3,0.7]],
        // "Manley" (inspirado, NO es un Manley): calidez de válvula + agudos sedosos + compresión suave.
        "manley":[["lowshelf",150,2,0.7],["peaking",400,-1,1.0],["peaking",3000,1.5,1.0],["peaking",7000,-1.5,3.0],["highshelf",12000,3,0.6]]
    };

    function defState() {
        return {
            enabled: false,
            mic: "PodMic",
            voice: "media",
            special: "",
            comp: 45,       // 0..100 fuerza de compresión
            makeup: 3,      // dB de ganancia de salida
            bands: cloneBands(MIC["PodMic"])
        };
    }
    function cloneBands(arr) {
        return arr.map(function (b, i) {
            return { id: i, type: b[0], freq: b[1], gain: b[2], q: b[3], on: true };
        });
    }
    function load() {
        try { return Object.assign(defState(), JSON.parse(localStorage.getItem(KEY) || "{}")); }
        catch (_) { return defState(); }
    }
    function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (_) {} }
    var S = load();

    // La cadena del micro (diavlocord-ui.js) pregunta por esto.
    window.__dvlEqOn = function () { return !!S.enabled; };

    // ---- recomponer bandas desde los selectores de preset ----
    function rebuildBands() {
        var base;
        if (S.special && SPECIAL[S.special]) base = SPECIAL[S.special];
        else if (S.mic && MIC[S.mic]) base = MIC[S.mic];
        else base = VOICE[S.voice] || MIC["PodMic"];
        // Si hay voz elegida y no es "especial", mezclamos una pizca de la voz en presencia/aire.
        S.bands = cloneBands(base);
        save();
        applyLive();
        drawCurve();
    }

    // ---- Web Audio: construir y mantener el grafo ----
    var live = null; // {ctx, src, dest, filters:[], comp, makeup, bypass}
    function compParams() {
        var v = Math.max(0, Math.min(100, S.comp)) / 100;
        return { threshold: -12 - v * 18, ratio: 1.5 + v * 4.5, knee: 24, attack: 0.003, release: 0.25 };
    }
    function teardown() {
        if (live && live.ctx) { try { live.ctx.close(); } catch (_) {} }
        live = null;
    }
    function buildGraph(stream) {
        var Ctx = window.AudioContext || window.webkitAudioContext;
        var ctx = new Ctx({ sampleRate: 48000 });
        // CLAVE: un AudioContext puede arrancar "suspended" y entonces NO pasa audio
        // (el micro saldría MUDO). Lo reanudamos y lo mantenemos reanudado.
        var resume = function () { try { if (ctx.state === "suspended" && ctx.resume) ctx.resume(); } catch (_) {} };
        resume();
        try { ctx.onstatechange = resume; } catch (_) {}
        // Insurance: reanudar el contexto vivo al primer gesto del usuario (clic/tecla),
        // porque Chromium a veces exige interacción para que el audio fluya.
        if (!window.__dvlResumeHooked) {
            window.__dvlResumeHooked = true;
            var g = function () { try { if (live && live.ctx && live.ctx.state === "suspended" && live.ctx.resume) live.ctx.resume(); } catch (_) {} };
            ["pointerdown", "keydown", "click"].forEach(function (ev) { try { window.addEventListener(ev, g, true); } catch (_) {} });
        }
        var src = ctx.createMediaStreamSource(stream);
        var dest = ctx.createMediaStreamDestination();
        var filters = [];
        var node = src;
        for (var i = 0; i < S.bands.length; i++) {
            var b = S.bands[i];
            if (!b.on) continue;
            var f = ctx.createBiquadFilter();
            f.type = b.type;
            f.frequency.value = b.freq;
            f.Q.value = b.q;
            try { f.gain.value = b.gain; } catch (_) {}
            node.connect(f);
            node = f;
            filters.push({ band: b, node: f });
        }
        var comp = ctx.createDynamicsCompressor();
        var cp = compParams();
        comp.threshold.value = cp.threshold; comp.ratio.value = cp.ratio;
        comp.knee.value = cp.knee; comp.attack.value = cp.attack; comp.release.value = cp.release;
        node.connect(comp); node = comp;
        var makeup = ctx.createGain();
        makeup.gain.value = Math.pow(10, (S.makeup || 0) / 20);
        node.connect(makeup);
        makeup.connect(dest);
        live = { ctx: ctx, src: src, dest: dest, filters: filters, comp: comp, makeup: makeup };
        var out = dest.stream;
        // Seguridad: si por lo que sea no hay pista de audio de salida, devolvemos el micro
        // CRUDO para que nunca te quedes mudo en la llamada.
        if (!out || !out.getAudioTracks || out.getAudioTracks().length === 0) {
            try { ctx.close(); } catch (_) {}
            live = null;
            return stream;
        }
        try { stream.getVideoTracks().forEach(function (t) { out.addTrack(t); }); } catch (_) {}
        return out;
    }

    // La cadena del micro llama a esto con el MediaStream crudo.
    window.__dvlProcessStream = function (stream) {
        try {
            if (!S.enabled) return stream;
            var a = stream.getAudioTracks ? stream.getAudioTracks() : [];
            if (!a || !a.length) return stream;
            teardown();
            return buildGraph(stream);
        } catch (e) {
            return stream; // la voz nunca se rompe
        }
    };

    // Actualizar el grafo vivo cuando se trastea el EQ en plena llamada.
    function applyLive() {
        if (!live) return;
        try {
            // Reconstruir filtros es lo más seguro: desconectar y rehacer la cadena.
            live.src.disconnect();
            live.filters.forEach(function (x) { try { x.node.disconnect(); } catch (_) {} });
            try { live.comp.disconnect(); } catch (_) {}
            try { live.makeup.disconnect(); } catch (_) {}
            var ctx = live.ctx, node = live.src, filters = [];
            for (var i = 0; i < S.bands.length; i++) {
                var b = S.bands[i];
                if (!b.on) continue;
                var f = ctx.createBiquadFilter();
                f.type = b.type; f.frequency.value = b.freq; f.Q.value = b.q;
                try { f.gain.value = b.gain; } catch (_) {}
                node.connect(f); node = f; filters.push({ band: b, node: f });
            }
            var cp = compParams();
            live.comp.threshold.value = cp.threshold; live.comp.ratio.value = cp.ratio;
            node.connect(live.comp);
            live.makeup.gain.value = Math.pow(10, (S.makeup || 0) / 20);
            live.comp.connect(live.makeup);
            live.makeup.connect(live.dest);
            live.filters = filters;
        } catch (_) {}
    }

    // ---- cálculo de la curva de respuesta (para dibujarla) ----
    var octx = null;
    function offline() {
        if (octx) return octx;
        try { octx = new OfflineAudioContext(1, 1, 48000); } catch (_) { octx = null; }
        return octx;
    }
    function curveDb(freqs) {
        var o = offline();
        var out = new Float32Array(freqs.length);
        if (!o) return out;
        for (var i = 0; i < S.bands.length; i++) {
            var b = S.bands[i];
            if (!b.on) continue;
            var f = o.createBiquadFilter();
            f.type = b.type; f.frequency.value = b.freq; f.Q.value = b.q;
            try { f.gain.value = b.gain; } catch (_) {}
            var mag = new Float32Array(freqs.length), ph = new Float32Array(freqs.length);
            try { f.getFrequencyResponse(freqs, mag, ph); } catch (_) { continue; }
            for (var j = 0; j < freqs.length; j++) out[j] += 20 * Math.log10(mag[j] || 1e-6);
        }
        return out;
    }

    // ---- panel (F4) ----
    var W = 560, H = 210, FMIN = 20, FMAX = 20000, GMAX = 18;
    var panel = null, canvas = null, ctx2d = null, freqs = null, drag = null;
    function xForF(f) { return (Math.log(f / FMIN) / Math.log(FMAX / FMIN)) * W; }
    function fForX(x) { return FMIN * Math.pow(FMAX / FMIN, x / W); }
    function yForG(g) { return H / 2 - (g / GMAX) * (H / 2 - 12); }
    function gForY(y) { return (H / 2 - y) / (H / 2 - 12) * GMAX; }

    function drawCurve() {
        if (!ctx2d) return;
        var c = ctx2d;
        c.clearRect(0, 0, W, H);
        c.fillStyle = "#0b0b0e"; c.fillRect(0, 0, W, H);
        // rejilla
        c.strokeStyle = "rgba(255,255,255,.06)"; c.lineWidth = 1;
        [100, 1000, 10000].forEach(function (f) { var x = xForF(f); c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); });
        c.beginPath(); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.stroke();
        // curva
        if (!freqs) { freqs = new Float32Array(W); for (var i = 0; i < W; i++) freqs[i] = fForX(i); }
        var db = curveDb(freqs);
        c.strokeStyle = "#e8384f"; c.lineWidth = 2; c.beginPath();
        for (var x = 0; x < W; x++) { var y = yForG(Math.max(-GMAX, Math.min(GMAX, db[x]))); if (x === 0) c.moveTo(x, y); else c.lineTo(x, y); }
        c.stroke();
        // nodos de banda
        S.bands.forEach(function (b) {
            if (!b.on) return;
            var gx = xForF(b.freq), gy = (b.type === "peaking" || b.type === "lowshelf" || b.type === "highshelf") ? yForG(b.gain) : H / 2;
            c.fillStyle = "#ff6b5e"; c.beginPath(); c.arc(gx, gy, 6, 0, Math.PI * 2); c.fill();
            c.fillStyle = "#0b0b0e"; c.beginPath(); c.arc(gx, gy, 2.4, 0, Math.PI * 2); c.fill();
        });
    }

    function hit(mx, my) {
        for (var i = 0; i < S.bands.length; i++) {
            var b = S.bands[i]; if (!b.on) continue;
            var gx = xForF(b.freq), gy = (b.type === "peaking" || b.type === "lowshelf" || b.type === "highshelf") ? yForG(b.gain) : H / 2;
            if ((mx - gx) * (mx - gx) + (my - gy) * (my - gy) <= 100) return b;
        }
        return null;
    }

    function sel(label, opts, cur, onCh) {
        var wrap = document.createElement("label");
        wrap.style.cssText = "display:flex;flex-direction:column;gap:3px;font-size:11px;color:#9aa0ab;flex:1;";
        var s = document.createElement("select");
        s.style.cssText = "background:#16161c;color:#f4ede6;border:1px solid rgba(255,255,255,.1);border-radius:7px;padding:5px;font-size:12px;";
        opts.forEach(function (o) { var op = document.createElement("option"); op.value = o[0]; op.textContent = o[1]; if (o[0] === cur) op.selected = true; s.appendChild(op); });
        s.addEventListener("change", function () { onCh(s.value); });
        wrap.appendChild(document.createTextNode(label)); wrap.appendChild(s);
        return wrap;
    }
    function slider(label, min, max, val, onCh) {
        var wrap = document.createElement("label");
        wrap.style.cssText = "display:flex;flex-direction:column;gap:3px;font-size:11px;color:#9aa0ab;flex:1;";
        var r = document.createElement("input"); r.type = "range"; r.min = min; r.max = max; r.value = val;
        r.style.cssText = "accent-color:#e8384f;";
        r.addEventListener("input", function () { onCh(parseFloat(r.value)); });
        wrap.appendChild(document.createTextNode(label)); wrap.appendChild(r);
        return wrap;
    }

    function buildPanel() {
        if (panel) return;
        panel = document.createElement("div");
        panel.id = "dvl-eq";
        panel.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:24px;z-index:99999;width:600px;max-width:94vw;"
            + "background:#0d0d10;border:1px solid rgba(255,255,255,.1);border-radius:16px;padding:16px;display:none;"
            + "box-shadow:0 20px 60px rgba(0,0,0,.65);font-family:inherit;";
        // cabecera
        var head = document.createElement("div");
        head.style.cssText = "display:flex;align-items:center;gap:10px;margin-bottom:10px;";
        head.innerHTML = '<span style="font-weight:800;color:#f4ede6;font-size:15px;">DiavloCord EQ</span>'
            + '<span style="color:#e8384f;font-size:10px;font-weight:700;letter-spacing:.6px;">F4</span>';
        var en = document.createElement("label");
        en.style.cssText = "margin-left:auto;display:flex;align-items:center;gap:6px;font-size:12px;color:#f4ede6;cursor:pointer;";
        var enCb = document.createElement("input"); enCb.type = "checkbox"; enCb.checked = S.enabled; enCb.style.accentColor = "#e8384f";
        enCb.addEventListener("change", function () {
            S.enabled = enCb.checked; save();
            if (!S.enabled) teardown();
            note.textContent = S.enabled ? "Activo. Si ya estás en llamada, sal y entra para que tome el micro." : "Apagado.";
        });
        en.appendChild(enCb); en.appendChild(document.createTextNode("Activar"));
        var x = document.createElement("button");
        x.textContent = "✕"; x.style.cssText = "background:none;border:none;color:#9aa0ab;font-size:16px;cursor:pointer;padding:0 2px;";
        x.addEventListener("click", function () { panel.style.display = "none"; });
        head.appendChild(en); head.appendChild(x);
        panel.appendChild(head);
        // canvas
        canvas = document.createElement("canvas");
        canvas.width = W; canvas.height = H;
        canvas.style.cssText = "width:100%;height:auto;border-radius:10px;display:block;cursor:crosshair;touch-action:none;";
        ctx2d = canvas.getContext("2d");
        canvas.addEventListener("pointerdown", function (e) {
            var r = canvas.getBoundingClientRect(), mx = (e.clientX - r.left) * (W / r.width), my = (e.clientY - r.top) * (H / r.height);
            drag = hit(mx, my); if (drag) canvas.setPointerCapture(e.pointerId);
        });
        canvas.addEventListener("pointermove", function (e) {
            if (!drag) return;
            var r = canvas.getBoundingClientRect(), mx = (e.clientX - r.left) * (W / r.width), my = (e.clientY - r.top) * (H / r.height);
            drag.freq = Math.max(FMIN, Math.min(FMAX, fForX(Math.max(0, Math.min(W, mx)))));
            if (drag.type === "peaking" || drag.type === "lowshelf" || drag.type === "highshelf")
                drag.gain = Math.max(-GMAX, Math.min(GMAX, gForY(my)));
            S.special = ""; // trasteo manual = preset personalizado
            drawCurve(); applyLive();
        });
        canvas.addEventListener("pointerup", function () { if (drag) { save(); drag = null; } });
        canvas.addEventListener("wheel", function (e) {
            var r = canvas.getBoundingClientRect(), mx = (e.clientX - r.left) * (W / r.width), my = (e.clientY - r.top) * (H / r.height);
            var b = hit(mx, my); if (!b) return; e.preventDefault();
            b.q = Math.max(0.2, Math.min(10, b.q * (e.deltaY < 0 ? 1.15 : 0.87)));
            drawCurve(); applyLive(); save();
        }, { passive: false });
        panel.appendChild(canvas);
        // controles de preset
        var row1 = document.createElement("div");
        row1.style.cssText = "display:flex;gap:10px;margin-top:12px;";
        row1.appendChild(sel("Micro", [["NT1", "RØDE NT1"], ["NT2A", "RØDE NT2-A"], ["PodMic", "RØDE PodMic"]], S.mic, function (v) { S.mic = v; S.special = ""; rebuildBands(); }));
        row1.appendChild(sel("Voz", [["grave", "Grave"], ["media", "Media"], ["aguda", "Aguda"]], S.voice, function (v) { S.voice = v; S.special = ""; S.mic = ""; rebuildBands(); }));
        row1.appendChild(sel("Especial", [["", "—"], ["limpio", "Micro malo → limpio"], ["manley", "Manley (inspirado)"]], S.special, function (v) { S.special = v; rebuildBands(); }));
        panel.appendChild(row1);
        // compresor + makeup
        var row2 = document.createElement("div");
        row2.style.cssText = "display:flex;gap:14px;margin-top:12px;align-items:flex-end;";
        row2.appendChild(slider("Compresión", 0, 100, S.comp, function (v) { S.comp = v; applyLive(); save(); }));
        row2.appendChild(slider("Ganancia (dB)", -6, 18, S.makeup, function (v) { S.makeup = v; applyLive(); save(); }));
        panel.appendChild(row2);
        // nota
        var note = document.createElement("div");
        note.style.cssText = "margin-top:10px;font-size:11px;color:#9aa0ab;line-height:1.4;";
        note.textContent = S.enabled ? "Activo. Si ya estás en llamada, sal y entra para que tome el micro." : "Apagado. Actívalo ANTES de entrar a la llamada.";
        panel.appendChild(note);
        panel.__note = note;
        document.body.appendChild(panel);
        drawCurve();
    }
    // atajo para que el 'note' sea accesible dentro de los handlers
    var note = { set textContent(v) { if (panel && panel.__note) panel.__note.textContent = v; }, get textContent() { return ""; } };

    function toggle() {
        buildPanel();
        panel.style.display = panel.style.display === "none" ? "block" : "none";
        if (panel.style.display === "block") drawCurve();
    }

    window.addEventListener("keydown", function (e) {
        if (e.key === "F4") { e.preventDefault(); toggle(); }
    }, true);

    // exponer por si el panel lateral quiere un botón que lo abra
    window.__dvlEqToggle = toggle;
})();
