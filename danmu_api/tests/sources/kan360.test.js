import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMissingBilibiliEpisodes } from '../../sources/kan360.js';

test('360滞后时只补缺失数字集', () => {
  const season = [
    { title: '196', ep_id: 3854820, link: 'https://www.bilibili.com/bangumi/play/ep3854820' },
    { title: '206', ep_id: 4292450, section_type: 1, link: 'https://www.bilibili.com/bangumi/play/ep4292450' },
    { title: '206', ep_id: 3854830, section_type: 0, link: 'https://www.bilibili.com/bangumi/play/ep3854830' },
    { title: 'PV', ep_id: 1, link: 'https://www.bilibili.com/bangumi/play/ep1' },
    { title: '206', ep_id: 3854830, link: 'https://www.bilibili.com/bangumi/play/ep3854830' },
  ];
  assert.deepEqual(buildMissingBilibiliEpisodes(season, ['1', '196']), [
    { name: '206', url: 'https://www.bilibili.com/bangumi/play/ep3854830', title: '【bilibili1】 第206集', sort: '206' },
  ]);
});
