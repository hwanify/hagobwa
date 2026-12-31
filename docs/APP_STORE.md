# 앱스토어 등록 자료 (하고봐)

App Store Connect에 그대로 붙여 넣을 수 있게 정리했어요.

## 기본 정보
| 항목 | 내용 |
|---|---|
| 이름 | 하고봐 |
| 부제 (30자) | 운동하고 보는 스크린타임 |
| 카테고리 | 건강 및 피트니스 (보조: 생산성) |
| 가격 | 무료 |
| 출시 국가 | 대한민국 |
| 연령 등급 | 4+ (질문지 전부 "없음") |
| 개인정보처리방침 URL | https://hwanify.github.io/hagobwa/privacy/ |
| 지원 URL | https://hwanify.github.io/hagobwa/ |

## 프로모션 텍스트 (170자)
유튜브, 인스타 보기 전에 푸시업 10개. 카메라가 횟수를 세고, 운동한 만큼만 앱이 열려요.

## 설명
유튜브나 인스타그램을 열기 전에 푸시업부터 하게 만드는 앱이에요.

잠글 앱을 고르면 그 앱은 잠겨요. 하고봐에서 푸시업을 하면 카메라가 횟수를 세고, 1개에 1분씩 충전돼요. 충전한 만큼 앱이 열리고, 다 쓰면 다시 잠겨요. 하고봐를 닫아 둬도 잠겨요.

스쿼트로도 충전할 수 있어요. 2개에 1분이에요.

폰은 바닥에 세워 두면 돼요. 푸시업은 머리 앞에, 스쿼트는 두세 걸음 앞에 두세요.

정말 급할 때는 하루에 한 번, 5분 동안 열 수 있어요.

카메라 영상은 폰 안에서만 쓰고 저장하지 않아요. 회원가입도 광고도 없고, 개인정보를 수집하지 않아요.

## 키워드 (100자, 쉼표 구분)
스크린타임,디지털디톡스,푸시업,스쿼트,홈트,운동,습관,중독,유튜브,인스타,집중,앱잠금,타이머,챌린지

## 심사 메모 (App Review Information → Notes)
```
How to test:
1. Open the app. On the first screen tap "계속", allow Screen Time, pick an app to lock (e.g. Safari or any installed app), then tap "N개 잠그고 시작하기".
2. Open the locked app: a 하고봐 shield appears ("지금은 잠겨 있어요").
3. In 하고봐, tap "운동하기". The camera starts; allow camera access.
   - Stand the phone on the floor in front of your head and do a few push-ups. The app counts them out loud.
   - If you can't exercise: deny camera access (or turn it off in Settings > 하고봐 > Camera). A "1회 더하기" (add one rep) button then appears so reps can be counted by hand.
   - Tap "N분 충전하기". Each push-up adds 1 minute (normal difficulty).
4. The locked app now opens. When the earned minutes are used up, it locks again, even if 하고봐 is closed.
5. Emergency: "비상 5분 열기" (on the shield, and under "운동하기" while locked) opens the apps for 5 minutes, once a day.

Camera frames are processed on-device only and are never stored or uploaded.
The app uses the Family Controls (Distribution) entitlement for individual use (AuthorizationCenter.requestAuthorization(for: .individual)).
No login or account is required. The app collects no data and has no ads.
```

## 앱 개인정보 보호 (App Privacy)
- "데이터를 수집합니까?" → **아니요, 이 앱에서 데이터를 수집하지 않습니다**
- 추적(Tracking) → 없음

## 스크린샷 (필수: 6.9인치 1320×2868)
`docs/store-screenshots/store-1.png` ~ `store-5.png`를 번호 순서대로 올려요. 6.3인치 칸이 따로 보이면 `6.3/` 폴더의 같은 번호를 올려요.
1. 홈: "운동한 만큼만 앱이 열려요"
2. 운동: "푸시업 1개에 1분"
3. 잠긴 앱을 열었을 때: "다 쓰면 다시 잠겨요"
4. 잠근 앱 목록: "잠글 앱은 내가 골라요"
5. 기록(이번 달): "운동한 날이 쌓여요"
