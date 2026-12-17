# Sparkcube Task Manager — requirements specification

Status: accepted requirements and design baseline. Application, Vitest, Playwright API and initial Chromium E2E test sources exist; automated execution evidence is recorded separately. This file is the sole authority for functional requirements, acceptance criteria, API behavior and decision status.

## 1. Scope

The Task Manager is a small application under test for a professional SDET portfolio. Initial scope: CRUD, status changes, filtering/search, input validation, UI states, statistics, six REST endpoints, in-memory data and basic accessibility. FR-007 and FR-010 are should-have; all other FRs are must-have. Authentication/authorization, production deployment, file uploads, real-time features, mobile coverage, internationalization and advanced accessibility are outside the initial release. PostgreSQL, Podman, k6 and Grafana are later milestones.

## 2. Functional requirements

The existing requirement and acceptance criterion IDs and their meanings are retained. The traceability matrix links to these criteria rather than redefining them. Overlapping UI state criteria are intentional and may share test evidence.

### FR-001: Display task list

The application SHALL display all tasks in a list view.

| ID | Acceptance criterion |
| --- | --- |
| AC-FR001-01 | When tasks exist, the task list renders each task with its title, status, and priority. |
| AC-FR001-02 | When no tasks exist, an empty state message is displayed. |
| AC-FR001-03 | A loading indicator is displayed while the task list is being fetched. |

### FR-002: Create a task

The application SHALL allow the user to create a new task.

| ID | Acceptance criterion |
| --- | --- |
| AC-FR002-01 | Submitting a valid task (non-empty title, description within limits) creates the task and returns it in the response. |
| AC-FR002-02 | Submitting an invalid task (empty title, title exceeding 100 characters) returns a 400 error with a validation message. |
| AC-FR002-03 | The newly created task appears in the task list after creation. |

### FR-003: Edit a task

The application SHALL allow the user to edit an existing task.

| ID | Acceptance criterion |
| --- | --- |
| AC-FR003-01 | Submitting a valid edit updates the task fields and returns the updated task. |
| AC-FR003-02 | Editing a non-existent task returns a 404 error. |
| AC-FR003-03 | Submitting invalid edits (empty title, title exceeding 100 characters) returns a 400 error with a validation message. |

### FR-004: Delete a task

The application SHALL allow the user to delete a task.

| ID | Acceptance criterion |
| --- | --- |
| AC-FR004-01 | Deleting an existing task removes it from the list and returns 204 No Content. |
| AC-FR004-02 | Deleting a non-existent task returns a 404 error. |

### FR-005: Change task status

The application SHALL allow the user to change the status of a task.

| ID | Acceptance criterion |
| --- | --- |
| AC-FR005-01 | Setting status to TODO, IN_PROGRESS, or DONE updates the task and returns the updated task. |
| AC-FR005-02 | Setting status to an invalid value returns a 400 error. |
| AC-FR005-03 | The updatedAt timestamp is updated on status change. |

### FR-006: Filter tasks by status

The application SHALL allow the user to filter tasks by status.

| ID | Acceptance criterion |
| --- | --- |
| AC-FR006-01 | Filtering by a valid status returns only tasks matching that status. |
| AC-FR006-02 | Filtering with no filter parameter returns all tasks. |

### FR-007: Search tasks by title

The application SHALL allow the user to search tasks by title.

| ID | Acceptance criterion |
| --- | --- |
| AC-FR007-01 | Searching with a query returns tasks whose title contains the query (case-insensitive). |
| AC-FR007-02 | Searching with an empty query returns all tasks. |
| AC-FR007-03 | Searching with no matching tasks returns an empty list. |

### FR-008: Validate user input

The application SHALL validate all user input before processing.

| ID | Acceptance criterion |
| --- | --- |
| AC-FR008-01 | A title consisting only of whitespace is rejected as empty. |
| AC-FR008-02 | A title exceeding 100 characters (after trimming) is rejected. |
| AC-FR008-03 | A description exceeding 500 characters is rejected. |

### FR-009: Display empty, loading and error states

The application SHALL display appropriate UI states for all conditions.

