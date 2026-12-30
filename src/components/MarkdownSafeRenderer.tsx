import React, { useEffect, useState } from 'react';
import { storageAdapter } from '../modules/storage';
import { isFsMediaRef, resolveFsMediaUrl } from '../firebase/mediaStore';

/**
 * Allows only safe image URL schemes (rejects javascript:, vbscript:, data:text/html, etc.)
 */
export function isSafeImageUrl(raw: string): boolean {
  const val = raw.trim();
  if (!val) return false;
  const lower = val.toLowerCase();
  return (
    lower.startsWith('https://') ||
    lower.startsWith('http://') ||
    lower.startsWith('data:image/') ||
    lower.startsWith('blob:') ||
    lower.startsWith('/') ||
    lower.startsWith('idb:') ||
    lower.startsWith('fsmedia:')
  );
}

export const ResolvedSafeImage: React.FC<{
  src: string;
  alt?: string;
  caption?: string;
  className?: string;
}> = ({ src, alt = '이미지', caption, className = '' }) => {
  const [resolved, setResolved] = useState<string | null>(
    src.startsWith('idb:') || isFsMediaRef(src) ? null : isSafeImageUrl(src) ? src : null
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    setFailed(false);
    if (isFsMediaRef(src)) {
      resolveFsMediaUrl(src)
        .then((url) => {
          if (!alive) return;
          setResolved(url);
          if (!url) setFailed(true);
        })
        .catch(() => {
          if (alive) setFailed(true);
        });
    } else if (src.startsWith('idb:')) {
      const assetId = src.slice(4);
      storageAdapter
        .getAssetUrl(assetId)
        .then((url) => {
          if (!alive) return;
          setResolved(url);
          if (!url) setFailed(true);
        })
        .catch(() => {
          if (alive) setFailed(true);
        });
    } else if (isSafeImageUrl(src)) {
      setResolved(src.trim());
    } else {
      setResolved(null);
      setFailed(true);
    }
    return () => {
      alive = false;
    };
  }, [src]);

  if (!resolved && !failed) {
    return (
      <div className="my-2 px-3 py-4 border border-[#F5F5EF]/15 bg-[#0A0F14] text-[11px] text-[#F5F5EF]/50 text-center">
        이미지 불러오는 중...
      </div>
    );
  }

  if (failed || !resolved) {
    return (
      <div className="my-2 px-3 py-2 border border-dashed border-[#F5F5EF]/20 bg-[#0A0F14] text-[11px] text-[#F5F5EF]/50">
        표시할 수 없는 이미지입니다. ({alt})
      </div>
    );
  }

  return (
    <figure className={`my-3.5 overflow-hidden border border-[#4680FF]/35 bg-[#060B14] shadow-[0_12px_28px_rgba(0,0,0,0.42)] ${className}`}>
      <img
        src={resolved}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailed(true)}
        className="w-full max-h-[760px] mx-auto block object-contain"
      />
      {caption && (
        <figcaption className="px-3 py-1.5 text-[11px] text-[#F5F5EF]/60 border-t border-[#F5F5EF]/10 text-center">
          {caption}
        </figcaption>
      )}
    </figure>
  );
};

/**
 * Parses inline markdown strictly into React nodes (never uses dangerouslySetInnerHTML).
 * Supports:
 *  - ![alt](url) images
 *  - `inline code`
 *  - ***bold italic***
 *  - **bold** / __bold__
 *  - *지문(italic)* / _지문(italic)_
 *  - All HTML tags are rendered strictly as escaped plain text and NEVER executed.
 */
