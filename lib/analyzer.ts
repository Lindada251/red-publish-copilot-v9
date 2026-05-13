// lib/analyzer.ts
// v8 动态审核引擎：透明风险提供上下文改写；严重风险走黑盒提示，不暴露具体规则。
import { BLACKBOX_MESSAGE, CATEGORY_META, RISK_RULES, RiskCategory, RiskLevel, RiskVisibility, SCORE_RULES } from "./riskKnowledgeBase";

export interface RiskMatch {
  start: number;
  end: number;
  text: string;
  level: RiskLevel;
  category: RiskCategory;
  reason: string;
  suggestion: string;
  platformNote: string;
  ruleId: string;
  visibility: RiskVisibility;
  sentence?: string;
}

export interface CategoryStat {
  category: RiskCategory;
  label: string;
  rule: string;
  count: number;
  tone: "red" | "amber" | "emerald" | "violet";
}

export interface ReasoningStep {
  tag: "detect" | "parse" | "match" | "risk" | "rewrite" | "tone" | "score" | "verdict";
  text: string;
}

export interface DimensionScore {
  key: string;
  label: string;
  value: number;
  tone: "red" | "amber" | "emerald";
}

export interface AnalyzeResult {
  matches: RiskMatch[];
  transparentMatches: RiskMatch[];
  blackboxMatches: RiskMatch[];
  hasBlackbox: boolean;
  high: number;
  mid: number;
  low: number;
  score: number;
  rewritten: string;
  reasoning: ReasoningStep[];
  dimensions: DimensionScore[];
  categories: CategoryStat[];
  summary: string;
  verdict: "pass" | "warn" | "block";
}

