package main

import (
	"fmt"
	"os"
	"path/filepath"
)

// selftest prueba el nucleo del parche en una carpeta temporal (sin red, sin Windows).
func selftest() {
	tmp, _ := os.MkdirTemp("", "dvl-selftest-")
	defer os.RemoveAll(tmp)
	base := filepath.Join(tmp, "local")
	res := filepath.Join(base, "Discord", "app-1.0.9256", "resources")
	must(os.MkdirAll(res, 0o755))
	// Discord original simulado + un desktop.asar de Equicord falso
	must(os.WriteFile(filepath.Join(res, "app.asar"), make([]byte, 2_000_000), 0o644))
	fakeEq := filepath.Join(tmp, "fake-equicord.asar")
	must(os.WriteFile(fakeEq, make([]byte, 600_000), 0o644))

	check := func(cond bool, name string) {
		if cond {
			fmt.Println("  ok  " + name)
		} else {
			fmt.Println("  FALLO " + name)
			os.Exit(1)
		}
	}

	// localizar
	found := discordResources(base)
	check(found == res, "localiza resources de la version mas nueva")

	// instalar
	must(patch(patchOpts{resources: res, equicordSrc: fakeEq}))
	check(exists(filepath.Join(res, "_app.asar")), "app.asar -> _app.asar")
	check(!exists(filepath.Join(res, "app.asar")), "ya no queda app.asar")
	check(exists(filepath.Join(res, "app", "index.js")), "app/index.js")
	check(exists(filepath.Join(res, "app", "package.json")), "app/package.json")
	check(exists(filepath.Join(res, "app", "diavlocord", "loader.js")), "loader.js")
	check(exists(filepath.Join(res, "app", "diavlocord", "diavlocord-ui.js")), "diavlocord-ui.js")
	check(exists(filepath.Join(res, "app", "diavlocord", "diavlocord.ico")), "diavlocord.ico")
	check(exists(filepath.Join(res, "app", "diavlocord", "equicord", "desktop.asar")), "equicord/desktop.asar")
	check(exists(filepath.Join(base, "Discord", "app-1.0.9256", "diavlocord-modo.txt")), "diavlocord-modo.txt")
	// index.js debe delegar en el loader
	idx, _ := os.ReadFile(filepath.Join(res, "app", "index.js"))
	check(len(idx) > 0 && contains(idx, "diavlocord/loader.js"), "index.js delega en el loader")

	// reparar (idempotente): no debe romper el _app.asar
	must(patch(patchOpts{resources: res, equicordSrc: fakeEq}))
	check(exists(filepath.Join(res, "_app.asar")), "reparar conserva _app.asar")
	check(!exists(filepath.Join(res, "app.asar")), "reparar no recrea app.asar")

	// desinstalar
	must(unpatch(res))
	check(exists(filepath.Join(res, "app.asar")), "desinstalar devuelve app.asar")
	check(!exists(filepath.Join(res, "_app.asar")), "desinstalar quita _app.asar")
	check(!exists(filepath.Join(res, "app")), "desinstalar quita app/")
	check(!exists(filepath.Join(base, "Discord", "app-1.0.9256", "diavlocord-modo.txt")), "desinstalar quita el modo")

	// Phoenix (base ligera): elegir el .exe de Vesktop y que el tema esté embebido.
	setup := pickVesktopSetup([]ghAsset{
		{Name: "Vesktop-1.5.3-win.zip", URL: "u1"},
		{Name: "Vesktop Setup 1.5.3.exe.blockmap", URL: "u2"},
		{Name: "Vesktop Setup 1.5.3.exe", URL: "u3"},
	})
	check(setup.URL == "u3", "Phoenix: elige el Setup .exe de Vesktop")
	themeData, errT := assets.ReadFile("assets/DiavloCord-Chill.theme.css")
	check(errT == nil && contains(themeData, "@name DiavloCord Chill"), "Phoenix: tema chill embebido")

	// Phoenix auto-update del tema: añade el link online y conserva ajustes previos de Vesktop.
	tmpApp, _ := os.MkdirTemp("", "dvl-vesktop-")
	defer os.RemoveAll(tmpApp)
	os.Setenv("APPDATA", tmpApp)
	_ = os.MkdirAll(filepath.Join(tmpApp, "vesktop", "settings"), 0o755)
	_ = os.WriteFile(filepath.Join(tmpApp, "vesktop", "settings", "settings.json"), []byte(`{"autoUpdate":true}`), 0o644)
	check(setVesktopOnlineTheme() == nil, "Phoenix: fija tema online sin error")
	sb, _ := os.ReadFile(filepath.Join(tmpApp, "vesktop", "settings", "settings.json"))
	check(contains(sb, vesktopThemeURL), "Phoenix: añade el link del tema online (auto-update)")
	check(contains(sb, "autoUpdate"), "Phoenix: conserva ajustes previos de Vesktop")

	fmt.Println("SELFTEST OK")
}

func must(err error) {
	if err != nil {
		fmt.Println("  ERROR:", err)
		os.Exit(1)
	}
}
func exists(p string) bool { _, err := os.Stat(p); return err == nil }
func contains(b []byte, s string) bool {
	return len(b) >= len(s) && indexOf(string(b), s) >= 0
}
func indexOf(h, n string) int {
	for i := 0; i+len(n) <= len(h); i++ {
		if h[i:i+len(n)] == n {
			return i
		}
	}
	return -1
}
