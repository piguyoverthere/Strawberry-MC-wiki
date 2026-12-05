#!/usr/bin/env python3
"""Builds sitemap.xml from the pages in this folder.

Run by the deploy workflow on every push, so the list never goes stale as pages are added.
Pages that only make sense signed in are left out, as are the tutorial steps, which are meant
to be reached from the tutorial itself.
"""
import glob, os, re, html, subprocess, datetime

SITE = "https://piguyoverthere.github.io/Strawberry-MC-wiki"
SKIP = {"admin.html", "login.html", "communications.html", "new-page.html", "404.html"}

def last_changed(path):
    try:
        when = subprocess.run(["git", "log", "-1", "--format=%cI", "--", path],
                              capture_output=True, text=True, check=True).stdout.strip()
        return when[:10] if when else None
    except Exception:
        return None

pages = []
for name in sorted(glob.glob("*.html")):
    if name in SKIP or name.startswith("tutorial-"):
        continue
    pages.append(name)

lines = ['<?xml version="1.0" encoding="UTF-8"?>',
         '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
for name in pages:
    # The home page is the one people should land on, so it counts for a little more
    priority = "1.0" if name in ("index.html", "home-index.html") else "0.5"
    changed = last_changed(name)
    lines.append("  <url>")
    lines.append(f"    <loc>{html.escape(f'{SITE}/{name}')}</loc>")
    if changed:
        lines.append(f"    <lastmod>{changed}</lastmod>")
    lines.append(f"    <priority>{priority}</priority>")
    lines.append("  </url>")
lines.append("</urlset>")
open("sitemap.xml", "w", newline="\n").write("\n".join(lines) + "\n")
print(f"sitemap.xml: {len(pages)} pages")
