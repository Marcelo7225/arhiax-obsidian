/**
 * Contrato del puente ARHIAX — espejo TypeScript de arhiax_atk.ATKInput / ATKDecision.
 *
 * REGLA DURA: este archivo describe DATOS, no lógica. El cascarón nunca reordena
 * ni recalcula un desenlace; solo tipa lo que envía y lo que recibe. La precedencia
 * de los seis desenlaces vive en policy/ecl-co-br/decision.rego — única fuente de
 * verdad. Cualquier cálculo de desenlace en este cliente es un defecto.
 */

/** Los seis desenlaces del gate deóntico (decision.rego), del más estricto al más laxo. */
export type Outcome =
  | "QUARANTINE"
  | "DENY"
  | "ABSTAIN"
  | "ESCALATE"
  | "PERMIT_WITH_ATTESTATION"
  | "PERMIT";

/** Etiquetas canónicas en español (CORE_BEHAVIORS.md). Solo presentación. */
export const OUTCOME_LABEL: Record<Outcome, string> = {
  QUARANTINE: "CUARENTENAR",
  DENY: "DENEGAR",
  ABSTAIN: "ABSTENER",
  ESCALATE: "ESCALAR",
  PERMIT_WITH_ATTESTATION: "PERMITIR-CON-ATESTACIÓN",
  PERMIT: "PERMITIR",
};

/** Slug de color para el semáforo (mapea a variables CSS en styles.css). */
export const OUTCOME_TONE: Record<Outcome, "deny" | "warn" | "attest" | "ok"> = {
  QUARANTINE: "deny",
  DENY: "deny",
  ABSTAIN: "warn",
  ESCALATE: "warn",
  PERMIT_WITH_ATTESTATION: "attest",
  PERMIT: "ok",
};

/** Atestación B1 devuelta por el gate: la MEDIDA de la ausencia, nunca su contenido. */
export interface Attestation {
  attestation_attached?: boolean;
  absence_pct?: number;
  ci_pct?: number;
  /** p. ej. "Ausencia estimada: 15% (± 4%)" */
  statement?: string;
  estimate?: number;
  ci?: number;
  reliable?: boolean;
  [k: string]: unknown;
}

/** Respuesta del gate — espejo de ATKDecision.as_dict(). */
export interface ATKDecision {
  outcome: Outcome;
  reasons: string[];
  suspend: string[];
  attestations: Attestation[];
  modifications: Array<Record<string, unknown>>;
  audit_records: Array<Record<string, unknown>>;
  policy_input?: Record<string, unknown>;
  coverage_estimate?: Record<string, unknown> | null;
}

/**
 * Entrada al gate — espejo EXACTO de arhiax_atk.kernel.ATKInput (campos reales
 * leídos de kernel.py, no supuestos). `response_served` es un bool plano, NO
 * un objeto anidado `{served}` — error corregido tras leer el dataclass real.
 */
export interface ATKInput {
  aibom?: Record<string, unknown>;
  response_served?: boolean;
  coverage?: Record<string, unknown> | null;
  agent?: Record<string, unknown>;
  signals?: Record<string, unknown>;
  action?: string;
  signoff?: Record<string, unknown>;
  gap?: Record<string, unknown>;
  retrieval?: Record<string, unknown>;
  context?: Record<string, unknown>;
  system?: Record<string, unknown>;
  subject?: Record<string, unknown>;
  decision?: Record<string, unknown>;
  request?: Record<string, unknown>;
  content?: Record<string, unknown>;
}
