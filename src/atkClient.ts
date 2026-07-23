import { requestUrl, RequestUrlResponse } from "obsidian";
import { ATKDecision, ATKInput } from "./contract";

/**
 * Cliente del sidecar ARHIAX (el puente). SOLO TRANSPORTA.
 *
 * Envía un ATKInput al sidecar HTTP local (127.0.0.1 + token) y devuelve el
 * ATKDecision que el gate ya resolvió. No interpreta ni recalcula nada.
 * Usa requestUrl de Obsidian (evita CORS del webview de Electron).
 */
export interface SidecarConfig {
  baseUrl: string; // p. ej. "http://127.0.0.1:8789"
  token: string;
  timeoutMs: number;
}

export class ATKClient {
  constructor(private cfg: SidecarConfig) {}

  update(cfg: SidecarConfig): void {
    this.cfg = cfg;
  }

  /** POST /evaluate → ATKDecision. Lanza Error si el sidecar no responde OK. */
  async evaluate(input: ATKInput): Promise<ATKDecision> {
    const res: RequestUrlResponse = await requestUrl({
      url: `${this.cfg.baseUrl.replace(/\/+$/, "")}/evaluate`,
      method: "POST",
      contentType: "application/json",
      headers: {
        Authorization: `Bearer ${this.cfg.token}`,
        Accept: "application/json",
      },
      body: JSON.stringify(input),
      throw: false,
    });

    if (res.status < 200 || res.status >= 300) {
      throw new Error(
        `Sidecar ARHIAX respondió ${res.status}. ¿Está corriendo en ${this.cfg.baseUrl}?`
      );
    }
    return res.json as ATKDecision;
  }

  /** GET /health → true si el sidecar está vivo. Nunca lanza. */
  async health(): Promise<boolean> {
    try {
      const res = await requestUrl({
        url: `${this.cfg.baseUrl.replace(/\/+$/, "")}/health`,
        method: "GET",
        headers: { Authorization: `Bearer ${this.cfg.token}` },
        throw: false,
      });
      return res.status >= 200 && res.status < 300;
    } catch {
      return false;
    }
  }
}
