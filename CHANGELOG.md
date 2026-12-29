# Changelog

## 2.1.0

This release selects HTTP 2.6.0. For a hostname such as `mail.google.com`, the Domain lookup returns `google.com` and the subdomain `mail`. Registration details can be null. Keep your original hostname if you need to match a result to your input. Holiday calendar JSON no longer includes source lists on date relationships.

## 2.0.0

Install with `npx -y parseapi-mcp@2.0.0`. Existing npm channels stay pinned. The HTTP API stays at 2.5.0.

- Hosted OAuth checks access on every request. The lookup-only endpoint offers 54 tools and requires its own OAuth connection. It does not accept API keys or full-access tokens, run file jobs or perform separately metered checks.
- The standard connection follows your current team role. Members can run lookups. Owners and admins can also run file jobs and metered checks. Archiving a connection ends access for everyone using it. An owner or admin must approve restoration, then each user must sign in again.
- Clients can now identify metered checks and other operations that may incur charges as irreversible. Refresh the tool list after changing roles.
- Breaking change for named tools and compact lookups. Replace `district` with `county`, `state_districts` with `state_counties`, `naics` with `industry` and `naics_search` with `industry_search`. Refresh cached tool lists.
- County readers should use `county`, `county_name`, `county_name_local` and `counties` in place of the corresponding district keys. County results include nullable `iso_code`. Local administrative types such as `district` and NAICS data fields are unchanged.

## 1.16.0

Select HTTP API 2.5.0. Read IP and Postal labels from `city_name` and native Postal labels from `city_name_local`. Pass a non-null `city` to City. Read the City key from `city` instead of `id`.

## 1.15.1 — 2026-12-10

- Company search accepts a four-digit SIC code in `industry`. Existing callers may still pass `industry_type: "sic"`. HTTP API 2.4.0 and SDK 1.17.0 remain selected.

## 1.15.0

- Select HTTP API 2.4.0 in stdio and HTTP. The tools follow the new response and pagination contracts. Check saved tool inputs and response readers before upgrading.

## 1.14.4 — 2026-12-08

- Use the canonical /agent routes for preflight and task tools, and use those route names in the operation catalog. Tool names, tool inputs and the API 2.2 pin are unchanged.

## 1.14.3 — 2026-11-30

- The HTTP server serves its crawler policy on GET and HEAD. Phone tool descriptions clarify which details each lookup returns and when plan access applies.

## 1.14.2 — 2026-11-29

- Updated the MCP protocol dependencies, compiler and build tools.

## 1.14.1 — 2026-11-16

- Use the GET-based SDK and canonical lookup guidance. Tool names, inputs, response passthrough and API 2.2 selection are unchanged. Existing API POST calls remain supported.

## 1.13.0 — 2026-11-02

- Select API `2.1.0` through the existing client factory. Requested profile detail uses natural field homes instead of a response `.deep` bag.
- **Breaking field-read migration:** update existing `.deep` reads, User-Agent identity objects and Postal/Weather detail reads with your application code. This minor version changes existing field reads; upgrade the SDK and application code together.
- Request email verification separately. Carrier and HLR lookups return the full result for the selected check. Existing Form and Bulk integrations and saved results are unchanged.
- Time success returns a compact matched `location`; ambiguity choices remain explicit. Omit unused `resolution`, City match `source`/`edit_distance`, and Holiday JSON calendar fingerprints. Update readers that relied on those removed fields.
- Keep optional fields absent when unrequested/unavailable and preserve `null`, `false` and `0`. See [API versions and migration](https://parseapi.com/docs/versioning).

## 1.12.3 — 2026-11-01

- Correct non-Card descriptions of existing optional Deep access; preserve tool inputs, handlers and API response JSON.

## 1.12.2 — 2026-10-31

- Clarify Weather minute precipitation rates and preserve historical daily totals, nullable collections and raw JSON on both transports.
- Verify compact Postal property tax without changing the Postal API response.
- Use JavaScript SDK 1.13.2; keep every tool, input, entitlement and API selector unchanged.

## 1.11.1 — 2026-10-27

- Describe the latest available Country Deep statistics; existing tools and inputs are unchanged.

## 1.10.0 — 2026-10-15

- Add City spelling search, reviewed hierarchy and relationships, coordinate-nearby lists and city distance tools.
- Keep existing tool names and default City responses; add geographic filters and predictable continuation.
- Use `@parseapi/sdk` 1.11.0.

## 1.9.5

- Align tool descriptions and discovery with the cleaned API responses while retaining useful facts and required notices. Existing calls and request options stay unchanged.

## 1.9.2 — 2026-10-12

- Correct the reported MCP server version and read it from the package manifest to prevent drift. Emoji tools and SDK dependency remain unchanged.

## 1.9.1 — 2026-10-12

- Add Emoji search/browse, categories, catalog, metadata, parsing and conversion; keep existing lookup calls and response decoding compatible.
- Support optional SVG/PNG artwork and translated names. Preserve API 2.0.0 selection, plans and existing non-Emoji behavior.
- Add the matching Emoji tools using JavaScript SDK 1.10.1; retain existing tools and hosted authentication.

## 1.8.0 — 2026-09-29

- Add Company stable-ID lookup, candidate search and coverage for the current public-company cohort.
- Preserve existing Company calls and all published compatibility methods.
- Add optional Tariff edition and date selectors.

## 1.7.1 — 2026-09-27

- Add readable tool titles in MCP clients. Tool names, arguments, results, authentication and billing behavior are unchanged.
- Add maintainer metadata for the source repository.

## 1.7.0 — 2026-09-25

- Add Bank diagnostics, POST requests, requirements and explicit US ACH helpers; Card Core and optional Deep; Provider; Industry; and Vehicle.
- Preserve published IBAN, BIN, NPI, NAICS and VIN methods and response types alongside the new names.
- Respect long Retry-After responses without retrying early and expose the raw header as optional error metadata.
- Time, Tariff, Postal and Elevation lookups are unchanged.

## 1.6.0 - 2026-09-24

Adds Time location inputs and explicit ambiguity candidates, filtered timezone discovery, multiple conversion targets, wall-time disambiguation, and standard/seasonal offset detail. Existing Timezone methods and API 2.0.0 selection remain unchanged.

## 1.5.0 - 2026-09-24

Adds Elevation point lists and evenly spaced paths with strict exclusive selectors across full and compact catalogs. Uses JavaScript SDK 1.5.0 or later; API contract remains 2.0.0.

## 1.4.0 - 2026-09-24

Adds Australian Postal suburb choices while preserving null, empty, and ambiguous results. Existing calls, compact nearby/distance responses, and API contract `2.0.0` remain unchanged.

Includes the G-NAF source notice for Australian Postal results and uses JavaScript SDK 1.4.0 or later.

## 1.3.0

Adds the Stack site inventory tool with eight technology category arrays and explicit page coverage. Uses JavaScript SDK 1.3.0 or later. Existing tools and API contract `2.0.0` remain unchanged.

## 1.2.0 - 2026-09-20

Email deep results now include nullable suggested first name, no-reply flag, plus-address tag, mail provider, verification status and reason. Existing lookup calls, retry defaults and API contract `2.0.0` remain unchanged. Missing details remain unknown, and suggested names do not verify identity.

Agent discovery and task preflight from 1.1.0 remain available.
