// 自包含弹幕链接：编码/验签往返、篡改拒绝、密钥隔离。全部离线。

import test from 'node:test';
import assert from 'node:assert';
import { Globals } from '../../configs/globals.js';
import { encodeCommentLink, decodeCommentLink, isSelfContainedCommentId } from '../../utils/comment-link-util.js';

test('comment-link roundtrip preserves merged url/title/animeTitle', async () => {
  Globals.init({ LOG_LEVEL: 'error', TOKEN: 'test-token' });
  const seg = await encodeCommentLink({
    url: 'tencent:https://v.qq.com/x/page/abc.html$$$iqiyi:https://www.iqiyi.com/v_xyz.html',
    title: '【qq&qiyi】 01:第一集',
    animeTitle: '某剧(2026)【电视剧】from tencent&iqiyi'
  });
  assert.ok(isSelfContainedCommentId(seg));
  const decoded = await decodeCommentLink(seg);
  assert.strictEqual(decoded.url, 'tencent:https://v.qq.com/x/page/abc.html$$$iqiyi:https://www.iqiyi.com/v_xyz.html');
  assert.strictEqual(decoded.title, '【qq&qiyi】 01:第一集');
  assert.strictEqual(decoded.animeTitle, '某剧(2026)【电视剧】from tencent&iqiyi');
});

test('comment-link rejects tampered payload and wrong secret', async () => {
  Globals.init({ LOG_LEVEL: 'error', TOKEN: 'test-token' });
  const seg = await encodeCommentLink({ url: 'https://www.iqiyi.com/v_xyz.html', title: 't', animeTitle: 'a' });
  const tampered = seg.slice(0, 12) + (seg[12] === 'A' ? 'B' : 'A') + seg.slice(13);
  assert.strictEqual(await decodeCommentLink(tampered), null);
  Globals.init({ LOG_LEVEL: 'error', TOKEN: 'other-token' });
  assert.strictEqual(await decodeCommentLink(seg), null);
  assert.strictEqual(await decodeCommentLink('10099'), null);
  assert.strictEqual(await encodeCommentLink({ url: '' }), null);
});
