/************************************************************
* 同花顺 去广告 统一脚本  Ths_ad_block.js   v2.0
* 类型：http-response   必须 requires-body=true
* argument: logs=1 开启日志; strict=1 更激进(慎用)
************************************************************/
 
const TAG = "[同花顺去广告]";
 
const conf = (() => {
 const o = { logs: "0", strict: "0" };
 const s = (typeof $argument === "string") ? $argument : "";
 s.split("&").filter(Boolean).forEach(kv => {
   const i = kv.indexOf("=");
   if (i > 0) o[kv.slice(0, i)] = kv.slice(i + 1);
   else o[kv] = "1";
 });
 return o;
})();
 
const LOG = conf.logs === "1";
const log = (...m) => { if (LOG) console.log(TAG + " " + m.join(" ")); };
const finish = (v) => { if (typeof $done === "function") $done(v || {}); };
 
/* ---------- 业务白名单：交易/登录/支付 绝不改动 ---------- */
const SAFE_URL = /\/\/(trade|tradeapi|jy|login|passport|auth|oauth|pay|order|bank|captcha|verify|sms|account)[\.\-\/]|\/(login|auth|trade|order|pay|bank|captcha|sms|verify)\//i;
 
/* ---------- 同花顺自有广告/统计域名 ---------- */
const THS_AD_HOST = /^https?:\/\/(adm?|ads|adapi|adk|adx|dsp|union|stat|tongji|pif|tui|tuiguang)\.(10jqka\.com\.cn|hexin\.cn|myhexin\.com|tonghuashun\.com)/i;
 
/* ---------- 明确的广告接口路径 ---------- */
const AD_PATH = /(kaiping|kai_ping|splash|openscreen|open_screen|launchad|getads?|adlist|adinfo|adconfig|adstrategy|admaterial|bannerad|feedad|rewardad|interstitial|popupad|tuiguang|advert)/i;
 
/* ---------- 需要整体删除的字段 ---------- */
const DEL_KEY = /^(ads?|adList|adInfo|adData|adConfig|adSlot|adUnit|adSource|adStrategy|adPosition|adMaterial|adCreative|adTrack|adUrl|adLink|adImg|adImage|adTitle|adType|adId|adCode|adContent|adDetail|adItems?|adBanner|adSplash|adKaiping|advert\w*|advertis\w*|kaiping\w*|kaiPing\w*|splash(Ad|Ads|List|Info|Config|Url|Img|Image|Data)?|openScreen\w*|banner(Ad|Ads|List|Info|Config|Url|Img|Image|Data)?|feedAd\w*|rewardAd\w*|interstitial\w*|popupAd\w*|popUpAd\w*|tuiguang\w*|promotion(List|Info|Data|Item)?|sponsor\w*|marketingInfo|csj\w*|gdt\w*|pangle\w*|sigmob\w*|mintegral\w*|unionAd\w*|dspAd\w*)$/i;
 
/* ---------- 开关型字段：置 false / 0 ---------- */
const FLAG_KEY = /^(is|has|show|enable|need|open|display|support)?_?(ad|ads|advert|showAd|adEnabled|adSwitch|adOpen|adShow|needAd|hasAd|isAd|adFlag|ad_flag|is_ad|adDisplay|splashEnable|kaipingEnable|bannerEnable)$/i;
 
/* ---------- 明显不能碰的业务字段（防误伤） ---------- */
const KEEP_KEY = /^(address|addr|load|loading|loaded|head|header|headline|download|upload|advance|add|added|read|reader|thread|shadow|badge|pad|padding|admin|adjust|already|adopt|adult|grad\w*)$/i;
 
let removed = 0;
 
function isAdItem(v) {
 if (!v || typeof v !== "object") return false;
 const t = String(v.type ?? v.item_type ?? v.itemType ?? v.cardType ?? v.card_type ??
                  v.contentType ?? v.content_type ?? v.style ?? v.template ?? "");
 if (/^(ad|ads|advert|banner_ad|splash_ad|feed_ad|sponsor|tuiguang|promotion)$/i.test(t)) return true;
 if (v.is_ad === true || v.is_ad === 1 || v.isAd === true || v.isAd === 1) return true;
 if (v.ad_tag || v.adTag || v.ad_flag === 1 || v.adFlag === 1) return true;
 if (v.ad_id || v.adId || v.creative_id || v.creativeId || v.material_id) return true;
 if (v.ad_url || v.adUrl) return true;
 if (typeof v.title === "string" && /(广告|推广|赞助)/.test(v.title) && (v.click_url || v.clickUrl || v.landing_page)) return true;
 return false;
}
 
