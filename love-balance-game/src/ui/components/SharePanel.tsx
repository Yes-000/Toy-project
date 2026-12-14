import { useState } from 'react';
import { COPY } from '../../content/copy';

interface SharePanelProps {
  readonly link: string;
  readonly shareTitle: string;
  readonly shareText: string;
  readonly primaryLabel: string;
}

export function SharePanel({ link, shareTitle, shareText, primaryLabel }: SharePanelProps) {
  const [copied, setCopied] = useState(false);

  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = link;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      textarea.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  async function share(): Promise<void> {
    if (navigator.share) {
      try {
        await navigator.share({ title: shareTitle, text: shareText, url: link });
        return;
      } catch {
        // 사용자가 공유를 취소하면 복사로 대체하지 않는다.
        return;
      }
    }
    await copy();
  }

  return (
    <div>
      <div className="link-box" aria-label="공유 링크">{link}</div>
      <div className="btn-row">
        <button type="button" className="btn" onClick={() => void share()}>
          {primaryLabel}
        </button>
        <button type="button" className="btn secondary" onClick={() => void copy()}>
          {copied ? COPY.copied : COPY.copyLink}
        </button>
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {copied ? COPY.copied : ''}
      </p>
    </div>
  );
}
