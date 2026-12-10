(() => {
    const repository = { owner: "piguyoverthere", name: "Strawberry-MC-wiki", branch: "main" };
    const pagePath = decodeURIComponent(location.pathname);
    const deploymentPath = pagePath.slice(0, pagePath.lastIndexOf("/") + 1);
    const currentPage = pagePath.split("/").pop() || "index.html";
    const pageFilePattern = /^(?:page|news|tutorial|doc)-[a-z0-9]+(?:-[a-z0-9]+)*\.html$/;
    const params = new URLSearchParams(location.search);
    const isNewPage = currentPage === "new-page.html";
    const newPageFile = isNewPage && pageFilePattern.test(params.get("file") || "") ? params.get("file") : null;
    const targetFile = newPageFile || currentPage;
    const isNewsArticle = Boolean(newPageFile && newPageFile.startsWith("news-"));
    // A Docs document: written by admins, listed on docs.html, and laid out as a document rather than a wiki page
    const isDocArticle = Boolean(newPageFile && newPageFile.startsWith("doc-"));
    const isDocPage = isDocArticle || /^doc-/.test(currentPage);
    const storageKey = `strawberry-wiki-draft:${newPageFile ? deploymentPath + newPageFile : pagePath}`;
    const bookmarkStorageKey = `strawberry-wiki-bookmarks:${deploymentPath}`;
    const localPagesStorageKey = `strawberry-wiki-local-pages:${deploymentPath}`;
    const tokenStorageKey = "strawberry-wiki-github-token";
    const authorStorageKey = "strawberry-wiki-author";
    const accountStorageKey = "strawberry-wiki-account";
    const roleStorageKey = "strawberry-wiki-role";
    const sharedTokenFile = "wiki-token.json";
    const queueFile = "queue.json";
    // Someone who has registered but hasn't been let in yet: they can read the wiki and see the queue,
    // and nothing else, until an admin decides.
    const queuedRole = "queued";
    const lookStorageKey = "strawberry-wiki-look";

    // Appearance settings (dark mode, text size) are kept on this device and in the profile, so they follow you.
    // The dark colours are worked out from global.css when the page loads, so new styles get a dark version too.
    function readLook() {
        try {
            return JSON.parse(localStorage.getItem(lookStorageKey) || "{}") || {};
        } catch {
            return {};
        }
    }

    function saveLook(look) {
        try {
            localStorage.setItem(lookStorageKey, JSON.stringify(look));
        } catch {
            // Storage blocked; the look still applies until the page closes.
        }
        applyLook(look);
    }

    const darkQuery = matchMedia("(prefers-color-scheme: dark)");
    let lookSaving = null;
    let lookSaveAgain = false;

    function applyLook(look = readLook()) {
        const dark = look.theme === "dark" || (look.theme === "system" && darkQuery.matches);
        document.documentElement.dataset.theme = dark ? "dark" : "light";
        const root = document.documentElement;
        root.dataset.textSize = ["large", "larger"].includes(look.textSize) ? look.textSize : "normal";
        root.dataset.font = ["serif", "readable"].includes(look.font) ? look.font : "sans";
        root.dataset.width = ["wide", "full"].includes(look.width) ? look.width : "normal";
        root.toggleAttribute("data-underline-links", look.underlineLinks === true);
        root.toggleAttribute("data-reduce-motion", look.reduceMotion === true);
        if (dark) addDarkStyles();
    }
    darkQuery.addEventListener("change", () => applyLook());

    function rgbToHsl(r, g, b) {
        r /= 255; g /= 255; b /= 255;
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const l = (max + min) / 2;
        if (max === min) return [0, 0, l];
        const d = max - min;
        const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
        return [h * 60, s, l];
    }

    // Light backgrounds become dark and dark text becomes light, keeping each colour's hue
    function darkColor(r, g, b, a) {
        const [h, s, l] = rgbToHsl(r, g, b);
        const light = 0.1 + (1 - l) * 0.8;
        return `hsl(${h.toFixed(1)} ${(s * (l > 0.85 ? 0.45 : 0.85) * 100).toFixed(1)}% ${(light * 100).toFixed(1)}%${a < 1 ? ` / ${a}` : ""})`;
    }

    function darkValue(value) {
        return value
            .replace(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)/g, (match, r, g, b, a) =>
                darkColor(+r, +g, +b, a === undefined ? 1 : a.endsWith("%") ? parseFloat(a) / 100 : +a))
            .replace(/\b(white|black)\b/g, (name) => name === "white" ? darkColor(255, 255, 255, 1) : darkColor(0, 0, 0, 1));
    }

    function darkRules(rules) {
        let css = "";
        for (const rule of rules) {
            if (rule instanceof CSSMediaRule) {
                const inner = darkRules(rule.cssRules);
                if (inner) css += `@media ${rule.conditionText}{${inner}}`;
            } else if (rule instanceof CSSStyleRule) {
                const declarations = [];
                for (const property of rule.style) {
                    if (!/color$|^background-image$|^fill$|^stroke$/.test(property)) continue;
                    const value = rule.style.getPropertyValue(property);
                    const changed = darkValue(value);
                    if (changed !== value) declarations.push(`${property}:${changed}${rule.style.getPropertyPriority(property) ? " !important" : ""}`);
                }
                if (!declarations.length) continue;
                const selector = rule.selectorText.split(/,(?![^(]*\))/).map((part) => {
                    part = part.trim();
                    return /^(html|:root)\b/.test(part) ? part.replace(/^(html|:root)/, 'html[data-theme="dark"]') : `html[data-theme="dark"] ${part}`;
                }).join(",");
                css += `${selector}{${declarations.join(";")}}`;
            }
        }
        return css;
    }

    function addDarkStyles() {
        if (document.getElementById("wiki-dark-styles")) return;
        const style = document.createElement("style");
        style.id = "wiki-dark-styles";
        style.dataset.wikiInjected = "";
        document.head.append(style);
        const fill = () => {
            const sheet = [...document.styleSheets].find((item) => /global\.css$/.test(item.href || ""));
            let css = "";
            try {
                css = darkRules(sheet?.cssRules || []);
            } catch {
                // The stylesheet couldn't be read; only the page colours change.
            }
            // The page behind the content and the green header stay dark and green rather than turning light
            const dark = 'html[data-theme="dark"]';
            style.textContent = `${css}${dark}{color-scheme:dark}${dark},${dark} body{background-color:#0e0f11}${dark} body{color:#e3e5e8}` +
                `${dark} .site-header{background-color:#3d6a26;border-bottom-color:#3a2716}` +
                `${dark} .site-header nav,${dark} .site-header nav a:not(.nav-button),${dark} .site-header nav a:not(.nav-button):visited,${dark} .site-header nav .nav-menu-button{color:#ffffff}`;
        };
        const link = document.querySelector('link[href$="global.css"]');
        const loaded = [...document.styleSheets].some((item) => /global\.css$/.test(item.href || ""));
        if (link && !loaded) link.addEventListener("load", fill, { once: true });
        fill();
    }
    applyLook();
    const legacyEditableSelector = "h1, h2, h3, h4, h5, h6, p, li, td, th, blockquote, figcaption, summary";
    const islandSelector = "form, button, input, select, textarea, iframe, video, audio, canvas, #bookmarked-pages-list, #news-list, #ideas-app, #discussions-app, #notifications-app, #documents-app, #archives-app, #todo-app, #all-pages-app, #bugs-app, #login-app, #admin-app, #profile-app, #assets-app";
    const allowedTags = new Set([
        "A", "ABBR", "B", "BLOCKQUOTE", "BR", "CAPTION", "CODE", "DEL", "DETAILS", "DIV", "EM", "FIGCAPTION",
        "FIGURE", "FOOTER", "H1", "H2", "H3", "H4", "H5", "H6", "HR", "I", "IMG", "INS", "KBD", "LI", "MARK",
        "OL", "P", "PRE", "S", "SECTION", "SMALL", "SPAN", "STRONG", "SUB", "SUMMARY", "SUP", "TABLE", "TBODY",
        "TD", "TFOOT", "TH", "THEAD", "TR", "U", "UL"
    ]);
    const removedTags = new Set([
        "SCRIPT", "STYLE", "TEMPLATE", "IFRAME", "OBJECT", "EMBED", "LINK", "META",
        "FORM", "INPUT", "BUTTON", "SELECT", "TEXTAREA", "VIDEO", "AUDIO", "CANVAS"
    ]);
    const allowedAttributes = {
        "*": ["class", "id", "title", "style", "aria-label"],
        A: ["href", "target", "rel"],
        IMG: ["src", "alt", "width", "height"],
        TD: ["colspan", "rowspan"],
        TH: ["colspan", "rowspan", "scope"],
        OL: ["start"],
        DETAILS: ["open"],
        DIV: ["data-pending-by", "data-pending-date", "data-original"],
        PRE: ["data-tab"]
    };
    const allowedStyles = ["color", "background-color", "text-align"];
    const fontClasses = ["roman", "consolas", "georgia", "comic"];
    let editing = false;
    let savedRange = null;

    // Pages that only make sense once you're signed in stay out of search results. robots.txt can't do this
    // on a github.io project site, because crawlers only read the one at the top of the domain, but a tag on
    // the page itself works anywhere.
    if (["admin.html", "login.html", "communications.html", "new-page.html"].includes(currentPage)
        && !document.querySelector('meta[name="robots"]')) {
        const robots = document.createElement("meta");
        robots.name = "robots";
        robots.content = "noindex, nofollow";
        robots.dataset.wikiInjected = "";
        document.head.append(robots);
    }

    // The tab icon, added here so every page gets it without each one having to say so. It's left out when
    // a page saves, like everything else put in from here.
    if (!document.querySelector('link[rel="icon"]')) {
        const icon = document.createElement("link");
        icon.rel = "icon";
        icon.type = "image/svg+xml";
        icon.href = "favicon.svg";
        icon.dataset.wikiInjected = "";
        document.head.append(icon);
    }

    // Let phones lay the page out at their own width instead of a zoomed-out desktop view.
    if (!document.querySelector('meta[name="viewport"]')) {
        const viewport = document.createElement("meta");
        viewport.name = "viewport";
        viewport.content = "width=device-width, initial-scale=1";
        document.head.append(viewport);
    }

    // Private wiki: pages stay hidden (see global.css) until the reader logs in or enters the wiki or review
    // password. The pages are still public on GitHub, so this keeps casual visitors out rather than securing them.
    const viewAccessKey = "strawberry-wiki-view-access";
    const canView = () => {
        try {
            return Boolean((sessionStorage.getItem(tokenStorageKey) || localStorage.getItem(tokenStorageKey)) && (sessionStorage.getItem(accountStorageKey) || localStorage.getItem(accountStorageKey)))
                || Boolean(sessionStorage.getItem(viewAccessKey) || localStorage.getItem(viewAccessKey));
        } catch {
            return false;
        }
    };
    const isPublicPage = currentPage === "login.html";

    function showViewGate() {
        const gate = document.createElement("div");
        gate.className = "wiki-gate";
        gate.dataset.wikiInjected = "";
        gate.innerHTML = `
            <form class="wiki-gate-box">
                <h1>Strawberry MC Wiki</h1>
                <p>This wiki is private. Enter the wiki password, or log in with your account.</p>
                <label for="wiki-gate-password">Wiki password</label>
                <input id="wiki-gate-password" type="password" autocomplete="current-password" required>
                <label class="wiki-checkbox"><input type="checkbox" checked> Remember me on this device</label>
                <p class="wiki-dialog-error" role="alert"></p>
                <button type="submit" class="wiki-primary-button">Enter</button>
                <p><a href="login.html?${new URLSearchParams({ next: currentPage + location.search + location.hash })}">Log in with your account instead</a></p>
            </form>`;
        const form = gate.querySelector("form");
        const error = gate.querySelector(".wiki-dialog-error");
        const submit = gate.querySelector('button[type="submit"]');
        form.addEventListener("submit", async (event) => {
            event.preventDefault();
            error.textContent = "";
            submit.disabled = true;
            submit.textContent = "Checking…";
            try {
                // Only proves the password; viewing doesn't need the GitHub token, so it isn't kept
                await unlockEither(gate.querySelector("#wiki-gate-password").value);
                try {
                    (gate.querySelector('input[type="checkbox"]').checked ? localStorage : sessionStorage).setItem(viewAccessKey, "1");
                } catch {
                    // Without storage the password is asked again on the next page.
                }
                gate.remove();
                document.documentElement.classList.add("wiki-unlocked");
            } catch (failure) {
                error.textContent = failure.message === "That isn't the wiki password or the review password." ? "That password isn't right." : failure.message;
                submit.disabled = false;
                submit.textContent = "Enter";
            }
        });
        document.body.append(gate);
        gate.querySelector("#wiki-gate-password").focus();
    }

    // Banned accounts: an admin can ban an account for a while (bans.json). While the ban lasts, every page shows
    // the admin's message instead of the wiki. The ban is remembered on the device too, so logging out and using
    // the wiki password doesn't get round it there. Like the password box, this keeps honest readers out; it isn't security.
    const bansFile = "bans.json";
    const banDeviceKey = "strawberry-wiki-banned";
    const restraintDeviceKey = "strawberry-wiki-restraint";
    const banStyles = { red: "Red", dark: "Dark", strawberry: "Strawberry", plain: "Plain" };
    const banDefaults = {
        title: "You're banned",
        message: "Your account has been banned from the wiki for a while. If you think this is a mistake, talk to an admin.",
        style: "red",
        icon: "⛔",
        showEnd: true,
        showBy: true
    };
    // A restraining order doesn't hide the wiki: it alerts the account once, then treats it as a reviewer until it ends
    const restraintDefaults = {
        title: "Restraining order",
        message: "For a while you're in reviewer mode: your changes wait for an admin or editor to approve them before they go live.",
        style: "dark",
        icon: "⚖️",
        showEnd: true,
        showBy: true
    };
    const isRestraint = (entry) => entry?.type === "restrain";
    // A warning is a message shown once; it isn't a ban and doesn't change the account
    const warningDefaults = {
        title: "Warning",
        message: "An admin wants you to know that something you did on the wiki isn't OK. Please keep to the wiki's rules.",
        style: "red",
        icon: "⚠️",
        showEnd: false,
        showBy: true
    };
    const warningDays = 30;

    function readRestraint() {
        try {
            return activeBan(JSON.parse(localStorage.getItem(restraintDeviceKey) || "null"));
        } catch {
            return null;
        }
    }

    function saveRestraint(entry) {
        try {
            if (entry) localStorage.setItem(restraintDeviceKey, JSON.stringify(entry));
            else localStorage.removeItem(restraintDeviceKey);
        } catch {
            // Storage blocked; the order is still checked before every save.
        }
    }

    function activeBan(ban) {
        return ban && Date.parse(ban.until) > Date.now() ? ban : null;
    }

    function readDeviceBan() {
        try {
            const ban = activeBan(JSON.parse(localStorage.getItem(banDeviceKey) || "null"));
            return isRestraint(ban) ? null : ban;
        } catch {
            return null;
        }
    }

    function saveDeviceBan(ban) {
        try {
            if (ban) localStorage.setItem(banDeviceKey, JSON.stringify(ban));
            else localStorage.removeItem(banDeviceKey);
        } catch {
            // Storage blocked; the ban is still checked against the account.
        }
    }

    function banTimeLeft(until) {
        const minutes = Math.max(1, Math.ceil((Date.parse(until) - Date.now()) / 60000));
        if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"}`;
        const hours = Math.round(minutes / 60);
        if (hours < 48) return `${hours} hour${hours === 1 ? "" : "s"}`;
        const days = Math.round(hours / 24);
        return `${days} day${days === 1 ? "" : "s"}`;
    }

    // The box shown to a banned reader; the admin panel uses it for the preview too
    function banBox(ban) {
        const restraint = isRestraint(ban);
        const defaults = ban?.type === "warn" ? warningDefaults : restraint ? restraintDefaults : banDefaults;
        ban = { ...defaults, ...ban };
        const box = document.createElement("div");
        box.className = `wiki-gate-box wiki-ban-box wiki-ban-${banStyles[ban.style] ? ban.style : "red"}`;
        box.setAttribute("role", "alert");
        const add = (tag, className, text) => {
            const node = document.createElement(tag);
            if (className) node.className = className;
            node.textContent = text;
            box.append(node);
            return node;
        };
        if (ban.icon) add("div", "wiki-ban-icon", ban.icon).setAttribute("aria-hidden", "true");
        add("h1", "", ban.title || defaults.title);
        if (ban.message) add("p", "wiki-ban-message", ban.message);
        if (ban.showEnd && ban.until && ban.type !== "warn") {
            const end = new Date(ban.until).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
            add("p", "wiki-ban-end", `${restraint ? "Reviewer mode" : "The ban"} ends ${end} (in ${banTimeLeft(ban.until)}).`);
        }
        if (ban.showBy && ban.by) add("p", "wiki-ban-by", `${ban.type === "warn" ? "From" : restraint ? "Ordered" : "Banned"} by ${ban.by}`);
        return box;
    }

    // Appeals: a banned or restrained reader can send one appeal per ban or order; it waits in the admin review queue.
    // If an admin turns it down, their reply is saved on the ban and shown here.
    function appealBox(entry) {
        const what = isRestraint(entry) ? "restraining order" : "ban";
        const box = document.createElement("div");
        box.className = "wiki-appeal";
        const note = document.createElement("p");
        note.className = "wiki-appeal-note";
        const sentKey = `strawberry-wiki-appealed:${entry.key}:${entry.date || entry.until}`;
        let sent = "";
        try {
            sent = localStorage.getItem(sentKey) || "";
        } catch {
            // Without storage the form shows again; the wiki still keeps one appeal per ban.
        }
        if (entry.appealReply !== undefined) {
            note.textContent = `Your appeal was turned down${entry.appealBy ? ` by ${entry.appealBy}` : ""}.${entry.appealReply ? ` “${entry.appealReply}”` : ""}`;
            box.append(note);
            return box;
        }
        if (sent) {
            note.textContent = `You sent an appeal on ${new Date(sent).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}. An admin will look at it.`;
            box.append(note);
            return box;
        }
        if (!signedInName) {
            note.innerHTML = `<a href="login.html?${new URLSearchParams({ next: currentPage })}">Log in to your account</a> to appeal this ${what}.`;
            box.append(note);
            return box;
        }
        const details = document.createElement("details");
        const summary = document.createElement("summary");
        summary.textContent = `Appeal this ${what}`;
        const label = document.createElement("label");
        label.textContent = "Why should it be lifted?";
        const text = document.createElement("textarea");
        text.rows = 3;
        text.maxLength = 1000;
        label.append(text);
        const send = document.createElement("button");
        send.type = "button";
        send.className = "wiki-primary";
        send.textContent = "Send appeal";
        const error = document.createElement("p");
        error.className = "wiki-dialog-error";
        error.setAttribute("role", "alert");
        send.addEventListener("click", async () => {
            if (!text.value.trim()) {
                error.textContent = "Write a few words first.";
                return;
            }
            send.disabled = true;
            send.textContent = "Sending…";
            try {
                await window.wikiStore.sendAppeal(entry, text.value.trim());
                const now = new Date().toISOString();
                try {
                    localStorage.setItem(sentKey, now);
                } catch {
                    // Fine; the admin still gets it.
                }
                note.textContent = "Your appeal is sent. An admin will look at it.";
                details.replaceWith(note);
            } catch (failure) {
                error.textContent = `Could not send it: ${failure.message}`;
                send.disabled = false;
                send.textContent = "Send appeal";
            }
        });
        details.append(summary, label, error, send);
        box.append(details);
        return box;
    }

    function showBanScreen(ban) {
        document.querySelector(".wiki-gate")?.remove();
        document.documentElement.classList.remove("wiki-unlocked");
        const screen = document.createElement("div");
        screen.className = `wiki-gate wiki-ban wiki-ban-screen-${banStyles[ban.style] ? ban.style : "red"}`;
        screen.dataset.wikiInjected = "";
        const box = banBox(ban);
        box.append(appealBox(ban));
        screen.append(box);
        document.body.append(screen);
        document.title = `${ban.title || banDefaults.title} | Strawberry MC`;
        // Open the wiki again once the ban is over (checked each minute, so the time left stays right too)
        const timer = setInterval(() => {
            if (!activeBan(ban)) {
                clearInterval(timer);
                saveDeviceBan(null);
                location.reload();
            } else {
                const end = screen.querySelector(".wiki-ban-end");
                if (end) end.replaceWith(banBox(ban).querySelector(".wiki-ban-end"));
            }
        }, 60000);
    }

    // A message in the admin's chosen look that stays up until "I understand"; shown once per seenKey
    function alertDialog(entry, seenKey, extra) {
        const dialog = document.createElement("dialog");
        dialog.className = `wiki-dialog wiki-restraint-dialog wiki-ban-screen-${banStyles[entry.style] ? entry.style : "dark"}`;
        dialog.dataset.wikiInjected = "";
        dialog.setAttribute("aria-label", entry.title || "Message from an admin");
        const ok = document.createElement("button");
        ok.type = "button";
        ok.className = "wiki-primary";
        ok.textContent = "I understand";
        ok.addEventListener("click", () => dialog.close());
        const actions = document.createElement("div");
        actions.className = "wiki-dialog-actions";
        actions.append(ok);
        const box = banBox(entry);
        if (extra) box.append(extra);
        dialog.append(box, actions);
        dialog.addEventListener("cancel", (event) => event.preventDefault());
        dialog.addEventListener("close", () => {
            try {
                localStorage.setItem(seenKey, "1");
            } catch {
                // Storage blocked; the message shows again on the next page.
            }
        });
        document.body.append(dialog);
        let seen = false;
        try {
            seen = Boolean(localStorage.getItem(seenKey));
        } catch {
            // Without storage, show it.
        }
        if (!seen) dialog.showModal();
        return dialog;
    }

    // The alert comes up once per order; after that a slim bar under the header reminds them and reopens it
    function showRestraint(entry) {
        const dialog = alertDialog(entry, `strawberry-wiki-restraint-seen:${entry.key}:${entry.date || entry.until}`, appealBox(entry));
        const bar = document.createElement("button");
        bar.type = "button";
        bar.className = "wiki-restraint-bar";
        bar.dataset.wikiInjected = "";
        bar.textContent = `${entry.icon || "⚖️"} ${entry.title || restraintDefaults.title}: reviewer mode until ${new Date(entry.until).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}`;
        bar.addEventListener("click", () => dialog.showModal());
        const content = document.querySelector(".wiki-content");
        if (content) content.before(bar);
        else document.body.prepend(bar);
    }

    // Warnings are shown once each, then only kept in the admins' record
    function showWarnings(warnings) {
        for (const warning of warnings || []) {
            if (Date.now() - Date.parse(warning.date) < warningDays * 864e5) {
                alertDialog({ ...warning, type: "warn" }, `strawberry-wiki-warning-seen:${warning.id}`);
            }
        }
    }

    function openWiki() {
        if (canView() || isPublicPage) {
            document.documentElement.classList.add("wiki-unlocked");
        } else {
            showViewGate();
        }
    }

    // The signed-in account, or the account last banned on this device
    const signedInName = (() => {
        try {
            return sessionStorage.getItem(accountStorageKey) || localStorage.getItem(accountStorageKey) || "";
        } catch {
            return "";
        }
    })();
    const deviceBan = readDeviceBan();
    const signedInKey = signedInName.trim().toLowerCase();
    // Both are checked: logging into another account on a banned device doesn't lift the device's ban
    const banKey = isPublicPage ? "" : signedInKey || deviceBan?.key || "";
    const deviceBanKey = isPublicPage ? "" : deviceBan?.key || "";
    // Resolves to the signed-in account's restraining order, if any; checkAccount waits for it before every save
    let restraintReady = Promise.resolve(readRestraint());

    if (!banKey) {
        openWiki();
    } else {
        // The page stays hidden while bans.json loads; if it can't be read, a ban saved on this device still counts
        const checking = fetch(bansFile, { cache: "no-store" })
            .then((response) => response.ok ? response.json() : response.status === 404 ? {} : Promise.reject(new Error("unreadable")))
            .then((data) => {
                const find = (key) => key && activeBan(data?.bans?.[key]) ? { ...data.bans[key], key } : null;
                const own = find(banKey);
                const onDevice = deviceBanKey && deviceBanKey !== banKey ? find(deviceBanKey) : null;
                return {
                    // A full ban on this device wins over the signed-in account's restraining order or nothing
                    entry: own && !isRestraint(own) ? own : onDevice && !isRestraint(onDevice) ? onDevice : own,
                    warnings: signedInName ? data?.warnings?.[banKey] || [] : []
                };
            });
        const timeout = new Promise((resolve, reject) => setTimeout(() => reject(new Error("slow")), 4000));
        const settled = Promise.race([checking, timeout]);
        restraintReady = settled.then(({ entry }) => {
            const order = isRestraint(entry) ? entry : null;
            saveRestraint(order);
            return order;
        }, () => readRestraint());
        settled.then(({ entry, warnings }) => {
            saveDeviceBan(isRestraint(entry) ? null : entry);
            if (entry && !isRestraint(entry)) {
                showBanScreen(entry);
                return;
            }
            openWiki();
            if (entry) showRestraint(entry);
            showWarnings(warnings);
        }, () => {
            const saved = deviceBan;
            if (saved) {
                showBanScreen(saved);
            } else {
                openWiki();
                const order = readRestraint();
                if (order?.key === banKey) showRestraint(order);
            }
        });
    }

    // Wrap the page body (everything between the header and the scripts) so it can be edited as one region.
    const header = document.querySelector(".site-header");
    const root = document.createElement("div");
    root.className = "wiki-content";
    const contentNodes = [];
    for (let node = header ? header.nextSibling : document.body.firstChild; node && node.nodeName !== "SCRIPT"; node = node.nextSibling) {
        contentNodes.push(node);
    }
    root.append(...contentNodes);
    if (header) {
        header.after(root);
    } else {
        document.body.prepend(root);
    }

    // Many pages were made from the home page and kept its "Strawberry MC|Home" title, so their tabs, bookmarks and
    // history all said Home. Name the tab after the page's heading instead (it's saved that way on the next commit).
    const genericTitle = /^\s*Strawberry MC\s*\|\s*Home\s*$/i;
    if (genericTitle.test(document.title) && !["index.html", "home-index.html"].includes(currentPage)) {
        const heading = root.querySelector("h1")?.textContent.trim();
        if (heading) document.title = `${heading} | Strawberry MC`;
    }

    // Interactive widgets (search box, buttons, bookmark list) are kept as-is and are not editable.
    const islands = [...root.querySelectorAll(islandSelector)].filter((element) =>
        !element.parentElement.closest(islandSelector) && !element.closest(".wiki-raw-html")
    );
    const islandMarkup = islands.map((element) => element.outerHTML);
    islands.forEach((element, index) => {
        element.dataset.wikiIsland = String(index);
    });

    /**
     * Hashes a given string using SHA-256
     * @param {string} text - The input text to convert
     * @returns {Promise<string>} The hex-encoded SHA-256 hash
     */
    async function convertToSha256(text) {
        const msgBuffer = new TextEncoder().encode(text);                    
        const hashBuffer = await window.crypto.subtle.digest('SHA-256', msgBuffer);
        const hashArray = Array.from(new Uint8Array(hashBuffer));                     
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    }

    function hashToBigInt(hashHex) {
        // Prefixing with '0x' tells JavaScript this is a hex string
        return BigInt("0x" + hashHex);
    }

    function isSafeUrl(value) {
        try {
            const { protocol } = new URL(value, document.baseURI);
            return ["http:", "https:", "mailto:", location.protocol].includes(protocol) && protocol !== "javascript:";
        } catch {
            return false;
        }
    }

    // Raw HTML blocks keep any tag a writer puts in, except anything that can run code: scripts, plugins,
    // event attributes (onclick…), javascript: links and framed documents written inline.
    const rawRemovedTags = new Set(["script", "object", "embed", "applet", "base", "meta", "template", "animate", "set", "handler", "listener"]);
    const rawUrlAttributes = new Set(["href", "xlink:href", "src", "action", "formaction", "data", "poster", "background", "lowsrc", "dynsrc", "ping", "codebase", "cite", "longdesc", "usemap", "manifest", "srcset"]);

    function cleanRawHtml(markup) {
        const inertDocument = document.implementation.createHTMLDocument("");
        const container = inertDocument.body;
        container.innerHTML = markup;
        for (const node of [...container.querySelectorAll("*")]) {
            if (!node.isConnected) {
                continue;
            }
            if (rawRemovedTags.has(node.localName.toLowerCase())) {
                node.remove();
                continue;
            }
            for (const { name, value } of [...node.attributes]) {
                const lower = name.toLowerCase();
                // Browsers ignore spaces and control characters inside "java script:"
                const url = value.replace(/[\u0000-\u0020]/g, "").toLowerCase();
                if (
                    lower.startsWith("on") || lower === "srcdoc" || lower === "contenteditable" || lower.startsWith("data-wiki") ||
                    /(?:java|vb|live)script:/.test(url) ||
                    (rawUrlAttributes.has(lower) && url.startsWith("data:") && !/^data:image\/(?:png|jpe?g|gif|webp|avif);/.test(url))
                ) {
                    node.removeAttribute(name);
                }
            }
            if (node.localName === "link" && /import|preload|prefetch/i.test(node.getAttribute("rel") || "")) {
                node.remove();
            }
        }
        return container.innerHTML;
    }

    function sanitizeMarkup(markup, { keepIslands = true } = {}) {
        const inertDocument = document.implementation.createHTMLDocument("");
        const container = inertDocument.body;
        container.innerHTML = markup;

        function clean(node) {
            for (const child of [...node.childNodes]) {
                if (child.nodeType !== Node.ELEMENT_NODE) {
                    if (child.nodeType !== Node.TEXT_NODE) {
                        child.remove();
                    }
                    continue;
                }

                if (child.hasAttribute("data-wiki-island")) {
                    const index = Number(child.getAttribute("data-wiki-island"));
                    if (keepIslands && Number.isInteger(index) && index >= 0 && index < islands.length) {
                        const placeholder = inertDocument.createElement("span");
                        placeholder.dataset.wikiIsland = String(index);
                        child.replaceWith(placeholder);
                    } else {
                        child.remove();
                    }
                    continue;
                }

                if (child.tagName === "DIV" && child.classList.contains("wiki-raw-html")) {
                    const block = inertDocument.createElement("div");
                    block.className = "wiki-raw-html";
                    block.innerHTML = cleanRawHtml(child.innerHTML);
                    child.replaceWith(block);
                    continue;
                }

                if (removedTags.has(child.tagName)) {
                    child.remove();
                    continue;
                }

                clean(child);
                if (!allowedTags.has(child.tagName)) {
                    child.replaceWith(...child.childNodes);
                    continue;
                }

                for (const { name, value } of [...child.attributes]) {
                    const allowed = allowedAttributes["*"].includes(name) || allowedAttributes[child.tagName]?.includes(name);
                    if (
                        !allowed ||
                        ((name === "href" || name === "src") && !isSafeUrl(value)) ||
                        (name === "target" && value !== "_blank") ||
                        ((name === "class" || name === "id") && !/^[\w\s-]*$/.test(value)) ||
                        (name === "data-original" && !/^[A-Za-z0-9+/=]*$/.test(value)) ||
                        (name === "data-pending-date" && !/^[\dT:.Z-]*$/.test(value)) ||
                        (name === "data-tab" && !/^[\w .+#-]{1,40}$/.test(value))
                    ) {
                        child.removeAttribute(name);
                    } else if (name === "style") {
                        const kept = allowedStyles
                            .map((property) => [property, child.style.getPropertyValue(property)])
                            .filter(([, propertyValue]) => propertyValue && !/url\(|expression/i.test(propertyValue));
                        if (kept.length > 0) {
                            child.setAttribute("style", kept.map(([property, propertyValue]) => `${property}: ${propertyValue}`).join("; "));
                        } else {
                            child.removeAttribute("style");
                        }
                    }
                }
            }
        }

        clean(container);
        return container.innerHTML;
    }

    function serializeContent() {
        const template = document.createElement("template");
        template.innerHTML = sanitizeMarkup(root.innerHTML);
        // Comment highlights are drawn in the browser and never saved into the page.
        for (const mark of template.content.querySelectorAll("mark.wiki-annotation-mark, a.wiki-autolink")) {
            mark.replaceWith(...mark.childNodes);
        }
        template.content.querySelectorAll(".mc-linked").forEach((slot) => slot.classList.remove("mc-linked"));
        template.content.querySelectorAll(".code-tab-bar").forEach((bar) => bar.remove());
        // Typing over a code box's placeholder can drop its <code> wrapper, so put it back.
        for (const pre of template.content.querySelectorAll("pre.code-box")) {
            if (pre.childNodes.length !== 1 || pre.firstChild.nodeName !== "CODE") {
                const code = document.createElement("code");
                code.className = "consolas";
                code.append(...pre.childNodes);
                pre.append(code);
            }
        }
        return template.innerHTML;
    }

    function applyContent(markup) {
        root.innerHTML = markup;
        for (const placeholder of root.querySelectorAll("span[data-wiki-island]")) {
            placeholder.replaceWith(islands[Number(placeholder.dataset.wikiIsland)]);
        }
        document.dispatchEvent(new Event("wiki-content-changed"));
    }

    function applyLegacyDraft(draft) {
        const leaves = [...root.querySelectorAll(legacyEditableSelector)].filter((element) =>
            !element.closest("[data-wiki-island]") && !element.querySelector(legacyEditableSelector)
        );
        leaves.forEach((element, index) => {
            if (typeof draft[index] === "string") {
                element.innerHTML = sanitizeMarkup(draft[index], { keepIslands: false });
            }
        });
    }

    function readLocalPages() {
        try {
            const parsed = JSON.parse(localStorage.getItem(localPagesStorageKey) || "[]");
            return Array.isArray(parsed) ? parsed.filter((page) => page && typeof page.file === "string") : [];
        } catch {
            return [];
        }
    }

    function saveLocalPage(entry) {
        const existing = readLocalPages().find((page) => page.file === entry.file);
        const pages = readLocalPages().filter((page) => page.file !== entry.file);
        // Merge so later saves keep fields like the article author and summary.
        pages.push({ ...existing, ...entry });
        try {
            localStorage.setItem(localPagesStorageKey, JSON.stringify(pages));
        } catch {
            // Search for browser-only pages is a convenience; editing still works without it.
        }
    }

    function getCurrentTitle() {
        return root.querySelector("h1")?.textContent.trim() || document.title;
    }

    function getDraftPageHref(file, title) {
        return `new-page.html?${new URLSearchParams({ file, title })}`;
    }

    function todayString() {
        return new Date().toLocaleDateString("en-CA");
    }

    function formatNewsDate(date) {
        const parsed = new Date(`${date}T00:00:00`);
        return Number.isNaN(parsed.getTime())
            ? date
            : parsed.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    }

    if (newPageFile) {
        const title = params.get("title")?.trim() || newPageFile.replace(/^(?:page|news|tutorial|doc)-|\.html$/g, "").replace(/-/g, " ");
        const heading = root.querySelector("h1");
        if (heading) {
            heading.textContent = title;
        }
        document.title = `${title} | Strawberry MC`;

        if (isNewsArticle) {
            const article = readLocalPages().find((page) => page.file === newPageFile);
            const byline = document.createElement("p");
            byline.className = "news-byline";
            byline.textContent = `By ${article?.author || "Unknown author"} · ${formatNewsDate(article?.date || todayString())}`;
            (heading || root.firstElementChild)?.after(byline);
            const backLink = document.createElement("p");
            backLink.innerHTML = '<a href="news.html">← Back to News</a>';
            root.append(backLink);
        }
    }

    // The document look: a measured column, a serif face and a title block. Set on the body so a document
    // reads as one whether it is being written or has been committed.
    if (isDocPage) {
        document.body.classList.add("wiki-document");
    }

    const originalContent = serializeContent();
    let savedContent = originalContent;

    // Page tools float in the corner while reading and join the formatting bar while editing.
    const toolbar = document.createElement("section");
    toolbar.className = "wiki-editor-toolbar";
    toolbar.setAttribute("aria-label", "Page editing tools");
    toolbar.innerHTML = `
        <button type="button" data-action="edit">Edit page</button>
        <button type="button" data-action="save" disabled>Save edits</button>
        <button type="button" data-action="cancel" disabled>Cancel</button>
        <button type="button" data-action="commit" title="Commit to GitHub">Commit<span class="wiki-long-label"> to GitHub</span></button>
        <details class="wiki-more-menu">
            <summary title="More page tools">More</summary>
            <div class="wiki-more-items">
                <button type="button" data-action="download">Download HTML</button>
                <button type="button" data-action="reset">Reset saved edits</button>
                <button type="button" data-action="unresolved" hidden>Mark as unresolved</button>
                <button type="button" data-action="keywords" hidden>Edit search keywords</button>
            </div>
        </details>
    `;
    document.body.append(toolbar);
    // The login page runs the site's sign-in, so nobody edits it from the browser
    const lockedPages = ["login.html"];
    const canEditPage = !lockedPages.includes(currentPage);
    if (!canEditPage) {
        toolbar.hidden = true;
    }

    const moreMenu = toolbar.querySelector(".wiki-more-menu");
    moreMenu.addEventListener("click", (event) => {
        if (event.target.closest("button")) {
            moreMenu.open = false;
        }
    });
    document.addEventListener("click", (event) => {
        if (moreMenu.open && !moreMenu.contains(event.target)) {
            moreMenu.open = false;
        }
    });

    // Messages appear briefly under the header instead of pushing the page down.
    const status = document.createElement("div");
    status.className = "wiki-editor-status";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    document.body.append(status);
    let statusTimer = null;
    new MutationObserver(() => {
        clearTimeout(statusTimer);
        status.classList.toggle("wiki-status-visible", status.textContent.trim() !== "");
        statusTimer = setTimeout(() => status.classList.remove("wiki-status-visible"), 8000);
    }).observe(status, { childList: true, characterData: true, subtree: true });

    // The menus replace the header's plain links in the browser only; saved pages keep the links as written.
    let originalNavMarkup = null;
    const navMenus = [
        ["Wiki", [["all-pages.html", "All Pages"], ["credits.html", "Credits"], ["page-bookmarked-pages.html", "Bookmarked Pages"], ["todo.html", "To Do"], ["bugs.html", "Bug Tracker"], ["changelog.html", "Changelog"], ["page-standardized-grammar-conventions-for-wiki-pages.html", "Grammar"]]],
        ["Community", [["news.html", "News"], ["ideas.html", "Ideas"], ["discussions.html", "Threads &amp; Debates"], ["notifications.html", "Notifications"], ["queue.html", "Queue"], ["archives.html", "Archives"], ["assets.html", "Assets"]]],
        // Casual is the side of the wiki that isn't about Strawberry MC: talking, and the words we make up
        // doing it. Notifications stays under Community, since it's about the wiki rather than the chatter.
        ["Casual", [["communications.html", "Chats"], ["dictionaries.html", "Dictionaries"]]]
    ];

    function buildNavMenu(label, links) {
        const menu = document.createElement("div");
        menu.className = "nav-menu";
        menu.dataset.wikiInjected = "";
        menu.innerHTML = `<button type="button" class="nav-menu-button" aria-haspopup="true" aria-expanded="false">${label} ▾</button>
            <div class="nav-menu-items">${links.map(([href, text]) => href
                ? `<a href="${href}"${href === currentPage ? ' aria-current="page"' : ""}>${text}</a>`
                : `<span class="nav-menu-heading">${text}</span>`).join("")}</div>`;
        const button = menu.querySelector("button");
        button.addEventListener("click", () => {
            const open = !menu.classList.contains("nav-menu-open");
            closeNavMenus();
            menu.classList.toggle("nav-menu-open", open);
            button.setAttribute("aria-expanded", String(open));
        });
        return menu;
    }

    function closeNavMenus() {
        for (const menu of document.querySelectorAll(".nav-menu-open")) {
            menu.classList.remove("nav-menu-open");
            menu.querySelector("button").setAttribute("aria-expanded", "false");
        }
    }

    document.addEventListener("click", (event) => {
        if (!event.target.closest(".nav-menu")) closeNavMenus();
    });
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") closeNavMenus();
    });

    if (header) {
        const nav = header.querySelector("nav");
        if (nav) {
            originalNavMarkup = nav.innerHTML;
            const pdfLink = nav.querySelector('a[href$=".pdf"], a[href="documents.html"]');
            for (const node of [...nav.childNodes]) {
                if (node.nodeType === Node.TEXT_NODE ? node.textContent.trim() === "|" : node.matches?.('a:not(.nav-button):not([href="home-index.html"])')) {
                    node.remove();
                }
            }
            for (const node of [...nav.childNodes]) {
                if (node.nodeType === Node.TEXT_NODE && node.textContent.includes("|")) {
                    node.textContent = node.textContent.replace(/\|/g, "");
                }
            }
            // About sits on its own beside Home
            const aboutLink = document.createElement("a");
            aboutLink.className = "wiki-about-link";
            aboutLink.href = "about.html";
            aboutLink.textContent = "About";
            aboutLink.dataset.wikiInjected = "";
            if (currentPage === "about.html") aboutLink.setAttribute("aria-current", "page");
            nav.insertBefore(aboutLink, pdfLink);
            // Docs sits beside About rather than in a menu: it's a section of its own, not part of Community
            const docsLink = document.createElement("a");
            docsLink.className = "wiki-docs-link";
            docsLink.href = "docs.html";
            docsLink.textContent = "Docs";
            docsLink.title = "Formal articles and documents";
            docsLink.dataset.wikiInjected = "";
            if (currentPage === "docs.html" || /^doc-/.test(targetFile)) docsLink.setAttribute("aria-current", "page");
            nav.insertBefore(docsLink, pdfLink);
            for (const [label, links] of navMenus) {
                nav.insertBefore(buildNavMenu(label, links), pdfLink);
            }
            // The ComScript Tutorial is only reached from here: its pages stay out of search
            const tutorialLink = document.createElement("a");
            tutorialLink.href = "tutorial-index.html";
            tutorialLink.className = "wiki-tutorial-link";
            tutorialLink.innerHTML = '<span class="nav-long">ComScript </span>Tutorial';
            tutorialLink.title = "ComScript Tutorial";
            tutorialLink.dataset.wikiInjected = "";
            if (/^tutorial-/.test(targetFile)) tutorialLink.setAttribute("aria-current", "page");
            nav.insertBefore(tutorialLink, pdfLink);
            // On narrow screens these links fold into one menu, so the account buttons stay on the top row
            const allMenu = buildNavMenu('☰<span class="nav-menu-word"> Menu</span>', [
                ["home-index.html", "Home"], ["about.html", "About"], ["docs.html", "Docs"], ["tutorial-index.html", "ComScript Tutorial"],
                [null, "Wiki"], ...navMenus[0][1], [null, "Community"], ...navMenus[1][1],
                [null, "Casual"], ...navMenus[2][1]
            ]);
            allMenu.classList.add("nav-menu-all");
            allMenu.querySelector("button").setAttribute("aria-label", "Menu");
            nav.prepend(allMenu);
            // Every page except the home page gets a search box in the middle of the header.
            if (!document.querySelector(".site-search")) {
                const headerSearch = document.createElement("form");
                headerSearch.className = "site-search wiki-header-search";
                headerSearch.setAttribute("role", "search");
                headerSearch.dataset.wikiInjected = "";
                headerSearch.innerHTML = `
                    <label class="visually-hidden" for="site-search-input">Search site content</label>
                    <input id="site-search-input" type="search" name="q" placeholder="Search the wiki..." autocomplete="off" aria-autocomplete="list" aria-controls="search-suggestions">
                    <button type="submit">Search</button>
                    <ul id="search-suggestions" class="search-suggestions" aria-label="Search suggestions" hidden></ul>
                    <p id="search-status" class="search-status" aria-live="polite"></p>
                `;
                nav.insertBefore(headerSearch, pdfLink);
                if (!document.querySelector('script[src$="search.js"]')) {
                    const searchScript = document.createElement("script");
                    searchScript.src = "search.js";
                    searchScript.dataset.wikiInjected = "";
                    document.body.append(searchScript);
                }
            }
            const newPageButton = document.createElement("button");
            newPageButton.type = "button";
            newPageButton.className = "nav-button wiki-new-page-button";
            newPageButton.dataset.wikiInjected = "";
            newPageButton.innerHTML = '+<span class="nav-long"> New page</span>';
            newPageButton.title = "Make a new page";
            newPageButton.setAttribute("aria-label", "New page");
            newPageButton.addEventListener("click", () => openNewPageDialog());
            nav.append(newPageButton);

            // "Log in" while signed out, the account name while signed in; both go to the login page.
            const accountLink = document.createElement("a");
            accountLink.className = "nav-button wiki-account-link";
            accountLink.dataset.wikiInjected = "";
            const accountName = readToken() && readAccount();
            accountLink.href = accountName ? `profile.html?${new URLSearchParams({ u: accountName })}` : currentPage === "login.html" ? "login.html" : `login.html?${new URLSearchParams({ next: currentPage + location.search + location.hash })}`;
            accountLink.textContent = accountName ? "👤 " : "Log in";
            if (accountName) accountLink.append(Object.assign(document.createElement("span"), { className: "wiki-account-name", textContent: accountName }));
            accountLink.title = accountName ? `Your profile and settings (signed in as ${accountName}, ${readRole()})` : "Log in or register";
            nav.append(accountLink);
            if (canReviewRole(readRole())) {
                const adminLink = document.createElement("a");
                adminLink.className = "nav-button wiki-admin-link";
                adminLink.dataset.wikiInjected = "";
                adminLink.href = "admin.html";
                adminLink.textContent = readRole() === "admin" ? "Admin" : "Review";
                nav.append(adminLink);
            }
            if (accountName) {
                const signOutButton = document.createElement("button");
                signOutButton.type = "button";
                signOutButton.className = "nav-button wiki-sign-out-button";
                signOutButton.dataset.wikiInjected = "";
                signOutButton.innerHTML = '<span class="nav-long">Sign out</span><span class="nav-short" aria-hidden="true">⏻</span>';
                signOutButton.setAttribute("aria-label", "Sign out");
                signOutButton.title = `Sign out of ${accountName} on this device`;
                signOutButton.addEventListener("click", () => {
                    window.wikiStore.signOut();
                    location.reload();
                });
                nav.append(signOutButton);
            }

            // "Open PDF" goes to the page listing every PDF and its older versions.
            if (pdfLink) {
                pdfLink.href = "documents.html";
                pdfLink.classList.add("wiki-pdf-link");
                // "Open PDF" shortens to "PDF" when space is tight
                if (/^\s*Open PDF\s*$/.test(pdfLink.textContent)) {
                    pdfLink.innerHTML = '<span class="nav-long">Open </span>PDF';
                    pdfLink.title = "PDF documents";
                }
                for (const name of ["target", "rel", "aria-haspopup", "aria-expanded"]) {
                    pdfLink.removeAttribute(name);
                }
            }
        }
    }

    // Communications is an app page, not something anyone writes, so the page-editing tools are hidden there
    // (hidden rather than removed, so everything that refers to them still works)
    if (currentPage === "communications.html") document.documentElement.classList.add("wiki-no-page-tools");

    const editButton = toolbar.querySelector('[data-action="edit"]');
    const saveButton = toolbar.querySelector('[data-action="save"]');
    const cancelButton = toolbar.querySelector('[data-action="cancel"]');
    const commitButton = toolbar.querySelector('[data-action="commit"]');
    const downloadButton = toolbar.querySelector('[data-action="download"]');
    const resetButton = toolbar.querySelector('[data-action="reset"]');
    const unresolvedButton = toolbar.querySelector('[data-action="unresolved"]');
    const keywordsButton = toolbar.querySelector('[data-action="keywords"]');
    const bookmarkButton = document.createElement("button");
    bookmarkButton.type = "button";
    bookmarkButton.className = "wiki-bookmark-button";
    bookmarkButton.setAttribute("aria-pressed", "false");
    const bookmarkStatus = status;
    if (!isNewPage) {
        toolbar.insertBefore(bookmarkButton, commitButton);
    }

    const bookmarkedPagesList = document.querySelector("#bookmarked-pages-list");

    function readBookmarks() {
        const serialized = localStorage.getItem(bookmarkStorageKey);
        if (serialized === null) {
            return [];
        }

        const parsed = JSON.parse(serialized);
        if (!Array.isArray(parsed) || parsed.some((page) =>
            !page ||
            typeof page.href !== "string" ||
            !/^[\w.-]+\.html$/.test(page.href) ||
            typeof page.title !== "string"
        )) {
            throw new Error("Saved bookmarks have an invalid format.");
        }
        return parsed;
    }

    function renderBookmarks(pages) {
        if (bookmarkedPagesList) {
            bookmarkedPagesList.replaceChildren();
            if (pages.length === 0) {
                const emptyMessage = document.createElement("p");
                emptyMessage.textContent = "You have not bookmarked any pages yet.";
                bookmarkedPagesList.append(emptyMessage);
            } else {
                const list = document.createElement("ul");
                for (const page of pages) {
                    const item = document.createElement("li");
                    const link = document.createElement("a");
                    link.href = page.href;
                    link.textContent = page.title;
                    item.append(link);
                    list.append(item);
                }
                bookmarkedPagesList.append(list);
            }
        }

        const isBookmarked = pages.some((page) => page.href === currentPage);
        bookmarkButton.setAttribute("aria-pressed", String(isBookmarked));
        bookmarkButton.textContent = isBookmarked ? "★ Bookmarked" : "☆ Bookmark";
        bookmarkButton.title = isBookmarked ? "Remove this page from your bookmarks" : "Bookmark this page";
    }

    bookmarkButton.addEventListener("click", () => {
        try {
            const pages = readBookmarks();
            const existingIndex = pages.findIndex((page) => page.href === currentPage);
            if (existingIndex === -1) {
                pages.push({ href: currentPage, title: getCurrentTitle() });
                bookmarkStatus.textContent = "Page bookmarked.";
            } else {
                pages.splice(existingIndex, 1);
                bookmarkStatus.textContent = "Bookmark removed.";
            }
            localStorage.setItem(bookmarkStorageKey, JSON.stringify(pages));
            renderBookmarks(pages);
        } catch (error) {
            bookmarkStatus.textContent = `Could not save bookmarks: ${error.message}`;
        }
    });

    window.addEventListener("storage", (event) => {
        if (event.key === bookmarkStorageKey) {
            try {
                renderBookmarks(readBookmarks());
            } catch (error) {
                bookmarkStatus.textContent = `Could not load bookmarks: ${error.message}`;
            }
        }
    });

    try {
        renderBookmarks(readBookmarks());
    } catch (error) {
        bookmarkStatus.textContent = `Could not load bookmarks: ${error.message}`;
        if (bookmarkedPagesList) {
            bookmarkedPagesList.textContent = `Could not load bookmarks: ${error.message}`;
        }
    }

    // Version history: every save is a commit, so the page's commits from the last month are its versions.
    const restoreRequestsFile = "restore-requests.json";
    const historyDays = 30;
    const historyButton = document.createElement("button");
    historyButton.type = "button";
    historyButton.className = "wiki-history-button";
    historyButton.textContent = "🕘 History";
    historyButton.title = "See what changed on this page in the last month";
    if (!isNewPage) {
        toolbar.insertBefore(historyButton, commitButton);
    }

    const historyDialog = document.createElement("dialog");
    historyDialog.className = "wiki-dialog wiki-history-dialog";
    historyDialog.innerHTML = `
        <button type="button" class="wiki-dialog-close" aria-label="Close version history" title="Close (Esc)">×</button>
        <h2>Version history</h2>
        <p class="wiki-dialog-hint">Every change to this page in the last ${historyDays} days, newest first. Open one to see what changed.</p>
        <div class="wiki-history-requests"></div>
        <p class="wiki-history-status" role="status"></p>
        <ol class="wiki-history-list"></ol>
        <div class="wiki-dialog-actions"><button type="button" value="cancel">Close</button></div>
    `;
    document.body.append(historyDialog);
    historyDialog.querySelector('[value="cancel"]').addEventListener("click", () => historyDialog.close());
    historyDialog.querySelector(".wiki-dialog-close").addEventListener("click", () => historyDialog.close());
    // Clicking the dimmed page around the dialog closes it too
    historyDialog.addEventListener("click", (event) => {
        const box = historyDialog.getBoundingClientRect();
        if (event.target === historyDialog && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)) {
            historyDialog.close();
        }
    });
    const historyStatus = historyDialog.querySelector(".wiki-history-status");
    const historyList = historyDialog.querySelector(".wiki-history-list");
    const historyRequests = historyDialog.querySelector(".wiki-history-requests");

    function historyElement(tag, className, ...children) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        node.append(...children.filter((child) => child !== null && child !== undefined));
        return node;
    }

    async function githubRead(path) {
        const token = readToken();
        const response = await fetch(`https://api.github.com/repos/${repository.owner}/${repository.name}/${path}`, {
            cache: "no-store",
            headers: { Accept: "application/vnd.github+json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }
        });
        if (response.status === 403 || response.status === 429) throw new Error("GitHub is limiting how often history can be loaded. Try again in a few minutes.");
        if (!response.ok) throw new Error(`Could not load the history (${response.status}).`);
        return response.json();
    }

    // Old versions never change, so each is fetched once
    const versionTexts = new Map();
    function readVersion(sha) {
        if (!versionTexts.has(sha)) {
            versionTexts.set(sha, fetch(`https://raw.githubusercontent.com/${repository.owner}/${repository.name}/${sha}/${encodeURIComponent(targetFile)}`)
                .then((response) => {
                    if (!response.ok) throw new Error(`Could not load that version (${response.status}).`);
                    return response.text();
                })
                .catch((error) => {
                    versionTexts.delete(sha);
                    throw error;
                }));
        }
        return versionTexts.get(sha);
    }

    // The page as lines of text, a bit like Markdown, so the changes read like a git diff without the HTML around them
    const historyBlocks = "h1, h2, h3, h4, h5, h6, p, li, pre, td, th, dt, dd, blockquote, figcaption, caption, summary";
    function versionLines(html) {
        const page = new DOMParser().parseFromString(html, "text/html");
        const content = page.querySelector(".wiki-content") || page.body;
        content.querySelectorAll("script, style, template, .wiki-editor-toolbar").forEach((node) => node.remove());
        const lines = [];
        const ownText = (node) => [...node.childNodes]
            .filter((child) => child.nodeType === Node.TEXT_NODE || (child.nodeType === Node.ELEMENT_NODE && !child.matches(historyBlocks) && !child.querySelector(historyBlocks)))
            .map((child) => child.textContent).join("").replace(/\s+/g, " ").trim();
        for (const node of content.querySelectorAll(`${historyBlocks}, img`)) {
            if (node.matches("img")) {
                lines.push(`[image: ${node.getAttribute("alt") || node.getAttribute("src") || ""}]`);
            } else if (node.matches("pre")) {
                lines.push(...node.textContent.replace(/\r/g, "").split("\n").filter((line) => line.trim()).map((line) => `    ${line}`));
            } else {
                const text = ownText(node);
                if (!text) continue;
                const heading = node.tagName.match(/^H(\d)$/);
                lines.push(heading ? `${"#".repeat(Number(heading[1]))} ${text}` : node.matches("li") ? `• ${text}` : node.matches("td, th") ? `| ${text}` : text);
            }
        }
        return lines;
    }

    // Line diff by longest common subsequence, after dropping the unchanged start and end
    function diffLines(before, after) {
        let start = 0;
        while (start < before.length && start < after.length && before[start] === after[start]) start++;
        let end = 0;
        while (end < before.length - start && end < after.length - start && before[before.length - 1 - end] === after[after.length - 1 - end]) end++;
        const a = before.slice(start, before.length - end);
        const b = after.slice(start, after.length - end);
        const middle = [];
        if (a.length * b.length > 4e6) {
            middle.push(...a.map((line) => ["-", line]), ...b.map((line) => ["+", line]));
        } else {
            const table = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1));
            for (let i = a.length - 1; i >= 0; i--) {
                for (let j = b.length - 1; j >= 0; j--) {
                    table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
                }
            }
            let i = 0;
            let j = 0;
            while (i < a.length || j < b.length) {
                if (i < a.length && j < b.length && a[i] === b[j]) {
                    middle.push([" ", a[i++]]);
                    j++;
                } else if (i < a.length && (j >= b.length || table[i + 1][j] >= table[i][j + 1])) {
                    middle.push(["-", a[i++]]);
                } else {
                    middle.push(["+", b[j++]]);
                }
            }
        }
        return [...before.slice(0, start).map((line) => [" ", line]), ...middle, ...before.slice(before.length - end).map((line) => [" ", line])];
    }

    // Changed lines with two lines around them, split into @@ hunks like git
    function renderDiff(diff) {
        const pre = historyElement("pre", "wiki-diff");
        const keep = new Set();
        diff.forEach(([kind], index) => {
            if (kind !== " ") for (let near = index - 2; near <= index + 2; near++) keep.add(near);
        });
        if (!keep.size) {
            pre.append(historyElement("span", "wiki-diff-note", "No changes to the text: only formatting, links or hidden parts of the page changed."));
            return pre;
        }
        let oldLine = 0;
        let newLine = 0;
        let last = -2;
        diff.forEach(([kind, line], index) => {
            if (kind !== "+") oldLine++;
            if (kind !== "-") newLine++;
            if (!keep.has(index)) return;
            if (index !== last + 1) pre.append(historyElement("span", "wiki-diff-hunk", `@@ line ${kind === "+" ? newLine : oldLine} @@\n`));
            last = index;
            pre.append(historyElement("span", kind === "+" ? "wiki-diff-add" : kind === "-" ? "wiki-diff-remove" : "wiki-diff-same", `${kind} ${line}\n`));
        });
        return pre;
    }

    const historyDate = (value) => new Date(value).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

    function readRestoreRequests() {
        const token = readToken();
        return (token ? getRepositoryFile(token, restoreRequestsFile).then((file) => JSON.parse(file?.text || "{}")) : fetch(restoreRequestsFile, { cache: "no-store" }).then((response) => response.ok ? response.json() : {}))
            .then((data) => (data.requests || []).filter((request) => request.file === targetFile))
            .catch(() => []);
    }

    function renderRestoreRequests(requests) {
        historyRequests.replaceChildren();
        if (!requests.length) return;
        const isAdmin = readRole() === "admin";
        historyRequests.append(historyElement("h3", "", isAdmin ? `Asked to restore (${requests.length})` : "Waiting for an admin"),
            historyElement("ul", "", ...requests.map((request) => {
                const answer = (approve) => async (event) => {
                    event.target.disabled = true;
                    historyStatus.textContent = approve ? "Restoring…" : "Saving…";
                    try {
                        await window.wikiStore.answerRestoreRequest(request, approve);
                        await loadHistory();
                        historyStatus.textContent = approve
                            ? `Restored the version from ${historyDate(request.versionDate)}. The live page updates in a minute or two; reload then to see it.`
                            : `Turned down ${request.by}'s request.`;
                    } catch (error) {
                        event.target.disabled = false;
                        historyStatus.textContent = `Could not save: ${error.message}`;
                    }
                };
                const approveButton = historyElement("button", "wiki-review-approve", "Restore it");
                approveButton.type = "button";
                approveButton.addEventListener("click", answer(true));
                const declineButton = historyElement("button", "wiki-review-disapprove", "Turn down");
                declineButton.type = "button";
                declineButton.addEventListener("click", answer(false));
                return historyElement("li", "",
                    historyElement("strong", "", request.by), ` asked ${historyDate(request.date)} to go back to the version from ${historyDate(request.versionDate)} `,
                    historyElement("code", "", request.sha.slice(0, 7)),
                    request.reason ? historyElement("q", "wiki-history-reason", request.reason) : null,
                    isAdmin ? historyElement("span", "wiki-history-actions", approveButton, declineButton) : null);
            })));
    }

    let historyLoading = null;
    function loadHistory() {
        if (historyLoading) return historyLoading;
        historyStatus.textContent = "Loading the history…";
        historyList.replaceChildren();
        const since = new Date(Date.now() - historyDays * 864e5).toISOString();
        const file = encodeURIComponent(targetFile);
        historyLoading = Promise.all([
            githubRead(`commits?sha=${repository.branch}&path=${file}&since=${since}&per_page=100`),
            githubRead(`commits?sha=${repository.branch}&path=${file}&until=${since}&per_page=1`),
            readRestoreRequests()
        ]).then(async ([commits, older, requests]) => {
            renderRestoreRequests(requests);
            // The version before the month started is what the oldest change is compared with
            const versions = commits.map((commit) => ({
                sha: commit.sha,
                message: commit.commit.message.split("\n")[0].replace(/ \(needs review\)$/, ""),
                needsReview: / \(needs review\)$/.test(commit.commit.message.split("\n")[0]),
                editor: commit.commit.message.match(/^Edited-by: (.+)$/m)?.[1].trim() || "",
                date: commit.commit.committer?.date || commit.commit.author?.date
            }));
            if (!versions.length) {
                historyStatus.textContent = older.length
                    ? `No changes in the last ${historyDays} days. It was last changed ${historyDate(older[0].commit.committer?.date)}.`
                    : "No history found for this page.";
                return;
            }
            historyStatus.textContent = `${versions.length} change${versions.length === 1 ? "" : "s"} in the last ${historyDays} days.`;
            const role = readRole();
            historyList.replaceChildren(...versions.map((version, index) => {
                const previous = versions[index + 1]?.sha || older[0]?.sha;
                const stats = historyElement("span", "wiki-history-stats", "…");
                const body = historyElement("div", "wiki-history-body", historyElement("p", "wiki-dialog-hint", "Loading the changes…"));
                const details = historyElement("details", "wiki-history-entry",
                    historyElement("summary", "",
                        historyElement("code", "wiki-history-sha", version.sha.slice(0, 7)),
                        " ", historyElement("span", "wiki-history-message", version.message),
                        version.needsReview ? historyElement("span", "notification-review-label", "Needs review") : null,
                        index === 0 ? historyElement("span", "wiki-history-current", "Current") : null,
                        historyElement("span", "wiki-history-meta", `${version.editor ? `${version.editor} · ` : ""}${historyDate(version.date)}`),
                        stats),
                    body);
                const diff = Promise.all([readVersion(version.sha), previous ? readVersion(previous) : ""]).then(([text, before]) =>
                    diffLines(before ? versionLines(before) : [], versionLines(text)));
                diff.then((lines) => {
                    const added = lines.filter(([kind]) => kind === "+").length;
                    const removed = lines.filter(([kind]) => kind === "-").length;
                    stats.replaceChildren(historyElement("span", "wiki-diff-add-count", `+${added}`), " ", historyElement("span", "wiki-diff-remove-count", `−${removed}`));
                }).catch(() => stats.replaceChildren());
                details.addEventListener("toggle", () => {
                    if (!details.open || body.dataset.loaded) return;
                    body.dataset.loaded = "true";
                    diff.then((lines) => {
                        const actions = historyElement("div", "wiki-history-actions");
                        if (index > 0 && role === "admin") {
                            const restore = historyElement("button", "wiki-primary-button", "Restore this version");
                            restore.type = "button";
                            restore.addEventListener("click", async () => {
                                if (!window.confirm(`Put this page back to how it was on ${historyDate(version.date)}? Every change since then is undone, but stays in the history, so it can be restored again.`)) return;
                                restore.disabled = true;
                                historyStatus.textContent = "Restoring…";
                                try {
                                    await window.wikiStore.restorePage(version.sha, version.date);
                                    await loadHistory();
                                    historyStatus.textContent = `Restored the version from ${historyDate(version.date)}. The live page updates in a minute or two; reload then to see it.`;
                                } catch (error) {
                                    restore.disabled = false;
                                    historyStatus.textContent = `Could not restore: ${error.message}`;
                                }
                            });
                            actions.append(restore);
                        } else if (index > 0 && role) {
                            const ask = historyElement("button", "wiki-primary-button", "Ask to restore this version");
                            ask.type = "button";
                            ask.addEventListener("click", async () => {
                                const reason = window.prompt("Why should this page go back to this version? An admin will see your answer.", "");
                                if (reason === null) return;
                                ask.disabled = true;
                                historyStatus.textContent = "Sending your request…";
                                try {
                                    await window.wikiStore.requestRestore(version.sha, version.date, reason.trim());
                                    historyStatus.textContent = "Asked. An admin can restore it from this page's history or the Review page.";
                                    renderRestoreRequests(await readRestoreRequests());
                                } catch (error) {
                                    ask.disabled = false;
                                    historyStatus.textContent = `Could not send the request: ${error.message}`;
                                }
                            });
                            actions.append(ask, historyElement("span", "wiki-dialog-hint", " Only admins can restore a page, so this asks one."));
                        }
                        const view = historyElement("a", "", "View this version's HTML");
                        view.href = `https://github.com/${repository.owner}/${repository.name}/blob/${version.sha}/${encodeURIComponent(targetFile)}`;
                        view.target = "_blank";
                        view.rel = "noopener";
                        actions.append(view);
                        body.replaceChildren(renderDiff(lines), actions);
                    }).catch((error) => {
                        body.dataset.loaded = "";
                        body.replaceChildren(historyElement("p", "wiki-dialog-error", error.message));
                    });
                });
                return historyElement("li", "", details);
            }));
            historyList.querySelector("details")?.setAttribute("open", "");
        }).catch((error) => {
            historyStatus.textContent = error.message;
        }).finally(() => {
            historyLoading = null;
        });
        return historyLoading;
    }

    function openHistory() {
        historyDialog.showModal();
        loadHistory();
    }
    historyButton.addEventListener("click", openHistory);
    // Links from the Review page and notifications open it straight away
    if (!isNewPage && location.hash === "#wiki-history") {
        window.addEventListener("load", openHistory, { once: true });
    }

    // Formatting bar shown at the bottom of the screen while editing.
    const formatBar = document.createElement("section");
    formatBar.className = "wiki-format-bar";
    formatBar.setAttribute("aria-label", "Formatting tools");
    formatBar.hidden = true;
    formatBar.innerHTML = `
        <div class="wiki-format-group">
            <select data-command="block" title="Text style" aria-label="Text style">
                <option value="p">Paragraph</option>
                <option value="h1">Heading 1</option>
                <option value="h2">Heading 2</option>
                <option value="h3">Heading 3</option>
                <option value="h4">Heading 4</option>
                <option value="h5">Heading 5</option>
                <option value="h6">Heading 6</option>
                <option value="blockquote">Quote</option>
                <option value="pre">Code block</option>
            </select>
            <select data-command="font" title="Font" aria-label="Font">
                <option value="" disabled selected>Font</option>
                <option value="default">Default</option>
                <option value="roman" class="roman">Times New Roman</option>
                <option value="consolas" class="consolas">Consolas</option>
                <option value="georgia" class="georgia">Georgia</option>
                <option value="comic" class="comic">Comic Sans</option>
            </select>
        </div>
        <div class="wiki-format-group">
            <button type="button" data-command="bold" title="Bold (Ctrl+B)" aria-label="Bold"><b>B</b></button>
            <button type="button" data-command="italic" title="Italic (Ctrl+I)" aria-label="Italic"><i>I</i></button>
            <button type="button" data-command="underline" title="Underline (Ctrl+U)" aria-label="Underline"><u>U</u></button>
            <button type="button" data-command="strikeThrough" title="Strikethrough (Ctrl+Shift+X)" aria-label="Strikethrough"><s>S</s></button>
            <button type="button" data-command="superscript" title="Superscript (Ctrl+Shift++ or Ctrl+.)" aria-label="Superscript">x<sup>2</sup></button>
            <button type="button" data-command="subscript" title="Subscript (Ctrl+Shift+- or Ctrl+,)" aria-label="Subscript">x<sub>2</sub></button>
            <button type="button" data-command="inlineCode" title="Inline code (Ctrl+E)" aria-label="Inline code"><span class="consolas">&lt;/&gt;</span></button>
            <label class="wiki-color-control" title="Text color">A<input type="color" data-command="foreColor" value="#1f4b5a" aria-label="Text color"></label>
            <label class="wiki-color-control" title="Highlight color">🖍<input type="color" data-command="hiliteColor" value="#fff4c2" aria-label="Highlight color"></label>
        </div>
        <div class="wiki-format-group">
            <button type="button" data-command="insertUnorderedList" title="Bullet list (Ctrl+Shift+8)" aria-label="Bullet list"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="2.5" cy="3.5" r="1.4" fill="currentColor"/><circle cx="2.5" cy="8" r="1.4" fill="currentColor"/><circle cx="2.5" cy="12.5" r="1.4" fill="currentColor"/><path d="M6 3.5h9M6 8h9M6 12.5h9" stroke="currentColor" stroke-width="1.6"/></svg></button>
            <button type="button" data-command="insertOrderedList" title="Numbered list (Ctrl+Shift+7)" aria-label="Numbered list"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><text x="0" y="5.5" font-size="5.5" fill="currentColor" font-family="Arial">1</text><text x="0" y="10" font-size="5.5" fill="currentColor" font-family="Arial">2</text><text x="0" y="14.5" font-size="5.5" fill="currentColor" font-family="Arial">3</text><path d="M6 3.5h9M6 8h9M6 12.5h9" stroke="currentColor" stroke-width="1.6"/></svg></button>
            <button type="button" data-command="outdent" title="Decrease indent (Shift+Tab)" aria-label="Decrease indent"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M1 2h14M1 14h14M8 6h7M8 10h7" stroke="currentColor" stroke-width="1.6"/><path d="M5.5 5.2v5.6L1.5 8z" fill="currentColor"/></svg></button>
            <button type="button" data-command="indent" title="Increase indent (Tab)" aria-label="Increase indent"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M1 2h14M1 14h14M8 6h7M8 10h7" stroke="currentColor" stroke-width="1.6"/><path d="M1.5 5.2v5.6L5.5 8z" fill="currentColor"/></svg></button>
            <div class="wiki-format-menu">
                <button type="button" class="wiki-format-menu-toggle" aria-haspopup="true" aria-expanded="false" title="Alignment" aria-label="Alignment"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M1 2.5h14M1 6.2h9M1 9.8h14M1 13.5h9" stroke="currentColor" stroke-width="1.6"/></svg><span aria-hidden="true">▾</span></button>
                <div class="wiki-format-menu-items wiki-format-menu-narrow" hidden>
                    <button type="button" data-command="justifyLeft"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M1 2.5h14M1 6.2h9M1 9.8h14M1 13.5h9" stroke="currentColor" stroke-width="1.6"/></svg> Align left</button>
                    <button type="button" data-command="justifyCenter"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M1 2.5h14M3.5 6.2h9M1 9.8h14M3.5 13.5h9" stroke="currentColor" stroke-width="1.6"/></svg> Align center</button>
                    <button type="button" data-command="justifyRight"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M1 2.5h14M6 6.2h9M1 9.8h14M6 13.5h9" stroke="currentColor" stroke-width="1.6"/></svg> Align right</button>
                </div>
            </div>
        </div>
        <div class="wiki-format-group">
            <div class="wiki-format-menu">
                <button type="button" class="wiki-format-menu-toggle" aria-haspopup="true" aria-expanded="false" title="Insert a box, table, diagram, image or divider">+ Insert ▾</button>
                <div class="wiki-format-menu-items" hidden>
                    <button type="button" data-command="textBox" title="To continue below it, press Enter twice at its end">Text box</button>
                    <button type="button" data-command="warningBox" title="Or turn the text box the cursor is in yellow">⚠ Warning box</button>
                    <button type="button" data-command="dangerBox" title="Or turn the text box the cursor is in red">⛔ Danger box</button>
                    <button type="button" data-command="codeBox" title="To continue below it, press the down arrow at its end or Enter twice">Code box</button>
                    <button type="button" data-command="codeTabs" title="Or add a Pseudocode tab to the code box the cursor is in">Code box with Java / Pseudocode tabs</button>
                    <button type="button" data-command="table">Table</button>
                    <button type="button" data-command="recipe">Crafting recipe</button>
                    <button type="button" data-command="blocks">Block diagram</button>
                    <button type="button" data-command="image" title="An image from a URL or a file in the wiki folder">Image</button>
                    <button type="button" data-command="insertHorizontalRule">Divider line</button>
                    <button type="button" data-command="rawHtml">Raw HTML block</button>
                </div>
            </div>
            <button type="button" data-command="link" title="Add a link (Ctrl+K)" aria-label="Link"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M6.8 9.2a3 3 0 0 0 4.2 0l2.6-2.6a3 3 0 0 0-4.2-4.2L8.2 3.6M9.2 6.8a3 3 0 0 0-4.2 0L2.4 9.4a3 3 0 0 0 4.2 4.2l1.2-1.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button>
        </div>
        <div class="wiki-format-group wiki-table-tools" hidden>
            <button type="button" data-command="tableRowAdd" title="Add a row below this one">+ Row</button>
            <button type="button" data-command="tableRowRemove" title="Remove this row">− Row</button>
            <button type="button" data-command="tableColumnAdd" title="Add a column to the right of this one">+ Col</button>
            <button type="button" data-command="tableColumnRemove" title="Remove this column">− Col</button>
        </div>
        <div class="wiki-format-group">
            <div class="wiki-format-menu">
                <button type="button" class="wiki-format-menu-toggle" aria-haspopup="true" aria-expanded="false" title="Remove formatting">Clear ▾</button>
                <div class="wiki-format-menu-items" hidden>
                    <button type="button" data-command="clearFormatting" title="Ctrl+\\">Clear formatting</button>
                    <button type="button" data-command="removeAllStyles" title="Including inline code, from the selection (or the whole page if nothing is selected)">Remove all styles</button>
                </div>
            </div>
            <button type="button" data-command="undo" title="Undo (Ctrl+Z)" aria-label="Undo"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M5 3 1.5 6.5 5 10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M2 6.5h7.5a4 4 0 0 1 0 8H6" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button>
            <button type="button" data-command="redo" title="Redo (Ctrl+Shift+Z)" aria-label="Redo"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M11 3l3.5 3.5L11 10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M14 6.5H6.5a4 4 0 0 0 0 8H10" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button>
        </div>
    `;
    document.body.append(formatBar);
    // Row and column buttons show while the cursor is in a table
    const tableTools = formatBar.querySelector(".wiki-table-tools");
    const blockSelect = formatBar.querySelector('[data-command="block"]');
    const fontSelect = formatBar.querySelector('[data-command="font"]');

    function escapeHtml(text) {
        const element = document.createElement("span");
        element.textContent = text;
        return element.innerHTML;
    }

    document.addEventListener("selectionchange", () => {
        const selection = document.getSelection();
        if (!editing || selection.rangeCount === 0) {
            return;
        }
        const range = selection.getRangeAt(0);
        if (!root.contains(range.commonAncestorContainer)) {
            return;
        }
        savedRange = range.cloneRange();

        const start = range.startContainer.nodeType === Node.ELEMENT_NODE ? range.startContainer : range.startContainer.parentElement;
        tableTools.hidden = !start.closest("td, th");
        const block = start.closest("h1, h2, h3, h4, h5, h6, blockquote, pre, p, li, td, th, div");
        const tag = block && root.contains(block) ? block.tagName.toLowerCase() : "p";
        blockSelect.value = [...blockSelect.options].some((option) => option.value === tag) ? tag : "p";
    });

    // Where the cursor is now, read straight away (the selectionchange event that updates savedRange comes later)
    function cursorRange() {
        const selection = document.getSelection();
        return selection.rangeCount > 0 && root.contains(selection.getRangeAt(0).commonAncestorContainer)
            ? selection.getRangeAt(0).cloneRange()
            : savedRange;
    }

    function selectRange(range) {
        root.focus({ preventScroll: true });
        if (range) {
            const selection = document.getSelection();
            selection.removeAllRanges();
            selection.addRange(range);
        }
    }

    function restoreSelection() {
        const selection = document.getSelection();
        const range = selection.rangeCount > 0 && root.contains(selection.getRangeAt(0).commonAncestorContainer)
            ? selection.getRangeAt(0).cloneRange()
            : savedRange;
        root.focus({ preventScroll: true });
        if (range) {
            selection.removeAllRanges();
            selection.addRange(range);
        }
    }

    // Chrome puts new lists inside the paragraph they were made from; move them out so the HTML stays valid.
    function unwrapListsFromParagraphs() {
        for (const list of root.querySelectorAll("p > ul, p > ol")) {
            const paragraph = list.parentElement;
            if (!paragraph.textContent.replace(list.textContent, "").trim()) {
                paragraph.replaceWith(...paragraph.childNodes);
            } else {
                paragraph.after(list);
            }
        }
    }

    function hasTextSelected() {
        const selection = document.getSelection();
        return selection.rangeCount > 0 && !selection.isCollapsed && root.contains(selection.getRangeAt(0).commonAncestorContainer);
    }

    // execCommand has no "wrap in this element" command, so mark the selection with a fake font and swap it out.
    function wrapSelection(makeElement) {
        const marker = "wiki-selection-marker";
        document.execCommand("styleWithCSS", false, false);
        document.execCommand("fontName", false, marker);
        for (const font of root.querySelectorAll(`font[face="${marker}"]`)) {
            const replacement = makeElement(font);
            if (replacement) {
                replacement.append(...font.childNodes);
                font.replaceWith(replacement);
            } else {
                font.replaceWith(...font.childNodes);
            }
        }
    }

    function applyFont(className) {
        wrapSelection((font) => {
            for (const span of font.querySelectorAll("span")) {
                span.classList.remove(...fontClasses);
                if (!span.classList.length && !span.hasAttribute("style")) {
                    span.replaceWith(...span.childNodes);
                } else if (!span.classList.length) {
                    span.removeAttribute("class");
                }
            }
            if (className === "default") {
                return null;
            }
            const span = document.createElement("span");
            span.className = className;
            return span;
        });
    }

    const styleTags = new Set([
        "ABBR", "B", "CODE", "DEL", "EM", "FONT", "I", "INS", "KBD", "MARK", "S", "SMALL", "SPAN", "STRIKE", "STRONG", "SUB", "SUP", "U"
    ]);

    function isStyleElement(element) {
        return styleTags.has(element.tagName) && !element.hasAttribute("data-wiki-island");
    }

    function stripStyles(container) {
        for (const element of [...container.querySelectorAll("*")]) {
            if (element.closest("[data-wiki-island], .wiki-raw-html")) {
                continue;
            }
            if (isStyleElement(element)) {
                element.replaceWith(...element.childNodes);
            } else {
                element.removeAttribute("style");
            }
        }
    }

    // Move `node` out of every styled ancestor in its block, splitting those ancestors so text
    // before and after the node keeps its formatting.
    function liftOutOfStyles(node) {
        for (let ancestor = node.parentElement; ancestor && root.contains(ancestor) && ancestor !== root; ancestor = node.parentElement) {
            if (!isStyleElement(ancestor)) {
                break;
            }
            for (const [start, end, insert] of [
                [(range) => range.setStart(ancestor, 0), (range) => range.setEndBefore(node), (clone) => ancestor.before(clone)],
                [(range) => range.setStartAfter(node), (range) => range.setEnd(ancestor, ancestor.childNodes.length), (clone) => ancestor.after(clone)]
            ]) {
                const range = document.createRange();
                start(range);
                end(range);
                const piece = range.extractContents();
                if (piece.textContent) {
                    const clone = ancestor.cloneNode(false);
                    clone.append(piece);
                    insert(clone);
                }
            }
            ancestor.replaceWith(...ancestor.childNodes);
        }
    }

    function removeAllStyles() {
        if (!hasTextSelected()) {
            if (!window.confirm("Nothing is selected. Remove all styles from the whole page?")) {
                return;
            }
            stripStyles(root);
            status.textContent = "Removed all styles from the page.";
            return;
        }

        const marker = "wiki-selection-marker";
        document.execCommand("styleWithCSS", false, false);
        document.execCommand("fontName", false, marker);
        const markers = [...root.querySelectorAll(`font[face="${marker}"]`)];
        for (const font of markers) {
            liftOutOfStyles(font);
            stripStyles(font);
            // Editors like VS Code put the background on a box around every line, so clear each level up to the page.
            for (let block = font.parentElement; block && block !== root; block = block.parentElement) {
                block.removeAttribute("style");
            }
        }
        const selection = document.getSelection();
        if (markers.length > 0) {
            const first = markers[0].firstChild;
            const last = markers.at(-1).lastChild;
            for (const font of markers) {
                font.replaceWith(...font.childNodes);
            }
            const range = document.createRange();
            range.setStartBefore(first);
            range.setEndAfter(last);
            selection.removeAllRanges();
            selection.addRange(range);
        }
        root.normalize();
        status.textContent = "Removed all styles from the selection.";
    }

    // insertHTML flattens blocks that land inside a paragraph, so place new blocks after the current one instead.
    function insertBlock(markup) {
        const template = document.createElement("template");
        template.innerHTML = markup.trim();
        const block = template.content.firstElementChild;
        if (hasTextSelected()) {
            document.execCommand("delete");
        }

        const selection = document.getSelection();
        let current = selection.rangeCount > 0 ? selection.getRangeAt(0).endContainer : null;
        if (current && current.nodeType !== Node.ELEMENT_NODE) {
            current = current.parentElement;
        }
        const cursor = selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
        // Go after the paragraph or heading the cursor is in, keeping lists, tables and boxes whole. When the cursor
        // is in a container holding other blocks (the page itself, text typed without paragraphs, or the one box
        // Google Docs and Word pastes come in), split that container at the cursor instead: going after the whole
        // container would put new blocks at the very end of the page.
        const lineSelector = "p, h1, h2, h3, h4, h5, h6, div, details, section, footer";
        let wrapper = null;
        if (!current || !root.contains(current) || !cursor) {
            current = null;
        } else {
            const box = current.closest(".code-tabs, ul, ol, table, pre, blockquote, figure, .mc-diagram, .wiki-raw-html, .wiki-textbox");
            const line = current.closest(lineSelector);
            if (box && root.contains(box) && box !== root) {
                current = box;
            } else if (line && root.contains(line) && line !== root &&
                !line.querySelector(`:scope > :is(${lineSelector}, ul, ol, table, pre, blockquote, figure)`)) {
                current = line;
            } else {
                wrapper = line && root.contains(line) ? line : root;
                current = null;
            }
        }

        if (wrapper) {
            let child = cursor.endContainer;
            if (child === wrapper) {
                wrapper.insertBefore(block, wrapper.childNodes[cursor.endOffset] || null);
            } else {
                while (child.parentNode !== wrapper) child = child.parentNode;
                child.after(block);
            }
        } else if (current) {
            current.after(block);
            if (current.matches("p") && !current.textContent.trim() && !current.querySelector("img, [data-wiki-island]")) {
                current.remove();
            }
        } else {
            root.append(block);
        }
        if (!block.nextElementSibling) {
            const paragraph = document.createElement("p");
            paragraph.append(document.createElement("br"));
            block.after(paragraph);
        }

        // Select the placeholder text itself (not its element) so typing replaces it but keeps the formatting.
        const target = block.querySelector("p, code, th, td") || block;
        const range = document.createRange();
        range.selectNodeContents(target.firstChild?.nodeType === Node.TEXT_NODE ? target.firstChild : target);
        selection.removeAllRanges();
        selection.addRange(range);
    }

    function selectedText() {
        return hasTextSelected() ? document.getSelection().toString() : "";
    }

    function selectedCell() {
        const selection = document.getSelection();
        if (!selection.rangeCount) return null;
        const node = selection.getRangeAt(0).startContainer;
        const cell = (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement).closest("td, th");
        return cell && root.contains(cell) ? cell : null;
    }

    function emptyCell(tag) {
        const cell = document.createElement(tag);
        cell.append(document.createElement("br"));
        return cell;
    }

    // Adds or removes the row or column the cursor is in
    function editTable(command) {
        const cell = selectedCell();
        if (!cell) {
            status.textContent = "Put the cursor in a table cell first.";
            return;
        }
        const row = cell.parentElement;
        const table = cell.closest("table");
        const rows = [...table.rows];
        const index = cell.cellIndex;
        const width = Math.max(...rows.map((item) => item.cells.length));
        if (command === "tableRowAdd") {
            const added = document.createElement("tr");
            for (let column = 0; column < width; column++) added.append(emptyCell("td"));
            if (row.parentElement.tagName === "THEAD") {
                const body = table.tBodies[0] || table.appendChild(document.createElement("tbody"));
                body.prepend(added);
            } else {
                row.after(added);
            }
            placeCaret(added.cells[Math.min(index, width - 1)], 0);
        } else if (command === "tableRowRemove") {
            if (rows.length <= 1) {
                status.textContent = "This is the table's only row. Select the whole table and delete it to remove it.";
                return;
            }
            const neighbour = rows[rows.indexOf(row) + 1] || rows[rows.indexOf(row) - 1];
            row.remove();
            placeCaret(neighbour.cells[Math.min(index, neighbour.cells.length - 1)], 0);
        } else if (command === "tableColumnAdd") {
            for (const item of rows) {
                const beside = item.cells[Math.min(index, item.cells.length - 1)];
                const added = emptyCell(beside?.tagName.toLowerCase() || "td");
                if (beside) beside.after(added);
                else item.append(added);
            }
            placeCaret(row.cells[Math.min(index + 1, row.cells.length - 1)], 0);
        } else {
            if (width <= 1) {
                status.textContent = "This is the table's only column. Select the whole table and delete it to remove it.";
                return;
            }
            for (const item of rows) item.cells[index]?.remove();
            placeCaret(row.cells[Math.min(index, row.cells.length - 1)], 0);
        }
        tableTools.hidden = !selectedCell();
    }

    // Code boxes, tables and text boxes swallow Enter, so the down arrow at their end (or Enter on an empty last line
    // of a code box) moves on to a normal paragraph below, adding one if needed.
    const boxSelector = "pre, table, .wiki-textbox";

    function leaveBox(box) {
        let next = box.nextElementSibling;
        if (!next || next.matches(`${boxSelector}, .code-tabs, .wiki-raw-html, [data-wiki-island], hr, h1, h2, h3, h4, h5, h6`)) {
            next = document.createElement("p");
            next.append(document.createElement("br"));
            box.after(next);
        }
        placeCaret(next, 0);
        next.scrollIntoView({ block: "nearest" });
    }

    function textOf(range) {
        const holder = document.createElement("div");
        holder.append(range.cloneContents());
        holder.querySelectorAll("br").forEach((br) => br.replaceWith("\n"));
        return holder.textContent;
    }

    root.addEventListener("keydown", (event) => {
        if (!editing || event.isComposing || !["ArrowDown", "ArrowRight", "Enter"].includes(event.key) || event.shiftKey) return;
        const selection = document.getSelection();
        if (!selection.rangeCount || !selection.isCollapsed) return;
        const range = selection.getRangeAt(0);
        const box = (range.startContainer.nodeType === Node.ELEMENT_NODE ? range.startContainer : range.startContainer.parentElement).closest(boxSelector);
        if (!box || !root.contains(box) || box.closest(".wiki-raw-html")) return;
        const rest = document.createRange();
        rest.setStart(range.endContainer, range.endOffset);
        rest.setEnd(box, box.childNodes.length);
        if (textOf(rest).replace(/\n$/, "") !== "") return;
        if (event.key === "Enter" && box.matches(".wiki-textbox")) {
            // Enter on an empty last line of a text box (so Enter twice at its end) leaves it
            const line = (range.startContainer.nodeType === Node.ELEMENT_NODE ? range.startContainer : range.startContainer.parentElement)
                .closest("p, h1, h2, h3, h4, h5, h6, li, div");
            if (!line || line === box || line.textContent.trim() || line.querySelector("img")) return;
            event.preventDefault();
            if (box.textContent.trim()) {
                line.remove();
            }
        } else if (event.key === "Enter") {
            const before = document.createRange();
            before.setStart(box, 0);
            before.setEnd(range.startContainer, range.startOffset);
            if (!box.matches("pre") || !textOf(before).endsWith("\n")) return;
            event.preventDefault();
            document.execCommand("delete");
        } else {
            event.preventDefault();
        }
        leaveBox(box.closest(".code-tabs") || box);
    });

    // Indenting inside a code box adds or removes four spaces at the start of each selected line, instead of
    // the browser's indent, which splits the code box apart.
    function codeBoxAt(selection) {
        if (!selection.rangeCount) return null;
        const node = selection.getRangeAt(0).startContainer;
        const box = (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement).closest("pre");
        return box && root.contains(box) ? box : null;
    }

    function indentCodeLines(box, outdent) {
        const range = document.getSelection().getRangeAt(0);
        // Where each line starts: after a <br>, after a newline, or at the start of the box
        const starts = [];
        let lineStarting = true;
        const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
        while (walker.nextNode()) {
            const node = walker.currentNode;
            if (node.nodeType === Node.ELEMENT_NODE) {
                if (node.tagName === "BR") lineStarting = true;
                continue;
            }
            if (lineStarting) starts.push([node, 0]);
            lineStarting = false;
            for (let index = node.data.indexOf("\n"); index !== -1; index = node.data.indexOf("\n", index + 1)) {
                if (index + 1 < node.data.length) starts.push([node, index + 1]);
                else lineStarting = true;
            }
        }
        // A line is selected when it starts before the selection ends and the next line starts after the selection starts
        const isSelectionStart = ([node, offset]) => node === range.startContainer && offset === range.startOffset;
        const selected = starts.filter((start, index) => {
            const next = starts[index + 1];
            return range.comparePoint(...start) <= 0 && (!next || (range.comparePoint(...next) >= 0 && !isSelectionStart(next)));
        });
        for (const [node, offset] of selected.reverse()) {
            if (outdent) {
                const spaces = node.data.slice(offset).match(/^( {1,4}|\t)/)?.[0].length || 0;
                if (spaces) node.deleteData(offset, spaces);
            } else {
                node.insertData(offset, "    ");
            }
        }
    }

    // Moving nodes around knocks the cursor out of them, so put it back exactly where it was afterwards
    function keepingCursor(move) {
        const selection = document.getSelection();
        const saved = selection.rangeCount ? (({ startContainer, startOffset, endContainer, endOffset }) =>
            ({ startContainer, startOffset, endContainer, endOffset }))(selection.getRangeAt(0)) : null;
        const result = move();
        if (saved && root.contains(saved.startContainer) && root.contains(saved.endContainer)) {
            const range = document.createRange();
            range.setStart(saved.startContainer, saved.startOffset);
            range.setEnd(saved.endContainer, saved.endOffset);
            selection.removeAllRanges();
            selection.addRange(range);
        }
        return result;
    }

    // Chrome indents a list item by wrapping it in a new list placed straight inside the old one. Move that list into
    // the item above it (joining a sub-list already there), so sub-lists number on their own: 1, 2 then a, b.
    function nestListsInItems() {
        keepingCursor(() => nestLists());
    }

    function nestLists() {
        for (const list of root.querySelectorAll(":is(ol, ul) > :is(ol, ul)")) {
            const above = list.previousElementSibling;
            if (above?.tagName !== "LI") continue;
            const existing = above.lastElementChild;
            if (existing?.tagName === list.tagName) {
                existing.append(...list.childNodes);
                list.remove();
            } else {
                above.append(list);
            }
        }
    }

    // Outdenting an item of a sub-list moves it up beside the item that held the sub-list; the items after it stay
    // under it. Returns false when the cursor isn't in a sub-list item, so the browser's outdent runs instead.
    function outdentListItem() {
        return keepingCursor(moveListItemOut);
    }

    function moveListItemOut() {
        const selection = document.getSelection();
        if (!selection.rangeCount) return false;
        const node = selection.getRangeAt(0).startContainer;
        const item = (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement).closest("li");
        const list = item?.parentElement;
        const outerItem = list?.parentElement;
        if (!item || !root.contains(item) || outerItem?.tagName !== "LI" ||
            !root.contains(selection.getRangeAt(0).endContainer) || !item.contains(selection.getRangeAt(0).endContainer)) {
            return false;
        }
        const later = [...list.children].slice([...list.children].indexOf(item) + 1);
        if (later.length) {
            const existing = item.lastElementChild?.tagName === list.tagName ? item.lastElementChild : null;
            const rest = existing || list.cloneNode(false);
            rest.append(...later);
            if (!existing) item.append(rest);
        }
        outerItem.after(item);
        if (!list.children.length) list.remove();
        return true;
    }

    function runCommand(command, value) {
        if (!editing) {
            return;
        }
        restoreSelection();

        const codeBox = (command === "indent" || command === "outdent") && codeBoxAt(document.getSelection());
        if (codeBox) {
            indentCodeLines(codeBox, command === "outdent");
            return;
        }

        switch (command) {
            case "block":
                document.execCommand("formatBlock", false, `<${value}>`);
                break;
            case "font":
                if (!hasTextSelected()) {
                    status.textContent = "Select some text first, then pick a font.";
                    break;
                }
                applyFont(value);
                break;
            case "inlineCode":
                if (!hasTextSelected()) {
                    status.textContent = "Select some text first to mark it as code.";
                    break;
                }
                wrapSelection(() => {
                    const code = document.createElement("code");
                    code.className = "consolas";
                    return code;
                });
                break;
            case "foreColor":
            case "hiliteColor":
                document.execCommand("styleWithCSS", false, true);
                document.execCommand(command, false, value);
                document.execCommand("styleWithCSS", false, false);
                break;
            case "rawHtml":
                openRawHtmlDialog(null);
                break;
            case "recipe":
                openRecipeDialog(null);
                break;
            case "blocks":
                openBlocksDialog(null);
                break;
            case "textBox":
            case "warningBox":
            case "dangerBox": {
                const kind = { textBox: "", warningBox: "wiki-warning", dangerBox: "wiki-danger" }[command];
                const node = cursorRange()?.startContainer;
                const existing = !hasTextSelected() && node && (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement).closest(".wiki-textbox");
                if (existing && root.contains(existing)) {
                    existing.classList.remove("wiki-warning", "wiki-danger");
                    if (kind) existing.classList.add(kind);
                    status.textContent = { textBox: "Made this a plain text box.", warningBox: "Made this a warning box.", dangerBox: "Made this a danger box." }[command];
                    break;
                }
                const placeholder = { textBox: "New text box", warningBox: "Warning text", dangerBox: "Danger text" }[command];
                insertBlock(`<div class="wiki-textbox${kind ? ` ${kind}` : ""}"><p>${escapeHtml(selectedText()) || placeholder}</p></div>`);
                break;
            }
            case "codeTabs": {
                const pseudocode = '<pre class="code-box" data-tab="Pseudocode"><code class="consolas">Pseudocode goes here</code></pre>';
                const existing = !hasTextSelected() && codeBoxAt(document.getSelection());
                if (existing && !existing.closest(".code-tabs")) {
                    const group = document.createElement("div");
                    group.className = "code-tabs";
                    existing.replaceWith(group);
                    existing.dataset.tab = "Java";
                    group.append(existing);
                    group.insertAdjacentHTML("beforeend", pseudocode);
                    setupCodeTabs();
                    status.textContent = "Added a Pseudocode tab to this code box.";
                    break;
                }
                if (existing) {
                    status.textContent = "This code box already has tabs.";
                    break;
                }
                insertBlock(`<div class="code-tabs"><pre class="code-box" data-tab="Java"><code class="consolas">${escapeHtml(selectedText()) || "Java goes here"}</code></pre>${pseudocode}</div>`);
                setupCodeTabs();
                break;
            }
            case "codeBox":
                insertBlock(`<pre class="code-box"><code class="consolas">${escapeHtml(selectedText()) || "Code goes here"}</code></pre>`);
                break;
            case "tableRowAdd":
            case "tableRowRemove":
            case "tableColumnAdd":
            case "tableColumnRemove":
                editTable(command);
                break;
            case "table":
                insertBlock(`
                    <table>
                        <thead><tr><th>Heading</th><th>Heading</th><th>Heading</th></tr></thead>
                        <tbody>
                            <tr><td>Cell</td><td>Cell</td><td>Cell</td></tr>
                            <tr><td>Cell</td><td>Cell</td><td>Cell</td></tr>
                        </tbody>
                    </table>`);
                break;
            case "link": {
                const text = selectedText();
                const url = window.prompt("Link address (for example page-voidstone.html or https://…)");
                restoreSelection();
                if (!url) {
                    break;
                }
                if (!isSafeUrl(url)) {
                    status.textContent = "That link address is not allowed.";
                    break;
                }
                if (text) {
                    document.execCommand("createLink", false, url);
                } else {
                    document.execCommand("insertHTML", false, `<a href="${escapeHtml(url)}">${escapeHtml(url)}</a>`);
                }
                break;
            }
            case "image": {
                const url = window.prompt("Image address (URL or file name in the wiki folder)");
                restoreSelection();
                if (!url) {
                    break;
                }
                if (!isSafeUrl(url)) {
                    status.textContent = "That image address is not allowed.";
                    break;
                }
                const alt = window.prompt("Short description of the image (for screen readers)") || "";
                restoreSelection();
                document.execCommand("insertHTML", false, `<img src="${escapeHtml(url)}" alt="${escapeHtml(alt)}">`);
                break;
            }
            case "clearFormatting":
                document.execCommand("removeFormat");
                if (hasTextSelected()) {
                    applyFont("default");
                }
                break;
            case "removeAllStyles":
                removeAllStyles();
                break;
            case "insertUnorderedList":
            case "insertOrderedList":
                document.execCommand(command);
                unwrapListsFromParagraphs();
                break;
            case "outdent":
                if (outdentListItem()) break;
                document.execCommand(command);
                nestListsInItems();
                break;
            case "indent":
                document.execCommand(command);
                nestListsInItems();
                break;
            default:
                document.execCommand(command);
        }
    }

    formatBar.addEventListener("mousedown", (event) => {
        // Keep the text selection in the page when a toolbar button is pressed.
        if (event.target.closest("button")) {
            event.preventDefault();
        }
    });

    // The Insert and Clear menus open above the bar and close once something in them is picked.
    function closeFormatMenus(except) {
        for (const menu of formatBar.querySelectorAll(".wiki-format-menu")) {
            if (menu === except) continue;
            menu.querySelector(".wiki-format-menu-items").hidden = true;
            menu.querySelector(".wiki-format-menu-toggle").setAttribute("aria-expanded", "false");
        }
    }

    formatBar.addEventListener("click", (event) => {
        const toggle = event.target.closest(".wiki-format-menu-toggle");
        if (toggle) {
            const menu = toggle.closest(".wiki-format-menu");
            const items = menu.querySelector(".wiki-format-menu-items");
            closeFormatMenus(menu);
            items.hidden = !items.hidden;
            toggle.setAttribute("aria-expanded", String(!items.hidden));
            return;
        }
        const button = event.target.closest("button[data-command]");
        if (button) {
            closeFormatMenus();
            runCommand(button.dataset.command);
        }
    });
    document.addEventListener("click", (event) => {
        if (!event.target.closest(".wiki-format-menu")) closeFormatMenus();
    });
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") closeFormatMenus();
    });

    formatBar.addEventListener("change", (event) => {
        const control = event.target.closest("[data-command]");
        if (control) {
            runCommand(control.dataset.command, control.value);
        }
        fontSelect.value = "";
    });

    function placeCaret(container, offset) {
        const range = document.createRange();
        range.setStart(container, offset);
        range.collapse(true);
        const selection = document.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
    }

    function lastListItemIn(item) {
        let nested = item.lastElementChild;
        while (nested && /^(UL|OL)$/.test(nested.tagName) && nested.lastElementChild) {
            item = nested.lastElementChild;
            nested = item.lastElementChild;
        }
        return item;
    }

    // Backspace at the start of a line just below a list joins it onto the list's last item.
    function joinParagraphOntoList(caret, start, event) {
        const paragraph = start.closest("p");
        const list = paragraph?.previousElementSibling;
        if (!paragraph || !root.contains(paragraph) || !list?.matches("ul, ol") || !list.lastElementChild) {
            return;
        }
        const before = document.createRange();
        before.setStart(paragraph, 0);
        before.setEnd(caret.startContainer, caret.startOffset);
        if (before.toString() !== "" || before.cloneContents().querySelector("img")) {
            return;
        }
        event.preventDefault();
        const previous = lastListItemIn(list.lastElementChild);
        const content = [...paragraph.childNodes];
        const hasText = content.some((node) => node.textContent.trim() || node.nodeName === "IMG");
        if (hasText && previous.lastChild?.nodeName === "BR") {
            previous.lastChild.remove();
        }
        const joinPoint = previous.childNodes.length;
        if (hasText) {
            previous.append(...content);
        }
        paragraph.remove();
        // The line had split a list in two; join the halves back up
        const rest = list.nextElementSibling;
        if (rest?.tagName === list.tagName) {
            list.append(...rest.children);
            rest.remove();
        }
        placeCaret(previous, joinPoint);
    }

    // Backspace at the start of a list item: the first press removes its bullet (or number), the second moves
    // the line out of the list as a normal paragraph (or up a level in a nested list), and a third joins it
    // onto the end of the item above.
    root.addEventListener("keydown", (event) => {
        if (!editing || event.key !== "Backspace" || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) {
            return;
        }
        const selection = document.getSelection();
        if (selection.rangeCount === 0 || !selection.isCollapsed) {
            return;
        }
        const caret = selection.getRangeAt(0);
        const start = caret.startContainer.nodeType === Node.ELEMENT_NODE ? caret.startContainer : caret.startContainer.parentElement;
        const item = start.closest("li");
        if (!item || !root.contains(item)) {
            joinParagraphOntoList(caret, start, event);
            return;
        }
        const before = document.createRange();
        before.setStart(item, 0);
        before.setEnd(caret.startContainer, caret.startOffset);
        if (before.toString() !== "" || before.cloneContents().querySelector("img")) {
            return;
        }

        event.preventDefault();
        if (!item.classList.contains("wiki-plain")) {
            item.classList.add("wiki-plain");
            return;
        }

        const list = item.parentElement;
        const later = [...list.children].slice([...list.children].indexOf(item) + 1);
        const outerItem = list.parentElement.closest("li");
        if (outerItem && root.contains(outerItem)) {
            // Nested list: the line moves up a level and gets its bullet back; the items after it stay under it.
            if (later.length) {
                const rest = list.cloneNode(false);
                rest.append(...later);
                item.append(rest);
            }
            outerItem.after(item);
            item.classList.remove("wiki-plain");
            if (!list.children.length) {
                list.remove();
            }
            placeCaret(item, 0);
            return;
        }

        // The line leaves the list as a normal paragraph, splitting the list if it was in the middle.
        const ownContent = [...item.childNodes].filter((node) => !/^(UL|OL)$/.test(node.nodeName));
        const hasText = ownContent.some((node) => node.textContent.trim() || node.nodeName === "IMG");
        const nestedLists = [...item.children].filter((child) => /^(UL|OL)$/.test(child.tagName));
        const paragraph = document.createElement("p");
        paragraph.append(...(hasText ? ownContent : [document.createElement("br")]));
        const after = [paragraph, ...nestedLists];
        if (later.length) {
            const rest = list.cloneNode(false);
            rest.removeAttribute("start");
            rest.append(...later);
            after.push(rest);
        }
        list.after(...after);
        item.remove();
        if (!list.children.length) {
            list.remove();
        }
        placeCaret(paragraph, 0);
    });

    root.addEventListener("paste", (event) => {
        if (!editing) {
            return;
        }
        event.preventDefault();
        const html = event.clipboardData.getData("text/html");
        if (html) {
            document.execCommand("insertHTML", false, sanitizeMarkup(html, { keepIslands: false }));
        } else {
            document.execCommand("insertText", false, event.clipboardData.getData("text/plain"));
        }
    });

    function markRawBlocks(value) {
        for (const block of root.querySelectorAll(".wiki-raw-html, .mc-diagram")) {
            if (value) {
                block.contentEditable = "false";
                block.title = block.matches(".mc-diagram") ? "Diagram: click to edit it" : "HTML block: click to edit its HTML";
            } else {
                block.removeAttribute("contenteditable");
                block.removeAttribute("title");
            }
        }
    }

    // Crafting recipes and block diagrams, drawn like the Minecraft Wiki's ---------------------------------------
    // Everything is plain HTML (spans with a title and a background colour), so it saves like any other text.
    const quoteAttribute = (text) => escapeHtml(text).replace(/"/g, "&quot;");

    // Each item or block gets its own steady colour
    function itemColor(name) {
        let hash = 0;
        for (const character of name.toLowerCase()) hash = (hash * 31 + character.charCodeAt(0)) % 360;
        return `hsl(${hash}, 42%, 74%)`;
    }

    function slotMarkup(name, extraClass = "", count = 1) {
        if (!name) return '<span class="mc-slot mc-empty"></span>';
        return `<span class="mc-slot${extraClass}" title="${quoteAttribute(name)}" style="background-color: ${itemColor(name)}"><span class="mc-slot-name">${escapeHtml(name)}</span>${count > 1 ? `<span class="mc-count">${count}</span>` : ""}</span>`;
    }

    function recipeMarkup({ slots, output, count, shapeless }) {
        return `<div class="mc-diagram mc-recipe"><span class="mc-recipe-label">${shapeless ? "Shapeless crafting" : "Crafting"}</span>`
            + `<div class="mc-grid">${slots.map((name) => slotMarkup(name)).join("")}</div>`
            + `<span class="mc-arrow">➜</span>${slotMarkup(output, " mc-output", count)}</div>`;
    }

    function blockLabel(name) {
        const words = name.split(/\s+/).filter(Boolean);
        return (words.length > 1 ? words.map((word) => word[0]).join("") : name).slice(0, 2);
    }

    function blocksMarkup({ rows, caption }) {
        const names = [...new Set(rows.flat().filter(Boolean))];
        const cell = (name) => name
            ? `<span class="mc-block" title="${quoteAttribute(name)}" style="background-color: ${itemColor(name)}">${escapeHtml(blockLabel(name))}</span>`
            : '<span class="mc-block mc-air"></span>';
        return `<figure class="mc-diagram mc-blocks"><div class="mc-block-grid">${rows.map((row) => `<div class="mc-block-row">${row.map(cell).join("")}</div>`).join("")}</div>`
            + (caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : "")
            + `<ul class="mc-legend">${names.map((name) => `<li><span class="mc-block" style="background-color: ${itemColor(name)}">${escapeHtml(blockLabel(name))}</span>${escapeHtml(name)}</li>`).join("")}</ul></figure>`;
    }

    // Element names to pick from while typing an item
    let elementNames = [];
    const itemList = document.createElement("datalist");
    itemList.id = "wiki-item-names";
    itemList.dataset.wikiInjected = "";
    document.body.append(itemList);

    function placeDiagram(block, markup, insertAt) {
        if (block) {
            const template = document.createElement("template");
            template.innerHTML = markup;
            block.replaceWith(template.content);
        } else {
            selectRange(insertAt);
            insertBlock(markup);
            document.getSelection().removeAllRanges();
        }
        markRawBlocks(true);
    }

    function openDiagramDialog(heading, fields, onSave, block) {
        // Typing in the dialog moves the cursor out of the page, so remember where it was
        const insertAt = cursorRange();
        const dialog = document.createElement("dialog");
        dialog.className = "wiki-dialog wiki-diagram-dialog";
        dialog.dataset.wikiInjected = "";
        dialog.innerHTML = `<form method="dialog"><h2>${heading}</h2>${fields}
            <div class="wiki-dialog-actions">
                ${block ? '<button type="button" data-diagram="delete">Delete diagram</button>' : ""}
                <button type="button" data-diagram="cancel">Cancel</button>
                <button type="submit" class="wiki-primary">${block ? "Save" : "Insert"}</button>
            </div></form>`;
        document.body.append(dialog);
        dialog.querySelector('[data-diagram="cancel"]').addEventListener("click", () => dialog.close());
        dialog.querySelector('[data-diagram="delete"]')?.addEventListener("click", () => {
            block.remove();
            dialog.close();
        });
        dialog.querySelector("form").addEventListener("submit", (event) => {
            event.preventDefault();
            const markup = onSave(dialog);
            if (markup) {
                placeDiagram(block, markup, insertAt);
                dialog.close();
            }
        });
        dialog.addEventListener("close", () => dialog.remove());
        dialog.showModal();
        return dialog;
    }

    function openRecipeDialog(block) {
        const slots = block ? [...block.querySelectorAll(".mc-grid .mc-slot")].map((slot) => slot.title || "") : new Array(9).fill("");
        const output = block?.querySelector(".mc-output");
        const input = (value, label) => `<input list="wiki-item-names" value="${quoteAttribute(value)}" aria-label="${label}" placeholder="Empty">`;
        openDiagramDialog(block ? "Edit crafting recipe" : "Insert crafting recipe",
            `<p class="wiki-dialog-hint">Type an item in each square of the crafting grid. Leave squares empty for none.</p>
            <div class="wiki-recipe-inputs">${slots.map((name, index) => input(name, `Square ${index + 1}`)).join("")}</div>
            <label for="wiki-recipe-output">Makes</label>
            <div class="wiki-recipe-output">${input(output?.title || "", "Result").replace("<input", '<input id="wiki-recipe-output" required')}
                <input type="number" min="1" max="64" value="${Number(output?.querySelector(".mc-count")?.textContent) || 1}" aria-label="How many"></div>
            <label class="wiki-checkbox"><input type="checkbox" name="shapeless"${block?.querySelector(".mc-recipe-label")?.textContent.startsWith("Shapeless") ? " checked" : ""}> Shapeless (items can go in any square)</label>`,
            (dialog) => {
                const fields = [...dialog.querySelectorAll(".wiki-recipe-inputs input")].map((field) => field.value.trim());
                const result = dialog.querySelector("#wiki-recipe-output").value.trim();
                if (!result || !fields.some(Boolean)) return "";
                return recipeMarkup({
                    slots: fields, output: result,
                    count: Math.min(64, Math.max(1, Number(dialog.querySelector('input[type="number"]').value) || 1)),
                    shapeless: dialog.querySelector('[name="shapeless"]').checked
                });
            }, block);
    }

    function openBlocksDialog(block) {
        const rows = block
            ? [...block.querySelectorAll(".mc-block-row")].map((row) => [...row.children].map((cell) => cell.title || "-").join(", ")).join("\n")
            : "Stone, Stone, Stone\nStone, -, Stone\nStone, Stone, Stone";
        openDiagramDialog(block ? "Edit block diagram" : "Insert block diagram",
            `<label for="wiki-blocks-rows">Blocks, one row per line</label>
            <textarea id="wiki-blocks-rows" rows="8" spellcheck="false" class="consolas">${escapeHtml(rows)}</textarea>
            <p class="wiki-dialog-hint">Separate blocks with commas. Use - for an empty space. Each block gets its own colour and a key below the diagram.</p>
            <label for="wiki-blocks-caption">Caption (optional)</label>
            <input id="wiki-blocks-caption" value="${quoteAttribute(block?.querySelector("figcaption")?.textContent || "")}">`,
            (dialog) => {
                const parsed = dialog.querySelector("#wiki-blocks-rows").value.split("\n").map((line) => line.trim()).filter(Boolean)
                    .map((line) => line.split(",").map((cell) => cell.trim()).map((cell) => cell === "-" ? "" : cell));
                if (!parsed.length || !parsed.flat().some(Boolean)) return "";
                return blocksMarkup({ rows: parsed.slice(0, 32).map((row) => row.slice(0, 32)), caption: dialog.querySelector("#wiki-blocks-caption").value.trim() });
            }, block);
    }

    // Write or change a block of raw HTML. block is null for a new one.
    function openRawHtmlDialog(block) {
        const insertAt = cursorRange();
        const dialog = document.createElement("dialog");
        dialog.className = "wiki-dialog wiki-raw-html-dialog";
        dialog.dataset.wikiInjected = "";
        dialog.innerHTML = `
            <form method="dialog">
                <h2>${block ? "Edit HTML block" : "Insert HTML"}</h2>
                <label for="wiki-raw-html-source">HTML</label>
                <textarea id="wiki-raw-html-source" rows="14" spellcheck="false" class="consolas"></textarea>
                <p class="wiki-dialog-hint">Any HTML tags work, including &lt;style&gt;, &lt;iframe&gt; and forms. Scripts, onclick-style attributes and javascript: links are removed when the block is saved.</p>
                <div class="wiki-dialog-actions">
                    ${block ? '<button type="button" data-raw="delete">Delete block</button>' : ""}
                    <button type="button" data-raw="cancel">Cancel</button>
                    <button type="submit" class="wiki-primary">${block ? "Update" : "Insert"}</button>
                </div>
            </form>
        `;
        const source = dialog.querySelector("textarea");
        source.value = block ? cleanRawHtml(block.innerHTML).trim() : "";
        dialog.querySelector('[data-raw="cancel"]').addEventListener("click", () => dialog.close());
        dialog.querySelector('[data-raw="delete"]')?.addEventListener("click", () => {
            block.remove();
            dialog.close();
        });
        dialog.querySelector("form").addEventListener("submit", (event) => {
            event.preventDefault();
            const markup = cleanRawHtml(source.value).trim();
            dialog.close();
            if (!markup) {
                return;
            }
            if (block) {
                block.innerHTML = markup;
            } else {
                selectRange(insertAt);
                insertBlock(`<div class="wiki-raw-html">${markup}</div>`);
                markRawBlocks(true);
                document.getSelection().removeAllRanges();
            }
            status.textContent = source.value.trim() === markup ? "HTML block saved." : "HTML block saved. Parts that could run scripts were removed.";
        });
        dialog.addEventListener("close", () => dialog.remove());
        document.body.append(dialog);
        dialog.showModal();
        source.focus();
    }

    root.addEventListener("click", (event) => {
        const block = editing && event.target.closest(".wiki-raw-html, .mc-diagram");
        if (block && root.contains(block)) {
            event.preventDefault();
            if (block.matches(".mc-recipe")) openRecipeDialog(block);
            else if (block.matches(".mc-blocks")) openBlocksDialog(block);
            else openRawHtmlDialog(block);
        }
    });

    // Reviewers' page edits ---------------------------------------------------------------------------------
    // When a reviewer commits a page, every paragraph or block they added, changed or deleted is wrapped in a
    // <div class="wiki-pending"> that remembers the original. It shows in red until an admin approves it (the
    // change stays) or disapproves it (the original comes back).
    const pendingPagesFile = "pending-pages.json";
    const todoFile = "todo.json";
    const pendingSelector = "div.wiki-pending";
    const draftPrefix = /^\[draft\]\s*/i;

    function pendingWrapper(inner, original, name, date, removal = false) {
        const wrapper = document.createElement("div");
        wrapper.className = removal ? "wiki-pending wiki-pending-removal" : "wiki-pending";
        wrapper.dataset.pendingBy = name;
        wrapper.dataset.pendingDate = date;
        wrapper.dataset.original = encodeBase64(original);
        wrapper.innerHTML = inner;
        return wrapper.outerHTML;
    }

    function topLevelBlocks(markup) {
        const template = document.createElement("template");
        template.innerHTML = markup;
        return [...template.content.childNodes]
            .filter((node) => node.nodeType === Node.ELEMENT_NODE || node.textContent.trim())
            .map((node) => node.nodeType === Node.ELEMENT_NODE ? node.outerHTML : escapeHtml(node.textContent));
    }

    const isPendingMarkup = (markup) => /^<div class="wiki-pending[" ]/.test(markup);

    // Compares the page as committed with the reviewer's version, block by block (longest common subsequence),
    // and wraps whatever differs.
    function markPendingChanges(baseMarkup, newMarkup, name) {
        const before = topLevelBlocks(baseMarkup);
        const after = topLevelBlocks(newMarkup);
        const lengths = Array.from({ length: before.length + 1 }, () => new Array(after.length + 1).fill(0));
        for (let i = before.length - 1; i >= 0; i--) {
            for (let j = after.length - 1; j >= 0; j--) {
                lengths[i][j] = before[i] === after[j] ? lengths[i + 1][j + 1] + 1 : Math.max(lengths[i + 1][j], lengths[i][j + 1]);
            }
        }
        const date = new Date().toISOString();
        const output = [];
        let removed = [];
        let added = [];
        const flush = () => {
            // Blocks that were already waiting for review keep their wrapper and original
            const keptPending = added.filter(isPendingMarkup);
            const newBlocks = added.filter((markup) => !isPendingMarkup(markup));
            const oldBlocks = removed.filter((markup) => !isPendingMarkup(markup));
            // A deleted block that was itself waiting for review goes back to its original, marked for removal
            for (const markup of removed.filter(isPendingMarkup)) {
                const template = document.createElement("template");
                template.innerHTML = markup;
                const block = template.content.firstElementChild;
                const stillThere = keptPending.some((kept) => kept.includes(`data-pending-date="${block.dataset.pendingDate}"`) && kept.includes(`data-pending-by="${escapeHtml(block.dataset.pendingBy || "")}"`));
                const original = block.dataset.original ? decodeBase64(block.dataset.original) : "";
                if (!stillThere && original) oldBlocks.push(original);
            }
            output.push(...keptPending);
            const paired = Math.min(oldBlocks.length, newBlocks.length);
            for (let index = 0; index < paired; index++) output.push(pendingWrapper(newBlocks[index], oldBlocks[index], name, date));
            for (const markup of newBlocks.slice(paired)) output.push(pendingWrapper(markup, "", name, date));
            for (const markup of oldBlocks.slice(paired)) output.push(pendingWrapper(markup, markup, name, date, true));
            removed = [];
            added = [];
        };
        let i = 0;
        let j = 0;
        while (i < before.length || j < after.length) {
            if (i < before.length && j < after.length && before[i] === after[j]) {
                flush();
                output.push(after[j]);
                i++;
                j++;
            } else if (j < after.length && (i >= before.length || lengths[i][j + 1] >= lengths[i + 1][j])) {
                added.push(after[j++]);
            } else {
                removed.push(before[i++]);
            }
        }
        flush();
        return output.join("\n");
    }

    // Takes out the [UNRESOLVED] callouts and tags. "[UNRESOLVED: ... DO NOT CHANGE ...]" is a request from people, so it stays.
    // The note goes straight after the page's title
    function addUnresolvedNote(markup, note) {
        const line = `<p><strong>${escapeHtml(note)}</strong></p>`;
        return /<\/h1>/i.test(markup) ? markup.replace(/<\/h1>/i, (end) => `${end}\n        ${line}`) : `${line}\n${markup}`;
    }

    function stripUnresolvedNotes(markup) {
        const keep = (match, note) => /do not change/i.test(note) ? match : "";
        return markup
            .replace(/[ \t]*<(p|footer)\b[^>]*>\s*(?:<(?:strong|b)>)?\s*(\[unresolved\b[^\]<]*\])(?:\s*The source[^<]*)?\s*(?:<\/(?:strong|b)>)?\s*<\/\1>[ \t]*(?:\r?\n)?/gi, (match, tag, note) => keep(match, note))
            .replace(/[ \t]*(\[unresolved\b[^\]<]*\])/gi, keep);
    }

    function pendingBlocks() {
        return [...root.querySelectorAll(pendingSelector)];
    }

    function describePending(block) {
        const when = block.dataset.pendingDate ? new Date(block.dataset.pendingDate).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }) : "";
        const kind = block.classList.contains("wiki-pending-removal") ? "Deletion" : block.dataset.original ? "Change" : "Addition";
        return `${kind} by ${block.dataset.pendingBy || "a reviewer"}${when ? `, ${when}` : ""}`;
    }

    // Approving keeps the change; disapproving puts the original back (or drops an added block)
    function resolvePending(block, approve) {
        const removal = block.classList.contains("wiki-pending-removal");
        if (approve) {
            if (removal) {
                block.remove();
            } else {
                block.replaceWith(...block.childNodes);
            }
        } else {
            const template = document.createElement("template");
            template.innerHTML = sanitizeMarkup(block.dataset.original ? decodeBase64(block.dataset.original) : "");
            block.replaceWith(template.content);
        }
    }

    async function updatePendingPages(token, change, message) {
        return updateRepositoryJson(token, pendingPagesFile, (data) => {
            data.pages = data.pages || {};
            change(data.pages);
        }, message);
    }

    // "[draft] X" becomes "X" in search once the draft is approved
    async function renameDraftInSearch(token, file, title) {
        const searchFile = await getRepositoryFile(token, "search.js");
        const line = searchFile?.text.split("\n").find((text) => text.includes(`href: ${JSON.stringify(file)}`));
        if (line) {
            const renamed = line.replace(`title: ${JSON.stringify(title)}`, `title: ${JSON.stringify(title.replace(draftPrefix, ""))}`);
            await putRepositoryFile(token, "search.js", searchFile.text.replace(line, renamed), `Rename ${title} in search`, searchFile.sha);
        }
    }

    // Commits the page after an admin or editor approved or disapproved changes
    async function commitReview(message, { approveDraft = false } = {}) {
        const token = readToken();
        if (!token || !canReviewRole(readRole()) || !canReviewRole(await checkAccount(token))) {
            throw new Error("Only admins and editors can approve changes. Log in as one.");
        }
        const title = getCurrentTitle();
        if (approveDraft && draftPrefix.test(title)) {
            const heading = root.querySelector("h1");
            if (heading) heading.textContent = title.replace(draftPrefix, "");
            document.title = document.title.replace(draftPrefix, "");
        }
        savedContent = serializeContent();
        const existing = await getRepositoryFile(token, targetFile);
        const pageHtml = buildPageHtml().replace(/\r?\n/g, !existing || existing.text.includes("\r\n") ? "\r\n" : "\n");
        await putRepositoryFile(token, targetFile, pageHtml, message, existing?.sha);
        try {
            localStorage.removeItem(storageKey);
        } catch {
            // The draft simply stays in this browser.
        }
        if (approveDraft && draftPrefix.test(title)) {
            await renameDraftInSearch(token, targetFile, title);
        }
        if (!pendingBlocks().length) {
            await updatePendingPages(token, (pages) => { delete pages[targetFile]; }, `Update review queue for ${title.replace(draftPrefix, "")} page`);
        }
    }

    const reviewBanner = document.createElement("div");
    reviewBanner.className = "wiki-review-banner";
    reviewBanner.dataset.wikiInjected = "";
    reviewBanner.hidden = true;
    root.before(reviewBanner);

    const reviewPopover = document.createElement("div");
    reviewPopover.className = "wiki-review-popover";
    reviewPopover.dataset.wikiInjected = "";
    reviewPopover.hidden = true;
    document.body.append(reviewPopover);

    async function runReview(action, message, options) {
        reviewPopover.hidden = true;
        const before = root.innerHTML;
        try {
            action();
            status.textContent = "Saving the review…";
            await commitReview(message, options);
            status.textContent = "Saved. The live site usually updates within a minute or two.";
        } catch (error) {
            root.innerHTML = before;
            status.textContent = `Could not save the review: ${error.message}`;
        }
        renderReviewState();
    }

    function renderReviewState() {
        const blocks = pendingBlocks();
        const title = getCurrentTitle();
        const isDraft = draftPrefix.test(title);
        reviewBanner.hidden = !blocks.length && !isDraft;
        if (reviewBanner.hidden) {
            return;
        }
        const admin = canReviewRole(readRole());
        reviewBanner.replaceChildren();
        const text = document.createElement("span");
        text.textContent = isDraft
            ? `This is a draft page. ${blocks.length ? `${blocks.length} part${blocks.length === 1 ? "" : "s"} still need${blocks.length === 1 ? "s" : ""} an admin's or editor's approval.` : "Every part is approved; an admin can publish it."}`
            : `${blocks.length} change${blocks.length === 1 ? "" : "s"} on this page ${blocks.length === 1 ? "is" : "are"} waiting for an admin's or editor's review and show${blocks.length === 1 ? "s" : ""} in red.`;
        reviewBanner.append(text);
        if (admin) {
            const button = (label, className, onclick) => {
                const element = document.createElement("button");
                element.type = "button";
                element.className = className;
                element.textContent = label;
                element.addEventListener("click", onclick);
                reviewBanner.append(element);
            };
            const plain = title.replace(draftPrefix, "");
            button(isDraft ? "Approve entire draft" : "Approve all", "wiki-review-approve", () => runReview(
                () => pendingBlocks().forEach((block) => resolvePending(block, true)),
                isDraft ? `${readAccount()} approves the draft ${plain} page` : `${readAccount()} approves all changes to ${plain} page`,
                { approveDraft: isDraft }));
            if (blocks.length) {
                button("Disapprove all", "wiki-review-disapprove", () => {
                    if (window.confirm(`Undo all ${blocks.length} pending change${blocks.length === 1 ? "" : "s"} on this page?`)) {
                        runReview(() => pendingBlocks().forEach((block) => resolvePending(block, false)), `${readAccount()} disapproves all changes to ${plain} page`);
                    }
                });
            }
            const hint = document.createElement("span");
            hint.className = "wiki-review-hint";
            hint.textContent = "Click a red part to review it on its own.";
            if (blocks.length) reviewBanner.append(hint);
        }
    }

    function showReviewPopover(block) {
        const plain = getCurrentTitle().replace(draftPrefix, "");
        reviewPopover.replaceChildren();
        const info = document.createElement("p");
        info.textContent = describePending(block);
        reviewPopover.append(info);
        if (block.dataset.original && !block.classList.contains("wiki-pending-removal")) {
            const original = document.createElement("details");
            const summary = document.createElement("summary");
            summary.textContent = "Show the original";
            const body = document.createElement("div");
            body.className = "wiki-review-original";
            body.innerHTML = sanitizeMarkup(decodeBase64(block.dataset.original));
            original.append(summary, body);
            reviewPopover.append(original);
        }
        const actions = document.createElement("p");
        for (const [label, className, approve] of [["Approve", "wiki-review-approve", true], ["Disapprove", "wiki-review-disapprove", false]]) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = className;
            button.textContent = label;
            button.addEventListener("click", () => runReview(() => resolvePending(block, approve),
                `${readAccount()} ${approve ? "approves" : "disapproves"} a change to ${plain} page`));
            actions.append(button);
        }
        const close = document.createElement("button");
        close.type = "button";
        close.textContent = "Close";
        close.addEventListener("click", () => { reviewPopover.hidden = true; });
        actions.append(close);
        reviewPopover.append(actions);
        const rect = block.getBoundingClientRect();
        reviewPopover.style.top = `${window.scrollY + rect.bottom + 6}px`;
        reviewPopover.style.left = `${Math.max(8, Math.min(window.scrollX + rect.left, window.scrollX + document.documentElement.clientWidth - 360))}px`;
        reviewPopover.hidden = false;
    }

    root.addEventListener("click", (event) => {
        if (editing || !canReviewRole(readRole())) return;
        const block = event.target.closest(pendingSelector);
        if (block && root.contains(block) && !event.target.closest("a, button, input, select, textarea, summary")) {
            showReviewPopover(block);
        }
    });
    document.addEventListener("click", (event) => {
        if (!reviewPopover.hidden && !reviewPopover.contains(event.target) && !event.target.closest(pendingSelector)) {
            reviewPopover.hidden = true;
        }
    });
    renderReviewState();

    // Pages on the To Do list get a bar with a Resolve button ------------------------------------------------
    function showTodoBanner(entry) {
        document.querySelector(".wiki-todo-banner")?.remove();
        const bar = document.createElement("div");
        bar.className = "wiki-todo-banner";
        bar.dataset.wikiInjected = "";
        bar.innerHTML = 'This page is marked incomplete and is on the <a href="todo.html">To Do list</a>. ';
        if (canReviewRole(readRole())) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "wiki-review-approve";
            button.textContent = "Resolve";
            button.addEventListener("click", async () => {
                if (editing) {
                    status.textContent = "Save or cancel your edits before resolving this page.";
                    return;
                }
                if (!window.confirm(`Mark ${entry.title} as resolved? Its [UNRESOLVED] notes are removed from the page. [coming soon] notes stay.`)) return;
                button.disabled = true;
                try {
                    await window.wikiStore.resolveTodoPage(entry.file, entry.title);
                    savedContent = stripUnresolvedNotes(savedContent);
                    applyContent(savedContent);
                    bar.remove();
                    unresolvedButton.hidden = !canMarkUnresolved();
                    status.textContent = "Resolved. The live site usually updates within a minute or two.";
                } catch (error) {
                    button.disabled = false;
                    status.textContent = `Could not resolve this page: ${error.message}`;
                }
            });
            bar.append(button);
        }
        root.before(bar);
        unresolvedButton.hidden = true;
    }

    const canMarkUnresolved = () => !isNewPage && /^page-/.test(currentPage) && canReviewRole(readRole()) && !document.querySelector(".wiki-todo-banner");
    unresolvedButton.hidden = !canMarkUnresolved();
    if (!isNewPage && /^page-/.test(currentPage)) {
        fetch(todoFile, { cache: "no-cache" }).then((response) => response.ok ? response.json() : {}).then((todo) => {
            const entry = (todo.pages || []).find((page) => page.file === currentPage && !page.resolved);
            if (entry) showTodoBanner(entry);
        }).catch(() => {
            // The bar is a convenience; the page still works without it.
        });
    }

    // Puts the page on the To Do list with a note at the top saying what's missing
    unresolvedButton.addEventListener("click", async () => {
        if (editing) {
            status.textContent = "Save or cancel your edits first.";
            return;
        }
        const reason = window.prompt("What is missing or unresolved on this page?", "This page is incomplete.");
        if (reason === null || !reason.trim()) return;
        const title = getCurrentTitle();
        try {
            status.textContent = "Saving…";
            const note = await window.wikiStore.markUnresolved(currentPage, title, reason.trim());
            savedContent = addUnresolvedNote(savedContent, note);
            applyContent(savedContent);
            showTodoBanner({ file: currentPage, title });
            status.textContent = "This page is on the To Do list now. The live site usually updates within a minute or two.";
        } catch (error) {
            status.textContent = `Could not mark this page: ${error.message}`;
        }
    });

    // Search keywords of a page that's already in search, changed straight in search.js
    // Tutorial pages stay out of search, so they have no search keywords
    keywordsButton.hidden = isNewPage || /^tutorial-/.test(currentPage) || !canReviewRole(readRole());
    let keywordsDialog = null;
    keywordsButton.addEventListener("click", async () => {
        if (!keywordsDialog) {
            keywordsDialog = createDialog(`
                <form method="dialog">
                    <h2>Search keywords</h2>
                    <p class="wiki-dialog-hint">Searching the wiki matches every word typed against the page title and these keywords. Separate words with spaces or commas.</p>
                    <label for="wiki-keywords-input">Keywords for <span class="wiki-keywords-title"></span></label>
                    <textarea id="wiki-keywords-input" rows="5" spellcheck="false"></textarea>
                    <p class="wiki-dialog-error" role="alert"></p>
                    <div class="wiki-dialog-actions">
                        <button type="button" value="cancel">Cancel</button>
                        <button type="submit" class="wiki-primary">Save keywords</button>
                    </div>
                </form>
            `);
            const form = keywordsDialog.querySelector("form");
            const error = keywordsDialog.querySelector(".wiki-dialog-error");
            const submit = form.querySelector('[type="submit"]');
            form.addEventListener("submit", async (event) => {
                event.preventDefault();
                const keywords = normalizeKeywords(keywordsDialog.querySelector("textarea").value);
                if (!keywords) {
                    error.textContent = "Add at least one keyword.";
                    return;
                }
                submit.disabled = true;
                error.textContent = "";
                try {
                    await window.wikiStore.setPageKeywords(currentPage, keywords);
                    const entry = typeof pages !== "undefined" && Array.isArray(pages) ? pages.find((page) => page.href === currentPage) : null;
                    if (entry) entry.keywords = keywords;
                    keywordsDialog.close();
                    status.textContent = "Search keywords saved. Search uses them once the live site updates, in a minute or two.";
                } catch (saveError) {
                    error.textContent = saveError.message;
                } finally {
                    submit.disabled = false;
                }
            });
        }
        const entry = typeof pages !== "undefined" && Array.isArray(pages) ? pages.find((page) => page.href === currentPage) : null;
        keywordsDialog.querySelector(".wiki-keywords-title").textContent = entry?.title || getCurrentTitle();
        keywordsDialog.querySelector("textarea").value = entry?.keywords || normalizeKeywords(getCurrentTitle());
        keywordsDialog.querySelector(".wiki-dialog-error").textContent = entry ? "" : "This page isn't in search yet; saving adds it.";
        keywordsDialog.showModal();
    });

    // Element names link to their pages ---------------------------------------------------------------------
    // The links are added while reading and never saved, so new pages and new text are linked automatically.
    const autolinkSkip = "a, h1, h2, h3, h4, h5, h6, pre, code, [data-wiki-island], .wiki-raw-html, .mc-diagram, .wiki-todo-banner";
    let autolinkPattern = null;
    const autolinkNames = new Map();

    function elementFor(name) {
        return autolinkNames.get(name.toLowerCase());
    }

    function clearAutolinks() {
        root.querySelectorAll("a.wiki-autolink").forEach((link) => link.replaceWith(...link.childNodes));
        root.querySelectorAll(".mc-linked").forEach((slot) => slot.classList.remove("mc-linked"));
        root.normalize();
    }

    function applyAutolinks() {
        clearAutolinks();
        if (!autolinkPattern || editing) return;
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
            acceptNode: (node) => node.parentElement.closest(autolinkSkip) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
        });
        const nodes = [];
        while (walker.nextNode()) nodes.push(walker.currentNode);
        for (const node of nodes) {
            const text = node.data;
            const pieces = [];
            let last = 0;
            for (const match of text.matchAll(autolinkPattern)) {
                const entry = elementFor(match[1]);
                if (!entry || entry.page === targetFile || (entry.matchCase && !entry.labels.includes(match[1]))) continue;
                pieces.push(text.slice(last, match.index));
                const link = document.createElement("a");
                link.className = "wiki-autolink";
                link.href = entry.page;
                link.title = entry.name;
                link.textContent = match[0];
                pieces.push(link);
                last = match.index + match[0].length;
            }
            if (pieces.length) node.replaceWith(...pieces, text.slice(last));
        }
        // Recipe and block squares open the item's page
        for (const slot of root.querySelectorAll(".mc-slot[title], .mc-block[title]")) {
            const entry = elementFor(slot.title);
            if (entry && entry.page !== targetFile) slot.classList.add("mc-linked");
        }
    }

    root.addEventListener("click", (event) => {
        const slot = !editing && event.target.closest(".mc-linked");
        if (slot) location.href = elementFor(slot.title).page;
    });

    if (/^(?:page|news|tutorial)-/.test(targetFile)) {
        fetch("elements.json", { cache: "no-cache" }).then((response) => response.ok ? response.json() : {}).then((data) => {
            const labels = [];
            for (const entry of data.elements || []) {
                entry.labels = [entry.name, ...(entry.aliases || [])];
                for (const label of entry.labels) {
                    autolinkNames.set(label.toLowerCase(), entry);
                    labels.push(label);
                }
            }
            elementNames = labels;
            itemList.replaceChildren(...labels.map((label) => Object.assign(document.createElement("option"), { value: label })));
            if (!labels.length) return;
            const escaped = labels.sort((a, b) => b.length - a.length).map((label) => label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
            autolinkPattern = new RegExp(`(?<![\\p{L}\\p{N}_])(${escaped.join("|")})(?:'s|es|s)?(?![\\p{L}\\p{N}_])`, "giu");
            applyAutolinks();
        }).catch(() => {
            // Pages read fine without the links.
        });
        document.addEventListener("wiki-content-changed", applyAutolinks);
    }

    // A .code-tabs box holds several code boxes (Java, Pseudocode, ...) and shows one at a time, with a tab for each
    // drawn above them. The tab bar and which tab is open are never saved into the page.
    const openCodeTab = new WeakMap();
    function setupCodeTabs() {
        for (const group of root.querySelectorAll(".code-tabs")) {
            const panes = [...group.children].filter((child) => child.matches("pre"));
            let bar = group.querySelector(":scope > .code-tab-bar");
            if (!panes.length) {
                bar?.remove();
                continue;
            }
            if (!bar) {
                bar = document.createElement("div");
                bar.className = "code-tab-bar";
                bar.dataset.wikiInjected = "";
                bar.contentEditable = "false";
                group.prepend(bar);
            }
            // Until someone picks a tab, the one chosen in Settings opens first
            const preferred = panes.findIndex((pane) => pane.dataset.tab === readLook().codeTab);
            const open = Math.min(openCodeTab.has(group) ? openCodeTab.get(group) : Math.max(preferred, 0), panes.length - 1);
            bar.replaceChildren(...panes.map((pane, index) => {
                const tab = document.createElement("button");
                tab.type = "button";
                tab.textContent = pane.dataset.tab || `Tab ${index + 1}`;
                tab.setAttribute("aria-pressed", String(index === open));
                tab.addEventListener("mousedown", (event) => event.preventDefault());
                tab.addEventListener("click", () => {
                    openCodeTab.set(group, index);
                    setupCodeTabs();
                });
                return tab;
            }));
            panes.forEach((pane, index) => {
                pane.hidden = index !== open;
            });
        }
    }
    setupCodeTabs();
    document.addEventListener("wiki-content-changed", setupCodeTabs);
    root.addEventListener("input", () => {
        // Typing or deleting across a tab bar can remove it; draw it again
        if (root.querySelector(".code-tabs:not(:has(> .code-tab-bar))")) setupCodeTabs();
    });

    function setEditing(value) {
        const was = editing;
        editing = value;
        document.dispatchEvent(new Event("wiki-content-changed"));
        if (was !== value) setTimeout(() => document.dispatchEvent(new Event("wiki-drafts-changed")));
        document.body.classList.toggle("wiki-editing", value);
        if (value) {
            root.contentEditable = "true";
            root.spellcheck = readLook().spellcheck !== false;
            islands.forEach((island) => {
                island.contentEditable = "false";
            });
            markRawBlocks(true);
            document.execCommand("defaultParagraphSeparator", false, "p");
        } else {
            root.removeAttribute("contenteditable");
            root.removeAttribute("spellcheck");
            islands.forEach((island) => island.removeAttribute("contenteditable"));
            markRawBlocks(false);
            savedRange = null;
            buildTableOfContents();
        }
        formatBar.hidden = !value;
        (value ? formatBar : document.body).append(toolbar);
        editButton.disabled = value;
        saveButton.disabled = !value;
        cancelButton.disabled = !value;
        status.textContent = value
            ? "Edit the page, use the bar at the bottom for formatting, then save or cancel."
            : "";
    }

    // Long pages get an "On this page" list built from their headings.
    let toc = null;
    // Side columns start below the sticky header, so they need its height
    function measureHeader() {
        const height = Math.round(document.querySelector(".site-header")?.getBoundingClientRect().height || 0);
        document.documentElement.style.setProperty("--wiki-header-height", `${height}px`);
    }
    window.addEventListener("resize", measureHeader);
    window.addEventListener("load", measureHeader);

    function buildTableOfContents() {
        measureHeader();
        const headings = [...root.querySelectorAll("h2, h3")].filter((heading) => heading.textContent.trim());
        // On wide screens the list sits in a column on the left (tutorial pages have their own sidebar there)
        // The side column is for one thing at a time: with the Communications sidebar there, the page's
        // own contents list stays above the page instead
        document.documentElement.classList.toggle("wiki-side-toc",
            headings.length >= 3 && !/^tutorial-/.test(targetFile) && !document.documentElement.classList.contains("wiki-comms"));
        if (headings.length < 3) {
            toc?.remove();
            toc = null;
            return;
        }
        if (!toc) {
            toc = document.createElement("details");
            toc.className = "wiki-toc";
            const contents = readLook().contents;
            toc.open = contents === "open" || (contents !== "closed" && window.innerWidth > 700);
            root.before(toc);
        }
        const list = document.createElement("ol");
        for (const heading of headings) {
            const item = document.createElement("li");
            item.className = heading.tagName === "H3" ? "wiki-toc-sub" : "";
            const link = document.createElement("button");
            link.type = "button";
            link.textContent = heading.textContent.trim();
            link.addEventListener("click", () => heading.scrollIntoView({ behavior: "smooth", block: "start" }));
            item.append(link);
            list.append(item);
        }
        const summary = document.createElement("summary");
        summary.textContent = "Contents";
        toc.replaceChildren(summary, list);
    }

    function saveEdits() {
        const content = serializeContent();
        try {
            localStorage.setItem(storageKey, JSON.stringify({ version: 2, html: content, saved: new Date().toISOString() }));
        } catch (error) {
            status.textContent = `Could not save edits in this browser: ${error.message}`;
            return false;
        }

        savedContent = content;
        applyContent(content);
        setEditing(false);
        // A renamed heading renames the tab too
        const renamed = root.querySelector("h1")?.textContent.trim();
        if (renamed && !["index.html", "home-index.html"].includes(currentPage)) {
            document.title = `${renamed} | Strawberry MC`;
        }
        if (newPageFile) {
            const title = getCurrentTitle();
            document.title = `${title} | Strawberry MC`;
            saveLocalPage({ title, file: newPageFile, href: getDraftPageHref(newPageFile, title), keywords: getNewPageKeywords() });
        }
        status.textContent = "Edits saved in this browser. Commit to GitHub (or download the HTML) to update the site.";
        document.dispatchEvent(new Event("wiki-drafts-changed"));
        return true;
    }

    function isOwnResource(element, attribute) {
        try {
            return new URL(element.getAttribute(attribute), document.baseURI).origin === location.origin;
        } catch {
            return false;
        }
    }

    function isOwnHeadElement(element) {
        switch (element.tagName) {
            case "META":
                return element.hasAttribute("charset") || ["viewport", "description"].includes(element.getAttribute("name"));
            case "TITLE":
                return true;
            case "LINK":
                return element.getAttribute("rel") === "stylesheet" && isOwnResource(element, "href");
            case "SCRIPT":
                return element.hasAttribute("src") && isOwnResource(element, "src");
            default:
                return false;
        }
    }

    // Browser extensions add their own elements, styles and attributes to pages, so the saved file keeps
    // only the wiki's own parts: page metadata, the site header, the content and the wiki's scripts.
    function removeForeignParts(copy) {
        for (const child of [...copy.children]) {
            if (child.tagName !== "HEAD" && child.tagName !== "BODY") {
                child.remove();
            }
        }
        const head = copy.querySelector("head");
        const body = copy.querySelector("body");
        for (const child of [...head.children]) {
            if (!isOwnHeadElement(child)) {
                child.remove();
            }
        }
        for (const child of [...body.children]) {
            const isOwn = child.matches(".site-header, .wiki-content") ||
                (child.tagName === "SCRIPT" && child.hasAttribute("src") && isOwnResource(child, "src"));
            if (!isOwn) {
                child.remove();
            }
        }
        for (const child of [...(body.querySelector(".site-header")?.children || [])]) {
            if (child.tagName !== "NAV") {
                child.remove();
            }
        }
        const savedNav = body.querySelector(".site-header nav");
        if (savedNav && originalNavMarkup !== null) {
            savedNav.innerHTML = originalNavMarkup;
        }
        body.querySelectorAll("[data-wiki-injected]").forEach((element) => element.remove());
        for (const element of [copy, head, body]) {
            for (const { name } of [...element.attributes]) {
                if (!(element === copy && name === "lang")) {
                    element.removeAttribute(name);
                }
            }
        }
    }

    function buildPageHtml() {
        const copy = document.documentElement.cloneNode(true);
        removeForeignParts(copy);

        const template = document.createElement("template");
        template.innerHTML = savedContent;
        for (const placeholder of template.content.querySelectorAll("span[data-wiki-island]")) {
            const original = document.createElement("template");
            original.innerHTML = islandMarkup[Number(placeholder.dataset.wikiIsland)];
            placeholder.replaceWith(original.content);
        }
        copy.querySelector(".wiki-content").replaceWith(template.content);

        const doctype = document.doctype
            ? `<!DOCTYPE ${document.doctype.name}>`
            : "<!DOCTYPE html>";
        return `${doctype}\n${copy.outerHTML}\n`;
    }

    function downloadPage() {
        const blob = new Blob([buildPageHtml()], { type: "text/html;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = targetFile;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        status.textContent = "Downloaded an HTML copy of this page.";
    }

    // Search matches every typed word against "title + keywords", so store keywords as lowercase words split by spaces.
    function normalizeKeywords(text) {
        return [...new Set(text.toLowerCase().split(/[\s,]+/).filter(Boolean))].join(" ");
    }

    // A page made on the website keeps its new-page address after the first commit; later commits update it.
    function isPublishedNewPage() {
        return Boolean(readLocalPages().find((page) => page.file === newPageFile)?.published);
    }

    function getNewPageKeywords() {
        const entry = readLocalPages().find((page) => page.file === newPageFile);
        return entry && typeof entry.keywords === "string" && entry.keywords
            ? entry.keywords
            : normalizeKeywords(getCurrentTitle());
    }

    // Dialogs ------------------------------------------------------------------

    function createDialog(markup) {
        const dialog = document.createElement("dialog");
        dialog.className = "wiki-dialog";
        dialog.innerHTML = markup;
        document.body.append(dialog);
        dialog.querySelector('[value="cancel"]').addEventListener("click", (event) => {
            event.preventDefault();
            dialog.close();
        });
        return dialog;
    }

    function slugPart(text) {
        return text
            .toLowerCase()
            .normalize("NFKD")
            .replace(/[̀-ͯ]/g, "")
            .replace(/['’]/g, "")
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "");
    }

    function slugify(title) {
        const slug = slugPart(title);
        return slug ? `page-${slug}.html` : "";
    }

    // Articles are namespaced by author: news-<author>-<title>.html
    function newsFileName(author, title) {
        const authorSlug = slugPart(author);
        const titleSlug = slugPart(title);
        return authorSlug && titleSlug ? `news-${authorSlug}-${titleSlug}.html` : "";
    }

    function docFileName(title) {
        const slug = slugPart(title);
        return slug ? `doc-${slug}.html` : "";
    }

    const newPageDialog = createDialog(`
        <form method="dialog">
            <h2 class="wiki-new-page-heading">Create a new page</h2>
            <label for="wiki-new-page-title" class="wiki-new-page-title-label">Page title</label>
            <input id="wiki-new-page-title" name="title" required maxlength="80" autocomplete="off">
            <div class="wiki-article-fields" hidden>
                <label for="wiki-new-page-author">Author</label>
                <input id="wiki-new-page-author" name="author" maxlength="60" autocomplete="name">
                <label for="wiki-new-page-summary">Summary</label>
                <textarea id="wiki-new-page-summary" name="summary" rows="2" maxlength="300"></textarea>
                <p class="wiki-dialog-hint">One or two sentences shown on the News page.</p>
            </div>
            <p class="wiki-dialog-hint">File name: <code class="consolas wiki-new-page-file">—</code></p>
            <div class="wiki-template-field">
                <label for="wiki-new-page-template">Start from</label>
                <select id="wiki-new-page-template" name="template"></select>
                <p class="wiki-dialog-hint wiki-template-hint"></p>
            </div>
            <label for="wiki-new-page-keywords">Search keywords</label>
            <textarea id="wiki-new-page-keywords" name="keywords" rows="3" autocomplete="off"></textarea>
            <p class="wiki-dialog-hint">Every word that should lead to this page in search, separated by spaces or commas.</p>
            <p class="wiki-dialog-error" role="alert"></p>
            <div class="wiki-dialog-actions">
                <button type="button" value="cancel">Cancel</button>
                <button type="submit" class="wiki-primary">Create page</button>
            </div>
        </form>
    `);
    const newPageTitleInput = newPageDialog.querySelector("#wiki-new-page-title");
    const newPageAuthorInput = newPageDialog.querySelector("#wiki-new-page-author");
    const newPageSummaryInput = newPageDialog.querySelector("#wiki-new-page-summary");
    const newPageKeywordsInput = newPageDialog.querySelector("#wiki-new-page-keywords");
    const articleFields = newPageDialog.querySelector(".wiki-article-fields");
    let keywordsEdited = false;
    let newPageKind = "page";
    const newPageFileLabel = newPageDialog.querySelector(".wiki-new-page-file");
    const newPageError = newPageDialog.querySelector(".wiki-dialog-error");
    const templateField = newPageDialog.querySelector(".wiki-template-field");
    const templateSelect = newPageDialog.querySelector("#wiki-new-page-template");
    const templateHint = newPageDialog.querySelector(".wiki-template-hint");

    // Starting layouts for new pages. Headings follow the Grammar conventions: the page title is the only
    // heading 1, sections are heading 2, divisions heading 3; the attribute tables are the ones the conventions ask for.
    const attributeTable = (rows) => `<table><thead><tr><th>Attribute</th><th>Value</th></tr></thead><tbody>${rows.map((row) => `<tr><td>${row}</td><td>[value]</td></tr>`).join("")}</tbody></table>`;
    const pageTemplates = {
        blank: { name: "Blank page", hint: "Just the title.", body: () => "<p><br></p>" },
        block: {
            name: "Block",
            hint: "Obtaining, Usage and a Properties table with the attributes blocks need.",
            body: (title) => `<p>[What ${title} is and where it's found.]</p><h2>Obtaining</h2><p>[How to get ${title}.]</p><h2>Usage</h2><p>[What ${title} is used for.]</p>`
                + `<h2>Properties</h2>${attributeTable(["Resistance", "Hardness", "Bounding Box", "Waterloggable", "Note Block Sound", "Map Hex Color"])}<h2>Appendix: Related Topics</h2><ul><li>[Related page]</li></ul>`
        },
        item: {
            name: "Item",
            hint: "Obtaining, Usage and Recipe.",
            body: (title) => `<p>[What ${title} is.]</p><h2>Obtaining</h2><p>[How to get ${title}.]</p><h2>Usage</h2><p>[What ${title} does, with exact numbers.]</p><h2>Recipe</h2><p>[The crafting recipe, or a diagram of it.]</p><h2>Appendix: Related Topics</h2><ul><li>[Related page]</li></ul>`
        },
        mob: {
            name: "Mob",
            hint: "Spawning, Behavior, Morphology and Drops, with Hostility in a table.",
            body: (title) => `<p>[What ${title} is.]</p>${attributeTable(["Hostility", "Health", "Attack Damage"])}<h2>Spawning</h2><p>[Where and when ${title} spawns.]</p>`
                + `<h2>Behavior</h2><p>[What ${title} does.]</p><h2>Morphology</h2><p>[What ${title} looks like.]</p><h2>Drops</h2><ul><li>[Item and amount]</li></ul><h2>Appendix: Related Topics</h2><ul><li>[Related page]</li></ul>`
        },
        biome: {
            name: "Biome",
            hint: "Generation, Features, Mobs and a table with the attributes biomes need.",
            body: (title) => `<p>[What ${title} looks like.]</p><h2>Generation</h2><p>[Where ${title} generates.]</p><h2>Features</h2><p>[Blocks, plants and structures found in ${title}.]</p><h2>Mobs</h2><ul><li>[Mob]</li></ul>`
                + `<h2>Biome Data</h2>${attributeTable(["Temperature", "Generation Conditions", "Downfall Chance", "Fog Hex", "Vegetation Tint Hex", "Surface Builder Block", "Water Fog Hex", "Water Tint Hex"])}<h2>Appendix: Related Topics</h2><ul><li>[Related page]</li></ul>`
        },
        structure: {
            name: "Structure",
            hint: "Generation, Layout and Loot.",
            body: (title) => `<p>[What ${title} is.]</p><h2>Generation</h2><p>[Where ${title} generates.]</p><h2>Layout</h2><p>[The rooms and parts of ${title}. A diagram helps.]</p><h2>Loot</h2><ul><li>[Item and chance]</li></ul><h2>Appendix: Related Topics</h2><ul><li>[Related page]</li></ul>`
        },
        update: {
            name: "Update",
            hint: "Changes, Summary and related features, like the update pages.",
            body: (title) => `<p>[What ${title} changes, in a sentence or two.]</p><h2>Changes</h2><h3>[First change]</h3><p>[Describe the change.]</p><h2>Summary</h2><ul><li>[Change]</li></ul><h2>Appendix: Related Features</h2><ul><li>[Related page]</li></ul>`
        },
        technical: {
            name: "Technical page",
            hint: "Overview and a data table, for a [technical] page.",
            body: (title) => `<p>[The in-depth details of ${title.replace(/\s*\[technical\]$/i, "")}, including the code.]</p><h2>Overview</h2><p>[Summary.]</p><h2>Data</h2><table><thead><tr><th>Field</th><th>Value</th></tr></thead><tbody><tr><td>[field]</td><td>[value]</td></tr></tbody></table><h2>Appendix: Related Topics</h2><ul><li>[Related page]</li></ul>`
        }
    };
    templateSelect.append(...Object.entries(pageTemplates).map(([value, template]) => new Option(template.name, value)));
    const showTemplateHint = () => {
        templateHint.textContent = pageTemplates[templateSelect.value]?.hint || "";
    };
    templateSelect.addEventListener("change", showTemplateHint);

    function dialogFileName() {
        if (newPageKind === "news") return newsFileName(newPageAuthorInput.value, newPageTitleInput.value);
        if (newPageKind === "doc") return docFileName(newPageTitleInput.value);
        return slugify(newPageTitleInput.value);
    }

    function openNewPageDialog(kind = "page") {
        newPageKind = kind;
        const isArticle = kind === "news";
        const isDoc = kind === "doc";
        // Both articles and documents are written by a named person on a date, so both want the author fields
        const byAuthor = isArticle || isDoc;
        newPageDialog.querySelector(".wiki-new-page-heading").textContent =
            isDoc ? "Write a document" : isArticle ? "Write a news article" : "Create a new page";
        newPageDialog.querySelector(".wiki-new-page-title-label").textContent =
            isDoc ? "Document title" : isArticle ? "Article title" : "Page title";
        newPageDialog.querySelector('button[type="submit"]').textContent = byAuthor ? "Start writing" : "Create page";
        newPageDialog.querySelector(".wiki-article-fields .wiki-dialog-hint").textContent =
            isDoc ? "One or two sentences shown under the title on the Docs page." : "One or two sentences shown on the News page.";
        articleFields.hidden = !byAuthor;
        templateField.hidden = byAuthor;
        templateSelect.value = "blank";
        showTemplateHint();
        newPageAuthorInput.required = byAuthor;
        try {
            newPageAuthorInput.value = localStorage.getItem(authorStorageKey) || "";
        } catch {
            newPageAuthorInput.value = "";
        }
        newPageTitleInput.value = "";
        newPageSummaryInput.value = "";
        newPageKeywordsInput.value = "";
        keywordsEdited = false;
        newPageFileLabel.textContent = "—";
        newPageError.textContent = "";
        newPageDialog.showModal();
        newPageTitleInput.focus();
    }

    for (const input of [newPageTitleInput, newPageAuthorInput]) {
        input.addEventListener("input", () => {
            newPageFileLabel.textContent = dialogFileName() || "—";
            newPageError.textContent = "";
        });
    }

    newPageTitleInput.addEventListener("input", () => {
        // Keywords start as the page name and follow the title until they are edited by hand.
        if (!keywordsEdited) {
            newPageKeywordsInput.value = normalizeKeywords(newPageTitleInput.value);
        }
    });

    newPageKeywordsInput.addEventListener("input", () => {
        keywordsEdited = true;
    });

    newPageDialog.querySelector("form").addEventListener("submit", async (event) => {
        event.preventDefault();
        if (readRole() === "reviewer" && !draftPrefix.test(newPageTitleInput.value.trim())) {
            newPageTitleInput.value = `[draft] ${newPageTitleInput.value.trim()}`;
        }
        const title = newPageTitleInput.value.trim();
        const author = newPageAuthorInput.value.trim();
        const file = dialogFileName();
        if (!file) {
            newPageError.textContent = newPageKind === "news"
                ? "Use at least one letter or number in both the title and the author name."
                : "Use at least one letter or number in the title.";
            return;
        }
        if (!readLocalPages().some((page) => page.file === file)) {
            try {
                const response = await fetch(file, { method: "HEAD", cache: "no-store" });
                if (response.ok) {
                    newPageError.textContent = `A page called ${file} already exists. Choose a different title.`;
                    return;
                }
            } catch {
                // Opened from disk (file://), so the check is skipped; committing still refuses to overwrite.
            }
        }
        const keywords = normalizeKeywords(newPageKeywordsInput.value) || normalizeKeywords(title);
        const entry = { title, file, href: getDraftPageHref(file, title), keywords };
        if (newPageKind === "news" || newPageKind === "doc") {
            Object.assign(entry, { kind: newPageKind, author, date: todayString(), summary: newPageSummaryInput.value.trim() });
            try {
                localStorage.setItem(authorStorageKey, author);
            } catch {
                // The author name just won't be prefilled next time.
            }
        }
        saveLocalPage(entry);
        // A document starts with its title block and the shape of a formal piece of writing, so it is a document
        // from the first keystroke rather than something to be laid out afterwards.
        if (newPageKind === "doc") {
            const safe = (value) => value.replace(/[&<>"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[character]);
            const summary = newPageSummaryInput.value.trim();
            try {
                localStorage.setItem(`strawberry-wiki-draft:${deploymentPath}${file}`, JSON.stringify({
                    version: 2,
                    html: `<h1>${safe(title)}</h1>`
                        + `<p class="doc-byline">By ${safe(author)} · ${formatNewsDate(todayString())}</p>`
                        + `<p class="doc-abstract">${safe(summary) || "[What this document covers, in a paragraph.]"}</p>`
                        + "<h2>Introduction</h2><p>[Why this document exists and what it decides or explains.]</p>"
                        + "<h2>Background</h2><p>[What a reader needs to know first.]</p>"
                        + "<h2>Details</h2><p>[The body of the document. Use heading 3 for divisions.]</p>"
                        + "<h2>Conclusion</h2><p>[What follows from the above.]</p>",
                    saved: new Date().toISOString()
                }));
            } catch {
                // Without storage the document starts blank.
            }
        }
        const template = newPageKind === "page" ? pageTemplates[templateSelect.value] : null;
        if (template && templateSelect.value !== "blank") {
            const safe = (text) => text.replace(/[&<>"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[character]);
            const plain = title.replace(draftPrefix, "").trim();
            try {
                localStorage.setItem(`strawberry-wiki-draft:${deploymentPath}${file}`, JSON.stringify({
                    version: 2,
                    html: `<h1>${safe(title)}</h1>${template.body(safe(plain))}`,
                    saved: new Date().toISOString()
                }));
            } catch {
                // Without storage the page starts blank.
            }
        }
        location.href = getDraftPageHref(file, title);
    });

    const commitDialog = createDialog(`
        <form method="dialog">
            <h2>Commit to GitHub</h2>
            <p class="wiki-dialog-hint">Saves <code class="consolas wiki-commit-file"></code> to
                <strong>${repository.owner}/${repository.name}</strong> on the <strong>${repository.branch}</strong> branch.</p>
            <label for="wiki-commit-message">Commit message</label>
            <input id="wiki-commit-message" name="message" required maxlength="120" autocomplete="off">
            <div class="wiki-keywords-field" hidden>
                <label for="wiki-commit-keywords">Search keywords</label>
                <textarea id="wiki-commit-keywords" name="keywords" rows="3" autocomplete="off"></textarea>
                <p class="wiki-dialog-hint">Every word that should lead to this page in search, separated by spaces or commas.</p>
            </div>
            <div class="wiki-password-field" hidden>
                <label for="wiki-commit-password">Wiki password</label>
                <input id="wiki-commit-password" name="password" type="password" autocomplete="current-password">
                <p class="wiki-dialog-hint">Ask the wiki owner for the editing password.
                    <button type="button" class="wiki-link-button" data-action="use-own-token">Use my own GitHub token instead</button></p>
                <label class="wiki-checkbox"><input type="checkbox" name="rememberPassword" checked> Stay unlocked until this tab is closed</label>
            </div>
            <div class="wiki-token-field">
                <label for="wiki-commit-token">GitHub token</label>
                <input id="wiki-commit-token" name="token" type="password" autocomplete="off" spellcheck="false">
                <p class="wiki-dialog-hint">Create a <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">fine-grained token</a>
                    for only this repository with <strong>Contents: Read and write</strong> permission.</p>
                <label class="wiki-checkbox"><input type="checkbox" name="remember" checked> Remember until this tab is closed</label>
                <p class="wiki-dialog-hint"><button type="button" class="wiki-link-button" data-action="setup-shared-token">Set up a wiki password so editors don't need their own token</button></p>
            </div>
            <p class="wiki-token-saved" hidden>Using the GitHub token saved for this tab.
                <button type="button" class="wiki-link-button" data-action="forget-token">Forget token</button></p>
            <p class="wiki-dialog-error" role="alert"></p>
            <div class="wiki-dialog-actions">
                <button type="button" value="cancel">Cancel</button>
                <button type="submit" class="wiki-primary">Commit</button>
            </div>
        </form>
    `);
    const commitForm = commitDialog.querySelector("form");
    const commitError = commitDialog.querySelector(".wiki-dialog-error");
    const tokenField = commitDialog.querySelector(".wiki-token-field");
    const tokenInput = commitDialog.querySelector("#wiki-commit-token");
    const tokenSaved = commitDialog.querySelector(".wiki-token-saved");
    const commitSubmit = commitDialog.querySelector('button[type="submit"]');
    const commitKeywordsField = commitDialog.querySelector(".wiki-keywords-field");
    const commitKeywordsInput = commitDialog.querySelector("#wiki-commit-keywords");

    function readToken() {
        try {
            return sessionStorage.getItem(tokenStorageKey) || localStorage.getItem(tokenStorageKey);
        } catch {
            return null;
        }
    }

    // Forget the unlocked token in this tab and on this device ("Remember me").
    function forgetToken() {
        for (const storage of [sessionStorage, localStorage]) {
            try {
                storage.removeItem(tokenStorageKey);
            } catch {
                // Storage blocked; nothing was saved there.
            }
        }
    }

    const passwordField = commitDialog.querySelector(".wiki-password-field");
    const passwordInput = commitDialog.querySelector("#wiki-commit-password");
    let sharedToken = null;
    let useOwnToken = false;

    function showTokenState() {
        const hasToken = Boolean(readToken());
        const usePassword = !hasToken && Boolean(sharedToken) && !useOwnToken;
        passwordField.hidden = !usePassword;
        passwordInput.required = usePassword;
        tokenField.hidden = hasToken || usePassword;
        tokenInput.required = !hasToken && !usePassword;
        tokenSaved.hidden = !hasToken;
    }

    // Shared token --------------------------------------------------------------
    // The owner's token is stored in the repository encrypted with AES-GCM, using a key derived from
    // the wiki password with PBKDF2. Anyone can download the encrypted file, so the password must be long.

    const kdfIterations = 600000;

    function bytesToBase64(bytes) {
        return btoa(String.fromCharCode(...bytes));
    }

    function base64ToBytes(text) {
        return Uint8Array.from(atob(text), (character) => character.charCodeAt(0));
    }

    async function deriveKey(password, salt, iterations) {
        const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
        return crypto.subtle.deriveKey(
            { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
            material,
            { name: "AES-GCM", length: 256 },
            false,
            ["encrypt", "decrypt"]
        );
    }

    async function encryptToken(token, password) {
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const key = await deriveKey(password, salt, kdfIterations);
        const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(token)));
        return {
            version: 1,
            cipher: "AES-GCM-256",
            kdf: "PBKDF2-SHA256",
            iterations: kdfIterations,
            salt: bytesToBase64(salt),
            iv: bytesToBase64(iv),
            ciphertext: bytesToBase64(ciphertext)
        };
    }

    async function decryptToken(stored, password) {
        const key = await deriveKey(password, base64ToBytes(stored.salt), stored.iterations);
        try {
            const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv: base64ToBytes(stored.iv) }, key, base64ToBytes(stored.ciphertext));
            return new TextDecoder().decode(plaintext);
        } catch {
            throw new Error("That wiki password is not correct.");
        }
    }

    function isSharedToken(value) {
        return Boolean(value) && value.version === 1 && Number.isInteger(value.iterations) &&
            ["salt", "iv", "ciphertext"].every((field) => typeof value[field] === "string");
    }

    async function loadSharedToken() {
        try {
            const response = await fetch(sharedTokenFile, { cache: "no-store" });
            if (response.ok) {
                const parsed = await response.json();
                return isSharedToken(parsed) ? parsed : null;
            }
        } catch {
            // Fall through to the repository, which has it before the live site finishes updating.
        }
        try {
            const response = await fetch(`https://api.github.com/repos/${repository.owner}/${repository.name}/contents/${sharedTokenFile}?ref=${repository.branch}`, {
                cache: "no-store",
                headers: { Accept: "application/vnd.github.raw+json" }
            });
            if (response.ok) {
                const parsed = await response.json();
                return isSharedToken(parsed) ? parsed : null;
            }
        } catch {
            // No shared token available; editors use their own token.
        }
        return null;
    }

    commitDialog.querySelector('[data-action="forget-token"]').addEventListener("click", () => {
        try {
            forgetToken();
        } catch {
            // Nothing stored.
        }
        showTokenState();
        (passwordField.hidden ? tokenInput : passwordInput).focus();
    });

    commitDialog.querySelector('[data-action="use-own-token"]').addEventListener("click", () => {
        useOwnToken = true;
        showTokenState();
        tokenInput.focus();
    });

    const setupDialog = createDialog(`
        <form method="dialog">
            <h2>Set up a wiki password</h2>
            <p class="wiki-dialog-hint">Your GitHub token is encrypted with this password and saved in the repository as
                <code class="consolas">${sharedTokenFile}</code>. Editors then type the password instead of a token.</p>
            <label for="wiki-setup-token">Your GitHub token</label>
            <input id="wiki-setup-token" name="token" type="password" required autocomplete="off" spellcheck="false">
            <label for="wiki-setup-password">New wiki password</label>
            <input id="wiki-setup-password" name="password" type="password" required minlength="12" autocomplete="new-password">
            <label for="wiki-setup-confirm">Type the password again</label>
            <input id="wiki-setup-confirm" name="confirm" type="password" required minlength="12" autocomplete="new-password">
            <p class="wiki-dialog-hint"><strong>Use a long password</strong>: at least 12 characters, ideally four or more random words.
                The encrypted file is public, so a short password can be guessed. Anyone who knows it can change the wiki.</p>
            <p class="wiki-dialog-error" role="alert"></p>
            <div class="wiki-dialog-actions">
                <button type="button" value="cancel">Cancel</button>
                <button type="submit" class="wiki-primary">Save wiki password</button>
            </div>
        </form>
    `);
    const setupForm = setupDialog.querySelector("form");
    const setupError = setupDialog.querySelector(".wiki-dialog-error");
    const setupSubmit = setupDialog.querySelector('button[type="submit"]');

    commitDialog.querySelector('[data-action="setup-shared-token"]').addEventListener("click", () => {
        setupForm.reset();
        setupDialog.querySelector("#wiki-setup-token").value = tokenInput.value;
        setupError.textContent = "";
        commitDialog.close();
        setupDialog.showModal();
    });

    setupForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const formData = new FormData(setupForm);
        const token = String(formData.get("token")).trim();
        const password = String(formData.get("password"));
        if (password !== formData.get("confirm")) {
            setupError.textContent = "The two passwords don't match.";
            return;
        }

        setupSubmit.disabled = true;
        setupSubmit.textContent = "Saving…";
        setupError.textContent = "";
        try {
            // Reading the file first also checks that the token works.
            const existing = await getRepositoryFile(token, sharedTokenFile);
            const encrypted = await encryptToken(token, password);
            await putRepositoryFile(token, sharedTokenFile, `${JSON.stringify(encrypted, null, 2)}\n`,
                existing ? "Update encrypted wiki token" : "Add encrypted wiki token", existing?.sha);
            sharedToken = encrypted;
            try {
                sessionStorage.setItem(tokenStorageKey, token);
            } catch {
                // This tab will ask for the password next time.
            }
            setupDialog.close();
            openCommitDialog();
            status.textContent = "Wiki password saved. Editors can now commit with the password.";
        } catch (error) {
            setupError.textContent = error.message;
        } finally {
            setupSubmit.disabled = false;
            setupSubmit.textContent = "Save wiki password";
        }
    });

    function openCommitDialog() {
        if (editing && !saveEdits()) {
            return;
        }
        commitDialog.querySelector(".wiki-commit-file").textContent = targetFile;
        commitDialog.querySelector("#wiki-commit-message").value = isDocArticle
            ? `Publish document: ${getCurrentTitle()}`
            : isNewsArticle
            ? `Publish news article: ${getCurrentTitle()}`
            : newPageFile && !isPublishedNewPage()
                ? `Create ${getCurrentTitle()} page`
                : `Update ${getCurrentTitle()} page`;
        // Tutorial steps stay out of search, so they don't need search keywords
        commitKeywordsField.hidden = !newPageFile || isPublishedNewPage() || /^tutorial-/.test(newPageFile);
        if (newPageFile) {
            commitKeywordsInput.value = getNewPageKeywords();
        }
        tokenInput.value = "";
        passwordInput.value = "";
        useOwnToken = false;
        commitError.textContent = "";
        commitSubmit.disabled = false;
        showTokenState();
        commitDialog.showModal();
        loadSharedToken().then((stored) => {
            sharedToken = stored;
            showTokenState();
        });
    }

    class GitHubError extends Error {
        constructor(status, detail) {
            const messages = {
                401: "GitHub rejected the token. Check that it was copied correctly and has not expired.",
                403: "The token does not have permission to write to this repository.",
                404: "The repository was not found, or the token cannot access it.",
                409: "The file changed on GitHub while you were editing. Reload the page and try again.",
                422: "GitHub could not accept this change."
            };
            const rateLimited = detail === busyMessage;
            super(rateLimited ? detail : `${messages[status] || `GitHub returned an error (${status}).`}${detail ? ` (${detail})` : ""}`);
            this.status = status;
            // GitHub asked to slow down: not a bad token, so nobody is signed out over it
            this.rateLimited = rateLimited;
        }
    }

    // Every save shares one GitHub token, and GitHub allows about 80 writes a minute and 500 an hour per token.
    // So writes from this tab go one at a time, at least a second apart (GitHub's advice), and when GitHub says
    // to slow down, the write waits and tries again instead of failing.
    const writeGap = 1000;
    const busyMessage = "GitHub is getting too many changes right now. Wait a few minutes and try again.";
    const busyWaits = [5000, 15000, 45000];
    let writeQueue = Promise.resolve();
    let lastWriteAt = 0;
    const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    // A small note in the corner while GitHub asks us to wait
    let busyNote = null;
    function showBusy(seconds) {
        if (!busyNote) {
            busyNote = document.createElement("p");
            busyNote.className = "wiki-busy-note";
            busyNote.dataset.wikiInjected = "";
            busyNote.setAttribute("role", "status");
        }
        busyNote.textContent = seconds
            ? `GitHub is busy. Your change will be saved in about ${seconds} seconds; keep this tab open.`
            : "";
        if (seconds) document.body.append(busyNote);
        else busyNote.remove();
    }

    function isSlowDown(response, detail) {
        return response.status === 429 || (response.status === 403 && (/rate limit/i.test(detail) || response.headers.get("retry-after") !== null));
    }

    async function githubSend(token, path, method, body) {
        return fetch(`https://api.github.com/repos/${repository.owner}/${repository.name}/${path}`, {
            method,
            cache: "no-store",
            headers: {
                Accept: "application/vnd.github+json",
                Authorization: `Bearer ${token}`,
                "X-GitHub-Api-Version": "2022-11-28",
                ...(body ? { "Content-Type": "application/json" } : {})
            },
            body: body ? JSON.stringify(body) : undefined
        });
    }

    async function githubRequest(token, path, { method = "GET", body, allowMissing = false } = {}) {
        const attempt = async () => {
            for (let retry = 0; ; retry++) {
                const response = await githubSend(token, path, method, body);
                if (response.status === 404 && allowMissing) {
                    return null;
                }
                if (response.ok) {
                    return response.json();
                }
                let detail = "";
                try {
                    detail = (await response.json()).message || "";
                } catch {
                    // No JSON error body.
                }
                if (isSlowDown(response, detail) && retry < busyWaits.length) {
                    const asked = Number(response.headers.get("retry-after")) * 1000;
                    const reset = Number(response.headers.get("x-ratelimit-reset")) * 1000 - Date.now();
                    const wait = Math.min(Math.max(asked || 0, response.headers.get("x-ratelimit-remaining") === "0" && reset > 0 ? reset : 0, busyWaits[retry]), 120000);
                    showBusy(Math.round(wait / 1000));
                    await pause(wait);
                    showBusy(0);
                    continue;
                }
                if (isSlowDown(response, detail)) {
                    detail = busyMessage;
                }
                throw new GitHubError(response.status, detail);
            }
        };
        if (method === "GET") {
            return attempt();
        }
        const run = writeQueue.then(async () => {
            const wait = lastWriteAt + writeGap - Date.now();
            if (wait > 0) await pause(wait);
            try {
                return await attempt();
            } finally {
                lastWriteAt = Date.now();
            }
        });
        writeQueue = run.catch(() => {});
        return run;
    }

    function encodeBase64(text) {
        const bytes = new TextEncoder().encode(text);
        let binary = "";
        for (let index = 0; index < bytes.length; index += 0x8000) {
            binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
        }
        return btoa(binary);
    }

    function decodeBase64(encoded) {
        const binary = atob(encoded.replace(/\s/g, ""));
        return new TextDecoder().decode(Uint8Array.from(binary, (character) => character.charCodeAt(0)));
    }

    // Files that aren't part of the website — the Assets page's uploads and pictures pasted into
    // channels — live on their own branch, so they never trigger a site build and never grow the
    // pages' own history. It's made on first use, with nothing in it but a README.
    const assetsBranch = "assets";
    async function ensureAssetsBranch(token, who) {
        const head = await githubRequest(token, `git/ref/heads/${assetsBranch}`, { allowMissing: true });
        if (head) return;
        const tree = await githubRequest(token, "git/trees", {
            method: "POST",
            body: { tree: [{ path: "README.md", mode: "100644", type: "blob", content: "Files uploaded through the Strawberry MC wiki's Assets page, and pictures pasted into channels.\n" }] }
        });
        const commit = await githubRequest(token, "git/commits", {
            method: "POST",
            body: { message: `${who} sets up the Assets branch`, tree: tree.sha, parents: [] }
        });
        await githubRequest(token, "git/refs", { method: "POST", body: { ref: `refs/heads/${assetsBranch}`, sha: commit.sha } });
    }

    async function getRepositoryFile(token, file) {
        const data = await githubRequest(token, `contents/${encodeURIComponent(file)}?ref=${repository.branch}`, { allowMissing: true });
        return data && { sha: data.sha, text: decodeBase64(data.content) };
    }

    function putRepositoryFile(token, file, text, message, sha) {
        return githubRequest(token, `contents/${encodeURIComponent(file)}`, {
            method: "PUT",
            body: { message, content: encodeBase64(text), branch: repository.branch, ...(sha ? { sha } : {}) }
        });
    }

    // Puts a new tutorial step into tutorial.json where it was placed in the sidebar: in place.section, right
    // after place.after ("" for the top of the section; missing or gone for the end). False if it's already there.
    function placeTutorialStep(data, file, title, place = {}) {
        data.sections = data.sections || [];
        if (data.sections.some((section) => (section.pages || []).some((page) => page.file === file))) return false;
        let section = data.sections.find((item) => item.id === place.section) || data.sections[data.sections.length - 1];
        if (!section) data.sections.push(section = { id: "steps", title: "Steps", pages: [] });
        const pages = section.pages = section.pages || [];
        let index = pages.length;
        if (place.after === "") index = 0;
        else if (place.after) {
            const anchor = pages.findIndex((page) => page.file === place.after);
            if (anchor >= 0) index = anchor + 1;
        }
        pages.splice(index, 0, { file, title });
        return true;
    }

    // Where the sidebar placed a new step, as remembered in this browser
    function tutorialPlace(file) {
        try {
            return JSON.parse(localStorage.getItem(`strawberry-wiki-tutorial-new:${deploymentPath}`) || "{}")?.[file] || null;
        } catch {
            return null;
        }
    }

    // A whole page file from its saved source (or the blank new page) with the body content swapped for a draft.
    // Drafts keep widgets (forms, embedded apps) as numbered placeholders, matched to the source's widgets here.
    function pageHtmlFromDraft(sourceHtml, draftHtml) {
        const doc = new DOMParser().parseFromString(sourceHtml, "text/html");
        const body = doc.body;
        const top = body.querySelector(":scope > .site-header");
        const nodes = [];
        for (let node = top ? top.nextSibling : body.firstChild; node && node.nodeName !== "SCRIPT"; node = node.nextSibling) nodes.push(node);
        const old = doc.createElement("div");
        old.append(...nodes);
        const widgets = [...old.querySelectorAll(islandSelector)]
            .filter((element) => !element.parentElement.closest(islandSelector) && !element.closest(".wiki-raw-html"))
            .map((element) => element.outerHTML);
        const fresh = doc.createElement("template");
        fresh.innerHTML = draftHtml;
        for (const placeholder of fresh.content.querySelectorAll("span[data-wiki-island]")) {
            const widget = doc.createElement("template");
            widget.innerHTML = widgets[Number(placeholder.dataset.wikiIsland)] || "";
            placeholder.replaceWith(widget.content);
        }
        const firstScript = [...body.children].find((child) => child.tagName === "SCRIPT");
        const content = doc.importNode(fresh.content, true);
        if (firstScript) body.insertBefore(content, firstScript);
        else body.append(content);
        const heading = fresh.content.querySelector("h1")?.textContent.trim();
        if (heading) doc.title = `${heading} | Strawberry MC`;
        return `<!DOCTYPE html>\n${doc.documentElement.outerHTML}\n`;
    }

    // Saves several text files in one commit, so one action (a page plus its search entry, review-queue entry and
    // so on) is one commit and one site update, and can never be left half-saved. prepare() reads what it needs and
    // returns [{ path, text }]; if someone else commits in the meantime it runs again on the fresh files.
    async function commitTogether(token, message, prepare) {
        for (let attempt = 0; ; attempt++) {
            const head = await githubRequest(token, `git/ref/heads/${repository.branch}`);
            const headCommit = await githubRequest(token, `git/commits/${head.object.sha}`);
            const files = (await prepare()).filter(Boolean);
            if (!files.length) return;
            if (files.length === 1) {
                // One file is cheaper as a plain save (one request instead of three)
                const current = await getRepositoryFile(token, files[0].path);
                await putRepositoryFile(token, files[0].path, files[0].text, message, current?.sha);
                return;
            }
            const tree = await githubRequest(token, "git/trees", {
                method: "POST",
                body: { base_tree: headCommit.tree.sha, tree: files.map(({ path, text }) => ({ path, mode: "100644", type: "blob", content: text })) }
            });
            const commit = await githubRequest(token, "git/commits", {
                method: "POST",
                body: { message, tree: tree.sha, parents: [head.object.sha] }
            });
            try {
                await githubRequest(token, `git/refs/heads/${repository.branch}`, { method: "PATCH", body: { sha: commit.sha, force: false } });
                jsonSaves++;
                return;
            } catch (error) {
                // 422: someone else committed first. Start again from their commit.
                if (!(error instanceof GitHubError && error.status === 422) || attempt >= 3) throw error;
            }
        }
    }

    async function addToSearchIndex(token, title, file, keywords) {
        const change = await searchIndexChange(token, title, file, keywords);
        if (change) await putRepositoryFile(token, change.path, change.text, `Add ${title} to search`, change.sha);
    }

    // search.js with this page added, or null if it's already there
    async function searchIndexChange(token, title, file, keywords) {
        const searchFile = await getRepositoryFile(token, "search.js");
        if (!searchFile) {
            throw new Error("search.js was not found in the repository.");
        }
        if (searchFile.text.includes(`href: ${JSON.stringify(file)}`)) {
            return null;
        }
        const listEnd = searchFile.text.indexOf("\n];");
        if (listEnd === -1) {
            throw new Error("Could not find the page list in search.js.");
        }
        const newline = searchFile.text.includes("\r\n") ? "\r\n" : "\n";
        const before = searchFile.text.slice(0, listEnd).trimEnd();
        const entry = `    { title: ${JSON.stringify(title)}, href: ${JSON.stringify(file)}, keywords: ${JSON.stringify(keywords)} },`;
        const updated = `${before.endsWith(",") ? before : `${before},`}${newline}${entry}${newline}${searchFile.text.slice(listEnd + 1)}`;
        return { path: "search.js", text: updated, sha: searchFile.sha };
    }

    // news.js with this article added first, or null if it's already there
    async function newsIndexChange(token, article) {
        const newsFile = await getRepositoryFile(token, "news.js");
        if (!newsFile) {
            throw new Error("news.js was not found in the repository.");
        }
        if (newsFile.text.includes(`href: ${JSON.stringify(article.href)}`)) {
            return null;
        }
        const marker = "const newsArticles = [";
        const listStart = newsFile.text.indexOf(marker);
        if (listStart === -1) {
            throw new Error("Could not find the article list in news.js.");
        }
        // Newest articles go first.
        const newline = newsFile.text.includes("\r\n") ? "\r\n" : "\n";
        const insertAt = listStart + marker.length;
        const names = ["title", "author", "date", "href", "summary", ...(article.pending ? ["pending"] : [])];
        const fields = names.map((field) => `${field}: ${JSON.stringify(article[field])}`).join(", ");
        const updated = `${newsFile.text.slice(0, insertAt)}${newline}    { ${fields} },${newsFile.text.slice(insertAt)}`;
        return { path: "news.js", text: updated };
    }

    // docs.js with this document added first, or null if it's already there
    async function docsIndexChange(token, article) {
        const docsFile = await getRepositoryFile(token, "docs.js");
        if (!docsFile) {
            throw new Error("docs.js was not found in the repository.");
        }
        if (docsFile.text.includes(`href: ${JSON.stringify(article.href)}`)) {
            return null;
        }
        const marker = "const docArticles = [";
        const listStart = docsFile.text.indexOf(marker);
        if (listStart === -1) {
            throw new Error("Could not find the document list in docs.js.");
        }
        // Newest documents go first.
        const newline = docsFile.text.includes("\r\n") ? "\r\n" : "\n";
        const insertAt = listStart + marker.length;
        const fields = ["title", "author", "date", "href", "summary"].map((field) => `${field}: ${JSON.stringify(article[field])}`).join(", ");
        const updated = `${docsFile.text.slice(0, insertAt)}${newline}    { ${fields} },${docsFile.text.slice(insertAt)}`;
        return { path: "docs.js", text: updated };
    }

    // A JSON file after change(data), in the same layout updateRepositoryJson saves; null if change returns false
    async function jsonChange(token, file, change) {
        const current = await getRepositoryFile(token, file);
        const data = current ? JSON.parse(current.text) : {};
        if (change(data) === false) return null;
        return { path: file, text: `${JSON.stringify(data, null, 1)}\n` };
    }

    commitForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const formData = new FormData(commitForm);
        let message = String(formData.get("message")).trim();
        const usingPassword = !passwordField.hidden;
        if (usingPassword ? !formData.get("password") : !readToken() && !String(formData.get("token")).trim()) {
            commitError.textContent = usingPassword ? "Enter the wiki password." : "Enter a GitHub token.";
            return;
        }

        commitSubmit.disabled = true;
        commitError.textContent = "";
        commitSubmit.textContent = usingPassword ? "Unlocking…" : "Committing…";
        let token;
        try {
            token = readToken() || (usingPassword
                ? await decryptToken(sharedToken, String(formData.get("password")))
                : String(formData.get("token")).trim());
        } catch (error) {
            commitError.textContent = error.message;
            commitSubmit.disabled = false;
            commitSubmit.textContent = "Commit";
            return;
        }
        commitSubmit.textContent = "Committing…";
        const title = getCurrentTitle();
        const keywords = normalizeKeywords(String(formData.get("keywords") || "")) || normalizeKeywords(title);
        if (newPageFile) {
            saveLocalPage({ title, file: newPageFile, href: getDraftPageHref(newPageFile, title), keywords });
        }
        try {
            // Signed-in reviewers' edits are saved as pending changes for an admin to review
            const role = readAccount() && readToken() ? await checkAccount(token) : "";
            if (role === "reviewer") {
                savedContent = markPendingChanges(originalContent, savedContent, readAccount());
                applyContent(savedContent);
                renderReviewState();
                if (!message.endsWith("(needs review)")) message += " (needs review)";
            }
            // Says who saved it, for the page's version history and notifications
            if (readAccount() && !/^Edited-by: /m.test(message)) message += `\n\nEdited-by: ${readAccount()}`;
            const existing = await getRepositoryFile(token, targetFile);
            // Pages committed before this browser remembered publishing them land here too, so ask rather than refuse.
            if (newPageFile && existing && !isPublishedNewPage() &&
                (role === "reviewer" || !window.confirm(`${targetFile} already exists on GitHub. Replace it with this version?`))) {
                throw new Error(`${targetFile} already exists on GitHub. Open that page and edit it there, or create this one with a different title.`);
            }
            // The repository stores pages with Windows (CRLF) line endings; match it so diffs only show real changes.
            const pageHtml = buildPageHtml().replace(/\r?\n/g, !existing || existing.text.includes("\r\n") ? "\r\n" : "\n");
            // The page, its review-queue entry, its search and News entries and clearing your "editing" note all go
            // in one commit: one site update instead of up to five
            let searchNote = "";
            const article = isNewsArticle || isDocArticle ? readLocalPages().find((page) => page.file === newPageFile) : null;
            await commitTogether(token, message, async () => {
                searchNote = "";
                const files = [{ path: targetFile, text: pageHtml }];
                if (role === "reviewer") {
                    files.push(await jsonChange(token, pendingPagesFile, (data) => {
                        data.pages = data.pages || {};
                        data.pages[targetFile] = { title, by: readAccount(), date: new Date().toISOString() };
                    }));
                }
                // A new tutorial step joins the tutorial's contents instead of search
                if (newPageFile && !existing && /^tutorial-/.test(newPageFile)) {
                    const place = tutorialPlace(newPageFile) || { section: params.get("section") };
                    files.push(await jsonChange(token, "tutorial.json", (data) =>
                        placeTutorialStep(data, newPageFile, place.title || title, place) ? undefined : false));
                } else if (newPageFile && !existing) {
                    try {
                        files.push(await searchIndexChange(token, title, newPageFile, keywords));
                    } catch (error) {
                        searchNote = ` The page was committed, but adding it to search failed: ${error.message}`;
                    }
                    if (isNewsArticle || isDocArticle) {
                        const listed = {
                            title,
                            author: article?.author || "",
                            date: article?.date || todayString(),
                            href: newPageFile,
                            summary: article?.summary || "",
                            // A document by someone who isn't an admin waits to be approved before it counts
                            ...(isDocArticle && !isAdminRole(readRole()) ? { pending: true } : {})
                        };
                        const where = isDocArticle ? "Docs" : "News";
                        try {
                            files.push(await (isDocArticle ? docsIndexChange : newsIndexChange)(token, listed));
                        } catch (error) {
                            searchNote += ` The ${isDocArticle ? "document" : "article"} was committed, but adding it to the ${where} page failed: ${error.message}`;
                        }
                    }
                }
                files.push(await presenceCleared(token));
                return files;
            });
            forgetMyPresence();
            if (!readToken() && formData.get(usingPassword ? "rememberPassword" : "remember")) {
                try {
                    sessionStorage.setItem(tokenStorageKey, token);
                } catch {
                    // The token just won't be remembered.
                }
            }
            if (newPageFile) {
                saveLocalPage({ title, file: newPageFile, href: newPageFile, keywords, published: true });
            }
            try {
                localStorage.removeItem(storageKey);
            } catch {
                // The draft simply stays in this browser.
            }
            document.dispatchEvent(new Event("wiki-drafts-changed"));

            commitDialog.close();
            status.textContent = "";
            status.append(`Committed ${targetFile} to GitHub. The live site usually updates within a minute or two.${searchNote} `);
            if (newPageFile) {
                const link = document.createElement("a");
                link.href = newPageFile;
                link.textContent = isDocArticle ? "Open the document" : isNewsArticle ? "Open the article" : "Open the new page";
                status.append(link);
            }
        } catch (error) {
            if (error instanceof GitHubError && error.status === 401) {
                try {
                    forgetToken();
                } catch {
                    // Nothing stored.
                }
                showTokenState();
            }
            commitError.textContent = usingPassword && error instanceof GitHubError && [401, 403].includes(error.status) && !error.rateLimited
                ? "The wiki password worked, but the saved GitHub token has expired or lost access. The wiki owner needs to set up the wiki password again with a new token."
                : error.message;
        } finally {
            commitSubmit.disabled = false;
            commitSubmit.textContent = "Commit";
        }
    });

    // Toolbar wiring ---------------------------------------------------------

    function caretAtPoint(x, y) {
        if (document.caretRangeFromPoint) {
            return document.caretRangeFromPoint(x, y);
        }
        const position = document.caretPositionFromPoint?.(x, y);
        if (!position) return null;
        const range = document.createRange();
        range.setStart(position.offsetNode, position.offset);
        return range;
    }

    editButton.addEventListener("click", () => {
        if (!canEditPage || !confirmEditClash()) return;
        // Start editing at the first line on screen instead of jumping back to the top of the page
        const scrollTop = window.scrollY;
        setEditing(true);
        root.focus({ preventScroll: true });
        const area = root.getBoundingClientRect();
        const headerBottom = Math.max(0, document.querySelector(".site-header")?.getBoundingClientRect().bottom || 0);
        const x = Math.min(Math.max(area.left + 24, 1), window.innerWidth - 1);
        for (let y = Math.max(headerBottom, area.top) + 12; y < Math.min(area.bottom, window.innerHeight); y += 16) {
            let caret = caretAtPoint(x, y);
            if (caret?.startContainer.nodeType === Node.ELEMENT_NODE) {
                // Between blocks: go to the start of the first text in the block that follows
                const following = caret.startContainer.childNodes[caret.startOffset];
                const text = following?.nodeType === Node.TEXT_NODE ? following : following && document.createTreeWalker(following, NodeFilter.SHOW_TEXT, {
                    acceptNode: (node) => node.data.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP
                }).nextNode();
                if (!text) continue;
                caret = document.createRange();
                caret.setStart(text, 0);
            }
            const node = caret?.startContainer;
            const element = node && (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement);
            if (element && root.contains(element) && !element.closest("[contenteditable=\"false\"]")) {
                caret.collapse(true);
                selectRange(caret);
                break;
            }
        }
        window.scrollTo(window.scrollX, scrollTop);
    });
    saveButton.addEventListener("click", saveEdits);

    // For the ComScript Tutorial sidebar: save the open edits before moving to another step, and pick editing
    // up again on the next one
    window.wikiEditor = {
        isEditing: () => editing,
        hasChanges: () => editing && serializeContent() !== savedContent,
        saveDraft: () => saveEdits(),
        startEditing: () => {
            if (!editing && canEditPage) editButton.click();
        }
    };
    cancelButton.addEventListener("click", () => {
        applyContent(savedContent);
        setEditing(false);
        status.textContent = "Unsaved edits discarded.";
    });
    commitButton.addEventListener("click", openCommitDialog);

    downloadButton.addEventListener("click", () => {
        if (!editing || saveEdits()) {
            downloadPage();
        }
    });

    resetButton.addEventListener("click", () => {
        if (!window.confirm("Remove saved browser edits and restore this page to its original text?")) {
            return;
        }
        try {
            localStorage.removeItem(storageKey);
        } catch (error) {
            status.textContent = `Could not clear saved edits: ${error.message}`;
            return;
        }
        savedContent = originalContent;
        applyContent(savedContent);
        setEditing(false);
        document.dispatchEvent(new Event("wiki-drafts-changed"));
        status.textContent = "Saved edits removed; original page text restored.";
    });

    window.addEventListener("beforeunload", (event) => {
        if (editing && serializeContent() !== savedContent) {
            event.preventDefault();
        }
    });

    function timeAgo(date) {
        const minutes = Math.round((Date.now() - Date.parse(date)) / 60000);
        if (minutes < 1) return "just now";
        if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
        const hours = Math.round(minutes / 60);
        if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
        const days = Math.round(hours / 24);
        if (days < 45) return `${days} day${days === 1 ? "" : "s"} ago`;
        return new Date(date).toLocaleDateString("en-US", { dateStyle: "medium" });
    }

    // "Last edited by Alex, 3 days ago" under each page, from the page's latest commit, linking to its history
    async function showLastEdited() {
        if (isNewPage || !pageFilePattern.test(currentPage)) return;
        const cacheKey = `strawberry-wiki-last-edited:${currentPage}`;
        let info = null;
        try {
            const cached = JSON.parse(sessionStorage.getItem(cacheKey) || "null");
            if (cached && Date.now() - cached.checked < 5 * 60000) info = cached;
        } catch {
            // Look it up instead.
        }
        if (!info) {
            const [commit] = await githubRead(`commits?sha=${repository.branch}&path=${encodeURIComponent(currentPage)}&per_page=1`);
            if (!commit) return;
            const message = commit.commit.message;
            const name = message.match(/^Edited-by: (.+)$/m)?.[1]
                || message.match(/^([^:\n]+?) (?:changes|creates|approves|disapproves|restores|resolves)\b/)?.[1] || "";
            info = { name: name.trim(), date: commit.commit.committer?.date || commit.commit.author?.date, checked: Date.now() };
            try {
                sessionStorage.setItem(cacheKey, JSON.stringify(info));
            } catch {
                // It's looked up again next time.
            }
        }
        if (!info.date) return;
        const line = document.createElement("p");
        line.className = "wiki-last-edited";
        line.dataset.wikiInjected = "";
        const when = document.createElement("time");
        when.dateTime = info.date;
        when.title = new Date(info.date).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
        when.textContent = timeAgo(info.date);
        const link = document.createElement("button");
        link.type = "button";
        link.className = "wiki-link-button";
        link.textContent = "View history";
        link.addEventListener("click", openHistory);
        line.append(`Last edited${info.name ? ` by ${info.name}` : ""}, `, when, " · ", link);
        root.after(line);
    }
    showLastEdited().catch(() => {
        // GitHub couldn't be reached or is limiting requests; the line is just left out.
    });

    // Who's editing: editing.json lists, per page, the accounts editing it right now ("editing") or with edits
    // saved in their browser that aren't committed yet ("unsaved"). Others see a note on the page and a warning
    // before they start editing. Entries end by themselves if they aren't refreshed.
    const presenceFile = "editing.json";
    // "editing" isn't refreshed while you edit (that cost a commit every 10 minutes), so it lasts long enough for
    // a long editing session and clears when you save, cancel or commit
    const presenceLimits = { editing: 3 * 3600000, unsaved: 14 * 864e5 };
    const presenceOn = !isNewPage && canEditPage;
    let presencePeople = {};
    let presenceWriting = Promise.resolve();

    const livePresence = (entry) => entry && Date.now() - Date.parse(entry.updated) < (presenceLimits[entry.state] || 0);
    const hasLocalDraft = () => {
        try {
            return localStorage.getItem(storageKey) !== null;
        } catch {
            return false;
        }
    };
    const myPresenceKey = () => readToken() && readAccount() ? accountKey(readAccount()) : "";

    function setPresence(state) {
        const name = readToken() && readAccount();
        if (!presenceOn || !name) return;
        const key = accountKey(name);
        const mine = presencePeople[key];
        // Nothing to change: same state, written in the last 5 minutes
        if (state && mine?.state === state && Date.now() - Date.parse(mine.updated) < 5 * 60000) return;
        if (!state && !mine) return;
        const now = new Date().toISOString();
        if (state) presencePeople[key] = { name, state, since: mine?.state === state ? mine.since : now, updated: now };
        else delete presencePeople[key];
        renderPresence();
        const words = state === "editing" ? "is editing" : state === "unsaved" ? "has uncommitted edits on" : "is done with";
        presenceWriting = presenceWriting.then(() => updateRepositoryJson(readToken(), presenceFile, (data) => {
            data.pages = data.pages || {};
            for (const [file, people] of Object.entries(data.pages)) {
                for (const [person, entry] of Object.entries(people)) if (!livePresence(entry)) delete people[person];
                if (!Object.keys(people).length) delete data.pages[file];
            }
            const people = data.pages[targetFile] || {};
            if (state) {
                const was = people[key];
                people[key] = { name, state, since: was?.state === state ? was.since : now, updated: now };
                data.pages[targetFile] = people;
            } else {
                if (!people[key]) return false;
                delete people[key];
                if (!Object.keys(people).length) delete data.pages[targetFile];
            }
        }, `Editing status: ${name} ${words} ${targetFile}`)).catch(() => {
            // Only a courtesy note for others; editing goes on without it.
        });
    }

    // For the page commit: editing.json without my entry for this page, or null if there's nothing to clear
    async function presenceCleared(token) {
        const key = myPresenceKey();
        if (!presenceOn || !key) return null;
        return jsonChange(token, presenceFile, (data) => {
            const people = data.pages?.[targetFile];
            if (!people?.[key]) return false;
            delete people[key];
            if (!Object.keys(people).length) delete data.pages[targetFile];
        });
    }

    // After that commit, this tab knows my entry is gone, so it doesn't write again
    function forgetMyPresence() {
        const key = myPresenceKey();
        if (key) delete presencePeople[key];
        renderPresence();
    }

    async function loadPresence(fresh = false) {
        if (!presenceOn) return;
        try {
            const fromSite = () => fetch(presenceFile, { cache: "no-store" }).then((response) => response.ok ? response.json() : {});
            const data = fresh && readToken()
                ? await getRepositoryFile(readToken(), presenceFile).then((file) => JSON.parse(file?.text || "{}"), fromSite)
                : await fromSite();
            const people = data.pages?.[targetFile] || {};
            // Keep my own entry as this tab knows it (the live site can be a minute behind). An entry of mine that this
            // tab didn't write stays, so it can be cleared if there's nothing behind it any more.
            const me = myPresenceKey();
            if (me && presencePeople[me]) people[me] = presencePeople[me];
            presencePeople = Object.fromEntries(Object.entries(people).filter(([, entry]) => livePresence(entry)));
        } catch {
            // Keep what we had.
        }
        renderPresence();
    }

    const presenceBar = document.createElement("div");
    presenceBar.className = "wiki-presence";
    presenceBar.dataset.wikiInjected = "";
    presenceBar.setAttribute("role", "status");
    presenceBar.hidden = true;
    root.before(presenceBar);

    function othersEditing() {
        const me = myPresenceKey();
        return Object.entries(presencePeople).filter(([key, entry]) => key !== me && livePresence(entry)).map(([, entry]) => entry);
    }

    function renderPresence() {
        (toc || root).before(presenceBar);
        const lines = othersEditing().map((entry) => {
            const line = document.createElement("p");
            line.className = `wiki-presence-${entry.state}`;
            line.textContent = entry.state === "editing"
                ? `✏️ ${entry.name} is editing this page right now (started ${timeAgo(entry.since)}).`
                : `📝 ${entry.name} has edits to this page that aren't committed yet (saved ${timeAgo(entry.updated)}). If you edit it too, one of you may overwrite the other.`;
            return line;
        });
        // Your own edits that are saved in this browser but not on the wiki yet
        if (hasLocalDraft() && !editing) {
            const line = document.createElement("p");
            line.className = "wiki-presence-mine";
            line.append(isNewPage
                ? "This page isn't on the wiki yet: your edits are only saved in this browser. "
                : "You have edits to this page saved in this browser that aren't committed yet, so nobody else can see them. ");
            const commit = document.createElement("button");
            commit.type = "button";
            commit.className = "wiki-link-button";
            commit.textContent = "Commit to GitHub";
            commit.addEventListener("click", () => commitButton.click());
            line.append(commit);
            if (!isNewPage) {
                const discard = document.createElement("button");
                discard.type = "button";
                discard.className = "wiki-link-button";
                discard.textContent = "Discard them";
                discard.addEventListener("click", () => resetButton.click());
                line.append(" · ", discard);
            }
            lines.push(line);
        }
        presenceBar.replaceChildren(...lines);
        presenceBar.hidden = !lines.length;
    }

    // Asked before editing a page someone else is working on
    function confirmEditClash() {
        const others = othersEditing();
        if (!others.length) return true;
        const names = others.map((entry) => `${entry.name} ${entry.state === "editing" ? "is editing this page right now" : "has uncommitted edits to this page"}.`).join("\n");
        return window.confirm(`${names}\n\nIf you both commit, one of you may overwrite the other's changes. Edit anyway?`);
    }

    // Keep my entry right as editing starts and stops. Opening the editor and closing it without changing
    // anything writes nothing: "editing" is only written once you actually change the page.
    let changedSinceEditStart = false;
    document.addEventListener("wiki-drafts-changed", () => {
        if (editing) {
            if (changedSinceEditStart) setPresence("editing");
        } else {
            changedSinceEditStart = false;
            setPresence(hasLocalDraft() ? "unsaved" : null);
        }
        renderPresence();
    });
    root.addEventListener("input", () => {
        if (!editing || changedSinceEditStart) return;
        changedSinceEditStart = true;
        setPresence("editing");
    });
    setInterval(() => {
        if (document.visibilityState === "visible") loadPresence();
    }, 60000);
    if (presenceOn) {
        loadPresence(true).then(() => {
            // A draft from an earlier visit counts as uncommitted edits; an old entry with nothing behind it is cleared
            if (!editing) setPresence(hasLocalDraft() ? "unsaved" : null);
        });
    } else {
        renderPresence();
    }

    let hasDraft = false;
    try {
        const serialized = localStorage.getItem(storageKey);
        if (serialized !== null) {
            const parsed = JSON.parse(serialized);
            if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
                throw new Error("Saved edits have an invalid format.");
            }
            if (typeof parsed.html === "string") {
                applyContent(sanitizeMarkup(parsed.html));
            } else {
                applyLegacyDraft(parsed);
            }
            savedContent = serializeContent();
            hasDraft = true;
            status.textContent = "Saved browser edits are applied.";
        }
    } catch (error) {
        savedContent = originalContent;
        applyContent(savedContent);
        status.textContent = `Could not load saved edits: ${error.message}`;
    }

    setEditing(false);

    if (isNewPage && !newPageFile) {
        [editButton, commitButton, downloadButton, resetButton].forEach((button) => {
            button.disabled = true;
        });
        status.textContent = "Choose a title to start a new page.";
        openNewPageDialog();
    } else if (newPageFile) {
        if (hasDraft) {
            const title = getCurrentTitle();
            document.title = `${title} | Strawberry MC`;
        }
        setEditing(true);
        status.textContent = isDocArticle
            ? `New document ${newPageFile}: write it, then save and commit it to GitHub to publish it on the Docs page.`
            : isNewsArticle
            ? `New article ${newPageFile}: write it, then save and commit it to GitHub to publish it on the News page.`
            : `New page ${newPageFile}: write your content, then save and commit it to GitHub.`;
    }

    // GitHub Pages lets browsers reuse files for 10 minutes, so after a site update readers can see an old copy.
    // Ask the server whether this page or its styles and scripts changed, and reload once with the new copies.
    async function refreshIfSiteUpdated() {
        const reloadKey = "strawberry-wiki-refreshed-at";
        if (Date.now() - Number(sessionStorage.getItem(reloadKey) || 0) < 60000) {
            return;
        }
        const urls = [location.href.split("#")[0], ...[...document.querySelectorAll('link[rel="stylesheet"][href], script[src]')].map((element) => element.href || element.src)]
            .filter((url) => new URL(url).origin === location.origin);
        const readText = (url, cache) => fetch(url, { cache }).then((response) => response.ok ? response.text() : null);
        const changed = await Promise.all([...new Set(urls)].map(async (url) => {
            const cached = await readText(url, "force-cache");
            const fresh = await readText(url, "no-cache");
            return cached !== null && fresh !== null && cached !== fresh;
        }));
        if (changed.some(Boolean) && !editing && !document.querySelector("dialog[open]")) {
            sessionStorage.setItem(reloadKey, String(Date.now()));
            location.reload();
        }
    }
    refreshIfSiteUpdated().catch(() => {
        // Keep showing the copy we have if the check fails (for example when offline).
    });

    // Ctrl+S / Cmd+S saves while editing instead of downloading the page.
    document.addEventListener("keydown", (event) => {
        if (editing && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
            event.preventDefault();
            saveEdits();
        }
    });

    // Editing shortcuts. Ctrl is Cmd on a Mac. They're listed on the grammar conventions page.
    const shortcuts = [
        // [Ctrl, Shift, Alt, key code, command, value]. The code is the key's place on the keyboard, so Shift doesn't change it.
        [true, false, false, "KeyB", "bold"],
        [true, false, false, "KeyI", "italic"],
        [true, false, false, "KeyU", "underline"],
        [true, true, false, "KeyX", "strikeThrough"],
        [true, true, false, "Equal", "superscript"],
        [true, false, false, "Period", "superscript"],
        [true, true, false, "Minus", "subscript"],
        [true, false, false, "Comma", "subscript"],
        [true, false, false, "KeyE", "inlineCode"],
        [true, false, false, "KeyK", "link"],
        [true, true, false, "Digit8", "insertUnorderedList"],
        [true, true, false, "Digit7", "insertOrderedList"],
        [true, false, false, "Backslash", "clearFormatting"],
        [true, false, true, "Digit0", "block", "p"],
        [true, false, true, "Digit1", "block", "h1"],
        [true, false, true, "Digit2", "block", "h2"],
        [true, false, true, "Digit3", "block", "h3"],
        [true, false, true, "Digit4", "block", "h4"],
        [true, false, true, "Digit5", "block", "h5"],
        [true, false, true, "Digit6", "block", "h6"]
    ];

    // Some keyboards and tools report only the key, not its place on the keyboard
    const keyNames = { Equal: ["=", "+"], Minus: ["-", "_"], Period: ["."], Comma: [","], Backslash: ["\\"], Digit8: ["8", "*"], Digit7: ["7", "&"] };

    root.addEventListener("keydown", (event) => {
        if (!editing || event.isComposing) return;
        const ctrl = event.ctrlKey || event.metaKey;
        const shortcut = shortcuts.find(([needsCtrl, shift, alt, code]) => needsCtrl === ctrl && shift === event.shiftKey && alt === event.altKey &&
            (event.code ? code === event.code : (keyNames[code] || [code.slice(-1).toLowerCase()]).includes(event.key.toLowerCase())));
        if (shortcut) {
            event.preventDefault();
            runCommand(shortcut[4], shortcut[5]);
            return;
        }
        if (event.key !== "Tab" || ctrl || event.altKey) return;
        const selection = document.getSelection();
        const codeBox = codeBoxAt(selection);
        const cell = selectedCell();
        event.preventDefault();
        if (codeBox) {
            // Tab types four spaces; with several lines selected, or with Shift, it indents or outdents the lines
            if (!event.shiftKey && selection.isCollapsed) document.execCommand("insertText", false, "    ");
            else indentCodeLines(codeBox, event.shiftKey);
        } else if (cell) {
            // Tab moves between table cells, adding a row after the last one
            const cells = [...cell.closest("table").querySelectorAll("th, td")];
            const next = cells[cells.indexOf(cell) + (event.shiftKey ? -1 : 1)];
            if (next) placeCaret(next, 0);
            else if (!event.shiftKey) {
                editTable("tableRowAdd");
                placeCaret(cell.parentElement.nextElementSibling.cells[0], 0);
            }
        } else {
            runCommand(event.shiftKey ? "outdent" : "indent");
        }
    });

    // A button to jump back up appears once the reader has scrolled down a long page.
    const backToTop = document.createElement("button");
    backToTop.type = "button";
    backToTop.className = "wiki-back-to-top";
    backToTop.textContent = "↑ Top";
    backToTop.title = "Back to the top of the page";
    backToTop.hidden = true;
    backToTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
    document.body.append(backToTop);
    window.addEventListener("scroll", () => {
        backToTop.hidden = window.scrollY < 600;
    }, { passive: true });

    document.querySelector("#new-article-button")?.addEventListener("click", () => openNewPageDialog("news"));
    // Anyone with an account can write a document. One written by someone who isn't an admin goes up
    // marked as waiting, and stays that way on the Docs page until an admin approves it.
    const newDocButton = document.querySelector("#new-doc-button");
    if (newDocButton) {
        const mayWrite = () => Boolean(readToken()) && Boolean(readAccount()) && readRole() !== queuedRole;
        newDocButton.hidden = !mayWrite();
        newDocButton.addEventListener("click", () => {
            if (!mayWrite()) {
                window.alert(readRole() === queuedRole
                    ? "Your account is still waiting to be approved, so it can't write a document yet."
                    : "Log in to write a document.");
                return;
            }
            openNewPageDialog("doc");
        });
    }

    // Shared data store for interactive pages (Ideas, Threads & Debates, Bug Tracker). Writes need a wiki account.
    // The wiki password (admins and editors) or the review password (reviewers) unlocks the shared GitHub token, and
    // a personal password, checked against accounts.json, proves who you are. Reviewers' changes are saved marked
    // as pending until an admin approves them. All of this runs in the browser, so it guides honest editors rather
    // than locking anyone out: whoever can unlock the token could change the files directly.
    const accountsFile = "accounts.json";
    const profilesFile = "profiles.json";
    const reviewTokenFile = "wiki-token-review.json";
    const accountIterations = 310000;
    // Operators have every admin power except appointing other admins and operators
    const roles = ["admin", "operator", "editor", "reviewer"];

    function readSession(key) {
        try {
            return sessionStorage.getItem(key) || localStorage.getItem(key) || "";
        } catch {
            return "";
        }
    }

    function readAccount() {
        return readSession(accountStorageKey);
    }

    function readRole() {
        if (!readToken() || !readAccount()) return "";
        // A restraining order puts the account in reviewer mode until it ends
        if (readRestraint()?.key === accountKey(readAccount())) return "reviewer";
        return readSession(roleStorageKey) || "editor";
    }

    function forgetAccount() {
        for (const storage of [sessionStorage, localStorage]) {
            try {
                storage.removeItem(accountStorageKey);
                storage.removeItem(roleStorageKey);
            } catch {
                // Storage blocked; nothing was saved there.
            }
        }
    }

    // Keeps the role next to wherever the sign-in was saved
    function storeRole(role) {
        for (const storage of [sessionStorage, localStorage]) {
            try {
                if (storage.getItem(accountStorageKey)) {
                    storage.setItem(roleStorageKey, role);
                }
            } catch {
                // Storage blocked; the role is checked again on the next save.
            }
        }
    }

    async function hashPersonalPassword(password, salt, iterations) {
        const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
        const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations, hash: "SHA-256" }, material, 256);
        return bytesToBase64(new Uint8Array(bits));
    }

    function accountKey(name) {
        return name.trim().toLowerCase();
    }

    async function loadReviewToken() {
        try {
            const response = await fetch(reviewTokenFile, { cache: "no-store" });
            return response.ok ? await response.json() : null;
        } catch {
            return null;
        }
    }

    // The wiki password gives an admin or editor session, the review password a reviewer session
    // The write server (write-server/README.md) takes the chat so it doesn't cost a commit per message.
    // Its address is public; its key is kept locked with the wiki password, like the GitHub token, and is
    // unlocked at the same moment. Without it, or if the server can't be reached, everything falls back to
    // writing to GitHub from here exactly as before.
    const writeServerFile = "write-server.json";
    const writeKeyStorageKey = "strawberry-wiki-write-key";
    let writeServerSettings = null;

    // This file is read from the published site, which runs a minute or two behind GitHub. A page open when
    // the server is first set up would otherwise remember "there isn't one" for as long as it stayed open,
    // so a page that hasn't found one looks again every so often.
    let writeServerLookedAt = 0;
    async function loadWriteServer() {
        const known = writeServerSettings?.url;
        if (known || (writeServerSettings && Date.now() - writeServerLookedAt < 60000)) return writeServerSettings;
        try {
            const response = await fetch(writeServerFile, { cache: "no-cache" });
            writeServerSettings = response.ok ? await response.json() : {};
        } catch {
            writeServerSettings = writeServerSettings || {};
        }
        writeServerLookedAt = Date.now();
        return writeServerSettings;
    }

    // { url, key } when this browser can use it, otherwise null
    function writeServer() {
        const key = readSession(writeKeyStorageKey);
        const url = writeServerSettings?.url;
        return url && key ? { url: url.replace(/\/$/, ""), key } : null;
    }

    // Asks it to do something; false means it couldn't, so the caller writes to GitHub itself
    async function askWriteServer(path, body) {
        await loadWriteServer();
        const server = writeServer();
        if (!server) return false;
        try {
            const response = await fetch(`${server.url}${path}`, {
                method: body ? "POST" : "GET",
                cache: "no-store",
                headers: { "X-Wiki-Key": server.key, ...(body ? { "Content-Type": "application/json" } : {}) },
                body: body ? JSON.stringify(body) : undefined
            });
            if (!response.ok) return false;
            return await response.json();
        } catch {
            // It's asleep or unreachable; GitHub still works.
            return false;
        }
    }

    // Called with the wiki password once it's known, so the key is ready for this tab
    async function unlockWriteServer(password, remember) {
        const settings = await loadWriteServer();
        if (!settings.url || !settings.key) return;
        try {
            const key = await decryptToken(settings.key, password);
            (remember ? localStorage : sessionStorage).setItem(writeKeyStorageKey, key);
        } catch {
            // The key was locked with a different wiki password; chat just goes straight to GitHub.
        }
    }

    // Read once at startup, so the pages know straight away whether the write server is in use
    loadWriteServer();

    async function unlockEither(password) {
        sharedToken = sharedToken || await loadSharedToken();
        if (!sharedToken) {
            throw new Error("The wiki password has not been set up yet.");
        }
        try {
            const token = await decryptToken(sharedToken, password);
            // Same password, so the write server's key comes free at the same moment
            await unlockWriteServer(password, true);
            return { token, kind: "wiki" };
        } catch {
            const reviewToken = await loadReviewToken();
            if (reviewToken) {
                try {
                    return { token: await decryptToken(reviewToken, password), kind: "review" };
                } catch {
                    // Neither password matched.
                }
            }
            throw new Error("That isn't the wiki password or the review password.");
        }
    }

    function blockedMessage(account) {
        return account.blockedUntil && Date.parse(account.blockedUntil) > Date.now()
            ? `${account.name} is blocked until ${new Date(account.blockedUntil).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}.`
            : "";
    }

    async function readAccounts(token) {
        return JSON.parse((await getRepositoryFile(token, accountsFile))?.text || "{}");
    }

    // Read and change a JSON file in the repository, retrying if someone else saved first.
    async function updateRepositoryJson(token, file, change, message) {
        for (let attempt = 0; ; attempt++) {
            const current = await getRepositoryFile(token, file);
            const data = current ? JSON.parse(current.text) : {};
            // A change that returns false found nothing to do, so nothing is committed.
            if (change(data) === false) {
                return data;
            }
            const text = `${JSON.stringify(data, null, 1)}\n`;
            try {
                await putRepositoryFile(token, file, text, message, current?.sha);
                jsonSaves++;
                return data;
            } catch (error) {
                if ((error.status === 401 || error.status === 403) && !error.rateLimited) {
                    forgetToken();
                    forgetAccount();
                }
                if (!(error.status === 409 || error.status === 422) || attempt >= 3) {
                    throw error;
                }
            }
        }
    }

    // Before every save, check the account still exists, isn't blocked, and pick up role changes
    async function checkAccount(token) {
        const account = (await readAccounts(token)).accounts?.[accountKey(readAccount())];
        if (!account) {
            forgetToken();
            forgetAccount();
            throw new Error("Your account no longer exists. Log in again.");
        }
        const blocked = blockedMessage(account);
        if (blocked) {
            throw new Error(blocked);
        }
        storeRole(account.role || "editor");
        const order = await restraintReady;
        if (order?.key === accountKey(readAccount()) && activeBan(order)) return "reviewer";
        return account.role || "editor";
    }

    function rememberSignIn(token, name, role, remember) {
        forgetToken();
        forgetAccount();
        try {
            const storage = remember ? localStorage : sessionStorage;
            storage.setItem(tokenStorageKey, token);
            storage.setItem(accountStorageKey, name);
            storage.setItem(roleStorageKey, role);
            localStorage.setItem(authorStorageKey, name);
        } catch {
            // Not remembered; sign in again next time.
        }
    }

    function canReviewRole(role) {
        return isAdminRole(role) || role === "editor";
    }

    function isAdminRole(role) {
        return role === "admin" || role === "operator";
    }

    // Channels (private group chats). Every channel save uses this one commit message, so the public history
    // never says who talked to whom or about what.
    const channelsFile = "channels.json";
    const channelCommit = "Update channels";
    // Channel saves run one after another, so two messages sent close together don't overwrite each other
    let channelQueue = Promise.resolve();
    const channelPresenceFile = "channel-presence.json";
    // Reactions people can leave on a message
    const reactionChoices = [["up", "👍"], ["down", "👎"], ["ok", "👌"], ["beans", "🫘"], ["foot", "🦶"], ["heart", "❤️"]];
    // Newest messages kept in channels.json; older ones move to the channel's own archive file
    const liveMessages = 100;
    const channelArchivePath = (id) => `channel-archives/${String(id).replace(/[^a-z0-9-]/gi, "")}.json`;
    // A typing mark counts for this long, then disappears on its own without needing a save to clear it
    const typingWindow = 45000;
    // How often one person's "I've read this" can be saved for a channel. Without this, every message in a busy
    // channel cost one save per person watching, which was most of the repository's commits.
    const readWindow = 150000;
    // What this tab last wrote, so it doesn't write the same thing again
    const channelPresenceSent = new Map();
    // Typing and read marks from the write server, kept from the last read
    let serverPresence = null;

    // You're in a channel if you're a member; admins and operators can open any channel
    function channelMembership(channel) {
        const me = readAccount();
        if (!me || !readToken()) return false;
        if ((channel.members || []).includes(accountKey(me))) return true;
        return isAdminRole(readRole()) ? "admin" : false;
    }

    function lastChannelDate(channel) {
        const dates = [channel.created, ...(channel.messages || []).map((message) => message.date),
            ...(channel.threads || []).flatMap((thread) => [thread.date, ...(thread.posts || []).map((post) => post.date)])];
        return dates.filter(Boolean).sort().pop() || "";
    }

    // Saves already on their way; pressing a button twice while one is loading shouldn't post twice.
    const savesInFlight = new Map();

    function requireAdmin() {
        if (!isAdminRole(readRole())) {
            throw new Error("Only admins can do that.");
        }
        return readToken();
    }

    // Comments that name this person with @ and aren't marked done yet
    function annotationTasks(data, name) {
        const key = accountKey(name);
        return (data.annotations || []).filter((annotation) => !annotation.pending).flatMap((annotation) =>
            [annotation, ...(annotation.replies || [])]
                .filter((item) => !item.pending && (item.mentions || []).some((mention) => accountKey(mention) === key) && !item.done?.[key])
                .map((item) => ({ annotation, item })));
    }

    // Live updates -------------------------------------------------------------------------------
    // The published site can be minutes behind, so signed-in people ask GitHub directly. Asking with the
    // file's ETag answers "304 nothing new", which GitHub doesn't count against the token's limit.
    const signedInDelay = 4000;
    const signedOutDelay = 20000;
    const limitedDelay = 60000;
    const watchers = new Map();
    let jsonSaves = 0;

    async function readLatestJson(file, watcher) {
        const token = readToken();
        if (!token) {
            const response = await fetch(file, { cache: "no-cache" });
            return response.ok ? response.text() : null;
        }
        const response = await fetch(`https://api.github.com/repos/${repository.owner}/${repository.name}/contents/${encodeURIComponent(file)}?ref=${repository.branch}`, {
            cache: "no-store",
            headers: {
                Accept: "application/vnd.github+json",
                Authorization: `Bearer ${token}`,
                "X-GitHub-Api-Version": "2022-11-28",
                ...(watcher.etag ? { "If-None-Match": watcher.etag } : {})
            }
        });
        if (response.status === 304 || response.status === 404) {
            return null;
        }
        if (!response.ok) {
            throw new GitHubError(response.status, "");
        }
        watcher.etag = response.headers.get("ETag") || "";
        const body = await response.json();
        return body.content ? decodeBase64(body.content) : null;
    }

    async function pollJson(file, watcher) {
        clearTimeout(watcher.timer);
        if (watcher.busy) {
            return;
        }
        let delay = readToken() ? signedInDelay : signedOutDelay;
        if (!document.hidden) {
            watcher.busy = true;
            const savesBefore = jsonSaves;
            try {
                const text = await readLatestJson(file, watcher);
                if (jsonSaves !== savesBefore) {
                    // This answer may be from before our own save; ask again next time.
                    watcher.etag = "";
                } else if (text !== null && text !== watcher.text) {
                    watcher.text = text;
                    const data = JSON.parse(text);
                    watcher.listeners.forEach((listener) => listener(data));
                }
            } catch (error) {
                if (error instanceof GitHubError) {
                    delay = limitedDelay;
                }
                // Otherwise the connection dropped for a moment; the next check tries again.
            }
            watcher.busy = false;
        }
        watcher.timer = setTimeout(() => pollJson(file, watcher), delay);
    }

    // Calls listener with the file's contents now and whenever someone changes it
    function watchJson(file, listener) {
        const existing = watchers.get(file);
        if (existing) {
            existing.listeners.push(listener);
            if (existing.text) listener(JSON.parse(existing.text));
            return;
        }
        const watcher = { listeners: [listener], etag: "", text: "", timer: 0, busy: false };
        watchers.set(file, watcher);
        pollJson(file, watcher);
    }

    function pollWatchersNow() {
        if (!document.hidden) {
            watchers.forEach((watcher, file) => pollJson(file, watcher));
        }
    }
    document.addEventListener("visibilitychange", pollWatchersNow);
    window.addEventListener("focus", pollWatchersNow);

    // Redraws without losing what someone is halfway through typing
    function keepInputs(containers, update) {
        const fields = "textarea, input[type='text'], input[type='search'], input:not([type])";
        const keyOf = (field, index) => {
            const owner = field.closest("[id], [data-card-id]");
            return `${index}|${owner?.id || owner?.dataset.cardId || ""}|${field.getAttribute("aria-label") || field.name || ""}`;
        };
        const active = document.activeElement;
        const drafts = new Map();
        let focused = null;
        containers.forEach((container, index) => {
            for (const field of container.querySelectorAll(fields)) {
                if (field.value) drafts.set(keyOf(field, index), field.value);
                if (field === active) focused = { key: keyOf(field, index), start: field.selectionStart, end: field.selectionEnd };
            }
        });
        const scrollTop = window.scrollY;
        update();
        containers.forEach((container, index) => {
            for (const field of container.querySelectorAll(fields)) {
                const key = keyOf(field, index);
                if (drafts.has(key)) field.value = drafts.get(key);
                if (focused?.key === key) {
                    field.focus({ preventScroll: true });
                    field.setSelectionRange(focused.start, focused.end);
                }
            }
        });
        window.scrollTo(window.scrollX, scrollTop);
    }

    // The number of waiting tasks next to Community and Notifications, kept up to date
    if (header && readToken() && readAccount()) {
        let knownTasks = null;
        watchJson("annotations.json", (data) => {
            const tasks = annotationTasks(data, readAccount());
            if (knownTasks !== null && tasks.length > knownTasks && readLook().taskPopups !== false) {
                const { annotation, item } = tasks.at(-1);
                status.textContent = `New priority task from ${item.author} on ${annotation.pageTitle}.`;
            }
            knownTasks = tasks.length;
            header.querySelectorAll(".nav-badge.task-badge").forEach((badge) => badge.remove());
            if (!tasks.length || readLook().headerBadge === false) return;
            // Both the Community menu and the narrow-screen Menu have a Notifications link
            for (const link of header.querySelectorAll('.nav-menu a[href="notifications.html"]')) {
                for (const target of [link, link.closest(".nav-menu")?.querySelector("button")]) {
                    if (target) target.append(Object.assign(document.createElement("span"), { className: "nav-badge task-badge", textContent: String(tasks.length), title: `${tasks.length} priority task${tasks.length === 1 ? "" : "s"} for you` }));
                }
            }
        });
    }

    if (!isNewPage && /^(?:page|news|tutorial)-/.test(currentPage)) {
        const annotationScript = document.createElement("script");
        annotationScript.src = "annotations.js";
        annotationScript.dataset.wikiInjected = "";
        document.body.append(annotationScript);
    }

    // ComScript Tutorial pages get the contents sidebar and Previous / Next buttons
    if (/^tutorial-/.test(targetFile)) {
        const tutorialScript = document.createElement("script");
        tutorialScript.src = "tutorial.js";
        tutorialScript.dataset.wikiInjected = "";
        document.body.append(tutorialScript);
    }

    // The Communications sidebar sits beside every page, so the wiki's pages and your channels are always
    // one click away. Tutorial pages have their own sidebar, and the login and new-page screens stand alone.
    if (!/^tutorial-/.test(targetFile) && !["login.html", "new-page.html", "404.html"].includes(currentPage)
        && !document.querySelector('script[src$="communications.js"]')) {
        const commsScript = document.createElement("script");
        commsScript.src = "communications.js";
        commsScript.dataset.wikiInjected = "";
        document.body.append(commsScript);
    }


    // New channel messages: a count on the Communications menu item, and a notification on your device if you
    // allowed them. This runs on every page, so an open wiki tab is enough to be told.
    if (readToken() && readAccount() && !/^(login|new-page)\.html$/.test(currentPage)) {
        const readKey = "strawberry-wiki-channels-read";
        const toldKey = "strawberry-wiki-channels-told";
        const mine = () => accountKey(readAccount());
        const readMap = (storageKey) => {
            try {
                return JSON.parse(localStorage.getItem(storageKey) || "{}") || {};
            } catch {
                return {};
            }
        };
        const writeMap = (storageKey, value) => {
            try {
                localStorage.setItem(storageKey, JSON.stringify(value));
            } catch {
                // Without storage you're told again next time.
            }
        };
        const newOnes = (channel, since) => [...(channel.messages || []),
            ...(channel.threads || []).flatMap((thread) => (thread.posts || []).map((post) => ({ ...post, thread: thread.title })))]
            .filter((message) => message.date > (since || "") && accountKey(message.author) !== mine());

        let askedToAllow = false;
        watchJson(channelsFile, (data) => {
            let hushed = new Set();
            try {
                hushed = new Set(JSON.parse(localStorage.getItem("strawberry-wiki-channels-muted") || "[]"));
            } catch {
                // Nothing muted.
            }
            const channels = (data.channels || []).filter((channel) => (channel.members || []).includes(mine()) && !hushed.has(channel.id));
            const seen = readMap(readKey);
            const told = readMap(toldKey);
            let unread = 0;
            const fresh = [];
            for (const channel of channels) {
                const waiting = newOnes(channel, seen[channel.id]);
                unread += waiting.length;
                // On this page, only announce what hasn't been announced on this device yet
                for (const message of newOnes(channel, told[channel.id] || seen[channel.id])) fresh.push({ channel, message });
                if (waiting.length) told[channel.id] = lastChannelDate(channel);
            }
            writeMap(toldKey, told);

            // The count sits on Communications in the Community menu, and on the menu button itself
            const showBadge = unread && readLook().headerBadge !== false;
            for (const link of document.querySelectorAll('.nav-menu a[href="communications.html"]')) {
                for (const target of [link, link.closest(".nav-menu")?.querySelector("button")]) {
                    target?.querySelector(".nav-badge.channel-badge")?.remove();
                    if (showBadge && target) {
                        target.append(Object.assign(document.createElement("span"), {
                            className: "nav-badge channel-badge",
                            textContent: String(unread),
                            title: `${unread} new channel message${unread === 1 ? "" : "s"}`
                        }));
                    }
                }
            }
            if (currentPage === "communications.html" || !fresh.length) return;
            if (typeof Notification === "undefined") return;
            if (Notification.permission === "default" && !askedToAllow) {
                askedToAllow = true;
                // Asked once, after a real message arrives, so it isn't a pop-up out of nowhere
                Notification.requestPermission().catch(() => {});
                return;
            }
            if (Notification.permission !== "granted") return;
            for (const { channel, message } of fresh.slice(-3)) {
                try {
                    // @all pings everyone in the channel; @name pings that person
                    const name = readAccount();
                    const pingsMe = new RegExp(`(^|[^\\p{L}\\p{N}_])@(all|${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})(?![\\p{L}\\p{N}_])`, "iu").test(message.text);
                    // Someone you've blocked can't ping you: the ping is the thing being blocked, so it
                    // raises nothing at all. Anything else they write still arrives as an ordinary message.
                    if (pingsMe && (readLook().pingBlocks || []).includes(accountKey(message.author))) continue;
                    const pinged = pingsMe;
                    const note = new Notification(`${pinged ? "@ " : ""}${message.author} in #${channel.name}${message.thread ? ` · ${message.thread}` : ""}`, {
                        body: message.text.slice(0, 160),
                        tag: `${channel.id}-${message.id}`
                    });
                    note.addEventListener("click", () => {
                        window.focus();
                        location.href = `communications.html#${new URLSearchParams({ channel: channel.id })}`;
                    });
                } catch {
                    // Notifications aren't available here; the count still shows.
                }
            }
        });
    }

    // Password recovery ---------------------------------------------------------------------------
    // Email addresses are saved locked with a key made from the shared GitHub token, so the public repository never
    // shows them (anyone who can log in could still unlock them). Codes are sent through EmailJS, set up by an admin
    // on the Admin page; its template uses {{to_email}}, {{to_name}}, {{code}} and {{purpose}}.
    const emailConfigFile = "email-config.json";
    const emailStateKey = "strawberry-wiki-email-confirmed";

    function emailKey(token) {
        return deriveKey(token, new TextEncoder().encode("strawberry-wiki-email"), 100000);
    }

    async function lockEmail(token, email) {
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const data = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await emailKey(token), new TextEncoder().encode(email)));
        return { iv: bytesToBase64(iv), data: bytesToBase64(data) };
    }

    async function unlockEmail(token, locked) {
        try {
            const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: base64ToBytes(locked.iv) }, await emailKey(token), base64ToBytes(locked.data));
            return new TextDecoder().decode(plain);
        } catch {
            throw new Error("This account's email address can't be read any more. Ask an admin instead.");
        }
    }

    async function loadEmailConfig() {
        try {
            const response = await fetch(emailConfigFile, { cache: "no-cache" });
            const config = response.ok ? await response.json() : null;
            return config?.serviceId && config.templateId && config.publicKey ? config : null;
        } catch {
            return null;
        }
    }

    const validEmail = (email) => email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    const maskEmail = (email) => email.replace(/^(.)[^@]*(@.*)$/, "$1•••$2");

    async function sendCode(email, name, purpose) {
        const config = await loadEmailConfig();
        if (!config) {
            throw new Error("Email isn't set up on this wiki yet. Ask an admin.");
        }
        const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, "0");
        const response = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                service_id: config.serviceId, template_id: config.templateId, user_id: config.publicKey,
                template_params: { to_email: email, to_name: name, code, purpose, site: "Strawberry MC wiki" }
            })
        });
        if (!response.ok) {
            throw new Error(`The email could not be sent: ${(await response.text().catch(() => "")) || response.status}`);
        }
        return code;
    }

    // A code sent by email waits here to be typed in. It lives only in this tab, for 15 minutes and 5 tries.
    let pendingCode = null;
    function checkCode(kind, code) {
        if (!pendingCode || pendingCode.kind !== kind || Date.now() > pendingCode.expires) {
            pendingCode = null;
            throw new Error("That code has run out. Ask for a new one.");
        }
        if (code.trim() !== pendingCode.code) {
            if (++pendingCode.tries >= 5) {
                pendingCode = null;
                throw new Error("Too many wrong codes. Ask for a new one.");
            }
            throw new Error("That code isn't right. Check the email and try again.");
        }
        const done = pendingCode;
        pendingCode = null;
        return done;
    }

    function rememberEmailState(name, confirmed) {
        try {
            sessionStorage.setItem(emailStateKey, `${accountKey(name)}:${confirmed ? "yes" : "no"}`);
        } catch {
            // Asked again on the next page.
        }
    }

    async function setPersonalPassword(token, name, password, message, { mustChange = false } = {}) {
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const hash = await hashPersonalPassword(password, salt, accountIterations);
        let account = null;
        await updateRepositoryJson(token, accountsFile, (data) => {
            account = data.accounts?.[accountKey(name)];
            if (!account) {
                throw new Error(`There's no account named "${name}".`);
            }
            Object.assign(account, { salt: bytesToBase64(salt), iterations: accountIterations, hash });
            delete account.resetRequested;
            if (mustChange) account.mustChangePassword = true;
            else delete account.mustChangePassword;
        }, message);
        return account;
    }

    function requirePersonalPassword(password) {
        if (password.length < 6) {
            throw new Error("Personal passwords need at least 6 characters.");
        }
    }

    window.wikiStore = {
        repositoryUrl: `https://github.com/${repository.owner}/${repository.name}`,
        roles,
        isUnlocked: () => Boolean(readToken()),
        isSignedIn: () => Boolean(readToken() && readAccount()),
        hasSharedToken: async () => Boolean(sharedToken || (sharedToken = await loadSharedToken())),
        // Turns the wiki password into the shared GitHub token. remember keeps it on this device instead of only this tab.
        async unlock(password, remember = false) {
            const existing = readToken();
            if (existing) {
                return existing;
            }
            sharedToken = sharedToken || await loadSharedToken();
            if (!sharedToken) {
                throw new Error("The wiki password has not been set up yet. Use Commit to GitHub → Set up a wiki password first.");
            }
            const token = await decryptToken(sharedToken, password);
            try {
                (remember ? localStorage : sessionStorage).setItem(tokenStorageKey, token);
            } catch {
                // Not remembered; the password is asked again next time.
            }
            return token;
        },
        async login(name, password, personalPassword, remember = false) {
            const { token, kind } = await unlockEither(password);
            const account = (await readAccounts(token)).accounts?.[accountKey(name)];
            if (!account) {
                throw new Error(`There's no account named "${name}". Register it first.`);
            }
            if (await hashPersonalPassword(personalPassword, base64ToBytes(account.salt), account.iterations) !== account.hash) {
                throw new Error("That personal password is wrong.");
            }
            const role = account.role || "editor";
            if (kind === "review" && role !== "reviewer") {
                throw new Error("Admins and editors log in with the wiki password, not the review password.");
            }
            const blocked = blockedMessage(account);
            if (blocked) {
                throw new Error(blocked);
            }
            rememberSignIn(token, account.name, role, remember);
            return { name: account.name, role, mustChangePassword: Boolean(account.mustChangePassword) };
        },
        async register(name, password, personalPassword, reason = "", remember = false) {
            name = name.trim().replace(/\s+/g, " ");
            if (!/^[\p{L}\p{N}][\p{L}\p{N} _.-]{1,23}$/u.test(name)) {
                throw new Error("Usernames are 2 to 24 letters, numbers, spaces, dots, dashes or underscores.");
            }
            if (personalPassword.length < 6) {
                throw new Error("Your personal password needs at least 6 characters.");
            }
            reason = String(reason || "").trim().slice(0, 300);
            if (reason.length < 10) {
                throw new Error("Say a little about why you want to join \u2014 at least a sentence.");
            }
            const { token, kind } = await unlockEither(password);
            const salt = crypto.getRandomValues(new Uint8Array(16));
            const hash = await hashPersonalPassword(personalPassword, salt, accountIterations);
            let role = "reviewer";
            await updateRepositoryJson(token, accountsFile, (data) => {
                data.accounts = data.accounts || {};
                if (data.accounts[accountKey(name)]) {
                    throw new Error(`The username "${data.accounts[accountKey(name)].name}" is taken. Log in instead, or pick another.`);
                }
                // Names already listed as admins skip the queue: somebody has to be able to let the rest in.
                // Everyone else waits, and the role they'd have had is kept for whoever approves them.
                const wouldBe = kind === "review" ? "reviewer" : "editor";
                const isAdmin = (data.admins || []).includes(accountKey(name));
                role = isAdmin ? "admin" : queuedRole;
                data.accounts[accountKey(name)] = {
                    name, role, salt: bytesToBase64(salt), iterations: accountIterations, hash, created: new Date().toISOString(),
                    ...(isAdmin ? {} : { wouldBe, reason })
                };
            }, `Register account: ${name}`);
            if (role === queuedRole) {
                // The queue is its own file because everyone can see it, and accounts.json is not for reading
                await updateRepositoryJson(token, queueFile, (data) => {
                    data.queue = (data.queue || []).filter((item) => accountKey(item.name) !== accountKey(name));
                    data.queue.push({ name, reason, asked: new Date().toISOString(), wouldBe: kind === "review" ? "reviewer" : "editor" });
                }, `${name} asks to join`);
            }
            rememberSignIn(token, name, role, remember);
            return { name, role };
        },
        // A document written by someone who isn't an admin sits on the Docs page marked as waiting.
        // Approving takes the mark off; turning it down takes the entry out of the list, leaving the
        // page itself in the repository so nothing anyone wrote is destroyed by a click.
        async decideDocument(href, approved) {
            const token = readToken();
            if (!token || !isAdminRole(await checkAccount(token))) {
                throw new Error("Only admins can approve documents.");
            }
            const who = readAccount();
            const file = await getRepositoryFile(token, "docs.js");
            if (!file) throw new Error("docs.js was not found in the repository.");
            const target = `href: ${JSON.stringify(href)}`;
            const line = file.text.split(/\r?\n/).find((row) => row.includes(target));
            if (!line) throw new Error("That document isn't in the list any more.");
            const updated = approved
                ? file.text.replace(line, line.replace(/,\s*pending:\s*true/, ""))
                : file.text.split(/(\r?\n)/).filter((part, index, parts) =>
                    !(part === line || (parts[index - 1] === line && /^\r?\n$/.test(part)))).join("");
            if (updated === file.text) throw new Error("Nothing changed; it may already have been decided.");
            await putRepositoryFile(token, "docs.js", updated,
                `${who} ${approved ? "approves" : "turns down"} the document ${href}`, file.sha);
            return approved;
        },
        // Approving gives the role they'd have had when they registered. Declining leaves the account in
        // place but queued, so the same person can't quietly slip in by registering again under the name.
        async decideMember(name, approved) {
            const token = readToken();
            if (!token || !isAdminRole(await checkAccount(token))) {
                throw new Error("Only admins can approve people.");
            }
            const who = readAccount();
            let gave = "editor";
            await window.wikiStore.updateJson(accountsFile, (data) => {
                const account = (data.accounts || {})[accountKey(name)];
                if (!account) throw new Error(`There's no account called "${name}".`);
                gave = account.wouldBe || "editor";
                if (approved) {
                    account.role = (data.admins || []).includes(accountKey(name)) ? "admin" : gave;
                    delete account.wouldBe;
                } else {
                    account.role = queuedRole;
                }
                account.decidedBy = who;
                account.decided = new Date().toISOString();
            }, `${who} ${approved ? "approves" : "declines"} ${name}`, { needsReview: false });
            await window.wikiStore.updateJson(queueFile, (data) => {
                const entry = (data.queue || []).find((item) => accountKey(item.name) === accountKey(name));
                if (!entry) return;
                entry.outcome = approved ? "approved" : "declined";
                entry.by = who;
                entry.decided = new Date().toISOString();
            }, `${who} ${approved ? "approves" : "declines"} ${name}`, { needsReview: false });
            return approved ? gave : queuedRole;
        },
        signOut() {
            forgetToken();
            forgetAccount();
            for (const storage of [sessionStorage, localStorage]) {
                try {
                    storage.removeItem(viewAccessKey);
                } catch {
                    // Storage blocked; nothing was saved there.
                }
            }
        },
        forget() {
            this.signOut();
        },
        // The signed-in account's name, or "" when signed out
        getAuthor() {
            return readToken() ? readAccount() : "";
        },
        // "admin", "editor" or "reviewer" while signed in, otherwise ""
        getRole: readRole,
        isAdmin: () => isAdminRole(readRole()),
        // True admins only: operators can't appoint admins or operators
        isFullAdmin: () => readRole() === "admin",
        isReviewer: () => readRole() === "reviewer",
        canReview: () => canReviewRole(readRole()),
        isEditing: () => editing,
        annotationTasks,
        watchJson,
        keepInputs,
        // itemId is the comment or reply that named this person
        markTaskDone(annotationId, itemId) {
            const name = readAccount();
            return window.wikiStore.updateJson("annotations.json", (data) => {
                const annotation = (data.annotations || []).find((entry) => entry.id === annotationId);
                const item = annotation && [annotation, ...(annotation.replies || [])].find((entry) => entry.id === itemId);
                if (!item) throw new Error("That task no longer exists. Reload the page.");
                item.done = { ...item.done, [accountKey(name)]: new Date().toISOString() };
            }, `${name} finishes a task from ${annotationId}`, { needsReview: false });
        },
        // Sends people to the login page, coming back here afterwards
        loginHref(next = location.pathname.split("/").pop() + location.search + location.hash) {
            return `login.html?${new URLSearchParams({ next })}`;
        },
        // Read the JSON file from GitHub, apply change(data, role) and commit it, retrying if someone else saved first.
        // A reviewer's commit is marked as needing review.
        // dedupeKey: saves already on their way with the same key are joined rather than repeated. Channel saves
        // all share one commit message, so they pass their own key and queue up instead.
        updateJson(file, change, message, { needsReview = true, dedupeKey } = {}) {
            const key = dedupeKey === null ? null : `${file}\n${dedupeKey || message}`;
            if (key === null) {
                channelQueue = channelQueue.then(() => window.wikiStore.updateJson(file, change, message, { needsReview, dedupeKey: `one-at-a-time-${Math.random()}` }));
                const running = channelQueue;
                channelQueue = running.catch(() => {});
                return running;
            }
            if (!savesInFlight.has(key)) {
                const saving = (async () => {
                    const token = readToken();
                    if (!token || !readAccount()) {
                        throw new Error("Log in to save changes.");
                    }
                    const role = await checkAccount(token);
                    if (role === queuedRole) {
                        throw new Error("Your account is still waiting to be approved, so it can't change anything yet.");
                    }
                    return updateRepositoryJson(token, file, (data) => change(data, role), role === "reviewer" && needsReview ? `${message} (needs review)` : message);
                })();
                savesInFlight.set(key, saving.finally(() => savesInFlight.delete(key)));
            }
            return savesInFlight.get(key);
        },
        // Approves everything waiting for review: ideas, votes, comments, replies, bug reports, page edits and drafts.
        async approveAllReviews() {
            const token = readToken();
            if (!token || !readAccount() || !canReviewRole(await checkAccount(token))) {
                throw new Error("Only admins and editors can approve changes.");
            }
            const name = readAccount();
            const clearing = (collect) => (data) => {
                const items = collect(data).filter((item) => item?.pending);
                items.forEach((item) => delete item.pending);
                counts.set(collect, (counts.get(collect) || 0) + items.length);
                return items.length ? undefined : false;
            };
            const counts = new Map();
            const controversy = (data) => [
                ...(data.ideas || []).flatMap((idea) => [idea, ...Object.values(idea.votes || {}), ...(idea.replies || [])]),
                ...(data.discussions || []).flatMap((discussion) => discussion.posts || [])
            ];
            const bugs = (data) => (data.bugs || []).flatMap((bug) => [bug, ...(bug.comments || [])]);
            const annotations = (data) => (data.annotations || []).flatMap((annotation) => [annotation, ...(annotation.replies || [])]);
            await updateRepositoryJson(token, "ideas.json", clearing(controversy), `${name} approves all waiting changes in ideas`);
            await updateRepositoryJson(token, "discussions.json", clearing(controversy), `${name} approves all waiting changes in threads`);
            await updateRepositoryJson(token, "bugs.json", clearing(bugs), `${name} approves all waiting changes in bugs`);
            await updateRepositoryJson(token, "annotations.json", clearing(annotations), `${name} approves all waiting changes in page comments`);
            const queued = JSON.parse((await getRepositoryFile(token, pendingPagesFile))?.text || "{}").pages || {};
            for (const [file, entry] of Object.entries(queued)) {
                const page = await getRepositoryFile(token, file);
                if (!page) continue;
                const doc = new DOMParser().parseFromString(page.text, "text/html");
                const blocks = [...doc.querySelectorAll(pendingSelector)];
                for (const block of blocks) {
                    if (block.classList.contains("wiki-pending-removal")) block.remove();
                    else block.replaceWith(...block.childNodes);
                }
                const heading = doc.querySelector("h1");
                const draftTitle = heading && draftPrefix.test(heading.textContent.trim()) ? heading.textContent.trim() : "";
                if (draftTitle) {
                    heading.textContent = draftTitle.replace(draftPrefix, "");
                    doc.title = doc.title.replace(draftPrefix, "");
                }
                if (blocks.length || draftTitle) {
                    const pageHtml = `<!DOCTYPE html>\n${doc.documentElement.outerHTML}\n`.replace(/\r?\n/g, page.text.includes("\r\n") ? "\r\n" : "\n");
                    await putRepositoryFile(token, file, pageHtml, `${name} approves all changes to ${(draftTitle || entry.title || file).replace(draftPrefix, "")} page`, page.sha);
                }
                if (draftTitle) await renameDraftInSearch(token, file, draftTitle);
            }
            if (Object.keys(queued).length) {
                await updatePendingPages(token, (pages) => {
                    Object.keys(queued).forEach((file) => delete pages[file]);
                }, "Update review queue for all pages");
            }
            return (counts.get(controversy) || 0) + (counts.get(bugs) || 0) + (counts.get(annotations) || 0) + Object.keys(queued).length;
        },
        // Saves a PDF to the repository and returns the commit it was saved in
        async uploadDocument(file, blob, message) {
            const token = readToken();
            if (!token || !readAccount() || !canReviewRole(await checkAccount(token))) {
                throw new Error("Only admins and editors can upload documents.");
            }
            const content = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result).split(",")[1]);
                reader.onerror = () => reject(new Error("That file could not be read."));
                reader.readAsDataURL(blob);
            });
            const path = file.split("/").map(encodeURIComponent).join("/");
            const existing = await githubRequest(token, `contents/${path}?ref=${repository.branch}`, { allowMissing: true });
            const saved = await githubRequest(token, `contents/${path}`, {
                method: "PUT",
                body: { message, content, branch: repository.branch, ...(existing?.sha ? { sha: existing.sha } : {}) }
            });
            return saved.commit.sha;
        },
        // Adds an [UNRESOLVED] note to a page and puts it on the To Do list; returns the note
        async markUnresolved(file, title, reason) {
            const token = readToken();
            if (!token || !readAccount() || !canReviewRole(await checkAccount(token))) {
                throw new Error("Only admins and editors can mark pages as unresolved.");
            }
            const note = `[UNRESOLVED] ${reason}`;
            const page = await getRepositoryFile(token, file);
            if (!page) throw new Error("This page isn't on GitHub yet. Commit it first.");
            const updated = addUnresolvedNote(page.text, note).replace(/\r?\n/g, page.text.includes("\r\n") ? "\r\n" : "\n");
            await putRepositoryFile(token, file, updated, `Add unresolved note to ${title} page`, page.sha);
            const name = readAccount();
            await updateRepositoryJson(token, todoFile, (data) => {
                data.pages = data.pages || [];
                const entry = data.pages.find((item) => item.file === file);
                if (entry) {
                    delete entry.resolved;
                    entry.notes = [...(entry.notes || []), note];
                } else {
                    data.pages.push({ file, title, notes: [note] });
                }
            }, `${name} marks ${title} as unresolved`);
            return note;
        },
        // Takes a page off the To Do list and removes its [UNRESOLVED] notes
        async resolveTodoPage(file, title) {
            const token = readToken();
            if (!token || !readAccount() || !canReviewRole(await checkAccount(token))) {
                throw new Error("Only admins and editors can resolve pages.");
            }
            const page = await getRepositoryFile(token, file);
            if (page) {
                const cleaned = stripUnresolvedNotes(page.text);
                if (cleaned !== page.text) {
                    await putRepositoryFile(token, file, cleaned, `Remove unresolved notes from ${title} page`, page.sha);
                }
            }
            const name = readAccount();
            return updateRepositoryJson(token, todoFile, (data) => {
                const entry = (data.pages || []).find((item) => item.file === file);
                if (!entry || entry.resolved) return false;
                entry.resolved = { by: name, date: new Date().toISOString() };
            }, `${name} resolves page: ${title}`);
        },
        // Admin tools ---------------------------------------------------------------------------
        async readAccounts() {
            return readAccounts(requireAdmin());
        },
        async updateAccounts(change, message) {
            const token = requireAdmin();
            await checkAccount(token);
            if (!isAdminRole(readRole())) {
                throw new Error("Only admins can do that.");
            }
            return updateRepositoryJson(token, accountsFile, change, message);
        },
        // Changing someone's role. Only true admins can make someone an admin or an operator, or take those away,
        // so an operator can't promote themselves or anyone else.
        async setAccountRole(key, role) {
            const token = requireAdmin();
            await checkAccount(token);
            if (!roles.includes(role)) throw new Error("That isn't a role.");
            const accounts = (await readAccounts(token)).accounts || {};
            const was = accounts[key]?.role || "editor";
            if (readRole() !== "admin" && (isAdminRole(role) || isAdminRole(was))) {
                throw new Error("Only admins can appoint or remove admins and operators.");
            }
            const name = accounts[key]?.name || key;
            const wording = { admin: "an admin", operator: "an operator", editor: "an editor", reviewer: "a reviewer" };
            return updateRepositoryJson(token, accountsFile, (data) => {
                if (!data.accounts?.[key]) throw new Error("That account no longer exists.");
                if (data.accounts[key].role === role) return false;
                data.accounts[key].role = role;
            }, `${readAccount()} sets role of ${name} to ${role}`).then((data) => ({ data, said: `${name} is now ${wording[role]}.` }));
        },
        // Channels: private group chats in channels.json. Only members see a channel on the site, and commit
        // messages for channels never say who or what, so nothing shows in Changes. The repository is public,
        // so this hides chats from other people on the wiki rather than keeping them secret from GitHub.
        channelsFile,
        channelMembership,
        // Every channel this account is in, newest activity first. Admins and operators see every channel.
        async readChannels() {
            // The write server knows about messages that aren't committed yet, so it's asked first
            const live = await askWriteServer("/state");
            if (live) {
                serverPresence = live.presence || {};
                return (live.channels || []).filter((channel) => channelMembership(channel))
                    .sort((a, b) => (lastChannelDate(b) || "").localeCompare(lastChannelDate(a) || ""));
            }
            // Signed in, read it straight from GitHub: the published copy of the site can be a minute or two
            // behind, which would hide a channel or message that was just saved
            const token = readToken();
            const data = token
                ? await getRepositoryFile(token, channelsFile).then((file) => JSON.parse(file?.text || "{}"), () => ({})).catch(() => ({}))
                : await fetch(channelsFile, { cache: "no-cache" }).then((response) => response.ok ? response.json() : {}).catch(() => ({}));
            return (data.channels || []).filter((channel) => channelMembership(channel))
                .sort((a, b) => (lastChannelDate(b) || "").localeCompare(lastChannelDate(a) || ""));
        },
        lastChannelDate,
        async createChannel(name, members) {
            const me = readAccount();
            const token = readToken();
            if (!token || !me) throw new Error("Log in first.");
            await checkAccount(token);
            name = String(name || "").trim();
            if (!name) throw new Error("Give the channel a name.");
            if (name.length > 60) throw new Error("Keep the channel name under 60 characters.");
            const id = `channel-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
            const list = [...new Set([accountKey(me), ...members.map(accountKey)])];
            await window.wikiStore.updateJson(channelsFile, (data) => {
                data.channels = data.channels || [];
                data.channels.push({ id, name, by: me, created: new Date().toISOString(), members: list, messages: [], threads: [] });
            }, channelCommit, { needsReview: false, dedupeKey: null });
            return id;
        },
        // change(channel) edits one channel; only its members (or an admin) can
        async updateChannel(id, change) {
            const me = readAccount();
            const token = readToken();
            if (!token || !me) throw new Error("Log in first.");
            await checkAccount(token);
            return window.wikiStore.updateJson(channelsFile, (data) => {
                const channel = (data.channels || []).find((item) => item.id === id);
                if (!channel) throw new Error("That channel no longer exists.");
                if (!channelMembership(channel)) throw new Error("You aren't in that channel.");
                return change(channel, me);
            }, channelCommit, { needsReview: false, dedupeKey: null });
        },
        // quote: { author, text, from } shown above the message. forwarded: where it was copied from.
        async postChannelMessage(id, text, threadId = "", extra = {}) {
            const trimmed = String(text || "").trim();
            if (!trimmed && !extra.quote) throw new Error("Write something first.");
            if (trimmed.length > 4000) throw new Error("That message is too long.");
            const me = readAccount();
            if (!readToken() || !me) throw new Error("Log in first.");
            // The write server holds it with everyone else's and writes them together, so a busy conversation
            // costs one commit a minute instead of one a message
            const message = {
                id: `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
                author: me, text: trimmed, date: new Date().toISOString(),
                ...(extra.quote ? { quote: { author: String(extra.quote.author || ""), text: String(extra.quote.text || "").slice(0, 300), from: String(extra.quote.from || "") } } : {}),
                ...(extra.forwarded ? { forwarded: String(extra.forwarded).slice(0, 80) } : {}),
                ...(extra.image ? { image: extra.image } : {})
            };
            if (await askWriteServer("/op", { op: "message", channelId: id, threadId, message })) return;
            return window.wikiStore.updateChannel(id, (channel, me) => {
                const message = {
                    id: `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, author: me, text: trimmed, date: new Date().toISOString(),
                    ...(extra.quote ? { quote: { author: String(extra.quote.author || ""), text: String(extra.quote.text || "").slice(0, 300), from: String(extra.quote.from || "") } } : {}),
                    ...(extra.forwarded ? { forwarded: String(extra.forwarded).slice(0, 80) } : {}),
                    ...(extra.image ? { image: extra.image } : {})
                };
                if (threadId) {
                    const thread = (channel.threads || []).find((item) => item.id === threadId);
                    if (!thread) throw new Error("That thread no longer exists.");
                    (thread.posts = thread.posts || []).push(message);
                } else {
                    (channel.messages = channel.messages || []).push(message);
                }
            }).then(async (saved) => {
                // Once a channel grows past the limit, its older messages move to the archive
                try {
                    await window.wikiStore.archiveChannel(id);
                } catch {
                    // Archiving can wait for the next message; nothing is lost.
                }
                return saved;
            });
        },
        // The few reactions people can leave on a message
        reactionChoices,
        // Adds your name to that reaction, or takes it off if you already left it
        async toggleChannelReaction(id, messageId, reaction, threadId = "") {
            if (!reactionChoices.some(([key]) => key === reaction)) throw new Error("That isn't one of the reactions.");
            const mine = readAccount();
            if (writeServer() && mine) {
                // Whether this adds or removes is worked out here, from what the channel says now
                const channels = await window.wikiStore.readChannels();
                const channel = channels.find((item) => item.id === id);
                const list = threadId
                    ? (channel?.threads || []).find((thread) => thread.id === threadId)?.posts || []
                    : channel?.messages || [];
                const has = (list.find((item) => item.id === messageId)?.reactions?.[reaction] || []).includes(accountKey(mine));
                if (await askWriteServer("/op", { op: "react", channelId: id, threadId, messageId, reaction, person: accountKey(mine), on: !has })) return;
            }
            return window.wikiStore.updateChannel(id, (channel, me) => {
                const list = threadId
                    ? (channel.threads || []).find((thread) => thread.id === threadId)?.posts || []
                    : channel.messages || [];
                const message = list.find((item) => item.id === messageId);
                if (!message) throw new Error("That message is no longer there.");
                message.reactions = message.reactions || {};
                const people = message.reactions[reaction] || [];
                const key = accountKey(me);
                message.reactions[reaction] = people.includes(key) ? people.filter((person) => person !== key) : [...people, key];
                if (!message.reactions[reaction].length) delete message.reactions[reaction];
                if (!Object.keys(message.reactions).length) delete message.reactions;
            });
        },
        // Copies a message into another channel you're in, saying where it came from
        forwardChannelMessage(toId, message, fromChannelName) {
            return window.wikiStore.postChannelMessage(toId, message.text, "", {
                forwarded: `${message.author} in #${fromChannelName}`,
                ...(message.quote ? { quote: message.quote } : {})
            });
        },
        // Only the person who made the channel adds threads to it
        addChannelThread(id, title) {
            const trimmed = String(title || "").trim();
            if (!trimmed) throw new Error("Give the thread a title.");
            const threadId = `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
            return window.wikiStore.updateChannel(id, (channel, me) => {
                if (accountKey(channel.by) !== accountKey(me)) throw new Error("Only the person who made this channel can add threads.");
                // Guards against a double click making the same thread twice
                if ((channel.threads || []).some((thread) => thread.title.toLowerCase() === trimmed.slice(0, 80).toLowerCase())) {
                    throw new Error(`There's already a thread called "${trimmed.slice(0, 80)}" in this channel.`);
                }
                (channel.threads = channel.threads || []).push({ id: threadId, title: trimmed.slice(0, 80), by: me, date: new Date().toISOString(), posts: [] });
            }).then(() => threadId);
        },
        // The channel's own icon (a letter or emoji) and banner colour, set by whoever made it or an admin
        setChannelLook(id, { icon, banner } = {}) {
            return window.wikiStore.updateChannel(id, (channel, me) => {
                if (accountKey(channel.by) !== accountKey(me) && !isAdminRole(readRole())) throw new Error("Only the person who made this channel, or an admin, can change how it looks.");
                if (icon !== undefined) {
                    const clean = String(icon).trim().slice(0, 4);
                    if (clean) channel.icon = clean;
                    else delete channel.icon;
                }
                if (banner !== undefined) {
                    const clean = String(banner).trim();
                    if (/^#[0-9a-f]{6}$/i.test(clean)) channel.banner = clean;
                    else delete channel.banner;
                }
            });
        },
        // Changing your own words. The message keeps an "edited" time so it can say so.
        editChannelMessage(id, messageId, text, threadId = "") {
            const trimmed = String(text || "").trim();
            if (!trimmed) throw new Error("Write something first.");
            if (trimmed.length > 4000) throw new Error("That message is too long.");
            return window.wikiStore.updateChannel(id, (channel, me) => {
                const list = threadId
                    ? (channel.threads || []).find((thread) => thread.id === threadId)?.posts || []
                    : channel.messages || [];
                const message = list.find((item) => item.id === messageId);
                if (!message) throw new Error("That message is no longer there.");
                if (accountKey(message.author) !== accountKey(me)) throw new Error("You can only change your own messages.");
                if (message.text === trimmed) return false;
                message.text = trimmed;
                message.edited = new Date().toISOString();
            });
        },
        // Deleting a message keeps it too: it moves into the channel's archive, in one commit with channels.json
        async deleteChannelMessage(id, messageId, threadId = "") {
            const token = readToken();
            const me = readAccount();
            if (!token || !me) throw new Error("Log in first.");
            await checkAccount(token);
            const archive = await window.wikiStore.readChannelArchive(id);
            await commitTogether(token, channelCommit, async () => {
                const data = JSON.parse((await getRepositoryFile(token, channelsFile))?.text || "{}");
                const channel = (data.channels || []).find((item) => item.id === id);
                if (!channel) throw new Error("That channel no longer exists.");
                const thread = threadId ? (channel.threads || []).find((item) => item.id === threadId) : null;
                if (threadId && !thread) throw new Error("That thread no longer exists.");
                const list = thread ? thread.posts || [] : channel.messages || [];
                const message = list.find((item) => item.id === messageId);
                if (!message) return [];
                if (accountKey(message.author) !== accountKey(me) && !isAdminRole(readRole())) {
                    throw new Error("You can only delete your own messages.");
                }
                archive.deletedMessages = archive.deletedMessages || [];
                archive.deletedMessages.push({ ...message, thread: threadId || "", deleted: new Date().toISOString(), deletedBy: me });
                const kept = list.filter((item) => item.id !== messageId);
                if (thread) thread.posts = kept;
                else channel.messages = kept;
                return [
                    { path: channelsFile, text: `${JSON.stringify(data, null, 1)}\n` },
                    { path: channelArchivePath(id), text: `${JSON.stringify(archive, null, 1)}\n` }
                ];
            });
        },
        renameChannelThread(id, threadId, title) {
            const trimmed = String(title || "").trim();
            if (!trimmed) throw new Error("Give the thread a title.");
            return window.wikiStore.updateChannel(id, (channel, me) => {
                if (accountKey(channel.by) !== accountKey(me) && !isAdminRole(readRole())) {
                    throw new Error("Only the person who made this channel, or an admin, can rename a thread.");
                }
                const thread = (channel.threads || []).find((item) => item.id === threadId);
                if (!thread) throw new Error("That thread no longer exists.");
                if (thread.title === trimmed.slice(0, 80)) return false;
                thread.title = trimmed.slice(0, 80);
            });
        },
        // Deleting a thread keeps it: the whole thing, posts and all, moves into the channel's archive file
        // under deletedThreads, in one commit with channels.json. restoreChannelThread puts it back.
        async deleteChannelThread(id, threadId) {
            const token = readToken();
            const me = readAccount();
            if (!token || !me) throw new Error("Log in first.");
            await checkAccount(token);
            const archive = await window.wikiStore.readChannelArchive(id);
            await commitTogether(token, channelCommit, async () => {
                const data = JSON.parse((await getRepositoryFile(token, channelsFile))?.text || "{}");
                const channel = (data.channels || []).find((item) => item.id === id);
                if (!channel) throw new Error("That channel no longer exists.");
                if (accountKey(channel.by) !== accountKey(me) && !isAdminRole(readRole())) {
                    throw new Error("Only the person who made this channel, or an admin, can delete a thread.");
                }
                const thread = (channel.threads || []).find((item) => item.id === threadId);
                if (!thread) return [];
                archive.deletedThreads = archive.deletedThreads || [];
                archive.deletedThreads.push({
                    ...thread,
                    // Older posts of this thread were already in the archive; they travel with it
                    posts: [...(archive.threads?.[threadId] || []), ...(thread.posts || [])],
                    deleted: new Date().toISOString(),
                    deletedBy: me
                });
                if (archive.threads) delete archive.threads[threadId];
                channel.threads = (channel.threads || []).filter((item) => item.id !== threadId);
                return [
                    { path: channelsFile, text: `${JSON.stringify(data, null, 1)}\n` },
                    { path: channelArchivePath(id), text: `${JSON.stringify(archive, null, 1)}\n` }
                ];
            });
        },
        async restoreChannelThread(id, threadId) {
            const token = readToken();
            const me = readAccount();
            if (!token || !me) throw new Error("Log in first.");
            await checkAccount(token);
            const archive = await window.wikiStore.readChannelArchive(id);
            await commitTogether(token, channelCommit, async () => {
                const data = JSON.parse((await getRepositoryFile(token, channelsFile))?.text || "{}");
                const channel = (data.channels || []).find((item) => item.id === id);
                if (!channel) throw new Error("That channel no longer exists.");
                if (accountKey(channel.by) !== accountKey(me) && !isAdminRole(readRole())) {
                    throw new Error("Only the person who made this channel, or an admin, can bring a thread back.");
                }
                const kept = (archive.deletedThreads || []).find((item) => item.id === threadId);
                if (!kept) return [];
                archive.deletedThreads = archive.deletedThreads.filter((item) => item.id !== threadId);
                const { deleted, deletedBy, ...thread } = kept;
                (channel.threads = channel.threads || []).push(thread);
                return [
                    { path: channelsFile, text: `${JSON.stringify(data, null, 1)}\n` },
                    { path: channelArchivePath(id), text: `${JSON.stringify(archive, null, 1)}\n` }
                ];
            });
        },
        setChannelMembers(id, members) {
            return window.wikiStore.updateChannel(id, (channel, me) => {
                if (accountKey(channel.by) !== accountKey(me) && !isAdminRole(readRole())) throw new Error("Only the person who made this channel can change who's in it.");
                channel.members = [...new Set([accountKey(channel.by), ...members.map(accountKey)])];
            });
        },
        leaveChannel(id) {
            return window.wikiStore.updateChannel(id, (channel, me) => {
                if (accountKey(channel.by) === accountKey(me)) throw new Error("The person who made a channel can't leave it. Delete it instead.");
                channel.members = (channel.members || []).filter((member) => member !== accountKey(me));
            });
        },
        deleteChannel(id) {
            const me = readAccount();
            const token = readToken();
            if (!token || !me) throw new Error("Log in first.");
            return window.wikiStore.updateJson(channelsFile, (data) => {
                const channel = (data.channels || []).find((item) => item.id === id);
                if (!channel) return false;
                if (accountKey(channel.by) !== accountKey(me) && !isAdminRole(readRole())) throw new Error("Only the person who made this channel can delete it.");
                data.channels = data.channels.filter((item) => item.id !== id);
            }, channelCommit, { needsReview: false, dedupeKey: null });
        },
        // Who's typing and who has read what, in a small file of its own so it never rewrites the messages.
        // Kept cheap on purpose: typing is written once per burst and expires by itself, and reading a channel
        // is written once per visit, so a conversation costs a handful of saves rather than one per keystroke.
        channelPresenceFile,
        typingWindow,
        // Where the pages should read typing and read marks from
        writeServerPresence: () => serverPresence,
        usingWriteServer: () => Boolean(writeServer()),
        // Looks again in case it was set up while this page was open
        refreshWriteServer: () => loadWriteServer(),
        // typing: true while you're writing. read: the time of the newest message you've seen.
        // Returns true if anything was actually saved.
        async markChannelPresence(id, { typing = false, read = "" } = {}) {
            const me = readAccount();
            if (!readToken() || !me) return false;
            const key = accountKey(me);
            const now = Date.now();
            const mark = channelPresenceSent.get(id) || {};
            // The write server keeps typing and read marks to itself: they never become commits
            if (writeServer()) {
                if (!typing && !read) return false;
                return Boolean(await askWriteServer("/presence", { channelId: id, person: key, name: me, typing, read }));
            }
            const sayTyping = typing && now - (mark.typing || 0) > typingWindow - 5000;
            // The newest read time is kept and saved by the next one that gets through, so receipts catch up
            const sayRead = Boolean(read) && read > (mark.read || "") && now - (mark.readAt || 0) > readWindow;
            if (!sayTyping && !sayRead) return false;
            channelPresenceSent.set(id, {
                typing: sayTyping ? now : mark.typing,
                read: sayRead ? read : mark.read,
                readAt: sayRead ? now : mark.readAt
            });
            try {
                await window.wikiStore.updateJson(channelPresenceFile, (data) => {
                    data.channels = data.channels || {};
                    const people = data.channels[id] = data.channels[id] || {};
                    const was = people[key] || {};
                    const entry = { name: me, ...was };
                    if (sayTyping) entry.typing = new Date(now).toISOString();
                    if (sayRead) entry.read = read;
                    people[key] = entry;
                    // Typing marks that have run out are dropped whenever this file is saved
                    for (const [channelId, list] of Object.entries(data.channels)) {
                        for (const [person, item] of Object.entries(list)) {
                            if (item.typing && Date.now() - Date.parse(item.typing) > typingWindow) delete item.typing;
                            if (!item.typing && !item.read) delete list[person];
                        }
                        if (!Object.keys(list).length) delete data.channels[channelId];
                    }
                }, "Update channel activity", { needsReview: false, dedupeKey: null });
                return true;
            } catch {
                // Typing and read marks are a courtesy; chatting carries on without them.
                return false;
            }
        },
        // Old messages move out of channels.json into a file of their own per channel, so the file every page
        // loads stays small and chatting doesn't get slower as a channel fills up. They're still there to read:
        // readChannelArchive fetches them when someone asks for older messages.
        channelArchivePath,
        liveMessages,
        async readChannelArchive(id) {
            const token = readToken();
            const path = channelArchivePath(id);
            const file = token
                ? await getRepositoryFile(token, path).catch(() => null)
                : await fetch(path, { cache: "no-cache" }).then((response) => response.ok ? response.text() : null).then((text) => text && { text }).catch(() => null);
            if (!file) return { messages: [], threads: {}, deletedThreads: [], deletedMessages: [] };
            try {
                const data = JSON.parse(file.text);
                return { messages: data.messages || [], threads: data.threads || {}, deletedThreads: data.deletedThreads || [], deletedMessages: data.deletedMessages || [] };
            } catch {
                return { messages: [], threads: {}, deletedThreads: [], deletedMessages: [] };
            }
        },
        // Moves everything past the newest liveMessages into the archive, in one commit with channels.json.
        // Only runs when a channel has grown past the limit, so it's a rare extra save.
        async archiveChannel(id) {
            const token = readToken();
            if (!token || !readAccount()) return false;
            const current = JSON.parse((await getRepositoryFile(token, channelsFile))?.text || "{}");
            const channel = (current.channels || []).find((item) => item.id === id);
            if (!channel) return false;
            const over = (list) => (list || []).length > liveMessages + 25;
            if (!over(channel.messages) && !(channel.threads || []).some((thread) => over(thread.posts))) return false;
            const archive = await window.wikiStore.readChannelArchive(id);
            await commitTogether(token, "Update channels", async () => {
                const data = JSON.parse((await getRepositoryFile(token, channelsFile))?.text || "{}");
                const live = (data.channels || []).find((item) => item.id === id);
                if (!live) return [];
                if (over(live.messages)) {
                    archive.messages = [...archive.messages, ...live.messages.slice(0, -liveMessages)];
                    live.messages = live.messages.slice(-liveMessages);
                }
                for (const thread of live.threads || []) {
                    if (!over(thread.posts)) continue;
                    archive.threads[thread.id] = [...(archive.threads[thread.id] || []), ...thread.posts.slice(0, -liveMessages)];
                    thread.posts = thread.posts.slice(-liveMessages);
                }
                return [
                    { path: channelsFile, text: `${JSON.stringify(data, null, 1)}\n` },
                    { path: channelArchivePath(id), text: `${JSON.stringify(archive, null, 1)}\n` }
                ];
            });
            return true;
        },
        // Pages with edits saved in this browser that aren't committed yet
        uncommittedEdits() {
            const prefix = `strawberry-wiki-draft:${deploymentPath}`;
            const drafts = [];
            try {
                for (let index = 0; index < localStorage.length; index++) {
                    const key = localStorage.key(index);
                    if (!key?.startsWith(prefix)) continue;
                    const file = key.slice(prefix.length) || "index.html";
                    if (file === "new-page.html" || file.includes("/")) continue;
                    let draft = {};
                    try {
                        draft = JSON.parse(localStorage.getItem(key)) || {};
                    } catch {
                        // An unreadable draft still gets listed by its file name.
                    }
                    const heading = typeof draft.html === "string" ? new DOMParser().parseFromString(draft.html, "text/html").querySelector("h1")?.textContent.trim() : "";
                    const local = readLocalPages().find((page) => page.file === file && !page.published);
                    drafts.push({ file, title: heading || local?.title || file, href: local ? local.href || getDraftPageHref(file, local.title) : file, saved: draft.saved || "", isNew: Boolean(local) });
                }
            } catch {
                // Storage blocked: nothing to list.
            }
            return drafts.sort((a, b) => (b.saved || "").localeCompare(a.saved || ""));
        },
        // Numbers for the admin panel's Site health box. Each part may come back missing if GitHub can't be asked.
        async siteHealth() {
            const token = requireAdmin();
            const api = `https://api.github.com/repos/${repository.owner}/${repository.name}`;
            const ask = (url, withToken = true) => fetch(url, {
                cache: "no-store",
                headers: { Accept: "application/vnd.github+json", ...(withToken ? { Authorization: `Bearer ${token}` } : {}) }
            }).then((response) => response.ok ? response.json() : null).catch(() => null);
            const since = (ms) => new Date(Date.now() - ms).toISOString();
            const [hour, day, limits, repo, runs] = await Promise.all([
                ask(`${api}/commits?sha=${repository.branch}&per_page=100&since=${since(3600000)}`),
                ask(`${api}/commits?sha=${repository.branch}&per_page=100&since=${since(864e5)}`),
                // Asking for the rate limit doesn't use any of it
                ask("https://api.github.com/rate_limit"),
                ask(api),
                // Deploy runs are public; the wiki's token may not be allowed to read them
                ask(`${api}/actions/runs?per_page=20`, false)
            ]);
            return {
                commitsLastHour: Array.isArray(hour) ? hour.length : null,
                commitsLastDay: Array.isArray(day) ? day.length : null,
                rate: limits?.resources?.core || null,
                sizeMB: typeof repo?.size === "number" ? Math.round(repo.size / 1024) : null,
                deploys: runs?.workflow_runs?.map((run) => ({ status: run.status, conclusion: run.conclusion, date: run.created_at, name: run.name, url: run.html_url })) || null
            };
        },
        // Assets: files kept on the repository's separate "assets" branch. They're never part of the published site
        // (so an uploaded .html or .svg can't run on the wiki's own address and reach saved logins), and uploading
        // doesn't start a site update.
        // Pictures pasted into a channel. They go on the assets branch, like the Assets page's files:
        // that branch isn't published, so a picture costs no site build, and channels.json stays small
        // because the message holds a link rather than the picture itself.
        async uploadChannelImage(channelId, file) {
            const token = readToken();
            const me = readAccount();
            if (!token || !me) throw new Error("Log in first.");
            if (!/^image\//.test(file.type)) throw new Error("That isn't a picture.");
            if (file.size > 8 * 1024 * 1024) throw new Error("That picture is over 8 MB. Shrink it and try again.");
            await ensureAssetsBranch(token, me);
            const extension = ({ "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp" })[file.type]
                || (file.name || "").split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
            // A name nothing else can take, so a picture is never overwritten and can be cached for ever
            const name = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
            const path = `channel-pictures/${String(channelId).replace(/[^A-Za-z0-9-]/g, "")}/${name}`;
            const content = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
                reader.onerror = () => reject(new Error("That picture could not be read."));
                reader.readAsDataURL(file);
            });
            const saved = await githubRequest(token, `contents/${path.split("/").map(encodeURIComponent).join("/")}`, {
                method: "PUT",
                body: { message: `${me} adds a picture to a channel`, content, branch: assetsBranch }
            });
            // Pinned to the commit, so the address never changes under a cache
            return {
                url: `https://cdn.jsdelivr.net/gh/${repository.owner}/${repository.name}@${saved.commit.sha}/${path.split("/").map(encodeURIComponent).join("/")}`,
                name: String(file.name || "picture").slice(0, 80),
                type: file.type
            };
        },
        // openAssets() is the ordinary way in: you're already past the wiki's own password, so asking for
        // it a second time only made sharing a file slower. unlockAssets(password) is still here for a
        // visit that has no token of its own to use.
        openAssets() {
            const token = readToken();
            if (!token) throw new Error("Open the wiki first.");
            return window.wikiStore.assetsSession(token, readAccount() || "Someone with the wiki password");
        },
        async unlockAssets(password) {
            const { token, kind } = await unlockEither(password);
            return window.wikiStore.assetsSession(token,
                readToken() && readAccount() ? readAccount() : kind === "review" ? "Someone with the review password" : "Someone with the wiki password",
                kind);
        },
        async assetsSession(token, who, kind = "wiki") {
            const branch = assetsBranch;
            const segment = /^[A-Za-z0-9][A-Za-z0-9 ._()+-]{0,99}$/;
            const cleanPath = (path) => {
                const parts = String(path || "").split("/").filter(Boolean);
                if (parts.some((part) => !segment.test(part) || part === "..")) throw new Error("Names can use letters, numbers, spaces and . _ - ( ) +, and can't start with a dot.");
                return parts.join("/");
            };
            const contentsPath = (path) => `contents/${path.split("/").map(encodeURIComponent).join("/")}`;
            const toBase64 = (blob) => new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
                reader.onerror = () => reject(new Error("That file could not be read."));
                reader.readAsDataURL(blob);
            });

            await ensureAssetsBranch(token, who);

            return {
                kind,
                who,
                // Folders first, then files, by name; the README and folder placeholders are left out
                async list(folder = "") {
                    const path = cleanPath(folder);
                    const items = await githubRequest(token, `${path ? contentsPath(path) : "contents"}?ref=${branch}`, { allowMissing: true });
                    if (!items) return null;
                    return (Array.isArray(items) ? items : [items])
                        .filter((item) => item.name !== ".keep" && !(path === "" && item.name === "README.md"))
                        .map((item) => ({ name: item.name, path: item.path, type: item.type === "dir" ? "folder" : "file", size: item.size, sha: item.sha }))
                        .sort((a, b) => (a.type === b.type ? 0 : a.type === "folder" ? -1 : 1) || a.name.localeCompare(b.name, undefined, { numeric: true }));
                },
                // Git has no empty folders, so a new folder holds an empty .keep file
                async createFolder(folder, name) {
                    const path = cleanPath(`${folder}/${name}`);
                    const existing = await githubRequest(token, `${contentsPath(path)}?ref=${branch}`, { allowMissing: true });
                    if (existing) throw new Error(`There's already something called "${name}" here.`);
                    await githubRequest(token, contentsPath(`${path}/.keep`), {
                        method: "PUT",
                        body: { message: `${who} creates the assets folder ${path}`, content: "", branch }
                    });
                },
                // replace: overwrite a file of the same name
                async upload(folder, file, replace = false) {
                    if (file.size > 25 * 1024 * 1024) throw new Error(`${file.name} is over 25 MB, the most GitHub accepts this way.`);
                    const path = cleanPath(`${folder}/${file.name}`);
                    const existing = await githubRequest(token, `${contentsPath(path)}?ref=${branch}`, { allowMissing: true });
                    if (existing && (Array.isArray(existing) || existing.type !== "file")) throw new Error(`There's a folder called "${file.name}" here.`);
                    if (existing && !replace) return { exists: true };
                    await githubRequest(token, contentsPath(path), {
                        method: "PUT",
                        body: { message: `${who} ${existing ? "replaces" : "uploads"} ${path} ${existing ? "in" : "to"} assets`, content: await toBase64(file), branch, ...(existing ? { sha: existing.sha } : {}) }
                    });
                    return { exists: false };
                },
                // The file's bytes, read through the API so a file uploaded a moment ago is already there
                async download(path) {
                    const response = await fetch(`https://api.github.com/repos/${repository.owner}/${repository.name}/${contentsPath(cleanPath(path))}?ref=${branch}`, {
                        cache: "no-store",
                        headers: { Accept: "application/vnd.github.raw", Authorization: `Bearer ${token}`, "X-GitHub-Api-Version": "2022-11-28" }
                    });
                    if (!response.ok) throw new GitHubError(response.status, "");
                    return response.blob();
                },
                async remove(item) {
                    if (kind !== "wiki") throw new Error("Deleting needs the wiki password, not the review password.");
                    if (item.type === "folder") {
                        const inside = await this.list(item.path);
                        if (inside?.length) throw new Error("Only empty folders can be deleted. Delete what's inside first.");
                        const keep = await githubRequest(token, `${contentsPath(`${item.path}/.keep`)}?ref=${branch}`, { allowMissing: true });
                        if (!keep) return;
                        await githubRequest(token, contentsPath(`${item.path}/.keep`), {
                            method: "DELETE",
                            body: { message: `${who} deletes the assets folder ${item.path}`, sha: keep.sha, branch }
                        });
                        return;
                    }
                    await githubRequest(token, contentsPath(item.path), {
                        method: "DELETE",
                        body: { message: `${who} deletes ${item.path} from assets`, sha: item.sha, branch }
                    });
                }
            };
        },
        // Commits every ComScript Tutorial page with edits saved in this browser, in one commit.
        // entries: [{ file, title, section, isNew }]. New steps join tutorial.json in the same commit.
        async commitTutorialDrafts(entries) {
            const token = readToken();
            const name = readAccount();
            if (!token || !name) throw new Error("Log in first.");
            if (!canReviewRole(await checkAccount(token))) throw new Error("Only admins and editors can commit the whole tutorial at once. Commit each page instead.");
            const draftKey = (file) => `strawberry-wiki-draft:${deploymentPath}${file}`;
            const readDraft = (file) => {
                try {
                    const draft = JSON.parse(localStorage.getItem(draftKey(file)) || "null");
                    return typeof draft?.html === "string" ? draft.html : null;
                } catch {
                    return null;
                }
            };
            const ready = entries.filter((entry) => /^tutorial-[a-z0-9-]+\.html$/.test(entry.file) && readDraft(entry.file) !== null);
            if (!ready.length) throw new Error("There are no saved tutorial edits to commit.");
            const titles = ready.map((entry) => entry.title).join(", ");
            const message = `${name} updates ComScript Tutorial pages: ${titles}\n\nEdited-by: ${name}`;
            const blankPage = await fetch("new-page.html", { cache: "no-cache" }).then((response) => response.text());
            await commitTogether(token, message, async () => {
                const files = [];
                for (const entry of ready) {
                    const existing = await getRepositoryFile(token, entry.file);
                    if (entry.isNew && existing) throw new Error(`${entry.file} already exists on GitHub. Open that step and edit it there instead.`);
                    const html = pageHtmlFromDraft(existing ? existing.text : blankPage, readDraft(entry.file));
                    files.push({ path: entry.file, text: html.replace(/\r?\n/g, !existing || existing.text.includes("\r\n") ? "\r\n" : "\n") });
                }
                const added = ready.filter((entry) => entry.isNew);
                if (added.length) {
                    // In reading order, so each new step's "after" is already in place
                    files.push(await jsonChange(token, "tutorial.json", (data) => {
                        let changed = false;
                        for (const entry of added) {
                            if (placeTutorialStep(data, entry.file, entry.title, entry)) changed = true;
                        }
                        return changed ? undefined : false;
                    }));
                }
                // Your "editing" notes for these pages go in the same commit
                files.push(await jsonChange(token, "editing.json", (data) => {
                    const key = accountKey(name);
                    let changed = false;
                    for (const entry of ready) {
                        const people = data.pages?.[entry.file];
                        if (!people?.[key]) continue;
                        delete people[key];
                        if (!Object.keys(people).length) delete data.pages[entry.file];
                        changed = true;
                    }
                    return changed ? undefined : false;
                }));
                return files;
            });
            for (const entry of ready) {
                try {
                    localStorage.removeItem(draftKey(entry.file));
                } catch {
                    // The draft just stays in this browser.
                }
                if (entry.isNew) saveLocalPage({ title: entry.title, file: entry.file, href: entry.file, keywords: "", published: true });
            }
            return ready.map((entry) => entry.file);
        },
        // Moderation: bans.json holds
        //   bans:     account key → the active ban or restraining order { type, name, until, title, message, style, icon, showEnd, showBy, by, date }
        //   warnings: account key → recent warnings, each shown once
        //   record:   account key → every warning, ban and order ever given, with the admin's note, kept after they end
        banStyles,
        banDefaults,
        restraintDefaults,
        warningDefaults,
        banBox,
        async readBans() {
            const data = JSON.parse((await getRepositoryFile(requireAdmin(), bansFile))?.text || "{}");
            return { bans: data.bans || {}, warnings: data.warnings || {}, record: data.record || {} };
        },
        // change(bans, data) edits the moderation data; returns { bans, warnings, record } as saved
        async updateBans(change, message) {
            const token = requireAdmin();
            await checkAccount(token);
            if (!isAdminRole(readRole())) {
                throw new Error("Only admins can do that.");
            }
            const data = await updateRepositoryJson(token, bansFile, (data) => {
                data.bans = data.bans || {};
                data.warnings = data.warnings || {};
                data.record = data.record || {};
                // Bans that have ended and old warnings are tidied away whenever the file is saved; the record keeps them
                for (const [key, ban] of Object.entries(data.bans)) {
                    if (!activeBan(ban)) delete data.bans[key];
                }
                for (const [key, list] of Object.entries(data.warnings)) {
                    data.warnings[key] = list.filter((warning) => Date.now() - Date.parse(warning.date) < warningDays * 864e5);
                    if (!data.warnings[key].length) delete data.warnings[key];
                }
                return change(data.bans, data);
            }, message);
            return { bans: data.bans || {}, warnings: data.warnings || {}, record: data.record || {} };
        },
        appealsFile: "appeals.json",
        // One appeal per ban or order, from the account it's on
        sendAppeal(entry, text) {
            const name = readAccount();
            const what = isRestraint(entry) ? "restraining order" : "ban";
            return window.wikiStore.updateJson("appeals.json", (data) => {
                data.appeals = data.appeals || [];
                if (data.appeals.some((appeal) => appeal.key === entry.key && appeal.banDate === entry.date)) return false;
                data.appeals.push({
                    id: `appeal-${Date.now().toString(36)}`,
                    key: entry.key,
                    name,
                    type: isRestraint(entry) ? "restrain" : "ban",
                    banDate: entry.date || "",
                    until: entry.until,
                    message: text,
                    date: new Date().toISOString()
                });
            }, `${name} appeals their ${what}`, { needsReview: false });
        },
        hasReviewPassword: async () => Boolean(await loadReviewToken()),
        // The write server's address and key, for the Admin panel. The key is locked with the wiki password,
        // the same way the GitHub token is, so it isn't sitting in the repository in the open.
        async readWriteServer() {
            writeServerSettings = null;
            const settings = await loadWriteServer();
            return { url: settings.url || "", hasKey: Boolean(settings.key), inUse: Boolean(writeServer()) };
        },
        async setWriteServer(url, key, wikiPassword) {
            const token = requireAdmin();
            await checkAccount(token);
            const clean = String(url || "").trim().replace(/\/$/, "");
            if (clean && !/^https:\/\/[^\s]+$/.test(clean)) throw new Error("The address should start with https://");
            const already = (await loadWriteServer()).key;
            if (clean && !key && !already) throw new Error("Put in the key you gave the server as WIKI_KEY.");
            // Checked before saving, so a wrong password can't lock everyone out of the server
            if (clean) await unlockEither(wikiPassword);
            // Leaving the key box empty keeps the key that's already saved
            const plainKey = key ? String(key) : already ? await decryptToken(already, wikiPassword) : "";
            const settings = clean ? { url: clean, key: key ? await encryptToken(plainKey, wikiPassword) : already } : {};
            const existing = await getRepositoryFile(token, writeServerFile);
            await putRepositoryFile(token, writeServerFile, `${JSON.stringify(settings, null, 1)}\n`,
                clean ? `${readAccount()} sets up the write server` : `${readAccount()} turns off the write server`, existing?.sha);
            // Held on to rather than read back: the published copy of the site is a minute or two behind,
            // so reading it here would find the settings as they were before this save
            writeServerSettings = clean ? settings : {};
            writeServerLookedAt = Date.now();
            if (clean) {
                try {
                    localStorage.setItem(writeKeyStorageKey, plainKey);
                } catch {
                    // Without storage this browser keeps writing to GitHub itself.
                }
            } else {
                for (const storage of [sessionStorage, localStorage]) {
                    try {
                        storage.removeItem(writeKeyStorageKey);
                    } catch {
                        // Nothing stored.
                    }
                }
            }
        },
        // Saves a copy of the GitHub token locked with the review password, so reviewers can register and log in
        async setReviewPassword(password) {
            const token = requireAdmin();
            await checkAccount(token);
            if (password.length < 8) {
                throw new Error("Use at least 8 characters for the review password.");
            }
            const encrypted = await encryptToken(token, password);
            const existing = await getRepositoryFile(token, reviewTokenFile);
            await putRepositoryFile(token, reviewTokenFile, `${JSON.stringify(encrypted, null, 2)}\n`, `${readAccount()} sets the review password`, existing?.sha);
        },
        // Locks the shared GitHub token with a new wiki password (the one admins and editors log in with). The current
        // password has to be right, so a browser left signed in can't be used to lock everyone else out.
        async changeWikiPassword(current, password) {
            const token = requireAdmin();
            await checkAccount(token);
            if (password.length < 12) {
                throw new Error("Use at least 12 characters for the wiki password.");
            }
            const stored = await loadSharedToken();
            if (!stored) {
                throw new Error("No wiki password is set up yet. Use Commit to GitHub → Set up a wiki password first.");
            }
            const shared = await decryptToken(stored, current);
            const encrypted = await encryptToken(shared, password);
            const existing = await getRepositoryFile(token, sharedTokenFile);
            await putRepositoryFile(token, sharedTokenFile, `${JSON.stringify(encrypted, null, 2)}\n`, `${readAccount()} changes the wiki password`, existing?.sha);
        },

        // Password recovery
        emailReady: async () => Boolean(await loadEmailConfig()),
        readEmailConfig: loadEmailConfig,
        async setEmailConfig(config) {
            const token = requireAdmin();
            await checkAccount(token);
            const clean = Object.fromEntries(["serviceId", "templateId", "publicKey"].map((key) => [key, String(config[key] || "").trim()]));
            if (Object.values(clean).some((value) => !/^[\w-]{3,64}$/.test(value))) {
                throw new Error("Fill in the service ID, template ID and public key exactly as EmailJS shows them.");
            }
            const existing = await getRepositoryFile(token, emailConfigFile);
            await putRepositoryFile(token, emailConfigFile, `${JSON.stringify(clean, null, 2)}\n`, `${readAccount()} sets up email for password recovery`, existing?.sha);
        },
        // Whether the signed-in account has a confirmed email address (checked once per tab)
        async hasConfirmedEmail() {
            const name = readAccount();
            const token = readToken();
            if (!token || !name) return false;
            try {
                const saved = sessionStorage.getItem(emailStateKey);
                if (saved?.startsWith(`${accountKey(name)}:`)) return saved.endsWith(":yes");
            } catch {
                // Check the accounts file instead.
            }
            const account = (await readAccounts(token)).accounts?.[accountKey(name)];
            const confirmed = Boolean(account?.emailConfirmed);
            rememberEmailState(name, confirmed);
            return confirmed;
        },
        async startEmailConfirm(email) {
            const token = readToken();
            const name = readAccount();
            if (!token || !name) {
                throw new Error("Log in first.");
            }
            email = email.trim();
            if (!validEmail(email)) {
                throw new Error("That doesn't look like an email address.");
            }
            const code = await sendCode(email, name, "confirm your email address");
            pendingCode = { kind: "confirm", code, email, expires: Date.now() + 15 * 60 * 1000, tries: 0 };
        },
        async finishEmailConfirm(code) {
            const token = readToken();
            const name = readAccount();
            const { email } = checkCode("confirm", code);
            const locked = await lockEmail(token, email);
            await updateRepositoryJson(token, accountsFile, (data) => {
                const account = data.accounts?.[accountKey(name)];
                if (!account) {
                    throw new Error("Your account no longer exists. Log in again.");
                }
                account.email = locked;
                account.emailConfirmed = new Date().toISOString();
            }, `${name} confirms an email address`);
            rememberEmailState(name, true);
        },
        // Forgot your personal password: a code goes to the account's confirmed email address
        async startPasswordReset(name, password) {
            const { token, kind } = await unlockEither(password);
            const account = (await readAccounts(token)).accounts?.[accountKey(name)];
            if (!account) {
                throw new Error(`There's no account named "${name}".`);
            }
            if (kind === "review" && (account.role || "editor") !== "reviewer") {
                throw new Error("Admins and editors use the wiki password, not the review password.");
            }
            if (!account.email || !account.emailConfirmed) {
                throw new Error(`${account.name} has no confirmed email address. Use "Ask an admin" instead.`);
            }
            const email = await unlockEmail(token, account.email);
            const code = await sendCode(email, account.name, "reset your personal password");
            pendingCode = { kind: "reset", code, name: account.name, token, expires: Date.now() + 15 * 60 * 1000, tries: 0 };
            return maskEmail(email);
        },
        async finishPasswordReset(code, personalPassword, remember = false) {
            requirePersonalPassword(personalPassword);
            const { name, token } = checkCode("reset", code);
            const account = await setPersonalPassword(token, name, personalPassword, `Reset personal password: ${name}`);
            const blocked = blockedMessage(account);
            if (blocked) {
                throw new Error(`Your new password is saved, but ${blocked}`);
            }
            const role = account.role || "editor";
            rememberSignIn(token, account.name, role, remember);
            return { name: account.name, role };
        },
        // Forgot your personal password without an email address: an admin sets a temporary one
        async requestPasswordReset(name, password) {
            const { token } = await unlockEither(password);
            const found = (await readAccounts(token)).accounts?.[accountKey(name)]?.name;
            if (!found) {
                throw new Error(`There's no account named "${name}".`);
            }
            await updateRepositoryJson(token, accountsFile, (data) => {
                const account = data.accounts?.[accountKey(name)];
                if (!account) {
                    throw new Error(`There's no account named "${name}".`);
                }
                if (account.resetRequested) return false;
                account.resetRequested = new Date().toISOString();
            }, `${found} asks an admin to reset their password`);
            return found;
        },
        async setTemporaryPassword(name, password) {
            const token = requireAdmin();
            await checkAccount(token);
            requirePersonalPassword(password);
            await setPersonalPassword(token, name, password, `${readAccount()} resets the password of: ${name}`, { mustChange: true });
        },
        // current is checked when given, so a browser left signed in can't be used to take over the account
        async changePersonalPassword(password, current) {
            const token = readToken();
            const name = readAccount();
            if (!token || !name) {
                throw new Error("Log in first.");
            }
            requirePersonalPassword(password);
            if (current !== undefined) {
                const account = (await readAccounts(token)).accounts?.[accountKey(name)];
                if (!account) {
                    throw new Error("Your account no longer exists. Log in again.");
                }
                const salt = Uint8Array.from(atob(account.salt), (character) => character.charCodeAt(0));
                if (await hashPersonalPassword(current, salt, account.iterations || accountIterations) !== account.hash) {
                    throw new Error("Your current personal password isn't right.");
                }
            }
            await setPersonalPassword(token, name, password, `${name} changes their personal password`);
        },

        // Profiles ------------------------------------------------------------------------------
        profilesFile,
        accountKey,
        readLook,
        // People whose @s no longer ping you. Blocking is personal and one-way: you still see everything
        // they write in the channel, their pings just stop reaching you. Kept with your other settings,
        // so a block made on one device holds on the rest.
        pingBlocks: () => readLook().pingBlocks || [],
        isPingBlocked: (name) => (readLook().pingBlocks || []).includes(accountKey(name)),
        setPingBlocked(name, blocked) {
            const who = accountKey(name);
            const rest = (readLook().pingBlocks || []).filter((item) => item !== who);
            return window.wikiStore.setLook({ pingBlocks: blocked ? [...rest, who] : rest });
        },
        // Applies on this device now and saves to the profile, so other devices pick it up
        // reset clears every setting back to how the wiki starts out
        async setLook(change, { reset = false } = {}) {
            saveLook({ ...(reset ? {} : readLook()), ...change, updated: new Date().toISOString() });
            if (!readToken() || !readAccount()) return;
            // Changes made while a save is on its way go in one more save afterwards, with every setting as it is then
            lookSaveAgain = Boolean(lookSaving);
            lookSaving = lookSaving || (async () => {
                do {
                    lookSaveAgain = false;
                    await window.wikiStore.updateProfile((profile) => {
                        profile.settings = readLook();
                    }, `${readAccount()} changes their settings`);
                } while (lookSaveAgain);
            })().finally(() => {
                lookSaving = null;
            });
            return lookSaving;
        },
        // change(profile, data) edits the signed-in person's own profile; returning false saves nothing
        updateProfile(change, message) {
            const name = readAccount();
            return window.wikiStore.updateJson(profilesFile, (data) => {
                data.profiles = data.profiles || {};
                const profile = data.profiles[accountKey(name)] || { name };
                const result = change(profile, data);
                if (result === false) return false;
                profile.name = name;
                profile.updated = new Date().toISOString();
                data.profiles[accountKey(name)] = profile;
            }, message, { needsReview: false });
        },
        follow(name, following = true) {
            const me = readAccount();
            if (accountKey(name) === accountKey(me)) {
                throw new Error("You can't follow yourself.");
            }
            return window.wikiStore.updateProfile((profile) => {
                const list = (profile.following || []).filter((key) => key !== accountKey(name));
                if (following === (profile.following || []).includes(accountKey(name))) return false;
                profile.following = following ? [...list, accountKey(name)] : list;
            }, `${me} ${following ? "follows" : "unfollows"} ${name}`);
        },
        // Shrinks a picture and saves it under profile-images/, returning its path
        uploadProfileImage(file) {
            return window.wikiStore.uploadImage(file, "profile-images", (name) => `${name} adds a profile picture`);
        },
        // Shrinks a picture (at most 1200 pixels across, WebP) and saves it in folder/, returning { path, blob }.
        // message(name) is the commit message.
        async uploadImage(file, folder, message) {
            const token = readToken();
            const name = readAccount();
            if (!token || !name) {
                throw new Error("Log in first.");
            }
            await checkAccount(token);
            if (!/^image\/(png|jpeg|gif|webp)$/.test(file.type)) {
                throw new Error("Use a PNG, JPEG, GIF or WebP picture.");
            }
            let blob = file;
            let extension = file.type.split("/")[1].replace("jpeg", "jpg");
            if (file.type !== "image/gif") {
                const bitmap = await createImageBitmap(file);
                const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
                const canvas = document.createElement("canvas");
                canvas.width = Math.round(bitmap.width * scale);
                canvas.height = Math.round(bitmap.height * scale);
                canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
                blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", 0.85));
                if (!blob) throw new Error("That picture could not be converted. Try a PNG or JPEG.");
                extension = "webp";
            }
            if (blob.size > 2 * 1024 * 1024) {
                throw new Error("That picture is too big. Use one under 2 MB.");
            }
            const content = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result).split(",")[1]);
                reader.onerror = () => reject(new Error("That picture could not be read."));
                reader.readAsDataURL(blob);
            });
            const path = `${folder}/${accountKey(name).replace(/[^a-z0-9]+/g, "-")}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${extension}`;
            await githubRequest(token, `contents/${path}`, {
                method: "PUT",
                body: { message: message(name), content, branch: repository.branch }
            });
            return { path, blob };
        },
        async deleteProfileImage(path) {
            const token = readToken();
            if (!token || !readAccount() || !/^profile-images\/[\w-]+\.(png|jpg|gif|webp)$/.test(path)) return;
            const existing = await githubRequest(token, `contents/${path}?ref=${repository.branch}`, { allowMissing: true });
            if (existing?.sha) {
                await githubRequest(token, `contents/${path}`, {
                    method: "DELETE",
                    body: { message: `${readAccount()} removes a profile picture`, sha: existing.sha, branch: repository.branch }
                });
            }
        },
        confirmEmail: () => openConfirmEmailDialog(null),
        // Admins and editors change which words find a page in search
        async setPageKeywords(file, keywords) {
            const token = readToken();
            if (!token || !readAccount()) throw new Error("Log in to change search keywords.");
            if (!canReviewRole(await checkAccount(token))) throw new Error("Only admins and editors can change search keywords.");
            const title = getCurrentTitle();
            for (let attempt = 0; ; attempt++) {
                const searchFile = await getRepositoryFile(token, "search.js");
                if (!searchFile) throw new Error("search.js was not found in the repository.");
                const lines = searchFile.text.split("\n");
                const index = lines.findIndex((line) => line.includes(`href: ${JSON.stringify(file)}`));
                if (index === -1) {
                    await addToSearchIndex(token, title, file, keywords);
                    return;
                }
                const updated = lines[index].replace(/keywords: "(?:[^"\\]|\\.)*"/, () => `keywords: ${JSON.stringify(keywords)}`);
                if (updated === lines[index]) return;
                lines[index] = updated;
                const entryTitle = lines[index].match(/title: ("(?:[^"\\]|\\.)*")/)?.[1];
                try {
                    await putRepositoryFile(token, "search.js", lines.join("\n"), `${readAccount()} changes the search keywords of ${entryTitle ? JSON.parse(entryTitle) : title} page`, searchFile.sha);
                    return;
                } catch (error) {
                    if (!(error.status === 409 || error.status === 422) || attempt >= 3) throw error;
                }
            }
        },
        // Only admins put a page back to an older version; the old version is saved as a new change, so it can be undone too
        async restorePage(sha, versionDate, forName = "") {
            const token = requireAdmin();
            if (await checkAccount(token) !== "admin") throw new Error("Only admins can restore a page.");
            const name = readAccount();
            const text = await readVersion(sha);
            const existing = await getRepositoryFile(token, targetFile);
            if (existing?.text === text) throw new Error("This page is already the same as that version.");
            await putRepositoryFile(token, targetFile, text,
                `${name} restores ${getCurrentTitle()} page to the version from ${historyDate(versionDate)}${forName ? ` for ${forName}` : ""}\n\nEdited-by: ${name}`, existing?.sha);
            try {
                localStorage.removeItem(storageKey);
            } catch {
                // No saved edits to drop.
            }
            document.dispatchEvent(new Event("wiki-drafts-changed"));
        },
        requestRestore(sha, versionDate, reason) {
            const name = readAccount();
            return window.wikiStore.updateJson(restoreRequestsFile, (data) => {
                data.requests = data.requests || [];
                if (data.requests.some((request) => request.file === targetFile && request.sha === sha && accountKey(request.by) === accountKey(name))) return false;
                data.requests.push({
                    id: `restore-${Date.now().toString(36)}`, file: targetFile, title: getCurrentTitle(), sha, versionDate,
                    by: name, reason: reason.slice(0, 500), date: new Date().toISOString()
                });
            }, `${name} asks to restore ${getCurrentTitle()} page to the version from ${historyDate(versionDate)}`, { needsReview: false });
        },
        async answerRestoreRequest(request, approve) {
            const token = requireAdmin();
            if (approve) {
                try {
                    await window.wikiStore.restorePage(request.sha, request.versionDate, request.by);
                } catch (error) {
                    // Already restored (by hand or for someone else): the request is done all the same
                    if (!/already the same as that version/.test(error.message)) throw error;
                }
            }
            await updateRepositoryJson(token, restoreRequestsFile, (data) => {
                const before = (data.requests || []).length;
                data.requests = (data.requests || []).filter((other) => other.id !== request.id);
                if (data.requests.length === before) return false;
            }, approve ? `Remove answered restore request for ${request.title} page` : `${readAccount()} declines restoring ${request.title} page for ${request.by}`);
        }
    };
    document.dispatchEvent(new Event("wiki-store-ready"));

    (async () => {
        const name = readToken() && readAccount();
        if (!name) return;
        try {
            if (sessionStorage.getItem("strawberry-wiki-look-synced") === accountKey(name)) return;
            sessionStorage.setItem("strawberry-wiki-look-synced", accountKey(name));
            const response = await fetch(profilesFile, { cache: "no-cache" });
            const settings = response.ok ? (await response.json()).profiles?.[accountKey(name)]?.settings : null;
            if (settings?.updated && settings.updated > (readLook().updated || "")) {
                saveLook(settings);
            }
        } catch {
            // Keep this device's settings.
        }
    })();

    // While signed in without a confirmed email address, a button in the top bar offers to add one, for getting back
    // in after forgetting the personal password.
    function openConfirmEmailDialog(button) {
        const dialog = createDialog(`
            <form method="dialog">
                <h2>Confirm your email address</h2>
                <p class="wiki-dialog-hint">If you forget your personal password, a code sent to this address lets you set a new one.
                    It's saved locked, so it never shows in the public files.</p>
                <label for="wiki-confirm-email">Email address</label>
                <input id="wiki-confirm-email" type="email" required autocomplete="email" maxlength="254">
                <div class="wiki-confirm-code" hidden>
                    <label for="wiki-confirm-code">The 6-digit code we emailed you</label>
                    <input id="wiki-confirm-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6">
                </div>
                <p class="wiki-dialog-error" role="alert"></p>
                <div class="wiki-dialog-actions">
                    <button type="button" value="cancel">Not now</button>
                    <button type="submit" class="wiki-primary">Send code</button>
                </div>
            </form>
        `);
        const form = dialog.querySelector("form");
        const email = dialog.querySelector("#wiki-confirm-email");
        const codeBox = dialog.querySelector(".wiki-confirm-code");
        const code = dialog.querySelector("#wiki-confirm-code");
        const error = dialog.querySelector(".wiki-dialog-error");
        const submit = dialog.querySelector('button[type="submit"]');
        dialog.addEventListener("close", () => dialog.remove());
        email.addEventListener("input", () => {
            // A different address needs a new code
            codeBox.hidden = true;
            submit.textContent = "Send code";
        });
        form.addEventListener("submit", async (event) => {
            event.preventDefault();
            error.textContent = "";
            submit.disabled = true;
            try {
                if (codeBox.hidden) {
                    await window.wikiStore.startEmailConfirm(email.value);
                    codeBox.hidden = false;
                    submit.textContent = "Confirm";
                    code.focus();
                    error.textContent = "Code sent. It can take a minute to arrive; check your spam folder too.";
                } else {
                    await window.wikiStore.finishEmailConfirm(code.value);
                    dialog.close();
                    button?.remove();
                    status.textContent = "Your email address is confirmed.";
                }
            } catch (failure) {
                error.textContent = failure.message;
            } finally {
                submit.disabled = false;
            }
        });
        dialog.showModal();
        email.focus();
    }

    (async () => {
        const nav = document.querySelector(".site-header nav");
        if (!nav || !readToken() || !readAccount() || lockedPages.includes(currentPage)) return;
        try {
            if (!(await loadEmailConfig()) || await window.wikiStore.hasConfirmedEmail()) return;
        } catch {
            return;
        }
        const button = document.createElement("button");
        button.type = "button";
        button.className = "nav-button wiki-confirm-email-button";
        button.dataset.wikiInjected = "";
        button.textContent = "✉ Confirm email";
        button.title = "Add an email address so you can reset your personal password if you forget it";
        button.addEventListener("click", () => openConfirmEmailDialog(button));
        const signOut = nav.querySelector(".wiki-sign-out-button");
        if (signOut) signOut.before(button);
        else nav.append(button);
    })();
})();
