"""Non-blocking WARNING/CRITICAL email notifications for FBL.


Consumes authoritative fault rows from CM.py and uses stable fault_id values
for transition deduplication. It does not perform health detection.
"""


from __future__ import annotations


import logging
import os
import smtplib
import ssl
import threading
import time
from datetime import datetime
from email.message import EmailMessage
from typing import Any, Callable, Optional


logger = logging.getLogger("fbl_email")


try:
   import telemetry_db
except Exception:  # pragma: no cover
   telemetry_db = None  # type: ignore


_state_lock = threading.Lock()




def _env_bool(name: str) -> bool:
   return (os.environ.get(name) or "").strip().lower() in ("1", "true", "yes", "on")




def mask_email(address: str) -> str:
   text = (address or "").strip()
   if "@" not in text:
       return "***" if text else ""
   local, _, domain = text.partition("@")
   return f"{local[:1]}***@{domain}" if local else f"***@{domain}"




def get_email_config() -> dict[str, Any]:
   """Read SMTP settings from process environment only."""
   enabled = _env_bool("FBL_EMAIL_ENABLED")
   host = (os.environ.get("FBL_SMTP_HOST") or "").strip()
   try:
       port = int((os.environ.get("FBL_SMTP_PORT") or "587").strip())
   except ValueError:
       port = 587
   username = (os.environ.get("FBL_SMTP_USERNAME") or "").strip()
   password = (os.environ.get("FBL_SMTP_PASSWORD") or "").strip()
   mail_from = (os.environ.get("FBL_ALERT_FROM") or "").strip()
   recipient = (os.environ.get("FBL_ALERT_TO") or "").strip()
   configured = bool(enabled and host and port and username and password and mail_from and recipient)
   return {
       "enabled": enabled,
       "configured": configured,
       "smtp_host": host if configured else "",
       "smtp_port": port,
       "username": username if configured else "",
       "password": password if configured else "",
       "mail_from": mail_from if configured else "",
       "recipient": recipient if configured else "",
       "recipient_masked": mask_email(recipient) if recipient else None,
   }




def _format_timestamp(value: Any) -> str:
   try:
       return datetime.fromtimestamp(float(value or time.time())).astimezone().strftime("%d %b %Y, %H:%M")
   except (TypeError, ValueError, OSError):
       return str(value or "unknown")




def _severity(value: Any) -> Optional[str]:
   value = str(value or "").strip().lower()
   return value if value in ("warning", "critical") else None




def _fault(payload: dict[str, Any]) -> dict[str, Any]:
   return {
       "fault_id": str(payload.get("fault_id") or payload.get("id") or "").strip(),
       "component": str(payload.get("component") or "unknown").strip(),
       "description": str(payload.get("description") or payload.get("message") or "Infrastructure anomaly").strip(),
       "severity": _severity(payload.get("severity")),
       "detected_at": payload.get("detected_at") or payload.get("first_seen_at") or payload.get("timestamp"),
       "hostname": payload.get("hostname"),
   }




def _alert_content(fault: dict[str, Any]) -> tuple[str, str]:
   severity = str(fault["severity"]).upper()
   subject = f"[FBL {severity}] Infrastructure anomaly detected"
   guidance = (
       "Immediate attention is recommended. Please review the FBL dashboard."
       if severity == "CRITICAL"
       else "Please review the FBL dashboard for further details."
   )
   body = (
       "Hello,\n\n"
       f"FBL has detected a {severity} condition on the monitored system.\n\n"
       f"Component: {fault['component']}\n"
       f"Issue: {fault['description']}\n"
       f"Severity: {severity}\n"
       f"Detected: {_format_timestamp(fault['detected_at'])}\n\n"
       f"{guidance}\n\n"
       "Regards,\nFramework Block Ledger (FBL)"
   )
   return subject, body




def _resolution_content(fault: dict[str, Any], prior: dict[str, Any]) -> tuple[str, str]:
   severity = str(prior.get("severity") or fault.get("severity") or "warning").upper()
   subject = "[FBL RESOLVED] Infrastructure anomaly resolved"
   body = (
       "Hello,\n\n"
       "The previously detected infrastructure anomaly has been resolved.\n\n"
       f"Component: {fault.get('component') or prior.get('component') or 'unknown'}\n"
       f"Issue: {fault.get('description') or prior.get('description') or 'Infrastructure anomaly'}\n"
       f"Previous Severity: {severity}\n"
       f"Resolved: {_format_timestamp(time.time())}\n\n"
       "The monitored condition is currently back to a normal state.\n\n"
       "Regards,\nFramework Block Ledger (FBL)"
   )
   return subject, body




