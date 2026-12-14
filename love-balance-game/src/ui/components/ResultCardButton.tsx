import { useMemo } from 'react';
import { COPY } from '../../content/copy';
import { createResultCardDataUrl } from '../lib/result-card';
import type { ResultCardData } from '../lib/result-card';
import { Icon } from './Chrome';

/** 결과 카드 미리보기를 먼저 보여주고, 저장할 때만 내려받는다. */
export function ResultCardButton(props: ResultCardData) {
  const dataUrl = useMemo(() => {
    try {
      return createResultCardDataUrl(props);
    } catch {
      return '';
    }
    // props 객체가 매 렌더 새로 만들어져도 값 기준으로만 다시 그린다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.headline, props.syncRate, props.predictionHits, props.predictionTotal, props.bestMatchText]);

  if (!dataUrl) return null;
  return (
    <figure className="result-card-preview">
      <img src={dataUrl} alt={COPY.resultCardPreview} width={216} height={270} />
      <figcaption>
        <a className="btn btn-secondary" href={dataUrl} download="choice-record-result.png">
          <Icon name="download" />
          {COPY.resultCard}
        </a>
      </figcaption>
    </figure>
  );
}
