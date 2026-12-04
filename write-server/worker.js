// Strawberry MC wiki: the write server (stage 2 of the hosting plan).
//
// Why it exists. Every save on the wiki is a commit, and chat makes a lot of saves: on a busy day the
// channels made 345 of the wiki's 408 commits. This server stands between the wiki and GitHub for the two
// things people do most, so they stop costing a commit each:
//
//   * Messages and reactions are held here and written to GitHub together, once a minute, in one commit.
//   * Typing marks and read receipts never reach GitHub at all. They live here and expire on their own.
//
// Everything else (making a channel, adding people, threads, deletes) still goes straight to GitHub from the
// browser: those happen a few times a day, so they aren't worth the trouble.
//
// Reading. The wiki asks this server for the channels, and gets GitHub's copy with anything not yet written
// folded in, so a message still appears for everyone within a few seconds. If this server can't be reached,
// the wiki falls back to reading GitHub directly and posting there itself; nothing is lost either way.
//
// What it holds. The GitHub token lives here as a secret, not in everybody's browser. Callers prove they
// belong by sending the shared key (WIKI_KEY), which only allows the handful of chat actions below.
//
// Setting it up is in README.md next to this file.

const PENDING = "pending";          // chat actions waiting to be written to GitHub
const PRESENCE = "presence";        // who's typing and who has read what; never written to GitHub
const CHANNELS_FILE = "channels.json";
const TYPING_WINDOW = 45000;        // a typing mark counts for this long
const PRESENCE_WINDOW = 7 * 864e5;  // read marks older than a week are dropped

const json = (body, status = 200) => new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...cors() }
});

// The wiki is served from GitHub Pages, so it's a different address to this one
function cors(origin = "*") {
    return {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Headers": "Content-Type, X-Wiki-Key",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Max-Age": "86400"
    };
}

async function github(env, path, options = {}) {
    const response = await fetch(`https://api.github.com/repos/${env.REPO}/${path}`, {
        ...options,
        headers: {
            Accept: "application/vnd.github+json",
            Authorization: `Bearer ${env.GITHUB_TOKEN}`,
            "User-Agent": "strawberry-wiki-write-server",
            "X-GitHub-Api-Version": "2022-11-28",
            ...(options.body ? { "Content-Type": "application/json" } : {})
        }
    });
    if (!response.ok) throw new Error(`GitHub said ${response.status}`);
    return response.json();
}

async function readChannels(env) {
    const file = await github(env, `contents/${CHANNELS_FILE}?ref=${env.BRANCH || "main"}`);
    const text = new TextDecoder().decode(Uint8Array.from(atob(file.content.replace(/\s/g, "")), (c) => c.charCodeAt(0)));
    return { data: JSON.parse(text), sha: file.sha };
}

// Applies one waiting action to the channels. Anything that no longer fits (a deleted channel, say) is
// quietly skipped, so one stale action can't hold up the rest.
function apply(data, action) {
    const channel = (data.channels || []).find((item) => item.id === action.channelId);
    if (!channel) return false;
    const list = action.threadId
        ? (channel.threads || []).find((thread) => thread.id === action.threadId)?.posts
        : (channel.messages = channel.messages || []);
    if (!list) return false;
    if (action.op === "message") {
        if (list.some((item) => item.id === action.message.id)) return false;
        list.push(action.message);
        return true;
    }
    if (action.op === "react") {
        const message = list.find((item) => item.id === action.messageId);
        if (!message) return false;
        message.reactions = message.reactions || {};
        const people = message.reactions[action.reaction] || [];
        message.reactions[action.reaction] = action.on
            ? [...new Set([...people, action.person])]
            : people.filter((person) => person !== action.person);
        if (!message.reactions[action.reaction].length) delete message.reactions[action.reaction];
        if (!Object.keys(message.reactions).length) delete message.reactions;
        return true;
    }
    return false;
}

