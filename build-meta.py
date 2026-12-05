#!/usr/bin/env python3
"""Fills in the head of every page, for search engines, just before the site is published.

Why this runs at publish time instead of being saved into the pages: the pages are written by hand
and by the wiki's own editor, and neither should have to remember to keep a pile of meta tags in
step. The deploy workflow runs this over the copy it is about to upload, so the repository's files
stay as they are and the published ones carry the tags.

What it writes, and why each one is worth writing:

  <title>          Every page's saved title is the stale "Strawberry MC|Home"; wiki-editor.js fixes
                   it once the page is open, but a crawler is better given the right one up front.
                   This is the single biggest thing that tells Google one page from another.
  description      The grey line under the result in Google. Taken from the page's own opening
                   sentence, so it reads like the page rather than like a template.
  keywords         Google has ignored this tag for many years and it will not help there. It is
                   written because it costs nothing and a few smaller search engines still read it.
                   The words come from the wiki's own search keywords in search.js.
  canonical        One address per page, so "?x=1" links and the like don't look like copies.
  og: / twitter:   The title, description and image Discord, Messages and the like show when
                   somebody pastes a link.

Pages that only make sense once you are signed in are skipped: they carry a noindex tag already.
"""

import html
import pathlib
import re
import sys

SITE = "https://piguyoverthere.github.io/Strawberry-MC-wiki"
SITE_NAME = "Strawberry MC Wiki"
# Says what this wiki is, in the words somebody would search, and apart from the Minecraft modpack
# of the same name on CurseForge, which is a different thing entirely.
FALLBACK = "A page of the Strawberry MC Wiki, the reference for the Strawberry MC Minecraft project: its blocks, mobs, biomes, structures and mechanics."
SKIP = {"admin.html", "login.html", "communications.html", "new-page.html", "404.html"}
# The front door, and the page anyone searching the wiki's name should land on, so it says plainly
# what the wiki is instead of borrowing a sentence off the page.
FRONT = {"home-index.html", "index.html"}
FRONT_TEXT = "The Strawberry MC Wiki: the full reference for the Strawberry MC Minecraft project, covering every block, item, mob, biome, structure and mechanic."

root = pathlib.Path(__file__).parent


def search_keywords():
    """The wiki's own search keywords, read out of search.js."""
    try:
        source = (root / "search.js").read_text(encoding="utf-8", errors="replace")
    except OSError:
        return {}
    found = {}
    for entry in re.finditer(r"\{[^{}]*\bhref:\s*\"([^\"]+)\"[^{}]*\}", source):
        block = entry.group(0)
        keywords = re.search(r"\bkeywords:\s*\"([^\"]*)\"", block)
        if keywords:
            found[entry.group(1)] = keywords.group(1).strip()
    return found


def text_of(markup):
    """The readable words of a chunk of HTML, with the tags and entities gone."""
    without_tags = re.sub(r"<[^>]*>", " ", markup)
    return re.sub(r"\s+", " ", html.unescape(without_tags)).strip()


def description(body, title, name=""):
    """The page's opening sentences, cut to something Google will show whole."""
    if name in FRONT:
        return FRONT_TEXT
    pieces = []
    for paragraph in re.findall(r"<p\b[^>]*>(.*?)</p>", body, re.S | re.I):
        words = text_of(paragraph)
        # Skip the furniture: one-word captions, "Loading…", and the wiki's own notices, which
        # start with a tag like [UNRESOLVED] and say nothing about what the page is about
        if len(words) < 25 or words.startswith("[") or words.lower().startswith(("loading", "signed in", "you are")):
            continue
        pieces.append(words)
        if sum(len(piece) for piece in pieces) > 150:
            break
    if not pieces:
        return f"{title} on the {SITE_NAME}. {FALLBACK}" if title else FALLBACK
    whole = " ".join(pieces)
    if len(whole) <= 160:
        return whole
    cut = whole[:157]
    # Cut between words, not through one
    return cut[:cut.rfind(" ")].rstrip(" ,.;:") + "…" if " " in cut else cut + "…"


def tag(name, content, attribute="name"):
    return f'        <meta {attribute}="{name}" content="{html.escape(content, quote=True)}">\n'


def fill_in(path, keywords):
    # newline="" both ways: most of these pages are saved with Windows line endings, and rewriting
    # them with Unix ones would show up as every line having changed
    with open(path, encoding="utf-8", errors="replace", newline="") as handle:
        original = page = handle.read()
    head = re.search(r"<head\b[^>]*>(.*?)</head>", page, re.S | re.I)
    if not head:
        return False
    inside = head.group(1)
    ending = "\r\n" if "\r\n" in page else "\n"

    heading = re.search(r"<h1\b[^>]*>(.*?)</h1>", page, re.S | re.I)
    title = text_of(heading.group(1)) if heading else ""
    # The editor leaves "(draft)" and the like on a heading; it doesn't belong in a search result
    title = re.sub(r"\s*\((?:draft|uncommitted)\)\s*$", "", title, flags=re.I).strip()
    # The home page's heading is already the site's name; "X | Strawberry MC Wiki" would say it twice
    shown = title if title.lower().startswith("strawberry mc") else f"{title} | {SITE_NAME}"

    additions = ""
    if "name=\"description\"" not in inside:
        additions += tag("description", description(page, title, path.name))
    if title and keywords and "name=\"keywords\"" not in inside:
        additions += tag("keywords", f"strawberry mc, strawberry mc wiki, {keywords}".lower())
    link = f"{SITE}/{path.name}"
    if "rel=\"canonical\"" not in inside:
        additions += f'        <link rel="canonical" href="{html.escape(link, quote=True)}">\n'
    if "property=\"og:title\"" not in inside:
        additions += tag("og:title", shown if title else SITE_NAME, "property")
        additions += tag("og:description", description(page, title, path.name), "property")
        additions += tag("og:url", link, "property")
        additions += tag("og:site_name", SITE_NAME, "property")
        additions += tag("og:type", "article", "property")
        additions += tag("twitter:card", "summary")

    if additions:
        # Go in above the indent that sits in front of </head>, so the tags line up with the rest
        at = head.end(1) - len(re.search(r"[ \t]*\Z", inside).group(0))
        page = page[:at] + additions.replace("\n", ending) + page[at:]

    # The saved title is the same stale one on every page; give the crawler the real one
    if title:
        page = re.sub(
            r"<title>.*?</title>",
            lambda _: f"<title>{html.escape(shown)}</title>",
            page, count=1, flags=re.S | re.I)

    if page == original:
        return False
    path.write_text(page, encoding="utf-8", newline="")
    return True


def main():
    keywords = search_keywords()
    by_name = {pathlib.PurePosixPath(href).name: words for href, words in keywords.items()}
    changed = 0
    for path in sorted(root.glob("*.html")):
        if path.name in SKIP or path.name.startswith("tutorial-"):
            continue
        if fill_in(path, by_name.get(path.name, "")):
            changed += 1
    print(f"build-meta.py: filled in {changed} pages")


if __name__ == "__main__":
    sys.exit(main())
