# V8 Tag Exposure Model Fix

本次只优化 AI 话题推荐中的「预计曝光助推」计算逻辑，不改页面结构、不改合规审核、不改视频 ASR。

## 改动

- 继续使用 `data/mock_trend_pool_weekly_increment.json` 作为近 7 日话题增量 mock pool。
- 新增基于榜单数据的稳定估算模型：
  - topic rank
  - topic score
  - 近 7 日增量百分比
  - 内容匹配度 matchScore
  - AI 视觉识别匹配度 visualBoost
  - mock 浏览量池规模 recentViews
- 替代原先偏固定的 `+38%` 展示，让不同 tag 的预计助推更有差异、更像真实产品指标。
- 推荐原因文案改为解释「结合近7日增量、榜单排名、内容匹配度和流量池规模估算」。

## 说明

该数值仍然是 demo mock 指标，不代表真实小红书流量预测结果；但计算方式已经更接近一个产品原型中的 heuristic scoring model。
