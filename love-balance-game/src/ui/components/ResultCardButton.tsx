interface ResultCardButtonProps {
  readonly headline: string;
  readonly syncRate: number;
  readonly predictionHits: number;
  readonly predictionTotal: number;
}

/** 결과 카드 PNG 저장. 개별 답변과 계정 정보는 넣지 않는 요약 카드다. */
export function ResultCardButton({
  headline,
  syncRate,
  predictionHits,
  predictionTotal,
}: ResultCardButtonProps) {
  function download(): void {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#f6f7f8';
    ctx.fillRect(0, 0, 1080, 1080);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#dce2e6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(90, 140, 900, 800, 36);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5d6a74';
    ctx.font = '600 34px sans-serif';
    ctx.fillText('선택 기록', 150, 250);
    ctx.fillStyle = '#1d252c';
    ctx.font = '700 58px sans-serif';
    const words = headline.split(' ');
    let line = '';
    let y = 370;
    for (const word of words) {
      if ((line + word).length > 14 && line) {
        ctx.fillText(line.trim(), 150, y);
        y += 78;
        line = '';
      }
      line += `${word} `;
    }
    if (line.trim()) ctx.fillText(line.trim(), 150, y);
    ctx.fillStyle = '#496b63';
    ctx.font = '700 120px sans-serif';
    ctx.fillText(`${syncRate}%`, 150, y + 190);
    ctx.fillStyle = '#5d6a74';
    ctx.font = '500 36px sans-serif';
    ctx.fillText('취향 싱크로율', 150, y + 245);
    if (predictionTotal > 0) {
      ctx.fillText(`상대 예측 ${predictionHits}/${predictionTotal} 적중`, 150, y + 310);
    }
    const anchor = document.createElement('a');
    anchor.download = 'choice-record-result.png';
    anchor.href = canvas.toDataURL('image/png');
    anchor.click();
  }

  return (
    <button type="button" className="btn secondary" onClick={download}>
      결과 카드 저장
    </button>
  );
}
