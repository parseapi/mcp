# ParseAPI MCP Server

**One lookup. Or a whole file.**

Verify contact details, research companies and enrich spreadsheets. All from the AI assistant you already use.

[See ParseAPI in action](https://parseapi.com/mcp) · [Local setup](#local) · [Tools](#tools) · [Bulk files](#bulk-files) · [API versions](#api-versions)

## HTTP 2.6.0

This release selects HTTP 2.6.0. For a hostname such as `mail.google.com`, the Domain lookup returns `google.com` and the subdomain `mail`. Registration details can be null. Keep your original hostname if you need to match a result to your input. Holiday calendar JSON no longer includes source lists on date relationships.

The Holiday tools cover a year or a date. Use the HTTP calendar endpoint for date relationships.


## Hosted

Add this server URL to your AI app and sign in with ParseAPI. You can start on the Free plan.

```text
https://mcp.parseapi.com
```

[ChatGPT](https://parseapi.com/mcp#chatgpt) · [Claude](https://parseapi.com/mcp#claude) · [Claude Code](https://parseapi.com/mcp#claude-code) · [Cursor](https://parseapi.com/mcp#cursor) · [VS Code](https://parseapi.com/mcp#vscode) · [Other apps](https://parseapi.com/mcp#mcp)

Your current team role determines what the app can do. Members can run lookups. Owners and admins can also start jobs and use separately billed checks. For lookups only, use `https://mcp.parseapi.com/lookups` with any role.

If a sign-in link expires, choose **Connect** again in your app. Only a team owner or admin can restore an archived connection. Anyone who used it before must reconnect.

### Try a lookup

> Use ParseAPI to look up the capital of Japan.

Open the ParseAPI tool call in your chat. The result should show **Tokyo**.

### Try a file

Use the standard connection as a team owner or admin. In an app that supports file transfers, attach a CSV with a column of phone numbers.

> Which numbers in this file are mobile? Get a ParseAPI quote and wait for my approval before adding carriers and line types.

Review the quote before starting. The finished CSV keeps your original rows and columns, with the results alongside them. [See a sample file and its results](https://parseapi.com/mcp#file-workflow).

Lookups use the requests in your plan. Email verification and phone network checks have separate allowances. [Compare plans](https://parseapi.com/pricing) · [File pricing](https://parseapi.com/bulk#list-pricing)

### Manual configuration

For clients that use `mcpServers`, merge this entry into your configuration. VS Code uses a separate [setup guide](https://parseapi.com/mcp#vscode).

```json
{
  "mcpServers": {
    "parseAPI": { "url": "https://mcp.parseapi.com" }
  }
}
```

For CI or a headless client, use a [secret API key](https://parseapi.com/dashboard/keys) in place of `your-api-key`. Keep the key out of chat and shared repositories.

```json
{
  "mcpServers": {
    "parseAPI": {
      "url": "https://mcp.parseapi.com",
      "headers": { "X-API-Key": "your-api-key" }
    }
  }
}
```

## Local

For a client that runs a local server over stdio, use Node.js 20 or later. Set `PARSEAPI_KEY` to your secret key in the client’s private configuration.

Run `parseapi-mcp@2.1.0` for HTTP API 2.6.0 with `@parseapi/sdk@1.19.0`.

```json
{
  "mcpServers": {
    "parseAPI": {
      "command": "npx",
      "args": ["-y", "parseapi-mcp@2.1.0"],
      "env": { "PARSEAPI_KEY": "your-api-key" }
    }
  }
}
```

## Tools

Full mode includes `discover` for tool metadata and `preflight` for authenticated task estimates. `ip_self` is local only. `time` returns current local time and Unix seconds. It accepts a timezone or coordinates and defaults to UTC when both are omitted. `date` parses the supplied date, or returns today in UTC when omitted. The `timezone` tool also accepts `datetime` and `to`. Every lookup returns the JSON the API serves.

Tools follow the lookup names: `country_states`, `city_search`, `postal_nearby`, `address`, `address_search`, `company_id`, `company_search`, `email`, `card`, `industry`, `industry_search`, `dns`, `asn`, `currency_rate`, and the rest. Text searches take `query`. Company directory search supports one name/domain/ticker/identifier selector or country/exact-SIC discovery filters.

Use `industry` for a NAICS code and `industry_search` for keywords.

Paid Industry profiles include classification `exclusions`, each with a description and linked codes. Generic exclusions can have no linked codes. Omitted or null exclusions in older responses remain unknown. Search results also include `match`: the matched `field` (`name`, `term` or `naics`) and `text`, plus `corrections` with `from` and `to` tokens for typo fallback. Corrections are empty for exact, plural and prefix matches. Direct code lookups omit `match`. Older responses may omit it.

### Example tool arguments

| Tool | Arguments |
|---|---|
| `country` | `{"code":"JP"}` |
| `stack` | `{"domain":"example.com"}` (website technologies and versions by category) |
| `domain` | `{"domain":"example.com"}` (registration status) |
| `dns` | `{"domain":"example.com","type":"TXT"}` |
| `mx` | `{"domain":"example.com"}` |
| `asn` | `{"asn":"AS13335"}` |
| `card` | `{"bin":"424242"}` |
| `country_states` | `{"code":"US"}` |
| `address_search` | `{"query":"1600 Pennsylvania","country":"US","city":"Washington","state":"DC"}` |
| `company_search` | `{"query":"Cloudflare","country":"US"}` |
| `company_id` | `{"company":"co_xw3f22es6cjq"}` |
| `time` | `{}` (UTC now) |
| `time` | `{"timezone":"America/New_York","datetime":"2026-09-05T09:00:00","to":"Asia/Tokyo"}` |
| `time` | `{"lat":40.71,"lon":-74.01}` |
| `time` | `{"timezone":"UTC","to":["America/New_York","Asia/Tokyo"]}` |
| `time_zones` | `{"query":"New York"}` |
| `time` | `{"timezone":"America/New_York","datetime":"2026-11-01T01:30:00","to":"UTC","disambiguation":"later"}` |
| `date` | `{"date":"03/04/2026","format":"dmy"}` |
| `elevation` | `{"lat":35.2271,"lon":-80.8431}` |
| `elevation` | `{"points":"35.2271,-80.8431\|40.7128,-74.006"}` |
| `elevation` | `{"path":"35.2271,-80.8431\|35.5951,-82.5515","samples":100}` |

## Time and time zones

Time uses `disambiguation` only for an offsetless `datetime` with `to`. The default `compatible` selects the earlier repeated time or advances a skipped time. `earlier` and `later` choose the respective instant. `reject` returns `ambiguous_time` for repeated times and `nonexistent_time` for skipped times. Prefer it for user-entered appointments. Ask for an explicit offset or the user's choice before retrying a rejected local time. Explicit offsets select an instant directly.

Time includes `resolution` when a source wall time needs interpretation. Resolution reports `kind` (`unique`, `overlap` or `gap`), `policy`, signed `adjustment_seconds`, and chronological `alternatives` with exact local `datetime`, Unix seconds and UTC offset. Unique wall times have no alternatives. Explicit-offset timestamps, current clocks, non-conversion lookups and unknown source zones omit resolution.

Time accepts one destination ID or an array of up to ten in `to`. A conversion returns an ordered `to` array, including duplicates. Unknown destination IDs return `not_found`. Use `time_zones` to find supported IDs. An empty search returns `zones: []`.

`time` accepts one explicit IP, city, country, IATA airport, ICAO airport, port UN/LOCODE or address input. Country/state may narrow city or address. Address point lookup currently requires US country context. Port reference coverage is a reviewed subset of UN/LOCODE. Hosted calls never infer the user's IP from the server. Ambiguous or missing inputs return null clock fields and `location` candidates. Ask for the missing context or let the user choose rather than selecting a candidate silently.

`time_zones` can filter by country, IANA area, exact offset, abbreviation, DST at an instant or DST occurrence during the UTC calendar year. It preserves explicit false filters. The result gives the evaluation `datetime` and a `zones` array of records. Abbreviations return candidate zones. Source clock profiles include standard and signed seasonal offsets plus actual DST-season transition boundaries. Negative seasonal adjustments and null boundaries retain their meaning.

## Elevation

Elevation accepts exactly one of `lat` and `lon`, `points`, or `path` with `samples`. A point list supports up to 512 coordinates as `lat,lon` pairs separated by `|`, or `enc:` followed by a Google encoded polyline, with at most 12000 characters. The `points` response array preserves input order and duplicate coordinates. Each sample includes meters, feet and grid resolution in meters. Unknown samples stay null. A list uses one pooled request, with JSON POST selected automatically for long URLs.

A path uses the same string formats with 2-512 vertices and a required integer `samples` count from 2 to 512. The response `points` include both endpoints, spaced uniformly by cumulative great-circle distance along the path. Each segment follows the shortest arc. A segment with antipodal endpoints is rejected because it does not define a unique arc. A path uses one pooled request. `samples` is invalid with a single coordinate or a point list.

## Postal codes and addresses

Australian `postal` results include suburb choices in `localities`. Display `city_name` and use a non-null `city` for lookup. Each choice also includes `state` and `state_name`. Null or an omitted field means unknown, while `[]` means the reviewed reference has no eligible choices. A single choice can have a null City key. Ask for the user's suburb choice and preserve manual entry. These are geographic choices, not mailing-address verification. AU Postal tool results include a separate source notice after the JSON. [G-NAF source, adaptations and licence](https://parseapi.com/legal/attribution#postal-au).

Address lookup returns standardized components and registration status for the US and France. `address_search` also accepts `postal` and `ip` to narrow or rank matches. French search needs `country: "FR"` and either `postal` or `city`.

## Company search

Call `company_search` with one selector such as `query`, `domain`, `ticker` or `identifier`. Use `exchange` with a ticker and `authority` with an identifier. Pass the chosen `company` to `company_id`. Earlier City and Company calls using `id` still work. Supply one spelling per call. To continue a search, take the `cursor` query value from the returned `next` path and repeat the same search options. The last page has `next: null`. Eligible profiles include available fields such as `founded` (year), `social_profiles` and dated employee counts. Use identifier search for national registration numbers.

To find companies by country or industry, pass `country`, `industry` or both. For example, `{"country":"US","industry":"0700"}` keeps the four-digit SIC code intact. The optional `industry_type` accepts `"sic"` only when you supply `industry`. Empty requests and multiple identity selectors are rejected. Country means the profile country. Filters intersect, unknown values do not match, and the same filters and limit must accompany a returned cursor. Filter-only candidates carry `match: { "field": "filters", "value": null }`.

## Errors and retries

Ordinary lookups retry up to twice after a transient failure. A valid `Retry-After` is honored when the wait is at most five seconds; longer waits return the API error immediately without retrying early. When the response supplies this header, the error includes `retry_after` with its original seconds or HTTP-date value. Metered lookups default to no retries. Cancelling a tool call cancels the pending SDK request.

Errors come back as JSON with a machine-readable `code`. Branch on `code`, never on message text. A miss is `not_found`. No key is `invalid_api_key`.

## Agent discovery

Ask `discover` what an operation can determine before making a lookup:

```json
{ "operation": "email" }
```

The result includes the actual input schema and reviewed policies for capabilities, freshness, uncertainty, billing units, credential types and retries. Both JSON text and MCP `structuredContent` carry the same result. The `policy_operations` list names the operations with reviewed policies. Other operations return their input schema with `policy: null`. Field meanings are specific to each operation. An unknown result is not automatically a reason to retry.

Use `{ "query": "mailbox" }` to find operations. Search returns up to five summaries by default. `detail: "full"` includes schemas and policies. Use `limit` and the returned `next_offset` to page through results. Metadata calls make no API requests and consume no lookup units. Hosted HTTP still requires its existing authentication before discovery.

Policies describe the API contract. `effective_access: "not_evaluated"` and `pricing: "not_quoted"` mean discovery has not inspected the credential's permissions, remaining allowances or accepted rates. Use `preflight` for those account-specific estimates. A read-only lookup can still consume a paid unit.

Call `preflight` with a secret key and operation counts before spending:

```json
{
  "operations": [{ "operation": "email_verify", "count": 100 }],
  "budget_usd": "2.50"
}
```

Use `email` for basic checks and `email_verify` for metered mailbox verification. Preflight accepts up to 20 rows and 100,000 total lookups. It needs no lookup inputs or personal data. Check `permitted`, `cost.status`, `capacity` and `budget.within_maximum` together. Monetary values are decimal strings. The maximum assumes included Email checks are exhausted. The projection uses currently unallocated included checks. Unknowns stay null. Both use the credential's accepted rates.

The estimate allows up to three attempts per ordinary lookup and one per metered lookup. Extra calls or retries require a new estimate. Capacity can change with concurrent work. Preflight reserves no units or money, performs no paid checks, and does not enforce the supplied budget. It uses the normal request rate limit. Subscription fees, tax and model costs are excluded.

For a compact tool catalog, set `PARSEAPI_MCP_MODE=compact` on the MCP process:

```bash
PARSEAPI_MCP_MODE=compact node dist/stdio.js
```

Set `PARSEAPI_KEY` in the process environment for lookups. Compact mode groups named lookups under `discover` and `lookup`. Preflight, Task and Bulk keep their tools. After discovering an operation, pass its exact name and arguments:

```json
{ "operation": "country", "arguments": { "code": "US" } }
```

`lookup` uses the same input validation, cancellation, version pin, SDK and billing behavior as the named tools. It executes one operation and cannot run arbitrary code or request arbitrary URLs. Full mode is the default and preserves existing named lookup calls. The same process setting supports self-hosted HTTP.

The package includes the tool catalog. You can build the server without downloading the catalog or checking out a separate API repository.

## Bulk files

Agents can process a whole CSV using five tools in either catalog mode:

| Tool | Action |
|---|---|
| `bulk_prepare_upload` | Create an account-owned job and get a private upload URL from the filename and exact byte count. |
| `bulk_preview` | Confirm the upload, analyze detected columns, select checks and get a sample and quote. |
| `bulk_start` | Start the current quote within the user's approved `max_cost_cents` in USD cents. |
| `bulk_status` | Read progress and any required user action. |
| `bulk_result` | Get a private download URL for the finished file. |

Existing integrations can still call `bulk_upload` for the same preparation step.

The agent needs a file-capable runtime. Transfer the CSV bytes directly to `upload_url` with `upload_headers` using HTTP PUT. Convert Excel or Numbers to CSV in that runtime first. Tool arguments contain file metadata and job IDs. They accept no file contents, base64, source URLs or server filesystem paths.

First call `bulk_preview` with the upload's `id` and no `checks` to confirm the completed upload and request analysis. Poll `bulk_status` until `job.status` is `quoted`. Then call `bulk_preview`, optionally passing `checks`, such as `["email", "phone", "ip"]`, to select operations present in the detected columns. Changing the selection requests analysis again. Repeat status and preview until the response includes a current `quote`. Inspect the sample and required setup before starting.

`bulk_start` requires that `id`, `quote.id` as `quote_id` and the user's approved `max_cost_cents`. Zero permits only zero additional cost. The server verifies the quote and ceiling. Paid jobs return a payment handoff when needed, and the tool does not charge a saved card. Keep the same job, quote and ceiling when recovering a start request. A lost create response must not trigger a blind second upload.

Fetch the finished `download_url` directly without an API key header. URLs expire and are private capabilities. File contents stay outside model context unless the user separately asks the agent to inspect them. Preserve the original columns and unknown answers in the customer's follow-up task.

Existing Bulk job URLs remain shareable. Treat job IDs and download URLs as file-access capabilities.

The existing API key or OAuth connection owns these jobs. The website origin can be configured with `PARSEAPI_WEB_URL`, independently of the lookup API origin.

## Display language

Use `lang` to request translated display names on supported tools. For example, call `country` with `{"code":"DE","lang":"fr"}` for French names. Translation coverage varies. IDs, native names, numbers and input parsing stay the same. Omit `lang` to use the default language.

## Optional detail

Country Core contains the everyday reference: `name`, `name_full`, `name_local`, demonym, `iso_alpha3` and `iso_numeric` country identifiers, continent, region and subregion, currency, calling code, `flag`, language and timezone codes, borders, bloc memberships and `capital: { name, city, latitude, longitude }`. Paid profiles include specialist detail, including population, total area and national statistics. `gdp_usd` and `gdp_per_capita_usd` are current US dollars; `population_growth_percent`, `urban_population_percent` and `internet_users_percent` use a 0–100 percent scale (growth can be negative or exceed 100). GDP per person and these three percentages round once to two decimals in the API response. `elevation_average` is average terrain elevation in meters; `lowest_point.elevation` and `highest_point.elevation` keep their point-specific meaning. Unknown stays null and a known zero stays zero. Country tax references are grouped once as `tax: { name, rate }`; the rate remains a percentage. Read capital from the Core object and read optional tax references from `tax.name` and `tax.rate` on that same resource.

Country includes `postal_format` and `postal_regex` on every plan by default. `postal_format` is an input hint based on one example, not a complete mask. `postal_regex` checks syntax, not whether a code exists or receives mail. Unavailable values are null.

Call the tool with its ordinary inputs. The account’s plan determines the profile fields it receives. Use `email_verify` for metered mailbox verification. Carrier and HLR return the purchased result in the same metered unit.

Search detail belongs to each returned entity. Time conversion puts target display detail in `to`; only the source returns `next_dst`. Name core parsing needs no dictionary lookup. Paid Name profiles also include flat `short`, `directory`, and `initials`. Optional `name_locale` selects CLDR formatting rules, defaults to `en`, and leaves parsing and gender context unchanged. Unavailable formatting is null, and older responses may omit these fields. Country, State and Postal tax references are in a root `tax` object when the optional detail is available.

## Stack API

Call the `stack` tool:

```json
{"domain":"example.com"}
```

Stack checks static homepage HTML and response headers. It returns the checked URL, original `checked_at` time and eight technology arrays.

`cms`, `servers`, `frameworks`, `ecommerce`, `analytics`, `chat`, `payments` and `hosting` are arrays because a site can use several technologies in each category. Each entry contains `technology`, `name` and nullable `version`. Technology codes are open strings. A successful check uses empty arrays for categories with no matches. When no HTML page could be checked, `checked_at` and all categories are null. Unknown or conflicting versions are null. Detections describe the checked homepage.

Successful checks may be reused for up to 24 hours. `pretty` optionally formats the wire JSON. Stack uses your plan's request allowance and the API version selected by this client.

The `stack` tool allows 35 seconds per attempt for a first check. MCP cancellation still aborts the request.

## Emoji catalog additions

Resolve Unicode emoji or a named shortcode, search or browse a bounded catalog,
parse emoji positions in text, and convert between Unicode and a selected shortcode source.
The ordinary lookup remains four fields:

```http
GET /emoji/rocket
```

```json
{"emoji":"🚀","name":"Rocket","shortcodes":[":rocket:","rocket"],"category":"Travel & Places"}
```

Paid plans include Unicode facts, keywords, tone families and available artwork automatically.
Core values stay unchanged. Text parsing returns `emojis` with UTF-16 `positions`;
conversion returns `text` and unresolved tokens with positions and reasons.

The compact JSON catalog contains offline identity, qualification-form and
shortcode indexes. Use `lang` for localized names and keywords. Metadata and
shared source notices are included in the catalog. Read an individual emoji
on an eligible plan for its artwork links. Artwork supports Google Noto, Twemoji
and OpenMoji, with real SVG/PNG availability and immutable first-party URLs.
A device's emoji font remains the ordinary display.

## Canonical City operations

Read `cities` for City search and browse, `nearby` for nearby results, and `next` for the following page. Repeat the query with the cursor value from that path. A null path ends pagination.

```json
{"operation":"city_search","arguments":{"query":"Viena","match":"fuzzy","max_distance":1}}
```

Each route retains its default response. Country inclusion/exclusion sets, timezone sets, inclusive population and meter-elevation bounds, stored-center `bbox` and signed multi-key sorting are available for collections. Unknown numeric facts do not match range filters.

Search defaults to prefix matching. Exact and fuzzy matching are explicit; fuzzy accepts maximum edit distance 1 or 2 and returns `match` evidence about the matched name. Review a fuzzy choice before storing its ID.

Reviewed children, ancestors and siblings use canonical lists with partial relationship coverage. Empty data does not prove there are no geographic relatives. Children/siblings accept page controls; ancestors do not. Distance reports great-circle kilometers and miles between stored centers: zero is known zero, null is unknown, and it does not imply travel time or containment.

An ambiguous City name returns HTTP 409 `ambiguous_city` with `matches`. Ask the caller to choose a place. Pass the selected `city` as the `city` argument to `city_id` or `city_nearby`, or repeat the name lookup with a narrower geographic scope.

[Check City coverage by country](https://parseapi.com/city#coverage).

City includes reviewed official name forms as `name_romanized` and `romanization_language` (camelCase in Swift/Kotlin). Current reviewed forms cover 20 Japanese whole-city aliases in ja-Latn. Missing or conflicting forms stay null; ASCII folding is not substituted for an official form.

Conditional `If-None-Match` reads and GeoJSON currently use HTTP directly. A matching City ETag returns 304 without a body; ordinary billing and rate limits apply. These JSON client methods do not supply conditional-cache handling.

## IP addresses

Paid IP profiles include supported approximate location, `state_name`, `postal`, `latitude`, `longitude`, `timezone`, routed `network`, `asn_type` and public `proxy` status. Missing facts remain null. Coordinates describe range geography, not device GPS. `asn_type` classifies the origin network, not subscriber connection technology. Proxy/VPN false means unlisted. Optional fields are omitted without profile access.

## ISO identifiers

Country uses `iso_alpha3` and `iso_numeric`, State uses the full
`iso_code` such as `US-CA`, Language uses `iso_alpha3`, and Currency
uses `iso_numeric`. County lookup and State county-list items include nullable
`iso_code` for an exact recorded ISO 3166-2 assignment; unsupported assignments stay null. Primary `country`, `state`, `language` and `currency` codes
keep their meaning. Results retain the selected API contract's exact keys,
values, nulls and nesting. Earlier server contracts retain their earlier ISO
spellings. Use the existing lookup methods for each resource.

## API versions

Version 2.0.0 keeps HTTP API 2.5.0. Refresh the tool list and use `county`, `state_counties`, `industry` and `industry_search` in place of `district`, `state_districts`, `naics` and `naics_search`, respectively. Existing installations keep their version.

This release sends `X-API-Version: 2.6.0` on API tool calls and retries over both stdio and HTTP. Discovery reports the same version. The hosted service uses its deployed package.

For local stdio, pin the MCP package version in your app configuration. Review the [changelog](https://github.com/parseapi/mcp/blob/main/CHANGELOG.md) and test new releases before upgrading. A newer package can select a different API contract. Individual tool calls have no version argument.

MCP packages older than 1.0.0 keep their existing behavior and use the team's default. Keep that default unchanged while older applications depend on it. Rolling back to a package without a version header restores the team default, so rollback only restores the old contract when that default has stayed unchanged. See [API versions and migration](https://parseapi.com/docs/versioning).

## Follow an IP to its city

In HTTP 2.6.0, an IP result with city detail includes `city_name` for display and `city` for lookup. Pass a non-null `city` directly to the City lookup. The City response returns the same key in `city` and the display name in `name`. When only the name is known, `city` is null. Free keyed IP lookups omit both fields. HTTP 2.4.0 callers continue to receive the IP label in `city` and the City key in `id`.

In 2.6, Address, Carrier and company addresses also use `city_name` for display and `city` for lookup. Carrier describes the number’s rate center. A null key means there is no verified link. Point uses `nearest.city`, Time uses `location.city`, and capitals and county seats use `capital.city` and `seat.city`. City lists use `city` and `parent.city`. Company profiles, search results and lookup choices use `company`. Follow `parent.company` for the parent profile. Earlier clients keep their existing fields.

On an ambiguous lookup, use the selected match’s `city` or `company` to fetch the full record.

Postal 2.6 uses the same City key. For example, `/postal/1011AB?country=NL` returns `city: "city_9zs9vgmwsdqp"` and `city_name: "Amsterdam"`. Display `city_name` or its native form, `city_name_local`. A null key means the locality has no verified City link. Nearby results, distance endpoints and individual choices on shared postcodes also use `city` and `city_name`. In 2.4, Postal uses `city` for the label and `city_local` for its native form.

## Capital coordinate migration

Country and State capital coordinates use `latitude` and `longitude`. Update
`capital.lat` and `capital.lon` reads to `capital.latitude` and
`capital.longitude` when adopting this release.

## Postal and Weather response corrections

In API 2.1, Postal `property_tax` contains `annual_median`; tax is grouped under `tax` with `name`, `rate` and component rates. Weather minute rows use `precipitation_rate` (mm/h) and `precipitation_rate_in` (in/h). Historical `history.precipitation` and `precipitation_in` remain daily totals. Unavailable Weather collections remain `null`; a known empty collection remains `[]`. MCP returns these API values unchanged. Existing clients reading the earlier minute keys must update those reads when using API 2.1.0; frozen 1.0.0 is preserved.

## Upgrading tools to HTTP 2.4

Remove explicit depth and detail arguments. Use `email` for validation and `email_verify` for metered mailbox verification. Use `registered` on Domain and `assigned` and `reachable` on HLR. A null verdict means unknown. On UserAgent, read the software identity from `client`. For ambiguous lookups, use the supplied `matches` or, for Postal, `countries` to choose the next request.

## County migration: HTTP API 2.2

County is the public name for counties and comparable administrative areas internationally. Use `county` and the State counties operation. Read `county`, `county_name`, `county_name_local` and `counties` in affected geography results; City `capital_of` uses `county` for this administrative level. Actual local types such as `department` and `district` retain their meaning.

Use `county` for one county and `state_counties` for the list. Both include `iso_code` when available. Older installed packages keep their existing API contract.

## Development

```bash
npm install
npm run typecheck
npm test          # builds and tests with mocked fetch and in-memory MCP
npm run eval:agents # offline benchmark self-test, no model or live API calls
npm run smoke     # stdio + http, includes live API authentication checks
npm run serve     # http on :8080
```

Offline tests pin the public tool names and argument schemas in `test/public-api.json`, exercise every operation and query option, and verify errors, retries and cancellation. Review baseline changes as public API changes. Publishing runs typecheck and offline tests first.

The [agent benchmark](https://github.com/parseapi/mcp/blob/main/eval/README.md) compares full and compact discovery on fixed tasks with synthetic API responses. Its scripted reference run verifies the harness and grading, not agent completion quality. Model tokens and cost remain null until an adapter supplies measured usage. Fixture billing is simulated and always labeled separately from live charges.

MIT licensed.
