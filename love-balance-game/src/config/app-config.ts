/**
 * 공유 링크의 기준 주소는 여기서만 정한다.
 *
 * 원칙:
 * - 실행 중인 페이지 주소(location)에서 기준 주소를 절대 유도하지 않는다.
 *   미리보기/로컬/내부 주소에서 열어도 초대/결과 링크는 공개 정본 주소를 가리킨다.
 * - 최종 공개 주소는 Cloudflare Pages 주소로 고정한다.
 *   프로젝트 이름이 이미 사용 중이면 배포 단계에서 이름만 조정하고,
 *   VITE_PUBLIC_BASE_URL 환경변수로 이 값을 덮어쓸 수 있다.
 * - 게임 화면/공유 문구에는 특정 계정명이나 저장소 링크를 표시하지 않는다.
 */
const configured = import.meta.env.VITE_PUBLIC_BASE_URL as string | undefined;

export const PUBLIC_BASE_URL: string =
  configured && configured.trim().length > 0
    ? configured.trim().endsWith('/')
      ? configured.trim()
      : `${configured.trim()}/`
    : 'https://love-balance-game.pages.dev/';

export const APP_NAME = '선택 기록';
export const DECK_SIZE = 12;
export const PREDICTION_COUNT = 3;
/** 새로 만드는 링크가 표기하는 콘텐츠 버전. */
export const CONTENT_VERSION = 2;
/**
 * 디코딩을 허용하는 콘텐츠 버전. 구버전(v1) 링크를 거부하지 않기 위해
 * CONTENT_VERSION을 올려도 이전 버전은 여기에 남긴다.
 * 디코딩 결과 payload.contentVersion에는 링크에 적힌 실제 값이 들어간다.
 */
export const SUPPORTED_CONTENT_VERSIONS = [1, 2] as const;
export type SupportedContentVersion = (typeof SUPPORTED_CONTENT_VERSIONS)[number];

/** 기준 주소가 공개 주소인지 검증한다. 내부/로컬 주소면 false. */
export function isPublicBaseUrl(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  const host = parsed.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local')) return false;
  if (host.includes('metaaivm')) return false;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) return false;
  return true;
}
