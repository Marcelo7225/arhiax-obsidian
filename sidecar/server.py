"""ARHIAX sidecar — el puente entre el plugin de Obsidian y el gate ARHIAX Brain.

REGLA DE HIERRO: este proceso NO decide nada. Recibe un ATKInput por HTTP,
lo pasa tal cual a `arhiax_atk.evaluate()` (que a su vez delega en el bundle
OPA/Rego determinista de policy/ecl-co-br/decision.rego), y devuelve el
ATKDecision que el gate ya resolvió. No hay umbrales, precedencia, ni
reinterpretación de desenlaces en este archivo.

Este script SOLO IMPORTA (lectura) el paquete `arhiax_atk` desde el checkout
local del repo ARHIAX Brain (variable de entorno ARHIAX_BRAIN_PATH). No
modifica ni escribe nada en ese repo, y no requiere ningún commit ni PR ahí.

Solo biblioteca estándar de Python (sin dependencias de terceros) para
mantener el sidecar auditable y sin superficie de cadena de suministro.
"""

from __future__ import annotations

import dataclasses
import hmac
import json
import os
import secrets
import shutil
import sys
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any


def _env_brain_path() -> Path:
    raw = os.environ.get("ARHIAX_BRAIN_PATH")
    if not raw:
        print(
            "ERROR: falta la variable de entorno ARHIAX_BRAIN_PATH "
            "(ruta absoluta al checkout local del repo Arhiax_Brain).",
            file=sys.stderr,
        )
        raise SystemExit(2)
    path = Path(raw).expanduser().resolve()
    if not (path / "arhiax_atk" / "__init__.py").is_file():
        print(
            f"ERROR: ARHIAX_BRAIN_PATH={path} no parece el checkout del Brain "
            "(no se encontró arhiax_atk/__init__.py).",
            file=sys.stderr,
        )
        raise SystemExit(2)
    return path


def _load_brain(brain_path: Path):
    # Import de solo lectura: no se escribe nada en el repo Brain.
    sys.path.insert(0, str(brain_path))
    import arhiax_atk  # noqa: WPS433 (import diferido a propósito)

    return arhiax_atk


BRAIN_PATH = _env_brain_path()
ARHIAX_ATK = _load_brain(BRAIN_PATH)
ATKInput = ARHIAX_ATK.ATKInput
evaluate = ARHIAX_ATK.evaluate

# Whitelist reflexiva: los campos reales del dataclass ATKInput del Brain, no
# una lista copiada a mano que pueda desincronizarse.
ATK_INPUT_FIELDS = {f.name for f in dataclasses.fields(ATKInput)}

TOKEN = os.environ.get("ARHIAX_SIDECAR_TOKEN") or secrets.token_urlsafe(32)
PORT = int(os.environ.get("ARHIAX_SIDECAR_PORT", "8789"))
# Bucle local únicamente. No es configurable: nunca 0.0.0.0.
BIND_HOST = "127.0.0.1"


class ATKError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status
        self.message = message


def _check_token(auth_header: str | None) -> None:
    if not auth_header or not auth_header.startswith("Bearer "):
        raise ATKError(401, "falta el encabezado Authorization: Bearer <token>")
    provided = auth_header[len("Bearer ") :]
    if not hmac.compare_digest(provided, TOKEN):
        raise ATKError(401, "token inválido")


def _build_atk_input(body: dict[str, Any]) -> Any:
    unknown = set(body) - ATK_INPUT_FIELDS
    if unknown:
        raise ATKError(
            400,
            f"campos no reconocidos: {sorted(unknown)}. "
            f"Campos válidos: {sorted(ATK_INPUT_FIELDS)}",
        )
    return ATKInput(**body)


class Handler(BaseHTTPRequestHandler):
    server_version = "arhiax-sidecar/0.0.1"

    def log_message(self, fmt: str, *args: Any) -> None:  # noqa: A003
        # Log mínimo: método, ruta, estado. NUNCA el cuerpo de la solicitud o
        # la respuesta — el contenido de notas/decisiones no se escribe a logs.
        sys.stderr.write(
            "%s - - [%s] %s\n" % (self.address_string(), self.log_date_time_string(), fmt % args)
        )

    def _send_json(self, status: int, payload: dict[str, Any]) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:  # noqa: N802 (nombre exigido por BaseHTTPRequestHandler)
        if self.path != "/health":
            self._send_json(404, {"error": "not found"})
            return
        try:
            _check_token(self.headers.get("Authorization"))
        except ATKError as exc:
            self._send_json(exc.status, {"error": exc.message})
            return
        self._send_json(
            200,
            {
                "status": "ok",
                "brain_path": str(BRAIN_PATH),
                "opa_on_path": shutil.which("opa") is not None,
            },
        )

    def do_POST(self) -> None:  # noqa: N802
        if self.path != "/evaluate":
            self._send_json(404, {"error": "not found"})
            return
        try:
            _check_token(self.headers.get("Authorization"))
            length = int(self.headers.get("Content-Length", "0") or "0")
            raw = self.rfile.read(length) if length > 0 else b"{}"
            try:
                body = json.loads(raw.decode("utf-8"))
            except json.JSONDecodeError as exc:
                raise ATKError(400, f"JSON inválido: {exc}") from exc
            if not isinstance(body, dict):
                raise ATKError(400, "el cuerpo debe ser un objeto JSON")

            atk_input = _build_atk_input(body)
            decision = evaluate(atk_input)  # <-- el gate decide, no este archivo
            self._send_json(200, decision.as_dict())
        except ATKError as exc:
            self._send_json(exc.status, {"error": exc.message})
        except Exception as exc:  # noqa: BLE001 — error de infraestructura, no de negocio
            self._send_json(500, {"error": f"{type(exc).__name__}: {exc}"})


def main() -> None:
    server = ThreadingHTTPServer((BIND_HOST, PORT), Handler)
    print(f"ARHIAX sidecar escuchando en http://{BIND_HOST}:{PORT}")
    print(f"Brain path: {BRAIN_PATH}")
    if not os.environ.get("ARHIAX_SIDECAR_TOKEN"):
        print(f"Token generado (cópialo a los Ajustes del plugin): {TOKEN}")
    print(f"OPA en PATH: {shutil.which('opa') is not None}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
