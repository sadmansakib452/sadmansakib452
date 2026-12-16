import fs from "node:fs";

const USERNAME = "sadmansakib452";
const TOKEN = process.env.GITHUB_TOKEN || "";

const headers = {
  "User-Agent": "sadmansakib452-profile-updater",
  Accept: "application/vnd.github+json",
  ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
};

async function getJson(url) {
  const res = await fetch(url, { headers });
  if (!res.ok) {
    throw new Error(`GitHub API ${res.status} for ${url}`);
  }
  return res.json();
}

function makeBar(pct, width = 16) {
  const filled = Math.round((pct / 100) * width);
  return "█".repeat(filled) + "░".repeat(Math.max(0, width - filled));
}

async function main() {
  const [user, repos] = await Promise.all([
    getJson(`https://api.github.com/users/${USERNAME}`),
    getJson(
      `https://api.github.com/users/${USERNAME}/repos?per_page=100&sort=pushed&type=owner`
    ),
  ]);

  const ownRepos = repos.filter((r) => !r.fork);
  const totalStars = ownRepos.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);

  // Count primary languages across non-fork owned repos
  const langCounts = {};
  for (const r of ownRepos) {
    if (r.language) {
      langCounts[r.language] = (langCounts[r.language] || 0) + 1;
    }
  }
  const totalWithLang = Object.values(langCounts).reduce((a, b) => a + b, 0) || 1;
  const topLangs = Object.entries(langCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([lang, count]) => {
      const pct = Math.round((count / totalWithLang) * 100);
      return `| ${lang} | \`${makeBar(pct)}\` ${pct}% (${count} repos) |`;
    });

  const updatedDate = new Date().toISOString().slice(0, 10);

  const statsBlock = [
    "| Metric | Value |",
    "| :--- | :--- |",
    `| Public Repositories | **${user.public_repos}** (${ownRepos.length} original) |`,
    `| Total Stars | **${totalStars}** |`,
    `| Followers | **${user.followers}** |`,
    `| Last Synced | \`${updatedDate}\` (auto-updated via GitHub Actions) |`,
    "",
    "**Top Languages (Original Public Repos)**",
    "",
    "| Language | Share |",
    "| :--- | :--- |",
    ...topLangs,
  ].join("\n");

  const recentRepos = ownRepos
    .filter((r) => r.name !== USERNAME)
    .slice(0, 5)
    .map((r) => {
      const pushed = (r.pushed_at || "").slice(0, 10);
      const lang = r.language ? ` \`${r.language}\`` : "";
      const desc = r.description ? ` — ${r.description}` : "";
      return `- **[${r.name}](${r.html_url})**${lang} *(updated ${pushed})*${desc}`;
    });

  const activityBlock = recentRepos.join("\n");

  let readme = fs.readFileSync("README.md", "utf8");
  readme = readme.replace(
    /<!-- STATS:START -->[\s\S]*?<!-- STATS:END -->/,
    `<!-- STATS:START -->\n${statsBlock}\n<!-- STATS:END -->`
  );
  readme = readme.replace(
    /<!-- ACTIVITY:START -->[\s\S]*?<!-- ACTIVITY:END -->/,
    `<!-- ACTIVITY:START -->\n${activityBlock}\n<!-- ACTIVITY:END -->`
  );

  fs.writeFileSync("README.md", readme, "utf8");
  console.log("README.md updated successfully.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
