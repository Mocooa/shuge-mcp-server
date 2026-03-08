import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  searchBooks,
  getBook,
  listCategories,
  browseCategory,
  getTags,
  getDownloadLinks,
  getLatest,
} from "./api.js";

export function registerTools(server: McpServer): void {
  server.tool(
    "shuge_search",
    "按关键词搜索书格古籍。返回匹配的古籍列表（标题、摘要、链接等）。",
    {
      keyword: z.string().describe('搜索关键词，如「山海经」、「本草」'),
      page: z.number().int().min(1).default(1).describe("页码，默认 1"),
      per_page: z
        .number()
        .int()
        .min(1)
        .max(50)
        .default(10)
        .describe("每页数量，默认 10"),
    },
    async ({ keyword, page, per_page }) => {
      const result = await searchBooks(keyword, page, per_page);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  server.tool(
    "shuge_get_book",
    "获取单本古籍的详细信息，包括清洗后的纯文本内容。",
    {
      id: z.number().int().describe("古籍的 WordPress 文章 ID"),
    },
    async ({ id }) => {
      const book = await getBook(id);
      return {
        content: [{ type: "text", text: JSON.stringify(book, null, 2) }],
      };
    }
  );

  server.tool(
    "shuge_list_categories",
    "列出书格所有古籍分类（四部分类、朝代、现代分类等）。结果会缓存 30 分钟。",
    {
      force_refresh: z
        .boolean()
        .default(false)
        .describe("是否强制刷新缓存"),
    },
    async ({ force_refresh }) => {
      const categories = await listCategories(force_refresh);
      return {
        content: [
          { type: "text", text: JSON.stringify(categories, null, 2) },
        ],
      };
    }
  );

  server.tool(
    "shuge_browse_category",
    "按分类 ID 浏览该分类下的古籍列表。先用 shuge_list_categories 获取分类 ID。",
    {
      category_id: z.number().int().describe("分类 ID"),
      page: z.number().int().min(1).default(1).describe("页码，默认 1"),
      per_page: z
        .number()
        .int()
        .min(1)
        .max(50)
        .default(10)
        .describe("每页数量，默认 10"),
    },
    async ({ category_id, page, per_page }) => {
      const result = await browseCategory(category_id, page, per_page);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  server.tool(
    "shuge_get_tags",
    "获取书格古籍标签列表，用于发现主题和关联浏览。",
    {
      page: z.number().int().min(1).default(1).describe("页码，默认 1"),
      per_page: z
        .number()
        .int()
        .min(1)
        .max(100)
        .default(50)
        .describe("每页数量，默认 50"),
    },
    async ({ page, per_page }) => {
      const result = await getTags(page, per_page);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  server.tool(
    "shuge_get_download_links",
    "获取古籍的下载链接（PDF 文件）。返回该书所有可用版本的下载地址。",
    {
      id: z.number().int().describe("古籍的 WordPress 文章 ID"),
    },
    async ({ id }) => {
      const result = await getDownloadLinks(id);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  server.tool(
    "shuge_latest",
    "获取书格最新发布的古籍列表。",
    {
      page: z.number().int().min(1).default(1).describe("页码，默认 1"),
      per_page: z
        .number()
        .int()
        .min(1)
        .max(50)
        .default(10)
        .describe("每页数量，默认 10"),
    },
    async ({ page, per_page }) => {
      const result = await getLatest(page, per_page);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    }
  );
}
