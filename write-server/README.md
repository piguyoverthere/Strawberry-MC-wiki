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

## Setting it up

You need a free Cloudflare account (you have one) and Node installed. Run these from this folder.

1. Sign in to Cloudflare:

       npx wrangler login

2. Make the store it keeps chat in, then paste the id it prints into `wrangler.toml`:

       npx wrangler kv namespace create WIKI

3. Put in the two secrets. Wrangler asks for each value and never writes them to a file:

       npx wrangler secret put GITHUB_TOKEN
       npx wrangler secret put WIKI_KEY

   - `GITHUB_TOKEN` is a fine-grained GitHub token for this repository with **Contents: Read and write**.
     Make a fresh one rather than reusing an old one.
   - `WIKI_KEY` is any long random text you make up. The wiki keeps it locked with the wiki password, the
     same way it keeps the GitHub token today, and sends it with each request.

4. Deploy:

       npx wrangler deploy

   It prints an address like `https://strawberry-wiki-write-server.<your-name>.workers.dev`.

5. Tell the wiki about it: open the Admin panel, find **Write server** and paste in that address and the
   same `WIKI_KEY`. The wiki stores the key locked with the wiki password.

## Checking it works

    curl -H "X-Wiki-Key: YOUR_KEY" https://YOUR-ADDRESS/state

It answers with the channels and how many messages are waiting to be written. The Admin panel's **Site
health** box also shows whether the wiki is using it.

## If it stops working

Nothing breaks. When the wiki can't reach this server it reads GitHub directly and posts there itself,
exactly as it did before. Chat keeps working; it just costs a commit per message again until the server is
back. Anything already waiting here is written on the next run.
