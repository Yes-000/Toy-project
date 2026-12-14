import type { Question } from '../domain/question';

/**
 * 질문 풀 v2 (60개).
 *
 * 원칙
 * - prompt는 시간/장소/작은 사건을 먼저 놓고, 선택지는 서로 다른 이득으로 51:49를 만든다.
 * - 싸움/질투/전 연인/돈/결혼/부모/외모 소재는 넣지 않는다. 달달함은 배려 디테일로만 낸다.
 * - descA/descB는 비우거나 건조한 한 줄만 둔다. 이유를 설명문으로 대신 말하지 않는다.
 * - reasons는 선택 후 이유 칩용 3개. 어느 쪽을 골랐든 고를 수 있게 선택 중립적으로 쓰고,
 *   하나는 솔직하고 웃긴 동기, 나머지는 서로 다른 동기로 둔다.
 * - id는 카테고리별 안정 ID다. taste q201~, time q221~, expression q241~, imagination q261~.
 *   한 번 배포한 뒤에는 바꾸거나 재사용하지 않는다.
 */
export interface QuestionV2 extends Omit<Question, 'descA' | 'descB'> {
  descA: string;
  descB: string;
  reasons: readonly [string, string, string];
}

export const QUESTIONS_V2: readonly QuestionV2[] = [
  // taste (15)
  { id: 'q201', category: 'taste', prompt: '밤 10시, 편의점 냉장고 앞에서 둘 다 한참 서 있다. 하나만 집는다면?', optionA: '삼각김밥 데워서 반씩', optionB: '컵라면에 물 붓고 기다리기', descA: '', descB: '젓가락 두 벌', reasons: ['배고파서 일단 뭐라도', '따뜻한 게 땡겨서', '상대 먹는 속도에 맞추려고'] },
  { id: 'q202', category: 'taste', prompt: '카페에 먼저 도착한 상대가 메뉴판 사진을 보냈다. 답장으로 고른다면?', optionA: '늘 마시던 그거', optionB: '사진 속 처음 보는 메뉴', descA: '', descB: '', reasons: ['고민하기 귀찮아서', '실패 확률이 낮아서', '오늘은 모험하고 싶어서'] },
  { id: 'q203', category: 'taste', prompt: '영화 시작 5분 전, 매점 줄이 생각보다 길다. 하나만 산다면?', optionA: '반반 팝콘 큰 거', optionB: '치즈 듬뿍 나초', descA: '', descB: '', reasons: ['손이 심심해서', '단짠은 포기 못 해서', '상대 취향까지 챙기려고'] },
  { id: 'q204', category: 'taste', prompt: '빵집 진열대에 소금빵이 딱 하나 남았다. 어떻게 할까?', optionA: '그 하나를 반씩 나눠 먹기', optionB: '각자 좋아하는 빵 하나씩', descA: '', descB: '', reasons: ['마지막 하나라 괜히 탐나서', '반씩 먹는 게 좋아서', '내 취향은 내가 알아서'] },
  { id: 'q205', category: 'taste', prompt: '한여름 버스 정류장, 버스는 12분 뒤에 온다. 편의점에 들른다면?', optionA: '막대 아이스크림 각자 하나', optionB: '컵 아이스크림 하나 나눠 먹기', descA: '', descB: '숟가락 두 개', reasons: ['더워서 일단 살고 봐야 해서', '손 끈적이는 건 싫어서', '숟가락 부딪히는 재미로'] },
  { id: 'q206', category: 'taste', prompt: '삼겹살을 다 먹고 불판만 남았다. 마무리는?', optionA: '볶음밥 눌러 붙여 긁어 먹기', optionB: '냉면 시켜서 나눠 먹기', descA: '', descB: '', reasons: ['배불러도 마무리는 욕심나서', '속을 시원하게 하고 싶어서', '상대가 더 좋아할 것 같아서'] },
  { id: 'q207', category: 'taste', prompt: '비 오는 퇴근길, 포장마차 김이 모락모락 난다. 서서 먹는다면?', optionA: '떡볶이 한 접시', optionB: '어묵 꼬치 두 개', descA: '', descB: '국물 한 컵', reasons: ['비 맞아서 추워서', '매운 게 땡겨서', '서서 먹는 분위기가 좋아서'] },
  { id: 'q208', category: 'taste', prompt: '차로 한 시간 가는 길, 플레이리스트를 맡았다면?', optionA: '둘 다 아는 옛날 노래', optionB: '상대가 요즘 듣는 노래', descA: '', descB: '', reasons: ['졸음 방지용으로', '따라 부르고 싶어서', '상대 취향이 궁금해서'] },
  { id: 'q209', category: 'taste', prompt: '서점 문 닫기 10분 전, 책 한 권을 골라야 한다면?', optionA: '표지가 마음에 드는 책', optionB: '첫 문장 읽고 고른 책', descA: '', descB: '', reasons: ['표지에 홀려서', '실패하기 싫어서', '첫인상을 믿는 편이라'] },
  { id: 'q210', category: 'taste', prompt: '마트 장보기, 오늘 저녁 메뉴를 정해야 한다면?', optionA: '밀키트 하나 집어 들기', optionB: '재료 사서 직접 만들기', descA: '', descB: '', reasons: ['솔직히 귀찮아서', '요리하는 시간도 데이트라', '실패 확률을 줄이려고'] },
  { id: 'q211', category: 'taste', prompt: '치킨 박스를 열었는데 감자튀김이 아직 바삭하다. 먼저 집는 건?', optionA: '감자튀김부터', optionB: '치킨부터', descA: '', descB: '', reasons: ['배고파서 순서 따질 겨를이 없어서', '바삭할 때 먹어야 해서', '좋아하는 건 아껴 먹는 편이라'] },
  { id: 'q212', category: 'taste', prompt: '카페 창가 자리, 디저트를 하나 시킨다면?', optionA: '케이크 한 조각 나눠 먹기', optionB: '쿠키 두 개 각자 먹기', descA: '포크 두 개', descB: '', reasons: ['단 게 땡겨서', '나눠 먹는 게 좋아서', '내 몫은 확실히 챙기려고'] },
  { id: 'q213', category: 'taste', prompt: '주말 오후, 소파에서 깜빡 졸 것 같다. 담요를 고른다면?', optionA: '얇은 담요 살짝 덮기', optionB: '두꺼운 담요 폭 감싸기', descA: '', descB: '', reasons: ['일어나기 귀찮아서', '추위를 타서', '에어컨 바람을 막으려고'] },
  { id: 'q214', category: 'taste', prompt: '배경화면을 바꾸는 밤, 사진첩을 넘기다 멈춘다면?', optionA: '같이 찍은 사진', optionB: '그날 찍은 풍경 사진', descA: '', descB: '', reasons: ['볼 때마다 생각나서', '티 안 나게 간직하려고', '구도가 제일 마음에 들어서'] },
  { id: 'q215', category: 'taste', prompt: '노래방 남은 시간 8분, 마지막 곡을 정한다면?', optionA: '둘이 같이 부르는 듀엣곡', optionB: '각자 최애곡 한 곡씩', descA: '', descB: '', reasons: ['혼자 부르기 민망해서', '같이 부르면 더 신나서', '내 최애곡은 포기 못 해서'] },

  // time (18)
  { id: 'q221', category: 'time', prompt: '퇴근 후 저녁 7시, 바로 집에 가기엔 좀 아쉽다. 한 시간만 더 쓴다면?', optionA: '동네 한 바퀴 산책', optionB: '카페에 앉아 수다', descA: '', descB: '', reasons: ['집에 가기 싫어서', '앉아서 쉬고 싶어서', '오늘 있었던 일을 말하고 싶어서'] },
  { id: 'q222', category: 'time', prompt: '토요일 아침, 비가 와서 예약해 둔 일정이 취소됐다. 대신 할 일은?', optionA: '집에서 영화 한 편', optionB: '우산 쓰고 카페 찾아 나서기', descA: '', descB: '우산은 하나', reasons: ['나가기 귀찮아서', '비 오는 날 분위기가 좋아서', '계획 틀어진 김에 즉흥으로'] },
  { id: 'q223', category: 'time', prompt: '일요일 오전 11시, 둘 다 늦잠을 잤다. 아침 겸 점심은?', optionA: '씻고 나가서 브런치', optionB: '편의점 사 와서 집에서', descA: '', descB: '', reasons: ['배고파서 빨리 먹고 싶어서', '준비하기 귀찮아서', '느긋한 아침을 지키고 싶어서'] },
  { id: 'q224', category: 'time', prompt: '기차역에 도착했는데 다음 열차가 40분 뒤다. 기다리는 동안은?', optionA: '역 앞 식당에서 국밥 한 그릇', optionB: '플랫폼 벤치에서 간식 나눠 먹기', descA: '', descB: '', reasons: ['기다리기 지루해서', '배를 채우고 가려고', '서두르기 싫어서'] },
  { id: 'q225', category: 'time', prompt: '저녁 한강, 바람이 딱 좋다. 한 시간을 보낸다면?', optionA: '자전거 빌려서 달리기', optionB: '돗자리 펴고 앉아 있기', descA: '', descB: '', reasons: ['다리 아프기 싫어서', '몸을 움직이고 싶어서', '노을을 오래 보고 싶어서'] },
  { id: 'q226', category: 'time', prompt: '전시 마지막 날, 입장 줄이 건물 밖까지 이어졌다. 어떻게 할까?', optionA: '줄 서서라도 보고 가기', optionB: '근처 골목 구경으로 바꾸기', descA: '', descB: '', reasons: ['여기까지 왔으니까', '줄 서기 귀찮아서', '우연히 발견하는 게 좋아서'] },
  { id: 'q227', category: 'time', prompt: '밤 10시, 집 가는 버스를 눈앞에서 놓쳤다. 다음 버스는 15분 뒤다.', optionA: '편의점에서 음료 사서 기다리기', optionB: '걸어가면서 이야기하기', descA: '', descB: '', reasons: ['걷기 귀찮아서', '이야기를 더 하고 싶어서', '밤공기가 좋아서'] },
  { id: 'q228', category: 'time', prompt: '휴일 오후 동네 축제, 입구에서부터 사람이 많다. 먼저 갈 곳은?', optionA: '먹거리 골목부터', optionB: '공연 무대 자리부터', descA: '', descB: '', reasons: ['배고파서', '자리를 놓치기 싫어서', '사람 많은 쪽이 신나서'] },
  { id: 'q229', category: 'time', prompt: '바다에 도착했는데 아직 점심 전이다. 먼저 할 일은?', optionA: '신발 벗고 발부터 담그기', optionB: '카페에 앉아 바다 보기', descA: '', descB: '', reasons: ['신발 젖기 싫어서', '바다 왔으면 들어가야 해서', '사진부터 찍고 싶어서'] },
  { id: 'q230', category: 'time', prompt: '캠핑장 텐트를 다 쳤다. 저녁 시간을 보낸다면?', optionA: '모닥불 앞에서 멍 때리기', optionB: '텐트 안에서 보드게임', descA: '', descB: '', reasons: ['벌레를 피하고 싶어서', '불멍이 좋아서', '승부욕이 생겨서'] },
  { id: 'q231', category: 'time', prompt: '도서관 문 닫기 한 시간 전, 같이 들어왔다면?', optionA: '각자 읽고 싶은 책 읽기', optionB: '서로에게 책 골라주기', descA: '', descB: '', reasons: ['고르기 귀찮아서 맡기려고', '조용히 쉬고 싶어서', '상대 취향이 궁금해서'] },
  { id: 'q232', category: 'time', prompt: '드라이브 중 휴게소에 들렀다. 10분만 쓴다면?', optionA: '간식 사서 바로 출발', optionB: '전망대까지 올라갔다 오기', descA: '', descB: '', reasons: ['빨리 도착하고 싶어서', '다리를 펴고 싶어서', '풍경을 놓치기 아쉬워서'] },
  { id: 'q233', category: 'time', prompt: '여행지에서 새벽에 눈이 떠졌다. 해 뜨기 전이라면?', optionA: '일출 보러 나가기', optionB: '이불 속에서 뒹굴기', descA: '', descB: '', reasons: ['일어나기 귀찮아서', '언제 또 보겠어 싶어서', '조용한 아침이 좋아서'] },
  { id: 'q234', category: 'time', prompt: '게임센터 코인이 딱 두 개 남았다. 마지막으로 할 게임은?', optionA: '리듬 게임 한 판', optionB: '인형 뽑기 한 번', descA: '', descB: '', reasons: ['승부욕 때문에', '인형이 갖고 싶어서', '몸 쓰는 게 재밌어서'] },
  { id: 'q235', category: 'time', prompt: '시장 구경 중 갑자기 비가 쏟아진다. 일단 피한다면?', optionA: '처마 아래서 호떡 먹으며 기다리기', optionB: '실내 상가로 들어가 구경하기', descA: '', descB: '', reasons: ['젖기 싫어서', '호떡 냄새에 홀려서', '시장 분위기를 더 느끼고 싶어서'] },
  { id: 'q236', category: 'time', prompt: '퇴근길 지하철, 내릴 역이 한 정거장 남았다. 앉은 자리는 편하다.', optionA: '한 정거장 전에 내려 걸어가기', optionB: '끝까지 앉아서 가기', descA: '', descB: '', reasons: ['앉은 자리를 포기 못 해서', '바람을 쐬고 싶어서', '같이 있는 시간을 늘리려고'] },
  { id: 'q237', category: 'time', prompt: '주말 오후 계획이 비어 지도 앱을 켰다. 어디로 향할까?', optionA: '가본 적 없는 동네', optionB: '익숙한 동네 단골집', descA: '', descB: '', reasons: ['새로운 걸 보고 싶어서', '실패하기 싫어서', '단골집 메뉴가 생각나서'] },
  { id: 'q238', category: 'time', prompt: '밤 9시 공원, 집 방향으로 갈림길이 나왔다. 조금만 더 있는다면?', optionA: '공원 한 바퀴 더 돌기', optionB: '벤치에 앉아 음료 마시기', descA: '', descB: '', reasons: ['헤어지기 아쉬워서', '다리가 아파서', '하던 이야기를 마무리하고 싶어서'] },

  // expression (15)
  { id: 'q241', category: 'expression', prompt: '상대가 중요한 발표를 앞둔 아침, 응원을 보낸다면?', optionA: '짧은 파이팅 문자', optionB: '좋아하는 노래 링크', descA: '', descB: '', reasons: ['부담을 주기 싫어서', '말보다 노래가 나을 것 같아서', '아침부터 힘내라고'] },
  { id: 'q242', category: 'expression', prompt: '고마운 일이 생긴 그 자리에서, 마음을 전한다면?', optionA: '바로 고맙다고 말하기', optionB: '집에 가서 메모로 남기기', descA: '', descB: '', reasons: ['말로 하면 쑥스러워서', '그때 바로 전하고 싶어서', '두고두고 보게 하고 싶어서'] },
  { id: 'q243', category: 'expression', prompt: '퇴근길, 상대가 유난히 지쳐 보인다. 옆에서 할 일은?', optionA: '좋아하는 간식 건네기', optionB: '조용히 옆에서 걷기', descA: '', descB: '', reasons: ['뭐라 말할지 몰라서', '먹는 게 제일 빠를 것 같아서', '혼자 있고 싶을까 봐'] },
  { id: 'q244', category: 'expression', prompt: '카페에서 상대의 좋은 소식을 들었다. 축하한다면?', optionA: '박수 치며 크게 축하하기', optionB: '디저트 시켜서 축하하기', descA: '', descB: '', reasons: ['기뻐서 참을 수가 없어서', '달달하게 기념하고 싶어서', '상대 반응이 보고 싶어서'] },
  { id: 'q245', category: 'expression', prompt: '상대가 새 취미를 시작했다고 한다. 응원하는 방식은?', optionA: '같이 해보기', optionB: '옆에서 구경하며 응원하기', descA: '', descB: '', reasons: ['잘 못해서 응원이 편해서', '혼자 하면 심심할까 봐', '나도 궁금해서'] },
  { id: 'q246', category: 'expression', prompt: '평범한 화요일 오후, 문득 상대가 생각났다. 연락한다면?', optionA: '사진 한 장 보내기', optionB: '짧게 안부 묻기', descA: '', descB: '', reasons: ['그냥 생각나서', '답장 부담을 주기 싫어서', '오늘 하루가 궁금해서'] },
  { id: 'q247', category: 'expression', prompt: '상대가 칭찬받을 일을 해냈다. 한마디 건넨다면?', optionA: '구체적으로 짚어서 칭찬하기', optionB: '장난스럽게 과장해서 칭찬하기', descA: '', descB: '', reasons: ['쑥스러워서 장난으로', '진심을 전하고 싶어서', '웃게 만들고 싶어서'] },
  { id: 'q248', category: 'expression', prompt: '비 오는 날 우산이 하나뿐이다. 같이 쓰고 걷는다면?', optionA: '상대 쪽으로 우산 기울이기', optionB: '어깨 붙이고 바짝 붙어 걷기', descA: '', descB: '', reasons: ['우산이 작아서 어쩔 수 없이', '상대가 젖을까 봐', '붙어 걷고 싶어서'] },
  { id: 'q249', category: 'expression', prompt: '식당 메뉴판을 보는데 상대가 좋아하는 메뉴가 눈에 들어왔다.', optionA: '먼저 그 메뉴를 제안하기', optionB: '상대가 고를 때까지 기다리기', descA: '', descB: '', reasons: ['기억한 거 티 내고 싶어서', '오늘 기분은 다를까 봐', '고민을 줄여주고 싶어서'] },
  { id: 'q250', category: 'expression', prompt: '아무 날도 아닌 날, 작은 걸 건네고 싶어졌다면?', optionA: '손으로 쓴 짧은 메모', optionB: '좋아하는 간식 한 봉지', descA: '', descB: '', reasons: ['그냥 주고 싶어서', '글씨로 남기고 싶어서', '먹는 게 제일 확실해서'] },
  { id: 'q251', category: 'expression', prompt: '상대가 작은 실수를 하고 민망해한다. 그 자리에서 할 일은?', optionA: '같이 웃으며 넘기기', optionB: '아무렇지 않게 화제 바꾸기', descA: '', descB: '', reasons: ['나도 자주 그래서', '민망할까 봐', '같이 웃으면 풀릴 것 같아서'] },
  { id: 'q252', category: 'expression', prompt: '오랜만에 만나는 날, 역 앞에서 기다리는 동안이라면?', optionA: '보이면 손 흔들며 반기기', optionB: '음료 들고 서서 기다리기', descA: '', descB: '음료 두 잔', reasons: ['기다리는 동안 할 게 없어서', '빨리 보고 싶어서', '목마를까 봐'] },
  { id: 'q253', category: 'expression', prompt: '밤 카페에서 상대가 고민을 털어놓기 시작했다. 내 방식은?', optionA: '끝까지 듣기', optionB: '해결책을 같이 찾기', descA: '', descB: '', reasons: ['뭐라 답할지 몰라서 듣는 쪽으로', '말을 끊기 싫어서', '도움이 되고 싶어서'] },
  { id: 'q254', category: 'expression', prompt: '같이 찍은 사진이 유난히 잘 나왔다. 상대에게 전한다면?', optionA: '바로 공유하기', optionB: '인화해서 건네기', descA: '', descB: '', reasons: ['인화하러 가기 귀찮아서', '손에 쥐여주고 싶어서', '그날을 기억으로 남기고 싶어서'] },
  { id: 'q255', category: 'expression', prompt: '하루를 마치고 헤어지는 길, 마지막으로 건넬 말은?', optionA: '오늘 고마웠다고 말하기', optionB: '다음 약속을 먼저 꺼내기', descA: '', descB: '', reasons: ['집에 가기 싫어서 질질 끌려고', '쑥스럽지만 전하고 싶어서', '또 보고 싶어서'] },

  // imagination (12)
  { id: 'q261', category: 'imagination', prompt: '하루만 순간이동이 가능하다면, 아침에 눈뜨자마자 갈 곳은?', optionA: '바다 앞 카페', optionB: '산속 작은 숙소', descA: '', descB: '', reasons: ['이동하기 귀찮아서', '평소 못 가본 곳이라', '조용한 곳에서 쉬고 싶어서'] },
  { id: 'q262', category: 'imagination', prompt: '골목 끝에서 둘만 아는 비밀 문을 발견했다. 열어 본다면?', optionA: '어린 시절 놀이터', optionB: '10년 뒤 동네 카페', descA: '', descB: '', reasons: ['옛날 모습이 궁금해서', '앞으로가 궁금해서', '그냥 재밌을 것 같아서'] },
  { id: 'q263', category: 'imagination', prompt: '하루만 동물로 변신할 수 있다면, 공원에서 보낼 하루는?', optionA: '고양이로 햇살 아래 낮잠', optionB: '강아지로 신나게 산책', descA: '', descB: '', reasons: ['아무것도 하기 싫어서', '신나게 뛰고 싶어서', '햇살 아래서 쉬고 싶어서'] },
  { id: 'q264', category: 'imagination', prompt: '무인도에서 딱 하루, 가방 하나만 가져간다면?', optionA: '간식 가득 채운 가방', optionB: '보드게임과 책 넣은 가방', descA: '', descB: '', reasons: ['배고프면 예민해져서', '심심한 게 제일 무서워서', '나눠 먹는 재미 때문에'] },
  { id: 'q265', category: 'imagination', prompt: '마법 자판기에서 버튼을 하나만 누를 수 있다면?', optionA: '오늘 날씨를 마음대로 고르기', optionB: '오늘 하루를 두 시간 늘리기', descA: '', descB: '', reasons: ['잠이 부족해서', '하고 싶은 게 많아서', '날씨에 기분이 좌우돼서'] },
  { id: 'q266', category: 'imagination', prompt: '둘만의 가게를 연다면, 동네 골목에 낼 가게는?', optionA: '밤에만 여는 라면집', optionB: '주말에만 여는 꽃집', descA: '', descB: '', reasons: ['먹는 장사가 제일 재밌어 보여서', '조용한 가게가 좋아서', '단골이랑 수다 떨고 싶어서'] },
  { id: 'q267', category: 'imagination', prompt: '영화 속 주인공으로 하루를 산다면, 촬영장 문을 열고 들어갈 곳은?', optionA: '추리 영화 속 탐정', optionB: '요리 영화 속 셰프', descA: '', descB: '', reasons: ['대사 외우기 귀찮아서', '범인 맞히는 재미로', '맛있는 거 실컷 먹으려고'] },
  { id: 'q268', category: 'imagination', prompt: '꿈속에서 하룻밤 묵을 숙소를 고른다면?', optionA: '나무 위 작은 집', optionB: '기차 안 침대칸', descA: '', descB: '', reasons: ['흔들리며 자는 게 좋아서', '높은 곳에서 보고 싶어서', '아침 풍경이 기대돼서'] },
  { id: 'q269', category: 'imagination', prompt: '초능력 하나를 둘이 나눠 쓸 수 있다면?', optionA: '날씨를 조종하기', optionB: '음식을 복제하기', descA: '', descB: '', reasons: ['배고플 때 바로 먹으려고', '데이트 날 비를 피하려고', '장난치고 싶어서'] },
  { id: 'q270', category: 'imagination', prompt: '시간 여행을 딱 한 번만 할 수 있다면, 축제 구경은?', optionA: '옛날 장터 구경', optionB: '미래 축제 구경', descA: '', descB: '', reasons: ['사진 찍어 자랑하려고', '옛날 간식이 궁금해서', '미래 기술이 궁금해서'] },
  { id: 'q271', category: 'imagination', prompt: '우리 동네 계절이 하나로 고정된다면?', optionA: '눈 쌓인 겨울', optionB: '햇살 긴 여름', descA: '', descB: '', reasons: ['더위를 타서', '추위를 타서', '그 계절 음식 때문에'] },
  { id: 'q272', category: 'imagination', prompt: '해변에서 둘만의 섬 이름을 짓는다면?', optionA: '달콤한 이름', optionB: '웃긴 이름', descA: '', descB: '', reasons: ['부르기 쉬워서', '우리끼리 웃기려고', '오래 기억하고 싶어서'] },
];
