import { useState } from 'react';
import { COPY } from '../../content/copy';
import { Icon } from './Chrome';

interface SharePanelProps {
  readonly link: string;
  readonly shareTitle: string;
  readonly shareText: string;
  readonly primaryLabel: string;
  /** 결과 화면 전용: 모바일 고정 하단 바에는 공유 버튼 하나만 둔다. */
  readonly fixedBar?: boolean;
}

export function SharePanel({ link, shareTitle, shareText, primaryLabel, fixedBar = false }: SharePanelProps) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [showLink, setShowLink] = useState(false);

  async function copy(): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(link);
      setStatus('copied');
      return true;
    } catch {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = link;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        const ok = document.execCommand('copy');
        textarea.remove();
        setStatus(ok ? 'copied' : 'failed');
        if (!ok) setShowLink(true);
        return ok;
      } catch {
        setStatus('failed');
        setShowLink(true);
        return false;
      }
    } finally {
      window.setTimeout(() => setStatus('idle'), 2600);
    }
  }

  async function share(): Promise<void> {
    if (navigator.share) {
      try {
        await navigator.share({ title: shareTitle, text: shareText, url: link });
        return;
      } catch (error) {
        // 사용자가 공유를 취소하면 복사로 대체하지 않는다.
        if (error instanceof DOMException && error.name === 'AbortError') return;
        await copy();
        return;
      }
    }
    await copy();
  }

  return (
    <div className="share-panel">
      <div className="share-preview">
        <p className="share-preview-label">{COPY.invitePreviewLabel}</p>
        <strong>{shareTitle}</strong>
        <p>{shareText}</p>
        <p className="share-preview-link" aria-hidden="true">{link}</p>
      </div>
      <button
        type="button"
        className="link-toggle"
        aria-expanded={showLink}
        onClick={() => setShowLink((v) => !v)}
      >
        <Icon name="link" />
        {showLink ? COPY.hideLink : COPY.showLink}
      </button>
      {showLink && (
        <input
          className="link-input"
          aria-label={COPY.shareLinkLabel}
          readOnly
          value={link}
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
      {fixedBar ? (
        <>
          <div className="share-actions">
            <button type="button" className="btn btn-secondary" onClick={() => void copy()}>
              <Icon name={status === 'copied' ? 'check' : 'copy'} />
              {status === 'copied' ? COPY.copied : COPY.copyLink}
            </button>
          </div>
          <div className="action-bar result-share-bar">
            <button type="button" className="btn btn-primary" onClick={() => void share()}>
              <Icon name="share" />
              {primaryLabel}
            </button>
          </div>
        </>
      ) : (
        <div className="share-actions">
          <button type="button" className="btn btn-primary" onClick={() => void share()}>
            <Icon name="share" />
            {primaryLabel}
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => void copy()}>
            <Icon name={status === 'copied' ? 'check' : 'copy'} />
            {status === 'copied' ? COPY.copied : COPY.copyLink}
          </button>
        </div>
      )}
      <p className={`status-message${status === 'failed' ? ' is-error' : ''}`} role="status" aria-live="polite">
        {status === 'copied' ? COPY.copied : status === 'failed' ? COPY.copyFailed : ''}
      </p>
    </div>
  );
}
