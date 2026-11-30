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

// Argumentos del WebView2 (Chromium) para gastar menos: modo de equipo flojo + sin
// traductor/overlays que no usamos. No tocamos el autoplay para no romper el audio de la voz.
const WEBVIEW_ARGS: &str = "--enable-low-end-device-mode --disable-features=Translate,MediaRouter,OptimizationHints";

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let url = WebviewUrl::External(
                "https://discord.com/app"
                    .parse()
                    .expect("URL de Discord inválida"),
            );
            WebviewWindowBuilder::new(app, "main", url)
                .title("DiavloCord Phoenix")
                .inner_size(1280.0, 800.0)
                .min_inner_size(940.0, 560.0)
                .user_agent(UA)
                .additional_browser_args(WEBVIEW_ARGS)
                .initialization_script(SHELTER)
                .initialization_script(DIAVLO_PRE)
                .initialization_script(DIAVLO_UI)
                .initialization_script(DIAVLO_EQ)
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error al arrancar DiavloCord Phoenix");
}