| ID | Acceptance criterion |
| --- | --- |
| AC-FR009-01 | An empty state is displayed when the task list contains no tasks. |
| AC-FR009-02 | A loading state is displayed while data is being fetched. |
| AC-FR009-03 | An error state is displayed when the API returns a non-2xx response. |

### FR-010: Display task statistics

The application SHALL display summary statistics for the task list.

| ID | Acceptance criterion |
| --- | --- |
| AC-FR010-01 | Statistics reflect the current task data (total, by status, by priority). |
| AC-FR010-02 | Statistics update when the task list changes. |

## 3. Non-functional requirements

| ID | Requirement | Acceptance approach |
| --- | --- | --- |
| NFR-001 | Interactive performance | Measure baseline later; no numerical SLA approved. |
| NFR-002 | Reliable, isolated tests | Independent execution, deterministic fixtures; investigate/report flakes. |
| NFR-003 | Maintainability | Separate application/test code; review scope and boundaries. |
| NFR-004 | Security | RFC 9457 errors; no stack traces or sensitive internals in responses; safe text rendering. |
| NFR-005 | Browser compatibility | Chromium initially; Firefox/WebKit later; pass current supported matrix. |
| NFR-006 | Basic accessibility | Semantic HTML, accessible form labels, keyboard navigation. Advanced tooling deferred from the initial release; 3B.16A/B adds scoped automated checks without claiming full conformance. |
| NFR-007 | Dependency security | Audit from first install, review scripts, verify versions and lockfile; report findings. |

## 4. Task data model

| Field | Type | Constraint |
| --- | --- | --- |
| id | UUID string | Unique; server-generated UUID v4 via crypto.randomUUID(); server-owned |
| title | string | Required; trim before storage and validation; length 1–100 after trimming |
| description | string | Optional; maximum 500 characters; no trimming; omitted remains absent; empty string permitted |
| status | enum | TODO, IN_PROGRESS, DONE; default TODO (D-DM-001) |
| priority | enum | LOW, MEDIUM, HIGH; default MEDIUM (D-DM-002) |
| createdAt | ISO 8601 UTC string | Server-owned; server-generated creation time |
| updatedAt | ISO 8601 UTC string | Server-owned; server-generated update time |

Returned tasks include all server-owned and required fields; description may be absent. POST inputs and PATCH semantics are defined below. All initial design decisions are recorded in section 6.

## 5. API contract

All paths below are relative to the backend base URL. Successful JSON responses use application/json; DELETE 204 has no response body. The following contracts reflect the accepted decisions; application source exists; execution evidence is recorded separately.

| Method | Path | Request | Success | Expected errors |
| --- | --- | --- | --- | --- |
| GET | `/api/health` | None | 200 `{ "status": "ok" }` | 500 |
| GET | `/api/tasks` | Optional `status` and `search` query; no pagination (D-API-003); sort by createdAt desc, id asc (D-DM-004) | 200 `{ "tasks": Task[] }` | 400 (invalid/repeated/unsupported query params), 500 |
| GET | `/api/tasks/:id` | Task ID | 200 `{ "task": Task }` | 400, 404, 500 |
| POST | `/api/tasks` | JSON object: required title; optional description, status (default TODO), priority (default MEDIUM) | 201 `{ "task": Task }` | 400, 500 |
| PATCH | `/api/tasks/:id` | Non-empty JSON object containing supplied mutable fields only | 200 `{ "task": Task }` | 400, 404, 500 |
| DELETE | `/api/tasks/:id` | Task ID | 204, no body | 400, 404, 500 |

`Task` above is schema notation, not literal JSON. Apply the decision register (section 6) consistently:

