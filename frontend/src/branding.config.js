/** 화이트라벨 설정 — 이 파일 하나만 고치면 학원명/로고/포인트 컬러가 전체 UI와
 *  브라우저 탭 타이틀, OG 공유 미리보기까지 반영된다.
 *  색상/텍스트 변경 후에는 `npm run build`(또는 dev 서버 재시작)가 필요하다 —
 *  Tailwind와 index.html 주입은 모두 빌드 시점에 값을 고정한다. */
export const branding = {
  // 네비게이션 바 로고, 브라우저 탭 타이틀, OG 공유 카드에 쓰이는 이름.
  ACADEMY_NAME: '에이스 아카데미',

  // 로고 배지에 들어가는 글자. LOGO_IMAGE_SRC가 비어 있을 때만 쓰인다.
  LOGO_TEXT: 'A',

  // public/ 아래에 이미지를 넣고 경로를 지정하면 글자 배지 대신 이미지 로고를 쓴다.
  //   예: '/logo.png'
  LOGO_IMAGE_SRC: '',

  // 버튼/배지/활성 상태 등 "포인트 컬러"로 쓰이는 색. 네이비 계열 기본값.
  PRIMARY_COLOR: '#1E3A5F',
  // 포인트 컬러 버튼의 hover 상태.
  PRIMARY_COLOR_HOVER: '#16293F',
  // 포인트 컬러 배경 위에 올라가는 텍스트/아이콘 색. 어두운 포인트 컬러를 쓴다면
  // 흰색을 유지하고, 밝은 포인트 컬러로 바꿀 경우 대비를 위해 짙은 색으로 바꿔야 한다.
  PRIMARY_COLOR_FG: '#FFFFFF',

  // 배포 도메인. OG 공유 카드의 og:url/og:image 절대경로를 만드는 데 쓰인다.
  SITE_URL: 'https://your-academy-domain.com',

  // 비워두면 ACADEMY_NAME 기반 기본 문구를 쓴다.
  OG_DESCRIPTION: '',

  // true면 쿼터 배지·소진 배너·대기리스트 폼·피드백 버튼·Vercel Analytics를
  // 전부 숨긴다. 학원별 단독 납품(B2B) 배포에서는 true로 둔다.
  IS_B2B_MODE: true,
}

export default branding
