// Screenshots of the app as iPhone users see it. Run build.sh first.
//   node shots.js store   -> docs/store-screenshots/store-1..5.png (6.9") and 6.3/ (6.3")
//   node shots.js site    -> site/assets/screen-*.jpg and og.jpg
//   node shots.js look    -> $WORK/look/*.png: every screen at 390x844 and 375x667, for checking a change
// Needs Playwright (NODE_PATH=$(npm root -g) where it is installed globally).
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path'); const os = require('os');
const REPO = path.resolve(__dirname, '../..');
const WORK = process.env.SHOTS_WORK || path.join(process.env.TMPDIR || os.tmpdir(), 'hagobwa-shots');
const mode = process.argv[2] || 'look';
const STORE = process.env.SHOTS_OUT || path.join(REPO, 'docs/store-screenshots');
const SITE = process.env.SHOTS_OUT || path.join(REPO, 'site/assets');

const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf' };
function serve(root, port) {
  return http.createServer((q, r) => {
    let f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { const h = f + '.html'; f = fs.existsSync(h) ? h : path.join(root, 'index.html'); }
    r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  }).listen(port);
}
const APP = 'http://localhost:8092', PAGES = 'http://localhost:8093';

// A month of use ending today: 23 push-ups a minute ago, 23 minutes in the bank, a 12-day streak.
const day = 86400e3, now = Date.now();
const skip = new Set([12, 13, 19, 25]);
const reps = [23, 31, 18, 42, 27, 55, 36, 22, 48, 15, 33, 26, 0, 0, 38, 52, 19, 29, 44, 0, 35, 24, 57, 16, 41, 0, 28, 37, 21, 46, 32];
const history = (now) => {
  const workouts = []; const usage = {};
  for (let d = 0; d < 31; d++) {
    if (skip.has(d)) continue;
    workouts.push({ id: 'w' + d, at: now - d * day - (d ? 3600e3 : 60e3), exercise: 'pushup', reps: reps[d], earnedSec: reps[d] * 60 });
    if (d % 4 === 2) workouts.push({ id: 's' + d, at: now - d * day - 7200e3, exercise: 'squat', reps: 20, earnedSec: 600 });
    if (d) usage[new Date(now - d * day).toISOString().slice(0, 10)] = { a: Math.round(reps[d] * 54) };
  }
  return { workouts, usage };
};
const { workouts, usage } = history(now);
const seed = (patch = {}, at = now) => JSON.stringify({ version: 1, state: {
  onboarded: true, goalHours: 2, lockedApps: [], difficulty: 'normal', sound: true, guideSeen: ['pushup', 'squat'],
  bank: { balanceSec: 1380, ...history(at), emergency: { day: '', used: 0 }, session: null },
  blockerSince: 0, blockerCharged: 0, blockerUntil: -1, firstOpenedAt: at - 40 * day, ...patch } });
// The month calendar in store picture 5 is nearly empty early in a month, so that one screen is
// always taken as if on the last day of a month. (Only that one: a stopped clock also stops animations.)
const STORE_DAY = new Date(2026, 11, 31, 9, 37).getTime();

