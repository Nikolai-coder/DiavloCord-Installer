package main

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

// selftest prueba lo que NO necesita red ni Windows: elegir el instalador correcto
// entre los assets de una release, y dejar el tema en la carpeta de temas.
func selftest() {
	ok := true
	check := func(name string, cond bool) {
		if cond {
			fmt.Println("  ok  " + name)
		} else {
			fmt.Println("  FALLO  " + name)
			ok = false
		}
	}

	// --- pickSetup ---
	assetsList := []ghAsset{
		{Name: "Vesktop-1.5.3-win.zip", URL: "u1"},
		{Name: "Vesktop Setup 1.5.3.exe.blockmap", URL: "u2"},
		{Name: "Vesktop Setup 1.5.3.exe", URL: "u3"},
		{Name: "latest.yml", URL: "u4"},
	}
	got := pickSetup(assetsList)
	check("pickSetup elige el Setup .exe", got.URL == "u3")

	check("pickSetup ignora el .blockmap", !strings.Contains(got.Name, "blockmap"))

	// Reserva: sin "setup", coge un .exe normal (no blockmap).
	got2 := pickSetup([]ghAsset{
		{Name: "Vesktop-portable-1.5.3.exe", URL: "p1"},
		{Name: "Vesktop-portable-1.5.3.exe.blockmap", URL: "p2"},
	})
	check("pickSetup usa reserva .exe", got2.URL == "p1")

	// Sin ningún .exe -> vacío.
	got3 := pickSetup([]ghAsset{{Name: "Vesktop-1.5.3.AppImage", URL: "a1"}})
	check("pickSetup sin exe devuelve vacío", got3.URL == "")

	// --- writeTheme ---
	tmp, _ := os.MkdirTemp("", "dvl-phoenix-")
	defer os.RemoveAll(tmp)
	dest, err := writeTheme(tmp)
	check("writeTheme sin error", err == nil)
	check("writeTheme ruta correcta", dest == filepath.Join(tmp, "vesktop", "themes", "DiavloCord-Chill.theme.css"))
	data, _ := os.ReadFile(dest)
	check("tema tiene cabecera @name", strings.Contains(string(data), "@name DiavloCord Chill"))
	check("tema tiene el acento carmesí", strings.Contains(string(data), "#e8384f"))

	fmt.Println()
	if ok {
		fmt.Println("SELFTEST OK")
	} else {
		fmt.Println("SELFTEST CON FALLOS")
		os.Exit(1)
	}
}
