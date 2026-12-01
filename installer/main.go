// DiavloCord installer (para amigos). Go stdlib, sin dependencias.
// Sin argumentos -> abre la ventana chill (WPF por PowerShell) que llama a este mismo .exe.
// --install / --repair / --uninstall -> hace el trabajo e imprime el progreso por stdout.
// No incluye lightcord.dll ni ninguna licencia: Discord y Equicord son gratis/libres.
package main

import (
	"embed"
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"sort"
	"strings"
	"time"
)

//go:embed assets
var assets embed.FS

const equicordURL = "https://github.com/Equicord/Equicord/releases/latest/download/desktop.asar"
const discordSetupURL = "https://discord.com/api/downloads/distributions/app/installers/latest?channel=stable&platform=win&arch=x64"
const vesktopAPI = "https://api.github.com/repos/Vencord/Vesktop/releases/latest"

// Tema como "online theme": Vesktop/Vencord lo baja del repo en cada arranque, así el
// Phoenix ligero (Vesktop) también recibe los updates del tema al reabrir.
const vesktopThemeURL = "https://raw.githubusercontent.com/Nikolai-coder/DiavloCord-Installer/main/installer/assets/DiavloCord-Chill.theme.css"

func step(s string)     { fmt.Println("STEP:" + s) }
func progress(s string) { fmt.Println("PROGRESS:" + s) }
func done(s string)     { fmt.Println("DONE:" + s) }
func fail(s string)     { fmt.Println("ERROR:" + s); os.Exit(1) }

func main() {
	mode := ""
	if len(os.Args) > 1 {
		mode = os.Args[1]
	}
	switch mode {
	case "--install":
		runInstall(false)
	case "--install-phoenix":
		runInstallPhoenix()
	case "--repair":
		runInstall(true)
	case "--uninstall":
		runUninstall()
	case "--selftest":
		selftest()
	default:
		launchGUI()
	}
}

// ---------- localizar Discord ----------

// discordResources devuelve la carpeta resources de la version mas nueva de Discord instalada,
// o "" si no hay. base es %LOCALAPPDATA% (o el que se pase en pruebas).
func discordResources(base string) string {
	root := filepath.Join(base, "Discord")
	entries, err := os.ReadDir(root)
	if err != nil {
		return ""
	}
	type av struct {
		path string
		ver  string
	}
	var apps []av
	for _, e := range entries {
		if e.IsDir() && strings.HasPrefix(e.Name(), "app-") {
			res := filepath.Join(root, e.Name(), "resources")
			if st, err := os.Stat(res); err == nil && st.IsDir() {
				apps = append(apps, av{res, e.Name()})
			}
		}
	}
	if len(apps) == 0 {
		return ""
	}
	sort.Slice(apps, func(i, j int) bool { return apps[i].ver < apps[j].ver })
	return apps[len(apps)-1].path // la version mas alta
}

func localAppData() string {
	if v := os.Getenv("LOCALAPPDATA"); v != "" {
		return v
	}
	return filepath.Join(os.Getenv("USERPROFILE"), "AppData", "Local")
}

// ---------- parche (nucleo, probado en Linux) ----------

type patchOpts struct {
	resources   string
	skipEquicord bool // en pruebas, no descargar
	equicordSrc string // en pruebas, copiar este archivo como desktop.asar
}

