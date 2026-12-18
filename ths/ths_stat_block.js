// Ths_stat_block.js  v2 —— 统计上报空响应（http-response, requires-body=false）
// 推荐优先用 [Rule] REJECT，本脚本仅作兜底
(function () {
 if (typeof $done !== "function") return;
 if (typeof $response === "undefined") {
   console.log("[同花顺统计] 需挂在 http-response 上");
   $done({});
   return;
 }
 $done({ body: '{"code":0,"status":0,"msg":"ok","data":{}}' });
})();
