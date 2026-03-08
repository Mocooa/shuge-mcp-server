import type {
  WPPortfolio,
  WPTerm,
  BookSummary,
  BookDetail,
  CategoryInfo,
  DownloadLink,
  PaginatedResult,
} from "./types.js";

const BASE_URL = "https://new.shuge.org/wp-json/wp/v2";
const CHARACTER_LIMIT = 25000;

// In-memory cache for categories (rarely change)
let categoriesCache: CategoryInfo[] | null = null;
let categoriesCacheTime = 0;
const CACHE_TTL = 30 * 60 * 1000; // 30 minutes

/** Strip HTML tags and clean up whitespace */
function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<\/div>/gi, "\n")
    .replace(/<\/li>/gi, "\n")
    .replace(/<\/tr>/gi, "\n")
    .replace(/<\/h[1-6]>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Truncate text to CHARACTER_LIMIT with notice */
function truncate(text: string): string {
  if (text.length <= CHARACTER_LIMIT) return text;
  return (
    text.slice(0, CHARACTER_LIMIT) +
    `\n\n[... 内容已截断，共 ${text.length} 字符，显示前 ${CHARACTER_LIMIT} 字符]`
  );
}

/** Generic fetch wrapper with error handling */
async function apiFetch<T>(
  endpoint: string,
  params: Record<string, string | number> = {}
): Promise<{ data: T; totalItems: number; totalPages: number }> {
  const url = new URL(`${BASE_URL}/${endpoint}`);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, String(value));
  }

  const response = await fetch(url.toString(), {
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(
      `API error ${response.status}: ${response.statusText}. ${text}`
    );
  }

  const data = (await response.json()) as T;
  const totalItems = parseInt(
    response.headers.get("X-WP-Total") || "0",
    10
  );
  const totalPages = parseInt(
    response.headers.get("X-WP-TotalPages") || "0",
    10
  );

  return { data, totalItems, totalPages };
}

/** Convert WP portfolio post to clean BookSummary */
function toBookSummary(post: WPPortfolio): BookSummary {
  return {
    id: post.id,
    title: stripHtml(post.title.rendered),
    date: post.date,
    link: post.link,
    excerpt: stripHtml(post.excerpt.rendered),
    category_ids: post.portfolio_entries,
    tag_ids: post.portfolio_tags,
  };
}

/** Convert WP portfolio post to clean BookDetail */
function toBookDetail(post: WPPortfolio): BookDetail {
  return {
    ...toBookSummary(post),
    content: truncate(stripHtml(post.content.rendered)),
    modified: post.modified,
    featured_media: post.featured_media,
  };
}

/** Convert WP term to CategoryInfo */
function toCategoryInfo(term: WPTerm): CategoryInfo {
  return {
    id: term.id,
    name: term.name,
    count: term.count,
    parent: term.parent,
    description: term.description,
  };
}

// ─── Public API ───────────────────────────────────────────

export async function searchBooks(
  keyword: string,
  page = 1,
  perPage = 10
): Promise<PaginatedResult<BookSummary>> {
  const { data, totalItems, totalPages } = await apiFetch<WPPortfolio[]>(
    "portfolio",
    { search: keyword, page, per_page: perPage }
  );
  return {
    items: data.map(toBookSummary),
    pagination: {
      page,
      per_page: perPage,
      total: totalItems,
      total_pages: totalPages,
    },
  };
}

export async function getBook(id: number): Promise<BookDetail> {
  const { data } = await apiFetch<WPPortfolio>(`portfolio/${id}`);
  return toBookDetail(data);
}

export async function listCategories(
  forceRefresh = false
): Promise<CategoryInfo[]> {
  if (
    !forceRefresh &&
    categoriesCache &&
    Date.now() - categoriesCacheTime < CACHE_TTL
  ) {
    return categoriesCache;
  }

  const allTerms: WPTerm[] = [];
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages) {
    const { data, totalPages: tp } = await apiFetch<WPTerm[]>(
      "portfolio_entries",
      { page, per_page: 100 }
    );
    allTerms.push(...data);
    totalPages = tp;
    page++;
  }

  categoriesCache = allTerms.map(toCategoryInfo);
  categoriesCacheTime = Date.now();
  return categoriesCache;
}

export async function browseCategory(
  categoryId: number,
  page = 1,
  perPage = 10
): Promise<PaginatedResult<BookSummary>> {
  const { data, totalItems, totalPages } = await apiFetch<WPPortfolio[]>(
    "portfolio",
    { portfolio_entries: categoryId, page, per_page: perPage }
  );
  return {
    items: data.map(toBookSummary),
    pagination: {
      page,
      per_page: perPage,
      total: totalItems,
      total_pages: totalPages,
    },
  };
}

export async function getTags(
  page = 1,
  perPage = 50
): Promise<PaginatedResult<CategoryInfo>> {
  const { data, totalItems, totalPages } = await apiFetch<WPTerm[]>(
    "portfolio_tags",
    { page, per_page: perPage }
  );
  return {
    items: data.map(toCategoryInfo),
    pagination: {
      page,
      per_page: perPage,
      total: totalItems,
      total_pages: totalPages,
    },
  };
}

/** Extract download links from raw HTML content */
function extractDownloadLinks(html: string): DownloadLink[] {
  const links: DownloadLink[] = [];
  const regex =
    /href='(https?:\/\/s\.shuge\.org\/[^']+)'[^>]*>.*?<span class='avia_iconbox_title'[^>]*>([^<]+)<\/span>/g;
  let match;
  while ((match = regex.exec(html)) !== null) {
    links.push({ url: match[1], title: match[2].trim() });
  }
  return links;
}

export async function getDownloadLinks(
  id: number
): Promise<{ id: number; title: string; links: DownloadLink[] }> {
  const { data } = await apiFetch<WPPortfolio>(`portfolio/${id}`);
  const links = extractDownloadLinks(data.content.rendered);
  return {
    id: data.id,
    title: stripHtml(data.title.rendered),
    links,
  };
}

export async function getLatest(
  page = 1,
  perPage = 10
): Promise<PaginatedResult<BookSummary>> {
  const { data, totalItems, totalPages } = await apiFetch<WPPortfolio[]>(
    "portfolio",
    { orderby: "date", order: "desc", page, per_page: perPage }
  );
  return {
    items: data.map(toBookSummary),
    pagination: {
      page,
      per_page: perPage,
      total: totalItems,
      total_pages: totalPages,
    },
  };
}