const SCREENS = {
  home: [APP + '/'], workout: [APP + '/workout?cam=photo&n=23'], lock: [PAGES + '/shield.html'],
  apps: [APP + '/lock'], stats: [APP + '/stats', '이번 달'],
};
const FRAMES = [
  { n: 1, img: 'home', t: '운동한 만큼만\n앱이 열려요', bg: '#E0454A', fg: '#FFFFFF' },
  { n: 2, img: 'workout', t: '푸시업 1개에 1분', bar: '#FFFFFF' },
  { n: 3, img: 'lock', t: '다 쓰면\n다시 잠겨요' },
  { n: 4, img: 'apps', t: '잠글 앱은\n내가 골라요' },
  { n: 5, img: 'stats', t: '운동한 날이\n쌓여요' },
];
// name, route, text to tap first, state (see STATES; fresh = before onboarding)
const LOOK = [
  ['onboarding', '/onboarding?picked=0', '', 'fresh'], ['onboarding-denied', '/onboarding?picked=0&denied', '계속', 'fresh'], ['onboarding-picked', '/onboarding', '', 'fresh'],
  ['home', '/'], ['home-locked', '/', '', 'locked'], ['home-new', '/?picked=0', '', 'empty'], ['home-off', '/?off'],
  ['lock', '/lock'], ['lock-locked', '/lock', '', 'locked'], ['lock-none', '/lock?picked=0'], ['lock-off', '/lock?off'],
  ['stats-today', '/stats'], ['stats-new', '/stats', '', 'empty'], ['stats-week', '/stats', '이번 주'], ['stats-month', '/stats', '이번 달'], ['stats-all', '/stats', '전체'],
  ['lock-saving', '/lock?saving'], ['onboarding-saving', '/onboarding?picked=0&saving', '', 'fresh'], ['settings', '/settings'], ['guide', '/workout?cam=setup', '', 'noguide'], ['guide-squat', '/workout?cam=setup', '스쿼트', 'nosquat'],
  ['workout-setup', '/workout?cam=setup'], ['workout-count', '/workout?cam=photo&n=23'], ['workout-loading', '/workout?cam=loading'],
  ['workout-denied', '/workout?cam=denied'], ['workout-offline', '/workout?cam=offline'], ['done', '/done?id=w0&fresh=1&added=1380'], ['done-record', '/done?id=w3'],
  // Less common states, where a number on screen is most likely to be wrong.
  ['workout-squat', '/workout?cam=setup', '스쿼트'], ['workout-capped', '/workout?cam=photo&n=42', '', 'capped'], ['workout-full', '/workout?cam=photo&n=12', '', 'full'],
  ['done-capped', '/done?id=w0&fresh=1&added=600', '', 'capped'], ['done-full', '/done?id=w0&fresh=1&added=0', '', 'full'], ['done-lapsed', '/done?id=w6', '', 'lapsed'], ['home-full', '/', '', 'full'], ['home-lapsed', '/', '', 'lapsed'],
  // Lock hours (shown once turned on in the hidden test tools): the row, outside and inside the period with nothing charged, and the sheet.
  ['lock-hours', '/lock', '', 'hours'], ['lock-hours-outside', '/lock', '', 'hoursOut'], ['lock-hours-inside', '/lock', '', 'hoursIn'],
  ['home-hours-outside', '/', '', 'hoursOut'], ['lock-hours-sheet', '/lock', '잠그는 시간', 'hoursNight'],
];
// Whole-hour periods around now: one that holds this moment and one that starts three hours from now.
const hour = new Date(now).getHours(); const at = (h) => ((hour + h + 24) % 24) * 60;
const none = { balanceSec: 0, workouts, usage, emergency: { day: '', used: 0 }, session: null };
const STATES = {
  empty: { bank: { balanceSec: 0, workouts: [], usage: {}, emergency: { day: '', used: 0 }, session: null } },
  locked: { bank: { balanceSec: 0, workouts, usage, emergency: { day: '', used: 0 }, session: null } },
  noguide: { guideSeen: [] },
  nosquat: { guideSeen: ['pushup'] },
  capped: { goalHours: 1, bank: { balanceSec: 3000, workouts, usage, emergency: { day: '', used: 0 }, session: null } }, // room for 10 more minutes
  full: { bank: { balanceSec: 7200, workouts, usage, emergency: { day: '', used: 0 }, session: null } },
  hours: { labs: true },
  hoursOut: { labs: true, lockHours: { on: true, start: at(3), end: at(11) }, bank: none },
  hoursIn: { labs: true, lockHours: { on: true, start: at(-1), end: at(2) }, bank: none },
  hoursNight: { labs: true, lockHours: { on: true, start: 22 * 60, end: 7 * 60 } },
  lapsed: { bank: { balanceSec: 300, workouts: workouts.filter((w) => now - w.at > 5 * day), usage: {}, emergency: { day: '', used: 0 }, session: null } }, // nothing for five days
};