// patch deja resources/ con: _app.asar (original renombrado), app/ (nuestro), equicord descargado.
func patch(o patchOpts) error {
	res := o.resources
	appAsar := filepath.Join(res, "app.asar")
	underscore := filepath.Join(res, "_app.asar")
	appDir := filepath.Join(res, "app")

	// 1) proteger el original: si existe app.asar y no _app.asar, renombrar.
	_, hasAsar := os.Stat(appAsar)
	_, hasUnder := os.Stat(underscore)
	if hasUnder != nil { // no existe _app.asar todavia
		if hasAsar == nil {
			step("Guardando el Discord original")
			if err := os.Rename(appAsar, underscore); err != nil {
				return fmt.Errorf("no pude renombrar app.asar: %w", err)
			}
		} else {
			return fmt.Errorf("no encuentro app.asar ni _app.asar en %s (¿Discord corrupto?)", res)
		}
	} else {
		step("Ya estaba protegido el Discord original")
	}

	// 2) escribir nuestra carpeta app/ (sobrescribe en reparacion).
	step("Instalando los archivos de DiavloCord")
	if err := os.RemoveAll(appDir); err != nil {
		return err
	}
	if err := writeEmbeddedApp(appDir); err != nil {
		return err
	}

	// 3) Equicord.
	eqDir := filepath.Join(appDir, "diavlocord", "equicord")
	if err := os.MkdirAll(eqDir, 0o755); err != nil {
		return err
	}
	dest := filepath.Join(eqDir, "desktop.asar")
	if o.equicordSrc != "" {
		step("Copiando Equicord (modo prueba)")
		if err := copyFile(o.equicordSrc, dest); err != nil {
			return err
		}
	} else if !o.skipEquicord {
		step("Descargando Equicord (gratis)")
		if err := download(equicordURL, dest, 500000); err != nil {
			return fmt.Errorf("no pude descargar Equicord: %w", err)
		}
	}

	// 4) modo por defecto.
	modeFile := filepath.Join(filepath.Dir(res), "diavlocord-modo.txt") // junto al Discord.exe (app-x.y.z\)
	if _, err := os.Stat(modeFile); err != nil {
		_ = os.WriteFile(modeFile, []byte("ligero\r\n"), 0o644)
	}
	return nil
}

func unpatch(res string) error {
	appDir := filepath.Join(res, "app")
	appAsar := filepath.Join(res, "app.asar")
	underscore := filepath.Join(res, "_app.asar")
	step("Quitando los archivos de DiavloCord")
	_ = os.RemoveAll(appDir)
	if _, err := os.Stat(underscore); err == nil {
		if _, err2 := os.Stat(appAsar); err2 != nil {
			step("Devolviendo el Discord original")
			if err := os.Rename(underscore, appAsar); err != nil {
				return err
			}
		}
	}
	_ = os.Remove(filepath.Join(filepath.Dir(res), "diavlocord-modo.txt"))
	return nil
}

// writeEmbeddedApp vuelca assets/app/* en destino (destino = ...\resources\app).
func writeEmbeddedApp(appDir string) error {
	return fs.WalkDir(assets, "assets/app", func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		rel, _ := filepath.Rel("assets/app", p)
		target := filepath.Join(appDir, filepath.FromSlash(rel))
		if d.IsDir() {
			return os.MkdirAll(target, 0o755)
		}
		data, err := assets.ReadFile(p)
		if err != nil {
			return err
		}
		if err := os.MkdirAll(filepath.Dir(target), 0o755); err != nil {
			return err
		}
		return os.WriteFile(target, data, 0o644)
	})
}

// ---------- utilidades ----------

func copyFile(src, dst string) error {
	in, err := os.Open(src)
	if err != nil {
		return err
	}
	defer in.Close()
	if err := os.MkdirAll(filepath.Dir(dst), 0o755); err != nil {
		return err
	}
	out, err := os.Create(dst)
	if err != nil {
		return err
	}
	defer out.Close()
	_, err = io.Copy(out, in)
	return err
}

func download(url, dst string, minBytes int64) error {
	client := &http.Client{Timeout: 5 * time.Minute}
	req, _ := http.NewRequest("GET", url, nil)
	req.Header.Set("User-Agent", "DiavloCord-Installer")
	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return fmt.Errorf("respuesta %d al bajar %s", resp.StatusCode, url)
	}
	if err := os.MkdirAll(filepath.Dir(dst), 0o755); err != nil {
		return err
	}
	tmp := dst + ".part"
	out, err := os.Create(tmp)
	if err != nil {
		return err
	}
	n, err := io.Copy(out, resp.Body)
	out.Close()
	if err != nil {
		os.Remove(tmp)
		return err
	}
	if n < minBytes {
		os.Remove(tmp)
		return fmt.Errorf("descarga demasiado pequeña (%d bytes)", n)
	}
	return os.Rename(tmp, dst)
}

// ---------- flujos de alto nivel (Windows) ----------

func closeDiscord() {
	if runtime.GOOS != "windows" {
		return
	}
	step("Cerrando Discord")
	_ = exec.Command("taskkill", "/F", "/IM", "Discord.exe").Run()
	time.Sleep(2 * time.Second)
}

