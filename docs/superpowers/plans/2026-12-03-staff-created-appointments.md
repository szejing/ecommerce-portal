# Staff-created appointments implementation plan

> Use superpowers:subagent-driven-development or superpowers:executing-plans to implement these tasks in order.

Goal — Create confirmed, slot-reserving staff appointments with linked orders and flexible payment collection.

Architecture — Authenticated staff intake reuses order pricing and scheduling with a persisted staff acceptance exception. Portal follows New sale and uses amount-specific payment requests.

Tech stack — NestJS, TypeORM, PostgreSQL, Nuxt, Vue, Nuxt UI.

Spec — ../specs/2026-12-03-staff-created-appointments-design.md

## Global constraints

Confirm and reserve immediately even at zero payment. Keep actual receipts accurate. Require customer name and mobile. Use existing customer availability. Preserve current uncommitted Appointments empty-state edits. Commit only feature work on current branches.

## Review focus

Concurrent slot claims, repeated submission after lost responses, partial payment QR settlement, payment-link failure after booking, and customer checkout regression require focused verification.

## Tasks

- [x] Backend intake. Add authenticated quote/create endpoints and DTOs under appointment, reuse pricing and order intake, persist trusted staff acceptance and idempotency, claim slots transactionally, record optional offline payment, and issue amount-specific payment requests. Add focused lifecycle tests and run backend typechecking.
- [x] Portal flow. Add appointments/create.vue patterned on orders/create.vue, customer/service selection, slots, editable payment amount, result and QR. Wire repository/proxy types and translations. Add entry button while preserving existing edits. Verify typechecking and focused tests.
- [x] Integration and documentation. Verify actual API contracts and failure recovery, document staff acceptance in backend glossary and ADR, and run full suites once.
- [x] Review and commit. Run independent Standards and Spec review agents against captured pre-implementation HEADs, resolve findings, rerun affected checks, and commit feature changes.

## Baselines

Backend — f352d025fc3cfa998d3a963184956943911276b4

Portal — c6d62319086f44229259c21a5702cab5fb12b246

## Execution record

Implementation authorized by the user's explicit implement request after design review. Native and delegated work may be used within this plan, with independent final reviews.
