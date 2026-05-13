export type VisualCategoryKey =
  | "trend"
  | "pets"
  | "food"
  | "beauty"
  | "parenting"
  | "all"
  | "photography"
  | "life_log"
  | "fashion"
  | "hobbies"
  | "film_tv"
  | "entertainment";

export type VisualInsight = {
  source: "demo_library" | "filename" | "text" | "asr" | "cover_frame" | "mixed";
  primaryCategory: VisualCategoryKey;
  categoryLabel: string;
  confidence: number;
  labels: string[];
  reason: string;
};

export type DemoAsset = {
  id: string;
  title: string;
  category: VisualCategoryKey;
  categoryLabel: string;
  labels: string[];
  description: string;
  image: string;
};

const CATEGORY_LABEL: Record<VisualCategoryKey, string> = {
  trend: "潮流",
  pets: "宠物",
  food: "美食",
  beauty: "美妆",
  parenting: "母婴",
  all: "全部",
  photography: "摄影",
  life_log: "生活记录",
  fashion: "时尚",
  hobbies: "兴趣爱好",
  film_tv: "影视",
  entertainment: "娱乐"
};

function svgDataUrl(title: string, subtitle: string, bg: string, fg = "#ff2442", emoji = "✨") {
  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200" viewBox="0 0 900 1200">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${bg}"/>
        <stop offset="1" stop-color="#ffffff"/>
      </linearGradient>
      <filter id="shadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="22" stdDeviation="28" flood-color="#000" flood-opacity="0.14"/></filter>
    </defs>
    <rect width="900" height="1200" fill="url(#g)"/>
    <rect x="90" y="120" width="720" height="880" rx="52" fill="#fff" filter="url(#shadow)"/>
    <text x="450" y="345" text-anchor="middle" font-size="120">${emoji}</text>
    <text x="450" y="500" text-anchor="middle" font-size="64" font-family="Arial, PingFang SC, sans-serif" font-weight="700" fill="#111">${title}</text>
    <text x="450" y="580" text-anchor="middle" font-size="34" font-family="Arial, PingFang SC, sans-serif" fill="#555">${subtitle}</text>
    <rect x="210" y="690" width="480" height="72" rx="36" fill="${fg}" opacity="0.95"/>
    <text x="450" y="737" text-anchor="middle" font-size="30" font-family="Arial, PingFang SC, sans-serif" font-weight="700" fill="#fff">AI Demo Sample</text>
    <circle cx="245" cy="900" r="24" fill="${fg}" opacity="0.25"/><circle cx="655" cy="885" r="16" fill="${fg}" opacity="0.35"/>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const DEMO_ASSET_LIBRARY: DemoAsset[] = [
  {
    id: "beauty-lipstick",
    title: "口红试色",
    category: "beauty",
    categoryLabel: "美妆",
    labels: ["口红", "彩妆", "试色", "妆容", "种草"],
    description: "适合演示 AI 识别美妆内容，并优先推荐美妆板块近7日活跃话题。",
    image: svgDataUrl("口红试色", "美妆 / 彩妆 / 种草", "#fff0f4", "#ff2442", "💄")
  },
  {
    id: "park-life",
    title: "公园散步",
    category: "life_log",
    categoryLabel: "生活记录",
    labels: ["公园", "散步", "户外", "松弛感", "生活记录"],
    description: "适合演示生活方式/公园/松弛感内容的话题推荐。",
    image: svgDataUrl("公园散步", "生活记录 / 户外 / 松弛感", "#eefbf1", "#18a058", "🌿")
  },
  {
    id: "food-dessert",
    title: "甜品探店",
    category: "food",
    categoryLabel: "美食",
    labels: ["甜品", "探店", "奶茶", "早餐", "美食分享"],
    description: "适合演示美食、探店、甜品相关话题推荐。",
    image: svgDataUrl("甜品探店", "美食 / 探店 / 甜品", "#fff4e6", "#f59f00", "🍰")
  },
  {
    id: "pet-dog",
    title: "狗狗日常",
    category: "pets",
    categoryLabel: "宠物",
    labels: ["狗狗", "宠物", "毛孩子", "搞笑", "日常"],
    description: "适合演示宠物内容识别与宠物板块热词推荐。",
    image: svgDataUrl("狗狗日常", "宠物 / 毛孩子 / 搞笑", "#fff7ed", "#f97316", "🐶")
  },
  {
    id: "fashion-ootd",
    title: "通勤穿搭",
    category: "fashion",
    categoryLabel: "时尚",
    labels: ["穿搭", "通勤", "OOTD", "长靴", "搭配"],
    description: "适合演示时尚穿搭内容的话题推荐。",
    image: svgDataUrl("通勤穿搭", "时尚 / OOTD / 搭配", "#f5f3ff", "#7c3aed", "👢")
  },
  {
    id: "photo-tutorial",
    title: "拍照教程",
    category: "photography",
    categoryLabel: "摄影",
    labels: ["拍照", "滤镜", "修图", "构图", "教程"],
    description: "适合演示摄影、拍照技巧、滤镜类话题推荐。",
    image: svgDataUrl("拍照教程", "摄影 / 滤镜 / 修图", "#eff6ff", "#2563eb", "📸")
  }
];

const CATEGORY_KEYWORDS: Record<VisualCategoryKey, string[]> = {
  beauty: ["口红", "美妆", "化妆", "妆容", "彩妆", "护肤", "面霜", "精华", "美甲", "试色", "粉底", "腮红", "遮瑕"],
  food: ["美食", "甜品", "奶茶", "咖啡", "早餐", "晚餐", "夜宵", "探店", "餐厅", "做饭", "家常菜", "蛋糕"],
  pets: ["宠物", "猫", "狗", "狗狗", "猫咪", "毛孩子", "金毛", "流浪猫", "养猫", "恶霸犬"],
  fashion: ["穿搭", "ootd", "通勤", "长靴", "鞋", "外套", "裙子", "显瘦", "发型", "美甲", "搭配"],
  photography: ["摄影", "拍照", "滤镜", "修图", "p图", "构图", "相机", "出片", "自拍", "教程"],
  life_log: ["生活", "日常", "公园", "散步", "户外", "vlog", "记录", "松弛", "周末", "旅行", "citywalk"],
  hobbies: ["手工", "拼豆", "画画", "玩具", "diy", "教程", "解压", "兴趣", "游戏"],
  parenting: ["母婴", "宝宝", "育儿", "怀孕", "孕期", "亲子", "幼儿园", "辅食", "孩子"],
  film_tv: ["影视", "电影", "电视剧", "短剧", "解说", "追剧", "剧情", "演员"],
  entertainment: ["娱乐", "明星", "综艺", "美女", "搞笑", "手势舞", "热门", "八卦"],
  trend: ["潮流", "露营", "盲盒", "漫威", "低塑", "运动", "发型", "鞋", "羽绒服"],
  all: ["小红书", "搞笑", "日常", "五一", "vlog", "生活", "娱乐", "美食", "电影"]
};

function normalize(text: string) {
  return (text || "").toLowerCase().replace(/[#＃\s，。,.!?！？、:：；;()（）\[\]【】_\-]/g, "");
}

export function classifyVisual(input: { text?: string; fileNames?: string[]; demoAssetId?: string; mediaKind?: "image" | "video" }): VisualInsight {
  if (input.demoAssetId) {
    const asset = DEMO_ASSET_LIBRARY.find(a => a.id === input.demoAssetId);
    if (asset) {
      return {
        source: "demo_library",
        primaryCategory: asset.category,
        categoryLabel: asset.categoryLabel,
        confidence: 96,
        labels: asset.labels,
        reason: `来自内置演示素材库：${asset.title}`
      };
    }
  }

  const haystack = normalize(`${input.text || ""}\n${(input.fileNames || []).join("\n")}`);
  const scores = (Object.keys(CATEGORY_KEYWORDS) as VisualCategoryKey[]).map(key => {
    let score = 0;
    const hits: string[] = [];
    for (const kw of CATEGORY_KEYWORDS[key]) {
      if (haystack.includes(normalize(kw))) {
        score += 1;
        hits.push(kw);
      }
    }
    return { key, score, hits };
  }).sort((a, b) => b.score - a.score);

  const best = scores[0];
  const fallback: VisualCategoryKey = input.mediaKind === "video" ? "life_log" : "all";
  const primary = best && best.score > 0 ? best.key : fallback;
  const labels = best && best.score > 0 ? best.hits.slice(0, 5) : (input.mediaKind === "video" ? ["视频", "口播", "生活记录"] : ["图片", "内容识别", "创作"]);
  return {
    source: best && best.score > 0 ? "mixed" : "filename",
    primaryCategory: primary,
    categoryLabel: CATEGORY_LABEL[primary],
    confidence: Math.min(92, best && best.score > 0 ? 62 + best.score * 10 : 54),
    labels,
    reason: best && best.score > 0 ? `根据文件名/正文/字幕命中：${labels.join("、")}` : "未识别到明确垂类，使用通用上升话题作为候选"
  };
}
