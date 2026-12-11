// Docs: formal articles, each one its own doc-*.html page laid out as a document.
// This list is the index shown on docs.html, newest first. Committing a new document adds a line here
// (see docsIndexChange in wiki-editor.js), the same way News keeps its own list.
const docArticles = [
    { title: "Massacre of 12/11/2026", author: "Eric", date: "2026-12-11", href: "doc-massacre-of-12-11-2026.html", summary: "" },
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
        // Written by someone who isn't an admin, and not approved yet. Everyone can see it and read it;
        // the mark says plainly that nobody has signed it off.
        if (item.pending) {
            const badge = document.createElement("span");
            badge.className = "docs-waiting";
            badge.textContent = "Waiting for an admin";
            byline.append(" ", badge);
            entry.classList.add("is-waiting");
        }

        entry.append(heading, byline);
        if (item.pending && window.wikiStore?.isAdmin?.()) {
            const tools = document.createElement("p");
            tools.className = "docs-tools";
            const decide = (approved, label, className) => {
                const button = document.createElement("button");
                button.type = "button";
                button.className = className;
                button.textContent = label;
                button.addEventListener("click", async () => {
                    tools.querySelectorAll("button").forEach((other) => { other.disabled = true; });
                    const said = document.createElement("span");
                    said.className = "docs-tools-said";
                    said.textContent = approved ? "Approving\u2026" : "Turning it down\u2026";
                    tools.append(said);
                    try {
                        await window.wikiStore.decideDocument(item.href, approved);
                        said.textContent = approved
                            ? "Approved. It'll lose the mark when the site next publishes."
                            : "Turned down and taken off this list. The page itself is still there.";
                    } catch (error) {
                        said.textContent = `That didn't work: ${error.message}`;
                        tools.querySelectorAll("button").forEach((other) => { other.disabled = false; });
                    }
                });
                return button;
            };
            tools.append(decide(true, "Approve", "wiki-primary-button"), decide(false, "Turn it down", "wiki-link-button"));
            entry.append(tools);
        }
        if (item.summary) {
            const summary = document.createElement("p");
            summary.className = "docs-summary";
            summary.textContent = item.summary;
            entry.append(summary);
        }
        list.append(entry);
    }
})();