def _sanitize_error(error: BaseException, cfg: dict[str, Any]) -> str:
   text = str(error)
   for secret in (cfg.get("password"), cfg.get("username")):
       if secret:
           text = text.replace(secret, "***")
   return text[:500]




def send_email(subject: str, text_body: str, html_body: Optional[str] = None) -> dict[str, Any]:
   """Send one email; delivery failures never propagate to CM.py."""
   cfg = get_email_config()
   if not cfg["configured"]:
       return {"ok": False, "status": "disabled", "message": "Email notifications disabled/not configured"}
   message = EmailMessage()
   message["Subject"] = subject
   message["From"] = cfg["mail_from"]
   message["To"] = cfg["recipient"]
   message.set_content(text_body)
   if html_body:
       message.add_alternative(html_body, subtype="html")
   try:
       context = ssl.create_default_context()
       if cfg["smtp_port"] == 465:
           with smtplib.SMTP_SSL(cfg["smtp_host"], cfg["smtp_port"], timeout=20, context=context) as smtp:
               smtp.login(cfg["username"], cfg["password"])
               smtp.send_message(message)
       else:
           with smtplib.SMTP(cfg["smtp_host"], cfg["smtp_port"], timeout=20) as smtp:
               smtp.ehlo()
               smtp.starttls(context=context)
               smtp.ehlo()
               smtp.login(cfg["username"], cfg["password"])
               smtp.send_message(message)
       return {"ok": True, "status": "sent", "recipient_masked": cfg["recipient_masked"]}
   except Exception as error:  # noqa: BLE001
       safe_error = _sanitize_error(error, cfg)
       logger.error("Email notification failed: %s", safe_error)
       return {"ok": False, "status": "failed", "error": safe_error, "recipient_masked": cfg["recipient_masked"]}




def _persist_event(fault: dict[str, Any], kind: str, result: dict[str, Any]) -> None:
   if telemetry_db is None:
       return
   try:
       telemetry_db.insert_notification_event({
           "fault_id": fault["fault_id"],
           "notification_type": kind,
           "recipient_masked": result.get("recipient_masked"),
           "timestamp": time.time(),
           "send_status": result.get("status") or "failed",
           "provider": "smtp",
           "error": result.get("error"),
           "payload_summary": {
               "component": fault.get("component"),
               "severity": fault.get("severity"),
               "description": fault.get("description"),
           },
           "hostname": fault.get("hostname"),
       })
   except Exception:
       logger.exception("Failed to persist email notification event")




def _send_transition(fault: dict[str, Any], kind: str, prior: Optional[dict[str, Any]] = None) -> None:
   subject, body = _resolution_content(fault, prior or {}) if kind == "resolved" else _alert_content(fault)
   _persist_event(fault, kind, send_email(subject, body))




def _schedule(fault: dict[str, Any], kind: str, prior: Optional[dict[str, Any]] = None) -> None:
   threading.Thread(target=_send_transition, args=(fault, kind, prior), daemon=True).start()




def _reserve_alert(fault: dict[str, Any]) -> bool:
   if telemetry_db is None:
       return True
   if telemetry_db.get_notification_severity_state(fault["fault_id"], fault["severity"]):
       return False
   telemetry_db.upsert_notification_severity_state(fault["fault_id"], fault["severity"], fault)
   telemetry_db.upsert_open_notification_alert(fault["fault_id"], fault)
   return True




def notify_alert_fault(payload: dict[str, Any], *, blocking: bool = True) -> dict[str, Any]:
   fault = _fault(payload)
   if not fault["fault_id"] or fault["severity"] not in ("warning", "critical"):
       return {"ok": True, "status": "ignored", "message": "Only WARNING and CRITICAL faults trigger email alerts"}
   if not get_email_config()["configured"]:
       logger.warning("Email alert skipped: FBL email configuration is missing or disabled")
       return {"ok": True, "status": "disabled", "fault_id": fault["fault_id"]}
   with _state_lock:
       try:
           if not _reserve_alert(fault):
               return {"ok": True, "status": "duplicate", "fault_id": fault["fault_id"]}
       except Exception:
           logger.exception("Unable to reserve email alert state")
           return {"ok": False, "status": "failed", "fault_id": fault["fault_id"]}
   if blocking:
       _send_transition(fault, "alert")
   else:
       _schedule(fault, "alert")
   return {"ok": True, "status": "scheduled" if not blocking else "sent", "fault_id": fault["fault_id"]}