function clean(node, depth) {
 depth = depth || 0;
 if (node === null || node === undefined || depth > 25) return node;
 
 if (Array.isArray(node)) {
   const out = [];
   for (let i = 0; i < node.length; i++) {
     if (isAdItem(node[i])) { removed++; continue; }
     out.push(clean(node[i], depth + 1));
   }
   return out;
 }
 
 if (typeof node === "object") {
   const keys = Object.keys(node);
   for (let i = 0; i < keys.length; i++) {
     const k = keys[i];
     if (KEEP_KEY.test(k)) continue;
     if (DEL_KEY.test(k)) { delete node[k]; removed++; continue; }
     if (FLAG_KEY.test(k)) {
       const t = typeof node[k];
       if (t === "boolean") node[k] = false;
       else if (t === "number") node[k] = 0;
       else if (t === "string") node[k] = "0";
       removed++;
       continue;
     }
     node[k] = clean(node[k], depth + 1);
   }
   return node;
 }
 return node;
}
 
/* 保留 code/msg 等标量，把 data 按原类型清空，避免 App 解析崩溃 */
function buildEmpty(obj) {
 const out = {};
 Object.keys(obj).forEach(k => {
   const v = obj[k];
   if (v === null || typeof v !== "object") out[k] = v;
   else if (Array.isArray(v)) out[k] = [];
   else out[k] = {};
 });
 return out;
}
 
(function main() {
 /* 0. 上下文自检 —— 这就是你报错的地方 */
 if (typeof $request === "undefined" || typeof $response === "undefined") {
   console.log(TAG + " ⚠️ 当前不在 http-response 上下文（本地测试/cron/generic/http-request）。");
   console.log(TAG + " ⚠️ 请检查 [Script] 是否写成 http-response，并用真实请求触发测试。");
   finish({});
   return;
 }
 
 const url = $request.url || "";
 const body = $response.body;
 
 /* 1. 交易/登录等敏感接口，直接放行 */
 if (SAFE_URL.test(url)) { log("敏感接口放行:", url); finish({}); return; }
 
 /* 2. 没有 body（未开 requires-body / 空响应）→ 原样放行，绝不清空 */
 if (typeof body !== "string" || body.length === 0) {
   log("无 body，放行（检查 requires-body=true）:", url);
   finish({});
   return;
 }
 
 /* 3. 非 JSON（加密体 / protobuf / 图片）→ 原样放行 */
 let obj;
 try {
   obj = JSON.parse(body);
 } catch (e) {
   log("非 JSON，放行:", url);
   finish({});
   return;
 }
 if (!obj || typeof obj !== "object") { finish({}); return; }
 
 const isThsAdHost = THS_AD_HOST.test(url);
 const isAdPath    = AD_PATH.test(url);
 
 try {
   /* 场景 A：纯广告接口 —— 保留状态码，清空数据体 */
   if (isThsAdHost && isAdPath) {
     log("广告接口空返回:", url);
     finish({ body: JSON.stringify(buildEmpty(obj)) });
     return;
   }
 
   /* 场景 B：开屏（stat 域名 + kaiping） */
   if (/stat\.10jqka\.com\.cn/i.test(url) && /kaiping|splash|openscreen/i.test(url)) {
     const empty = buildEmpty(obj);
     log("开屏广告拦截:", url);
     finish({ body: JSON.stringify(empty) });
     return;
   }
 
   /* 场景 C：业务接口里夹带的广告字段 —— 深度清洗 */
   const cleaned = clean(obj, 0);
   if (removed > 0) {
     log("清理 " + removed + " 处广告字段:", url);
     finish({ body: JSON.stringify(cleaned) });
   } else {
     finish({});   // 没改动就不回写，省性能
   }
 } catch (e) {
   console.log(TAG + " 处理异常，原样放行: " + e.message);
   finish({});     // ★ 关键：出错绝不清空 body
 }
})();
