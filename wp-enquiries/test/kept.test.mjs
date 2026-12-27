// Runs against the WordPress started by ./up.sh.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const cwd = new URL('..', import.meta.url), base = 'http://127.0.0.1:5698';
const page = readFileSync(new URL('../.page', import.meta.url), 'utf8').trim();
const wp = (...a) => execFileSync('docker', ['compose', 'exec', '-T', 'cli', 'wp', ...a], { cwd, encoding: 'utf8' }).trim();
const php = (code) => JSON.parse(wp('eval', `global $wpdb; echo wp_json_encode( ${code} );`));
const rows = () => php("$wpdb->get_results( 'SELECT * FROM ' . kept_table() . ' ORDER BY id' )");
const mails = () => php(`$wpdb->get_col( "SELECT option_value FROM $wpdb->options WHERE option_name LIKE 'test_sent_%'" )`).map((m) => JSON.parse(m));
const post = (body, cookie = '') => fetch(`${base}/wp-admin/admin-post.php`, { method: 'POST', redirect: 'manual', headers: { cookie, connection: 'close' }, body: new URLSearchParams(body) });
const send = (more = {}) => post({ action: 'kept_send', page, name: 'Zoë Hart', email: 'zoe@example.com', phone: '', message: 'Do you run evening classes?', ...more });
const land = async (r) => (await fetch(r.headers.get('location').split('#')[0], { headers: { connection: 'close' } })).text();
async function login(user) {
  const r = await fetch(`${base}/wp-login.php`, { method: 'POST', redirect: 'manual', headers: { connection: 'close', cookie: 'wordpress_test_cookie=WP%20Cookie%20check' }, body: new URLSearchParams({ log: user, pwd: `${user}-for-trying`, testcookie: 1 }) });
  return r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
}
const admin = async (cookie) => (await fetch(`${base}/wp-admin/admin.php?page=kept-enquiries`, { headers: { cookie, connection: 'close' } })).text();
const nonce = (html, act) => new RegExp(`value="kept_${act}"><input type="hidden" name="id" value="(\\d+)"><input type="hidden" id="_wpnonce" name="_wpnonce" value="(\\w+)"`).exec(html);

beforeEach(() => wp('eval', "global $wpdb; $wpdb->query( 'TRUNCATE ' . kept_table() ); $wpdb->query( \"DELETE FROM $wpdb->options WHERE option_name LIKE 'test_sent_%'\" ); update_option( 'test_mail', 'up' );"));

