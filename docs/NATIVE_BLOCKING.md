# 실제 앱 잠금 구현 계획 (네이티브)

> 처음에 쓴 계획 문서예요. iOS는 이미 만들어졌고, 지금 동작은 맨 아래 "현재 구현"에 있어요. Android와 아래 인터페이스는 계획 그대로예요.

웹/Expo Go 에서는 `mobile/src/platform/blocker.ts` 의 시뮬레이션 잠금을 씁니다.
실제로 유튜브·인스타를 잠그려면 아래 네이티브 모듈을 Expo Module 로 만들어 같은 `AppBlocker` 인터페이스에 연결합니다.

```ts
interface AppBlocker {
  requestAuthorization(): Promise<boolean>;
  lock(apps: AppId[]): Promise<void>;          // 잔고 0 → 잠금
  unlockFor(apps: AppId[], seconds: number): Promise<void>; // 충전 시간만큼 해제 후 자동 재잠금
}
```

## iOS: Screen Time API

| 구성 | 역할 |
|---|---|
| FamilyControls | `AuthorizationCenter.shared.requestAuthorization(for: .individual)` 권한, `FamilyActivityPicker` 로 잠글 앱 선택 (번들 ID 대신 토큰) |
| ManagedSettings | `ManagedSettingsStore().shield.applications = tokens` 로 잠금 |
| DeviceActivity (확장) | 해제 시간 스케줄. 끝나면 `intervalDidEnd` 에서 다시 잠금 |
| ShieldConfiguration (확장) | 차단 화면 문구 "푸시업 10개면 10분" 커스텀 |
| ShieldAction (확장) | 차단 화면 버튼. 앱을 직접 열 수 없어서 로컬 알림으로 하고봐를 열게 유도 |

- **가장 먼저 할 일:** Apple Developer 에서 Family Controls (Distribution) entitlement 신청. 승인 전에는 TestFlight/스토어 배포 불가.
- 앱과 확장 사이 공유: App Group (`group.com.hagobwa.app`) 의 UserDefaults 에 잔고/선택 토큰 저장.
- Expo 에서는 config plugin 으로 확장 타깃을 추가합니다 (`ios/` 는 직접 수정하지 않음).

## Android

| 방법 | 장단점 |
|---|---|
| UsageStatsManager 폴링 + 오버레이(SYSTEM_ALERT_WINDOW) | 정책상 안전한 편. 감지가 1초 정도 늦음 |
| AccessibilityService | 즉시 감지. Google Play 접근성 정책 신고와 앱 내 고지 필수 |

- 1차는 UsageStats + 포그라운드 서비스 + 오버레이로 시작.
- 삼성 배터리 최적화가 서비스를 죽이므로 온보딩에 "배터리 최적화 제외" 안내 화면 추가.
- 앱 식별은 `mobile/src/core/apps.ts` 의 `androidPackage` 사용.

## 폰 카메라 자동 세기

- `react-native-vision-camera` + 포즈 모델 (MediaPipe Pose 또는 ML Kit Pose) frame processor.
- 관절 좌표만 `RepCounter` (`mobile/src/core/repCounter.ts`) 에 넣으면 웹과 같은 세기 로직이 그대로 동작.

## 테스트 순서 (폰 없이 할 수 있는 것 먼저)

1. 웹에서 전체 흐름 확인 (지금 가능)
2. EAS 클라우드 빌드로 안드로이드 개발 빌드 생성 (`npx eas-cli build --profile development --platform android`)
3. 휴가/외출 때 실제 폰에 설치해서 잠금·배터리 이슈 확인

## 현재 구현 (iOS, react-native-device-activity)

위의 계획 중 iOS는 만들어져서 App Store에 나가 있어요. 코드는 `mobile/src/platform/blocker.ts`이고, 아래는 2027-01-02 기준 동작이에요.

- 온보딩: 스크린타임 권한 → 애플 앱 선택 화면. 선택은 `hagobwa.locked`로 기기에 저장되고, 하고봐는 어떤 앱인지 몰라요.
- 충전한 시간이 1분 미만이면 고른 앱을 잠가요. 잠금 화면은 "지금은 잠겨 있어요 / 하고봐에서 푸시업 N개면 10분 열려요"이고, 버튼은 "확인"과 "비상 5분 열기"예요.
- 충전하면 잠금을 풀고 사용량을 재기 시작해요. 1분(1시간 이후 5분)마다 확인 지점이 있고, 마지막 확인 지점에서 확장 프로그램이 스스로 다시 잠가요. 하고봐가 꺼져 있어도 동작해요.
- 사용량은 1주일 가까운 창 하나로 재서 자정을 넘어도 이어져요. iOS가 긴 창을 거부할 때만 하루짜리 창으로 바꾸고, 그때는 자정에 일단 잠갔다가 하고봐를 열면 남은 시간으로 다시 열어요.
- 하고봐를 열 때마다 쓴 시간만큼 충전한 시간에서 빼고 잠금 상태를 다시 맞춰요.
- 비상 열기는 하루 1번, 5분이에요. 5분을 쓰면 다시 잠겨요. 충전한 시간을 하고봐가 꺼진 채로 다 쓴 뒤의 비상 열기도 다시 잠기도록 확인 지점을 더했어요(01-01, 실제 폰 확인 전).
- 잠겨 있거나 비상 열기를 쓴 날에는 잠근 앱을 목록에서 뺄 수 없어요(`core/timebank.ts`의 `removalBlock`). 추가는 언제든 돼요.
- "잠그는 시간"(정한 시간에만 잠그기)은 만들어져 있지만 실제 폰 확인 전이라 숨겨 뒀어요. 켜는 법과 확인할 것은 `docs/UX_OVERHAUL.md`의 기록에 있어요.
- Team ID는 GitHub 시크릿 APPLE_TEAM_ID → EAS 환경변수 → app.config.ts 로 들어가요.
