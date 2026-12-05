# The wiki's write server

Stage 2 of the hosting plan. It sits between the wiki and GitHub so that chatting stops making a commit
every few seconds.

## What it changes

| | Before | After |
|---|---|---|
| A message or reaction | one commit each | held here, written together once a minute in one commit |
| Typing marks and read receipts | one commit each (208 in a day) | kept here only, never committed |
| Making channels, threads, members, deletes | one commit each | unchanged; they happen a few times a day |
| How fast a message reaches others | a few seconds | a few seconds (the wiki reads this server, not just GitHub) |

On the busiest day so far this would have turned 345 channel commits into roughly 60.

## Setting it up through the Cloudflare website

This way needs nothing installed. (The other way needs Node 18 or newer; this Mac has Node 8, which is too
old for Cloudflare's command line tool.)

1. **Make the Worker.** At [dash.cloudflare.com](https://dash.cloudflare.com), go to **Compute (Workers)** →
   **Create** → **Start from Hello World** → **Deploy**. Name it `strawberry-wiki-write-server`.

2. **Paste the code.** Open the Worker → **Edit code**. Delete what's there, paste all of `worker.js` from
   this folder, and press **Deploy**.

3. **Make the store it keeps chat in.** In the left menu: **Storage & Databases** → **KV** → **Create**.
   Call it `wiki`. Then back in the Worker: **Settings** → **Bindings** → **Add** → **KV namespace**, with
   the variable name `WIKI` pointing at it.

4. **Add the two plain settings.** Still under **Settings** → **Variables and Secrets**, add:

   | Name | Type | Value |
   |---|---|---|
   | `REPO` | Text | `piguyoverthere/Strawberry-MC-wiki` |
   | `BRANCH` | Text | `main` |

5. **Add the two secrets**, same place, but choose **Secret** so they stay hidden:

   | Name | Value |
   |---|---|
   | `GITHUB_TOKEN` | a **fresh** fine-grained GitHub token for this repository with **Contents: Read and write** |
   | `WIKI_KEY` | any long random text you make up |

6. **Set the timer.** **Settings** → **Trigger Events** → **Add** → **Cron Trigger**, set to `* * * * *`
   (every minute). This is what writes the waiting messages to GitHub.

7. **Deploy** again, and copy the address it shows, like
   `https://strawberry-wiki-write-server.<your-name>.workers.dev`.

8. **Tell the wiki.** Admin panel → **Write server**: paste the address, the same `WIKI_KEY`, and the wiki
   password. The wiki keeps the key locked with that password, the way it keeps the GitHub token.

## Setting it up from the command line instead

Needs Node 18+. From this folder: `npx wrangler login`, then
`npx wrangler kv namespace create WIKI` (paste the id it prints into `wrangler.toml`), then
`npx wrangler secret put GITHUB_TOKEN` and `npx wrangler secret put WIKI_KEY`, then `npx wrangler deploy`.
Finish with step 8 above.

## Checking it works

    curl -H "X-Wiki-Key: YOUR_KEY" https://YOUR-ADDRESS/state

It answers with the channels and how many messages are waiting to be written. The Admin panel's **Site
health** box also shows whether the wiki is using it.

## If it stops working

Nothing breaks. When the wiki can't reach this server it reads GitHub directly and posts there itself,
exactly as it did before. Chat keeps working; it just costs a commit per message again until the server is
back. Anything already waiting here is written on the next run.