(async () => {
  const servers = [serve(path.join(WORK, 'web'), 8092), serve(path.join(WORK, 'pages'), 8093)];
  const b = await chromium.launch();
  const screen = async (file, [url, tap], { scale = 3, w = 390, h = 844, insets = [59, 34], state = seed(), jpeg, clock } = {}) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale }); const p = await ctx.newPage();
    const cdp = await ctx.newCDPSession(p);
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: insets[0], topMax: insets[0], bottom: insets[1], bottomMax: insets[1] } });
    if (state) await p.addInitScript((s) => localStorage.setItem('hagobwa-v1', s), state);
    if (clock) await p.clock.setFixedTime(clock);
    p.on('pageerror', (e) => console.log('pageerror', file, e.message.slice(0, 160)));
    await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(1800);
    if (tap) { await p.getByText(tap, { exact: true }).last().click(); await p.waitForTimeout(500); }
    // Under load a picture can still be arriving; a half-drawn icon looks like a bug in the app.
    await p.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 5000 }).catch(() => {});
    await p.screenshot({ path: file, ...(jpeg && { type: 'jpeg', quality: 84 }) }); await ctx.close();
  };
  const page = async (file, url, w, h, scale, jpeg) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale }); const p = await ctx.newPage();
    await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(500);
    await p.screenshot({ path: file, omitBackground: false, ...(jpeg && { type: 'jpeg', quality: 88 }) }); await ctx.close();
  };
  const raw = path.join(WORK, 'pages/raw'); fs.mkdirSync(raw, { recursive: true });

  if (mode === 'store') {
    fs.mkdirSync(path.join(STORE, '6.3'), { recursive: true });
    await Promise.all(Object.entries(SCREENS).map(([n, s]) => screen(`${raw}/${n}.png`, s, n === 'stats' ? { state: seed({}, STORE_DAY), clock: STORE_DAY } : {})));
    const frame = (f, w, h, dir) => {
      const q = new URLSearchParams({ img: f.img, t: f.t, ...(f.bg && { bg: f.bg }), ...(f.fg && { fg: f.fg }), ...(f.bar && { bar: f.bar }), ...(w !== 440 && { z: String(w / 440) }) });
      return page(`${dir}/store-${f.n}.png`, `${PAGES}/frame.html?${q}`, w, h, 3);
    };
    // 6.9" is 1320x2868 and 6.3" is 1206x2622: the same page at two widths, 3 pixels per point.
    await Promise.all(FRAMES.flatMap((f) => [frame(f, 440, 956, STORE), frame(f, 402, 874, path.join(STORE, '6.3'))]));
    console.log('wrote', STORE);
  } else if (mode === 'site') {
    fs.mkdirSync(SITE, { recursive: true });
    await Promise.all(['home', 'workout', 'lock'].flatMap((n) => [
      screen(`${SITE}/screen-${n}.jpg`, SCREENS[n], { scale: 660 / 390, insets: [47, 34], jpeg: true }), // 660px wide: twice the widest it is shown
      screen(`${raw}/${n}.png`, SCREENS[n], { scale: 2, insets: [47, 34] }),
    ]));
    await page(`${SITE}/og.jpg`, `${PAGES}/og.html`, 1200, 630, 1, true);
    console.log('wrote', SITE);
  } else {
    const out = path.join(WORK, 'look'); fs.mkdirSync(out, { recursive: true });
    await Promise.all(LOOK.flatMap(([n, route, tap, st]) => {
      const state = st === 'fresh' ? null : seed(STATES[st]);
      return [screen(`${out}/${n}.png`, [APP + route, tap], { scale: 1, state }), screen(`${out}/${n}-small.png`, [APP + route, tap], { scale: 1, w: 375, h: 667, insets: [20, 0], state })];
    }));
    console.log('wrote', out);
  }
  await b.close(); servers.forEach((s) => s.close());
})();
