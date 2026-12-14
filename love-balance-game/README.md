# 선택 기록 — 연애 밸런스 미니게임

각자 2분 동안 취향을 고르고, 링크 하나로 서로의 닮은 점과 의외의 차이를 발견해 대화가 이어지는 게임입니다.

- 공개 주소: https://love-balance-game.pages.dev/
- 한 판 12문항, 약 2분, 로그인 없음
- 싸움이 날 질문 없이 달달하고 재밌게, 화면은 회사에서도 티 나지 않게 차분하게
- 혼자 하기, 그리고 둘이 따로 답하는 비동기 2인 모드
- 마지막 3문항은 상대의 선택 예측

## 흐름

1. 초대자가 12문항에 끝까지 답하면 초대 링크가 만들어집니다.
2. 상대가 링크를 열어 같은 질문에 따로 답하면 결과가 즉시 공개됩니다.
3. 상대가 결과 링크를 다시 보내면 초대자도 같은 결과를 확인합니다.

자동 완료 알림은 없습니다. 계정/연락처/서버 연결 없이 정적 페이지로 동작하기 때문이며, 결과 링크를 다시 보내는 방식으로 확인합니다.

## 로컬 실행

```bash
npm install
npm run dev
```

## 테스트와 빌드

```bash
npm test        # vitest: 도메인, 링크 코덱, 콘텐츠, 공개 주소 검증
npm run typecheck
npm run build   # 타입 검사 후 dist 생성
```

## 아키텍처

```text
src/
  domain/          순수 로직 (React/DOM 무의존): 질문 타입, 덱 구성, 채점/결과 해석
  content/         질문 풀과 화면 문구
  application/     게임 상태 머신 (discriminated union + useReducer)
  infrastructure/  링크 코덱, 공유 링크 조립, 임시 저장
  ui/              화면과 컴포넌트, 스타일
  config/          공개 기준 주소 등 앱 설정
tests/             vitest 테스트
```

의존 방향은 `ui → application → domain`, `infrastructure → domain 타입`이며, domain은 아무것도 의존하지 않습니다. 상태 관리 라이브러리와 라우터는 도입하지 않았습니다. 해시 페이로드 파싱이 곧 진입 분기입니다.

## 링크 페이로드 정책

- 초대 링크: `https://love-balance-game.pages.dev/#i=<코드>`
- 결과 링크: `https://love-balance-game.pages.dev/#r=<코드>`
- 기준 주소는 `src/config/app-config.ts` 한 곳에 고정하고, 실행 중인 페이지 주소에서 유도하지 않습니다. 미리보기/로컬에서 열어도 공유 링크는 공개 주소를 가리킵니다.
- 페이로드 v2: 안정 질문 ID, 콘텐츠 버전, JSON → UTF-8 → base64url, 체크섬, 엄격한 스키마 검증. 잘리거나 변조된 링크는 오류 화면으로 안내합니다.
- 질문 ID는 한 번 배포한 뒤 바꾸거나 재사용하지 않습니다. 이미 보낸 링크가 원래 질문을 가리켜야 하기 때문입니다.
- 해시 방식이라 답이 서버 로그에 남지는 않지만, 브라우저 기록과 메신저 대화에는 남습니다. 화면에서 "링크 안에 이름과 답이 담겨요"라고 안내합니다.
- 체크섬은 복사 오류 감지용입니다. 클라이언트 전용 구조에서는 답 위조를 완전히 막을 수 없으며, 방지가 필요하면 서버 서명이 필요합니다.

## 배포 (Cloudflare Pages)

정적 빌드 산출물(`dist`)을 Cloudflare Pages에 배포합니다.

```bash
npm run build
npx wrangler pages deploy dist --project-name love-balance-game
```

- `wrangler.toml`에 프로젝트 이름과 빌드 출력 디렉터리가 정의되어 있습니다.
- 프로젝트 이름 `love-balance-game`이 이미 사용 중이면 이름만 조정하고, `src/config/app-config.ts`의 `PUBLIC_BASE_URL`도 같은 주소로 맞춘 뒤 다시 빌드/배포합니다. 환경변수 `VITE_PUBLIC_BASE_URL`로도 덮어쓸 수 있습니다.
- Vite base는 `/`입니다. 하위 경로 배포로 바꿀 때는 `VITE_BASE_PATH`와 `VITE_PUBLIC_BASE_URL`을 함께 맞춥니다.
- 코드 저장소는 별도로 관리하며, 게임 화면과 공유 문구에는 저장소 계정명이나 링크를 표시하지 않습니다.
