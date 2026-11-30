# EQ de DiavloCord + cómo usar VSTs de verdad

## EQ integrado (tecla F4)

DiavloCord trae un **ecualizador paramétrico + compresor** propios, hechos con Web Audio,
metidos en la cadena del micro **antes** de que salga a Discord. Se abre con **F4**.

- **Opcional y apagado por defecto.** Si algo falla, usa el micro crudo: la voz no se rompe.
- **Actívalo ANTES de entrar a la llamada** (toma el micro cuando Discord lo pide). Si ya
  estás en llamada, sal y entra.
- **Curva arrastrable** estilo Pro-Q: arrastra los puntos (grave↔agudo = X, ±dB = Y), rueda
  del ratón sobre un punto = Q (ancho).
- **Presets por micro:** RØDE NT1, NT2-A, PodMic.
- **Presets por voz:** grave, media, aguda.
- **Especiales:** "Micro malo → limpio" y "Manley (inspirado)".
- **Compresor** (fuerza 0–100) y **ganancia de salida** (dB).

Consumo: unos pocos filtros + un compresor = CPU casi nula.

### Honestidad

- **No carga VSTs.** Un VST (FabFilter Pro-Q 4, etc.) es un plugin **nativo**; ni Discord
  web, ni Electron, ni un WebView pueden cargarlo. El EQ de F4 es propio, no un host de VST.
- **"Micro malo → Manley" no es literal.** EQ + compresión + de-ess + realce dejan un micro
  barato **limpio y con cuerpo**, pero no lo convierten en un Manley de verdad.

## Usar VSTs de verdad (FabFilter, etc.) — ruta externa

Esto es lo que hacen los que meten VSTs en llamadas. No es dentro de DiavloCord; es antes,
en Windows:

1. **Cable virtual + mezclador:** instala **VoiceMeeter** (Banana o Potato) — crea entradas y
   salidas de audio virtuales.
2. **Host de VST:** abre tus VSTs en un host. Gratis: **Element** o **Carla**. O tu DAW
   (Ableton, que ya tienes). Pones ahí FabFilter Pro-Q 4, tu compresor, etc.
3. **Enrutado:**
   - Micro físico → entrada del host de VST (o de VoiceMeeter).
   - Salida del host (ya con los VSTs aplicados) → una salida virtual de VoiceMeeter
     (p. ej. "VoiceMeeter Aux Input").
4. **En DiavloCord/Discord:** Ajustes → Voz y vídeo → **Dispositivo de entrada** = la salida
   virtual de VoiceMeeter (p. ej. "VoiceMeeter Aux Output").

Así Discord recibe el micro **ya procesado por tus VSTs reales**. Añade algo de latencia y
consume más CPU que el EQ integrado, pero es la única forma de usar VSTs nativos.

> Consejo: si solo quieres que suene bien con bajo consumo, el EQ de **F4** te vale para el
> día a día. La ruta de VSTs déjala para cuando grabes o quieras el sonido tope.
