import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeRaw from "rehype-raw";
import rehypeKatex from "rehype-katex";
import CodeBlock from "./CodeBlock";
import ThinkingDotMatrix from "../Chat/ThinkingDotMatrix";
import { healStreamingMarkdown } from "../../utils/markdownHealer";
import "katex/dist/katex.min.css";
import "./MarkdownRenderer.css";

const languageAliases = {
  js: "javascript",
  jsx: "javascript",
  node: "javascript",
  ts: "typescript",
  tsx: "typescript",
  py: "python",
  sh: "bash",
  bash: "bash",
  zsh: "bash",
  shell: "bash",
  cplusplus: "cpp",
  "c++": "cpp",
  cs: "csharp",
  yml: "yaml",
};

const getCodeLanguage = (className = "") => {
  const match = /language-(\w+)/.exec(className || "");
  let lang = match ? match[1].toLowerCase() : "";
  return languageAliases[lang] || lang;
};

const extractText = (node) => {
  if (typeof node === "string") return node;
  if (typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (node && node.props && node.props.children) {
    return extractText(node.props.children);
  }
  return "";
};

const isRedundantHeading = (text) => {
  const lower = String(text).trim().toLowerCase();
  const redundantPhrases = [
    "context",
    "feedback",
    "suggestion",
    "evaluation",
    "review",
  ];
  return redundantPhrases.some(
    (phrase) => lower === phrase || lower === `${phrase}:`,
  );
};

const getCalloutColor = (text) => {
  const lower = String(text).toLowerCase();
  if (/\b(warning|caution|watch out|alert|hazard)\b/i.test(lower)) {
    return "#f59e0b"; // Amber
  }
  if (/\b(pro tip|best practice|strength|tip|success)\b/i.test(lower)) {
    return "#22c55e"; // Emerald
  }
  if (/\b(feedback|suggestion|evaluation|review|assessment)\b/i.test(lower)) {
    return "#a855f7"; // Purple
  }
  if (
    /\b(note|important|key takeaway|key takeaways|takeaway|rule of thumb|insight|summary|overview)\b/i.test(
      lower,
    )
  ) {
    return "var(--c-brand, #2383e2)"; // Blue
  }
  return "var(--c-brand, #2383e2)";
};

const shouldUseAccentBar = (text, isBlockquote = false) => {
  if (isBlockquote) return true;

  const accentKeywords = [
    "context",
    "feedback",
    "rule of thumb",
    "pro tip",
    "best practice",
    "watch out",
    "warning",
    "next step",
    "next steps",
    "moving forward",
    "important",
    "note",
    "tip",
    "takeaway",
    "key takeaway",
    "key takeaways",
    "hint",
    "insight",
    "summary",
    "overview",
    "evaluation",
    "assessment",
    "review",
    "observation",
    "strength",
    "improvement",
    "suggestion",
    "caution",
    "alert",
  ];

  const lower = String(text).toLowerCase();
  const pattern = new RegExp(
    `\\b(${accentKeywords
      .map((kw) => kw.replace(/[-/\\^$*+?.()|[\\]{}]/g, "\\$&"))
      .join("|")})\\b`,
    "i",
  );

  return pattern.test(lower);
};

const renderHeadingOrQuestion = (
  Tag,
  defaultClassName,
  { children, ...props },
) => {
  const rawText = extractText(children);

  if (isRedundantHeading(rawText)) {
    return null;
  }

  if (shouldUseAccentBar(rawText, Tag === "blockquote")) {
    const accentColor = getCalloutColor(rawText);
    return (
      <div className="questionCard">
        <div className="questionCardInner">
          <div
            className="questionAccentBar"
            style={{ backgroundColor: accentColor }}
          />
          <div className="questionContent">
            <div className="questionText">{children}</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Tag className={defaultClassName} {...props}>
      {children}
    </Tag>
  );
};

// Stable components object preserving NOEMA's original sizing, spacing & typography
const MarkdownComponents = {
  h1: (props) =>
    renderHeadingOrQuestion(
      "h1",
      "text-[21px] font-[650] mt-4 mb-2 tracking-tight text-gray-900 dark:text-white",
      props,
    ),
  h2: (props) =>
    renderHeadingOrQuestion(
      "h2",
      "text-[18px] font-[500] mt-3.5 mb-1.5 tracking-tight text-gray-900 dark:text-white",
      props,
    ),
  h3: (props) =>
    renderHeadingOrQuestion(
      "h3",
      "text-[16px] font-[400] mt-2.5 mb-1 tracking-tight text-gray-900 dark:text-white",
      props,
    ),
  h4: (props) =>
    renderHeadingOrQuestion(
      "h4",
      "text-[14.5px] font-semibold mt-2 mb-1 tracking-tight text-gray-700 dark:text-gray-300",
      props,
    ),
  blockquote: (props) => {
    const rawText = extractText(props.children);
    const accentColor = getCalloutColor(rawText);
    return (
      <div className="questionCard">
        <div className="questionCardInner">
          <div
            className="questionAccentBar"
            style={{ backgroundColor: accentColor }}
          />
          <div className="questionContent">
            <div className="questionText">{props.children}</div>
          </div>
        </div>
      </div>
    );
  },
  p: (props) => {
    const rawText = extractText(props.children).trim();
    const firstWordMatch = rawText.match(/^([A-Za-z\s-]+)([:.-]|\s{2,})/);
    if (firstWordMatch && shouldUseAccentBar(firstWordMatch[1])) {
      const accentColor = getCalloutColor(firstWordMatch[1]);
      return (
        <div className="questionCard">
          <div className="questionCardInner">
            <div
              className="questionAccentBar"
              style={{ backgroundColor: accentColor }}
            />
            <div className="questionContent">
              <div className="questionText">{props.children}</div>
            </div>
          </div>
        </div>
      );
    }
    return (
      <p
        className="mb-2.5 leading-[1.68] last:mb-0 text-[15px] whitespace-pre-wrap"
        {...props}
      >
        {props.children}
      </p>
    );
  },
  ul: ({ children, className }) => (
    <ul
      className={`list-disc pl-5 mb-3 text-[15px] space-y-1.5 ${className || ""}`}
    >
      {children}
    </ul>
  ),
  ol: ({ children, className }) => (
    <ol
      className={`list-decimal pl-5 mb-3 text-[15px] space-y-1.5 ${className || ""}`}
    >
      {children}
    </ol>
  ),
  li: ({ children, className }) => (
    <li className={`leading-[1.65] ${className || ""}`}>{children}</li>
  ),
  table: ({ children }) => (
    <div className="w-full overflow-x-auto my-3.5 custom-scrollbar">
      <table className="w-full text-left border-collapse text-[14.5px]">
        {children}
      </table>
    </div>
  ),
  thead: ({ children }) => <thead>{children}</thead>,
  tbody: ({ children }) => (
    <tbody className="[&_tr:last-child_td]:border-b-0">{children}</tbody>
  ),
  tr: ({ children }) => (
    <tr className="transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.025]">
      {children}
    </tr>
  ),
  th: ({ children }) => (
    <th className="py-2.5 px-3 first:pl-0 last:pr-0 font-bold text-gray-900 dark:text-[#f3f2ee] border-b border-[#d4d4d8] dark:border-[#3a3a3d] whitespace-nowrap">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="py-2.5 px-3 first:pl-0 last:pr-0 text-gray-700 dark:text-[#dedcd6] border-b border-[#e4e4e7] dark:border-[#2e2e30] align-middle tabular-nums whitespace-nowrap">
      {children}
    </td>
  ),
  strong: ({ children }) => <strong className="font-[400]">{children}</strong>,
  em: ({ children }) => (
    <em className="italic text-gray-800 dark:text-gray-200">{children}</em>
  ),
  a: ({ href, children, ...props }) => {
    const isExternal =
      href &&
      (href.startsWith("http://") ||
        href.startsWith("https://") ||
        href.startsWith("//"));
    const labelText = extractText(children).trim();
    const isCitationPill =
      isExternal &&
      labelText.length > 0 &&
      labelText.length <= 28 &&
      labelText.split(/\s+/).length <= 2;

    if (isCitationPill) {
      return (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="citation-pill citation-pill-in"
          {...props}
        >
          {children}
        </a>
      );
    }

    return (
      <a
        href={href}
        target={isExternal ? "_blank" : undefined}
        rel={isExternal ? "noopener noreferrer" : undefined}
        className="text-blue-500 hover:text-blue-600 dark:text-blue-400 dark:hover:text-blue-300 underline underline-offset-2 transition-colors cursor-pointer"
        {...props}
      >
        {children}
      </a>
    );
  },
  img: ({ src, alt, ...props }) => (
    <img
      src={src}
      alt={alt || ""}
      className="max-w-full h-auto rounded-lg my-2.5 border border-gray-200 dark:border-[#262626] shadow-sm"
      loading="lazy"
      {...props}
    />
  ),
  hr: (props) => (
    <hr
      className="my-3.5 border-0 border-t border-gray-200 dark:border-white/10"
      {...props}
    />
  ),
  details: ({ children, ...props }) => (
    <details
      className="my-2.5 border border-gray-200 dark:border-white/10 rounded-lg p-3 bg-gray-50/50 dark:bg-white/[0.02] text-[14.5px]"
      {...props}
    >
      {children}
    </details>
  ),
  summary: ({ children, ...props }) => (
    <summary
      className="font-semibold cursor-pointer select-none text-gray-900 dark:text-gray-100 hover:text-blue-500 dark:hover:text-blue-400 transition-colors"
      {...props}
    >
      {children}
    </summary>
  ),
  kbd: ({ children, ...props }) => (
    <kbd
      className="px-1.5 py-0.5 text-xs font-mono bg-gray-100 dark:bg-white/10 border border-gray-300 dark:border-white/20 rounded shadow-xs text-gray-800 dark:text-gray-200 font-medium"
      {...props}
    >
      {children}
    </kbd>
  ),
  code({ className, children, ...props }) {
    const isInline = !className || !className.includes("language-");
    if (isInline) {
      return (
        <code
          className="rounded-[5px] bg-gray-100 dark:bg-white/[0.08] px-1.5 py-0.5 font-mono text-[13.5px] text-gray-800 dark:text-gray-200"
          {...props}
        >
          {children}
        </code>
      );
    }
    return (
      <code className={className} {...props}>
        {children}
      </code>
    );
  },
  pre: ({ children }) => {
    const codeEl = React.Children.toArray(children).find(
      (child) =>
        React.isValidElement(child) &&
        (child.type === "code" ||
          child.props?.mdastName === "code" ||
          (typeof child.props?.className === "string" &&
            child.props.className.includes("language-")) ||
          typeof child.props?.children === "string"),
    );
    if (codeEl) {
      const { className, children: codeChildren } = codeEl.props;
      const language = getCodeLanguage(className);
      return (
        <CodeBlock
          language={language || "code"}
          value={String(codeChildren).replace(/\n$/, "")}
        />
      );
    }
    return <pre>{children}</pre>;
  },
  script: () => null,
  iframe: () => null,
  object: () => null,
  embed: () => null,
  style: () => null,
  form: () => null,
  meta: () => null,
  link: () => null,
  base: () => null,
  span: ({ className, style, children, ...props }) => {
    const delay = props["data-delay"];
    const mergedStyle = delay
      ? { ...style, animationDelay: `${delay}ms` }
      : style;
    return (
      <span className={className} style={mergedStyle} {...props}>
        {children}
      </span>
    );
  },
};

// Raw HTML is allowed for things like <details>, <kbd>, <span>, but active content
// and event handlers must be removed (LLM/note content is untrusted).
const STRIP_TAGS = new Set([
  "script",
  "iframe",
  "frame",
  "frameset",
  "object",
  "embed",
  "applet",
  "style",
  "link",
  "meta",
  "base",
  "form",
  "input",
  "button",
  "textarea",
  "select",
  "option",
  "template",
  "noscript",
  "svg",
  "math",
  "audio",
  "video",
  "source",
  "track",
  "canvas",
  "portal",
]);

const STRIP_PROPS = new Set([
  "srcdoc",
  "style",
  "action",
  "formaction",
  "ping",
]);

function sanitizeHastNode(node) {
  if (!node) return;
  if (Array.isArray(node.children)) {
    node.children = node.children.filter((child) => {
      if (
        child?.type === "element" &&
        STRIP_TAGS.has(String(child.tagName || "").toLowerCase())
      ) {
        return false;
      }
      sanitizeHastNode(child);
      return true;
    });
  }
  if (node.type === "element" && node.properties) {
    for (const key of Object.keys(node.properties)) {
      const lower = key.toLowerCase();
      if (
        /^on[a-z]/.test(lower) ||
        STRIP_PROPS.has(lower) ||
        lower === "srcdoctype"
      ) {
        delete node.properties[key];
      }
    }
  }
}

function rehypeSanitizeMarkdown() {
  return (tree) => sanitizeHastNode(tree);
}

const remarkPluginsList = [remarkGfm, remarkMath];
const rehypePluginsList = [rehypeRaw, rehypeSanitizeMarkdown, rehypeKatex];

const SKIP_STREAM_WRAP_TAGS = new Set([
  "pre",
  "code",
  "kbd",
  "samp",
  "script",
  "style",
  "svg",
  "math",
  "textarea",
  "select",
  "option",
  "button",
]);

const CONTAINER_ONLY_TAGS = new Set(["table", "thead", "tbody", "tfoot", "tr"]);
const SKIP_STREAM_WRAP_CLASSES = [
  "katex",
  "katex-display",
  "katex-mathml",
  "codeBlockContainer",
  "citation-pill",
];

const INLINE_CURSOR_CONTAINERS = new Set([
  "p",
  "li",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "td",
  "th",
  "blockquote",
]);

function shouldSkipStreamWrap(node) {
  if (!node || node.type !== "element") return false;
  if (SKIP_STREAM_WRAP_TAGS.has(node.tagName)) return true;
  const classList = node.properties?.className;
  if (Array.isArray(classList)) {
    return classList.some((cls) => SKIP_STREAM_WRAP_CLASSES.includes(cls));
  }
  if (typeof classList === "string") {
    return SKIP_STREAM_WRAP_CLASSES.some((cls) => classList.includes(cls));
  }
  return false;
}

function wrapStreamingWordsInHast(node, state, blockContainer = null) {
  if (!node || !Array.isArray(node.children)) return;
  const nextBlock =
    node.type === "element" && INLINE_CURSOR_CONTAINERS.has(node.tagName)
      ? node
      : blockContainer;

  if (node.type === "element" && shouldSkipStreamWrap(node)) {
    if (nextBlock && node.tagName !== "pre") {
      state.lastBlock = nextBlock;
    }
    return;
  }

  const skipDirectTextWrap =
    node.type === "element" && CONTAINER_ONLY_TAGS.has(node.tagName);
  const nextChildren = [];

  for (let i = 0; i < node.children.length; i++) {
    const child = node.children[i];
    if (child.type === "text") {
      if (skipDirectTextWrap || !child.value || !/\S/.test(child.value)) {
        nextChildren.push(child);
        continue;
      }
      const parts = child.value.split(/(\s+)/);
      for (let j = 0; j < parts.length; j++) {
        const part = parts[j];
        if (!part) continue;
        if (/^\s+$/.test(part)) {
          nextChildren.push({ type: "text", value: part });
        } else {
          const wordIdx = state.index++;
          const spanNode = {
            type: "element",
            tagName: "span",
            properties: {
              className: ["stream-word-in"],
            },
            children: [{ type: "text", value: part }],
          };
          if (wordIdx >= state.prevCount) {
            state.newNodes.push(spanNode);
          }
          if (nextBlock) {
            state.lastBlock = nextBlock;
          }
          nextChildren.push(spanNode);
        }
      }
    } else {
      wrapStreamingWordsInHast(child, state, nextBlock);
      nextChildren.push(child);
    }
  }

  node.children = nextChildren;
}

function createStreamingWordRevealPlugin(
  prevWordCountRef,
  getShowCursor = false,
) {
  return function rehypeStreamingWordReveal() {
    return (tree) => {
      const showCursor =
        typeof getShowCursor === "function"
          ? getShowCursor()
          : Boolean(getShowCursor);
      const state = {
        index: 0,
        prevCount: prevWordCountRef.current,
        newNodes: [],
        lastBlock: null,
      };
      wrapStreamingWordsInHast(tree, state);
      const batchCount = state.newNodes.length;
      if (batchCount > 1) {
        const maxWindow = Math.min(60, batchCount * 10);
        for (let i = 1; i < batchCount; i++) {
          const delayMs = Math.round((i / (batchCount - 1)) * maxWindow);
          if (delayMs > 0) {
            state.newNodes[i].properties["data-delay"] = String(delayMs);
          }
        }
      }
      if (
        showCursor &&
        state.lastBlock &&
        Array.isArray(state.lastBlock.children)
      ) {
        state.lastBlock.children.push({
          type: "element",
          tagName: "span",
          properties: {
            className: ["stream-cursor-anchor"],
            "data-stream-cursor-anchor": "true",
            "aria-hidden": "true",
          },
          children: [],
        });
      }
      prevWordCountRef.current = state.index;
    };
  };
}

/**
 * Safely format plain-text keyboard shortcuts outside code blocks into <kbd> badges
 */
function formatKbdShortcuts(text) {
  if (
    !text ||
    !/(Ctrl|Cmd|Alt|Shift|Option|Command|⌘|⌥|⇧|⌃)\s*\+/i.test(text)
  ) {
    return text;
  }
  const parts = text.split(/(```[\s\S]*?```)/g);
  return parts
    .map((part) => {
      if (part.startsWith("```")) return part;
      return part.replace(
        /\b(Ctrl|Cmd|Alt|Shift|Option|Command)\s*\+\s*([A-Za-z0-9]|Enter|Tab|Space|Backspace|Delete|Esc)\b/gi,
        "<kbd>$1</kbd> + <kbd>$2</kbd>",
      );
    })
    .join("");
}

/**
 * Split markdown into safe top-level blocks during streaming so completed
 * paragraphs/code-blocks above are memoized and never re-parsed on every tick.
 */
function splitStreamingBlocks(text) {
  if (!text) return [""];
  const lines = text.split("\n");
  const blocks = [];
  let current = [];
  let inFence = false;
  let inMath = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (/^(?:```|~~~)/.test(trimmed)) {
      inFence = !inFence;
    } else if (
      !inFence &&
      /^\$\$/.test(trimmed) &&
      !/\$\$.+\$\$/.test(trimmed)
    ) {
      inMath = !inMath;
    }

    current.push(line);

    if (!inFence && !inMath && trimmed === "" && i + 1 < lines.length) {
      const nextTrimmed = lines[i + 1].trim();
      const isContinuation =
        nextTrimmed === "" ||
        /^(?:[-*+]|\d+\.)\s/.test(nextTrimmed) ||
        nextTrimmed.startsWith("|") ||
        nextTrimmed.startsWith(">");

      if (!isContinuation && current.some((l) => l.trim() !== "")) {
        blocks.push(current.join("\n"));
        current = [];
      }
    }
  }

  if (current.length > 0) {
    blocks.push(current.join("\n"));
  }

  return blocks.length > 0 ? blocks : [text];
}

const MarkdownBlock = React.memo(
  ({ content, isStreaming, showCursor = false }) => {
    const prevWordCountRef = useRef(0);
    const showCursorRef = useRef(showCursor);
    showCursorRef.current = showCursor;

    const streamingPlugins = useMemo(
      () => [
        rehypeRaw,
        rehypeSanitizeMarkdown,
        rehypeKatex,
        createStreamingWordRevealPlugin(
          prevWordCountRef,
          () => showCursorRef.current,
        ),
      ],
      [],
    );

    return (
      <ReactMarkdown
        remarkPlugins={remarkPluginsList}
        rehypePlugins={isStreaming ? streamingPlugins : rehypePluginsList}
        components={MarkdownComponents}
      >
        {content}
      </ReactMarkdown>
    );
  },
);

const MarkdownRenderer = ({ content, isStreaming = false }) => {
  const containerRef = useRef(null);
  const cursorRef = useRef(null);
  const [hasStreamed, setHasStreamed] = useState(isStreaming);

  useEffect(() => {
    if (isStreaming) {
      setHasStreamed(true);
    }
  }, [isStreaming]);

  // Pre-process interactive tags & plain keyboard shortcuts
  const baseContent = useMemo(
    () =>
      content
        ? formatKbdShortcuts(
            content
              .replace(
                /<interactive_choice>[\s\S]*?(?:<\/interactive_choice>|$)/gi,
                "",
              )
              .replace(
                /```(?:interactive-choice|interactive_choice)[\s\S]*?(?:```|$)/gi,
                "",
              )
              .replace(
                /<(?:think|thought)>[\s\S]*?(?:<\/(?:think|thought)>|$)/gi,
                "",
              )
              .replace(/<br\s*\/?>/gi, "  \n"),
          )
        : "",
    [content],
  );

  // Heal incomplete markdown fences/math tags during active streaming
  const processedContent = useMemo(
    () => (isStreaming ? healStreamingMarkdown(baseContent) : baseContent),
    [baseContent, isStreaming],
  );

  const streamingBlocks = useMemo(
    () => (hasStreamed ? splitStreamingBlocks(processedContent) : null),
    [processedContent, hasStreamed],
  );

  useLayoutEffect(() => {
    const containerEl = containerRef.current;
    const cursorEl = cursorRef.current;
    if (!isStreaming || !containerEl || !cursorEl) return;

    const anchorEl = containerEl.querySelector(
      '[data-stream-cursor-anchor="true"]',
    );
    if (!anchorEl) {
      cursorEl.style.opacity = "0";
      return;
    }

    const containerRect = containerEl.getBoundingClientRect();
    const anchorRect = anchorEl.getBoundingClientRect();
    const targetX = Math.min(
      Math.max(0, anchorRect.left - containerRect.left),
      Math.max(0, containerRect.width - 16),
    );
    const targetY = Math.max(
      0,
      anchorRect.top - containerRect.top + (anchorRect.height - 16) / 2,
    );

    cursorEl.style.transform = `translate3d(${targetX}px, ${targetY}px, 0)`;
    cursorEl.style.opacity = "1";
  }, [isStreaming, processedContent]);

  const cursorOverlay = isStreaming ? (
    <span
      ref={cursorRef}
      className="stream-cursor-glide inline-flex items-center"
      aria-hidden="true"
    >
      <ThinkingDotMatrix size={16} className="text-[#111827] dark:text-white" />
    </span>
  ) : null;

  if (hasStreamed && streamingBlocks && streamingBlocks.length > 0) {
    const lastIdx = streamingBlocks.length - 1;
    return (
      <div ref={containerRef} className="markdown-content relative">
        {streamingBlocks.map((block, idx) => (
          <MarkdownBlock
            key={idx}
            content={block}
            isStreaming={idx >= lastIdx - 1 || isStreaming}
            showCursor={isStreaming && idx === lastIdx}
          />
        ))}
        {cursorOverlay}
      </div>
    );
  }

  return (
    <div ref={containerRef} className="markdown-content relative">
      <MarkdownBlock
        key={0}
        content={processedContent}
        isStreaming={hasStreamed}
        showCursor={isStreaming}
      />
      {cursorOverlay}
    </div>
  );
};

export default React.memo(MarkdownRenderer);
