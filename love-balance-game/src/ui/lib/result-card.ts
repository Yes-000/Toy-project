export interface ResultCardData {
  readonly headline: string;
  readonly syncRate: number;
  readonly predictionHits: number;
  readonly predictionTotal: number;
  readonly bestMatchText?: string;
}

const COLORS = {
  bg: '#F4F5F3',
  surface: '#FFFFFF',
  border: '#DDE3DF',
  text: '#1C2321',
  secondary: '#5A6660',
  primary: '#24584C',
  primarySoft: '#E3EEE9',
  choiceA: '#41627E',
  choiceB: '#8A5D33',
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
  ctx.globalAlpha = 0.82;
  ctx.fillStyle = COLORS.choiceA;
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, size * 0.28);
  ctx.fill();
  ctx.globalAlpha = 0.72;
  ctx.fillStyle = COLORS.choiceB;
  ctx.beginPath();
  ctx.roundRect(x + size * 0.52, y + size * 0.34, size, size, size * 0.28);
  ctx.fill();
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
  ctx.roundRect(72, 72, 936, 1206, 44);
  ctx.fill();
  ctx.stroke();

  overlapMark(ctx, 132, 132, 92);
  ctx.fillStyle = COLORS.secondary;
  ctx.font = '600 36px sans-serif';
  ctx.fillText('선택 기록', 330, 190);

  ctx.fillStyle = COLORS.text;
  ctx.font = '700 64px sans-serif';
  const afterHeadline = wrapText(ctx, data.headline, 132, 360, 816, 84);

  // 겹침 다이어그램: 두 둥근 사각형이 겹치는 영역이 싱크로율을 상징한다.
  const diagramY = Math.max(560, afterHeadline + 70);
  ctx.save();
  ctx.globalAlpha = 0.78;
  ctx.fillStyle = COLORS.choiceA;
  ctx.beginPath();
  ctx.roundRect(250, diagramY, 340, 340, 92);
  ctx.fill();
  ctx.globalAlpha = 0.68;
  ctx.fillStyle = COLORS.choiceB;
  ctx.beginPath();
  ctx.roundRect(490, diagramY + 70, 340, 340, 92);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = COLORS.surface;
  ctx.font = '700 104px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${data.syncRate}%`, 540, diagramY + 245);
  ctx.font = '600 34px sans-serif';
  ctx.fillText('취향 싱크로율', 540, diagramY + 302);
  ctx.textAlign = 'left';

  let y = diagramY + 520;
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