test('a message is saved, emailed, and the visitor is thanked', async () => {
  const r = await send();
  assert.equal(r.status, 303);
  assert.match(await land(r), /Your message is with us/);
  assert.deepEqual([rows().length, rows()[0].mail], [1, 'sent']);
  const [m] = mails();
  assert.equal(m.to, 'owner@example.com');
  assert.match(m.subject, /Zoë Hart/);
  assert.deepEqual(m.headers, ['Reply-To: zoe@example.com']);
});
test('the mail server is down: the message is kept and goes out later, once', async () => {
  wp('option', 'update', 'test_mail', 'down');
  assert.match(await land(await send()), /Your message is with us/);
  assert.deepEqual([rows()[0].mail, rows()[0].mail_error], ['failed', 'SMTP connect() failed.']);
  assert.match(await admin(await login('owner')), /1 enquiry was saved, but the email about it did not go out/);
  wp('option', 'update', 'test_mail', 'up');
  wp('cron', 'event', 'run', 'kept_tick');
  wp('cron', 'event', 'run', 'kept_tick');
  assert.equal(rows()[0].mail, 'sent');
  assert.equal(mails().length, 1);
});
test('it stops trying after six times', async () => {
  wp('option', 'update', 'test_mail', 'down');
  await send();
  wp('eval', 'for ( $i = 0; $i < 9; $i++ ) { kept_tick(); }');
  assert.equal(rows()[0].mail_tries, '6');
});
test('ten clicks at once are one enquiry and one email', async () => {
  const all = await Promise.all(Array.from({ length: 10 }, () => send()));
  assert.ok(all.every((r) => r.headers.get('location').includes('kept=ok')));
  assert.deepEqual([rows().length, mails().length], [1, 1]);
});
test('a mistake sends the visitor back with everything they wrote', async () => {
  const html = await land(await send({ email: 'zoe@', message: 'Two lines\n"and" <b>marks</b>' }));
  assert.match(html, /This email address looks incomplete/);
  assert.match(html, /value="Zoë Hart"/);
  assert.match(html, /Two lines\n&quot;and&quot; marks<\/textarea>/);
  assert.equal(rows().length, 0);
});
test('a robot that fills the hidden field leaves nothing behind', async () => {
  await send({ website: 'http://spam.example' });
  assert.equal(rows().length, 0);
});
test('code in a message is only text in the admin', async () => {
  await send({ name: '"><script>alert(1)</script>', message: "<img src=x onerror=alert(1)> it's 5 < 6 & fine" });
  const html = await admin(await login('owner'));
  assert.doesNotMatch(html, /<script>alert|onerror=alert/);
  assert.match(html, /it&#0?39;s 5 &lt; 6 &amp; fine/);
});
test('a name cannot add lines to the email', async () => {
  await send({ name: 'Zoë\r\nBcc: all@example.com', email: 'zoe@example.com\r\nBcc: all@example.com' });
  for (const m of mails()) assert.doesNotMatch(m.subject + m.headers.join(), /[\r\n]/);
});
test('an author sees no enquiries and cannot download them', async () => {
  await send();
  const helper = await login('helper');
  assert.doesNotMatch(await admin(helper), /zoe@example.com/);
  const n = nonce(await admin(await login('owner')), 'csv');
  const r = await post({ action: 'kept_csv', id: 0, _wpnonce: n[2] }, helper);
  assert.equal(r.status, 403);
});
test('admin buttons need their token', async () => {
  await send();
  const owner = await login('owner');
  assert.equal((await post({ action: 'kept_answered', id: rows()[0].id, _wpnonce: 'nope' }, owner)).status, 403);
  assert.equal(rows()[0].answered_by, '0');
  const n = nonce(await admin(owner), 'answered');
  await post({ action: 'kept_answered', id: n[1], _wpnonce: n[2] }, owner);
  assert.notEqual(rows()[0].answered_by, '0');
});
test('the spreadsheet does not run formulas', async () => {
  await send({ message: '=HYPERLINK("http://bad.example";"click")' });
  const owner = await login('owner');
  const n = nonce(await admin(owner), 'csv');
  const csv = await (await post({ action: 'kept_csv', id: 0, _wpnonce: n[2] }, owner)).text();
  assert.match(csv, /"'=HYPERLINK/);
});
test('WordPress privacy tools find and erase the person', async () => {
  await send();
  await send({ email: 'other@example.com' });
  const found = php("( apply_filters( 'wp_privacy_personal_data_exporters', array() )['kept-enquiries']['callback'] )( 'zoe@example.com', 1 )");
  assert.equal(found.data.length, 1);
  wp('eval', "( apply_filters( 'wp_privacy_personal_data_erasers', array() )['kept-enquiries']['callback'] )( 'zoe@example.com', 1 );");
  assert.deepEqual(rows().map((r) => r.email), ['other@example.com']);
});
test('old enquiries are deleted after the months the owner chose', async () => {
  await send();
  wp('eval', "global $wpdb; $wpdb->query( 'UPDATE ' . kept_table() . \" SET received_at = '2020-01-01 00:00:00'\" ); update_option( 'kept_months', 0 ); kept_tick();");
  assert.equal(rows().length, 1);
  wp('eval', "update_option( 'kept_months', 12 ); kept_tick();");
  assert.equal(rows().length, 0);
});
test('no PHP warning was logged on the way', () => {
  const log = execFileSync('docker', ['compose', 'exec', '-T', 'cli', 'sh', '-c', 'cat /var/www/html/wp-content/debug.log 2>/dev/null || true'], { cwd, encoding: 'utf8' });
  assert.equal(log.split('\n').filter((l) => l.includes('kept-enquiries')).join('\n'), '');
});
