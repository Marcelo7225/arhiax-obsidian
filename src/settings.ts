import { App, PluginSettingTab, Setting } from "obsidian";
import type ArhiaxPlugin from "./main";

export interface ArhiaxSettings {
  sidecarBaseUrl: string;
  sidecarToken: string;
  timeoutMs: number;
  stampOnRender: boolean;
}

export const DEFAULT_SETTINGS: ArhiaxSettings = {
  sidecarBaseUrl: "http://127.0.0.1:8789",
  sidecarToken: "",
  timeoutMs: 2000,
  stampOnRender: false,
};

export class ArhiaxSettingTab extends PluginSettingTab {
  constructor(app: App, private plugin: ArhiaxPlugin) {
    super(app, plugin);
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "ARHIAX Super Cerebro — Puente" });
    containerEl.createEl("p", {
      text:
        "El plugin no decide nada: envía al sidecar ARHIAX y pinta el desenlace que el gate ya resolvió.",
      cls: "arhiax-settings-note",
    });

    new Setting(containerEl)
      .setName("URL del sidecar")
      .setDesc("Bucle local únicamente (127.0.0.1). Nunca expongas el sidecar en la red.")
      .addText((t) =>
        t
          .setPlaceholder("http://127.0.0.1:8789")
          .setValue(this.plugin.settings.sidecarBaseUrl)
          .onChange(async (v) => {
            this.plugin.settings.sidecarBaseUrl = v.trim();
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Token del sidecar")
      .setDesc("Se guarda en data.json del plugin (ignorado por git). No lo compartas.")
      .addText((t) => {
        t.inputEl.type = "password";
        t.setPlaceholder("token…")
          .setValue(this.plugin.settings.sidecarToken)
          .onChange(async (v) => {
            this.plugin.settings.sidecarToken = v.trim();
            await this.plugin.saveSettings();
          });
      });

    new Setting(containerEl)
      .setName("Estampar atestación al renderizar")
      .setDesc("Anota cada nota con «Ausencia estimada: X% (± Y%)» al abrirla (MVP: opt-in).")
      .addToggle((t) =>
        t.setValue(this.plugin.settings.stampOnRender).onChange(async (v) => {
          this.plugin.settings.stampOnRender = v;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl).addButton((b) =>
      b.setButtonText("Probar conexión con el sidecar").onClick(async () => {
        await this.plugin.pingSidecar();
      })
    );
  }
}