func ensureDiscord() string {
	res := discordResources(localAppData())
	if res != "" {
		return res
	}
	step("Discord no está instalado: descargándolo de discord.com")
	setup := filepath.Join(os.TempDir(), "DiscordSetup.exe")
	if err := download(discordSetupURL, setup, 50_000_000); err != nil {
		fail("No pude descargar Discord: " + err.Error())
	}
	step("Instalando Discord (se abrirá solo; espera a que termine)")
	_ = exec.Command(setup, "-s").Run()
	// Discord arranca solo tras instalar; lo cerramos para poder parchear.
	for i := 0; i < 30; i++ {
		time.Sleep(3 * time.Second)
		if r := discordResources(localAppData()); r != "" {
			return r
		}
	}
	return ""
}

// ---------- Phoenix (base ligera: Vesktop) ----------

type ghAsset struct {
	Name string `json:"name"`
	URL  string `json:"browser_download_url"`
}
type ghRelease struct {
	TagName string    `json:"tag_name"`
	Assets  []ghAsset `json:"assets"`
}

// pickVesktopSetup elige el .exe de instalacion de Windows entre los assets.
func pickVesktopSetup(as []ghAsset) ghAsset {
	re := regexp.MustCompile(`(?i)setup.*\.exe$`)
	for _, a := range as {
		if strings.Contains(strings.ToLower(a.Name), ".blockmap") {
			continue
		}
		if re.MatchString(a.Name) {
			return a
		}
	}
	for _, a := range as {
		n := strings.ToLower(a.Name)
		if strings.HasSuffix(n, ".exe") && !strings.Contains(n, ".blockmap") {
			return a
		}
	}
	return ghAsset{}
}

// writePhoenixTheme deja el tema DiavloCord en la carpeta de temas de Vesktop.
func writePhoenixTheme() (string, error) {
	appdata := os.Getenv("APPDATA")
	if appdata == "" {
		return "", fmt.Errorf("no encuentro APPDATA")
	}
	dir := filepath.Join(appdata, "vesktop", "themes")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", err
	}
	data, err := assets.ReadFile("assets/DiavloCord-Chill.theme.css")
	if err != nil {
		return "", err
	}
	dst := filepath.Join(dir, "DiavloCord-Chill.theme.css")
	if err := os.WriteFile(dst, data, 0o644); err != nil {
		return "", err
	}
	return dst, nil
}

