# Dependency Matrix

Owner: Project Manager (with Architect). Reads: row module **uses** column module (through its public interface/events only). No circular dependencies are allowed (enforced by dependency-cruiser, TS-002).

## 1. Module dependency matrix (X = depends on)
| Module | AUT | AUD | PAT | APT | VIS | RX | BIL | INV | RPT | SET | Shared kernel |
|--------|-----|-----|-----|-----|-----|----|-----|-----|-----|-----|---------------|
| M1 AUT | - | X (events) | | | | | | | | | X |
| M9 AUD | X (identity) | - | | | | | | | | | X |
| M2 PAT | X | X | - | | | | | | | | X |
| M3 APT | X | X | X | - | | | | | | | X |
| M4 VIS | X | X | X | X | - | | | | | | X |
| M5 RX | X | X | X | | X | - | | (seeded catalogue; later link) | | | X |
| M6 BIL | X | X | X | | X | | - | | | X (tax) | X |
| M7 INV | X | X | | | | X | | - | | | X |
| M8 RPT | X | X | X | X | | | X | X | - | | X |
| M10 SET | X | X | | | | | | | | - | X |

Direction is acyclic: AUT/AUD at the base; PAT -> APT -> VIS -> RX/BIL -> INV/RPT; SET depends only on AUT/AUD/shared. AUT emits events to AUD (audit) via the event bus (no import cycle).

## 2. Story dependency chains (critical path)
`TS-001 -> TS-002 -> TS-003 -> US-AUT-001 -> US-AUT-002 -> US-PAT-001 -> US-APT-002 -> US-APT-005 -> US-VIS-001 -> US-VIS-003 -> US-VIS-004 -> US-BIL-002 -> US-BIL-004 -> US-RPT-003`
Secondary: `US-SET-005 -> US-PAT-001`; `US-RX-001 -> US-INV-004`; `US-SET-003 -> US-SET-004`.

## 3. External and tool dependencies
| Dependency | Needed by | Risk |
|------------|-----------|------|
| Node.js LTS, npm | All | RISK-02 |
| Git, GitHub account/CLI | TS-001, release | - |
| Playwright browsers | TS-007, all UI tests | download size |
| Java JDK + Apache JMeter | S7 | RISK-08 |
| .NET SDK + NBomber | S7 | RISK-08 |
| Cited ICD-10 subset | US-VIS-002 | RISK-06 |
| Seeded drug catalogue (synthetic) | US-RX-001 | RISK-06 |
| Human answers (state, tax rate rule) | US-SET-006, US-BIL-003 | RISK-11 |

## 4. Approval dependencies
Gates 1 to 7 and "I approve start of implementation" precede S0 coding; Gate 8 per sprint; Gates 9 to 11 before release.
