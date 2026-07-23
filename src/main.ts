import { addIcon, MarkdownView, Menu, Notice, Plugin, TFile } from "obsidian";
import { ATKClient } from "./atkClient";
import { ATKDecision, ATKInput, Outcome, OUTCOME_LABEL, OUTCOME_TONE } from "./contract";
import { ArhiaxSettings, ArhiaxSettingTab, DEFAULT_SETTINGS } from "./settings";

/**
 * ARHIAX Super Cerebro — cascarón sobre Obsidian.
 *
 * DISCIPLINA ARQUITECTÓNICA (R1/R3/R4): este plugin NUNCA decide. Construye una
 * entrada, la envía al sidecar (que corre el gate OPA/Rego determinista) y PINTA
 * el desenlace y la atestación que recibe. No hay ninguna cadena de decisión aquí:
 * ni umbrales, ni precedencia, ni "qué falta". Solo transporte y presentación.
 */

/** Marca propia (shield + nodo), reemplaza el ícono genérico de Lucide en toda la UI. */
const ARHIAX_ICON_ID = "arhiax-mark";
const ARHIAX_ICON_SVG = `
<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" fill="none"
     stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">
  <path d="M50 6 L88 22 V50 C88 74 72 90 50 96 C28 90 12 74 12 50 V22 Z"/>
  <circle cx="50" cy="46" r="10"/>
  <path d="M50 56 V70 M38 62 L28 70 M62 62 L72 70"/>
</svg>`;

/** Presentación derivada de un ATKDecision — solo lectura, nunca recalcula el desenlace. */
interface OutcomeView {
  label: string;
  tone: "deny" | "warn" | "attest" | "ok";
  attestationText: string | null;
}

function describeOutcome(d: ATKDecision): OutcomeView {
  const outcome = d.outcome as Outcome;
  const att = d.attestations?.find((a) => typeof a.absence_pct === "number");
  let attestationText: string | null = null;
  if (att && typeof att.absence_pct === "number") {
    const ci = typeof att.ci_pct === "number" ? ` ± ${att.ci_pct}%` : "";
    attestationText = `falta ${att.absence_pct}%${ci}`;
  }
  return {
    label: OUTCOME_LABEL[outcome] ?? outcome,
    tone: OUTCOME_TONE[outcome] ?? "warn",
    attestationText,
  };
}

export default class ArhiaxPlugin extends Plugin {
  settings!: ArhiaxSettings;
  private client!: ATKClient;
  private statusEl!: HTMLElement;
  /** Última decisión por ruta de archivo. Cache de presentación, no de negocio:
   *  se invalida en cuanto la nota cambia, para no estampar un desenlace obsoleto. */
  private lastByPath: Map<string, ATKDecision> = new Map();

  async onload(): Promise<void> {
    await this.loadSettings();
    this.client = new ATKClient(this.sidecarConfig());
    addIcon(ARHIAX_ICON_ID, ARHIAX_ICON_SVG);

    // Barra de estado: último desenlace pintado. Clic = re-evaluar la nota activa.
    this.statusEl = this.addStatusBarItem();
    this.statusEl.addClass("arhiax-statusbar");
    this.statusEl.setAttr("aria-label", "ARHIAX: clic para evaluar la nota activa");
    this.statusEl.addEventListener("click", () => {
      void this.evaluateActiveNote();
    });
    this.paintStatus(null);

    this.addRibbonIcon(ARHIAX_ICON_ID, "ARHIAX: evaluar nota activa", async () => {
      await this.evaluateActiveNote();
    });

    this.addCommand({
      id: "arhiax-evaluate-active-note",
      name: "Evaluar cobertura de la nota activa",
      callback: async () => {
        await this.evaluateActiveNote();
      },
    });

    this.addCommand({
      id: "arhiax-ping-sidecar",
      name: "Probar conexión con el sidecar",
      callback: async () => {
        await this.pingSidecar();
      },
    });

    // Menú contextual sobre notas: evaluar sin necesidad de tenerlas abiertas.
    this.registerEvent(
      this.app.workspace.on("file-menu", (menu: Menu, file) => {
        if (!(file instanceof TFile) || file.extension !== "md") return;
        menu.addItem((item) =>
          item
            .setTitle("ARHIAX: Evaluar esta nota")
            .setIcon(ARHIAX_ICON_ID)
            .onClick(() => {
              void this.evaluateFile(file);
            })
        );
      })
    );

    // La cache de presentación se invalida si la nota cambia, se renombra o se borra:
    // nunca se estampa un desenlace que ya no corresponde al contenido actual.
    this.registerEvent(this.app.vault.on("modify", (file) => this.lastByPath.delete(file.path)));
    this.registerEvent(this.app.vault.on("delete", (file) => this.lastByPath.delete(file.path)));
    this.registerEvent(
      this.app.vault.on("rename", (file, oldPath) => {
        const cached = this.lastByPath.get(oldPath);
        this.lastByPath.delete(oldPath);
        if (cached) this.lastByPath.set(file.path, cached);
      })
    );

    // Estampado de la atestación al renderizar: pinta el ÚLTIMO desenlace conocido
    // para esa nota (de una evaluación explícita del usuario). No inventa cobertura:
    // si la nota no se ha evaluado, o cambió desde entonces, no hay insignia.
    this.registerMarkdownPostProcessor((el, ctx) => {
      if (!this.settings.stampOnRender) return;
      const decision = this.lastByPath.get(ctx.sourcePath);
      if (!decision) return;

      // Obsidian llama este post-processor una vez por bloque en modo lectura;
      // estampamos solo en el primer bloque del documento para no duplicar.
      const info = ctx.getSectionInfo(el);
      if (info && info.lineStart !== 0) return;
      if (el.closest(".markdown-preview-view")?.querySelector(".arhiax-badge")) return;

      el.insertBefore(this.renderBadge(decision), el.firstChild);
    });

    this.addSettingTab(new ArhiaxSettingTab(this.app, this));

    // Chequeo de salud silencioso: si el sidecar no responde, un aviso sutil una
    // sola vez al cargar (no bloquea nada, el plugin sigue operable).
    if (this.settings.healthCheckOnLoad) {
      this.app.workspace.onLayoutReady(() => {
        void this.checkHealthQuietly();
      });
    }
  }