- List (D-API-002/003, D-DM-004): trim the `search` query; an empty search imposes no restriction. Use literal case-insensitive title substring matching. Combine search and status with AND; reject invalid status, repeated or unsupported query parameters (including pagination) with 400. Sort by `createdAt` descending, then `id` ascending. No description search or priority filtering.
- POST/PATCH (D-API-001/004): only `title`, `description`, `status`, `priority` are mutable. Reject malformed JSON, non-object bodies, unknown/server-owned fields, explicit null and invalid types with 400. PATCH additionally rejects an empty object, preserves omitted fields and validates before mutation; a rejected update must leave the entire task unchanged. An empty description string is allowed and clears an existing description; omitted description is not silently replaced.
- Resource IDs (D-DM-003, D-API-004): server generates UUID v4. For GET/PATCH/DELETE on `/api/tasks/:id`, a malformed UUID returns 400; a valid UUID for a missing task returns 404. POST does not accept a client-supplied ID.
- UI (D-UI-001): accessible confirmation before deletion; cancellation leaves data unchanged. Statistics describe the displayed filtered list (total, by status, by priority). Failed HTTP responses and network failures display a visible error state.

Errors use [RFC 9457 Problem Details](https://www.rfc-editor.org/rfc/rfc9457.html), content type `application/problem+json`. For `about:blank`, use the HTTP status phrase as title. Example validation response (HTTP 400):

```json
{
  "type": "about:blank",
  "title": "Bad Request",
  "status": 400,
  "detail": "Task validation failed.",
  "errors": [{ "field": "title", "message": "Title must not be empty." }]
}
```

`errors` is the documented application extension for field validation failures, with field and message strings; not required for other errors. Actual HTTP status and problem status must agree. Unexpected failures must not disclose stack traces or internal details. Do not invent further response fields or behavior during implementation.

## 6. Decision register

| ID | Status | Decision |
| --- | --- | --- |
| D-001 | ACCEPTED | In-memory repository abstraction; PostgreSQL later. |
| D-002 | ACCEPTED | Single repository with npm workspaces. |
| D-003 | ACCEPTED | React built-in hooks/local state; no external state library. |
| D-004 | ACCEPTED | Root tests/unit, integration, api, e2e. |
| D-005 | ACCEPTED | GitHub Actions. |
| D-006 | ACCEPTED | RFC 9457 Problem Details. |
| D-007 | ACCEPTED | No initial authentication/authorization. |
| D-008 | ACCEPTED | One Playwright worker for shared backend state; isolated workers later. |
| D-009 | DEFERRED | k6/Grafana. |
| D-010 | DEFERRED | PostgreSQL migration tooling. |
| D-DM-001 | ACCEPTED | Default status is TODO. |
| D-DM-002 | ACCEPTED | Default priority is MEDIUM. |
| D-DM-003 | ACCEPTED | Server-generated UUID v4 using crypto.randomUUID(). |
| D-DM-004 | ACCEPTED | Sort by createdAt descending, with ascending id as a deterministic tie-breaker. |
| D-API-001 | ACCEPTED | PATCH preserves omitted fields. Reject empty objects, unknown fields, immutable fields, null values and invalid types. Validate before mutation. Failed updates must not partially modify data. |
| D-API-002 | ACCEPTED | Literal, case-insensitive title substring search. Trim search queries. Empty search means no search restriction. Combine search and status filters using AND. Reject invalid status and unsupported or repeated query parameters with HTTP 400. |
| D-API-003 | ACCEPTED | No pagination in the initial release. |
| D-API-004 | ACCEPTED | POST accepts title, description, status and priority only. Title is required. Status and priority have the approved defaults. Description is optional. Reject unknown fields, explicit null values, malformed JSON, non-object bodies and invalid types. Malformed UUIDs return 400; valid UUIDs for missing tasks return 404. Use RFC 9457 error responses. |
| D-UI-001 | ACCEPTED | Require accessible confirmation before deletion. Cancel leaves data unchanged. Statistics reflect the currently displayed filtered task list, including counts by status and priority. Display a visible error state for failed HTTP responses and network failures. |

Register: 17 ACCEPTED, 2 DEFERRED, 0 pending approval. Changes to accepted decisions or criteria require human approval and synchronized traceability updates. Deferred decisions are outside the initial release. Implementation details not specified here (for example exact ports, package versions, test harness lifecycle, Unicode length counting, and error precedence for simultaneous invalid ID/body) must be settled when relevant; do not silently add business requirements.
