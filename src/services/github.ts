import {
  GITHUB_PROFILE_SNAPSHOT,
  GITHUB_REPOS_SNAPSHOT,
  GITHUB_SNAPSHOT_TIMESTAMP,
} from '../data/githubSnapshot';
import type {
  GitHubProfile,
  GitHubRepoRecord,
  GitHubSyncState,
} from '../types/github';

export const GITHUB_OWNER = 'narayan-nkj';
const CACHE_STORAGE_KEY = 'narayan-city-github-codebase-v2';
const SESSION_TOKEN_KEY = 'narayan-city-session-gh-token';

const EXCLUDE_DIR_RE =
  /(^|\/)(node_modules|vendor|\.git|dist|build|\.next|out|target|__pycache__|\.venv|venv|coverage|data|datasets)\//i;
const SOURCE_EXT_RE =
  /\.(ts|tsx|js|jsx|mjs|cjs|py|html|css|scss|rs|go|java|c|cpp|h|hpp|sh|bash|zsh|sql|yml|yaml|toml|dockerfile)$/i;

const API_BASE =
  (typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_GITHUB_PROXY_URL) ||
  'https://api.github.com';

interface RawGitHubUser {
  login: string;
  name?: string | null;
  bio?: string | null;
  location?: string | null;
  blog?: string | null;
  avatar_url: string;
  html_url: string;
  public_repos: number;
  followers: number;
  following: number;
  created_at: string;
}

interface RawGitHubRepo {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  language: string | null;
  size: number;
  stargazers_count: number;
  forks_count: number;
  default_branch: string;
  created_at: string;
  updated_at: string;
  pushed_at: string;
  private?: boolean;
  visibility?: 'public' | 'private';
  archived: boolean;
  fork: boolean;
  topics?: string[];
  license?: { spdx_id?: string | null; name?: string | null } | null;
}

interface RawGitTreeResponse {
  truncated?: boolean;
  tree?: Array<{ path?: string; type?: string; size?: number }>;
}

interface StoredGitHubCache {
  profile: GitHubProfile;
  repos: GitHubRepoRecord[];
  lastSyncedAt: string;
  etag: string | null;
  excludedForkCount: number;
}

export interface GitHubSyncResult {
  profile: GitHubProfile;
  repos: GitHubRepoRecord[];
  syncState: GitHubSyncState;
}

export function isSourceCodePath(path: string): boolean {
  if (!path || EXCLUDE_DIR_RE.test(path)) return false;
  const base = path.split('/').pop() || '';
  return SOURCE_EXT_RE.test(base) || base === 'Makefile' || base === 'Dockerfile';
}

export function filterSourceTree(
  entries: Array<{ path?: string; type?: string; size?: number }>
): { sourceCodeBytes: number; sourceFileCount: number } {
  let sourceCodeBytes = 0;
  let sourceFileCount = 0;
  for (const item of entries) {
    if (item.type !== 'blob' || !item.path) continue;
    if (!isSourceCodePath(item.path)) continue;
    sourceFileCount += 1;
    sourceCodeBytes += typeof item.size === 'number' ? item.size : 0;
  }
  return { sourceCodeBytes, sourceFileCount };
}

export function getSessionToken(): string | null {
  try {
    const val = sessionStorage.getItem(SESSION_TOKEN_KEY);
    return val && val.trim().length > 0 ? val.trim() : null;
  } catch {
    return null;
  }
}

export function setSessionToken(token: string | null): void {
  try {
    if (!token || !token.trim()) {
      sessionStorage.removeItem(SESSION_TOKEN_KEY);
    } else {
      sessionStorage.setItem(SESSION_TOKEN_KEY, token.trim());
    }
  } catch {
    // Ignore storage restriction
  }
}

export function parseLinkNextUrl(linkHeader: string | null): string | null {
  if (!linkHeader) return null;
  const match = linkHeader.match(/<([^>]+)>;\s*rel="next"/i);
  return match ? match[1] : null;
}

function buildHeaders(token: string | null, etag?: string | null): HeadersInit {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (etag) headers['If-None-Match'] = etag;
  return headers;
}

function extractRateLimit(res: Response): { remaining: number | null; reset: string | null } {
  const remRaw = res.headers.get('x-ratelimit-remaining');
  const rstRaw = res.headers.get('x-ratelimit-reset');
  const remaining = remRaw !== null ? Number(remRaw) : null;
  const reset =
    rstRaw !== null && Number.isFinite(Number(rstRaw))
      ? new Date(Number(rstRaw) * 1000).toISOString()
      : null;
  return {
    remaining: remaining !== null && Number.isFinite(remaining) ? remaining : null,
    reset,
  };
}

