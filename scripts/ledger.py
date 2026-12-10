"""Rewrite the open-source ledger in index.html from live GitHub state + the prose in ledger.json.

    python scripts/ledger.py          # rewrite index.html if anything moved
    python scripts/ledger.py --test   # offline self-check of the renderer

Token: $GITHUB_TOKEN (set in Actions), else `gh auth token`. Prints CHANGED or UNCHANGED.
A PR with no prose in ledger.json still appears, with its title and a link, so nothing is dropped.
"""

import json
import os
import re
import subprocess
import sys
import urllib.request
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGE = ROOT / "index.html"
DATA = ROOT / "ledger.json"

QUERY = """
query($q: String!) {
  search(query: $q, type: ISSUE, first: 100) {
    issueCount
    nodes {
      ... on PullRequest { number title url createdAt state isDraft additions deletions changedFiles
                           reviewDecision repository { nameWithOwner } }
    }
  }
}
"""


def gh(q):
    token = os.environ.get("GITHUB_TOKEN") or subprocess.run(
        ["gh", "auth", "token"], capture_output=True, text=True, check=True).stdout.strip()
    req = urllib.request.Request(
        "https://api.github.com/graphql",
        data=json.dumps({"query": QUERY, "variables": {"q": q}}).encode(),
        headers={"Authorization": f"bearer {token}", "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as res:
        out = json.load(res)
    if "errors" in out:
        raise SystemExit(f"GitHub: {out['errors']}")
    return out["data"]["search"]


def status(pr, overrides, key):
    """(data-s bucket the filters use, chip text). Never invented: GitHub state or a manual override."""
    bucket = {"MERGED": "merged", "CLOSED": "closed"}.get(pr["state"], "open")
    if key in overrides:
        return bucket, overrides[key]["chip"]
    if bucket != "open":
        return bucket, bucket.title()
    if pr.get("isDraft"):
        return bucket, "Draft"
    return bucket, {"APPROVED": "Approved", "CHANGES_REQUESTED": "Changes requested"}.get(
        pr.get("reviewDecision"), "In review")


def render(pr, cfg):
    repo = pr["repository"]["nameWithOwner"]
    key = f"{repo}#{pr['number']}"
    bucket, chip = status(pr, cfg["status_override"], key)
    entry = cfg["entries"].get(key)
    if entry:
        copy = entry.get("site") or entry
        headline, body = copy["headline"], copy["body"][:1]
        klass = entry.get("klass")
    else:
        headline = pr["title"].replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
        body, klass = ["Not written up yet &mdash; open the pull request for the diff."], None
    short = repo if repo.startswith("huggingface/") else repo.split("/")[1]  # REPO_ICON in app.js keys on this
    files = f'{pr["changedFiles"]} file{"" if pr["changedFiles"] == 1 else "s"}'
    paras = "".join(f"\n          <p>{p}</p>" for p in body)
    tag = f'<span class="os-klass">{klass}</span>' if klass else ""
    date = datetime.strptime(pr["createdAt"][:10], "%Y-%m-%d").strftime("%d %b %Y")
    return f"""
      <li class="os reveal" data-pr="{key}" data-s="{bucket}">
        <div class="os-rail">
          <span class="os-repo">{short}</span>
          <span class="os-num">#{pr["number"]}</span>
          <span class="os-chip {bucket}">{chip}</span>
          <span class="os-date">{date}</span>
        </div>
        <div class="os-body">
          <h3>{headline}</h3>{paras}
          <div class="os-meta">{tag}<span>+{pr["additions"]} &minus;{pr["deletions"]} &middot; {files}</span><a class="link" href="{pr["url"]}" target="_blank" rel="noopener">View PR &#8599;</a></div>
        </div>
      </li>"""


def rewrite(html, prs, issue_count, cfg):
    prs = sorted(prs, key=lambda p: p["createdAt"], reverse=True)
    items = "".join(render(p, cfg) for p in prs)
    html = re.sub(r'(<ol class="os-list" id="osList">).*?(\n  </ol>)',
                  lambda m: m.group(1) + items + m.group(2), html, count=1, flags=re.S)
    counts = [len(prs), len({p["repository"]["nameWithOwner"] for p in prs}),
              sum(p["state"] == "MERGED" for p in prs), issue_count]
    for label, n in zip(["Pull requests", "Repositories", "Merged", "Issues filed"], counts):
        html = re.sub(rf'data-count="\d+">0</b><span>{label}<', f'data-count="{n}">0</b><span>{label}<', html, count=1)
    return re.sub(r'<b id="osCount">\d+</b>', f'<b id="osCount">{len(prs)}</b>', html, count=1)


def main():
    cfg = json.loads(DATA.read_text(encoding="utf-8"))
    me = cfg["author"]
    prs = [p for p in gh(f"author:{me} is:pr -user:{me}")["nodes"] if p]
    issues = gh(f"author:{me} is:issue -user:{me}")["issueCount"]
    old = PAGE.read_text(encoding="utf-8")
    new = rewrite(old, prs, issues, cfg)
    if new != old:
        PAGE.write_text(new, encoding="utf-8", newline="\n")
    missing = [f'{p["repository"]["nameWithOwner"]}#{p["number"]}' for p in prs
               if f'{p["repository"]["nameWithOwner"]}#{p["number"]}' not in cfg["entries"]]
    if missing:
        print("NEEDS COPY:", " ".join(missing))
    print("CHANGED" if new != old else "UNCHANGED")


def test():
    pr = {"number": 7, "title": "a <b> & c", "url": "u", "createdAt": "2026-12-01T00:00:00Z", "state": "OPEN",
          "isDraft": False, "additions": 1, "deletions": 2, "changedFiles": 1, "reviewDecision": "APPROVED",
          "repository": {"nameWithOwner": "o/r"}}
    cfg = {"status_override": {}, "entries": {}}
    page = ('<b data-count="1">0</b><span>Pull requests</span><b data-count="1">0</b><span>Merged</span>'
            '<b id="osCount">1</b><ol class="os-list" id="osList"><li>old</li>\n  </ol>')
    out = rewrite(page, [pr, {**pr, "number": 8, "state": "MERGED", "createdAt": "2026-12-02"}], 0, cfg)
    assert "<li>old</li>" not in out and out.index("#8") < out.index("#7"), "newest first, old list replaced"
    assert 'data-s="open">' in out and ">Approved<" in out and "a &lt;b&gt; &amp; c" in out
    assert 'data-count="2">0</b><span>Pull requests' in out and 'data-count="1">0</b><span>Merged' in out
    assert '<b id="osCount">2</b>' in out and "1 file<" in out
    cfg = {"status_override": {"o/r#7": {"chip": "Pooled"}}, "entries": {"o/r#7": {
        "headline": "long", "klass": "k", "body": ["x"], "site": {"headline": "short", "body": ["y"]}}}}
    li = render({**pr, "state": "CLOSED"}, cfg)
    assert 'data-s="closed"' in li and ">Pooled<" in li and "<h3>short</h3>" in li and "os-klass\">k<" in li
    print("ok")


if __name__ == "__main__":
    test() if "--test" in sys.argv else main()
