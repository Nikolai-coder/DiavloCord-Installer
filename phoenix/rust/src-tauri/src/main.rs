// DiavloCord Phoenix — cliente ligero en Rust (Tauri 2).
//
// En lugar de empaquetar un Chromium entero (como hace Electron), usa el WebView
// del sistema (WebView2 en Windows). Carga la versión web de Discord e inyecta la
// capa DiavloCord (tema chill + voz HD estéreo) en el arranque del documento.
//
// La voz RAW depende de Vencord, que aquí no está, así que esa parte se desactiva
// sola sin dar error. El tema y el estéreo HD funcionan igual (WebRTC del WebView).

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{WebviewUrl, WebviewWindowBuilder};

// Shelter (uwu/shelter): cargador de plugins pensado para clientes de Discord a medida.
// Le da al Phoenix un sistema de plugins + ajustes, que un WebView no trae de serie.
// Bundle oficial de https://github.com/uwu/shelter-builds, embebido tal cual.
const SHELTER: &str = include_str!("../resources/shelter.js");
// La misma capa DiavloCord que usa el instalador, embebida en el binario.
const DIAVLO_UI: &str = include_str!("../resources/diavlocord-ui.js");
// EQ paramétrico + compresor (Web Audio), se abre con F4.
const DIAVLO_EQ: &str = include_str!("../resources/diavlocord-eq.js");

// UA de Chrome de escritorio: evita que Discord web diga "navegador no compatible".
const UA: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";

// Pre-script: en Phoenix dejamos "Bajo consumo" (menos animaciones) ENCENDIDO por defecto,
// porque es lo que más baja y aplana la CPU en un motor Chromium. El usuario puede apagarlo
// en el panel (F4 no; el panel ⚙️). Solo fija el valor por defecto si no lo había tocado.
const DIAVLO_PRE: &str = "try{var k='diavlocord.settings';var s=JSON.parse(localStorage.getItem(k)||'{}');if(s.lowCpu===undefined){s.lowCpu=true;localStorage.setItem(k,JSON.stringify(s));}}catch(e){}";

// Argumentos del WebView2 (Chromium). Base minima: sin traductor/overlays que no usamos.
// No tocamos el autoplay para no romper el audio de la voz.
//
// OJO: antes llevaba SIEMPRE "--enable-low-end-device-mode" (ahorra RAM). En Phoenix algunas
// camaras de otros usuarios no cargaban y en Lightcord (que no usa ese modo por defecto) si.
// Es una SOSPECHA, no una causa demostrada: por eso ahora va APAGADO por defecto y se activa
// a mano con DIAVLO_LOWEND=1 ("modo ahorro") para poder comparar. DIAVLO_WEBVIEW_ARGS
// sustituye todos los argumentos para probar flags sin recompilar.
const WEBVIEW_ARGS_BASE: &str = "--disable-features=Translate,MediaRouter,OptimizationHints";

fn webview_args() -> String {
    if let Ok(v) = std::env::var("DIAVLO_WEBVIEW_ARGS") {
        if !v.trim().is_empty() {
            return v;
        }
    }
    let mut a = String::from(WEBVIEW_ARGS_BASE);
    if std::env::var("DIAVLO_LOWEND").map(|v| v == "1").unwrap_or(false) {
        a.push_str(" --enable-low-end-device-mode");
    }
    a
}

// Auto-update de los mods: al arrancar bajamos la ultima version del tema/EQ del repo.
// Si lo conseguimos, se usa; si no (sin internet, etc.), se usa la embebida. Asi, con un
// push al repo, el Phoenix se actualiza solo en el siguiente arranque.
const UI_URL: &str = "https://raw.githubusercontent.com/Nikolai-coder/DiavloCord-Installer/main/phoenix/rust/src-tauri/resources/diavlocord-ui.js";
const EQ_URL: &str = "https://raw.githubusercontent.com/Nikolai-coder/DiavloCord-Installer/main/phoenix/rust/src-tauri/resources/diavlocord-eq.js";

fn fetch(url: &str) -> Option<String> {
    ureq::get(url)
        .timeout(std::time::Duration::from_secs(5))
        .call()
        .ok()?
        .into_string()
        .ok()
        .filter(|s| s.len() > 800)
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let url = WebviewUrl::External(
                "https://discord.com/app"
                    .parse()
                    .expect("URL de Discord inválida"),
            );
            // Auto-update: bajamos tema/EQ en paralelo (máx ~5 s); si falla, usamos lo embebido.
            let uih = std::thread::spawn(|| fetch(UI_URL));
            let eqh = std::thread::spawn(|| fetch(EQ_URL));
            let ui = uih.join().ok().flatten().unwrap_or_else(|| DIAVLO_UI.to_string());
            let eq = eqh.join().ok().flatten().unwrap_or_else(|| DIAVLO_EQ.to_string());
            let args = webview_args();
            WebviewWindowBuilder::new(app, "main", url)
                .title("DiavloCord Phoenix")
                .inner_size(1280.0, 800.0)
                .min_inner_size(940.0, 560.0)
                .user_agent(UA)
                .additional_browser_args(&args)
                .initialization_script(SHELTER)
                .initialization_script(DIAVLO_PRE)
                .initialization_script(ui)
                .initialization_script(eq)
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error al arrancar DiavloCord Phoenix");
}
