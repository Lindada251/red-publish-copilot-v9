// app/api/rewrite/route.ts
// Context-aware rewrite route for RED Creator Studio compliance review.
// 规则引擎只负责发现风险；这里让大模型基于“整句/整段上下文”生成自然改写。

import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

type RewriteRisk = {
  phrase: string;
  category: string;
  reason?: string;
  level?: string;
  suggestion?: string;
};

type RewritePayload = {
  fullText?: string;
  targetText?: string;
  risks?: RewriteRisk[];
};

export async function POST(req: NextRequest) {
  try {
    const payload = (await req.json()) as RewritePayload;
    const fullText = String(payload.fullText || "").slice(0, 6000);
    const targetText = String(payload.targetText || "").trim();
    const risks = Array.isArray(payload.risks) ? payload.risks.slice(0, 12) : [];

    if (!targetText) {
      return NextResponse.json({ ok: false, reason: "EMPTY_TARGET" }, { status: 400 });
    }

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({
        ok: false,
        reason: "MISSING_API_KEY",
        rewrittenText: conservativeFallback(targetText, risks),
        explanation: "未配置 OPENAI_API_KEY，已使用本地保守改写。"
      });
    }

    const client = new OpenAI({ apiKey });
    const model = process.env.OPENAI_REWRITE_MODEL || "gpt-4o-mini";

    const prompt = buildPrompt(fullText, targetText, risks);
    const completion = await client.chat.completions.create({
      model,
      temperature: 0.2,
      messages: [
        {
          role: "system",
          content:
            "你是小红书创作者平台的合规改写助手。你只做自然中文改写，不解释规则，不输出绕行黑话，不扩写，不重复。必须返回 JSON。"
        },
        { role: "user", content: prompt }
      ],
      response_format: { type: "json_object" }
    });

    const raw = completion.choices[0]?.message?.content || "{}";
    let parsed: any = {};
    try { parsed = JSON.parse(raw); } catch { parsed = {}; }

    const proposed = String(parsed.rewrittenText || "").trim();
    const explanation = String(parsed.explanation || "基于上下文弱化风险表达，保留原意。").trim();
    const fallback = conservativeFallback(targetText, risks);
    const rewrittenText = validateRewrite(targetText, proposed) ? proposed : fallback;

    return NextResponse.json({
      ok: true,
      source: validateRewrite(targetText, proposed) ? "openai" : "fallback",
      model,
      rewrittenText,
      explanation: validateRewrite(targetText, proposed) ? explanation : "模型输出过长或存在重复，已切换为本地保守改写。"
    });
  } catch (err: any) {
    return NextResponse.json({
      ok: false,
      reason: "REWRITE_ERROR",
      message: err?.message || "unknown error"
    }, { status: 200 });
  }
}

function buildPrompt(fullText: string, targetText: string, risks: RewriteRisk[]) {
  const riskLines = risks.map((r, i) => `${i + 1}. phrase=${r.phrase}; category=${r.category}; level=${r.level || ""}; reason=${r.reason || ""}; suggestedSafeExpression=${r.suggestion || ""}`).join("\n");
  return `请对下面的 targetText 做自然改写。

【全文上下文 fullText】
${fullText}

【需要改写的 targetText】
${targetText}

【targetText 中需要处理的风险点】
${riskLines || "无"}

改写规则：
1. 只输出 targetText 的改写结果。如果 targetText 是一整段/全文，就对整段/全文自然改写；如果 targetText 是一句话，就只改写这句话。
2. 必须处理 targetText 中列出的所有风险点，不能只改其中一部分。
3. 改写后不能保留 risks 里任何 phrase，也不能保留“最/国家级/保证/私信/微信”等同义高风险表达。
4. 保持原意，不能改变创作者想表达的真实体验。
5. 弱化绝对化、承诺式、营销式、导流式表达。
6. 使用自然中文和小红书真实分享语气。
7. 不要为了规避审核而写谐音、拆字、黑话。
8. 不要重复，不要出现“这是这是”“的的”“可参考可参考”等循环。
9. 不要扩写太多，通常保持和原句接近长度。
10. 如果原文只是口语表达，请保留口语感。
11. 如果原文中有“保证没有问题”，请改成类似“我个人体验下来暂时没遇到明显问题”。
12. 如果原文中有“保证没有广/不是广告”，请改成类似“真的不是广告，纯分享，大家理性参考”。
13. 如果原文中有“国家级/最好/最牛”这类绝对化表达，请整句自然弱化，例如“这款我个人体验下来表现还不错”，不要逐词替换。
14. 如果原文中有“私信我/微信/小窗”等导流表达，请改成“可以在评论区交流使用体验”，不要重复出现。
15. 如果 targetText 包含多个风险点，请综合改写成一段流畅文本，不要逐词罗列替换。

请严格返回 JSON：
{
  "rewrittenText": "可直接替换 targetText 的自然中文",
  "explanation": "一句话说明为什么这样改"
}`;
}

