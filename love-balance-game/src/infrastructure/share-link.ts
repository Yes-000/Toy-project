import { PUBLIC_BASE_URL } from '../config/app-config';
import { decodePayload, encodePayload } from './link-codec';
import type { DecodeResult, LinkPayload } from './link-codec';

/**
 * 공유 링크 조립은 이 파일 한 곳에서만 한다.
 * 기준 주소는 config의 공개 정본 주소로 고정하고, 실행 주소에서 유도하지 않는다.
 */
export function buildShareLink(payload: LinkPayload): string {
  const prefix = payload.kind === 'invite' ? '#i=' : '#r=';
  return `${PUBLIC_BASE_URL}${prefix}${encodePayload(payload)}`;
}

export type HashEntry =
  | { readonly type: 'none' }
  | { readonly type: 'invite'; readonly result: DecodeResult }
  | { readonly type: 'result'; readonly result: DecodeResult };

export function parseHash(hash: string): HashEntry {
  if (hash.startsWith('#i=')) {
    return { type: 'invite', result: decodePayload(hash.slice(3), 'invite') };
  }
  if (hash.startsWith('#r=')) {
    return { type: 'result', result: decodePayload(hash.slice(3), 'result') };
  }
  return { type: 'none' };
}
