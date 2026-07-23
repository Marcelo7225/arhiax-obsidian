import { MarkdownView, Notice, Plugin, setIcon } from "obsidian";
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
export default class ArhiaxPlugin extends Plugin {
  settings!: ArhiaxSettings;
  private client!: ATKClient;
  private statusEl!: HTMLElement;

  async onload(): Promise<void> {
    await this.loadSettings();
    this.client = new ATKClient(this.sidecarConfig());

    // Barra de estado: último desenlace pintado.
    this.statusEl = this.addStatusBarItem();
    this.paintStatus(null);

    this.addRibbonIcon("brain-circuit", "ARHIAX: evaluar nota activa", async () => {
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

    // Estampado opcional de la atestación al renderizar la nota.
    this.registerMarkdownPostProcessor(async (el, ctx) => {
      if (!this.settings.stampOnRender) return;
      if (!el.querySelector(".arhiax-badge") && el.hasClass("markdown-preview-section")) {
        // Placeholder de estampado: se activa en WS-6 (ingesta), cuando la nota
        // pueda convertirse en las dos capturas del estimador. Por ahora, opt-in.
      }
    });

    this.addSettingTab(new ArhiaxSettingTab(this.app, this));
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

  /**
   * Construye una ATKInput mínima para la nota activa y pide el desenlace al gate.
   * TODO (WS-6): derivar las dos capturas de cobertura de la nota vía la ingesta
   * del Brain (arhiax_graphdriver.coverage). Hoy enviamos un input de forma para
   * ejercitar el puente de punta a punta; el gate sigue siendo quien decide.
   */
  async evaluateActiveNote(): Promise<void> {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (!view) {
      new Notice("ARHIAX: abre una nota markdown para evaluarla.");
      return;
    }
    const input: ATKInput = {
      aibom: {}, // el sidecar completa el AIBOM real del despliegue
      response: { served: true },
      content: { lang: "es" },
    };
    try {
      const decision = await this.client.evaluate(input);
      this.paintStatus(decision);
      this.notifyDecision(decision);
    } catch (e) {
      new Notice(`ARHIAX: ${(e as Error).message}`);
      this.paintStatus(null);
    }
  }

  private notifyDecision(d: ATKDecision): void {
    const label = OUTCOME_LABEL[d.outcome] ?? d.outcome;
    const att = d.attestations?.find((a) => a.statement)?.statement;
    const extra = att ? `\n${att}` : d.reasons?.length ? `\n${d.reasons[0]}` : "";
    new Notice(`ARHIAX · ${label}${extra}`);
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
    setIcon(icon, "brain-circuit");
    if (!d) {
      this.statusEl.createSpan({ text: " ARHIAX", cls: "arhiax-status-label" });
      return;
    }
    const outcome = d.outcome as Outcome;
    this.statusEl.addClass(`arhiax-tone-${OUTCOME_TONE[outcome] ?? "warn"}`);
    this.statusEl.createSpan({
      text: ` ${OUTCOME_LABEL[outcome] ?? outcome}`,
      cls: "arhiax-status-label",
    });
    const att = d.attestations?.find((a) => typeof a.absence_pct === "number");
    if (att && typeof att.absence_pct === "number") {
      const ci = typeof att.ci_pct === "number" ? ` ± ${att.ci_pct}%` : "";
      this.statusEl.createSpan({ text: ` · falta ${att.absence_pct}%${ci}`, cls: "arhiax-status-att" });
    }
  }
}
