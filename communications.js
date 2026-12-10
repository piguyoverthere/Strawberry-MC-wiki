// Communications: one place for the wiki's talking parts. The sidebar links the open pages (Ideas, Threads &
// Debates, To Do and so on) and lists your private channels; the panel on the right is the channel you picked.
// Channels live in channels.json and are only shown to their members. See channelMembership in wiki-editor.js.
(() => {
    const app = document.querySelector("#communications-app");
    const store = window.wikiStore;
    if (!store) {
        return;
    }
    // On every other page only the sidebar is drawn, so the wiki's pages and your channels are always there.
    // Picking a channel from one of those pages opens it on the Communications page.
    const sidebarOnly = !app;

    const readKey = "strawberry-wiki-channels-read";
    const here = decodeURIComponent(location.pathname).split("/").pop() || "index.html";
    const pages = [
        ["ideas.html", "Ideas"],
        ["discussions.html", "Threads & Debates"],
        ["todo.html", "To Do"],
        ["bugs.html", "Bug Tracker"],
        ["news.html", "News"],
        ["notifications.html", "Notifications"],
        ["archives.html", "Archives"]
    ];

    let channels = [];
    // Who's typing and who has read what (channel-presence.json), loaded alongside the channels
    let presence = {};
    // Older messages fetched from a channel's archive, kept per channel while the page is open
    const older = new Map();
    let loadingOlder = false;
    // Channels with a save still on its way to GitHub. A brand-new one is listed straight away under a
    // temporary id so you can see it waiting.
    const pending = new Map();
    // Messages you've just sent, shown in italics straight away and dropped once GitHub has them.
    // Keyed by channel and thread, so a thread's own box behaves like the main chat's.
    const outgoing = new Map();
    // Boxes with a send on its way, so the button stays off even when the panel is redrawn mid-send
    const sendingNow = new Set();
    const boxKey = (channelId, threadId) => `${channelId}|${threadId}`;
    // What you've typed but not sent, per channel and thread, so a refresh in the background doesn't lose it
    const drafts = new Map();
    const draftKey = () => `${openId}|${openThread}`;
    // The message you're replying to, shown above the box until you send or drop it
    let quoting = null;
    // A pasted picture waiting to be sent: { state: "uploading" | "ready" | "failed", name, url, preview, error }
    // It's uploaded the moment it's pasted, so sending is instant and anything wrong is said early.
    let attaching = null;
    let accountNames = [];
    let openId = new URLSearchParams(location.hash.slice(1)).get("channel") || "";
    let openThread = new URLSearchParams(location.hash.slice(1)).get("thread") || "";
    let loading = true;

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

    const status = element("p", { className: "channel-status", role: "status" });

    // Dropdowns go straight onto the page rather than inside the sidebar or the message list, which both
    // scroll and would otherwise cut them off or hide them behind the page.
    let openPopup = null;
    function closePopup() {
        if (!openPopup) return;
        openPopup.box.remove();
        openPopup.button.setAttribute("aria-expanded", "false");
        openPopup = null;
    }

    // Opens one next to its button, flipping above it when there isn't room below
    function showPopup(button, nodes, className = "") {
        const wasMine = openPopup?.button === button;
        closePopup();
        if (wasMine) return;
        const box = element("div", { className: `comms-popup${className ? ` ${className}` : ""}` }, ...nodes);
        document.body.append(box);
        const place = () => {
            const at = button.getBoundingClientRect();
            const width = box.offsetWidth;
            const height = box.offsetHeight;
            const left = Math.max(8, Math.min(at.right - width, window.innerWidth - width - 8));
            const below = at.bottom + 4;
            box.style.left = `${left}px`;
            box.style.top = `${below + height > window.innerHeight - 8 ? Math.max(8, at.top - height - 4) : below}px`;
        };
        place();
        button.setAttribute("aria-expanded", "true");
        openPopup = { box, button, place };
    }
    document.addEventListener("click", (event) => {
        if (!openPopup) return;
        if (!openPopup.box.contains(event.target) && !openPopup.button.contains(event.target)) closePopup();
    });
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") closePopup();
    });
    // Following the page would leave it stranded, so it just closes
    window.addEventListener("scroll", closePopup, true);
    window.addEventListener("resize", closePopup);

    // The sidebar sits beside the page, outside the editable content, the way the tutorial's contents do.
    // data-wiki-injected keeps it out of the page when someone saves it.
    const hiddenKey = "strawberry-wiki-comms-sidebar-hidden";
    document.documentElement.classList.add("wiki-comms");
    // The left edge belongs to this sidebar now, so a page's own contents list goes back above the page
    document.documentElement.classList.remove("wiki-side-toc");
    const sidebarBox = element("aside", { className: "comms-sidebar", "aria-label": "Communications", "data-wiki-injected": true });
    const showButton = element("button", {
        type: "button", className: "comms-show-button", "data-wiki-injected": true, "aria-label": "Show the sidebar",
        onclick: () => setHidden(false)
    }, "☰ Channels");
    const header = document.querySelector(".site-header");
    (header || document.body.firstChild)?.after?.(sidebarBox);
    if (!sidebarBox.isConnected) document.body.prepend(sidebarBox);
    document.body.append(showButton);

    // The column starts below the sticky header, so it needs the header's height
    function measureHeader() {
        const height = header ? Math.round(header.getBoundingClientRect().height) : 0;
        document.documentElement.style.setProperty("--comms-top", `${height}px`);
    }
    measureHeader();
    window.addEventListener("resize", measureHeader);
    window.addEventListener("load", measureHeader);

    function setHidden(hidden) {
        document.documentElement.classList.toggle("comms-sidebar-hidden", hidden);
        try {
            if (hidden) localStorage.setItem(hiddenKey, "1");
            else localStorage.removeItem(hiddenKey);
        } catch {
            // Storage blocked; it just opens again next time.
        }
    }
    try {
        if (localStorage.getItem(hiddenKey)) setHidden(true);
    } catch {
        // Storage blocked.
    }
    const key = (name) => String(name || "").trim().toLowerCase();
    const me = () => store.getAuthor();
    const isMine = (channel) => key(channel.by) === key(me());
    // One formatter, reused: building one per message made long channels slow to open
    const timeFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" });
    const formatTime = (value) => timeFormat.format(new Date(value));

    function readRead() {
        try {
            return JSON.parse(localStorage.getItem(readKey) || "{}") || {};
        } catch {
            return {};
        }
    }

    function markRead(channel) {
        const seen = readRead();
        seen[channel.id] = store.lastChannelDate(channel);
        try {
            localStorage.setItem(readKey, JSON.stringify(seen));
        } catch {
            // Without storage everything just looks unread.
        }
    }

    // Messages in this channel, from others, since you last looked
    function unreadCount(channel) {
        if (muted(channel.id)) return 0;
        const since = readRead()[channel.id] || "";
        const mine = key(me());
        return [...(channel.messages || []), ...(channel.threads || []).flatMap((thread) => thread.posts || [])]
            .filter((message) => message.date > since && key(message.author) !== mine).length;
    }

    async function load(keepStatus = false) {
        try {
            const fresh = await store.readChannels();
            // With the write server, typing and read marks come back with the channels; without it they're
            // in their own file as before
            presence = store.writeServerPresence() || await fetch(store.channelPresenceFile, { cache: "no-cache" })
                .then((response) => response.ok ? response.json() : {})
                .then((data) => data.channels || {})
                .catch(() => presence);
            // Only let go of the open channel when a good read says it's really gone
            if (openId && !fresh.some((channel) => channel.id === openId) && channels.some((channel) => channel.id === openId)) {
                openId = "";
                openThread = "";
            }
            channels = fresh;
            if (!keepStatus) status.textContent = "";
        } catch (error) {
            status.textContent = `Couldn't load your channels: ${error.message}`;
        }
        loading = false;
        render();
    }

    // id marks that channel as waiting to be committed while the save runs
    async function act(work, done, id = "") {
        status.textContent = "Saving…";
        if (id) {
            pending.set(id, (pending.get(id) || 0) + 1);
            render();
        }
        try {
            await work();
            await load(true);
            status.textContent = done || "";
        } catch (error) {
            status.textContent = `Couldn't save: ${error.message}`;
        } finally {
            if (id) {
                const left = (pending.get(id) || 1) - 1;
                if (left > 0) pending.set(id, left);
                else pending.delete(id);
            }
            render();
        }
    }

    // Dialogs ---------------------------------------------------------------------------------
    function dialog(title, body, submitLabel, onSubmit) {
        const error = element("p", { className: "wiki-dialog-error", role: "alert" });
        const box = element("dialog", { className: "wiki-dialog" });
        const close = () => {
            box.close();
            box.remove();
        };
        const submit = element("button", { type: "submit", className: "wiki-primary", text: submitLabel });
        const form = element("form", {
            method: "dialog",
            onsubmit: async (event) => {
                event.preventDefault();
                // One go at a time, so a double click can't save the same thing twice
                if (submit.disabled) return;
                submit.disabled = true;
                try {
                    await onSubmit(close);
                } catch (failure) {
                    error.textContent = failure.message;
                } finally {
                    submit.disabled = false;
                }
            }
        },
        element("h2", { text: title }), ...body, error,
        element("div", { className: "wiki-dialog-actions" },
            element("button", { type: "button", text: "Cancel", onclick: close }),
            submit));
        box.append(form);
        document.body.append(box);
        box.showModal();
        return box;
    }

    // Tick boxes for everyone with an account, so you can pick who's in the channel
    function memberPicker(chosen) {
        const mine = key(me());
        const list = element("div", { className: "channel-member-list" });
        const boxes = accountNames.filter((name) => key(name) !== mine).map((name) => {
            const box = element("input", { type: "checkbox", checked: chosen.includes(key(name)) });
            list.append(element("label", { className: "wiki-checkbox" }, box, ` ${name}`));
            return [name, box];
        });
        if (!boxes.length) list.append(element("p", { className: "idea-meta", text: "No other accounts yet." }));
        return { list, chosen: () => boxes.filter(([, box]) => box.checked).map(([name]) => name) };
    }

    function newChannel() {
        const name = element("input", { type: "text", maxlength: "60", required: true, placeholder: "build team" });
        const picker = memberPicker([]);
        dialog("New channel", [
            element("label", {}, "Channel name", name),
            element("p", { className: "wiki-dialog-hint", text: "Who else is in it? Only these people see the channel on the wiki. You can change this later." }),
            picker.list,
            element("p", { className: "wiki-dialog-hint", text: "Messages are saved in the wiki's public GitHub repository. The site keeps them from everyone you haven't added, but they aren't secret from anyone who goes looking through GitHub, so don't put passwords or anything private in them." })
        ], "Create channel", async (close) => {
            const wanted = name.value.trim();
            const members = picker.chosen();
            if (!wanted) throw new Error("Give the channel a name.");
            close();
            // Listed as pending while the save is on its way
            const tempId = `new-${Date.now().toString(36)}`;
            pending.set(tempId, wanted);
            render();
            let made = "";
            try {
                made = await store.createChannel(wanted, members);
            } finally {
                pending.delete(tempId);
            }
            openId = made;
            await act(() => Promise.resolve(), "Channel created.");
        });
    }

    function editMembers(channel) {
        const picker = memberPicker(channel.members || []);
        dialog(`Who's in ${channel.name}`, [
            element("p", { className: "wiki-dialog-hint", text: "Taking someone out stops them seeing the channel on the wiki, but they may have read it already." }),
            picker.list
        ], "Save", async (close) => {
            close();
            await act(() => store.setChannelMembers(channel.id, picker.chosen()), "Saved who's in the channel.", channel.id);
        });
    }

    // Everything about this one channel, in a dropdown by its name
    function channelMenu(channel, canStyle) {
        const canRun = isMine(channel) || store.isAdmin();
        const button = element("button", {
            type: "button", className: "channel-menu-button", "aria-haspopup": "true", "aria-expanded": "false",
            title: `Settings for ${channel.name}`, "aria-label": `Settings for ${channel.name}`,
            onclick: (event) => {
                event.stopPropagation();
                showPopup(button, buildItems());
            }
        }, element("span", { className: "comms-gear", "aria-hidden": "true", text: "⚙" }), element("span", { className: "channel-menu-caret", "aria-hidden": "true", text: "▾" }));
        const item = (text, onclick, className = "") => element("button", {
            type: "button", className: `channel-menu-item${className ? ` ${className}` : ""}`, text,
            onclick: () => {
                closePopup();
                onclick();
            }
        });
        const buildItems = () => [
            ...(isMine(channel) ? [item("New thread", () => newThread(channel))] : []),
            ...(canStyle ? [item("Icon and banner", () => editLook(channel))] : []),
            ...(canRun ? [item("Who's in it", () => editMembers(channel))] : []),
            item(muted(channel.id) ? "Turn notifications back on" : "Mute notifications", () => {
                setMuted(channel.id, !muted(channel.id));
                render();
            }),
            element("span", { className: "channel-menu-split" }),
            canRun
                ? item("Delete channel", () => {
                    if (!window.confirm(`Delete the channel "${channel.name}" and all its messages for everyone?`)) return;
                    openId = "";
                    act(() => store.deleteChannel(channel.id), "Channel deleted.");
                }, "channel-danger")
                : item("Leave channel", () => {
                    if (!window.confirm(`Leave "${channel.name}"? You won't see it any more unless someone adds you back.`)) return;
                    openId = "";
                    act(() => store.leaveChannel(channel.id), "You left the channel.");
                }, "channel-danger"),
            element("span", { className: "channel-menu-split" }),
            ...(canRun ? [item("Deleted threads…", () => showDeletedThreads(channel))] : []),
            item("Wiki settings…", openSettings)
        ];
        return element("span", { className: "channel-menu" }, button);
    }

    // Channels you've muted on this device: no count and no notification
    const mutedKey = "strawberry-wiki-channels-muted";
    function mutedList() {
        try {
            return new Set(JSON.parse(localStorage.getItem(mutedKey) || "[]"));
        } catch {
            return new Set();
        }
    }
    const muted = (id) => mutedList().has(id);
    function setMuted(id, on) {
        const list = mutedList();
        if (on) list.add(id);
        else list.delete(id);
        try {
            localStorage.setItem(mutedKey, JSON.stringify([...list]));
        } catch {
            // Storage blocked; it just stays unmuted.
        }
    }

    // The "…" by each thread, for whoever made the channel and for admins
    function threadMenu(channel, threadId, title) {
        const button = element("button", {
            type: "button", className: "thread-menu-button", "aria-haspopup": "true", "aria-expanded": "false",
            title: `More for "${title}"`, "aria-label": `More for the thread "${title}"`, text: "⋯",
            onclick: (event) => {
                event.stopPropagation();
                showPopup(button, buildItems());
            }
        });
        const item = (text, onclick, className = "") => element("button", {
            type: "button", className: `channel-menu-item${className ? ` ${className}` : ""}`, text,
            onclick: (event) => {
                event.stopPropagation();
                closePopup();
                onclick();
            }
        });
        const buildItems = () => [
            item("Rename thread", () => {
                const box = element("input", { type: "text", maxlength: "80", value: title, required: true });
                dialog("Rename this thread", [element("label", {}, "Thread title", box)], "Save", async (shut) => {
                    const wanted = box.value;
                    shut();
                    await act(() => store.renameChannelThread(channel.id, threadId, wanted), "Thread renamed.", channel.id);
                });
            }),
            item("Delete thread", () => {
                if (!window.confirm(`Delete the thread "${title}"? It's kept in the channel's archive, so you can bring it back.`)) return;
                if (openThread === threadId) openThread = "";
                act(() => store.deleteChannelThread(channel.id, threadId), "Thread deleted and archived.", channel.id);
            }, "channel-danger")
        ];
        return element("span", { className: "thread-menu" }, button);
    }

    // Threads that were deleted; they sit in the channel's archive until someone brings one back
    async function showDeletedThreads(channel) {
        const body = element("div", { className: "comms-roles" }, element("p", { className: "idea-meta", text: "Loading…" }));
        const box = element("dialog", { className: "wiki-dialog" });
        const close = () => {
            box.close();
            box.remove();
        };
        box.append(
            element("button", { type: "button", className: "wiki-dialog-close", "aria-label": "Close", title: "Close (Esc)", text: "×", onclick: close }),
            element("h2", { text: `Deleted threads in ${channel.name}` }),
            element("p", { className: "wiki-dialog-hint", text: "Deleting a thread doesn't throw it away: it's kept here with everything written in it." }),
            body,
            element("div", { className: "wiki-dialog-actions" }, element("button", { type: "button", className: "wiki-primary", text: "Done", onclick: close })));
        box.addEventListener("close", () => box.remove());
        document.body.append(box);
        box.showModal();
        try {
            const archive = await store.readChannelArchive(channel.id);
            const kept = archive.deletedThreads || [];
            body.replaceChildren(...(kept.length
                ? kept.map((thread) => element("div", { className: "comms-role-row" },
                    element("span", { className: "comms-role-name" },
                        element("strong", { text: thread.title }),
                        element("span", { className: "idea-meta", text: ` ${(thread.posts || []).length} message${(thread.posts || []).length === 1 ? "" : "s"} · deleted by ${thread.deletedBy || "someone"}` })),
                    element("button", {
                        type: "button", text: "Bring it back",
                        onclick: async () => {
                            close();
                            await act(() => store.restoreChannelThread(channel.id, thread.id), `"${thread.title}" is back.`, channel.id);
                        }
                    })))
                : [element("p", { className: "idea-meta", text: "None have been deleted." })]));
        } catch (error) {
            body.replaceChildren(element("p", { className: "idea-meta", text: `Couldn't load them: ${error.message}` }));
        }
    }

    function editLook(channel) {
        const icon = element("input", { type: "text", maxlength: "4", value: channel.icon || "", placeholder: "#" });
        const banner = element("input", { type: "color", value: channel.banner || "#1b6b80" });
        const clear = element("input", { type: "checkbox" });
        dialog(`How ${channel.name} looks`, [
            element("label", {}, "Icon (a letter or emoji)", icon),
            element("label", {}, "Banner colour", banner),
            element("label", { className: "wiki-checkbox" }, clear, " No banner"),
            element("p", { className: "wiki-dialog-hint", text: "The icon shows beside the channel in the sidebar; the banner runs across the top of the channel." })
        ], "Save", async (close) => {
            close();
            await act(() => store.setChannelLook(channel.id, { icon: icon.value, banner: clear.checked ? "" : banner.value }), "Saved how the channel looks.", channel.id);
        });
    }

    function newThread(channel) {
        const title = element("input", { type: "text", maxlength: "80", required: true, placeholder: "Texture pack plans" });
        dialog(`New thread in ${channel.name}`, [
            element("label", {}, "Thread title", title),
            element("p", { className: "wiki-dialog-hint", text: "A thread keeps one subject's messages together. Everyone in the channel can reply in it." })
        ], "Add thread", async (close) => {
            const wanted = title.value;
            close();
            await act(async () => { openThread = await store.addChannelThread(channel.id, wanted); }, "Thread added.", channel.id);
        });
    }

    // Sidebar ---------------------------------------------------------------------------------
    function sidebar() {
        const signedIn = store.isSignedIn();
        // Channels being created show up straight away, marked as waiting
        const waiting = [...pending.entries()].filter(([id]) => id.startsWith("new-")).map(([id, name]) => ({ id, name, waiting: true }));
        const channelList = [...waiting, ...channels].map((channel) => {
            const unread = channel.waiting ? 0 : unreadCount(channel);
            const isWaiting = Boolean(channel.waiting || pending.get(channel.id));
            return element("li", {},
                element("button", {
                    type: "button",
                    className: `channel-link${channel.id === openId ? " is-current" : ""}${isWaiting ? " is-waiting" : ""}`,
                    disabled: Boolean(channel.waiting),
                    "aria-current": channel.id === openId ? "true" : null,
                    onclick: () => {
                        if (sidebarOnly) {
                            location.href = `communications.html#${new URLSearchParams({ channel: channel.id })}`;
                            return;
                        }
                        openId = channel.id;
                        openThread = "";
                        quoting = null;
                        markRead(channel);
                        history.replaceState(null, "", `#${new URLSearchParams({ channel: channel.id })}`);
                        render();
                    }
                },
                element("span", { className: "channel-hash", "aria-hidden": "true", text: channel.icon || "#", style: channel.banner ? `color:${channel.banner}` : null }),
                element("span", { className: "channel-link-name", text: channel.name }),
                isWaiting ? element("span", { className: "channel-pending", text: "pending", title: "Waiting to be saved to GitHub" }) : null,
                unread ? element("span", { className: "channel-unread", text: String(unread), title: `${unread} new message${unread === 1 ? "" : "s"}` }) : null),
                // The open channel's threads sit under it
                channel.id === openId && !channel.waiting ? threadList(channel) : null);
        });
        return [
            element("div", { className: "comms-sidebar-head" },
                element("a", { className: "comms-title", href: "communications.html", text: "Communications" }),
                element("button", { type: "button", className: "comms-hide-button", title: "Hide the sidebar", "aria-label": "Hide the sidebar", text: "«", onclick: () => setHidden(true) })),
            element("h2", { className: "comms-heading", text: "Pages" }),
            element("ul", { className: "comms-pages" }, ...pages.map(([href, text]) =>
                element("li", {}, element("a", { href, text, "aria-current": href === here ? "page" : null })))),
            element("div", { className: "comms-channels-head" },
                element("h2", { className: "comms-heading", text: "Channels" }),
                signedIn ? element("button", { type: "button", className: "channel-add", title: "New channel", "aria-label": "New channel", text: "+", onclick: newChannel }) : null),
            signedIn
                ? (channelList.length
                    ? element("ul", { className: "comms-channel-list" }, ...channelList)
                    : element("p", { className: "comms-empty", text: loading ? "Loading…" : "No channels yet. Press + to start one." }))
                : element("p", { className: "comms-empty" },
                    element("a", { href: store.loginHref(), text: "Log in" }), " to use channels.")];
    }

    // "@all" pings everyone in the channel; "@name" pings that person. Names come from who's in the channel.
    function mentionNames(channel) {
        const names = (channel.members || []).map((member) =>
            accountNames.find((name) => key(name) === member) || member);
        return ["all", ...names];
    }

    // The patterns for one channel, worked out once and kept until its members change. Building these per
    // message was what made a long channel or a thread switch feel slow.
    const patternCache = new Map();
    function patterns(channel) {
        const stamp = `${channel.id}|${(channel.members || []).join(",")}|${accountNames.length}|${key(me())}`;
        if (patternCache.get(channel.id)?.stamp === stamp) return patternCache.get(channel.id);
        const names = mentionNames(channel);
        const safe = (name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const longestFirst = [...names].sort((a, b) => b.length - a.length).map(safe).join("|");
        const mine = [...new Set(["all", ...names.filter((name) => key(name) === key(me()))])].map(safe).join("|");
        const made = {
            stamp,
            names,
            all: longestFirst ? new RegExp(`(@(?:${longestFirst}))`, "giu") : null,
            // Just the ones that mean you: @all or your own name
            me: mine ? new RegExp(`(^|[^\\p{L}\\p{N}_])@(?:${mine})(?![\\p{L}\\p{N}_])`, "iu") : null
        };
        patternCache.set(channel.id, made);
        return made;
    }

    // A blocked person's @ isn't a ping to you any more: it doesn't light the message up and it raises
    // no pop-up. You still read everything they write; only the ping is blocked.
    const aimsAtMe = (channel, text, author) =>
        Boolean(patterns(channel).me?.test(text)) && !(author && store.isPingBlocked(author));

    // More than this many @s in one message is spraying, not pinging, so the message isn't sent
    const maxPings = 5;
    function countPings(channel, text) {
        const pattern = patterns(channel).all;
        return pattern ? (text.match(pattern) || []).length : 0;
    }

    // Someone pinging you over and over: this many of their pings inside the window and the wiki offers
    // to block them, rather than leaving you to put up with it or go asking an admin.
    const spamPings = 5;
    const spamWindow = 10 * 60 * 1000;
    const spamDismissed = new Set();
    function pingSpammer(channel) {
        const since = Date.now() - spamWindow;
        const mine = patterns(channel).me;
        if (!mine) return null;
        const counts = new Map();
        for (const message of [...(channel.messages || []),
            ...(channel.threads || []).flatMap((thread) => thread.posts || [])]) {
            if (!message.date || Date.parse(message.date) < since) continue;
            if (key(message.author) === key(me()) || store.isPingBlocked(message.author)) continue;
            if (!mine.test(message.text || "")) continue;
            counts.set(message.author, (counts.get(message.author) || 0) + 1);
        }
        for (const [author, count] of counts) {
            if (count >= spamPings && !spamDismissed.has(`${channel.id}|${key(author)}`)) return { author, count };
        }
        return null;
    }

    // The offer itself, above the messages, with a way to say no so it doesn't nag
    function pingSpamNotice(channel) {
        const spam = pingSpammer(channel);
        if (!spam) return null;
        const minutes = Math.round(spamWindow / 60000);
        return element("div", { className: "channel-ping-warning", role: "status" },
            element("span", { className: "channel-ping-warning-text",
                text: `${spam.author} has pinged you ${spam.count} times in the last ${minutes} minutes.` }),
            element("span", { className: "channel-ping-warning-actions" },
                element("button", {
                    type: "button",
                    className: "wiki-primary-button",
                    text: `Block pings from ${spam.author}`,
                    onclick: async (event) => {
                        event.currentTarget.disabled = true;
                        // The block holds on this device the moment it's made. Copying it to the profile can
                        // fail on its own (offline, GitHub busy), and that mustn't leave the block looking
                        // like it did nothing, so the view is redrawn first and any trouble only reported.
                        const saving = store.setPingBlocked(spam.author, true);
                        status.textContent = `${spam.author} can't ping you any more. Undo it in settings, under the gear.`;
                        render();
                        try {
                            await saving;
                        } catch (error) {
                            status.textContent = `${spam.author} can't ping you on this device, but saving that to your profile failed: ${error.message}`;
                        }
                    }
                }),
                element("button", {
                    type: "button",
                    text: "Not now",
                    onclick: () => {
                        spamDismissed.add(`${channel.id}|${key(spam.author)}`);
                        render();
                    }
                })));
    }

    // Marks each @name in a message that's already been drawn
    function showMentions(node, channel) {
        const pattern = patterns(channel).all;
        if (!pattern) return node;
        if (!node.textContent.includes("@")) return node;
        const parts = node.textContent.split(pattern);
        if (parts.length < 2) return node;
        node.replaceChildren(...parts.map((part, index) => index % 2
            ? element("span", { className: "wiki-mention", text: part })
            : part));
        return node;
    }

    // Settings overlay, opened from the gear at the bottom of the sidebar: how the wiki looks on this account,
    // and, for admins, who has which role.
    function openSettings() {
        const look = store.readLook();
        const body = [];
        const choice = (name, label, options, fallback) => {
            const row = element("div", { className: "comms-setting" }, element("span", { className: "comms-setting-label", text: label }));
            const buttons = options.map(([value, text]) => element("button", {
                type: "button",
                className: `comms-choice${(look[name] || fallback) === value ? " is-current" : ""}`,
                text,
                onclick: async (event) => {
                    for (const other of buttons) other.classList.toggle("is-current", other === event.currentTarget);
                    look[name] = value;
                    await store.setLook({ [name]: value });
                }
            }));
            row.append(element("span", { className: "comms-choices" }, ...buttons));
            body.push(row);
        };
        choice("theme", "Dark mode", [["light", "Light"], ["dark", "Dark"], ["system", "Match my device"]], "light");
        choice("textSize", "Text size", [["normal", "Normal"], ["large", "Large"], ["larger", "Larger"]], "normal");
        choice("font", "Font", [["sans", "Standard"], ["serif", "Serif"], ["readable", "Easier to read"]], "sans");
        choice("width", "Page width", [["normal", "Normal"], ["wide", "Wide"], ["full", "Full"]], "normal");
        const toggle = (name, label, fallback) => {
            const box = element("input", { type: "checkbox", checked: look[name] === undefined ? fallback : Boolean(look[name]) });
            box.addEventListener("change", () => store.setLook({ [name]: box.checked }));
            body.push(element("label", { className: "wiki-checkbox comms-setting" }, box, ` ${label}`));
        };
        toggle("underlineLinks", "Underline links", false);
        toggle("reduceMotion", "Less movement", false);

        // Blocked pings, so a block made in the heat of the moment can be undone
        const blocked = store.pingBlocks();
        if (blocked.length) {
            const blockedBox = element("div", { className: "comms-blocked" });
            const drawBlocked = () => {
                const current = store.pingBlocks();
                if (!current.length) {
                    blockedBox.replaceChildren(element("p", { className: "idea-meta", text: "Nobody is blocked." }));
                    return;
                }
                blockedBox.replaceChildren(...current.map((who) => {
                    const name = accountNames.find((item) => key(item) === who) || who;
                    return element("div", { className: "comms-role-row" },
                        element("span", { className: "comms-role-name", text: name }),
                        element("button", {
                            type: "button",
                            text: "Unblock",
                            onclick: async (event) => {
                                event.currentTarget.disabled = true;
                                const saving = store.setPingBlocked(name, false);
                                drawBlocked();
                                render();
                                // Same as blocking: undone here and now, whatever the profile save does
                                saving.catch(() => {});
                            }
                        }));
                }));
            };
            drawBlocked();
            body.push(
                element("h3", { className: "comms-setting-heading", text: "Blocked pings" }),
                element("p", { className: "wiki-dialog-hint", text: "Their @s don't ping you. You still see everything they write." }),
                blockedBox);
        }

        // Roles, for admins. Only a full admin can appoint or remove admins and operators.
        const rolesBox = element("div", { className: "comms-roles" });
        if (store.isAdmin()) {
            body.push(element("h3", { className: "comms-setting-heading", text: "Member roles" }), rolesBox);
            rolesBox.append(element("p", { className: "idea-meta", text: "Loading accounts…" }));
            store.readAccounts().then((data) => {
                const accounts = Object.entries(data.accounts || {}).sort(([, a], [, b]) => a.name.localeCompare(b.name));
                rolesBox.replaceChildren(...accounts.map(([accountKey, account]) => {
                    const role = account.role || "editor";
                    const locked = !store.isFullAdmin() && ["admin", "operator"].includes(role);
                    const note = element("span", { className: "idea-meta" });
                    const select = element("select", { "aria-label": `Role of ${account.name}` },
                        ...store.roles
                            .filter((value) => store.isFullAdmin() || !["admin", "operator"].includes(value))
                            .map((value) => element("option", { value, selected: value === role, text: value })));
                    select.addEventListener("change", async () => {
                        note.textContent = " saving…";
                        try {
                            const { said } = await store.setAccountRole(accountKey, select.value);
                            note.textContent = ` ${said}`;
                        } catch (error) {
                            note.textContent = ` ${error.message}`;
                            select.value = role;
                        }
                    });
                    return element("div", { className: "comms-role-row" },
                        element("span", { className: "comms-role-name", text: account.name }),
                        locked ? element("span", { className: `idea-badge role-badge role-${role}`, text: role }) : select,
                        note);
                }));
            }).catch((error) => {
                rolesBox.replaceChildren(element("p", { className: "idea-meta", text: `Couldn't load accounts: ${error.message}` }));
            });
        }
        body.push(element("p", { className: "wiki-dialog-hint" },
            "These settings follow your account. More of them are on ",
            element("a", { href: "profile.html#profile-settings", text: "your profile" }), "."));

        const box = element("dialog", { className: "wiki-dialog comms-settings-dialog" });
        const close = () => {
            box.close();
            box.remove();
        };
        box.append(element("button", { type: "button", className: "wiki-dialog-close", "aria-label": "Close", title: "Close (Esc)", text: "×", onclick: close }),
            element("h2", { text: "Settings" }),
            ...body,
            element("div", { className: "wiki-dialog-actions" }, element("button", { type: "button", className: "wiki-primary", text: "Done", onclick: close })));
        box.addEventListener("close", () => box.remove());
        // Clicking the dimmed page around it closes it too
        box.addEventListener("click", (event) => {
            const edges = box.getBoundingClientRect();
            if (event.target === box && (event.clientX < edges.left || event.clientX > edges.right || event.clientY < edges.top || event.clientY > edges.bottom)) close();
        });
        document.body.append(box);
        box.showModal();
    }

    // Threads under the open channel in the sidebar
    function threadList(channel) {
        const pick = (id) => {
            if (sidebarOnly) {
                location.href = `communications.html#${new URLSearchParams({ channel: channel.id, thread: id })}`;
                return;
            }
            openThread = id;
            quoting = null;
            render();
        };
        const canRun = isMine(channel) || store.isAdmin();
        const row = (id, label, count) => element("li", { className: "thread-row" },
            element("button", {
                type: "button",
                className: `thread-link${openThread === id ? " is-current" : ""}`,
                "aria-current": openThread === id ? "true" : null,
                onclick: () => pick(id)
            },
            element("span", { className: "thread-link-name", text: label }),
            count === undefined ? null : element("span", { className: "thread-count", text: String(count) })),
            id && canRun ? threadMenu(channel, id, label) : null);
        return element("ul", { className: "channel-thread-list" },
            row("", "Main chat", (channel.messages || []).length),
            ...(channel.threads || []).map((thread) => row(thread.id, thread.title, (thread.posts || []).length)),
            isMine(channel)
                ? element("li", {}, element("button", { type: "button", className: "thread-add", text: "+ New thread", onclick: () => newThread(channel) }))
                : null);
    }

    // Channel panel ---------------------------------------------------------------------------
    // Everyone in this channel, apart from you, with a typing mark that hasn't run out
    function typingNow(channel) {
        const people = presence[channel.id] || {};
        const cutoff = Date.now() - store.typingWindow;
        return Object.entries(people)
            .filter(([person, item]) => person !== key(me()) && item.typing && Date.parse(item.typing) > cutoff)
            .map(([person, item]) => item.name || person);
    }

    // Who has seen a message of yours, from the time each person last read the channel
    function readBy(channel, message) {
        const people = presence[channel.id] || {};
        return Object.entries(people)
            .filter(([person, item]) => person !== key(me()) && (channel.members || []).includes(person) && (item.read || "") >= message.date)
            .map(([person, item]) => item.name || person);
    }

    function olderButton(channel, threadId) {
        const have = older.get(`${channel.id}|${threadId}`);
        if (have) return element("p", { className: "channel-older-note", text: `Showing ${have.length} older message${have.length === 1 ? "" : "s"} from the archive.` });
        return element("button", {
            type: "button", className: "channel-older", text: loadingOlder ? "Loading…" : "Load older messages", disabled: loadingOlder,
            onclick: async () => {
                loadingOlder = true;
                render();
                try {
                    const archive = await store.readChannelArchive(channel.id);
                    older.set(`${channel.id}|${threadId}`, threadId ? archive.threads[threadId] || [] : archive.messages);
                } catch (error) {
                    status.textContent = `Couldn't load older messages: ${error.message}`;
                }
                loadingOlder = false;
                render();
            }
        });
    }

    // The reactions already left on a message, and a button to add one
    function reactionRow(channel, message) {
        const mineKey = key(me());
        const left = Object.entries(message.reactions || {});
        const press = (reaction) => act(() => store.toggleChannelReaction(channel.id, message.id, reaction, openThread), "", channel.id);
        // The faces are built when the + is pressed, not for every message: making them up front was slow
        const picker = element("span");
        const add = element("button", {
            type: "button", className: "channel-react-add", text: "+", title: "Add a reaction", "aria-label": "Add a reaction",
            "aria-haspopup": "true", "aria-expanded": "false",
            onclick: (event) => {
                event.stopPropagation();
                showPopup(add, store.reactionChoices.map(([reaction, face]) => element("button", {
                    type: "button", className: "channel-reaction-choice", text: face, title: reaction,
                    onclick: () => {
                        closePopup();
                        press(reaction);
                    }
                })), "comms-popup-faces");
            }
        });
        if (!left.length) return { row: null, add, picker };
        return { row: element("div", { className: "channel-reactions" },
            ...left.map(([reaction, people]) => {
                const face = (store.reactionChoices.find(([name]) => name === reaction) || [, reaction])[1];
                return element("button", {
                    type: "button",
                    className: `channel-reaction${people.includes(mineKey) ? " is-mine" : ""}`,
                    title: people.join(", "),
                    onclick: () => press(reaction)
                }, face, element("span", { className: "channel-reaction-count", text: String(people.length) }));
            })), add, picker };
    }

    // The "…" by your own messages: react, change the words, or delete (which archives it)
    function ownMenu(channel, message, react) {
        const button = element("button", {
            type: "button", className: "message-menu-button", "aria-haspopup": "true", "aria-expanded": "false",
            title: "More", "aria-label": "More for this message", text: "⋯",
            onclick: (event) => {
                event.stopPropagation();
                showPopup(button, buildItems());
            }
        });
        const item = (text, onclick, className = "") => element("button", {
            type: "button", className: `channel-menu-item${className ? ` ${className}` : ""}`, text,
            onclick: () => {
                closePopup();
                onclick();
            }
        });
        const buildItems = () => [
            item("Add a reaction", () => react.add.click()),
            item("Edit message", () => editMessage(channel, message)),
            item("Delete message", () => {
                if (!window.confirm("Delete this message? It's kept in the channel's archive.")) return;
                act(() => store.deleteChannelMessage(channel.id, message.id, openThread), "Message deleted and archived.", channel.id);
            }, "channel-danger")
        ];
        return element("span", { className: "message-menu" }, button);
    }

    function editMessage(channel, message) {
        const box = element("textarea", { rows: "3", maxlength: "4000" });
        box.value = message.text;
        dialog("Edit your message", [
            element("label", {}, "Message", box),
            element("p", { className: "wiki-dialog-hint", text: "It will say (edited) afterwards. The words before your change aren't kept." })
        ], "Save", async (close) => {
            const text = box.value.trim();
            close();
            await act(() => store.editChannelMessage(channel.id, message.id, text, openThread), "Message changed.", channel.id);
        });
    }

    // React, quote, or copy this message into another channel. One row, shown on hover, so a quiet
    // message takes up only the lines it needs.
    function messageActions(channel, message, react) {
        const others = channels.filter((item) => item.id !== channel.id);
        return element("div", { className: "channel-actions" },
            react.add, react.picker,
            element("button", {
                type: "button", className: "wiki-link-button", text: "Quote",
                onclick: () => {
                    quoting = { author: message.author, text: message.text, from: channel.name };
                    render();
                    app.querySelector(".channel-send textarea")?.focus();
                }
            }),
            others.length
                ? element("button", { type: "button", className: "wiki-link-button", text: "Forward", onclick: () => forward(channel, message) })
                : null);
    }

    function forward(channel, message) {
        const others = channels.filter((item) => item.id !== channel.id);
        const picked = element("select", { "aria-label": "Channel to forward to" },
            ...others.map((item) => element("option", { value: item.id, text: item.name })));
        dialog("Forward this message", [
            element("blockquote", { className: "channel-quote" },
                element("span", { className: "channel-quote-who", text: message.author }),
                element("span", { className: "channel-quote-text", text: message.text.slice(0, 300) })),
            element("label", {}, "Send it to", picked),
            element("p", { className: "wiki-dialog-hint", text: "It's copied into that channel's main chat, saying where it came from. Only people in that channel will see it." })
        ], "Forward", async (close) => {
            const toId = picked.value;
            close();
            await act(() => store.forwardChannelMessage(toId, message, channel.name), `Forwarded to ${others.find((item) => item.id === toId)?.name}.`, toId);
        });
    }

    function messageList(channel, messages, emptyText) {
        if (!messages.length) return element("p", { className: "comms-empty", text: emptyText });
        const lastMine = [...messages].reverse().find((message) => key(message.author) === key(me()));
        // Messages from the same person inside two minutes stack together, the way a phone shows them
        const runGap = 2 * 60000;
        return element("ol", { className: "channel-messages" }, ...messages.map((message, index) => {
            const before = messages[index - 1];
            const sameRun = Boolean(before && key(before.author) === key(message.author)
                && Date.parse(message.date) - Date.parse(before.date) < runGap
                && !message.quote && !message.forwarded);
            const mine = key(message.author) === key(me());
            const seen = mine && message === lastMine ? readBy(channel, message) : [];
            // Only the newest message you sent carries a status, so the list stays readable
            const statusText = mine && message === lastMine
                ? (message.pending ? "Sending…" : seen.length ? `Read by ${seen.join(", ")}` : "Delivered")
                : "";
            const aimedAtMe = !mine && aimsAtMe(channel, message.text, message.author);
            const react = reactionRow(channel, message);
            return element("li", {
                className: `channel-message${message.pending ? " is-pending" : ""}${aimedAtMe ? " is-mention" : ""}${sameRun ? " is-run" : ""}`,
                title: sameRun ? formatTime(message.date) : null
            },
                sameRun ? null : element("div", { className: "idea-meta" },
                    element("span", { className: "idea-author", text: message.author }),
                    " · ",
                    element("time", { datetime: message.date, text: formatTime(message.date) }),
                    message.forwarded ? element("span", { className: "channel-forwarded", text: ` · forwarded from ${message.forwarded}` }) : null),
                message.quote
                    ? element("blockquote", { className: "channel-quote" },
                        element("span", { className: "channel-quote-who", text: message.quote.author }),
                        element("span", { className: "channel-quote-text", text: message.quote.text }))
                    : null,
                element("div", { className: "channel-line" },
                    showMentions(element("div", { className: "channel-text", text: message.text }), channel),
                    message.edited ? element("span", { className: "channel-edited", text: " (edited)", title: `Changed ${formatTime(message.edited)}` }) : null,
                    // The "…" menu belongs to whoever wrote it
                    mine && !message.pending ? ownMenu(channel, message, react) : null),
                // Below the words, the way it was typed: a line about the picture, then the picture
                message.image
                    ? element("a", { className: "channel-picture", href: message.image.url, target: "_blank", rel: "noopener" },
                        element("img", { src: message.image.url, alt: message.image.name || "Pasted picture", loading: "lazy" }))
                    : null,
                react.row,
                message.pending ? null : messageActions(channel, message, react),
                statusText ? element("div", { className: "channel-receipt", text: statusText }) : null);
        }));
    }

    function typingLine(channel) {
        const names = typingNow(channel);
        if (!names.length) return null;
        return element("p", { className: "channel-typing", role: "status" },
            element("span", { className: "channel-typing-dots", "aria-hidden": "true" }, element("i"), element("i"), element("i")),
            names.length === 1 ? `${names[0]} is typing` : `${names.slice(0, -1).join(", ")} and ${names.at(-1)} are typing`);
    }

    function sendBox(channel, threadId) {
        const input = element("textarea", { rows: "2", maxlength: "4000", placeholder: threadId ? "Reply in this thread…" : `Message ${channel.name}… type @ to ping, or paste a picture`, "aria-label": "Your message" });
        input.value = drafts.get(`${channel.id}|${threadId}`) || "";
        // Names offered while typing "@na"; @all pings everyone in the channel
        const suggestions = element("div", { className: "wiki-mention-list", hidden: true });
        const typedName = () => input.value.slice(0, input.selectionStart).match(/(?:^|\s)@([^@\n]{0,24})$/);
        const matching = () => {
            const typed = typedName();
            return typed ? mentionNames(channel).filter((name) => name.toLowerCase().startsWith(typed[1].toLowerCase())).slice(0, 6) : [];
        };
        const choose = (name) => {
            const before = input.value.slice(0, input.selectionStart).replace(/@([^@\n]{0,24})$/, `@${name} `);
            input.value = before + input.value.slice(input.selectionStart);
            input.selectionStart = input.selectionEnd = before.length;
            input.focus();
            suggestions.hidden = true;
        };
        const showSuggestions = () => {
            const names = matching();
            suggestions.hidden = !names.length;
            suggestions.replaceChildren(...names.map((name) => element("button", { type: "button", text: `@${name}`, onclick: () => choose(name) })));
        };
        const key = boxKey(channel.id, threadId);
        const busy = sendingNow.has(key);
        const button = element("button", { type: "submit", className: "wiki-primary-button", text: busy ? "Sending…" : "Send", disabled: busy });
        // Counted as you type, so you're told before you press Send rather than after
        const pingNote = element("p", { className: "channel-ping-note", role: "status", hidden: true });
        const tooManyPings = () => countPings(channel, input.value) > maxPings;
        const checkPings = () => {
            const count = countPings(channel, input.value);
            pingNote.hidden = count <= maxPings;
            pingNote.textContent = pingNote.hidden
                ? ""
                : `That's ${count} pings in one message. Chill down — ${maxPings} or fewer, so nobody gets spammed.`;
            button.disabled = sendingNow.has(key) || !pingNote.hidden;
        };
        const form = element("form", {
            className: "channel-send",
            onsubmit: async (event) => {
                event.preventDefault();
                const text = input.value.trim();
                // sendingNow outlives a redraw, so clicking again while the first is on its way does nothing
                if ((!text && !quoting && attaching?.state !== "ready") || sendingNow.has(key)) return;
                // A picture still on its way: wait for it rather than sending the words without it
                if (attaching && attaching.state !== "ready") return;
                // Enter sends too, so the count is checked here as well as on the button
                if (tooManyPings()) {
                    checkPings();
                    input.focus();
                    return;
                }
                sendingNow.add(key);
                suggestions.hidden = true;
                const quote = quoting;
                const picture = attaching?.state === "ready" ? attaching.image : null;
                // Yours shows straight away, in italics, before GitHub has heard about it
                const mineNow = {
                    id: `sending-${Date.now().toString(36)}`,
                    author: me(),
                    text,
                    date: new Date().toISOString(),
                    pending: true,
                    ...(quote ? { quote } : {}),
                    ...(picture ? { image: picture } : {})
                };
                outgoing.set(key, [...(outgoing.get(key) || []), mineNow]);
                input.value = "";
                quoting = null;
                if (attaching?.preview) URL.revokeObjectURL(attaching.preview);
                attaching = null;
                drafts.delete(key);
                render();
                try {
                    await store.postChannelMessage(channel.id, text, threadId, {
                        ...(quote ? { quote } : {}),
                        ...(picture ? { image: picture } : {})
                    });
                    status.textContent = "";
                } catch (error) {
                    status.textContent = `Couldn't send: ${error.message}`;
                    // Put the words back so nothing is lost. The picture is already uploaded, so it only
                    // has to be hung back on the box rather than sent up again.
                    drafts.set(key, text);
                    quoting = quote;
                    if (picture) attaching = { state: "ready", name: picture.name, url: picture.url, preview: picture.url, image: picture };
                } finally {
                    outgoing.set(key, (outgoing.get(key) || []).filter((item) => item !== mineNow));
                    sendingNow.delete(key);
                }
                await load(true);
            }
        }, input, button);
        // Says you're typing at most once per burst; the mark runs out by itself, so stopping costs nothing
        input.addEventListener("input", () => {
            drafts.set(`${channel.id}|${threadId}`, input.value);
            if (input.value.trim()) store.markChannelPresence(channel.id, { typing: true });
            showSuggestions();
            checkPings();
        });
        // A picture on the clipboard is taken as an attachment; anything else pastes as usual
        input.addEventListener("paste", (event) => {
            const file = [...(event.clipboardData?.items || [])]
                .filter((item) => item.kind === "file" && /^image\//.test(item.type))
                .map((item) => item.getAsFile())
                .find(Boolean);
            if (!file) return;
            event.preventDefault();
            if (attaching?.preview) URL.revokeObjectURL(attaching.preview);
            // Shown from the local copy at once; the upload catches up behind it
            attaching = { state: "uploading", name: file.name || "Pasted picture", preview: URL.createObjectURL(file) };
            render();
            store.uploadChannelImage(channel.id, file).then((image) => {
                if (!attaching || attaching.state !== "uploading") return;
                attaching = { ...attaching, state: "ready", url: image.url, image };
                render();
            }).catch((error) => {
                if (!attaching || attaching.state !== "uploading") return;
                attaching = { ...attaching, state: "failed", error: error.message };
                render();
            });
        });
        // Enter sends, Shift+Enter starts a new line
        input.addEventListener("keydown", (event) => {
            if (event.key === "Tab" && !suggestions.hidden && matching().length) {
                event.preventDefault();
                choose(matching()[0]);
                return;
            }
            if (event.key === "Escape") suggestions.hidden = true;
            if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                form.requestSubmit();
            }
        });
        checkPings();
        // The picture waiting to go, with a way to drop it again
        const attachmentChip = () => {
            if (!attaching) return null;
            const drop = element("button", {
                type: "button", className: "channel-quote-drop", text: "×",
                title: "Don't send this picture", "aria-label": "Don't send this picture",
                onclick: () => {
                    if (attaching?.preview) URL.revokeObjectURL(attaching.preview);
                    attaching = null;
                    render();
                }
            });
            return element("div", { className: `channel-attachment is-${attaching.state}` },
                attaching.preview ? element("img", { src: attaching.preview, alt: "" }) : null,
                element("span", { className: "channel-attachment-text" },
                    attaching.state === "uploading" ? "Adding the picture…"
                        : attaching.state === "failed" ? `That picture wasn't added: ${attaching.error}`
                        : "Picture ready — it goes with your next message."),
                drop);
        };
        return element("div", { className: "channel-send-area" },
            quoting
                ? element("div", { className: "channel-quoting" },
                    element("blockquote", { className: "channel-quote" },
                        element("span", { className: "channel-quote-who", text: `Replying to ${quoting.author}` }),
                        element("span", { className: "channel-quote-text", text: quoting.text.slice(0, 200) })),
                    element("button", { type: "button", className: "channel-quote-drop", text: "×", title: "Don't quote this", "aria-label": "Don't quote this", onclick: () => { quoting = null; render(); } }))
                : null,
            attachmentChip(),
            suggestions, pingNote, form);
    }

    function panel() {
        if (!store.isSignedIn()) {
            return element("section", { className: "comms-panel" },
                element("p", {}, element("a", { href: store.loginHref(), text: "Log in" }, ), " to read and send messages."));
        }
        const channel = channels.find((item) => item.id === openId);
        if (!channel) {
            return element("section", { className: "comms-panel comms-panel-empty" },
                element("p", { text: loading ? "Loading…" : "Pick a channel on the left, or press + to start one." }));
        }
        markRead(channel);
        // Tell the others you've read it, once per visit rather than once per message. Nothing is saved when the
        // newest message is your own, since everyone knows you've seen that.
        const newest = [...(channel.messages || []), ...(channel.threads || []).flatMap((thread) => thread.posts || [])]
            .sort((a, b) => (a.date || "").localeCompare(b.date || "")).at(-1);
        if (newest && key(newest.author) !== key(me())) store.markChannelPresence(channel.id, { read: store.lastChannelDate(channel) });
        const members = (channel.members || []).length;
        const thread = openThread ? (channel.threads || []).find((item) => item.id === openThread) : null;
        const visiting = !(channel.members || []).includes(key(me()));
        const canStyle = isMine(channel) || store.isAdmin();
        const banner = Boolean(channel.banner || channel.icon);
        // The name, who's in it and the settings sit on one line, in the banner when there is one, so the
        // messages get the height instead
        const whoLine = element("span", { className: "channel-members", title: (channel.members || []).join(", ") },
            `${channel.by} · ${members} ${members === 1 ? "person" : "people"}`,
            visiting ? element("span", { className: "channel-visiting", text: " · admin view" }) : null,
            thread ? element("span", { className: "channel-thread-head", text: ` · thread by ${thread.by}` }) : null);
        return element("section", { className: "comms-panel" },
            element("div", {
                className: `channel-head${banner ? " has-banner" : ""}`,
                style: banner ? `background-color:${channel.banner || "#1b6b80"}` : null
            },
                element("span", { className: "channel-head-icon", "aria-hidden": "true", text: channel.icon || "#" }),
                element("span", { className: "channel-head-text" },
                    element("span", { className: "channel-title", text: thread ? thread.title : channel.name }),
                    whoLine),
                channelMenu(channel, canStyle)),
            pingSpamNotice(channel),
            // A full list means older ones went to the archive
            (thread ? (thread.posts || []).length : (channel.messages || []).length) >= store.liveMessages
                ? olderButton(channel, thread ? thread.id : "")
                : null,
            messageList(channel, [
                ...(older.get(`${channel.id}|${thread ? thread.id : ""}`) || []),
                ...(thread ? thread.posts || [] : channel.messages || []),
                // Still on their way; left out once the saved copy holds them
                ...(outgoing.get(boxKey(channel.id, thread ? thread.id : "")) || [])
                    .filter((waiting) => !(thread ? thread.posts || [] : channel.messages || []).some((saved) => saved.text === waiting.text && saved.author === waiting.author))
            ],
                thread ? "No replies in this thread yet." : "No messages yet. Say something."),
            typingLine(channel),
            sendBox(channel, thread ? thread.id : ""));
    }

    function render() {
        if (sidebarOnly) {
            sidebarBox.replaceChildren(...sidebar());
            return;
        }
        // A refresh in the background shouldn't move the cursor or jump the messages
        const box = app.querySelector(".channel-send textarea");
        const caret = box === document.activeElement ? { start: box.selectionStart, end: box.selectionEnd } : null;
        const list = app.querySelector(".channel-messages");
        const atBottom = list ? list.scrollTop + list.clientHeight >= list.scrollHeight - 30 : true;
        const scrolled = list ? list.scrollTop : 0;
        sidebarBox.replaceChildren(...sidebar());
        // replaceChildren would print the word "null", so empty slots are dropped first
        app.replaceChildren(...[
            // The explanation is only worth the space before you've picked a channel
            openId && channels.some((item) => item.id === openId)
                ? null
                : element("p", { className: "wiki-dialog-hint comms-intro", text: "Everything on the wiki people talk through. Channels are private group chats: only the people added to one can see it on the wiki." }),
            status,
            panel()
        ].filter(Boolean));
        const freshList = app.querySelector(".channel-messages");
        if (freshList) freshList.scrollTop = atBottom ? freshList.scrollHeight : scrolled;
        const freshBox = app.querySelector(".channel-send textarea");
        if (caret && freshBox) {
            freshBox.focus({ preventScroll: true });
            freshBox.setSelectionRange(caret.start, caret.end);
        }
    }

    render();
    fetch("accounts.json", { cache: "no-cache" }).then((response) => response.ok ? response.json() : {})
        .then((data) => {
            accountNames = Object.values(data.accounts || {}).map((account) => account.name).filter(Boolean).sort((a, b) => a.localeCompare(b));
            render();
        })
        .catch(() => {
            // Without the list of accounts a channel can still be made, just with nobody else in it yet.
        });
    if (store.isSignedIn()) {
        load();
        // Other people's messages turn up without reloading
        store.watchJson(store.channelsFile, () => load(true));
        // Without the write server the marks live in a file of their own, so it's watched
        if (!store.usingWriteServer()) {
            store.watchJson(store.channelPresenceFile, (data) => {
                presence = data.channels || {};
                render();
            });
        }
        // Typing marks run out on their own, so the line clears itself without anyone saving
        setInterval(() => {
            if (document.querySelector(".channel-typing") || channels.some((channel) => typingNow(channel).length)) render();
        }, 5000);
    } else {
        loading = false;
        render();
    }
})();