/** 核心分析：按规则库扫描输入，输出结构化审核结果 */
export function analyzeContent(text: string): AnalyzeResult {
  const matches: RiskMatch[] = [];

  for (const rule of RISK_RULES) {
    const candidates: string[] = [rule.keyword, ...(rule.aliases || [])];
    for (const token of candidates) {
      if (!token) continue;
      let from = 0;
      while (true) {
        const idx = text.indexOf(token, from);
        if (idx === -1) break;
        matches.push(makeMatch(text, idx, idx + token.length, token, rule));
        from = idx + Math.max(1, token.length);
      }
    }
    if (rule.regexPatterns) {
      for (const rx of rule.regexPatterns) {
        const reg = new RegExp(rx.source, rx.flags.includes("g") ? rx.flags : rx.flags + "g");
        let m: RegExpExecArray | null;
        while ((m = reg.exec(text)) !== null) {
          matches.push(makeMatch(text, m.index, m.index + m[0].length, m[0], rule));
          if (m.index === reg.lastIndex) reg.lastIndex++;
        }
      }
    }
  }

  // 组合风险：交易意图 + 导流词
  const combo = detectCombinationRisk(text);
  matches.push(...combo);

  // 去重叠：优先保留 blackbox 和长匹配
  matches.sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;
    if (a.visibility !== b.visibility) return a.visibility === "blackbox" ? -1 : 1;
    return (b.end - b.start) - (a.end - a.start);
  });
  const clean: RiskMatch[] = [];
  let cursor = -1;
  for (const m of matches) {
    if (m.start >= cursor) { clean.push(m); cursor = m.end; }
  }

  const levelWeight: Record<RiskLevel, number> = { HIGH: 3, MID: 2, LOW: 1 };
  const rankedForCards = [...clean].sort((a, b) => {
    if (a.visibility !== b.visibility) return a.visibility === "blackbox" ? -1 : 1;
    return levelWeight[b.level] - levelWeight[a.level];
  });

  const transparentMatches = rankedForCards.filter(m => m.visibility === "transparent");
  const blackboxMatches = rankedForCards.filter(m => m.visibility === "blackbox");
  const high = clean.filter(c => c.level === "HIGH").length;
  const mid  = clean.filter(c => c.level === "MID").length;
  const low  = clean.filter(c => c.level === "LOW").length;

  const rewritten = rewriteTextWithContext(text, clean);

  let deduction = 0;
  clean.forEach((m, i) => {
    const rule = RISK_RULES.find(r => r.id === m.ruleId);
    const impact = rule?.scoreImpact ?? (m.visibility === "blackbox" ? 45 : 10);
    const decay = Math.pow(0.85, Math.floor(i / 2));
    deduction += impact * decay;
  });
  if (blackboxMatches.length > 0) deduction += 35;

  let score = SCORE_RULES.base - Math.round(deduction);
  if (text.trim().length === 0) score = 100;
  else if (clean.length === 0) score = 98;
  if (blackboxMatches.length > 0) score = Math.min(score, 18);
  if (score < SCORE_RULES.min) score = SCORE_RULES.min;
  if (score > 100) score = 100;

  const byCat = (cats: RiskCategory[]) => clean.filter(c => cats.includes(c.category)).length;
  const dim = (base: number, hits: number, per: number, floor: number) => Math.max(floor, Math.min(100, base - hits * per));
  const dimensions: DimensionScore[] = [
    { key:"extreme",  label:"极限/营销表达", value: dim(95, byCat(["极限词","最类词","第一唯一","夸张宣传","诱导消费"]), 14, 8), tone: "red" },
    { key:"promise",  label:"承诺/医疗合规", value: dim(95, byCat(["承诺保证","医疗功效","酒类烟草"]), 18, 10), tone: "amber" },
    { key:"authority",label:"导流/金融风险", value: dim(95, byCat(["国家级权威","金融投资","站外引流","黑灰产"]), 20, 10), tone: "red" },
    { key:"community",label:"社区安全", value: blackboxMatches.length ? 5 : dim(96, byCat(["社区营销感","迷信运势","品牌权威","色情低俗","违法违规","毒品赌博","暴力伤害","未成年人安全"]), 16, 20), tone:"emerald" }
  ];

  const catMap = new Map<RiskCategory, CategoryStat>();
  for (const m of clean) {
    const meta = CATEGORY_META[m.category];
    const s = catMap.get(m.category) || { category: m.category, label: meta.label, rule: meta.rule, count: 0, tone: meta.tone };
    s.count += 1;
    catMap.set(m.category, s);
  }
  const categories = Array.from(catMap.values()).sort((a, b) => b.count - a.count);

  const summary = buildSummary(text, clean, categories, blackboxMatches.length > 0);
  const reasoning = buildReasoning(text, clean, categories, score, blackboxMatches.length > 0);
  const verdict: AnalyzeResult["verdict"] = blackboxMatches.length > 0 ? "block" : score >= 80 ? "pass" : score >= 55 ? "warn" : "block";

  return { matches: rankedForCards, transparentMatches, blackboxMatches, hasBlackbox: blackboxMatches.length > 0, high, mid, low, score, rewritten, reasoning, dimensions, categories, summary, verdict };
}

function makeMatch(text: string, start: number, end: number, token: string, rule: typeof RISK_RULES[number]): RiskMatch {
  const sentence = getSentenceContext(text, start, end);
  return {
    start, end, text: token,
    level: rule.level, category: rule.category,
    reason: rule.reason,
    suggestion: rule.visibility === "blackbox" ? "请删除相关内容后重新创作。" : suggestInContext(text, sentence, token, rule.category, rule.suggestion),
    platformNote: rule.platformNote, ruleId: rule.id,
    visibility: rule.visibility,
    sentence
  };
}

function detectCombinationRisk(text: string): RiskMatch[] {
  const trade = /(想买|购买|下单|领券|优惠|链接|团购|价格|私信拿|发你|给你|进群)/;
  const traffic = /(微信|微\s*信|vx|V信|家V|\+V|私我|私聊|小窗|扣\s*1|二维码|扫码|进群|联系方式)/i;
  if (trade.test(text) && traffic.test(text)) {
    const m = text.match(traffic);
    const start = m?.index ?? 0;
    return [{
      start, end: start + (m?.[0]?.length || 2), text: m?.[0] || "导流表达",
      level: "HIGH", category: "站外引流", reason: "交易意图与站外导流同时出现",
      suggestion: "可以在评论区交流使用体验",
      platformNote: "交易意图 + 导流词组合通常会被识别为高风险站外交易。",
      ruleId: "combo-traffic-trade", visibility: "transparent",
      sentence: getSentenceContext(text, start, start + (m?.[0]?.length || 2))
    }];
  }
  return [];
}

