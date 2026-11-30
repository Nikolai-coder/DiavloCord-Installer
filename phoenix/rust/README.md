# DiavloCord Phoenix — Rust / Tauri (experimental)

El verdadero *"de Electron a Rust"*. En vez de empaquetar un Chromium entero (lo que
hace Electron, ~150 MB y mucha RAM), este cliente usa el **WebView del sistema**
(WebView2, que ya viene con Windows) y un núcleo en **Rust (Tauri 2)**. El binario
pesa unos pocos MB y arranca con mucha menos memoria.

Carga la versión web de Discord (`discord.com/app`) e inyecta la capa DiavloCord
(`resources/diavlocord-ui.js`) al arrancar: **tema chill** y **voz HD estéreo**.

## ⚠️ Honestidad (léelo)

- Esto es **experimental / beta**. No se ha compilado ni probado en el entorno donde
  se generó: hay que construirlo **en tu PC**.
- La **voz RAW** depende de Vencord, que aquí no está, así que se desactiva sola. El
  **tema** y el **estéreo HD** sí funcionan (el WebView usa el mismo WebRTC de Chromium).
- Usar un cliente no oficial va contra los Términos de Servicio de Discord. Bajo tu riesgo.
- No puedo prometerte "0 fallos" en algo que no he podido ejecutar. Compílalo, pruébalo,
  y si algo falla me lo dices y lo afinamos.

## Qué necesitas (una vez)

1. **Rust** — https://rustup.rs (ya lo tienes instalado).
2. **WebView2 Runtime** — viene con Windows 11 y Windows 10 actualizado. Si no, se instala
   desde Microsoft (Evergreen).
3. **Visual Studio Build Tools** (MSVC, C++), para compilar en Windows.
4. **Tauri CLI**:
   ```powershell
   cargo install tauri-cli --version "^2.0"
   ```

## Compilar y probar

Desde la carpeta `phoenix/rust`:

```powershell
# Probar en caliente (ventana de desarrollo)
cargo tauri dev

# Generar el instalador (.exe NSIS)
cargo tauri build
```

El instalador queda en:
```
phoenix/rust/src-tauri/target/release/bundle/nsis/
```

### Si el empaquetado se queja de los iconos

Genera el set completo desde un PNG grande (lo tienes en el repo):

```powershell
cd phoenix/rust/src-tauri
cargo tauri icon ..\..\..\assets\diavlocord-512.png
```

## Qué toca afinar después (hoja de ruta beta)

- **Voz RAW / plugins**: para recuperarla habría que cargar Shelter o Vencord-web dentro
  del WebView (inyectar su bundle en `initialization_script`, igual que la capa DiavloCord).
- **Marca de ventana**: el título ya es "DiavloCord Phoenix"; el logo de la barra lo pone
  la capa inyectada cuando Discord web muestra su wordmark.
- **Pantalla compartir / overlay**: el WebView2 no trae todo lo del cliente nativo; es la
  limitación conocida de los clientes web.

Proyecto de referencia del mismo enfoque (Rust + WebView + plugins), por si quieres mirar
cómo resuelven lo de los plugins: **Dorion** (open source).

## Consumo: la verdad (y qué se ha afinado)

"Es Rust, debería gastar menos" — en parte sí, en parte no:

- **Disco y RAM: sí baja.** No empaqueta Chromium (usa el WebView2 del sistema) → el binario
  pesa pocos MB, y suele usar menos RAM y menos procesos que Electron.
- **CPU de la interfaz: la manda WebView2 (Chromium), no el Rust.** Pintar la UI animada de
  Discord cuesta casi lo mismo que en cualquier cliente Chromium. El Rust no abarata ese pintado.

Palancas reales que ya trae este cliente para bajar/aplanar la CPU:

- **"Bajo consumo" ENCENDIDO por defecto** (recorta animaciones/transiciones). Es lo que más
  aplana la CPU en reposo. Se puede apagar en el panel ⚙️ (abajo-izquierda).
- **Vigilante del DOM optimizado**: no hace trabajo caro con cada mensaje (antes causaba picos).
- **Flags de WebView2**: `--enable-low-end-device-mode` y desactivar Translate/MediaRouter.

### Medir de verdad (reposo, con el canal quieto)

```powershell
Get-Process msedgewebview2 -ErrorAction SilentlyContinue |
  Measure-Object WorkingSet64 -Sum |
  % { "RAM WebView2: {0} MB" -f [math]::round($_.Sum/1MB) }
```
Para CPU, mira el proceso **msedgewebview2** en el Administrador de tareas con la ventana
quieta (sin GIFs ni escribir). Si sube sin parar en reposo, dímelo con el número y seguimos.

## Plugins (Shelter)

El Phoenix de Rust ahora inyecta **[Shelter](https://github.com/uwu/shelter)** (de uwu), un
cargador de plugins ligero pensado para clientes de Discord a medida como este. Un WebView
no trae Vencord/Equicord; Shelter le da **sistema de plugins + ajustes** dentro del Phoenix.

- El bundle oficial (`shelter.js`) va embebido en `resources/` e inyectado al arrancar.
- Tras recompilar, en Discord debería aparecer la sección de **Shelter** en Ajustes.
- **Honesto:** su catálogo de plugins es **más pequeño** que el de Vencord/Equicord. Y cargar
  plugins externos por URL puede chocar con la CSP de Discord en un WebView; si algún plugin
  no carga, dímelo y le añadimos el relajado de CSP (cambio más grande en el lado Rust).
- No embarca ningún plugin: tú eliges cuáles añadir desde su panel.

Si quieres el ecosistema de plugins completo (Equicord) y el selector de pantalla bonito de
Discord, ésos van en el **DiavloCord normal** (Electron), no en el Phoenix.

## Auto-update de los mods (como Discord)

Al arrancar, el Phoenix baja la última versión del **tema y el EQ** (`diavlocord-ui.js` y
`diavlocord-eq.js`) desde este repo (rama `main`). Si lo consigue, la usa; si no hay internet
o falla, usa la que viene embebida. Así, cuando haces **push al repo**, a todos se les
actualiza en el **siguiente arranque**, sin recompilar ni reinstalar.

- Solo se auto-actualizan los **mods** (tema/EQ). El **binario** del Phoenix (código Rust) y
  Shelter siguen siendo lo que compilaste; para cambios de esos sí hay que recompilar.
- Corre en Rust (sin CSP), con límite de 5 s y reserva a lo embebido: nunca cuelga el arranque.
- Confía en tu repo: ejecuta el JS que haya en `main`. Si alguien tuviera acceso a tu repo,
  podría cambiar ese JS. Mantén la cuenta segura (2FA).