  onunload(): void {
    /* Obsidian libera los recursos registrados. */
  }

  private sidecarConfig() {
    return {
      baseUrl: this.settings.sidecarBaseUrl,
      token: this.settings.sidecarToken,
      timeoutMs: this.settings.timeoutMs,
    };
  }

  async loadSettings(): Promise<void> {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
    this.client?.update(this.sidecarConfig());
  }

  async pingSidecar(): Promise<void> {
    const ok = await this.client.health();
    new Notice(ok ? "ARHIAX: sidecar conectado ✓" : "ARHIAX: sidecar no responde. ¿Está corriendo?");
  }

  private async checkHealthQuietly(): Promise<void> {
    const ok = await this.client.health();
    this.statusEl.setAttr(
      "aria-label",
      ok
        ? "ARHIAX: sidecar conectado. Clic para evaluar la nota activa."
        : `ARHIAX: sidecar no responde en ${this.settings.sidecarBaseUrl}. Clic para reintentar.`
    );
    if (!ok) {
      new Notice(
        `ARHIAX: el sidecar no responde en ${this.settings.sidecarBaseUrl}.\nArráncalo para poder evaluar notas (ver sidecar/README.md).`,
        8000
      );
    }
  }

  /**
   * Construye una ATKInput mínima para la nota activa y pide el desenlace al gate.
   * TODO (WS-6): derivar las dos capturas de cobertura de la nota vía la ingesta
   * del Brain (arhiax_graphdriver.coverage). Hoy enviamos un input de forma para
   * ejercitar el puente de punta a punta; el gate sigue siendo quien decide.
   */
  async evaluateActiveNote(): Promise<void> {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (!view?.file) {
      new Notice("ARHIAX: abre una nota markdown para evaluarla.");
      return;
    }
    await this.evaluateFile(view.file);
  }

  /** Evalúa un archivo puntual (activo o elegido desde el menú contextual). */
  async evaluateFile(file: TFile): Promise<void> {
    const input: ATKInput = {
      aibom: {}, // el sidecar completa el AIBOM real del despliegue
      response_served: true,
      content: { lang: "es" },
    };
    try {
      const decision = await this.client.evaluate(input);
      this.lastByPath.set(file.path, decision);
      this.notifyDecision(decision);

      const activeFile = this.app.workspace.getActiveViewOfType(MarkdownView)?.file;
      if (activeFile?.path === file.path) {
        this.paintStatus(decision);
      }
      // Fuerza el repintado de la vista de lectura si esa nota está abierta.
      this.app.workspace.getLeavesOfType("markdown").forEach((leaf) => {
        const v = leaf.view as MarkdownView;
        if (v.file?.path === file.path && v.getMode?.() === "preview") {
          v.previewMode?.rerender?.(true);
        }
      });
    } catch (e) {
      new Notice(`ARHIAX: ${(e as Error).message}`);
      const activeFile = this.app.workspace.getActiveViewOfType(MarkdownView)?.file;
      if (activeFile?.path === file.path) this.paintStatus(null);
    }
  }

  private notifyDecision(d: ATKDecision): void {
    const view = describeOutcome(d);
    const extra = view.attestationText
      ? `\n${view.attestationText}`
      : d.reasons?.length
        ? `\n${d.reasons[0]}`
        : "";
    new Notice(`ARHIAX · ${view.label}${extra}`);
  }

  /** Pinta el desenlace en la barra de estado, coloreado por su tono. Solo presenta. */
  private paintStatus(d: ATKDecision | null): void {
    this.statusEl.empty();
    this.statusEl.removeClasses([
      "arhiax-tone-deny",
      "arhiax-tone-warn",
      "arhiax-tone-attest",
      "arhiax-tone-ok",
    ]);
    const icon = this.statusEl.createSpan({ cls: "arhiax-status-icon" });
    icon.innerHTML = ARHIAX_ICON_SVG;
    if (!d) {
      this.statusEl.createSpan({ text: " ARHIAX", cls: "arhiax-status-label" });
      return;
    }
    const view = describeOutcome(d);
    this.statusEl.addClass(`arhiax-tone-${view.tone}`);
    this.statusEl.createSpan({ text: ` ${view.label}`, cls: "arhiax-status-label" });
    if (view.attestationText) {
      this.statusEl.createSpan({ text: ` · ${view.attestationText}`, cls: "arhiax-status-att" });
    }
  }

  /** Construye la insignia `.arhiax-badge` estampada en el cuerpo de la nota. Solo presenta. */
  private renderBadge(d: ATKDecision): HTMLElement {
    const view = describeOutcome(d);
    const badge = document.createElement("div");
    badge.addClass("arhiax-badge", `arhiax-tone-${view.tone}`);
    const icon = badge.createSpan({ cls: "arhiax-badge-icon" });
    icon.innerHTML = ARHIAX_ICON_SVG;
    badge.createSpan({ text: view.label, cls: "arhiax-badge-label" });
    if (view.attestationText) {
      badge.createSpan({ text: `· ${view.attestationText}`, cls: "arhiax-badge-att" });
    }
    return badge;
  }
}