function getSentenceContext(text: string, start: number, end: number): string {
  const left = Math.max(text.lastIndexOf("。", start), text.lastIndexOf("！", start), text.lastIndexOf("？", start), text.lastIndexOf("\n", start));
  const rights = [text.indexOf("。", end), text.indexOf("！", end), text.indexOf("？", end), text.indexOf("\n", end)].filter(i => i >= 0);
  const right = rights.length ? Math.min(...rights) : text.length;
  return text.slice(left + 1, right + (right < text.length && text[right] !== "\n" ? 1 : 0)).trim();
}

function suggestInContext(fullText: string, sentence: string, riskyPhrase: string, category: RiskCategory, fallback: string): string {
  const s = sentence || fullText;

  if (category === "承诺保证" && riskyPhrase.includes("保证")) {
    if (/没\s*有\s*广|不是\s*广|非\s*广|无\s*广|不含\s*广|广告/.test(s)) {
      return rewriteSentence(s, ["保证"], "纯分享，大家理性参考");
    }
    if (/没(有)?问题|没毛病|不会出错|放心|安全/.test(s)) {
      return rewriteSentence(s, ["保证"], "我个人体验下来");
    }
    return rewriteSentence(s, ["保证"], "我个人感觉");
  }

  if (category === "站外引流") {
    return "可以在评论区交流使用体验";
  }
  if (category === "医疗功效" || category === "承诺保证") {
    if (/瘦|减|掉秤|体重/.test(s)) return "我最近在更规律地管理饮食和运动，状态有一些变化";
    if (/白|祛斑|淡斑|抗老|逆龄/.test(s)) return "我感觉肤色和状态看起来更稳定了一些";
    if (/痘|炎|敏|修复|治疗|根治/.test(s)) return "我的使用感受是比较温和，具体效果因人而异";
    return rewriteSentence(s, [riskyPhrase], fallback);
  }
  if (category === "酒类烟草") {
    return "涉及酒类/烟草的内容建议弱化展示，避免引导消费或模仿";
  }
  if (category === "金融投资") {
    return "仅分享个人观察，不构成投资建议，风险需要自行判断";
  }
  if (category === "社区营销感" || category === "诱导消费") {
    return rewriteSentence(s, [riskyPhrase], fallback);
  }
  return rewriteSentence(s, [riskyPhrase], fallback);
}

function rewriteSentence(sentence: string, targets: string[], replacement: string): string {
  let out = sentence;
  for (const t of targets) out = out.split(t).join(replacement);
  // 清理常见机械替换导致的别扭组合
  out = out
    .replace(/我个人体验下来没有问题/g, "我个人体验下来暂时没遇到明显问题")
    .replace(/我个人感觉没有问题/g, "我个人感觉整体还比较稳定")
    .replace(/放心使用没有问题/g, "我个人体验下来暂时没遇到明显问题")
    .replace(/纯分享，大家理性参考没有广/g, "真的不是广告，纯分享，大家理性参考")
    .replace(/纯分享，大家理性参考没有广告/g, "真的不是广告，纯分享，大家理性参考")
    .replace(/这个我个人体验下来没有问题/g, "这个我个人体验下来暂时没遇到明显问题")
    .replace(/这个我个人感觉没有问题/g, "这个我个人感觉整体还比较稳定");
  return out;
}

function rewriteTextWithContext(text: string, matches: RiskMatch[]): string {
  // 黑盒风险不提供改写，避免规则绕行。
  const transparent = matches.filter(m => m.visibility === "transparent");
  if (!transparent.length) return text;

  // 句子级改写：同一句里的多个风险只生成一个自然句，避免“词对词替换”造成重复或不通顺。
  let rewritten = text;
  const bySentence = new Map<string, RiskMatch[]>();
  for (const m of transparent) {
    const key = m.sentence || m.text;
    bySentence.set(key, [...(bySentence.get(key) || []), m]);
  }

  for (const [sentence, ms] of Array.from(bySentence.entries()).sort((a, b) => b[0].length - a[0].length)) {
    if (!sentence || !rewritten.includes(sentence)) continue;
    const sentenceRewrite = rewriteWholeSentence(sentence, ms);
    rewritten = rewritten.replace(sentence, sentenceRewrite);
  }

  // 清理多个导流句改成同一句后产生的重复。
  rewritten = dedupeRepeatedSentences(rewritten);
  return rewritten;
}

