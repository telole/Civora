'use strict';
// Local integration test only; every run creates an isolated synthetic account.
// Point CIVORA_TEST_URL at a fresh live build with a disposable PostgreSQL database.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const base = new URL(process.env.CIVORA_TEST_URL || 'http://127.0.0.1:8080/');
if (!['127.0.0.1','localhost','[::1]'].includes(base.hostname)) throw Error('Local QA server required');
const uid = 'warga.qa-' + crypto.randomBytes(5).toString('hex');
const password = () => crypto.randomBytes(24).toString('base64url');

async function run() {
  const browser = await chromium.launch({headless:true, executablePath:process.env.CHROMIUM_PATH || undefined});
  try {
    const errors = [];
    const p = await browser.newPage({viewport:{width:1440,height:900},locale:'id-ID',reducedMotion:'reduce'});
    p.setDefaultTimeout(16000);
    p.on('pageerror',e => errors.push(e.message));
    p.on('console',m => {if (m.type()==='error') errors.push(m.text());});
    await p.route('**/*',r => new URL(r.request().url()).origin===base.origin ? r.continue() : r.abort());
    const go = async hash => {
      await p.goto(new URL('?' + crypto.randomUUID() + '#' + hash,base).href);
      await p.locator('#main-content').waitFor();
    };
    const find = selector => p.locator(selector).first();
    const assertVisible = async selector => { await find(selector).waitFor({state:'visible'}); };
    const fill = (name,value) => p.locator('[name='+name+']').fill(value);
    const click = selector => p.locator(selector).first().click();
    const submit = id => click('#'+id+' button[type=submit]');
    const waitRoute = async hash => p.waitForURL(url => url.hash === '#' + hash);
    const layout = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth+1), 'Horizontal overflow on ' + p.url());
    const capture = async name => {
      if (!process.env.CIVORA_ACCOUNT_SHOTS) return;
      const folder = path.resolve(process.env.CIVORA_ACCOUNT_SHOTS);
      fs.mkdirSync(folder, {recursive:true});
      await p.evaluate(() => document.fonts.ready);
      await p.screenshot({path:path.join(folder,name+'.png'),animations:'disabled', fullPage:false});
    };
    const oldPass=password(),newPass=password();
    await p.goto(new URL('?demo=1#beranda',base).href);
    await assertVisible('.drb-hero');
    await capture('live-home');
    assert.equal(await p.locator('#demo-role-form, #open-demo-mode-btn').count(),0);
    await layout();
    await go('landing'); await assertVisible('.drb-hero');
    assert.equal(await p.locator('#intro:visible').count(),0);
    await go('login'); await assertVisible('#auth-form');
    await go('akun'); await waitRoute('masuk');
    await assertVisible('#auth-form');
    await capture('live-login');
    await p.setViewportSize({width:390,height:844});
    await layout();
    await go('daftar');
    if (process.env.CIVORA_REGISTRATION === 'closed') {
      await p.getByText('Pendaftaran akun baru sedang ditutup.', { exact:false }).waitFor();
      assert.equal(await p.locator('#auth-form').count(),0);
      await layout();await capture('live-registration-closed');
      assert.deepEqual(errors,[]);
      console.log('PASS: disabled registration does not collect new account details.');
      return;
    }
    await assertVisible('#auth-form');await layout();await capture('live-register-mobile');
    await fill('displayName','Warga Pengujian');
    await fill('username',uid);
    await p.selectOption('[name=district]','Kec. Tembalang');
    await fill('password',oldPass);
    await submit('auth-form'); await waitRoute('dashboard');
    await assertVisible('.live-summary'); await layout();
    await p.waitForFunction(() => !document.querySelector('.live-summary').textContent.includes('…'));
    await capture('live-dashboard-mobile');
    await click('[aria-label="Buka menu modul"]');
    await click('#portal-sidebar a[href="#akun"]');
    await click('[data-open-profile]');
    await assertVisible('#profile-form');
    await fill('displayName','Nama Warga Uji');
    await submit('profile-form');
    await assertVisible('#profile-form [role=status]');
    await p.reload();
    await click('[data-open-profile]');
    await assertVisible('#profile-form');
    assert.equal(await p.inputValue('#profile-form [name=displayName]'),'Nama Warga Uji');
    await click('[data-close-profile]');
    await p.evaluate(() => window.scrollTo(0,0));
    await capture('live-profile-mobile');
    await click('[data-open-password]');
    await fill('currentPassword',oldPass); await fill('newPassword',newPass); await fill('confirmPassword',newPass);
    await submit('password-form');
    await assertVisible('#password-form [role=status]'); await layout();
    await capture('live-password-updated');await click('[data-close-profile]');
    await click('#live-logout'); await waitRoute('beranda');
    await go('masuk');
    await fill('username',uid); await fill('password',newPass);
    await submit('auth-form'); await waitRoute('dashboard');
    await click('a[href="#notifikasi"]:visible'); await waitRoute('notifikasi');
    await assertVisible('#main-content h1');
    await layout();
    await go('akun'); await click('#live-logout'); await waitRoute('beranda');
    await go('dashboard'); await waitRoute('masuk');
    assert.deepEqual(errors,[]);
    console.log('PASS: live-only entry, register, login, mobile navigation, profile persistence, password change, notifications and logout.');
  } finally {await browser.close();}
}
run().catch(e => {console.error(e.message);process.exitCode=1;});
