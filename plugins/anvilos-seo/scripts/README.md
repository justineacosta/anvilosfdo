# Anvilos SEO Utilities

All scripts in this initial package operate on local files or supplied exports. None of them performs a website crawl or external API request.

| Script | Purpose |
|---|---|
| `url_safety.py` | DNS/IP preflight for an http/https URL; does not fetch |
| `sitemap_audit.py` | Parse and validate a local XML sitemap file |
| `jsonld_audit.py` | Extract and syntax-check local JSON-LD blocks |
| `meta_audit.py` | Inspect title, description, canonical, H1, language, viewport and meta robots (flags `noindex`) in local HTML |
| `robots_audit.py` | Parse a local robots.txt into groups and directives |
| `hreflang_audit.py` | Check local hreflang declarations: duplicates, code format (ISO 639-1, ISO 15924, ISO 3166-1), `x-default` and a self-reference to the page's canonical |
| `link_extract.py` | Extract links and basic anchor indicators from local HTML |
| `gsc_csv_summary.py` | Summarize supplied Search Console CSV rows/totals |

A future fetch/crawl extension must implement authorization/scope, robots and rate-limit controls, DNS pinning/rebinding defense, redirect revalidation, response size/time limits, content-type checks, and safe storage before it is enabled.