export function readCachedGitHubData(): GitHubSyncResult {
  try {
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredGitHubCache;
      if (parsed?.profile && Array.isArray(parsed?.repos)) {
        return {
          profile: parsed.profile,
          repos: parsed.repos,
          syncState: {
            status: 'cached',
            lastSyncedAt: parsed.lastSyncedAt ?? null,
            rateLimitRemaining: null,
            rateLimitReset: null,
            errorMessage: null,
            usingSessionToken: Boolean(getSessionToken()),
            excludedForkCount: parsed.excludedForkCount ?? 0,
          },
        };
      }
    }
  } catch {
    // Fall through
  }
  return {
    profile: GITHUB_PROFILE_SNAPSHOT,
    repos: GITHUB_REPOS_SNAPSHOT,
    syncState: {
      status: 'cached',
      lastSyncedAt: GITHUB_SNAPSHOT_TIMESTAMP,
      rateLimitRemaining: null,
      rateLimitReset: null,
      errorMessage: null,
      usingSessionToken: Boolean(getSessionToken()),
      excludedForkCount: 1,
    },
  };
}

function writeCachedGitHubData(cache: StoredGitHubCache): void {
  try {
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore
  }
}

async function analyzeRepoCodebase(
  fullName: string,
  defaultBranch: string,
  repoSizeKb: number,
  token: string | null
): Promise<{
  languages: Record<string, number>;
  sourceCodeBytes: number | null;
  sourceFileCount: number | null;
  analysisStatus: GitHubRepoRecord['analysisStatus'];
  rate: { remaining: number | null; reset: string | null };
  rateLimited: boolean;
}> {
  const langRes = await fetch(`${API_BASE}/repos/${fullName}/languages`, {
    headers: buildHeaders(token),
  });
  let rate = extractRateLimit(langRes);
  if (langRes.status === 403 || langRes.status === 429) {
    return {
      languages: {},
      sourceCodeBytes: null,
      sourceFileCount: null,
      analysisStatus: 'unavailable',
      rate,
      rateLimited: true,
    };
  }
  const languages = langRes.ok ? ((await langRes.json()) as Record<string, number>) : {};
  const langTotal = Object.values(languages).reduce((sum, v) => sum + (v || 0), 0);

  const treeRes = await fetch(
    `${API_BASE}/repos/${fullName}/git/trees/${encodeURIComponent(defaultBranch)}?recursive=1`,
    { headers: buildHeaders(token) }
  );
  rate = extractRateLimit(treeRes);

  if (treeRes.status === 403 || treeRes.status === 429) {
    return {
      languages,
      sourceCodeBytes: langTotal > 0 ? langTotal : repoSizeKb > 0 ? repoSizeKb * 512 : null,
      sourceFileCount: null,
      analysisStatus: langTotal > 0 ? 'languages-only' : 'repo-size-fallback',
      rate,
      rateLimited: true,
    };
  }

  if (treeRes.ok) {
    const treeData = (await treeRes.json()) as RawGitTreeResponse;
    if (Array.isArray(treeData.tree)) {
      const filtered = filterSourceTree(treeData.tree);
      return {
        languages,
        sourceCodeBytes: !treeData.truncated && filtered.sourceCodeBytes > 0
          ? filtered.sourceCodeBytes
          : langTotal > 0
            ? langTotal
            : filtered.sourceCodeBytes,
        sourceFileCount: filtered.sourceFileCount,
        analysisStatus: 'exact-tree',
        rate,
        rateLimited: false,
      };
    }
  }

  return {
    languages,
    sourceCodeBytes: langTotal > 0 ? langTotal : null,
    sourceFileCount: null,
    analysisStatus: langTotal > 0 ? 'languages-only' : 'unavailable',
    rate,
    rateLimited: false,
  };
}

/**
 * Synchronizes repositories and source-code size metrics for `narayan-nkj`.
 * Uses GitHub /languages + filtered /git/trees metrics (strictly NOT commit counts)
 * with conditional ETag requests and per-repo `pushedAt` incremental caching.
 */
