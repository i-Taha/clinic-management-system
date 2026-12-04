# Backup and Restore Guide

Applies to US-SET-003 (backup), US-SET-004 (restore), G-05. Status: planned design; commands finalized when the feature is built.

## What a backup contains
A single encrypted file (AES-256-GCM) holding a consistent copy of the SQLite database plus a manifest (app version, schema version, timestamp, SHA-256 checksum). Default folder: `Documents\ClinicBackups` (configurable). Backups are **always encrypted**; they contain PHI.

## Keys
The encryption key lives outside the repository (local key file, protected for the Windows user). **If the key is lost, backups and encrypted PHI cannot be recovered.** Keep a sealed copy of the key in a safe place separate from the backups.

## Make a backup
- In the app: Settings → Backup → **Create backup** (Admin only). The file name includes date and time. The action is audited.
- Or: `scripts\backup-clinic.bat` (clinic running; asks for the Administrator login and a passphrase, calls `POST /api/v1/backups`, stores nothing).
- Recommended: daily, plus before upgrades; copy to a second drive.

## Verify a backup
Settings → Backup → **Verify**: checks the checksum and decryption without changing data.

## Restore
1. Stop other users; the restore screen warns that current data will be replaced.
2. Settings → Backup → choose a file → **Verify** → **Restore** (Admin only; confirmation required).
3. The app automatically creates a safety backup of the current database first, then restores, then runs integrity checks (database integrity, audit hash chain).
4. Log in and spot-check recent patients, appointments and invoices.

## Troubleshooting
| Problem | Action |
|---------|--------|
| Checksum mismatch | File is damaged or tampered; use an older backup |
| Cannot decrypt | Wrong or missing key file |
| Disk full | Free space or change the backup folder |
| Restore fails midway | The safety backup is restored automatically; check logs (no PHI is logged) |

Never use real patient data for tests of this feature.
