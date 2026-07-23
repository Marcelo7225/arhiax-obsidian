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

**Scaffold (v0.0.1).** Estructura completa y cliente tipado contra el contrato real
(`ATKInput` → `ATKDecision`). **Pendiente:** `npm install`, build con esbuild, y el
sidecar en el otro extremo. La ingesta nota → dos capturas de cobertura es WS-6.

## Desarrollo

```bash
npm install
npm run dev      # esbuild en watch → main.js
```

Para probar en Obsidian: copiar/enlazar `manifest.json`, `main.js` y `styles.css` en
`<vault>/.obsidian/plugins/arhiax-superbrain/` y activar el plugin. Configurar la URL y
el token del sidecar en Ajustes.

## Comandos

- **ARHIAX: Evaluar cobertura de la nota activa** — envía al gate y pinta el desenlace.
- **ARHIAX: Probar conexión con el sidecar** — verifica el puente.
