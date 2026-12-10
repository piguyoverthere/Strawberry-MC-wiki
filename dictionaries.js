(() => {
    const app = document.querySelector("#dictionaries-app");
    if (!app) {
        return;
    }

    const dataFile = "dictionaries.json";
    // "added" keeps the order words were written down, which for an imported dictionary is the order
    // they appear in the document it came from. "term" is plain alphabetical.
    const sorts = [["added", "Order added"], ["term", "A–Z"]];

    let data = { dictionaries: [] };
    let openId = "";
    let sortBy = "added";
    let query = "";
    // Words the import couldn't read properly, so the owner can find and fix them
    let onlyUnfinished = false;
    // A word being written. It lives up here rather than in the card so that what's been typed
    // survives a redraw \u2014 sorting, filtering, or somebody else's word arriving mid-sentence.
    let draft = null;
    let draftError = "";
    // The word being changed, held the same way and for the same reason as a new one
    let editing = null;
    let editError = "";

    function element(tag, options = {}, ...children) {
        const node = document.createElement(tag);
        for (const [key, value] of Object.entries(options)) {
            if (key === "className") node.className = value;
            else if (key === "text") node.textContent = value;
            else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
            else if (value !== undefined && value !== null && value !== false) node.setAttribute(key, value === true ? "" : value);
        }
        node.append(...children.filter((child) => child !== null && child !== undefined && child !== false));
        return node;
    }

    const status = element("p", { className: "dict-status", role: "status" });
    const key = (name) => String(name || "").trim().toLowerCase();
    const store = () => window.wikiStore;
    const signedIn = () => Boolean(store()?.isSignedIn());
    const me = () => store()?.getAuthor() || "";
    // Whoever started a dictionary looks after it. Admins can step in, as they can anywhere else.
    const mine = (dictionary) => signedIn()
        && (key(dictionary.owner) === key(me()) || key(dictionary.ownerName) === key(me()) || Boolean(store()?.isAdmin()));

    const dictionaries = () => data.dictionaries || [];
    const find = (id) => dictionaries().find((item) => item.id === id);

    function save(change, message) {
        if (!signedIn()) {
            location.href = store() ? store().loginHref() : "login.html";
            return Promise.resolve();
        }
        status.textContent = "Saving…";
        return store().updateJson(dataFile, (fresh) => {
            fresh.dictionaries = fresh.dictionaries || [];
            change(fresh);
        }, message).then((saved) => {
            data = saved;
            status.textContent = "";
            render();
        }).catch((error) => {
            status.textContent = `Could not save: ${error.message}`;
            throw error;
        });
    }

    const now = () => new Date().toISOString();
    const madeUpId = (prefix) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

    function formatDate(value) {
        if (!value) return "";
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
    }

    // ---------------------------------------------------------------- dialogs

    function dialog(title, fields, confirmText, onConfirm) {
        const box = element("div", { className: "dict-dialog-box" });
        const overlay = element("div", { className: "dict-dialog", onclick: (event) => { if (event.target === overlay) close(); } }, box);
        const close = () => overlay.remove();
        const error = element("p", { className: "dict-dialog-error", role: "alert" });
        const form = element("form", { onsubmit: async (event) => {
            event.preventDefault();
            try {
                await onConfirm(close);
            } catch (failure) {
                error.textContent = failure.message;
            }
        } },
            element("h2", { text: title }),
            ...fields,
            error,
            element("p", { className: "dict-dialog-actions" },
                element("button", { type: "button", className: "wiki-link-button", text: "Cancel", onclick: close }),
                element("button", { type: "submit", className: "wiki-primary-button", text: confirmText })));
        box.append(form);
        document.body.append(overlay);
        form.querySelector("input, textarea")?.focus();
        return close;
    }

    const field = (labelText, input) => element("label", { className: "dict-field" }, labelText, input);

    function newDictionary() {
        const name = element("input", { type: "text", maxlength: "60", required: true });
        const about = element("textarea", { rows: "3", maxlength: "300" });
        dialog("New dictionary", [
            field("Name", name),
            field("What's it for?", about),
            element("p", { className: "wiki-dialog-hint", text: "You'll look after this one: only you (and admins) can add or change words in it. Everyone can read it." })
        ], "Create", async (close) => {
            const title = name.value.trim();
            if (!title) throw new Error("Give it a name first.");
            if (dictionaries().some((item) => key(item.name) === key(title))) throw new Error("There's already a dictionary with that name.");
            const id = madeUpId("dict");
            close();
            await save((fresh) => {
                fresh.dictionaries.push({
                    id, name: title, description: about.value.trim(),
                    owner: key(me()), ownerName: me(), created: now(), entries: []
                });
            }, `${me()} starts the dictionary ${title}`);
            openId = id;
            location.hash = id;
            render();
        });
    }

    // Writing a word happens in the list itself, where the finished word will be, rather than in a
    // panel over the top of it: you can see what's already there while you write, and the card you're
    // typing into looks like the entry it becomes.
    function startWord() {
        draft = { term: "", definition: "" };
        draftError = "";
        render();
        document.querySelector(".dict-draft input")?.focus();
    }

    function stopWord() {
        draft = null;
        draftError = "";
        render();
    }

    function draftCard(dictionary) {
        if (!draft) return null;
        const term = element("input", { type: "text", maxlength: "80", "aria-label": "The word", placeholder: "The word", value: draft.term,
            oninput: (event) => { draft.term = event.target.value; } });
        const meaning = element("textarea", { rows: "3", maxlength: "1000", "aria-label": "What it means", placeholder: "What it means\u2026",
            oninput: (event) => { draft.definition = event.target.value; } });
        meaning.value = draft.definition;
        const add = element("button", { type: "submit", className: "wiki-primary-button", text: "Add it" });
        // Enter in the word box moves on rather than submitting half an entry
        term.addEventListener("keydown", (event) => {
            if (event.key === "Enter") {
                event.preventDefault();
                meaning.focus();
            }
        });
        return element("form", { className: "dict-draft", onsubmit: async (event) => {
            event.preventDefault();
            const word = draft.term.trim();
            const definition = draft.definition.trim();
            if (!word || !definition) {
                draftError = "A word needs both a word and a meaning.";
                render();
                return;
            }
            add.disabled = true;
            add.textContent = "Adding\u2026";
            try {
                await save((fresh) => {
                    const target = (fresh.dictionaries || []).find((item) => item.id === dictionary.id);
                    if (!target) throw new Error("That dictionary is gone.");
                    (target.entries = target.entries || []).push({
                        id: madeUpId("w"), term: word, definition, by: me(), added: now()
                    });
                }, `${me()} adds "${word}" to ${dictionary.name}`);
                // Cleared and left open, so a run of words can be typed one after another
                draft = { term: "", definition: "" };
                draftError = "";
                render();
                document.querySelector(".dict-draft input")?.focus();
            } catch (failure) {
                draftError = failure.message;
                render();
            }
        } },
            element("div", { className: "dict-draft-fields" }, term, meaning),
            draftError ? element("p", { className: "dict-draft-error", role: "alert", text: draftError }) : null,
            element("p", { className: "dict-draft-actions" },
                add,
                element("button", { type: "button", className: "wiki-link-button", text: "Done", onclick: stopWord })));
    }

    function startEdit(entry) {
        editing = { id: entry.id, term: entry.term || "", definition: entry.definition || "" };
        editError = "";
        render();
        document.querySelector(".dict-editing input")?.focus();
    }

    function stopEdit() {
        editing = null;
        editError = "";
        render();
    }

    async function saveEdit(dictionary, entry, button) {
        const word = editing.term.trim();
        const definition = editing.definition.trim();
        if (!word && !definition) {
            editError = "Write something first.";
            render();
            return;
        }
        button.disabled = true;
        button.textContent = "Saving\u2026";
        try {
            await save((fresh) => {
                const target = (fresh.dictionaries || []).find((item) => item.id === dictionary.id);
                const row = (target?.entries || []).find((item) => item.id === entry.id);
                if (!row) throw new Error("That word is gone.");
                row.term = word;
                row.definition = definition;
                // The mark the import left comes off once the entry is whole. Filling in only half of
                // one leaves it marked, so the half still missing doesn't drop off the list to fix.
                if (word && definition) {
                    delete row.needsCheck;
                } else {
                    row.needsCheck = true;
                }
                row.edited = now();
                row.editedBy = me();
            }, `${me()} changes "${word || entry.term}" in ${dictionary.name}`);
            editing = null;
            editError = "";
            render();
        } catch (failure) {
            editError = failure.message;
            render();
        }
    }

    // The word being changed keeps its own place in the list: the same two rows, with boxes in them
    function editRows(dictionary, entry) {
        const term = element("input", { type: "text", maxlength: "80", "aria-label": "The word",
            placeholder: entry.term ? "" : "The word, as it's written", value: editing.term,
            oninput: (event) => { editing.term = event.target.value; } });
        const meaning = element("textarea", { rows: "3", maxlength: "1000", "aria-label": "What it means",
            oninput: (event) => { editing.definition = event.target.value; } });
        meaning.value = editing.definition;
        const keep = element("button", { type: "button", className: "wiki-primary-button", text: "Save" });
        keep.addEventListener("click", () => saveEdit(dictionary, entry, keep));
        term.addEventListener("keydown", (event) => {
            if (event.key === "Enter") {
                event.preventDefault();
                meaning.focus();
            }
        });
        for (const box of [term, meaning]) {
            box.addEventListener("keydown", (event) => {
                if (event.key === "Escape") stopEdit();
            });
        }
        return [
            element("dt", { className: "dict-editing" }, term),
            element("dd", { className: "dict-editing" },
                meaning,
                entry.needsCheck && !entry.term
                    ? element("p", { className: "dict-word-foot", text: "This word was written in one of the coded scripts, so the import couldn't read it. Typing it in clears the mark." })
                    : null,
                editError ? element("p", { className: "dict-draft-error", role: "alert", text: editError }) : null,
                element("p", { className: "dict-draft-actions" },
                    keep,
                    element("button", { type: "button", className: "wiki-link-button", text: "Cancel", onclick: stopEdit })))
        ];
    }

    function removeWord(dictionary, entry) {
        dialog("Delete this word?", [
            element("p", { text: `"${entry.term || "This word"}" will be taken out of ${dictionary.name}. This can't be undone.` })
        ], "Delete", async (close) => {
            close();
            await save((fresh) => {
                const target = (fresh.dictionaries || []).find((item) => item.id === dictionary.id);
                if (target) target.entries = (target.entries || []).filter((item) => item.id !== entry.id);
            }, `${me()} removes "${entry.term}" from ${dictionary.name}`);
        });
    }

    function manageDictionary(dictionary) {
        const name = element("input", { type: "text", maxlength: "60", value: dictionary.name });
        const about = element("textarea", { rows: "3", maxlength: "300" });
        about.value = dictionary.description || "";
        const handOver = element("input", { type: "text", maxlength: "40", value: dictionary.ownerName || dictionary.owner || "" });
        dialog(`Manage ${dictionary.name}`, [
            field("Name", name),
            field("What's it for?", about),
            field("Looked after by", handOver),
            element("p", { className: "wiki-dialog-hint", text: "Putting someone else's name in hands the dictionary to them, and you lose the run of it." })
        ], "Save", async (close) => {
            const title = name.value.trim();
            if (!title) throw new Error("Give it a name first.");
            const owner = handOver.value.trim();
            if (!owner) throw new Error("Someone has to look after it.");
            close();
            await save((fresh) => {
                const target = (fresh.dictionaries || []).find((item) => item.id === dictionary.id);
                if (!target) throw new Error("That dictionary is gone.");
                target.name = title;
                target.description = about.value.trim();
                target.ownerName = owner;
                target.owner = key(owner);
            }, `${me()} updates the dictionary ${title}`);
        });
    }

    function removeDictionary(dictionary) {
        const count = (dictionary.entries || []).length;
        dialog(`Delete ${dictionary.name}?`, [
            element("p", { text: `All ${count} word${count === 1 ? "" : "s"} in it go too. This can't be undone.` })
        ], "Delete", async (close) => {
            close();
            await save((fresh) => {
                fresh.dictionaries = (fresh.dictionaries || []).filter((item) => item.id !== dictionary.id);
            }, `${me()} deletes the dictionary ${dictionary.name}`);
            openId = "";
            location.hash = "";
            render();
        });
    }

    // ---------------------------------------------------------------- views

    function listView() {
        const items = dictionaries();
        return element("div", { className: "dict-list" },
            element("p", { className: "dict-actions" },
                signedIn()
                    ? element("button", { type: "button", className: "wiki-primary-button", text: "+ New dictionary", onclick: newDictionary })
                    : element("a", { className: "wiki-link-button", href: store() ? store().loginHref() : "login.html", text: "Log in to start one" })),
            items.length
                ? element("ul", { className: "dict-cards" }, ...items.map((dictionary) => {
                    const count = (dictionary.entries || []).length;
                    return element("li", { className: "dict-card" },
                        element("h2", {},
                            element("a", { href: `#${dictionary.id}`, text: dictionary.name, onclick: () => { openId = dictionary.id; } })),
                        dictionary.description ? element("p", { className: "dict-card-about", text: dictionary.description }) : null,
                        element("p", { className: "dict-card-foot",
                            text: `${count} word${count === 1 ? "" : "s"} · looked after by ${dictionary.ownerName || dictionary.owner || "nobody"}` }));
                }))
                : element("p", { className: "dict-empty", text: "No dictionaries yet. Start one and write down the words everyone keeps using." }));
    }

    function wordRows(dictionary) {
        const entries = [...(dictionary.entries || [])];
        // Order added is the order they sit in the file, so an imported dictionary keeps the document's order
        if (sortBy === "term") {
            entries.sort((a, b) => (a.term || "￿").localeCompare(b.term || "￿", undefined, { sensitivity: "base", numeric: true }));
        }
        const wanted = query.trim().toLowerCase();
        let shown = wanted
            ? entries.filter((entry) => `${entry.term} ${entry.definition}`.toLowerCase().includes(wanted))
            : entries;
        if (onlyUnfinished) shown = shown.filter((entry) => entry.needsCheck);
        if (!shown.length) {
            return [element("p", { className: "dict-empty",
                text: onlyUnfinished ? "Nothing left to check in here."
                    : wanted ? `Nothing here matches "${query.trim()}".` : "No words in here yet." })];
        }
        const canEdit = mine(dictionary);
        return [element("dl", { className: "dict-words" }, ...shown.flatMap((entry) => editing?.id === entry.id
            ? editRows(dictionary, entry)
            : [
            element("dt", { className: entry.term ? "" : "dict-word-missing" },
                element("span", { className: "dict-word", text: entry.term || "(word missing)" }),
                entry.needsCheck
                    ? element("span", { className: "dict-check", title: "The import couldn't read part of this \u2014 it was written in one of the coded scripts", text: "needs checking" })
                    : null,
                canEdit
                    ? element("span", { className: "dict-word-tools" },
                        element("button", { type: "button", className: "wiki-link-button", text: "Edit", onclick: () => startEdit(entry) }),
                        element("button", { type: "button", className: "wiki-link-button", text: "Delete", onclick: () => removeWord(dictionary, entry) }))
                    : null),
            element("dd", {},
                element("span", { className: "dict-meaning", text: entry.definition || "—" }),
                entry.added || entry.by
                    ? element("span", { className: "dict-word-foot",
                        text: [entry.by ? `added by ${entry.by}` : "", formatDate(entry.added)].filter(Boolean).join(" · ") })
                    : null)
        ]))];
    }

    function dictionaryView(dictionary) {
        const canEdit = mine(dictionary);
        const sortPick = element("select", { "aria-label": "Sort the words",
            onchange: (event) => { sortBy = event.target.value; render(); } },
            ...sorts.map(([value, text]) => element("option", { value, selected: value === sortBy, text })));
        const search = element("input", { type: "search", placeholder: "Find a word…", "aria-label": "Find a word", value: query,
            oninput: (event) => { query = event.target.value; render(); } });
        const count = (dictionary.entries || []).length;
        const unfinished = (dictionary.entries || []).filter((entry) => entry.needsCheck).length;
        return element("div", { className: "dict-one" },
            element("p", { className: "dict-back" },
                element("a", { href: "#", text: "← All dictionaries", onclick: () => { openId = ""; } })),
            element("h2", { className: "dict-title", text: dictionary.name }),
            dictionary.description ? element("p", { className: "dict-about", text: dictionary.description }) : null,
            element("p", { className: "dict-card-foot",
                text: `${count} word${count === 1 ? "" : "s"} · looked after by ${dictionary.ownerName || dictionary.owner || "nobody"}` }),
            element("div", { className: "dict-controls" },
                search,
                element("label", { className: "dict-sort" }, "Sort ", sortPick),
                unfinished
                    ? element("button", { type: "button",
                        className: `wiki-link-button${onlyUnfinished ? " is-on" : ""}`,
                        text: onlyUnfinished ? `Showing ${unfinished} to check` : `${unfinished} need checking`,
                        onclick: () => { onlyUnfinished = !onlyUnfinished; render(); } })
                    : null,
                canEdit
                    ? element("span", { className: "dict-owner-tools" },
                        element("button", { type: "button", className: "wiki-primary-button", text: "+ Add a word",
                            onclick: () => (draft ? document.querySelector(".dict-draft input")?.focus() : startWord()) }),
                        element("button", { type: "button", className: "wiki-link-button", text: "Manage", onclick: () => manageDictionary(dictionary) }),
                        element("button", { type: "button", className: "wiki-link-button", text: "Delete", onclick: () => removeDictionary(dictionary) }))
                    : null),
            draftCard(dictionary),
            ...wordRows(dictionary));
    }

    function render() {
        const dictionary = openId ? find(openId) : null;
        app.replaceChildren(status, dictionary ? dictionaryView(dictionary) : listView());
    }

    function readHash() {
        const id = location.hash.slice(1);
        openId = id && find(id) ? id : "";
    }

    window.addEventListener("hashchange", () => {
        readHash();
        query = "";
        onlyUnfinished = false;
        draft = null;
        draftError = "";
        editing = null;
        editError = "";
        render();
    });

    fetch(dataFile, { cache: "no-cache" })
        .then((response) => {
            if (!response.ok) throw new Error(`Could not load ${dataFile} (${response.status}).`);
            return response.json();
        })
        .then((loaded) => {
            data = loaded;
            data.dictionaries = data.dictionaries || [];
            window.wikiStore?.watchJson(dataFile, (fresh) => {
                data = fresh;
                data.dictionaries = data.dictionaries || [];
                window.wikiStore.keepInputs([app], render);
            });
            readHash();
            render();
        })
        .catch((error) => {
            app.replaceChildren(element("p", { text: error.message }));
        });
})();
