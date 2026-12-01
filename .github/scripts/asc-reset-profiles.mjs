// Deletes the App Store provisioning profiles of every com.hagobwa.app* bundle ID, so the next
// `eas credentials:configure-build` makes fresh ones. A profile copies the App ID's capabilities
// when it is created: profiles made before Family Controls (Distribution) was assigned don't
// carry it, and App Review rejects the build.
//
// Needs EXPO_ASC_API_KEY_PATH, EXPO_ASC_KEY_ID, EXPO_ASC_ISSUER_ID (App Store Connect API key).
import { createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';

const PREFIX = process.argv[2] || 'com.hagobwa.app';
const { EXPO_ASC_API_KEY_PATH: keyPath, EXPO_ASC_KEY_ID: kid, EXPO_ASC_ISSUER_ID: iss } = process.env;
if (!keyPath || !kid || !iss) throw new Error('App Store Connect API key env is missing');

const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
function token() {
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: 'ES256', kid, typ: 'JWT' });
  const body = b64({ iss, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' });
  const sig = createSign('SHA256').update(`${head}.${body}`).sign({ key: readFileSync(keyPath), dsaEncoding: 'ieee-p1363' });
  return `${head}.${body}.${sig.toString('base64url')}`;
}
async function api(method, path) {
  const res = await fetch(`https://api.appstoreconnect.apple.com${path}`, { method, headers: { Authorization: `Bearer ${token()}` } });
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : res.json();
}

const ids = await api('GET', `/v1/bundleIds?filter[identifier]=${PREFIX}&limit=200`);
let deleted = 0;
for (const b of ids.data.filter((d) => d.attributes.identifier.startsWith(PREFIX))) {
  // Capabilities are only printed for the log; a failure there must not stop the reset.
  const caps = await api('GET', `/v1/bundleIds/${b.id}/bundleIdCapabilities`).catch((e) => ({ data: [], error: e.message }));
  console.log(`${b.attributes.identifier}: ${caps.data.map((c) => c.attributes.capabilityType).join(', ') || caps.error || '(none)'}`);
  const profiles = await api('GET', `/v1/bundleIds/${b.id}/profiles`);
  for (const p of profiles.data) {
    if (p.attributes.profileType !== 'IOS_APP_STORE') continue;
    console.log(`  delete profile "${p.attributes.name}" (${p.attributes.profileState}, made ${p.attributes.createdDate ?? '?'})`);
    await api('DELETE', `/v1/profiles/${p.id}`);
    deleted++;
  }
}
console.log(`Deleted ${deleted} App Store profile(s). eas-cli creates new ones next.`);
