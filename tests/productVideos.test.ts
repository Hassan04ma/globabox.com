import assert from 'node:assert/strict';
import { sanitizeProductVideos, sniffVideo, videoShape, productVideosOf, uploadedVideoKey, mimeFromUrl, MAX_PRODUCT_VIDEOS } from '../src/productVideos';

const own = 'https://globabox.com/api/product-video/0f8fad5b-d9cb-469f-a165-70867728950e.mp4';
const ownWebm = 'https://globabox.com/api/product-video/7c9e6679-7425-40de-944b-e07fc1f90ae7.webm';

// Signatures
assert.equal(sniffVideo(new Uint8Array([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d])), 'video/mp4');
assert.equal(sniffVideo(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0])), 'video/webm');
assert.equal(sniffVideo(new TextEncoder().encode('<html>not a video</html>')), null);

// URL helpers
assert.equal(uploadedVideoKey(own), '0f8fad5b-d9cb-469f-a165-70867728950e.mp4');
assert.equal(uploadedVideoKey('https://x.test/api/product-video/../../etc'), null);
assert.equal(mimeFromUrl('https://cdn.test/a/b.WEBM?x=1'), 'video/webm');
assert.equal(mimeFromUrl('https://cdn.test/page.html'), undefined);

// Validation
const v = sanitizeProductVideos([
  { url: own, size: 1234, width: 1080, height: 1920, duration: 12.345, poster: 'https://cdn.test/cover.jpg' },
  { url: 'http://insecure.test/a.mp4' },                    // not HTTPS
  { url: 'https://cdn.test/clip.mp4', width: 1920, height: 1080 },
  { url: 'https://cdn.test/page.html' },                     // not a video file
  { url: 'https://evil.test/api/product-video/0f8fad5b-d9cb-469f-a165-70867728950e.mp4' }, // foreign "upload"
  { url: own },                                              // duplicate
  { url: 'javascript:alert(1)' }, { url: 'https://user:pw@cdn.test/a.mp4' }, 'junk', null,
  { url: ownWebm, poster: 'http://insecure.test/p.jpg' },
], 'globabox.com');
assert.equal(v.length, 3);
assert.deepEqual(v[0], { id: '0f8fad5b-d9cb-469f-a165-70867728950e', url: '/api/product-video/0f8fad5b-d9cb-469f-a165-70867728950e.mp4', source: 'upload', mimeType: 'video/mp4', size: 1234, width: 1080, height: 1920, duration: 12.35, poster: 'https://cdn.test/cover.jpg' });
assert.equal(v[1].source, 'external'); assert.equal(v[1].mimeType, 'video/mp4');
assert.equal(v[2].mimeType, 'video/webm'); assert.equal(v[2].poster, undefined, 'insecure poster dropped');
assert.equal(sanitizeProductVideos(Array.from({ length: 9 }, (_, i) => ({ url: `https://cdn.test/${i}.mp4` }))).length, MAX_PRODUCT_VIDEOS, 'max 5 videos');
assert.deepEqual(sanitizeProductVideos(undefined), []);
assert.deepEqual(sanitizeProductVideos('x'), []);

assert.equal(sanitizeProductVideos([{ url: '/api/product-video/0f8fad5b-d9cb-469f-a165-70867728950e.webm' }])[0].source, 'upload', 'site-relative upload path');
assert.equal(sanitizeProductVideos([{ url: '/api/product-video/../../secret' }]).length, 0);
assert.equal(sanitizeProductVideos([{ url: 'http://globabox.com/api/product-video/0f8fad5b-d9cb-469f-a165-70867728950e.mp4' }], 'globabox.com').length, 0, 'http not accepted outside localhost');
assert.equal(sanitizeProductVideos([{ url: 'https://cdn.test/a.mp4', poster: 'https://globabox.com/api/product-media/0f8fad5b-d9cb-469f-a165-70867728950e' }])[0].poster, '/api/product-media/0f8fad5b-d9cb-469f-a165-70867728950e', 'own cover stored site-relative');
// Shapes
assert.equal(videoShape({ width: 1080, height: 1920 }), 'vertical');
assert.equal(videoShape({ width: 1080, height: 1080 }), 'square');
assert.equal(videoShape({ width: 1920, height: 1080 }), 'horizontal');
assert.equal(videoShape({}), 'square');

// Backward compatibility: products without videos and legacy video links in the photo gallery
assert.deepEqual(productVideosOf({ image: 'https://cdn.test/a.jpg', images: ['https://cdn.test/a.jpg'], additionalImages: [] }), []);
const legacy = productVideosOf({ image: 'https://cdn.test/a.jpg', additionalImages: ['https://cdn.test/b.jpg', 'https://cdn.test/demo.mp4'] });
assert.equal(legacy.length, 1); assert.equal(legacy[0].url, 'https://cdn.test/demo.mp4');
assert.equal(productVideosOf({ videos: [{ url: 'https://cdn.test/demo.mp4' }], additionalImages: ['https://cdn.test/demo.mp4'] }).length, 1, 'no duplicate');

console.log('product video model tests passed');
