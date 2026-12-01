<div align="center">

<img src="assets/hero.png" alt="DiavloCord" width="680">

<br>

**Un Discord más ligero, con onda y voz más limpia.**
_A lighter Discord with chill vibes and cleaner voice._

<br>

[![Windows](https://img.shields.io/badge/Windows-10%20%7C%2011-0e0e12?style=for-the-badge&logo=windows&logoColor=e8384f)](#)
[![Equicord](https://img.shields.io/badge/based%20on-Equicord-e8384f?style=for-the-badge)](https://github.com/Equicord/Equicord)
[![Free](https://img.shields.io/badge/gratis-sin%20keys-67e29a?style=for-the-badge)](#)
[![Licencia](https://img.shields.io/badge/licencia-MIT-9a8f88?style=for-the-badge)](LICENSE)

### [ Español ](#español) · [ English ](#english)

</div>

<br>

<div align="center">
<img src="assets/launcher-preview.png" alt="DiavloCord installer" width="520">
</div>

<br>

---

## Español

**DiavloCord** instala sobre tu Discord un tema chill, voz más limpia y un modo que gasta menos
memoria. Es **gratis, sin cuentas y sin claves**. Por dentro usa [Equicord](https://github.com/Equicord/Equicord)
(software libre). No es un Discord pirata: es tu Discord de siempre, con mejoras.

> No incluye ningún panel de pago ni licencia. Cada quien usa su propio Discord.

### ✨ Qué trae

| | |
|---|---|
| 🪶 **Menos consumo** | Tres modos (`ligero` / `ultra` / `normal`) que ajustan los interruptores de Chromium. El modo `ultra` llega a gastar bastante menos RAM. |
| 🎙️ **Voz RAW** | Perfil Estudio de Discord, sin supresión de ruido, sin ganancia automática y sin el procesado de Windows: tu micro tal cual. |
| 🎧 **Voz HD estéreo** | Fuerza el códec Opus a estéreo, 48 kHz y máxima tasa de bits (510 kbps) en la negociación WebRTC. Con un indicador que confirma que salió en estéreo. |
| 🌙 **Tema Chill** | Negro suave con acento carmesí. Solo cambia colores: no gasta más. |
| 💾 **Liberar memoria al minimizar** | Vacía las cachés de la página al minuto de dejarlo en segundo plano. |
| 🦇 **Marca DiavloCord** | Icono y nombre propios en la ventana, la bandeja y los ajustes. |

### 📥 Instalar (un clic)

1. Cierra Discord del todo (icono de la bandeja → **Salir**).
2. Descarga **`DiavloCord-Installer.exe`**: [descarga directa](https://github.com/Nikolai-coder/DiavloCord-Installer/raw/main/dist/DiavloCord-Installer.exe) (siempre la última) o de [Releases](../../releases).
3. Si Windows avisa («Windows protegió tu PC»), pulsa **Más información → Ejecutar de todas formas**.
   (Es porque el `.exe` no está firmado, no porque tenga nada raro.)
4. Pulsa **Instalar DiavloCord** y espera a «DiavloCord instalado».
   Si no tienes Discord, el instalador lo descarga solo.
5. Abre **DiavloCord** desde el acceso directo nuevo.

El instalador también tiene **Reparar** (si Discord se actualiza y se pierde el mod) y
**Desinstalar** (deja tu Discord exactamente como estaba).

### ⚙️ Modos de consumo

Edita `diavlocord-modo.txt` (en la carpeta de Discord) y escribe una palabra:

- **`ligero`** — por defecto, equilibrado.
- **`ultra`** — menos memoria; en equipos muy flojos puede verse un pelín menos fino.
- **`normal`** — como el Discord de siempre, sin ahorro.

Reinicia DiavloCord para aplicarlo.

### 🔥 DiavloCord Phoenix (beta)

Para gastar **aún menos** que Electron. Son variantes experimentales en la carpeta
[`phoenix/`](phoenix/), aparte del instalador normal:

- **`phoenix/light`** — base **Vesktop** (cliente de Discord ligero y libre) + el tema
  chill de DiavloCord. Mucha **menos RAM y disco** que el Discord oficial. Instalador:
  `DiavloCord-Phoenix-Installer.exe` (descarga Vesktop y deja el tema puesto). Esta
  variante trae el **tema**; la voz HD estéreo y RAW siguen en el instalador normal.
- **`phoenix/rust`** — el de verdad *"de Electron a Rust"*: proyecto **Tauri 2** que usa
  el **WebView del sistema** (sin empaquetar Chromium), con la capa DiavloCord inyectada
  (tema + voz HD estéreo). Se compila en tu PC con `cargo tauri build`
  (ver [`phoenix/rust/README.md`](phoenix/rust/README.md)). **Experimental**: sin probar
  todavía, la voz puede variar, y no se promete "0 fallos" hasta ejecutarlo.

> No se puede convertir el Discord oficial en Rust (es cerrado). Phoenix cambia la **base**
> por una más ligera; no es el mismo Discord con otro motor.

### ⚠️ Aviso

Discord no permite oficialmente los clientes modificados. Es muy común y poca gente tiene
problemas, pero lo usas **bajo tu responsabilidad**. No pongas capturas con DiavloCord visible
en servidores donde te puedan sancionar por usar mods.

### 🛠️ Compilar desde el código

```bash
cd installer
# icono y archivos van embebidos en el .exe
GOOS=windows GOARCH=amd64 go build -ldflags "-H=windowsgui -s -w" -o DiavloCord-Installer.exe .
# prueba del núcleo (instalar/reparar/desinstalar) sin tocar nada real:
go run . --selftest
```

---

## English

**DiavloCord** installs a chill theme, cleaner voice and a lighter memory mode on top of your
Discord. It's **free, no accounts, no keys**. Under the hood it uses
[Equicord](https://github.com/Equicord/Equicord) (open source). It's not a pirated Discord —
it's your own Discord, with upgrades.

> It bundles no paid panel and no license. Everyone uses their own Discord.

### ✨ Features

| | |
|---|---|
| 🪶 **Lower usage** | Three modes (`ligero`/light, `ultra`, `normal`) tuning Chromium flags. `ultra` can cut RAM noticeably. |
| 🎙️ **RAW voice** | Discord's Studio input profile, no noise suppression, no auto gain, no Windows processing — your mic as-is. |
| 🎧 **HD stereo voice** | Forces the Opus codec to stereo, 48 kHz and max bitrate (510 kbps) in the WebRTC negotiation, with an on-screen indicator that confirms stereo went out. |
| 🌙 **Chill theme** | Soft black with a crimson accent. Colors only — no extra cost. |
| 💾 **Free memory on minimize** | Clears the page caches a minute after it goes to the background. |
| 🦇 **DiavloCord brand** | Its own icon and name in the window, tray and settings. |

### 📥 Install (one click)

1. Fully close Discord (tray icon → **Quit**).
2. Download **`DiavloCord-Installer.exe`**: [direct download](https://github.com/Nikolai-coder/DiavloCord-Installer/raw/main/dist/DiavloCord-Installer.exe) (always latest) or from [Releases](../../releases).
3. If Windows warns ("Windows protected your PC"), click **More info → Run anyway**
   (it's just because the `.exe` isn't code-signed).
4. Click **Install DiavloCord** and wait for "DiavloCord installed".
   No Discord? The installer downloads it for you.
5. Open **DiavloCord** from the new shortcut.

The installer also has **Repair** (if a Discord update wipes the mod) and **Uninstall**
(leaves your Discord exactly as it was).

### ⚙️ Usage modes

Edit `diavlocord-modo.txt` (in the Discord folder) with one word:

- **`ligero`** — default, balanced.
- **`ultra`** — least memory; may look slightly less crisp on very weak PCs.
- **`normal`** — vanilla Discord, no savings.

Restart DiavloCord to apply.

### 🔥 DiavloCord Phoenix (beta)

To use **even less** than Electron. Experimental variants in the [`phoenix/`](phoenix/)
folder, separate from the normal installer:

- **`phoenix/light`** — **Vesktop** base (a light, free Discord client) + the DiavloCord
  chill theme. Far **less RAM and disk** than official Discord. Installer:
  `DiavloCord-Phoenix-Installer.exe` (downloads Vesktop and drops the theme in). This
  variant ships the **theme**; HD stereo and RAW voice stay in the normal installer.
- **`phoenix/rust`** — the real *"Electron to Rust"*: a **Tauri 2** project using the
  **system WebView** (no bundled Chromium), with the DiavloCord layer injected (theme +
  HD stereo voice). You build it on your PC with `cargo tauri build`
  (see [`phoenix/rust/README.md`](phoenix/rust/README.md)). **Experimental**: untested so
  far, voice may differ, and no "zero bugs" promise until it's actually run.

> You can't turn official Discord into Rust (it's closed-source). Phoenix swaps the **base**
> for a lighter one; it isn't the same Discord with a different engine.

### ⚠️ Notice

Discord does not officially allow modified clients. It's very common and rarely an issue, but
you use it **at your own risk**. Don't post screenshots with DiavloCord visible in servers
where client mods could get you sanctioned.

### 🛠️ Build from source

```bash
cd installer
GOOS=windows GOARCH=amd64 go build -ldflags "-H=windowsgui -s -w" -o DiavloCord-Installer.exe .
go run . --selftest   # tests the install/repair/uninstall core, touching nothing real
```

---

<div align="center">

Hecho con cariño por **Diavlo** · Based on [Equicord](https://github.com/Equicord/Equicord) &
[Vencord](https://github.com/Vendicated/Vencord) · Código propio bajo [MIT](LICENSE) (Equicord/Vencord, GPL-3.0)

<img src="assets/icon-256.png" alt="DiavloCord" width="80">

</div>
