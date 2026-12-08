const ALLOWED_HTML_TAGS = new Set([
  "b",
  "i",
  "u",
  "em",
  "strong",
  "sub",
  "sup",
  "br",
  "p",
  "span",
  "ul",
  "ol",
  "li",
  "code",
  "pre",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
]);

/**
 * Dependency-free HTML sanitizer that works identically in Node/Vercel serverless
 * functions and browsers without pulling in jsdom or next/server.
 */
export function sanitizeHtmlContent(input: string): string {
  if (!input) return "";

  let cleaned = String(input)
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(
      /<\s*(script|style|iframe|object|embed|svg|math|noscript|template)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi,
      ""
    )
    .replace(
      /<\s*(script|style|iframe|object|embed|svg|math|noscript|template)\b[^>]*\/?>/gi,
      ""
    );

  cleaned = cleaned.replace(/<\s*(\/?)\s*([a-zA-Z0-9-]+)([^>]*)>/g, (_full, slash, rawTag, attrs) => {
    const tag = String(rawTag).toLowerCase();
    if (!ALLOWED_HTML_TAGS.has(tag)) return "";
    if (slash) return `</${tag}>`;

    const isSelfClosing = tag === "br" || /\/\s*$/.test(String(attrs));
    const classMatch = String(attrs).match(
      /(?:^|\s)class\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i
    );
    const rawClass = classMatch?.[1] ?? classMatch?.[2] ?? classMatch?.[3] ?? "";
    const safeClass = rawClass.replace(/[^a-zA-Z0-9_\-\s]/g, "").trim();
    const classAttr = safeClass ? ` class="${safeClass}"` : "";

    return isSelfClosing && tag === "br" ? `<br />` : `<${tag}${classAttr}>`;
  });

  return cleaned;
}