function rewriteWholeSentence(sentence: string, ms: RiskMatch[]): string {
  const cats = new Set(ms.map(m => m.category));
  const text = sentence.trim();

  // 1) 导流/交易组合：整句改写一次，避免“微信”和“私我”分别替换后重复。
  if (cats.has("站外引流")) {
    if (/(想买|购买|下单|优惠|折扣|内部价|链接|团购|价格|私信拿|发你|给你|进群)/.test(text)) {
      return "如果想了解更多，可以在评论区交流使用体验。";
    }
    return "欢迎在评论区交流使用体验。";
  }

  // 2) 医疗/减肥/功效承诺：整句降承诺、保留“个人体验”语气。
  if (cats.has("医疗功效") || cats.has("承诺保证")) {
    if (/(减肥|瘦|掉秤|体重|代餐)/.test(text)) {
      return "我最近在更规律地管理饮食和运动，状态有一些变化，具体体验因人而异，大家理性参考。";
    }
    if (/(美白|变白|祛斑|淡斑|抗老|逆龄)/.test(text)) {
      return "我个人感觉肤色和状态看起来更稳定了一些，具体体验因人而异。";
    }
    if (/(痘|修复|治疗|根治|炎症|敏感|生发|血糖)/.test(text)) {
      return "我的使用感受是比较温和，具体效果因人而异，建议根据自身情况理性判断。";
    }
    if (/(保证|没问题|无副作用|所有人|都能用|100%|永久)/.test(text)) {
      return "这是我的个人体验分享，目前使用感受还比较稳定，具体情况因人而异。";
    }
  }

  // 3) 绝对化/种草/诱导消费：把“必买/最有效/闭眼入”改成普通分享。
  if ([...cats].some(c => ["极限词","最类词","第一唯一","夸张宣传","诱导消费","社区营销感","品牌权威"].includes(c))) {
    if (/(最有效|全网|第一|闭眼入|必买|错过|限时|疯抢|神器|绝了)/.test(text)) {
      return "这是我近期的个人体验分享，使用感受因人而异，大家可以理性参考。";
    }
  }

  // 4) 金融投资：弱化为个人观察。
  if (cats.has("金融投资")) {
    return "这里仅分享个人观察，不构成任何投资建议，相关风险需要自行判断。";
  }

  // 5) 酒类烟草：避免鼓励消费/模仿。
  if (cats.has("酒类烟草")) {
    return "这部分内容建议弱化展示，避免引导消费或模仿。";
  }

  // fallback：按从长到短替换，并做语句清理。
  let out = text;
  for (const m of [...ms].sort((a, b) => b.text.length - a.text.length)) {
    out = out.split(m.text).join(m.suggestion);
  }
  return polishRewrite(out);
}

function dedupeRepeatedSentences(text: string): string {
  const parts = text.split(/(?<=[。！？\n])/);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of parts) {
    const key = part.trim();
    if (!key) { out.push(part); continue; }
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(part);
  }
  return out.join("").replace(/\n{3,}/g, "\n\n");
}

function polishRewrite(text: string): string {
  return text
    .replace(/我个人体验下来没有问题/g, "我个人体验下来暂时没遇到明显问题")
    .replace(/我个人感觉没有问题/g, "我个人感觉整体还比较稳定")
    .replace(/放心使用没有问题/g, "我个人体验下来暂时没遇到明显问题")
    .replace(/纯分享，大家理性参考没有广/g, "真的不是广告，纯分享，大家理性参考")
    .replace(/纯分享，大家理性参考没有广告/g, "真的不是广告，纯分享，大家理性参考")
    .replace(/这个我个人体验下来没有问题/g, "这个我个人体验下来暂时没遇到明显问题")
    .replace(/这个我个人感觉没有问题/g, "这个我个人感觉整体还比较稳定")
    .replace(/可以在评论区交流使用体验[，,、\s]*可以在评论区交流使用体验/g, "可以在评论区交流使用体验");
}

