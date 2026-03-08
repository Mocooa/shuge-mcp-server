/** WordPress REST API response for portfolio (古籍) posts */
export interface WPPortfolio {
  id: number;
  date: string;
  modified: string;
  slug: string;
  status: string;
  link: string;
  title: { rendered: string };
  content: { rendered: string };
  excerpt: { rendered: string };
  featured_media: number;
  portfolio_entries: number[];
  portfolio_tags: number[];
}

/** WordPress REST API response for taxonomy terms */
export interface WPTerm {
  id: number;
  count: number;
  name: string;
  slug: string;
  description: string;
  parent: number;
  link: string;
}

/** Cleaned book info returned to the LLM */
export interface BookSummary {
  id: number;
  title: string;
  date: string;
  link: string;
  excerpt: string;
  category_ids: number[];
  tag_ids: number[];
}

export interface BookDetail extends BookSummary {
  content: string;
  modified: string;
  featured_media: number;
}

export interface CategoryInfo {
  id: number;
  name: string;
  count: number;
  parent: number;
  description: string;
}

export interface PaginationInfo {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
}

export interface DownloadLink {
  title: string;
  url: string;
}

export interface PaginatedResult<T> {
  items: T[];
  pagination: PaginationInfo;
}