def notify_recovery_fault(payload: dict[str, Any], *, blocking: bool = True) -> dict[str, Any]:
   fault = _fault(payload)
   if not fault["fault_id"] or telemetry_db is None:
       return {"ok": True, "status": "skipped", "fault_id": fault.get("fault_id")}
   with _state_lock:
       try:
           states = [telemetry_db.get_notification_severity_state(fault["fault_id"], severity) for severity in ("warning", "critical")]
           prior_state = next((state for state in reversed(states) if state), None)
           if not prior_state:
               return {"ok": True, "status": "skipped", "fault_id": fault["fault_id"]}
           prior = prior_state.get("snapshot") or {}
           telemetry_db.clear_notification_severity_state(fault["fault_id"])
           telemetry_db.clear_open_notification_alert(fault["fault_id"])
       except Exception:
           logger.exception("Unable to reserve email resolution state")
           return {"ok": False, "status": "failed", "fault_id": fault["fault_id"]}
   if not get_email_config()["configured"]:
       logger.warning("Email resolution skipped: FBL email configuration is missing or disabled")
       return {"ok": True, "status": "disabled", "fault_id": fault["fault_id"]}
   if blocking:
       _send_transition(fault, "resolved", prior)
   else:
       _schedule(fault, "resolved", prior)
   return {"ok": True, "status": "scheduled" if not blocking else "sent", "fault_id": fault["fault_id"]}




def handle_poll_alert_faults(alert_faults: list[dict[str, Any]], *, hostname: Optional[str] = None) -> None:
   """Process current authoritative fault rows and emit only transitions."""
   try:
       current: dict[str, dict[str, Any]] = {}
       for raw in alert_faults or []:
           fault = dict(raw)
           if hostname and not fault.get("hostname"):
               fault["hostname"] = hostname
           normalized = _fault(fault)
           if normalized["fault_id"] and normalized["severity"]:
               current[normalized["fault_id"]] = normalized
       for fault in current.values():
           notify_alert_fault(fault, blocking=False)
       if telemetry_db is None:
           return
       open_ids = {row["fault_id"] for row in telemetry_db.list_notification_severity_states()}
       open_ids.update(telemetry_db.list_open_notification_alert_ids())
       for fault_id in open_ids - current.keys():
           notify_recovery_fault({"fault_id": fault_id, "hostname": hostname}, blocking=False)
   except Exception:
       logger.exception("Email poll handler failed (telemetry unaffected)")




def get_public_status() -> dict[str, Any]:
   cfg = get_email_config()
   missing = []
   for key, value in (
       ("FBL_EMAIL_ENABLED", cfg["enabled"]),
       ("FBL_SMTP_HOST", cfg["smtp_host"]),
       ("FBL_SMTP_PORT", cfg["smtp_port"]),
       ("FBL_SMTP_USERNAME", cfg["username"]),
       ("FBL_SMTP_PASSWORD", cfg["password"]),
       ("FBL_ALERT_FROM", cfg["mail_from"]),
       ("FBL_ALERT_TO", cfg["recipient"]),
   ):
       if not value:
           missing.append(key)
   last = telemetry_db.get_last_notification_event() if telemetry_db is not None else None
   return {
       "enabled": cfg["enabled"] and cfg["configured"],
       "configured": cfg["configured"],
       "channel": "email" if cfg["configured"] else None,
       "recipient_masked": cfg["recipient_masked"] if cfg["configured"] else None,
       "smtp_host": cfg["smtp_host"] or None,
       "missing": missing,
       "message": "Email notifications enabled" if cfg["configured"] else "Email notifications disabled/not configured",
       "last_alert": last,
   }




def register_email_routes(app, get_latest: Optional[Callable] = None) -> None:
   from flask import jsonify, request


   @app.route("/notifications/email/status", methods=["GET"])
   def email_status():
       return jsonify(get_public_status())


   @app.route("/notifications/email/test", methods=["POST", "GET"])
   def email_test():
       result = send_email(
           "[FBL TEST] Email notification test",
           "Hello,\n\nThis is an FBL email configuration test.\n\nRegards,\nFramework Block Ledger (FBL)",
       )
       response = get_public_status()
       response["test"] = {
           "status": result.get("status"),
           "error": result.get("error"),
           "recipient_masked": result.get("recipient_masked"),
       }
       return jsonify(response)


   @app.route("/notifications/email/history", methods=["GET"])
   def email_history():
       limit = max(1, min(request.args.get("limit", default=20, type=int), 100))
       rows = telemetry_db.query_notification_events(limit=limit) if telemetry_db is not None else []
       return jsonify({"events": rows, "count": len(rows)})


   logger.info("Email notification routes registered")


