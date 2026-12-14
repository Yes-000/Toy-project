export interface ResultCardData {
  readonly headline: string;
  readonly syncRate: number;
  readonly predictionHits: number;
  readonly predictionTotal: number;
  readonly bestMatchText?: string;
}

const COLORS = {
  bg: '#FAFAF9',
  surface: '#FFFFFF',
  border: '#E4E6E1',
  track: '#F3F4F1',
  text: '#1C1F22',
  secondary: '#5C646B',
  primary: '#0F766E',
  choiceA: '#1F7A6D',
  choiceB: '#B5502A',
} as const;

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
): number {
  let line = '';
  let cursorY = y;
  for (const char of text) {
    const next = line + char;
    if (ctx.measureText(next).width > maxWidth && line) {
      ctx.fillText(line.trim(), x, cursorY);
      cursorY += lineHeight;
      line = char;
    } else {
      line = next;
    }
  }
  if (line.trim()) {
    ctx.fillText(line.trim(), x, cursorY);
    cursorY += lineHeight;
  }
  return cursorY;
}

function overlapMark(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  ctx.save();
  ctx.lineWidth = 7;
  ctx.strokeStyle = COLORS.choiceA;
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, 22);
  ctx.stroke();
  ctx.strokeStyle = COLORS.choiceB;
  ctx.beginPath();
  ctx.roundRect(x + size * 0.52, y + size * 0.34, size, size, 22);
  ctx.stroke();
  ctx.restore();
}

/** 1080×1350 결과 카드. 닉네임 원문과 개별 답변은 넣지 않는다. */
export function createResultCardDataUrl(data: ResultCardData): string {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, 1080, 1350);
  ctx.fillStyle = COLORS.surface;
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(72, 72, 936, 1206, 48);
  ctx.fill();
  ctx.stroke();

  overlapMark(ctx, 132, 132, 92);
  ctx.fillStyle = COLORS.secondary;
  ctx.font = '600 36px sans-serif';
  ctx.fillText('선택 기록', 330, 190);

  ctx.fillStyle = COLORS.text;
  ctx.font = '700 60px sans-serif';
  const afterHeadline = wrapText(ctx, data.headline, 132, 360, 816, 84);

  // 싱크로율: 숫자와, 수치를 그대로 인코딩하는 가로 바
  const diagramY = Math.max(560, afterHeadline + 70);
  ctx.fillStyle = COLORS.text;
  ctx.font = '800 120px sans-serif';
  ctx.fillText(`${data.syncRate}%`, 132, diagramY + 110);
  const pctWidth = ctx.measureText(`${data.syncRate}%`).width;
  ctx.fillStyle = COLORS.secondary;
  ctx.font = '600 36px sans-serif';
  ctx.fillText('취향 싱크로율', 132 + pctWidth + 28, diagramY + 110);
  ctx.fillStyle = COLORS.track;
  ctx.beginPath();
  ctx.roundRect(132, diagramY + 160, 816, 26, 13);
  ctx.fill();
  if (data.syncRate > 0) {
    ctx.fillStyle = COLORS.primary;
    ctx.beginPath();
    ctx.roundRect(132, diagramY + 160, Math.max(26, (816 * data.syncRate) / 100), 26, 13);
    ctx.fill();
  }

  let y = diagramY + 300;
  ctx.fillStyle = COLORS.primary;
  ctx.font = '700 40px sans-serif';
  if (data.predictionTotal > 0) {
    ctx.fillText(`상대 예측 ${data.predictionHits}/${data.predictionTotal} 적중`, 132, y);
    y += 72;
  }
  if (data.bestMatchText) {
    ctx.fillStyle = COLORS.secondary;
    ctx.font = '500 36px sans-serif';
    y = wrapText(ctx, `가장 잘 통했던 선택 · ${data.bestMatchText}`, 132, y, 816, 52);
  }
  ctx.fillStyle = COLORS.secondary;
  ctx.font = '500 30px sans-serif';
  ctx.fillText('점수보다, 서로의 이유를 듣는 게 더 재밌어요.', 132, 1190);
  return canvas.toDataURL('image/png');
}
