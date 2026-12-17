import type { ReactNode } from 'react';

const TAG = /<(strong|code)>(.*?)<\/\1>/g;

interface RichTextProps {
  text: string;
}

/**
 * @brief turns a dictionary string containing <strong> and <code> tags into React elements
 * @param props the dictionary string to render
 * @return text with strong and code elements (no raw HTML injected)
 */
export default function RichText({ text }: RichTextProps) {
  const parts: ReactNode[] = [];
  let last = 0;

  for (const match of text.matchAll(TAG)) {
    const index = match.index ?? 0;
    if (index > last) parts.push(text.slice(last, index));
    parts.push(
      match[1] === 'strong' ? (
        <strong key={index}>{match[2]}</strong>
      ) : (
        <code key={index} dir="ltr">
          {match[2]}
        </code>
      ),
    );
    last = index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));

  return <>{parts}</>;
}