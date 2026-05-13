import trendPool from "@/data/mock_trend_pool_weekly_increment.json";
import type { VisualInsight, VisualCategoryKey } from "@/lib/visualClassifier";

export type TagRecommendation = {
  tag: string;
  category: string;
  recentViews: string;
  sevenDayGrowth: number;
  matchScore: number;
  expectedLift: number; // deprecated: kept for internal sorting only
  expectedExposureWan: number;
  expectedExposureLabel: string;
  reason: string;
  keywords: string[];
  source: "weekly_increment_pool" | "built_in_fallback";
};

type PoolTrend = {
  rank?: number;
  topic?: string;
  tag?: string;
  category?: string;
  score?: number;
};

type PoolCategory = {
  key: VisualCategoryKey | string;
  label: string;
  trends: PoolTrend[];
};

type TopicSeed = Omit<TagRecommendation, "matchScore" | "expectedLift" | "expectedExposureWan" | "expectedExposureLabel" | "reason"> & {
  key: string;
  rank: number;
  score: number;
  baseLift: number;
  reasons: string[];
  estimatedViewsWan: number;
};

const CATEGORY_ALIASES: Record<string, string[]> = {
  trend: ["潮流", "流行", "热点", "露营", "盲盒", "运动", "发型", "鞋", "羽绒服"],
  pets: ["宠物", "猫", "狗", "猫咪", "狗狗", "毛孩子", "养猫", "金毛"],
  food: ["美食", "吃", "甜品", "奶茶", "咖啡", "早餐", "晚餐", "夜宵", "探店", "做饭", "家常菜"],
  beauty: ["美妆", "化妆", "妆容", "彩妆", "护肤", "口红", "美甲", "面霜", "精华", "试色", "腮红"],
  parenting: ["母婴", "宝宝", "育儿", "怀孕", "孕期", "亲子", "幼儿园", "辅食"],
  all: ["小红书", "搞笑", "日常", "vlog", "生活", "五一", "热门"],
  photography: ["摄影", "拍照", "照片", "滤镜", "修图", "p图", "相机", "构图", "教程"],
  life_log: ["生活", "日常", "记录", "公园", "户外", "散步", "周末", "vlog", "旅行", "citywalk", "松弛"],
  fashion: ["时尚", "穿搭", "ootd", "通勤", "长靴", "鞋", "外套", "裙子", "显瘦", "发型", "搭配"],
  hobbies: ["兴趣", "手工", "拼豆", "画画", "diy", "玩具", "教程", "解压", "游戏"],
  film_tv: ["影视", "电影", "电视剧", "短剧", "解说", "剧情", "演员", "追剧"],
  entertainment: ["娱乐", "明星", "综艺", "搞笑", "热门", "美女", "手势舞"]
};

const FALLBACK_TOPICS: TopicSeed[] = [
  { key: "beauty-creator", tag: "美妆博主", category: "美妆", recentViews: "4.2亿浏览", sevenDayGrowth: 38, baseLift: 18, keywords: ["美妆", "化妆", "妆容", "底妆", "口红", "眼影", "粉底", "护肤", "彩妆", "种草"], reasons: ["内容与美妆种草场景匹配", "近7日美妆类内容互动活跃"], rank: 999, score: 78, estimatedViewsWan: 42000, source: "built_in_fallback" },
  { key: "planting-video", tag: "种草视频", category: "种草", recentViews: "2.8亿浏览", sevenDayGrowth: 41, baseLift: 16, keywords: ["推荐", "种草", "好用", "分享", "测评", "开箱", "产品", "体验"], reasons: ["适合产品体验与真实分享内容", "近期种草类话题增量较高"], rank: 999, score: 76, estimatedViewsWan: 28000, source: "built_in_fallback" },
  { key: "park-effect", tag: "公园20分钟效应", category: "生活记录", recentViews: "1.7亿浏览", sevenDayGrowth: 46, baseLift: 17, keywords: ["公园", "散步", "户外", "周末", "治愈", "松弛", "citywalk", "草坪", "晒太阳"], reasons: ["适合户外、公园、松弛生活内容", "近期生活方式话题活跃度高"], rank: 999, score: 75, estimatedViewsWan: 17000, source: "built_in_fallback" },
  { key: "cfa-study", tag: "CFA备考", category: "学习成长", recentViews: "1.1亿浏览", sevenDayGrowth: 29, baseLift: 13, keywords: ["cfa", "CFA", "金融", "证书", "level", "一级", "二级", "通过", "备考"], reasons: ["图片/文案与 CFA 证书内容相关", "垂类精准度高，适合获取长尾搜索流量"], rank: 999, score: 72, estimatedViewsWan: 11000, source: "built_in_fallback" },
  { key: "ai-tool", tag: "AI工具", category: "创作", recentViews: "1.6亿浏览", sevenDayGrowth: 58, baseLift: 18, keywords: ["AI", "人工智能", "工具", "效率", "产品", "demo", "自动", "智能"], reasons: ["AI工具讨论近期增速高", "适合产品/效率工具内容"], rank: 999, score: 78, estimatedViewsWan: 16000, source: "built_in_fallback" }
];

