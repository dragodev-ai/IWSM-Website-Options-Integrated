"""Comprehensive 16-Pillar Technical SEO, Core Web Vitals Asset & Access Log Analyzer for IWSM Website."""
from __future__ import annotations

import argparse
import json
import re
import sys
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parent.parent
HTML_PAGES = ["index.html", "reviews.html", "strategy-builder.html"]


class PageInspector(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.lang = ""
        self.in_title = False
        self.title = ""
        self.metas: list[dict] = []
        self.links: list[dict] = []
        self.anchors: list[dict] = []
        self.images: list[dict] = []
        self.headings: list[tuple[str, str]] = []
        self.jsonld: list[str] = []
        self._cur_heading: str | None = None
        self._cur_heading_txt: list[str] = []
        self._in_jsonld = False
        self._jsonld_buf: list[str] = []
        self._cur_a: dict | None = None
        self._cur_a_txt: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        t = tag.lower()
        d = {k.lower(): (v or "") for k, v in attrs}
        if t == "html":
            self.lang = d.get("lang", "")
        elif t == "title":
            self.in_title = True
        elif t == "meta":
            self.metas.append(d)
        elif t == "link":
            self.links.append(d)
        elif t == "img":
            self.images.append(d)
        elif t in ("h1", "h2", "h3", "h4", "h5", "h6"):
            self._cur_heading = t
            self._cur_heading_txt = []
        elif t == "script" and d.get("type", "").lower() == "application/ld+json":
            self._in_jsonld = True
            self._jsonld_buf = []
        elif t == "a":
            self._cur_a = d
            self._cur_a_txt = []

    def handle_endtag(self, tag: str) -> None:
        t = tag.lower()
        if t == "title":
            self.in_title = False
        elif t == self._cur_heading:
            self.headings.append((t, " ".join("".join(self._cur_heading_txt).split())))
            self._cur_heading = None
        elif t == "script" and self._in_jsonld:
            self.jsonld.append("".join(self._jsonld_buf).strip())
            self._in_jsonld = False
        elif t == "a" and self._cur_a is not None:
            self._cur_a["text"] = " ".join("".join(self._cur_a_txt).split())
            self.anchors.append(self._cur_a)
            self._cur_a = None

    def handle_data(self, data: str) -> None:
        if self.in_title:
            self.title += data
        if self._cur_heading:
            self._cur_heading_txt.append(data)
        if self._in_jsonld:
            self._jsonld_buf.append(data)
        if self._cur_a is not None:
            self._cur_a_txt.append(data)


def audit_pages(root: Path) -> dict:
    pages_report = {}
    all_referenced_assets: set[str] = set()

    for fname in HTML_PAGES:
        p = root / fname
        raw = p.read_text(encoding="utf-8", errors="ignore")
        ins = PageInspector()
        ins.feed(raw)

        title = " ".join(ins.title.split())
        desc = next((m.get("content", "") for m in ins.metas if m.get("name", "").lower() == "description"), "")
        robots_meta = next((m.get("content", "") for m in ins.metas if m.get("name", "").lower() == "robots"), "")
        og_tags = {m.get("property", "").lower(): m.get("content", "") for m in ins.metas if m.get("property", "").lower().startswith("og:")}
        tw_tags = {m.get("name", "").lower(): m.get("content", "") for m in ins.metas if m.get("name", "").lower().startswith("twitter:")}
        canonicals = [l.get("href", "") for l in ins.links if "canonical" in l.get("rel", "").lower().split()]
        hreflangs = [{"hreflang": l.get("hreflang", ""), "href": l.get("href", "")} for l in ins.links if l.get("hreflang")]
        preloads = [l for l in ins.links if "preload" in l.get("rel", "").lower().split()]

        h_counts = Counter(h[0] for h in ins.headings)
        h1_texts = [h[1] for h in ins.headings if h[0] == "h1"]

        missing_alt = [im.get("src", "") for im in ins.images if "alt" not in im]
        missing_wh = [im.get("src", "") for im in ins.images if not im.get("width") or not im.get("height")]
        non_webp_imgs = []
        broken_imgs = []
        for im in ins.images:
            src = unquote(im.get("src", "").split("?")[0])
            if not src or src.startswith(("http://", "https://", "data:")):
                continue
            all_referenced_assets.add(src)
            fp = root / src
            if not fp.is_file():
                broken_imgs.append(src)
            elif fp.suffix.lower() in (".png", ".jpg", ".jpeg"):
                non_webp_imgs.append({"src": src, "kb": round(fp.stat().st_size / 1024, 1)})

        # Check internal & external links
        internal_links = []
        external_links = []
        unsafe_ext = []
        for a in ins.anchors:
            href = a.get("href", "").strip()
            if not href or href.startswith(("mailto:", "tel:", "javascript:")):
                continue
            if href.startswith(("http://", "https://")):
                external_links.append(href)
                if a.get("target") == "_blank" and "noopener" not in a.get("rel", "").lower():
                    unsafe_ext.append(href)
            else:
                internal_links.append(href)

        parsed_schemas = []
        schema_errors = []
        for blob in ins.jsonld:
            try:
                obj = json.loads(blob)
                if "@graph" in obj:
                    parsed_schemas.extend(x.get("@type") for x in obj["@graph"] if isinstance(x, dict))
                else:
                    parsed_schemas.append(obj.get("@type"))
            except Exception as exc:
                schema_errors.append(str(exc))

        pages_report[fname] = {
            "lang": ins.lang,
            "title": title,
            "titleLen": len(title),
            "metaDescription": desc,
            "metaDescriptionLen": len(desc),
            "robotsMeta": robots_meta,
            "canonicals": canonicals,
            "hreflangs": hreflangs,
            "ogTags": og_tags,
            "twitterTags": tw_tags,
            "preloadCount": len(preloads),
            "headingCounts": dict(h_counts),
            "h1Texts": h1_texts,
            "imageCount": len(ins.images),
            "missingAltCount": len(missing_alt),
            "missingWidthHeightCount": len(missing_wh),
            "missingWidthHeightSample": missing_wh[:15],
            "nonWebpImageCount": len(non_webp_imgs),
            "nonWebpImages": sorted(non_webp_imgs, key=lambda x: -x["kb"])[:25],
            "brokenImages": broken_imgs,
            "internalLinkCount": len(internal_links),
            "externalLinkCount": len(external_links),
            "unsafeExternalLinks": unsafe_ext,
            "schemaTypes": parsed_schemas,
            "schemaErrors": schema_errors,
        }

    # Also scan CSS & JS for non-WebP image references
    code_non_webp = {}
    for pat in ("css/*.css", "js/*.js"):
        for f in root.glob(pat):
            if f.stat().st_size > 2_000_000:
                continue
            txt = f.read_text(encoding="utf-8", errors="ignore")
            for m in re.findall(r"(?:assets|BANNERS)/[A-Za-z0-9_./% -]+\.(?:png|jpg|jpeg)", txt, re.I):
                rel = unquote(m)
                fp = root / rel
                if fp.is_file():
                    code_non_webp[rel] = round(fp.stat().st_size / 1024, 1)

    return {
        "pages": pages_report,
        "codeNonWebpRefs": sorted(
            [{"path": k, "kb": v} for k, v in code_non_webp.items()],
            key=lambda x: -x["kb"],
        ),
        "robotsTxtExists": (root / "robots.txt").is_file(),
        "sitemapXmlExists": (root / "sitemap.xml").is_file(),
        "llmsTxtExists": (root / "llms.txt").is_file(),
        "llmsFullTxtExists": (root / "llms-full.txt").is_file(),
    }


LOG_LINE_RE = re.compile(
    r'(?P<ip>\S+)\s+\S+\s+\S+\s+\[(?P<time>[^\]]+)\]\s+"(?P<method>\S+)\s+(?P<path>\S+)\s+[^"]+"\s+(?P<status>\d{3})\s+(?P<bytes>\S+)(?:\s+"[^"]*"\s+"(?P<ua>[^"]*)")?'
)

BOT_PATTERNS = {
    "Googlebot": re.compile(r"Googlebot", re.I),
    "Bingbot": re.compile(r"bingbot", re.I),
    "OAI-SearchBot / GPTBot": re.compile(r"OAI-SearchBot|GPTBot|ChatGPT-User", re.I),
    "PerplexityBot": re.compile(r"PerplexityBot", re.I),
    "ClaudeBot": re.compile(r"ClaudeBot|anthropic-ai", re.I),
    "Google-Extended": re.compile(r"Google-Extended", re.I),
}


def analyze_log_file(log_path: Path) -> dict:
    """Analyze standard Common/Combined Apache/Nginx/CDN server access logs for SEO crawl budget & errors."""
    status_counts: Counter[str] = Counter()
    bot_hits: Counter[str] = Counter()
    top_crawled_paths: Counter[str] = Counter()
    crawl_errors: Counter[str] = Counter()
    wasted_crawl_hits = 0
    total_lines = 0

    for line in log_path.read_text(encoding="utf-8", errors="ignore").splitlines():
        m = LOG_LINE_RE.search(line)
        if not m:
            continue
        total_lines += 1
        code = m.group("status")
        req_path = m.group("path")
        ua = m.group("ua") or ""
        status_counts[code] += 1

        matched_bot = None
        for bname, bre in BOT_PATTERNS.items():
            if bre.search(ua):
                matched_bot = bname
                bot_hits[bname] += 1
                break

        if matched_bot:
            top_crawled_paths[req_path] += 1
            if req_path.startswith(("/assets/market-cache/", "/tools/", "/backend/", "/docs/", "/ui-elements/")):
                wasted_crawl_hits += 1
        if code.startswith(("4", "5")):
            crawl_errors[f"{code} {req_path}"] += 1

    return {
        "logFile": str(log_path),
        "parsedRequests": total_lines,
        "statusBreakdown": dict(status_counts),
        "botHits": dict(bot_hits),
        "wastedCrawlBudgetHits": wasted_crawl_hits,
        "topBotCrawledPaths": top_crawled_paths.most_common(15),
        "top4xx5xxErrors": crawl_errors.most_common(15),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="IWSM 16-Pillar Technical SEO & Server Access Log Auditor")
    parser.add_argument("--log", type=str, default="", help="Optional Apache/Nginx/CDN access log path to analyze")
    parser.add_argument("--json", action="store_true", help="Output raw JSON report")
    args = parser.parse_args()

    report = audit_pages(ROOT)
    if args.log:
        lp = Path(args.log)
        if lp.is_file():
            report["logAnalysis"] = analyze_log_file(lp)
        else:
            report["logAnalysis"] = {"error": f"Log file not found: {lp}"}

    print(json.dumps(report, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
