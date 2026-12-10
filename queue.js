// The join queue: who has asked to be let into the wiki, and why. Anyone can read it — that's the point,
// a decision made in the open — but only admins can approve or decline.
(() => {
    const app = document.querySelector("#queue-app");
    if (!app) {
        return;
    }

    const dataFile = "queue.json";
    let data = { queue: [] };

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

    const status = element("p", { className: "queue-status", role: "status" });
    const store = () => window.wikiStore;
    const canDecide = () => Boolean(store()?.isAdmin());
    const waiting = (entry) => !entry.outcome;

    function when(value) {
        if (!value) return "";
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return "";
        const days = Math.floor((Date.now() - date.getTime()) / 86400000);
        if (days <= 0) return "today";
        if (days === 1) return "yesterday";
        if (days < 30) return `${days} days ago`;
        return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
    }

    async function decide(entry, approved) {
        const buttons = app.querySelectorAll(".queue-tools button");
        buttons.forEach((button) => { button.disabled = true; });
        status.textContent = approved ? `Letting ${entry.name} in…` : `Declining ${entry.name}…`;
        try {
            const role = await store().decideMember(entry.name, approved);
            status.textContent = approved
                ? `${entry.name} is in, as ${role === "admin" ? "an admin" : `an ${role}`}.`
                : `${entry.name} was declined. They can still read the wiki.`;
            const fresh = await fetch(dataFile, { cache: "no-cache" }).then((response) => response.json()).catch(() => null);
            if (fresh) data = fresh;
        } catch (error) {
            status.textContent = `That didn't work: ${error.message}`;
        }
        render();
    }

    function row(entry) {
        const decided = Boolean(entry.outcome);
        return element("li", { className: `queue-item${decided ? ` is-${entry.outcome}` : ""}` },
            element("p", { className: "queue-who" },
                element("span", { className: "queue-name", text: entry.name }),
                element("span", { className: "queue-when", text: `asked ${when(entry.asked)}` }),
                decided
                    ? element("span", { className: "queue-outcome",
                        text: `${entry.outcome} by ${entry.by || "an admin"} ${when(entry.decided)}` })
                    : null),
            element("p", { className: "queue-reason", text: entry.reason || "They didn't say why." }),
            !decided && canDecide()
                ? element("p", { className: "queue-tools" },
                    element("button", { type: "button", className: "wiki-primary-button", text: "Let them in",
                        onclick: () => decide(entry, true) }),
                    element("button", { type: "button", className: "wiki-link-button", text: "Decline",
                        onclick: () => decide(entry, false) }))
                : null);
    }

    function render() {
        const all = data.queue || [];
        const open = all.filter(waiting);
        const done = all.filter((entry) => !waiting(entry)).reverse();
        app.replaceChildren(
            status,
            element("h2", { className: "queue-heading", text: open.length ? `Waiting (${open.length})` : "Waiting" }),
            open.length
                ? element("ul", { className: "queue-list" }, ...open.map(row))
                : element("p", { className: "queue-empty", text: "Nobody is waiting. Anyone who registers turns up here." }),
            canDecide() || done.length
                ? element("h2", { className: "queue-heading", text: "Already decided" })
                : null,
            done.length
                ? element("ul", { className: "queue-list queue-done" }, ...done.slice(0, 40).map(row))
                : canDecide()
                    ? element("p", { className: "queue-empty", text: "Nothing decided yet." })
                    : null);
    }

    fetch(dataFile, { cache: "no-cache" })
        .then((response) => {
            if (!response.ok) throw new Error(`Could not load ${dataFile} (${response.status}).`);
            return response.json();
        })
        .then((loaded) => {
            data = loaded;
            data.queue = data.queue || [];
            window.wikiStore?.watchJson(dataFile, (fresh) => {
                data = fresh;
                data.queue = data.queue || [];
                window.wikiStore.keepInputs([app], render);
            });
            render();
        })
        .catch((error) => {
            app.replaceChildren(element("p", { text: error.message }));
        });
})();
