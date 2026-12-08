---
name: use-cases
description: Rules for writing use cases in hexagonal architecture. Use this when creating or modifying or reviewing a use case / application service class or function.
---

# Use Cases

A use case orchestrates the domain to fulfil a single user-facing or system-facing intention.

## Responsibilities

Use cases implement a single task a user is trying to do, and implementing the business rules around it. They should implement a WHOLE task and NOTHING BUT the task. The name of the usecase should reflect what a user is trying to do, not what the system does.

To do this they:

- Retrieve domain objects via outbound ports.
- Call domain logic on those objects.
- Persist changes via outbound ports.
- Return a result to the caller (inbound adapter).

## Rules

- One use case = one intention. Keep them narrow.
- Contain no business rules — those belong in the domain. (But be loose on this if the repo doesn't have a solid domain layer).
- Contain no infrastructure concerns (HTTP, SQL, queues, etc.) — those belong in adapters.
- Depend only on ports (interfaces), never on concrete adapter implementations.
- Accept and return simple value objects or domain types — not framework-specific types.
- Return stable codes for expected outcomes that come from outside the UI (e.g. an API error code), never user-facing text. Copy lives in `en.json` and is applied by the inbound adapter (`localisation` skill). Do not import `locales/constants` or `en.json`. Thin form-validation use cases (checks on form input or session state) are an accepted exception and may call `t()`; see the `localisation` skill.

## Error handling

Load the `error-handling` skill before changing any failure path. In short:

- Let translated technical exceptions (`ApplicationError`) propagate unchanged. Do not catch merely to log, rename, wrap, or return `TECHNICAL_FAILURE`.
- Do not import the concrete logger or any infrastructure module.
- Keep expected validation, not-found, and business outcomes in use-case-specific result types.
- Do not emit logging events directly; presenters emit HTTP-driven success events after the use case succeeds.

## Anti-patterns to avoid

- Putting validation logic that belongs in the domain inside a use case. (But be loose on this if the repo doesn't have a solid domain layer).
- Directly instantiating infrastructure clients or repositories. There should be no instantiation of anything accept domain objects.
- Handling multiple unrelated intentions in one class/function.

## Testing

Should be tested with unit tests that mock out all of the adapters that are used, so only the use case and domain objects are real objects.
