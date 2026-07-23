# ARHIAX Super Cerebro — cascarón de Obsidian

Plugin de Obsidian que **pinta** el gobierno deóntico del **ARHIAX Brain**. Obsidian es
la Capa 1 commodity (grafo, backlinks, editor, temas); ARHIAX Brain son las Capas 2–4,
el foso (gate deóntico, medida de la ausencia, ledger de evidencia).

## Principio innegociable

**El plugin no decide nada.** Envía una entrada al *sidecar* ARHIAX (un proceso local
que corre el gate OPA/Rego determinista del Brain) y pinta el desenlace que recibe.
No hay umbrales, ni precedencia, ni "qué falta" en este código. La precedencia de los
seis desenlaces vive en `policy/ecl-co-br/decision.rego`, única fuente de verdad.

- **R1** — la decisión es del gate determinista, jamás del plugin.
- **R3** — se pinta la medida de la ausencia («falta X% ± Y%»), nunca su contenido.
- **R4** — no se reimplementa la precedencia de los desenlaces.

## Arquitectura de dos repos (decisión de marca)

- **`Arhiax_Brain`** (privado) — el foso: paquetes Python + bundle OPA. No se distribuye.
- **`arhiax-obsidian`** (este repo, público, **0BSD**) — el cascarón. Puede ser abierto
  *precisamente porque no decide*: copiarlo no da el foso, solo la interfaz.

El puente entre ambos es el **sidecar HTTP local** (`127.0.0.1` + token), que envuelve
`arhiax_atk.run_preflight()`/`evaluate()` sin añadir lógica.

> Nota de marca/licencia: Obsidian es software **propietario**. Este plugin personaliza
> la instalación del usuario (términos, íconos del workspace, tema, paneles propios).
> **No** se rebrandeas ni redistribuye el binario de Obsidian.

## Estado

**v0.1.0.** Puente de punta a punta funcionando contra el sidecar real: comando,
ribbon, barra de estado clickeable, menú contextual sobre notas, insignia de
estampado real en el cuerpo de la nota (no un placeholder), y chequeo de salud
del sidecar al abrir Obsidian. **Pendiente (WS-6):** derivar las dos capturas de
cobertura del contenido real de la nota vía la ingesta del Brain — hoy el input
enviado al gate es de forma fija, para ejercitar el puente; el gate sigue siendo
quien decide.

## Instalación para uso (no-dev)

1. Arranca el sidecar (una vez, en una terminal — ver `sidecar/README.md` para
   detalle):
   ```bash
   export ARHIAX_BRAIN_PATH="/ruta/al/checkout/de/Arhiax_Brain"
   python sidecar/server.py
   ```
   Copia el token que imprime en consola (o fija el tuyo con
   `ARHIAX_SIDECAR_TOKEN` antes de arrancar).
2. En Obsidian: **Ajustes → Community plugins**, confirma que "ARHIAX Super
   Cerebro" aparece habilitado. Si no, actívalo ahí.
3. Abre **Ajustes → ARHIAX Super Cerebro** y pega el token del paso 1 (la URL
   por defecto `http://127.0.0.1:8789` ya coincide con el puerto del sidecar).
   Pulsa "Probar conexión con el sidecar" para confirmar.
4. Abre cualquier nota y usa cualquiera de estas tres formas de evaluarla:
   - Ícono de la marca ARHIAX en la barra lateral izquierda (ribbon).
   - Paleta de comandos (`Ctrl/Cmd+P`) → "ARHIAX: Evaluar cobertura de la nota
     activa".
   - Clic derecho sobre la nota (en el explorador de archivos) → "ARHIAX:
     Evaluar esta nota".
5. El desenlace aparece como Notice y en la barra de estado (abajo), coloreado
   por tono. Si activas "Estampar insignia al renderizar" en Ajustes, además
   queda pintada una insignia al inicio de la nota en modo lectura — se borra
   sola si editas la nota después, para no mostrar nunca un desenlace obsoleto.

Si el sidecar no está corriendo, un aviso aparece solo una vez al abrir el
vault (configurable en Ajustes → "Verificar sidecar al iniciar Obsidian").

## Desarrollo

```bash
npm install
npm run dev      # esbuild en watch → main.js
npm run build    # tsc -noEmit + esbuild production → main.js listo para distribuir
```

Para probar en Obsidian: copiar `manifest.json`, `main.js` y `styles.css` en
`<vault>/.obsidian/plugins/arhiax-superbrain/` y activar el plugin (o habilitar
su id en `.obsidian/community-plugins.json`).

## Comandos

- **ARHIAX: Evaluar cobertura de la nota activa** — envía al gate y pinta el desenlace.
- **ARHIAX: Probar conexión con el sidecar** — verifica el puente.
- **ARHIAX: Evaluar esta nota** (menú contextual, clic derecho sobre el archivo) —
  igual que el comando anterior, sin necesidad de tener la nota abierta.
