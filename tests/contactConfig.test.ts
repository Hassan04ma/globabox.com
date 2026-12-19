import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  CALL_PHONE_DISPLAY, CALL_PHONE_INTERNATIONAL,
  WHATSAPP_BUSINESS_DISPLAY, WHATSAPP_BUSINESS_NUMBER, WHATSAPP_BUSINESS_LINK, buildWhatsAppUrl
} from '../src/contactConfig';
import { DISPLAY_PHONE, ORDER_SUPPORT_NUMBER, WHATSAPP_NUMBER, WHATSAPP_LINK, WA_LINK } from '../src/data';

// Call line is unchanged and independent from WhatsApp.
assert.equal(CALL_PHONE_DISPLAY, '0649264408');
assert.equal(CALL_PHONE_INTERNATIONAL, '+212649264408');
assert.equal(ORDER_SUPPORT_NUMBER, '0649264408');
assert.equal(DISPLAY_PHONE, '0649264408');

// WhatsApp Business uses the new number, in wa.me international format (212, no 0, no +).
assert.equal(WHATSAPP_BUSINESS_DISPLAY, '0714170976');
assert.equal(WHATSAPP_BUSINESS_NUMBER, '212714170976');
assert.match(WHATSAPP_BUSINESS_NUMBER, /^212[5-7]\d{8}$/);
assert.equal(WHATSAPP_BUSINESS_LINK, 'https://wa.me/212714170976');
assert.equal(WHATSAPP_NUMBER, WHATSAPP_BUSINESS_NUMBER);
assert.equal(WHATSAPP_LINK, WHATSAPP_BUSINESS_LINK);
assert.equal(WA_LINK, WHATSAPP_BUSINESS_LINK);
assert.notEqual(WHATSAPP_NUMBER, CALL_PHONE_INTERNATIONAL.replace('+', ''));

// Pre-filled messages are encoded correctly (accents, Arabic, line breaks, &).
assert.equal(buildWhatsAppUrl(), 'https://wa.me/212714170976');
assert.equal(buildWhatsAppUrl('   '), 'https://wa.me/212714170976');
const msg = 'Bonjour Globabox, réf: GB-1 & total 299 DH\nالسلام عليكم';
const url = new URL(buildWhatsAppUrl(msg));
assert.equal(url.hostname, 'wa.me');
assert.equal(url.pathname, '/212714170976');
assert.equal(url.searchParams.get('text'), msg);

// No source file may still point WhatsApp at the old number or build wa.me links by hand.
const files: string[] = [];
const walk = (dir: string) => { for (const n of readdirSync(dir)) { const p = join(dir, n); statSync(p).isDirectory() ? walk(p) : /\.(tsx?|html)$/.test(n) && files.push(p); } };
walk('src'); walk('cloudflare'); files.push('index.html');
for (const f of files) {
  const src = readFileSync(f, 'utf8');
  assert.ok(!/wa\.me\/212649264408|phone=212649264408/.test(src), `${f}: old WhatsApp number`);
  if (!f.endsWith('contactConfig.ts')) assert.ok(!/wa\.me\/\$\{|api\.whatsapp\.com\/send/.test(src), `${f}: build WhatsApp URLs with buildWhatsAppUrl()`);
}

console.log('contactConfig tests passed');
