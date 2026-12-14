import { PUBLIC_BASE_URL } from '../config/app-config';
import { decodePayload, encodePayload } from './link-codec';
import type { DecodeResult, LinkPayload, PayloadKind } from './link-codec';

/**
 * 공유 링크 조립은 이 파일 한 곳에서만 한다.
 * 기준 주소는 config의 공개 정본 주소로 고정하고, 실행 주소에서 유도하지 않는다.
 *
 * 해시 접두사: #i= 초대, #r= 결과, #c= 손글씨 질문, #p= 약속 제안,
 * #a= 약속 확정(accept).
 */
const HASH_PREFIX: Record<PayloadKind, string> = {
  invite: '#i=',
  result: '#r=',
  custom: '#c=',
  promise: '#p=',
  promiseConfirm: '#a=',
};

export function buildShareLink(payload: LinkPayload): string {
  return `${PUBLIC_BASE_URL}${HASH_PREFIX[payload.kind]}${encodePayload(payload)}`;
}

export type HashEntry =
  | { readonly type: 'none' }
  | { readonly type: 'invite'; readonly result: DecodeResult<'invite'> }
  | { readonly type: 'result'; readonly result: DecodeResult<'result'> }
  | { readonly type: 'custom'; readonly result: DecodeResult<'custom'> }
  | { readonly type: 'promise'; readonly result: DecodeResult<'promise'> }
  | { readonly type: 'promiseConfirm'; readonly result: DecodeResult<'promiseConfirm'> };

export function parseHash(hash: string): HashEntry {
  if (hash.startsWith('#i=')) {
    return { type: 'invite', result: decodePayload(hash.slice(3), 'invite') };
  }
  if (hash.startsWith('#r=')) {
    return { type: 'result', result: decodePayload(hash.slice(3), 'result') };
  }
  if (hash.startsWith('#c=')) {
    return { type: 'custom', result: decodePayload(hash.slice(3), 'custom') };
  }
  if (hash.startsWith('#p=')) {
    return { type: 'promise', result: decodePayload(hash.slice(3), 'promise') };
  }
  if (hash.startsWith('#a=')) {
    return { type: 'promiseConfirm', result: decodePayload(hash.slice(3), 'promiseConfirm') };
  }
  return { type: 'none' };
}
