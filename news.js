const newsArticles = [
    { title: "Summary for aadi", author: "Eric", date: "2026-12-30", href: "news-eric-summary-for-aadi.html", summary: "while(true) {Summary(summary(summary))}" },
    { title: "Request for summary", author: "aadi", date: "2026-12-25", href: "news-aadi-request-for-summary.html", summary: "can you all summarize wut happened while i (aadi but on an alt b/c i forgot my password so can you approve temp eric?) was gone? i know you are buried in 300 ft of snow rn tho so..." },
    { title: "SAI HAS TYPE 2 DIABETES FROM RED VELVET COOKIE 🥳🙌🥳🙌🎂🎇🍾", author: "Eric", date: "2026-12-17", href: "news-eric-sai-has-type-2-diabetes-from-red-velvet-cookie.html", summary: "" },
    { title: "ਮੁੰਡਿਆਂ ਤੋਂ ਬਚ1ਕੇ ਰਹੀਂ ਨੀ ਤੂੰ ਹੁਣੇ ਹੁਣੇ ਹੋਈ ਮੁਟਿਆਰ ਮੁੰਡਿਆਂ ਤੋਂ ਬਚ ਕੇ ਰਹੀਂ ਨੀ ਤੂੰ", author: "Eric", date: "2026-12-17", href: "news-eric-1.html", summary: "ਮੁੰਡਿਆਂ ਤੋਂ ਬਚ ਕੇ ਰਹੀਂ ਨੀ" },
    { title: "who are these people?", author: "Rishaan", date: "2026-12-16", href: "news-rishaan-who-are-these-people.html", summary: "i kinda dont know who these people are as in the ones who dont use their name on the wiki. (ok fine this is unimportant but TELL ME PLEASE)" },
    { title: "THE RED VELVET COOKIE", author: "Eric", date: "2026-12-16", href: "news-eric-the-red-velvet-cookie.html", summary: "" },
    { title: "ALERT OLIVER THE CRISPER HAS JOIN THE MOD PLEASE PROCEED TO KICK HIM", author: "Sai", date: "2026-12-16", href: "news-sai-alert-oliver-the-crisper-has-join-the-mod-please-proceed-to-kick-him.html", summary: "KICK OLIVER OUT OF THE MOD HE IS VERY CRISPY ALSO ERIC STOP ADDING RANDOM PEOPLE WE WILL GET POKED AT SOME POINT" },
    { title: "BREAKING NEWS ERIC DIDN'T COME TO SCHOOL!!!!!!!!!!", author: "Sai", date: "2026-12-14", href: "news-sai-breaking-news-eric-didnt-come-to-school.html", summary: "ERIC DIDN'T COME TO SCHOOL TODAY 🥳🥳🥳🥳🥳🥳🥳🥳🥳🥳🥳🥳🥳🥳🥳" },
    { title: "Cut Down On Ideas", author: "Rishaan", date: "2026-12-03", href: "news-rishaan-cut-down-on-ideas.html", summary: "We have too many ideas" },
    { title: "RIOT ३", author: "Eric, the foots", date: "2026-12-02", href: "news-eric-the-foots-riot.html", summary: "starting new private github mod cloned from main" },
    { title: "RIOT II", author: "Sai", date: "2026-12-02", href: "news-sai-riot-ii.html", summary: "(#2 ERIC KEEPS ON ABUSING THE \"COPYRIGHT\" TO INSTILL FEAR INTO ME AND ALEX TO KEEP US FROM FIGHTING BACK IN ANY POSSIBLE WAY AS HIS REACTION IS \"I WILL JUST BAN YOU FROM THE MOD\" [This text can be found inside a comment string] HE ALWAYS MAKES UP SOME EXCUSE TO KEEP US FROM DOING ANYTHING BACK)" },
    { title: "RIOT TIME", author: "Sai", date: "2026-12-02", href: "news-sai-riot-time.html", summary: "(ERIC KEEPS ON SAYING THAT THIS IS HIS MOD JUST BECAUSE HE HAS CODING PERMITS. #1 ME (SAI) AND AADI WERE THE ONES WHO ORIGINALLY MADE THIS MOD IN THE FIRST PLACE AND ERIC IS JUST AND EXTRA SIDE OF FRIES THAT IS ON THE SIDE WHEREAS HE IS SAYING HE WAS THE OG CREATOR WHICH IS NOT TRUE IN ANY WAY" },
    { title: "[draft] I will not change my name", author: "unknown_person.123", date: "2026-12-02", href: "news-unknown-person-123-draft-i-will-not-change-my-name.html", summary: "" },
    { title: "People are making too many news articles", author: "[ANONYMOOSE]", date: "2026-12-02", href: "news-anonymoose-people-are-making-too-many-news-articles.html", summary: "Why are we doing this and not using THEADs and debates" },
    { title: "Can I be Peace maker", author: "Ansh the Chunkchu", date: "2026-12-02", href: "news-ansh-the-chunkchu-can-i-be-peace-maker.html", summary: "pleaz" },
    { title: "NO MORE RULES AADI", author: "Eric", date: "2026-12-02", href: "news-eric-no-more-rules-aadi.html", summary: "" },
    { title: "MUSHROOM Sighting", author: "Ansh the Chunkchu", date: "2026-12-02", href: "news-ansh-the-chunkchu-mushroom-sighting.html", summary: "Mushrooms have been found" },
    { title: "Hi Rishaan", author: "Ansh the Chunkchu", date: "2026-12-02", href: "news-ansh-the-chunkchu-hi-rishaan.html", summary: "Hi Rishaan" },
    { title: "[draft] Viaan Is gone Dec 4th", author: "unknown_person.123", date: "2026-12-02", href: "news-unknown-person-123-draft-viaan-is-gone-dec-4th.html", summary: "Viaan is gone away partying in india for a wedding" },
    { title: "Alex is not Krisppp", author: "Ansh the Chunkchu", date: "2026-12-02", href: "news-ansh-the-chunkchu-alex-is-not-krisppp.html", summary: "Alex is not Krispp" },
    { title: "Si is too Kirsp", author: "Ansh the Chunkchu", date: "2026-12-02", href: "news-ansh-the-chunkchu-si-is-too-kirsp.html", summary: "Si is getting krisp, si is stil being too kirsp, he is even more krisp then the the sun if it ws the most krisp possible. This is even his alphabet O B C T (or obesity) also si is a sucky cheez \nsi is more krisp the krispy fried krisp fried fry in his most krispp form and 10000x more krispp  he is s" },
    { title: "ALEX IS IN CANADA WHERE HE IS CRISPING AWAY", author: "Sai", date: "2026-11-29", href: "news-sai-alex-is-in-canada-where-he-is-crisping-away.html", summary: "Alex is crisping away because crispy fried fry the crispiest of them all went there recently and he goes there for his stinky hockey games every thursday. MAIN CONCLUSION IS ALEX WHY ARE WE BECOMING CRISPIER ON PURPOSE????????????????" },
    { title: "STOP POSTING RANDOM ****", author: "Eric", date: "2026-11-23", href: "news-eric-stop-posting-random.html", summary: "" },
    { title: "Happy News", author: "Rishaan", date: "2026-11-23", href: "news-rishaan-happy-news.html", summary: "happy news!!!!" },
    { title: "ALEX IS DELETING RANDOM STUFFY STUFF", author: "Sai", date: "2026-11-20", href: "news-sai-alex-is-deleting-random-stuffy-stuff.html", summary: "ALEX WHY ARE WE BEING CRISPY" },
    { title: "Mushroom Distribution Thread", author: "Alex", date: "2026-11-13", href: "news-alex-mushroom-distribution-thread.html", summary: "For mushroom hunters. Yeah." },
    { title: "[informal] caleb quit. sad :( sai must be bashed", author: "Aadi A", date: "2026-11-05", href: "news-aadi-a-informal-caleb-quit-sad-sai-must-be-bashed.html", summary: "caleb was good. sai bashed. sad :(" },
    { title: "This Site No Longer Syncs to Strawberry MC Wiki", author: "Eric", date: "2026-11-12", href: "news-eric-this-site-no-longer-syncs-to-strawberry-mc-wiki.html", summary: "" },
    { title: "SITE UPDATE: Comments now take less time to sync with others, allowing real-time", author: "Eric", date: "2026-11-09", href: "news-eric-site-update-comments-now-take-less-time-to-sync-with-others-allowing-real-time.html", summary: "yee foot" },
    { title: "Monthly Update on Development: November", author: "Eric", date: "2026-11-04", href: "news-eric-monthly-update-on-development-november.html", summary: "" },
];

