"use client";

import * as React from "react";
import katex from "katex";
import "katex/contrib/mhchem";
import DOMPurify from "isomorphic-dompurify";
import { cn } from "@/lib/utils";

export function MathRenderer({
  content,
  className,
}: {
  content: string;
  className?: string;
}) {
  const renderedHtml = React.useMemo(() => {
    if (!content) return "";
    const tokens: { placeholder: string; html: string }[] = [];
    let working = content;

    const renderTex = (tex: string, displayMode: boolean) => {
      try {
        return katex.renderToString(tex.trim(), {
          displayMode,
          throwOnError: false,
          strict: false,
          trust: false,
        });
      } catch {
        return tex;
      }
    };

    const pushToken = (tex: string, displayMode: boolean) => {
      const idx = tokens.length;
      const placeholder = `@@KATEX_TOKEN_${idx}@@`;
      tokens.push({ placeholder, html: renderTex(tex, displayMode) });
      return placeholder;
    };

    working = working.replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => pushToken(tex, true));
    working = working.replace(/\\\[([\s\S]+?)\\\]/g, (_, tex) => pushToken(tex, true));
    working = working.replace(/\\\(([\s\S]+?)\\\)/g, (_, tex) => pushToken(tex, false));
    working = working.replace(/(?<!\\)\$([^$\n]+?)\$/g, (_, tex) => pushToken(tex, false));

    if (!/<(p|br|div|ul|ol|table)\b/i.test(working)) {
      working = working.replace(/\n/g, "<br />");
    }

    let safeHtml = DOMPurify.sanitize(working, {
      ALLOWED_TAGS: [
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
      ],
      ALLOWED_ATTR: ["class"],
    });

    for (const tok of tokens) {
      safeHtml = safeHtml.replace(tok.placeholder, tok.html);
    }
    return safeHtml;
  }, [content]);

  return (
    <div
      className={cn("prose-math leading-relaxed break-words", className)}
      dangerouslySetInnerHTML={{ __html: renderedHtml }}
    />
  );
}
