# 화면 사진 만들기

앱 화면을 아이폰 사용자가 보는 모습 그대로 찍어요. App Store 스크린샷, 소개 사이트 사진, 화면 점검에 써요.

```bash
tools/screenshots/build.sh                                        # 약 10초
NODE_PATH=$(npm root -g) node tools/screenshots/shots.js store    # docs/store-screenshots/
NODE_PATH=$(npm root -g) node tools/screenshots/shots.js site     # site/assets/
NODE_PATH=$(npm root -g) node tools/screenshots/shots.js look     # 모든 화면과 드문 상태를 두 크기로 (점검용)
```

- 실제 스크린타임과 카메라는 브라우저에 없어서, `fake-native.py`가 임시 복사본에만 대역을 넣어요. `mobile/`은 건드리지 않아요.
- 운동 화면의 사진은 `photo.jpg`예요. 새로 만들 필요가 없어요.
- 잠금 화면(`shield.html`)은 iOS가 그리는 화면을 따라 그린 거예요. 문구를 바꾸면 `mobile/src/platform/blocker.ts`의 `ensureShield()`와 같이 바꿔요.
- 스토어 사진의 문구와 순서는 `shots.js`의 `FRAMES`에 있어요.
- 잠근 앱 목록의 아이콘은 App Store에서 받아 와요(저장소에는 두지 않아요). 다른 앱으로 바꾸려면 `build.sh`의 앱 번호와 `fake-native.py`의 이름을 같이 바꿔요.
- `look`, `store`, `site`는 같은 포트를 쓰니 한 번에 하나씩 돌려요.
- 큰 글자 점검: `SHOTS_BIG=1 SHOTS_WORK=/tmp/hagobwa-big tools/screenshots/build.sh` 다음에 같은 `SHOTS_WORK`로 `shots.js look`을 돌리면, 아이폰 글자 크기를 가장 크게 했을 때의 모습으로 찍혀요. 작은 화면(`-small`)에서 줄이 넘치거나 버튼이 가려지는지 봐요.
- Playwright와 Pretendard 글꼴이 깔려 있어야 해요.
