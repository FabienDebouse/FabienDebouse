// Reads the profile numbers from the GitHub GraphQL API.
// Private repository names never leave this module: only totals and percentages are returned.
const API = "https://api.github.com/graphql";
const DAY = 86_400_000;

async function gql(token, query, variables) {
  const response = await fetch(API, {
    method: "POST",
    headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  const payload = await response.json();
  if (!response.ok || payload.errors) throw new Error(`GitHub API: ${JSON.stringify(payload.errors ?? payload)}`);
  return payload.data;
}

async function fetchRepositories(token, login) {
  const repositories = [];
  let createdAt;
  for (let cursor = null, more = true; more; ) {
    const { user } = await gql(
      token,
      `query($login: String!, $cursor: String) {
        user(login: $login) {
          createdAt
          repositories(ownerAffiliations: OWNER, isFork: false, first: 100, after: $cursor) {
            pageInfo { hasNextPage endCursor }
            nodes {
              name isPrivate stargazerCount pushedAt
              languages(first: 20, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name color } } }
            }
          }
        }
      }`,
      { login, cursor },
    );
    createdAt = user.createdAt;
    repositories.push(...user.repositories.nodes);
    more = user.repositories.pageInfo.hasNextPage;
    cursor = user.repositories.pageInfo.endCursor;
  }
  return { createdAt, repositories };
}

/** Every day since the account exists; the API only answers one year at a time. */
async function fetchDays(token, login, createdAt) {
  const now = new Date();
  const first = new Date(createdAt).getUTCFullYear();
  const years = Array.from({ length: now.getUTCFullYear() - first + 1 }, (_, i) => first + i);
  const answers = await Promise.all(
    years.map((year) =>
      gql(
        token,
        `query($login: String!, $from: DateTime!, $to: DateTime!) {
          user(login: $login) {
            contributionsCollection(from: $from, to: $to) {
              contributionCalendar { weeks { contributionDays { date contributionCount } } }
            }
          }
        }`,
        { login, from: `${year}-01-01T00:00:00Z`, to: `${year}-12-31T23:59:59Z` },
      ),
    ),
  );
  const today = now.toISOString().slice(0, 10);
  const days = new Map();
  for (const { user } of answers) {
    for (const { contributionDays } of user.contributionsCollection.contributionCalendar.weeks) {
      for (const { date, contributionCount } of contributionDays) {
        if (date <= today) days.set(date, contributionCount);
      }
    }
  }
  return [...days].map(([date, count]) => ({ date, count })).sort((a, b) => a.date.localeCompare(b.date));
}

export function streaks(days) {
  const none = { length: 0, start: null, end: null };
  const extend = (run, date) => ({ length: run.length + 1, start: run.start ?? date, end: date });
  let longest = none;
  let current = none;
  days.forEach(({ date, count }, i) => {
    // Today still counts as pending: a streak is only lost once the day is over.
    const pending = count === 0 && i === days.length - 1;
    if (count > 0) current = extend(current, date);
    else if (!pending) current = none;
    if (current.length > longest.length) longest = current;
  });
  return { current, longest };
}

function languageShare(repositories, { maxBytes, limit }) {
  const sizes = new Map();
  for (const { size, node } of repositories.flatMap((repository) => repository.languages.edges)) {
    if (size > maxBytes) continue;
    const entry = sizes.get(node.name) ?? { size: 0, color: node.color };
    entry.size += size;
    sizes.set(node.name, entry);
  }
  const total = [...sizes.values()].reduce((sum, { size }) => sum + size, 0);
  return [...sizes]
    .map(([name, { size, color }]) => ({ name, color, percent: Math.round((size / total) * 1000) / 10 }))
    .sort((a, b) => b.percent - a.percent)
    .slice(0, limit);
}

/** The last 53 calendar weeks, starting on a Sunday like the GitHub calendar. */
function lastWeeks(days) {
  const last = days.at(-1).date;
  const sunday = Date.parse(last) - new Date(last).getUTCDay() * DAY;
  const first = new Date(sunday - 52 * 7 * DAY).toISOString().slice(0, 10);
  return days.filter(({ date }) => date >= first);
}

export async function fetchProfile(config, token, previous) {
  const { createdAt, repositories } = await fetchRepositories(token, config.login);
  const days = await fetchDays(token, config.login, createdAt);
  const { current, longest } = streaks(days);
  const year = days.slice(-365);

  // The default Actions token cannot see private repositories: keep the last complete figures.
  const complete = repositories.some(({ isPrivate }) => isPrivate) || !previous;
  const projects = {};
  for (const { id, repo } of config.projects) {
    const repository = repo && repositories.find(({ name, isPrivate }) => name === repo && !isPrivate);
    if (!repository) continue;
    projects[id] = {
      stars: repository.stargazerCount,
      pushedAt: repository.pushedAt.slice(0, 10),
      languages: languageShare([repository], { maxBytes: Infinity, limit: 3 }),
    };
  }

  return {
    total: days.reduce((sum, { count }) => sum + count, 0),
    since: createdAt.slice(0, 10),
    year: {
      contributions: year.reduce((sum, { count }) => sum + count, 0),
      activeDays: year.filter(({ count }) => count > 0).length,
      bestDay: Math.max(...year.map(({ count }) => count)),
    },
    currentStreak: current,
    longestStreak: longest,
    repositories: complete ? repositories.length : previous.repositories,
    languages: complete
      ? languageShare(repositories, { maxBytes: config.maxLanguageBytesPerRepo, limit: 8 })
      : previous.languages,
    projects,
    days: lastWeeks(days),
  };
}
