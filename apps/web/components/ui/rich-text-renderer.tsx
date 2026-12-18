'use client';

import { useEffect, useRef } from 'react';

interface RichTextRendererProps {
  content: Record<string, unknown> | null | undefined;
  className?: string;
}

function renderNode(node: Record<string, unknown>): string {
  const type = node.type as string;
  const content = (node.content as Record<string, unknown>[]) ?? [];
  const attrs = (node.attrs ?? {}) as Record<string, string>;

  const children = content.map(renderNode).join('');

  switch (type) {
    case 'doc':
      return children;
    case 'paragraph':
      return `<p class="mb-3">${children}</p>`;
    case 'heading': {
      const level = Number(attrs.level) || 2;
      return `<h${level} class="mb-2 mt-4 font-semibold text-gray-900">${children}</h${level}>`;
    }
    case 'bold':
      return `<strong>${children}</strong>`;
    case 'italic':
      return `<em>${children}</em>`;
    case 'underline':
      return `<u>${children}</u>`;
    case 'strike':
      return `<s>${children}</s>`;
    case 'link': {
      const href = attrs.href ?? '#';
      const target = attrs.target === '_blank' ? ' target="_blank" rel="noopener noreferrer"' : '';
      return `<a href="${href}" class="text-blue-600 underline hover:text-blue-800"${target}>${children}</a>`;
    }
    case 'image': {
      const src = attrs.src ?? '';
      const alt = (attrs.alt as string) ?? '';
      return `<img src="${src}" alt="${alt}" class="my-3 max-w-full rounded-lg" />`;
    }
    case 'iframe': {
      const src = attrs.src ?? '';
      return `<div class="my-4 aspect-video"><iframe src="${src}" class="h-full w-full rounded-lg" allowfullscreen /></div>`;
    }
    case 'bulletList':
      return `<ul class="mb-3 list-disc pl-6">${children}</ul>`;
    case 'orderedList':
      return `<ol class="mb-3 list-decimal pl-6">${children}</ol>`;
    case 'listItem':
      return `<li class="mb-1">${children}</li>`;
    case 'blockquote':
      return `<blockquote class="my-3 border-l-4 border-gray-300 pl-4 text-gray-600 italic">${children}</blockquote>`;
    case 'codeBlock':
      return `<pre class="my-3 rounded bg-gray-100 p-3 text-sm"><code>${children}</code></pre>`;
    case 'horizontalRule':
      return '<hr class="my-4 border-gray-200" />';
    case 'text':
      return (node.text as string) ?? '';
    default:
      return children;
  }
}

export function RichTextRenderer({ content, className }: RichTextRendererProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (ref.current && content) {
      ref.current.innerHTML = renderNode(content as Record<string, unknown>);
    }
  }, [content]);

  if (!content) return null;

  return <div ref={ref} className={`prose prose-sm max-w-none text-gray-700 ${className ?? ''}`} />;
}