// setVesktopOnlineTheme añade el tema DiavloCord como tema ONLINE en los ajustes de
// Vencord dentro de Vesktop. Vencord lo baja del repo en cada arranque => auto-update.
// Conserva el resto de ajustes que ya hubiera.
func setVesktopOnlineTheme() error {
	appdata := os.Getenv("APPDATA")
	if appdata == "" {
		return fmt.Errorf("no encuentro APPDATA")
	}
	dir := filepath.Join(appdata, "vesktop", "settings")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	p := filepath.Join(dir, "settings.json")
	m := map[string]interface{}{}
	if b, err := os.ReadFile(p); err == nil {
		_ = json.Unmarshal(b, &m) // si está corrupto, partimos de vacío
	}
	var links []interface{}
	if v, ok := m["enabledThemeLinks"].([]interface{}); ok {
		links = v
	}
	found := false
	for _, l := range links {
		if s, ok := l.(string); ok && s == vesktopThemeURL {
			found = true
		}
	}
	if !found {
		links = append(links, vesktopThemeURL)
	}
	m["enabledThemeLinks"] = links
	out, err := json.MarshalIndent(m, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(p, out, 0o644)
}

// runInstallPhoenix: monta la base ligera (Vesktop) + tema DiavloCord.
func runInstallPhoenix() {
	if runtime.GOOS != "windows" {
		fail("Phoenix solo para Windows por ahora")
	}
	step("Buscando la ultima version de Vesktop")
	client := &http.Client{Timeout: time.Minute}
	req, _ := http.NewRequest("GET", vesktopAPI, nil)
	req.Header.Set("User-Agent", "DiavloCord-Installer")
	req.Header.Set("Accept", "application/vnd.github+json")
	resp, err := client.Do(req)
	if err != nil {
		fail("No pude consultar Vesktop (internet?): " + err.Error())
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		fail(fmt.Sprintf("GitHub respondio %d", resp.StatusCode))
	}
	body, err := io.ReadAll(resp.Body)
	if err != nil {
		fail("Error leyendo la respuesta: " + err.Error())
	}
	var rel ghRelease
	if err := json.Unmarshal(body, &rel); err != nil {
		fail("Respuesta de GitHub no valida: " + err.Error())
	}
	asset := pickVesktopSetup(rel.Assets)
	if asset.URL == "" {
		fail("No encontre el instalador de Vesktop en " + rel.TagName)
	}
	step("Descargando Vesktop " + rel.TagName)
	tmp := filepath.Join(os.TempDir(), "VesktopSetup-DiavloCord.exe")
	if err := download(asset.URL, tmp, 1000000); err != nil {
		fail("Fallo la descarga de Vesktop: " + err.Error())
	}
	step("Instalando Vesktop (silencioso)")
	_ = exec.Command(tmp, "/S").Run() // NSIS puede devolver codigos raros; seguimos
	step("Poniendo el tema DiavloCord con auto-update")
	_, _ = writePhoenixTheme() // respaldo local (por si quieres activarlo a mano)
	if err := setVesktopOnlineTheme(); err != nil {
		done("Vesktop instalado. Añade el tema ONLINE a mano en Ajustes > Temas: " + vesktopThemeURL)
		return
	}
	done("Listo. Tema DiavloCord puesto como tema ONLINE: se auto-actualiza al reabrir Vesktop. Si no se ve, Ajustes > Temas y activa el online.")
}

func runInstall(repair bool) {
	if runtime.GOOS != "windows" {
		fail("Este instalador se ejecuta en Windows.")
	}
	closeDiscord()
	res := ensureDiscord()
	if res == "" {
		fail("No encuentro la instalación de Discord.")
	}
	progress("Discord: " + res)
	if err := patch(patchOpts{resources: res}); err != nil {
		fail(err.Error())
	}
	step("Creando accesos directos")
	makeShortcuts(res)
	if repair {
		done("DiavloCord reparado. Ábrelo desde el acceso directo DiavloCord.")
	} else {
		done("DiavloCord instalado. Ábrelo desde el acceso directo DiavloCord.")
	}
}

func runUninstall() {
	if runtime.GOOS != "windows" {
		fail("Este instalador se ejecuta en Windows.")
	}
	closeDiscord()
	res := discordResources(localAppData())
	if res == "" {
		done("No había nada que quitar.")
		return
	}
	if err := unpatch(res); err != nil {
		fail(err.Error())
	}
	removeShortcuts()
	done("DiavloCord desinstalado. Discord vuelve a estar como antes.")
}

// makeShortcuts crea accesos directos a Discord.exe con el icono DiavloCord.
func makeShortcuts(res string) {
	if runtime.GOOS != "windows" {
		return
	}
	exe := filepath.Join(filepath.Dir(res), "Discord.exe")
	ico := filepath.Join(res, "app", "diavlocord", "diavlocord.ico")
	desktop := filepath.Join(os.Getenv("USERPROFILE"), "Desktop", "DiavloCord.lnk")
	startMenu := filepath.Join(os.Getenv("APPDATA"), "Microsoft", "Windows", "Start Menu", "Programs", "DiavloCord.lnk")
	for _, lnk := range []string{desktop, startMenu} {
		ps := fmt.Sprintf(`$s=(New-Object -ComObject WScript.Shell).CreateShortcut(%q);$s.TargetPath=%q;$s.IconLocation=%q;$s.WorkingDirectory=%q;$s.Save()`,
			lnk, exe, ico, filepath.Dir(exe))
		_ = exec.Command("powershell", "-NoProfile", "-Command", ps).Run()
	}
}

func removeShortcuts() {
	_ = os.Remove(filepath.Join(os.Getenv("USERPROFILE"), "Desktop", "DiavloCord.lnk"))
	_ = os.Remove(filepath.Join(os.Getenv("APPDATA"), "Microsoft", "Windows", "Start Menu", "Programs", "DiavloCord.lnk"))
}

// ---------- GUI ----------

func launchGUI() {
	if runtime.GOOS != "windows" {
		fmt.Println("DiavloCord installer. Usa --install, --repair o --uninstall (la ventana es solo en Windows).")
		return
	}
	ps1, err := assets.ReadFile("assets/gui.ps1")
	if err != nil {
		// sin GUI, instalar directamente
		runInstall(false)
		return
	}
	tmp := filepath.Join(os.TempDir(), "diavlocord-gui.ps1")
	_ = os.WriteFile(tmp, ps1, 0o644)
	self, _ := os.Executable()
	cmd := exec.Command("powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-STA", "-WindowStyle", "Hidden", "-File", tmp, "-Exe", self)
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	_ = cmd.Run()
}