function renderInlineMarkdown(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Combined tokenizer: image | inline code | bold+italic | bold | italic
  const tokenRegex =
    /(!\[([^\]]*)\]\(([^)\s]+)\)|`([^`]+)`|\*\*\*([^*\n]+)\*\*\*|\*\*([^*\n]+)\*\*|__([^_\n]+)__|\*([^*\n]+)\*|_([^_\n]+)_)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokenIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const key = `${keyPrefix}-${tokenIdx++}`;

    if (match[2] !== undefined || match[3] !== undefined) {
      // Image ![alt](url)
      const alt = match[2] ?? '';
      const url = match[3] ?? '';
      nodes.push(<ResolvedSafeImage key={key} src={url} alt={alt || '본문 이미지'} />);
    } else if (match[4] !== undefined) {
      // Inline code
      nodes.push(
        <code
          key={key}
          className="px-1.5 py-0.5 bg-[#0A0F14] border border-[#4680FF]/45 text-[#7AA7FF] font-mono text-[0.88em]"
        >
          {match[4]}
        </code>
      );
    } else if (match[5] !== undefined) {
      // Bold + Italic
      nodes.push(
        <strong key={key} className="font-bold italic text-[#F5F5EF]">
          {match[5]}
        </strong>
      );
    } else if (match[6] !== undefined || match[7] !== undefined) {
      // Bold
      nodes.push(
        <strong key={key} className="font-bold text-[#F5F5EF]">
          {match[6] ?? match[7]}
        </strong>
      );
    } else if (match[8] !== undefined || match[9] !== undefined) {
      // Italic / 지문
      nodes.push(
        <em key={key} className="italic text-[#B9C8DC]">
          {match[8] ?? match[9]}
        </em>
      );
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function renderLinesWithBreaks(block: string, keyPrefix: string): React.ReactNode[] {
  const lines = block.split(/\r?\n/);
  const out: React.ReactNode[] = [];
  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (/^---+$|^\*\*\*+$/.test(trimmed)) {
      out.push(<hr key={`${keyPrefix}-hr-${idx}`} className="my-4 border-t border-[#F5F5EF]/20" />);
      return;
    }
    const headingMatch = line.match(/^(#{1,4})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const cls =
        level === 1
          ? 'font-editorial text-xl font-semibold text-[#F5F5EF] mt-3 mb-1.5'
          : level === 2
            ? 'font-editorial text-lg font-semibold text-[#F5F5EF] mt-2.5 mb-1'
            : 'text-sm font-bold text-[#7AA7FF] mt-2 mb-1';
      out.push(
        <div key={`${keyPrefix}-h-${idx}`} className={cls}>
          {renderInlineMarkdown(headingMatch[2], `${keyPrefix}-hi-${idx}`)}
        </div>
      );
      return;
    }
    if (trimmed.startsWith('>')) {
      const quoteText = line.replace(/^\s*>\s?/, '');
      out.push(
        <blockquote
          key={`${keyPrefix}-bq-${idx}`}
          className="border-l-2 border-[#3F6FC4] pl-3 my-1 text-[#DCE7F7]/90 italic"
        >
          {renderInlineMarkdown(quoteText, `${keyPrefix}-bqi-${idx}`)}
        </blockquote>
      );
      return;
    }
    out.push(
      <React.Fragment key={`${keyPrefix}-ln-${idx}`}>
        {renderInlineMarkdown(line, `${keyPrefix}-in-${idx}`)}
        {idx < lines.length - 1 && <br />}
      </React.Fragment>
    );
  });
  return out;
}

interface MarkdownSafeRendererProps {
  text: string;
  className?: string;
}

/**
 * Safe, XSS-proof Markdown renderer that preserves line breaks, renders *지문*,
 * fenced code blocks (VIEW 상태창), and ![](url) images as React elements.
 * Any raw HTML inside the input is displayed as plain text and never executed.
 */
export const MarkdownSafeRenderer: React.FC<MarkdownSafeRendererProps> = ({
  text,
  className = '',
}) => {
  if (!text) return null;

  const segments: Array<{ kind: 'text' | 'code'; lang?: string; body: string }> = [];
  const fenceRegex = /```([a-zA-Z0-9_-]*)\r?\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ kind: 'text', body: text.slice(lastIndex, match.index) });
    }
    segments.push({ kind: 'code', lang: match[1] || '', body: match[2].replace(/\n$/, '') });
    lastIndex = fenceRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    segments.push({ kind: 'text', body: text.slice(lastIndex) });
  }

  return (
    <div className={`text-sm leading-[1.85] text-[#F5F5EF] break-words ${className}`}>
      {segments.map((seg, idx) => {
        if (seg.kind === 'code') {
          const isView =
            seg.lang?.toLowerCase() === 'view' ||
            /view|상태창|status/i.test(seg.body.slice(0, 80));
          return (
            <div
              key={`code-${idx}`}
              className={`my-3 border overflow-hidden ${
                isView
                  ? 'border-[#3F6FC4] bg-[#060B12]'
                  : 'border-[#F5F5EF]/25 bg-[#060B12]'
              }`}
            >
              <div className="px-3 py-1 bg-[#0D1A2E] border-b border-[#3F6FC4]/40 flex items-center justify-between text-[10px] font-bold tracking-[0.08em] uppercase">
                <span className="text-[#7AA7FF]">
                  {seg.lang ? seg.lang : isView ? 'VIEW 상태창' : 'CODE'}
                </span>
                <span className="text-[#F5F5EF]/45 font-mono">STATUS</span>
              </div>
              <pre className="p-3.5 text-[12px] leading-[1.65] font-mono text-[#E2ECFA] whitespace-pre-wrap break-words overflow-x-auto">
                {seg.body}
              </pre>
            </div>
          );
        }

        return (
          <div key={`txt-${idx}`} className="whitespace-pre-wrap">
            {renderLinesWithBreaks(seg.body, `seg-${idx}`)}
          </div>
        );
      })}
    </div>
  );
};
