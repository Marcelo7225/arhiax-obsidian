# Sidecar ARHIAX

Puente HTTP local entre el plugin de Obsidian y el gate deóntico del ARHIAX Brain.
**No decide nada**: recibe un `ATKInput`, llama a `arhiax_atk.evaluate()` (que delega
en `policy/ecl-co-br/decision.rego`) y devuelve el `ATKDecision` tal cual.

Solo biblioteca estándar de Python (sin dependencias de terceros).

## Requisitos

- Python 3.10+
- Un checkout local del repo **Arhiax_Brain** (privado) con OPA en el `PATH`
  (el propio `arhiax_atk` invoca el binario `opa`).
- El sidecar **importa** `arhiax_atk` en modo lectura desde ese checkout —
  nunca escribe, commitea ni abre PRs contra ese repo.

## Configuración (variables de entorno)

| Variable | Requerida | Descripción |
|---|---|---|
| `ARHIAX_BRAIN_PATH` | Sí | Ruta absoluta al checkout de `Arhiax_Brain` (la carpeta que contiene `arhiax_atk/`). |
| `ARHIAX_SIDECAR_TOKEN` | No | Token Bearer. Si se omite, se genera uno aleatorio al arrancar y se imprime en consola. |
| `ARHIAX_SIDECAR_PORT` | No | Puerto (por defecto `8789`, el mismo que trae el plugin por defecto). |

El sidecar **siempre** escucha en `127.0.0.1` — no es configurable, por diseño.

## Ejecutar

```bash
export ARHIAX_BRAIN_PATH="/ruta/a/Arhiax_Brain"
python sidecar/server.py
```

Copia el token impreso en consola a los Ajustes del plugin en Obsidian
(`ARHIAX Super Cerebro → URL del sidecar / Token`).

## Endpoints

- `GET /health` → `{"status": "ok", "brain_path": "...", "opa_on_path": true}`
- `POST /evaluate` → recibe JSON con los campos de `ATKInput` (ver
  `src/contract.ts` del plugin para la forma exacta) y devuelve el JSON de
  `ATKDecision.as_dict()`. Campos desconocidos en el cuerpo → `400`.

Ambos requieren `Authorization: Bearer <token>`.

## Verificado (evidencia de esta sesión)

- `GET /health` sin token → `401`; con token → `200`.
- `POST /evaluate` sin AIBOM → `DENY` real (7 razones, el bundle real vía OPA).
- `POST /evaluate` con AIBOM completo + `coverage.attestation_attached: true` →
  `PERMIT_WITH_ATTESTATION` real, con la atestación del bundle.
- Campo desconocido en el body → `400` con la lista de campos válidos.
- `netstat` confirma bind único en `127.0.0.1:PORT`, nunca `0.0.0.0`.