(() => {
    const list = document.querySelector("#news-list");
    if (!list) {
        return;
    }

    const articles = [...newsArticles];

    // Articles written with the "New article" button in this browser show up here before (and right after) they are committed.
    try {
        const path = decodeURIComponent(location.pathname);
        const localPages = JSON.parse(localStorage.getItem(`strawberry-wiki-local-pages:${path.slice(0, path.lastIndexOf("/") + 1)}`) || "[]");
        for (const page of Array.isArray(localPages) ? localPages : []) {
            if (
                page &&
                page.kind === "news" &&
                typeof page.title === "string" &&
                typeof page.file === "string" &&
                /^news-[a-z0-9-]+\.html$/.test(page.file) &&
                !articles.some((article) => article.href === page.file)
            ) {
                const draft = page.href !== page.file;
                articles.push({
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
        // The committed articles still show without browser-only drafts.
    }

    articles.sort((a, b) => b.date.localeCompare(a.date));

    function formatDate(date) {
        const parsed = new Date(`${date}T00:00:00`);
        return Number.isNaN(parsed.getTime())
            ? date
            : parsed.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    }

    list.replaceChildren();
    if (articles.length === 0) {
        const empty = document.createElement("p");
        empty.textContent = "No news yet. Be the first to write an article!";
        list.append(empty);
        return;
    }

    for (const article of articles) {
        const item = document.createElement("article");
        item.className = "news-item";

        const heading = document.createElement("h2");
        const link = document.createElement("a");
        link.href = article.href;
        link.textContent = article.title;
        heading.append(link);

        const byline = document.createElement("p");
        byline.className = "news-byline";
        byline.textContent = [article.author && `By ${article.author}`, article.date && formatDate(article.date)].filter(Boolean).join(" · ");
        if (article.draft) {
            const badge = document.createElement("span");
            badge.className = "news-draft";
            badge.textContent = "Draft in this browser";
            byline.append(" ", badge);
        }

        item.append(heading, byline);
        if (article.summary) {
            const summary = document.createElement("p");
            summary.textContent = article.summary;
            item.append(summary);
        }
        list.append(item);
    }
})();
