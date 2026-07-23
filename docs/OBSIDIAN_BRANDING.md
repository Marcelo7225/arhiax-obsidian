# Inventario de marca — qué de Obsidian se puede vestir de ARHIAX

Obsidian es software **propietario** (freeware con marca registrada). Este documento
traza la frontera exacta entre lo que el plugin/tema ARHIAX puede personalizar
**sin tocar el binario**, y lo que está fuera de alcance por licencia.

**Regla:** todo lo de la columna «Alcanzable» = SÍ vive en `arhiax-obsidian`
(plugin + tema). Todo lo que dice NO se deja intacto — no se edita el `asar` de
Obsidian, no se redistribuye una copia rebrandeada.

| Elemento de UI | ¿Alcanzable por plugin/CSS/tema? | Cómo (API/selector) | Notas |
|---|---|---|---|
| Nombre del plugin en la lista de plugins | **SÍ** | `manifest.json` → `name`, `description`, `author` | Ya hecho: `"ARHIAX Super Cerebro"`. |
| Ícono de ribbon (barra lateral izquierda) | **SÍ** | `Plugin.addRibbonIcon(icon, title, cb)` | Ícono propio vía `addIcon()` (`arhiax-mark`, SVG custom), no Lucide genérico. Reutilizado en status bar y en la insignia estampada. |
| Barra de estado (abajo) | **SÍ** | `Plugin.addStatusBarItem()` | Ya implementado: semáforo de desenlace + «falta X% ± Y%». |
| Paneles laterales propios (vistas) | **SÍ** | `registerView(type, (leaf) => new MyItemView(leaf))` | Patrón de referencia: `obsidian-maps` (vista de Bases). Para el panel de evidencia viva (ledger) — WS-7. |
| Comandos (paleta Ctrl/Cmd+P) | **SÍ** | `Plugin.addCommand({id, name, callback})` | Nombre 100% libre, ej. "ARHIAX: Evaluar cobertura de la nota activa". |
| Ítem de menú contextual (clic derecho sobre archivo) | **SÍ** | `workspace.on("file-menu", (menu, file) => menu.addItem(...))` | Implementado: "ARHIAX: Evaluar esta nota" sobre archivos `.md`. |
| Pestaña de Ajustes del plugin | **SÍ** | `PluginSettingTab` | Ya implementado (`settings.ts`). |
| Notificaciones (toast) | **SÍ** | `new Notice(text)` | Usado para pintar el desenlace. |
| Colores del semáforo, tipografía, espaciado en el editor/preview | **SÍ** | Tema CSS: variables (`--arhiax-*`) + selectores de Obsidian (`.markdown-preview-view`, `.cm-*`) | Ya en `styles.css`. Un tema completo (fork de `obsidian-sample-theme`, MIT) puede re-skinar toda la app. |
| Insignias inline en el texto renderizado | **SÍ** | `registerMarkdownPostProcessor((el, ctx) => …)` | Implementado (v0.1.0): estampa el último desenlace evaluado de esa nota, se invalida sola si la nota cambia. La cobertura real por contenido (dos capturas del estimador) sigue en WS-6/7. |
| Vistas de datos tipo tablero (Bases) | **SÍ, con Bases (plugin core)** | Core plugin `bases` ya activo en tu vault; API de vistas custom sobre Bases (ver `obsidian-maps` como plano de referencia) | Bases es de Obsidian, pero una vista de gobernanza ARHIAX sobre Bases es 100% nuestra. |
| Atajos de teclado por defecto de un comando | **SÍ** | `addCommand({... hotkeys: [...]})` | El usuario puede remapear igual desde Ajustes → Atajos. |
| — | — | — | — |
| **Título de la ventana** (barra de título de Electron) | **NO** | — | Lo fija Obsidian core (`BrowserWindow` title); no hay API de plugin para cambiarlo. |
| **Nombre en la barra de tareas de Windows / Dock de macOS** | **NO** | — | Viene del `app.asar`/metadatos del ejecutable empaquetado. Editarlo = modificar el binario. |
| **Ícono de la app** (barra de tareas, acceso directo) | **NO** | — | Empaquetado en el instalador/ejecutable. |
| **Splash / pantalla de arranque** | **NO** | — | Renderizado por el proceso principal de Electron antes de que cargue cualquier plugin. |
| **Instalador** (nombre, ícono, wizard) | **NO** | — | Generado por el build oficial de Obsidian; no es territorio de plugin. |
| Menú "Acerca de Obsidian" / menú de la app (macOS) | **NO** | — | Metadatos de la app empaquetada, no expuestos a plugins. |
| Nombre "Obsidian" en el proceso del sistema operativo (Administrador de tareas) | **NO** | — | Es el nombre del ejecutable; cambiarlo requiere re-empaquetar el binario. |

## Si el requisito fuera "app standalone ARHIAX" (white-label total)

No se logra editando el binario de Obsidian (viola licencia y marca registrada, y
rompe el auto-update). Las dos vías legítimas, en orden de esfuerzo:

1. **Términos comerciales con Obsidian** para un acuerdo de distribución/embedding — no evaluado, requiere contacto directo.
2. **Base realmente abierta** (Logseq, AppFlowy, o un shell Electron propio) — se pierde el ecosistema de Obsidian (grafo, Bases, comunidad de plugins) y hay que reconstruir la Capa 1 commodity que el pivote decidió NO construir. Solo se justifica si el white-label es un requisito de negocio no negociable.

## Decisión de repos (ya implementada)

- **`Arhiax_Brain`** (privado) — el foso: paquetes Python + bundle OPA. No se distribuye ni se hace público.
- **`arhiax-obsidian`** (público, `arhiax-obsidian` en GitHub, licencia 0BSD) — el cascarón: plugin + tema. Puede ser público *precisamente porque no decide nada*; copiarlo da la interfaz, no el gate.

El puente entre ambos es el **sidecar** (`sidecar/server.py`, en este mismo repo): un proceso Python que importa `arhiax_atk` desde el checkout local del Brain (`ARHIAX_BRAIN_PATH`) en modo **solo lectura** — nunca escribe, commitea ni abre PRs contra el repo Brain. El repo Brain permanece intacto; el sidecar solo lo usa como biblioteca.
