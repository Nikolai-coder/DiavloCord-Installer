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

// La misma capa DiavloCord que usa el instalador, embebida en el binario.
const DIAVLO_UI: &str = include_str!("../resources/diavlocord-ui.js");
// EQ paramétrico + compresor (Web Audio), se abre con F4.
const DIAVLO_EQ: &str = include_str!("../resources/diavlocord-eq.js");

// UA de Chrome de escritorio: evita que Discord web diga "navegador no compatible".
const UA: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";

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
                .initialization_script(DIAVLO_UI)
                .initialization_script(DIAVLO_EQ)
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error al arrancar DiavloCord Phoenix");
}