function normalizeTag(tag: string) {
  return (tag || "").replace(/^#+/, "").replace(/#+$/, "").trim();
}

function normalizeText(text: string) {
  return (text || "").toLowerCase().replace(/[#＃\s，。,.!?！？、:：；;()（）\[\]【】_\-]/g, "");
}

function estimateRecentViewsWan(rank: number, score: number, categoryKey: string) {
  // 用榜单 rank + score 生成一个稳定的 mock 浏览量。
  // 不是随机数，确保同一个话题每次推荐展示一致；也让后续 expected lift 有数据依据。
  const categoryScale: Record<string, number> = {
    all: 1.28,
    beauty: 1.18,
    food: 1.08,
    fashion: 1.05,
    life_log: 0.96,
    photography: 0.9,
    pets: 0.88,
    entertainment: 1.14,
    film_tv: 1.05,
    parenting: 0.82,
    hobbies: 0.78,
    trend: 1.12
  };
  const rankPower = Math.max(0.18, (72 - Math.min(rank, 72)) / 72);
  const scorePower = Math.max(0.2, score / 100);
  const base = 520 + scorePower * 8200 + Math.pow(rankPower, 1.55) * 26000;
  const scale = categoryScale[categoryKey] || 0.95;
  return Math.round(base * scale);
}

function formatViews(viewsWan: number) {
  if (viewsWan >= 10000) return `${(viewsWan / 10000).toFixed(1)}亿浏览`;
  return `${Math.max(1, Math.round(viewsWan))}万浏览`;
}

function formatExposureWan(exposureWan: number) {
  const value = Math.max(1, Math.round(exposureWan));
  if (value >= 10000) return `约${(value / 10000).toFixed(1)}亿`;
  if (value >= 1000) return `约${(value / 1000).toFixed(1)}千万`;
  return `约${value}万`;
}

function estimateExposureAmount(input: {
  estimatedViewsWan: number;
  sevenDayGrowth: number;
}) {
  // Demo 估算公式：使用该 tag 的浏览量 / (1 + 近7日增量) * 20%
  // 其中 sevenDayGrowth 是百分数，例如 90 代表 +90%。
  // 这比统一百分比更直观，也能让不同 tag 因流量池与增量不同展示不同的预计曝光量。
  const growthRatio = Math.max(0, input.sevenDayGrowth) / 100;
  const exposureWan = (input.estimatedViewsWan / (1 + growthRatio)) * 0.2;
  return Math.max(1, Math.round(exposureWan));
}

function deterministicVariation(tag: string, rank: number) {
  // 给相似分数的话题增加一个很小、稳定的差异项，避免所有推荐都显示同一个百分比。
  // 不是随机数：同一个 tag 每次展示结果一致。
  let hash = 0;
  for (let i = 0; i < tag.length; i += 1) hash = (hash * 31 + tag.charCodeAt(i)) % 997;
  return ((hash + rank * 17) % 9) - 4; // -4 ~ +4
}

function estimateExposureLift(input: {
  tag: string;
  matchScore: number;
  sevenDayGrowth: number;
  rank: number;
  estimatedViewsWan: number;
  keywordHits: number;
  visualBoost: number;
  source: TopicSeed["source"];
}) {
  // 预计曝光助推 = 近7日增量 + 内容匹配 + 榜单位置 + 流量池规模 + 视觉识别置信度 的 demo 估算。
  // 上一版所有高相关话题都顶到 42% cap，看起来不真实；这里改成分段模型，保留差异。
  const match = input.matchScore / 100;
  const growth = input.sevenDayGrowth / 100;
  const rankMomentum = Math.max(0.05, (72 - Math.min(input.rank, 72)) / 72);
  const visualPrecision = Math.min(1, input.visualBoost / 48);
  const viewScale = Math.min(1, Math.log10(Math.max(input.estimatedViewsWan, 10)) / 4.8);

  // 超大话题竞争更强，适度降低边际增益；小而精准话题保留长尾价值。
  const competitionPenalty = input.estimatedViewsWan > 42000 ? -5 : input.estimatedViewsWan > 24000 ? -3 : input.estimatedViewsWan < 1500 ? -2 : 0;
  const sourceBonus = input.source === "weekly_increment_pool" ? 2 : -1;
  const keywordBonus = Math.min(input.keywordHits, 3) * 2.2;
  const variation = deterministicVariation(input.tag, input.rank);

  const lift =
    5 +
    match * 12 +
    growth * 9 +
    rankMomentum * 7 +
    visualPrecision * 6 +
    viewScale * 4 +
    keywordBonus +
    sourceBonus +
    competitionPenalty +
    variation;

  // 保持 demo 可信：高相关话题通常在 18%~39%，但不再全部卡在同一个上限。
  return Math.max(6, Math.min(39, Math.round(lift)));
}

function topicKeywords(topic: string, categoryKey: string, categoryLabel: string): string[] {
  const tokens = new Set<string>();
  tokens.add(topic);
  tokens.add(categoryLabel);
  for (const alias of CATEGORY_ALIASES[categoryKey] || []) tokens.add(alias);
  // 额外拆分常见内容词，帮助「口红/公园/甜品」这类输入匹配到榜单话题。
  for (const part of topic.split(/[\s·｜|/\\_-]+/g)) if (part.length >= 2) tokens.add(part);
  return Array.from(tokens).filter(Boolean).slice(0, 16);
}

function buildWeeklyPool(): TopicSeed[] {
  const cats = ((trendPool as any).categories || []) as PoolCategory[];
  const seeds: TopicSeed[] = [];
  for (const cat of cats) {
    const categoryKey = String(cat.key || "all");
    const label = cat.label || categoryKey;
    for (const item of cat.trends || []) {
      const topic = normalizeTag(item.topic || item.tag || "");
      if (!topic) continue;
      const rank = Number(item.rank || 999);
      const score = Number(item.score || Math.max(20, 100 - rank));
      const sevenDayGrowth = Math.max(8, Math.min(96, Math.round(score * 0.72 + (rank <= 10 ? 18 : rank <= 30 ? 10 : 4))));
      const estimatedViewsWan = estimateRecentViewsWan(rank, score, categoryKey);
      seeds.push({
        key: `${categoryKey}-${rank}-${topic}`,
        tag: topic,
        category: label,
        recentViews: formatViews(estimatedViewsWan),
        sevenDayGrowth,
        baseLift: Math.max(7, Math.min(24, Math.round(score / 7 + (rank <= 10 ? 7 : 3)))),
        estimatedViewsWan,
        keywords: topicKeywords(topic, categoryKey, label),
        reasons: [
          `命中「${label}」板块近7日话题增量榜，适合作为近期流量入口`,
          `该话题在最近一周增量榜排名 #${rank}，适合补充长尾曝光`
        ],
        rank,
        score,
        source: "weekly_increment_pool"
      });
    }
  }
  return [...seeds, ...FALLBACK_TOPICS];
}

const TOPIC_TREND_POOL = buildWeeklyPool();

function hasFileHint(fileName: string, hints: string[]) {
  const normalized = normalizeText(fileName);
  return hints.some(h => normalized.includes(normalizeText(h)));
}

function visualCategoryBoost(topic: TopicSeed, visual?: VisualInsight | null) {
  if (!visual) return 0;
  const categoryText = normalizeText(`${topic.category} ${(topic.key || "").split("-")[0]} ${topic.key}`);
  const primary = normalizeText(visual.primaryCategory);
  const label = normalizeText(visual.categoryLabel);
  let boost = 0;
  if (categoryText.includes(primary) || categoryText.includes(label)) boost += 34;
  for (const labelHit of visual.labels || []) {
    if (topic.keywords.some(k => normalizeText(k).includes(normalizeText(labelHit)) || normalizeText(labelHit).includes(normalizeText(k)))) boost += 8;
    if (normalizeText(topic.tag).includes(normalizeText(labelHit))) boost += 12;
  }
  boost += Math.round((visual.confidence || 60) / 20);
  return Math.min(48, boost);
}

export function recommendTags(input: {
  title?: string;
  body?: string;
  mediaKind?: "image" | "video";
  fileNames?: string[];
  asrText?: string;
  visualInsight?: VisualInsight | null;
  limit?: number;
}): TagRecommendation[] {
  const text = `${input.title || ""}\n${input.body || ""}\n${input.asrText || ""}\n${input.visualInsight?.labels?.join(" ") || ""}\n${input.visualInsight?.categoryLabel || ""}`;
  const normalizedText = normalizeText(text);
  const fileNames = input.fileNames || [];

  const scored = TOPIC_TREND_POOL.map(topic => {
    let keywordHits = 0;
    for (const k of topic.keywords) {
      const nk = normalizeText(k);
      if (!nk) continue;
      if (normalizedText.includes(nk) || fileNames.some(name => hasFileHint(name, [k]))) keywordHits += 1;
    }

    const vBoost = visualCategoryBoost(topic, input.visualInsight);
    const mediaBoost = input.mediaKind === "video" && ["视频", "种草", "创作", "生活记录"].some(x => topic.category.includes(x) || topic.keywords.includes(x)) ? 8 : 0;
    const imageBoost = input.mediaKind === "image" && ["拍照", "摄影", "时尚", "美妆", "生活记录", "美食"].some(x => topic.category.includes(x)) ? 6 : 0;
    const contentScore = Math.min(44, keywordHits * 14);
    const trendScore = Math.min(34, Math.round(topic.sevenDayGrowth * 0.42));
    const rankBoost = topic.rank <= 5 ? 12 : topic.rank <= 15 ? 8 : topic.rank <= 30 ? 4 : 0;
    const matchScore = Math.min(99, 12 + contentScore + trendScore + rankBoost + mediaBoost + imageBoost + vBoost);
    const expectedLift = estimateExposureLift({
      tag: topic.tag,
      matchScore,
      sevenDayGrowth: topic.sevenDayGrowth,
      rank: topic.rank,
      estimatedViewsWan: topic.estimatedViewsWan,
      keywordHits,
      visualBoost: vBoost,
      source: topic.source
    });
    const expectedExposureWan = estimateExposureAmount({
      estimatedViewsWan: topic.estimatedViewsWan,
      sevenDayGrowth: topic.sevenDayGrowth
    });
    const expectedExposureLabel = formatExposureWan(expectedExposureWan);

    let reason = topic.reasons[1] || "近期话题增量较高，可作为补充曝光入口";
    if (vBoost >= 20 && input.visualInsight) reason = `AI识别为「${input.visualInsight.categoryLabel}」内容，结合近7日增量、榜单排名和内容匹配度估算预计曝光量`;
    else if (keywordHits > 0) reason = `${topic.reasons[0]}，并按话题浏览量 ÷ (1+近7日增量) × 20% 估算新增曝光`;
    else reason = `${reason}，按话题浏览量 ÷ (1+近7日增量) × 20% 估算新增曝光`;

    return { ...topic, matchScore, expectedLift, expectedExposureWan, expectedExposureLabel, reason };
  });

  const seen = new Set<string>();
  return scored
    .sort((a, b) => (b.matchScore + b.sevenDayGrowth * 0.18 + Math.log10(b.expectedExposureWan + 10) * 5) - (a.matchScore + a.sevenDayGrowth * 0.18 + Math.log10(a.expectedExposureWan + 10) * 5))
    .filter(item => {
      const key = normalizeText(item.tag);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, input.limit || 8)
    .map(({ key, rank, score, baseLift, reasons, estimatedViewsWan, ...rest }) => rest);
}
