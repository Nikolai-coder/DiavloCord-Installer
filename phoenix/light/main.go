// DiavloCord Phoenix (base ligera) — instalador.
//
// Monta una base de Discord MÁS LIGERA que el cliente oficial: descarga e instala
// Vesktop (cliente de Discord ligero, open source, del equipo de Vencord/Equicord,
// que usa mucha menos RAM y disco) y le deja puesto el tema chill de DiavloCord.
//
// NO incluye Discord oficial, ni lightcord.dll, ni ninguna clave. Vesktop es gratis
// y libre. El tema se activa con un clic dentro de Vesktop (Ajustes → Temas).
//
// Consola limpia y pasos claros a propósito: en una beta prefiero fiabilidad a
// adornos. Es lo honesto para que no haya fallos.
package main

import (
	"embed"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

//go:embed assets
var assets embed.FS

const vesktopAPI = "https://api.github.com/repos/Vencord/Vesktop/releases/latest"

type ghAsset struct {
	Name string `json:"name"`
	URL  string `json:"browser_download_url"`
	Size int64  `json:"size"`
}
type ghRelease struct {
	TagName string    `json:"tag_name"`
	Assets  []ghAsset `json:"assets"`
}

// pickSetup elige el .exe de instalación de Windows entre los assets de la release.
// Prefiere el que contiene "setup" y termina en .exe; nunca .blockmap. Sin coincidencia -> "".
func pickSetup(assetsList []ghAsset) ghAsset {
	reSetup := regexp.MustCompile(`(?i)setup.*\.exe$`)
	for _, a := range assetsList {
		if strings.Contains(strings.ToLower(a.Name), ".blockmap") {
			continue
		}
		if reSetup.MatchString(a.Name) {
			return a
		}
	}
	// Reserva: cualquier .exe que no sea blockmap.
	for _, a := range assetsList {
		n := strings.ToLower(a.Name)
		if strings.HasSuffix(n, ".exe") && !strings.Contains(n, ".blockmap") {
			return a
		}
	}
	return ghAsset{}
}

func latestVesktop() (ghRelease, error) {
	var rel ghRelease
	req, err := http.NewRequest("GET", vesktopAPI, nil)
	if err != nil {
		return rel, err
	}
	req.Header.Set("User-Agent", "DiavloCord-Phoenix-Installer")
	req.Header.Set("Accept", "application/vnd.github+json")
	client := &http.Client{Timeout: 60 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return rel, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return rel, fmt.Errorf("GitHub respondió %d", resp.StatusCode)
	}
	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return rel, err
	}
	err = json.Unmarshal(body, &rel)
	return rel, err
}

func download(url, dest string) error {
	req, err := http.NewRequest("GET", url, nil)
	if err != nil {
		return err
	}
	req.Header.Set("User-Agent", "DiavloCord-Phoenix-Installer")
	client := &http.Client{Timeout: 10 * time.Minute}
	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return fmt.Errorf("descarga devolvió %d", resp.StatusCode)
	}
	f, err := os.Create(dest)
	if err != nil {
		return err
	}
	defer f.Close()
	_, err = io.Copy(f, resp.Body)
	return err
}

// writeTheme deja el tema DiavloCord en la carpeta de temas de Vesktop.
// Devuelve la ruta escrita. appdata = %APPDATA% (se pasa para poder probarlo).
func writeTheme(appdata string) (string, error) {
	themeDir := filepath.Join(appdata, "vesktop", "themes")
	if err := os.MkdirAll(themeDir, 0o755); err != nil {
		return "", err
	}
	data, err := assets.ReadFile("assets/DiavloCord-Chill.theme.css")
	if err != nil {
		return "", err
	}
	dest := filepath.Join(themeDir, "DiavloCord-Chill.theme.css")
	if err := os.WriteFile(dest, data, 0o644); err != nil {
		return "", err
	}
	return dest, nil
}

