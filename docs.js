// Docs: formal articles, each one its own doc-*.html page laid out as a document.
// This list is the index shown on docs.html, newest first. Committing a new document adds a line here
// (see docsIndexChange in wiki-editor.js), the same way News keeps its own list.
const docArticles = [
    { title: "Possible End Dimension Remake INFO [draft]", author: "Eric", date: "2026-12-09", href: "doc-possible-end-dimension-remake-info.html", summary: "" },
    { title: "Transcribed debate: About the spectral", author: "B. Hrid (thepeacemaker44), digitized by X. Eric", date: "2026-12-08", href: "doc-transcribed-debate-about-the-spectral.html", summary: "" },
    { title: "Transcribed conversation: 12/3/2026", author: "Eric, the foots", date: "2026-12-08", href: "doc-transcribed-conversation-12-3-2026.html", summary: "" },
];

(() => {
    const list = document.querySelector("#docs-list");
    if (!list) {
        return;
    }

    const documents = [...docArticles];

    // A document started with "+ New document" but not committed yet shows here too, so it isn't lost.
    try {
        const path = decodeURIComponent(location.pathname);
        const localPages = JSON.parse(localStorage.getItem(`strawberry-wiki-local-pages:${path.slice(0, path.lastIndexOf("/") + 1)}`) || "[]");
        for (const page of Array.isArray(localPages) ? localPages : []) {
            if (
                page &&
                page.kind === "doc" &&
                typeof page.title === "string" &&
                typeof page.file === "string" &&
                /^doc-[a-z0-9-]+\.html$/.test(page.file) &&
                !documents.some((item) => item.href === page.file)
            ) {
                const draft = page.href !== page.file;
                documents.push({
                    title: page.title,
                    author: String(page.author || ""),
                    date: String(page.date || ""),
                    summary: String(page.summary || ""),
                    href: draft ? `new-page.html?${new URLSearchParams({ file: page.file, title: page.title })}` : page.file,
                    draft
                });
            }
        }
    } catch {
        // The committed documents still show without browser-only drafts.
    }

    documents.sort((a, b) => b.date.localeCompare(a.date));

    function formatDate(date) {
        const parsed = new Date(`${date}T00:00:00`);
        return Number.isNaN(parsed.getTime())
            ? date
            : parsed.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    }

    list.replaceChildren();
    if (documents.length === 0) {
        const empty = document.createElement("p");
        empty.className = "docs-empty";
        empty.textContent = window.wikiStore?.isAdmin()
            ? "No documents yet. Use \u201c+ New document\u201d to write the first one."
            : "No documents yet. Admins write them, and they appear here.";
        list.append(empty);
        return;
    }

    for (const item of documents) {
        const entry = document.createElement("article");
        entry.className = "docs-item";

        const heading = document.createElement("h2");
        const link = document.createElement("a");
        link.href = item.href;
        link.textContent = item.title;
        heading.append(link);

        const byline = document.createElement("p");
        byline.className = "docs-byline";
        byline.textContent = [item.author && `By ${item.author}`, item.date && formatDate(item.date)].filter(Boolean).join(" \u00b7 ");
        if (item.draft) {
            const badge = document.createElement("span");
            badge.className = "news-draft";
            badge.textContent = "Draft in this browser";
            byline.append(" ", badge);
        }

        entry.append(heading, byline);
        if (item.summary) {
            const summary = document.createElement("p");
            summary.className = "docs-summary";
            summary.textContent = item.summary;
            entry.append(summary);
        }
        list.append(entry);
    }
})();