function validateRewrite(original: string, rewritten: string): boolean {
  if (!rewritten) return false;
  if (rewritten.length > Math.max(original.length * 2.2, original.length + 60)) return false;
  if (/(.{2,12})\1\1/.test(rewritten)) return false;
  if (/这是这是|的的|可参考可参考|体验很不错的的|很不错的的/.test(rewritten)) return false;
  return true;
}

function conservativeFallback(text: string, risks: RewriteRisk[]): string {
  const cats = new Set(risks.map(r => r.category));
  const phrases = new Set(risks.map(r => r.phrase).filter(Boolean));
  let out = text;

  const absoluteOnly =
    (cats.has("国家级权威") || cats.has("最类词") || cats.has("极限词") || cats.has("夸张宣传") || cats.has("第一唯一") || cats.has("品牌权威")) &&
    !cats.has("站外引流") && !cats.has("医疗功效") && !cats.has("金融投资");
  if (absoluteOnly && out.length <= 80) {
    return "这是我个人体验下来表现还不错的一款。";
  }

  if (/保证.*(没有问题|没问题)/.test(out)) out = out.replace(/保证.*?(没有问题|没问题)/g, "我个人体验下来暂时没遇到明显问题");
  if (/保证.*?(没有广|不是广|不是广告|没有广告)/.test(out)) out = out.replace(/保证.*?(没有广|不是广|不是广告|没有广告)/g, "真的不是广告，纯分享，大家理性参考");

  if (cats.has("国家级权威")) {
    out = out.replace(/国家级|国家认证|权威认证|国家免检|免检|老字号/g, "相关资料可参考");
  }
  if (cats.has("最类词") || cats.has("极限词") || cats.has("夸张宣传") || cats.has("第一唯一") || cats.has("品牌权威")) {
    out = out
      .replace(/最好的?|最牛的?|最强的?|最高级|全网第一|第一|唯一|顶级|天花板|绝了|无敌|独一无二/g, "体验还不错")
      .replace(/是体验还不错的，是体验还不错的/g, "整体体验还不错");
  }
  if (cats.has("站外引流")) {
    out = out.replace(/(想买|购买|下单|领券|优惠|链接|内部价|私我|私聊|小窗|微信|vx|V信|加V|家V|扣1|滴滴|进群|联系方式|二维码|扫码)[，,、\s]*/gi, "");
    if (!/[。！？]$/.test(out)) out += "。";
    out += "大家可以在评论区交流使用体验。";
  }
  if (cats.has("医疗功效") || cats.has("承诺保证")) {
    out = out
      .replace(/7天瘦10斤|三天瘦|快速瘦|暴瘦|无副作用|所有人都能用|100%有效|根治|立刻见效|彻底解决/g, "具体体验因人而异")
      .replace(/减肥神器/g, "饮食管理相关产品")
      .replace(/保证/g, "我个人感觉");
  }

  for (const p of phrases) {
    if (!p) continue;
    out = out.split(p).join("");
  }

  return cleanText(out) || "这是我的个人体验分享，大家可以理性参考。";
}

function cleanText(text: string): string {
  return text
    .replace(/这是这是/g, "这是")
    .replace(/的的+/g, "的")
    .replace(/，，+/g, "，")
    .replace(/。。+/g, "。")
    .replace(/，。/g, "。")
    .replace(/\s{2,}/g, " ")
    .trim();
}