// ---- consola con un poco de color (ANSI; Windows 10+ lo entiende) ----
const (
	cReset = "\x1b[0m"
	cRed   = "\x1b[38;5;203m"
	cDim   = "\x1b[38;5;245m"
	cGreen = "\x1b[38;5;114m"
	cBold  = "\x1b[1m"
)

func banner() {
	fmt.Println()
	fmt.Println(cRed + cBold + "  DiavloCord " + cReset + cBold + "Phoenix" + cReset + cDim + "  ·  base ligera (beta)" + cReset)
	fmt.Println(cDim + "  Discord ligero (Vesktop) + tema chill DiavloCord · menos RAM y disco" + cReset)
	fmt.Println()
}
func step(n int, s string)  { fmt.Printf("%s  [%d/4]%s %s\n", cRed, n, cReset, s) }
func okln(s string)         { fmt.Println(cGreen + "      ✓ " + cReset + s) }
func fail(s string, e error) {
	fmt.Println(cRed + "      ✗ " + s + cReset)
	if e != nil {
		fmt.Println(cDim + "        " + e.Error() + cReset)
	}
}
func pause() {
	fmt.Println()
	fmt.Print(cDim + "  Pulsa Enter para cerrar..." + cReset)
	fmt.Scanln()
}

func main() {
	if len(os.Args) > 1 && os.Args[1] == "--selftest" {
		selftest()
		return
	}

	banner()

	appdata := os.Getenv("APPDATA")
	if appdata == "" {
		fail("No encuentro %APPDATA% (¿esto es Windows?)", nil)
		pause()
		return
	}

	// 1) Buscar la última versión de Vesktop
	step(1, "Buscando la última versión de Vesktop...")
	rel, err := latestVesktop()
	if err != nil {
		fail("No pude consultar la última versión. ¿Tienes internet?", err)
		pause()
		return
	}
	asset := pickSetup(rel.Assets)
	if asset.URL == "" {
		fail("No encontré el instalador de Windows en la release "+rel.TagName, nil)
		pause()
		return
	}
	okln("Vesktop " + rel.TagName + "  (" + asset.Name + ")")

	// 2) Descargar
	step(2, "Descargando Vesktop...")
	tmp := filepath.Join(os.TempDir(), "VesktopSetup-DiavloCord.exe")
	if err := download(asset.URL, tmp); err != nil {
		fail("Falló la descarga.", err)
		pause()
		return
	}
	okln("Descargado en " + tmp)

	// 3) Instalar en silencio
	step(3, "Instalando Vesktop (silencioso)...")
	cmd := exec.Command(tmp, "/S")
	if err := cmd.Run(); err != nil {
		fail("El instalador de Vesktop devolvió un error. Puedes abrir el .exe a mano:", err)
		fmt.Println(cDim + "        " + tmp + cReset)
	} else {
		okln("Vesktop instalado")
	}

	// 4) Dejar puesto el tema DiavloCord
	step(4, "Dejando el tema DiavloCord Chill...")
	dest, err := writeTheme(appdata)
	if err != nil {
		fail("No pude escribir el tema (lo tienes también junto a este instalador).", err)
	} else {
		okln("Tema en " + dest)
	}

	fmt.Println()
	fmt.Println(cGreen + cBold + "  Listo." + cReset + " Abre Vesktop y:")
	fmt.Println(cDim + "   • Ajustes → Temas → activa " + cReset + "DiavloCord Chill")
	fmt.Println(cDim + "   • Si no aparece: Ajustes → Temas → \"Abrir carpeta de temas\" y arrastra el .css" + cReset)
	fmt.Println()
	fmt.Println(cDim + "  Nota beta: esta versión ligera trae el TEMA. La voz HD estéreo y RAW van en" + cReset)
	fmt.Println(cDim + "  el instalador normal de DiavloCord (y en el scaffold Rust/Tauri)." + cReset)
	pause()
}
