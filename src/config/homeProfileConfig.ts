/**
 * 메인화면 오른쪽 자기소개 파일(스크랩북)의 기본 문구 모음입니다.
 * 데이터 구조(IndexedDB)와 분리되어 있어 이 파일만 고치면 손쉽게 내용을 바꿀 수 있습니다.
 * 닉네임, 소개글, 프로필 사진, 해시태그는 사이트 내 '편집' 버튼으로도 바로 수정·저장됩니다.
 */
export const HOME_SCRAPBOOK_COPY = {
  /** ID 카드 기본 항목 (표시용 보조 정보) */
  idCardTitle: 'ARCHIVE ID PASS',
  idCardNumber: 'NO. 0001',
  birth: '[생일 00/00]',
  region: '[지역]',
  signature: '[서명]',

  /** 오른쪽 상단 ABOUT ME 보조 정보 */
  greetingLine: 'hi, welcome to my archive.',
  mbti: '[MBTI]',
  introBullets: [
    '[한 줄 키워드 01]',
    '[한 줄 키워드 02]',
  ],

  /** 중간 왼쪽: SKILLS */
  skillsTitle: 'SKILLS:',
  skills: [
    '[기록 정리]',
    '[일러스트]',
    '[메모 아카이빙]',
  ],

  /** 중간 오른쪽: PROGRAMS */
  programsTitle: 'PROGRAMS:',
  programs: [
    '[도구 01]',
    '[도구 02]',
    '[도구 03]',
  ],
  programsNote: '[자유 메모 한 줄]',

  /** 하단: HOBBIES */
  hobbiesTitle: 'HOBBIES:',
  hobbies: [
    '[취미 01]',
    '[취미 02]',
    '[취미 03]',
  ],
} as const;