export async function syncGitHubPortfolio(options?: {
  forceRefreshAnalysis?: boolean;
}): Promise<GitHubSyncResult> {
  const token = getSessionToken();
  const cached = readCachedGitHubData();
  let existingEtag: string | null = null;
  try {
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    if (raw) {
      existingEtag = (JSON.parse(raw) as StoredGitHubCache).etag ?? null;
    }
  } catch {
    existingEtag = null;
  }

  try {
    const profileRes = await fetch(`${API_BASE}/users/${GITHUB_OWNER}`, {
      headers: buildHeaders(token),
    });
    let rate = extractRateLimit(profileRes);

    if (profileRes.status === 403 || profileRes.status === 429) {
      return {
        profile: cached.profile,
        repos: cached.repos,
        syncState: {
          status: 'stale',
          lastSyncedAt: cached.syncState.lastSyncedAt,
          rateLimitRemaining: rate.remaining,
          rateLimitReset: rate.reset,
          errorMessage: 'GitHub API rate limit reached; showing last verified snapshot.',
          usingSessionToken: Boolean(token),
          excludedForkCount: cached.syncState.excludedForkCount,
        },
      };
    }

    const profileRaw = profileRes.ok ? ((await profileRes.json()) as RawGitHubUser) : null;
    const profile: GitHubProfile = profileRaw
      ? {
          login: profileRaw.login,
          name: profileRaw.name || profileRaw.login,
          bio: profileRaw.bio ?? null,
          location: profileRaw.location ?? null,
          blog: profileRaw.blog && profileRaw.blog.trim() ? profileRaw.blog.trim() : null,
          avatarUrl: profileRaw.avatar_url,
          htmlUrl: profileRaw.html_url,
          publicRepos: profileRaw.public_repos,
          followers: profileRaw.followers,
          following: profileRaw.following,
          createdAt: profileRaw.created_at,
        }
      : cached.profile;

    const firstReposUrl = token
      ? `${API_BASE}/user/repos?affiliation=owner&per_page=100&sort=pushed`
      : `${API_BASE}/users/${GITHUB_OWNER}/repos?type=owner&per_page=100&sort=pushed`;

    const firstRes = await fetch(firstReposUrl, {
      headers: buildHeaders(token, options?.forceRefreshAnalysis ? null : existingEtag),
    });
    rate = extractRateLimit(firstRes);

    if (firstRes.status === 304 && cached.repos.length > 0) {
      const nowIso = new Date().toISOString();
      writeCachedGitHubData({
        profile,
        repos: cached.repos,
        lastSyncedAt: nowIso,
        etag: existingEtag,
        excludedForkCount: cached.syncState.excludedForkCount,
      });
      return {
        profile,
        repos: cached.repos,
        syncState: {
          status: 'live',
          lastSyncedAt: nowIso,
          rateLimitRemaining: rate.remaining,
          rateLimitReset: rate.reset,
          errorMessage: null,
          usingSessionToken: Boolean(token),
          excludedForkCount: cached.syncState.excludedForkCount,
        },
      };
    }

    if (firstRes.status === 403 || firstRes.status === 429) {
      return {
        profile,
        repos: cached.repos,
        syncState: {
          status: 'stale',
          lastSyncedAt: cached.syncState.lastSyncedAt,
          rateLimitRemaining: rate.remaining,
          rateLimitReset: rate.reset,
          errorMessage: 'GitHub API rate limit reached; showing last synchronized city.',
          usingSessionToken: Boolean(token),
          excludedForkCount: cached.syncState.excludedForkCount,
        },
      };
    }

    if (!firstRes.ok) {
      throw new Error(`GitHub API error (${firstRes.status})`);
    }

    const nextEtag = firstRes.headers.get('etag');
    const allRawRepos: RawGitHubRepo[] = [];
    const page1 = (await firstRes.json()) as RawGitHubRepo[];
    if (Array.isArray(page1)) allRawRepos.push(...page1);

    let nextUrl = parseLinkNextUrl(firstRes.headers.get('link'));
    let pageGuard = 0;
    while (nextUrl && pageGuard < 10) {
      pageGuard += 1;
      const nextRes = await fetch(nextUrl, { headers: buildHeaders(token) });
      rate = extractRateLimit(nextRes);
      if (!nextRes.ok) break;
      const pageData = (await nextRes.json()) as RawGitHubRepo[];
      if (Array.isArray(pageData)) allRawRepos.push(...pageData);
      nextUrl = parseLinkNextUrl(nextRes.headers.get('link'));
    }

    const cachedMap = new Map<number, GitHubRepoRecord>();
    cached.repos.forEach((r) => cachedMap.set(r.id, r));

    const eligibleRepos: GitHubRepoRecord[] = [];
    let excludedForkCount = 0;
    let rateLimitedPartial = false;

    for (const raw of allRawRepos) {
      if (raw.name.toLowerCase() === GITHUB_OWNER.toLowerCase()) continue;
      // Exclude unsubstantial bare fork without primary source language unless already known substantial
      if (raw.fork && !raw.language && !cachedMap.has(raw.id)) {
        excludedForkCount += 1;
        continue;
      }

      const prev = cachedMap.get(raw.id);
      const unchanged =
        !options?.forceRefreshAnalysis &&
        prev &&
        prev.pushedAt === raw.pushed_at &&
        prev.defaultBranch === raw.default_branch &&
        prev.sourceCodeBytes !== null;

      let languages = prev?.languages ?? {};
      let sourceCodeBytes = prev?.sourceCodeBytes ?? null;
      let sourceFileCount = prev?.sourceFileCount ?? null;
      let analysisStatus: GitHubRepoRecord['analysisStatus'] =
        prev?.analysisStatus ?? 'unavailable';

      if (!unchanged && !rateLimitedPartial) {
        const analysis = await analyzeRepoCodebase(
          raw.full_name,
          raw.default_branch,
          raw.size ?? 0,
          token
        );
        rate = analysis.rate;
        if (analysis.rateLimited) {
          rateLimitedPartial = true;
          if (Object.keys(analysis.languages).length > 0) {
            languages = analysis.languages;
            sourceCodeBytes = analysis.sourceCodeBytes;
            analysisStatus = analysis.analysisStatus;
          }
        } else {
          languages = analysis.languages;
          sourceCodeBytes = analysis.sourceCodeBytes;
          sourceFileCount = analysis.sourceFileCount;
          analysisStatus = analysis.analysisStatus;
        }
      }

      const topLang =
        raw.language ||
        Object.entries(languages).sort((a, b) => b[1] - a[1])[0]?.[0] ||
        null;

      eligibleRepos.push({
        id: raw.id,
        name: raw.name,
        fullName: raw.full_name,
        description: raw.description ?? null,
        htmlUrl: raw.html_url,
        language: topLang,
        languages,
        sourceCodeBytes,
        sourceFileCount,
        repoSizeKb: raw.size ?? 0,
        analysisStatus,
        stars: raw.stargazers_count ?? 0,
        forks: raw.forks_count ?? 0,
        defaultBranch: raw.default_branch,
        createdAt: raw.created_at,
        updatedAt: raw.updated_at,
        pushedAt: raw.pushed_at,
        visibility: raw.private || raw.visibility === 'private' ? 'private' : 'public',
        archived: Boolean(raw.archived),
        isFork: Boolean(raw.fork),
        topics: Array.isArray(raw.topics) ? raw.topics : [],
        license:
          raw.license?.spdx_id && raw.license.spdx_id !== 'NOASSERTION'
            ? raw.license.spdx_id
            : raw.license?.name && raw.license.name !== 'Other'
              ? raw.license.name
              : null,
      });
    }

    const nowIso = new Date().toISOString();
    writeCachedGitHubData({
      profile,
      repos: eligibleRepos,
      lastSyncedAt: nowIso,
      etag: nextEtag ?? existingEtag,
      excludedForkCount,
    });

    return {
      profile,
      repos: eligibleRepos,
      syncState: {
        status: rateLimitedPartial ? 'stale' : 'live',
        lastSyncedAt: nowIso,
        rateLimitRemaining: rate.remaining,
        rateLimitReset: rate.reset,
        errorMessage: rateLimitedPartial
          ? 'Partial sync: GitHub rate limit reached while analyzing repository source trees.'
          : null,
        usingSessionToken: Boolean(token),
        excludedForkCount,
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to reach GitHub API';
    return {
      profile: cached.profile,
      repos: cached.repos,
      syncState: {
        status: 'stale',
        lastSyncedAt: cached.syncState.lastSyncedAt,
        rateLimitRemaining: null,
        rateLimitReset: null,
        errorMessage: `${message}; showing cached data.`,
        usingSessionToken: Boolean(token),
        excludedForkCount: cached.syncState.excludedForkCount,
      },
    };
  }
}