const freshPresence = (people) => Object.fromEntries(Object.entries(people || {}).map(([channelId, list]) => [
    channelId,
    Object.fromEntries(Object.entries(list).filter(([, item]) => {
        if (item.typing && Date.now() - Date.parse(item.typing) > TYPING_WINDOW) delete item.typing;
        return item.typing || (item.read && Date.now() - Date.parse(item.read) < PRESENCE_WINDOW);
    }))
]).filter(([, list]) => Object.keys(list).length));

export default {
    async fetch(request, env, ctx) {
        const url = new URL(request.url);
        if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors() });

        // Everything needs the shared key, so this can't be used by anyone who happens to find it
        const key = request.headers.get("X-Wiki-Key") || url.searchParams.get("key");
        if (!env.WIKI_KEY || key !== env.WIKI_KEY) return json({ error: "Not allowed." }, 403);

        try {
            if (url.pathname === "/state") {
                const [{ data }, pending, people] = await Promise.all([
                    readChannels(env),
                    env.WIKI.get(PENDING, "json"),
                    env.WIKI.get(PRESENCE, "json")
                ]);
                // GitHub's copy plus everything not written yet, so nobody waits for the next commit
                for (const action of pending || []) apply(data, action);
                return json({ channels: data.channels || [], presence: freshPresence(people), waiting: (pending || []).length });
            }

            if (url.pathname === "/presence" && request.method === "POST") {
                const { channelId, person, name, typing, read } = await request.json();
                if (!channelId || !person) return json({ error: "Which channel and who?" }, 400);
                const people = (await env.WIKI.get(PRESENCE, "json")) || {};
                const list = people[channelId] = people[channelId] || {};
                const was = list[person] || {};
                list[person] = {
                    name: name || was.name || person,
                    ...(typing ? { typing: new Date().toISOString() } : was.typing ? { typing: was.typing } : {}),
                    ...(read && read > (was.read || "") ? { read } : was.read ? { read: was.read } : {})
                };
                await env.WIKI.put(PRESENCE, JSON.stringify(freshPresence(people)));
                return json({ ok: true });
            }

            if (url.pathname === "/op" && request.method === "POST") {
                const action = await request.json();
                if (!["message", "react"].includes(action.op)) return json({ error: "That isn't something this server does." }, 400);
                if (!action.channelId) return json({ error: "Which channel?" }, 400);
                if (action.op === "message" && (!action.message?.id || !action.message?.author)) return json({ error: "That message is missing its id or author." }, 400);
                const pending = (await env.WIKI.get(PENDING, "json")) || [];
                pending.push({ ...action, queued: new Date().toISOString() });
                await env.WIKI.put(PENDING, JSON.stringify(pending));
                return json({ ok: true, waiting: pending.length });
            }

            return json({ error: "No such thing here." }, 404);
        } catch (error) {
            return json({ error: error.message }, 502);
        }
    },

    // Runs on the timer in wrangler.toml: everything waiting goes to GitHub in one commit
    async scheduled(event, env, ctx) {
        const pending = (await env.WIKI.get(PENDING, "json")) || [];
        if (!pending.length) return;
        const { data, sha } = await readChannels(env);
        let changed = 0;
        for (const action of pending) {
            if (apply(data, action)) changed++;
        }
        if (changed) {
            const text = `${JSON.stringify(data, null, 1)}\n`;
            await github(env, `contents/${CHANNELS_FILE}`, {
                method: "PUT",
                body: JSON.stringify({
                    message: "Update channels",
                    content: btoa(String.fromCharCode(...new TextEncoder().encode(text))),
                    branch: env.BRANCH || "main",
                    sha
                })
            });
        }
        // Only clear what was actually looked at, so anything added mid-flush waits for the next run
        const left = (await env.WIKI.get(PENDING, "json")) || [];
        await env.WIKI.put(PENDING, JSON.stringify(left.slice(pending.length)));
    }
};