function buildSummary(text: string, matches: RiskMatch[], cats: CategoryStat[], hasBlackbox: boolean): string {
  if (text.trim().length === 0) return "等待内容输入，AI 审核引擎已就绪。";
  if (hasBlackbox) return BLACKBOX_MESSAGE;
  if (matches.length === 0) return "✓ 未检测到明显风险词，内容整体符合社区规范与《广告法》要求，可以放心发布。";

  const parts: string[] = [];
  const highCats = cats.filter(c => ["极限词","最类词","承诺保证","第一唯一","国家级权威","金融投资","医疗功效","站外引流"].includes(c.category));
  const midCats  = cats.filter(c => ["夸张宣传","诱导消费","品牌权威","迷信运势","酒类烟草","黑灰产"].includes(c.category));
  const lowCats  = cats.filter(c => ["社区营销感"].includes(c.category));

  if (highCats.length) parts.push(`${highCats.reduce((s, c) => s + c.count, 0)} 个高风险表达（${highCats.map(c => c.label).join("、")}）`);
  if (midCats.length)  parts.push(`${midCats.reduce((s, c) => s + c.count, 0)} 个需弱化表达（${midCats.map(c => c.label).join("、")}）`);
  if (lowCats.length)  parts.push(`${lowCats.reduce((s, c) => s + c.count, 0)} 个社区语气类表达`);

  return `检测到 ${parts.join("、")}，建议使用上下文改写，让表达更自然、更像真实分享。`;
}

function buildReasoning(text: string, matches: RiskMatch[], cats: CategoryStat[], score: number, hasBlackbox: boolean): ReasoningStep[] {
  const steps: ReasoningStep[] = [];
  if (text.trim().length === 0) {
    steps.push({ tag: "detect", text: "输入为空，审核引擎待机" });
    return steps;
  }
  steps.push({ tag: "parse", text: `解析文案 ${text.length} 字，识别句子 ${Math.max(1, text.split(/[。！？\n]/).filter(Boolean).length)} 个` });

  if (hasBlackbox) {
    steps.push({ tag: "risk", text: "检测到严重社区安全风险：为避免规则绕行，不展示具体命中内容。" });
    steps.push({ tag: "verdict", text: "AI 判定：不建议发布，请删除相关内容后重新创作。" });
    return steps;
  }

  if (matches.length === 0) {
    steps.push({ tag: "match", text: "未匹配到风险知识库中的任何规则" });
    steps.push({ tag: "tone", text: "语气分析：分享感良好，保留原文" });
    steps.push({ tag: "score", text: `综合评分 ${score} / 100` });
    steps.push({ tag: "verdict", text: "AI 判定：可直接发布" });
    return steps;
  }

  steps.push({ tag: "detect", text: `命中 ${matches.length} 处透明风险，覆盖 ${cats.length} 个分类` });
  const top = matches.find(m => m.visibility === "transparent") || matches[0];
  steps.push({ tag: "match", text: `分类「${CATEGORY_META[top.category].label}」→ 依据：${CATEGORY_META[top.category].rule}` });
  steps.push({ tag: "risk", text: `「${top.text}」· level=${top.level} · ${top.platformNote}` });
  steps.push({ tag: "rewrite", text: `已根据上下文生成更自然改写：「${top.suggestion}」` });
  if (cats.length > 1) {
    const other = cats.slice(1, 3).map(c => `${c.label}×${c.count}`).join("、");
    steps.push({ tag: "tone", text: `叠加风险：${other}，建议整体降低营销/承诺感。` });
  }
  steps.push({ tag: "score", text: `加权扣分后得分 ${score} / 100` });
  steps.push({ tag: "verdict", text: score >= 80 ? "AI 判定：低风险，可发布" : score >= 55 ? "AI 判定：中风险，建议修改" : "AI 判定：高风险，不建议直接发布" });
  return steps;
}
