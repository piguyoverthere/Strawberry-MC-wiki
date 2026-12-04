// Communications: one place for the wiki's talking parts. The sidebar links the open pages (Ideas, Threads &
// Debates, To Do and so on) and lists your private channels; the panel on the right is the channel you picked.
// Channels live in channels.json and are only shown to their members. See channelMembership in wiki-editor.js.
(() => {
    const app = document.querySelector("#communications-app");
    const store = window.wikiStore;
    if (!app || !store) {
        return;
    }

    const readKey = "strawberry-wiki-channels-read";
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
    let accountNames = [];
    let openId = new URLSearchParams(location.hash.slice(1)).get("channel") || "";
    let openThread = "";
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
    const key = (name) => String(name || "").trim().toLowerCase();
    const me = () => store.getAuthor();
    const isMine = (channel) => key(channel.by) === key(me());
    const formatTime = (value) => new Date(value).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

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
        const since = readRead()[channel.id] || "";
        const mine = key(me());
        return [...(channel.messages || []), ...(channel.threads || []).flatMap((thread) => thread.posts || [])]
            .filter((message) => message.date > since && key(message.author) !== mine).length;
    }

    async function load(keepStatus = false) {
        try {
            presence = await fetch(store.channelPresenceFile, { cache: "no-cache" })
                .then((response) => response.ok ? response.json() : {})
                .then((data) => data.channels || {})
                .catch(() => presence);
            channels = await store.readChannels();
            if (openId && !channels.some((channel) => channel.id === openId)) openId = "";
            if (!keepStatus) status.textContent = "";
        } catch (error) {
            status.textContent = `Couldn't load your channels: ${error.message}`;
        }
        loading = false;
        render();
    }

    async function act(work, done) {
        status.textContent = "Saving…";
        try {
            await work();
            await load(true);
            status.textContent = done || "";
        } catch (error) {
            status.textContent = `Couldn't save: ${error.message}`;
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
        const form = element("form", {
            method: "dialog",
            onsubmit: async (event) => {
                event.preventDefault();
                try {
                    await onSubmit(close);
                } catch (failure) {
                    error.textContent = failure.message;
                }
            }
        },
        element("h2", { text: title }), ...body, error,
        element("div", { className: "wiki-dialog-actions" },
            element("button", { type: "button", text: "Cancel", onclick: close }),
            element("button", { type: "submit", className: "wiki-primary", text: submitLabel })));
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
            const id = await store.createChannel(name.value, picker.chosen());
            close();
            openId = id;
            await act(() => Promise.resolve(), "Channel created.");
        });
    }

    function editMembers(channel) {
        const picker = memberPicker(channel.members || []);
        dialog(`Who's in ${channel.name}`, [
            element("p", { className: "wiki-dialog-hint", text: "Taking someone out stops them seeing the channel on the wiki, but they may have read it already." }),
            picker.list
        ], "Save", async (close) => {
            await store.setChannelMembers(channel.id, picker.chosen());
            close();
            await act(() => Promise.resolve(), "Saved who's in the channel.");
        });
    }

    function newThread(channel) {
        const title = element("input", { type: "text", maxlength: "80", required: true, placeholder: "Texture pack plans" });
        dialog(`New thread in ${channel.name}`, [
            element("label", {}, "Thread title", title),
            element("p", { className: "wiki-dialog-hint", text: "A thread keeps one subject's messages together. Everyone in the channel can reply in it." })
        ], "Add thread", async (close) => {
            const id = await store.addChannelThread(channel.id, title.value);
            close();
            openThread = id;
            await act(() => Promise.resolve(), "Thread added.");
        });
    }

    // Sidebar ---------------------------------------------------------------------------------
    function sidebar() {
        const signedIn = store.isSignedIn();
        const channelList = channels.map((channel) => {
            const unread = unreadCount(channel);
            return element("li", {},
                element("button", {
                    type: "button",
                    className: `channel-link${channel.id === openId ? " is-current" : ""}`,
                    "aria-current": channel.id === openId ? "true" : null,
                    onclick: () => {
                        openId = channel.id;
                        openThread = "";
                        markRead(channel);
                        history.replaceState(null, "", `#${new URLSearchParams({ channel: channel.id })}`);
                        render();
                    }
                },
                element("span", { className: "channel-hash", "aria-hidden": "true", text: "#" }),
                element("span", { className: "channel-link-name", text: channel.name }),
                unread ? element("span", { className: "channel-unread", text: String(unread), title: `${unread} new message${unread === 1 ? "" : "s"}` }) : null));
        });
        return element("aside", { className: "comms-sidebar", "aria-label": "Communications" },
            element("h2", { className: "comms-heading", text: "Pages" }),
            element("ul", { className: "comms-pages" }, ...pages.map(([href, text]) =>
                element("li", {}, element("a", { href, text })))),
            element("div", { className: "comms-channels-head" },
                element("h2", { className: "comms-heading", text: "Channels" }),
                signedIn ? element("button", { type: "button", className: "channel-add", title: "New channel", "aria-label": "New channel", text: "+", onclick: newChannel }) : null),
            signedIn
                ? (channelList.length
                    ? element("ul", { className: "comms-channel-list" }, ...channelList)
                    : element("p", { className: "comms-empty", text: loading ? "Loading…" : "No channels yet. Press + to start one." }))
                : element("p", { className: "comms-empty" },
                    element("a", { href: store.loginHref(), text: "Log in" }), " to use channels."));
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

    function messageList(channel, messages, emptyText) {
        if (!messages.length) return element("p", { className: "comms-empty", text: emptyText });
        const lastMine = [...messages].reverse().find((message) => key(message.author) === key(me()));
        return element("ol", { className: "channel-messages" }, ...messages.map((message) => {
            const mine = key(message.author) === key(me());
            const seen = mine && message === lastMine ? readBy(channel, message) : [];
            // Only the newest message you sent carries a status, so the list stays readable
            const statusText = mine && message === lastMine
                ? (message.pending ? "Sending…" : seen.length ? `Read by ${seen.join(", ")}` : "Delivered")
                : "";
            return element("li", { className: `channel-message${message.pending ? " is-pending" : ""}` },
                element("div", { className: "idea-meta" },
                    element("span", { className: "idea-author", text: message.author }),
                    " · ",
                    element("time", { datetime: message.date, text: formatTime(message.date) })),
                element("div", { className: "channel-text", text: message.text }),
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
        const input = element("textarea", { rows: "2", maxlength: "4000", placeholder: threadId ? "Reply in this thread…" : `Message ${channel.name}…`, "aria-label": "Your message" });
        const button = element("button", { type: "submit", className: "wiki-primary-button", text: "Send" });
        const form = element("form", {
            className: "channel-send",
            onsubmit: async (event) => {
                event.preventDefault();
                const text = input.value.trim();
                if (!text || button.disabled) return;
                button.disabled = true;
                try {
                    await store.postChannelMessage(channel.id, text, threadId);
                    input.value = "";
                    await load(true);
                    status.textContent = "";
                } catch (error) {
                    status.textContent = `Couldn't send: ${error.message}`;
                }
                button.disabled = false;
            }
        }, input, button);
        // Says you're typing at most once per burst; the mark runs out by itself, so stopping costs nothing
        input.addEventListener("input", () => {
            if (input.value.trim()) store.markChannelPresence(channel.id, { typing: true });
        });
        // Enter sends, Shift+Enter starts a new line
        input.addEventListener("keydown", (event) => {
            if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                form.requestSubmit();
            }
        });
        return form;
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
        return element("section", { className: "comms-panel" },
            element("div", { className: "channel-head" },
                element("h2", { className: "channel-title" },
                    element("span", { className: "channel-hash", "aria-hidden": "true", text: "#" }), channel.name),
                element("span", { className: "channel-tools" },
                    isMine(channel) ? element("button", { type: "button", text: "New thread", onclick: () => newThread(channel) }) : null,
                    isMine(channel) || store.isAdmin() ? element("button", { type: "button", text: "Members", onclick: () => editMembers(channel) }) : null,
                    isMine(channel) || store.isAdmin()
                        ? element("button", { type: "button", className: "channel-danger", text: "Delete", onclick: () => {
                            if (!window.confirm(`Delete the channel "${channel.name}" and all its messages for everyone?`)) return;
                            openId = "";
                            act(() => store.deleteChannel(channel.id), "Channel deleted.");
                        } })
                        : element("button", { type: "button", className: "channel-danger", text: "Leave", onclick: () => {
                            if (!window.confirm(`Leave "${channel.name}"? You won't see it any more unless someone adds you back.`)) return;
                            openId = "";
                            act(() => store.leaveChannel(channel.id), "You left the channel.");
                        } }))),
            element("p", { className: "idea-meta channel-members" },
                `Started by ${channel.by} · ${members} ${members === 1 ? "person" : "people"}: ${(channel.members || []).join(", ")}`,
                visiting ? element("span", { className: "channel-visiting", text: " · you're seeing this as an admin, not a member" }) : null),
            (channel.threads || []).length
                ? element("div", { className: "channel-threads" },
                    element("button", {
                        type: "button", className: `channel-thread-tab${thread ? "" : " is-current"}`, text: "Main chat",
                        onclick: () => { openThread = ""; render(); }
                    }),
                    ...(channel.threads || []).map((item) => element("button", {
                        type: "button",
                        className: `channel-thread-tab${thread?.id === item.id ? " is-current" : ""}`,
                        text: `${item.title} (${(item.posts || []).length})`,
                        onclick: () => { openThread = item.id; render(); }
                    })))
                : null,
            thread
                ? element("p", { className: "idea-meta", text: `Thread started by ${thread.by} on ${formatTime(thread.date)}` })
                : null,
            // A full list means older ones went to the archive
            (thread ? (thread.posts || []).length : (channel.messages || []).length) >= store.liveMessages
                ? olderButton(channel, thread ? thread.id : "")
                : null,
            messageList(channel, [...(older.get(`${channel.id}|${thread ? thread.id : ""}`) || []), ...(thread ? thread.posts || [] : channel.messages || [])],
                thread ? "No replies in this thread yet." : "No messages yet. Say something."),
            typingLine(channel),
            sendBox(channel, thread ? thread.id : ""));
    }

    function render() {
        app.replaceChildren(
            element("p", { className: "wiki-dialog-hint comms-intro", text: "Everything on the wiki people talk through. Channels are private group chats: only the people added to one can see it on the wiki." }),
            status,
            element("div", { className: "comms-layout" }, sidebar(), panel()));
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
        store.watchJson(store.channelPresenceFile, (data) => {
            presence = data.channels || {};
            render();
        });
        // Typing marks run out on their own, so the line clears itself without anyone saving
        setInterval(() => {
            if (document.querySelector(".channel-typing") || channels.some((channel) => typingNow(channel).length)) render();
        }, 5000);
    } else {
        loading = false;
        render();
    }
})();
