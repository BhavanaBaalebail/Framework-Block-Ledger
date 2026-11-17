# FBL Six-Month Historical Retention

## Purpose

FBL stores collected hardware telemetry in SQLite so reports can use historical monitoring data rather than browser state or only the current live sample.

## Storage

- Database: `telemetry_history.db`
- Default location: the project directory next to `telemetry_db.py`
- Override: `TELEMETRY_DB_PATH`
- Configured target retention: 180 days

The existing cleanup mechanism periodically calls `prune_older_than(RETENTION_SECONDS)` from `maybe_cleanup()`. It is rate-limited to at most once per hour and removes records older than the configured retention window.

## Report ranges

Supported historical ranges are `15m`, `1h`, `6h`, `24h`, `7d`, `30d`, `6mo`, and `snapshot`. The `snapshot` range represents a short recent SQLite window, not a browser-only live snapshot.

## Six-month reporting behavior

`GET /reports/data?range=6mo&aggregate=1` requests the 180-day window. Six-month telemetry is aggregated in SQLite into approximately one daily point before the result is returned to Python or the frontend. The response also reports the raw sample count separately from the number of report points.

This avoids loading millions of high-frequency samples into Python and avoids sending them to the frontend. Fault, recovery, utility, and digital-twin history continue to use their existing query paths.

## Data lifecycle

1. The monitoring collector writes each poll to `telemetry_samples`.
2. Cleanup periodically removes samples older than the configured retention period.
3. Report requests select the requested time window.
4. Aggregated six-month requests reduce telemetry to daily report points in SQL.
5. The report API returns coverage metadata so missing historical time is visible.

Retention changes only affect data retained going forward. Samples already deleted under the previous 30-day policy cannot be restored by changing the setting to 180 days. Therefore, a six-month request may legitimately report partial coverage until 180 days of retained data have accumulated.

## Verification

From the project directory, verify the configuration and API without changing the database:

```bash
python3 -c "import telemetry_db; print(telemetry_db.RETENTION_SECONDS); print(telemetry_db.RANGE_SECONDS); print(telemetry_db.AGGREGATION_BUCKETS)"
curl 'http://localhost:5000/reports/data?range=6mo&aggregate=1'
```

The expected configured retention is `15552000` seconds, the ranges include `6mo`, and its aggregation bucket is `86400` seconds. The API response should contain `range: "6mo"`, `aggregated: true`, daily-scale telemetry points, and coverage metadata.

## Backup and recovery

Back up `telemetry_history.db` while the service is stopped, or use a SQLite-aware backup procedure while it is running. Keep backups on separate storage and periodically verify that a copy can be opened with SQLite. Restoring a backup restores only the data present in that backup; it does not recreate samples deleted before the backup was made.

## Assumptions

- `telemetry_samples.collected_at` is a Unix timestamp in seconds and is indexed by the existing schema setup.
- The existing collector, cleanup, incident-analysis, monitoring, fault, recovery, alert, synthetic fault, digital-twin, and utility paths remain authoritative and unchanged.
- Six-month report aggregation is intended for report display and does not replace raw database storage.