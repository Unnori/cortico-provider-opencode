// src/address.ts
var MARKER = "/inference";
var CUSTOM_MARKER = "/inference/custom/";
function familyOf(protocol) {
  if (protocol === "anthropic") return "anthropic/v1";
  if (protocol === "gemini") return "google/v1beta";
  return "openai/v1";
}
function parseCustomConnection(baseUrl) {
  let url;
  try {
    url = new URL(baseUrl);
  } catch {
    return null;
  }
  const at = url.pathname.indexOf(CUSTOM_MARKER);
  if (at < 0) return null;
  const after = url.pathname.slice(at + CUSTOM_MARKER.length);
  const [connectionId = ""] = after.split("/");
  if (!connectionId || connectionId === "." || connectionId === ".." || !/^[A-Za-z0-9._:-]+$/.test(connectionId)) {
    return null;
  }
  const consoleOrigin = `${url.origin}${url.pathname.slice(0, at)}`.replace(/\/+$/, "");
  return {
    root: `${consoleOrigin}${CUSTOM_MARKER}${connectionId}`,
    consoleOrigin,
    connectionId
  };
}
function parseGateway(baseUrl) {
  if (parseCustomConnection(baseUrl)) return null;
  let url;
  try {
    url = new URL(baseUrl);
  } catch {
    return null;
  }
  const at = url.pathname.indexOf(MARKER);
  if (at < 0) return null;
  const rest = url.pathname.slice(at + MARKER.length);
  if (rest === "/custom" || rest.startsWith("/custom/")) return null;
  return { root: `${url.origin}${url.pathname.slice(0, at + MARKER.length)}`.replace(/\/+$/, "") };
}
function classifyAddress(baseUrl) {
  const custom = parseCustomConnection(baseUrl);
  if (custom) return { kind: "byok", custom };
  const gateway = parseGateway(baseUrl);
  if (gateway) return { kind: "gateway", gateway };
  return { kind: "custom", baseUrl };
}
function baseUrlOf(gateway, billing, protocol) {
  return `${gateway.root}${billing === "go" ? "/go" : ""}/${familyOf(protocol)}`;
}
function resolvedBaseUrlOf(baseUrl, billing, protocol) {
  const custom = parseCustomConnection(baseUrl);
  if (custom) return custom.root;
  const gateway = parseGateway(baseUrl);
  if (gateway) return baseUrlOf(gateway, billing, protocol);
  return baseUrl;
}
function protocolHintOf(baseUrl) {
  let pathname;
  try {
    pathname = new URL(baseUrl).pathname;
  } catch {
    return null;
  }
  if (/\/anthropic\/v1(\/|$)|\/messages\/?$/.test(pathname)) return "anthropic";
  if (/\/google\/v1beta(\/|$)|:generateContent|:streamGenerateContent/.test(pathname)) return "gemini";
  if (/\/responses\/?$/.test(pathname)) return "responses";
  if (/\/chat\/completions\/?$/.test(pathname)) return "chat";
  return null;
}

// src/locales/zh.json
var zh_default = {
  "config.title": "OpenCode",
  "config.description": "OpenCode \u7684\u6A21\u578B\u4F9B\u5E94\u5546\uFF1A\u652F\u6301 Go \u8BA2\u9605\u3001\u6309\u91CF\u4ED8\u8D39\u4E0E\u81EA\u5B9A\u4E49\u63A5\u5165\uFF08BYOK / \u7F51\u5173\u53CD\u4EE3\uFF09\uFF0C\u8986\u76D6 Chat\u3001Responses\u3001Messages \u4E0E Gemini \u56DB\u534F\u8BAE\uFF0C\u5185\u7F6E\u591A\u5DE5\u4F5C\u533A\u6D4F\u89C8\u5668 OAuth\u3001\u5B98\u65B9\u53EA\u8BFB\u76EE\u5F55\u8BA1\u4EF7\u4E0E\u989D\u5EA6\u9762\u677F\u3002",
  "config.protocol": "\u534F\u8BAE",
  "config.protocolHint": "chat \u8D70 /chat/completions\uFF0C\u662F\u591A\u6570\u6A21\u578B\u7684\u539F\u751F\u8DEF\u5F84\u4E14\u5B9E\u6D4B\u6700\u5FEB\uFF1BGPT\u3001Grok\u3001Muse \u7B49 Responses \u539F\u751F\u6A21\u578B\u9009 responses\uFF1BMessages \u4E0E Gemini \u5404\u6709\u4E13\u7528\u5BB6\u65CF\u8DEF\u5F84\u3002Console \u4F1A\u6309\u4E0A\u4E0B\u6587\u9010\u6761\u628A\u6587\u672C\u6A21\u578B\u7FFB\u8BD1\u5230\u6240\u9009\u534F\u8BAE\u3002",
  "config.billing": "\u8BA1\u8D39\u8D26\u6237",
  "config.billingHint": "go \u8D70 Go \u8BA2\u9605\u989D\u5EA6\uFF0Cbalance \u8D70 Console \u4F59\u989D\u3002\u989D\u5EA6\u7A97\u53E3\u4EC5\u5BF9 Go \u8BA2\u9605\u63D0\u4F9B\u3002",
  "config.authMode": "\u8BA4\u8BC1\u65B9\u5F0F",
  "config.authModeHint": "api-key \u4F7F\u7528\u9762\u677F\u79C1\u6709\u5BC6\u94A5\u6216 .env \u53D8\u91CF\u8F6E\u8F6C\uFF1Boauth \u4F7F\u7528 OpenCode Console \u591A\u5DE5\u4F5C\u533A\u6D4F\u89C8\u5668\u767B\u5F55\u3002",
  "config.goPlan": "Go \u5957\u9910",
  "config.goPlanHint": "\u4EC5\u7528\u4E8E\u65E7\u7248\u517C\u5BB9\uFF1B\u73B0\u5DF2\u7531\u7F51\u5173\u8BA1\u8D39\u6E90\u81EA\u52A8\u8BC6\u522B\u3002",
  "config.attachments": "\u539F\u751F\u9644\u4EF6",
  "config.attachmentsHint": "auto \u6309\u6A21\u578B\u58F0\u660E\u81EA\u52A8\u53D1\u9001\uFF1Boff \u53EA\u4FDD\u7559\u9644\u4EF6\u6587\u672C\u3002\u56FE\u50CF\u5F00\u5173\u4ECD\u53EF\u5355\u72EC\u5173\u95ED\u56FE\u7247\u3002",
  "config.keys": "\u5907\u7528\u5BC6\u94A5\u53D8\u91CF\u540D",
  "config.keysHint": "\u5206\u53F7\u5206\u9694\uFF0C\u5F53\u524D\u5BC6\u94A5\u88AB\u62D2\u65F6\u6309\u5E8F\u5207\u6362\u3002",
  "tier.off": "\u4E0D\u601D\u8003",
  "tier.low": "\u601D\u8003 \xB7 \u5FEB",
  "tier.medium": "\u601D\u8003 \xB7 \u6807\u51C6",
  "tier.high": "\u601D\u8003 \xB7 \u6DF1\u5165",
  "error.badProtocol": "\u534F\u8BAE\u53EA\u80FD\u662F {allowed}\u3002",
  "error.badAccessMode": "\u63A5\u5165\u65B9\u5F0F\u53EA\u80FD\u662F {allowed}\u3002",
  "error.badBilling": "\u8BA1\u8D39\u8D26\u6237\u53EA\u80FD\u662F {allowed}\u3002",
  "error.badAuthMode": "\u8BA4\u8BC1\u65B9\u5F0F\u53EA\u80FD\u662F {allowed}\u3002",
  "error.badOauthProfile": "\u65E0\u6548\u7684\u51ED\u636E\u4F1A\u8BDD\u6807\u8BC6\u3002",
  "error.oauthNotConsole": "\u6D4F\u89C8\u5668 OAuth \u4EC5\u9002\u7528\u4E8E OpenCode \u5B98\u65B9\u7F51\u5173\uFF08Go \u8BA2\u9605 / \u6309\u91CF\u4ED8\u8D39\uFF09\uFF1B\u81EA\u5B9A\u4E49\u63A5\u5165\u6A21\u5F0F\u8BF7\u4F7F\u7528 API Key\u3002",
  "error.oauthNotSignedIn": "\u5C1A\u672A\u5B8C\u6210 OpenCode Console \u6D4F\u89C8\u5668\u767B\u5F55\uFF0C\u8BF7\u5728\u300C\u63A5\u5165\u65B9\u5F0F\u4E0E\u8BA4\u8BC1\u300D\u9762\u677F\u5B8C\u6210\u6388\u6743\u6216\u5207\u6362\u4E3A API Key\u3002",
  "error.oauthCallbackRequired": "\u8BF7\u5148\u5728\u6D4F\u89C8\u5668\u4E2D\u5B8C\u6210 OpenCode Console \u6388\u6743\u786E\u8BA4\u3002",
  "error.badGoPlan": "Go \u5957\u9910\u53EA\u80FD\u662F {allowed}\u3002",
  "error.badAttachments": "\u539F\u751F\u9644\u4EF6\u9009\u9879\u53EA\u80FD\u662F {allowed}\u3002",
  "error.booleanRequired": "\u9009\u9879 {key} \u5FC5\u987B\u4E3A\u5E03\u5C14\u503C\u3002",
  "error.plainHttp": "\u516C\u7F51\u5730\u5740\u5FC5\u987B\u4F7F\u7528 HTTPS\uFF0C\u7981\u6B62\u901A\u8FC7\u660E\u6587 HTTP \u53D1\u9001\u5BC6\u94A5\uFF08\u4EC5\u672C\u673A\u4E0E\u5C40\u57DF\u7F51\u5141\u8BB8 HTTP\uFF09\u3002",
  "error.instanceRequired": "\u7F3A\u5C11\u7AEF\u70B9\u540D\u3002",
  "error.unknownMethod": "\u9762\u677F\u4E0D\u5305\u542B {method} \u65B9\u6CD5\u3002",
  "error.invalidMimeQuery": "\u65E0\u6548\u7684 MIME \u67E5\u8BE2\u53C2\u6570\u3002",
  "error.modelChanged": "\u6A21\u578B\u5DF2\u53D8\u66F4\uFF0C\u8BF7\u5237\u65B0\u8BA1\u4EF7\u72B6\u6001\u540E\u518D\u5E94\u7528\u3002",
  "error.invalidGoMirror": "\u65E0\u6548\u7684 Go \u6298\u7B97\u540C\u6B65\u8BBE\u7F6E\u3002",
  "error.invalidInputSetting": "\u65E0\u6548\u7684\u8F93\u5165\u7C7B\u578B\u5F00\u5173\u8BBE\u7F6E\u3002",
  "error.unsupportedInput": "\u5F53\u524D\u6A21\u578B\u6216\u534F\u8BAE\u4E0D\u652F\u6301\u8BE5\u8F93\u5165\u7C7B\u578B\u3002",
  "error.customPricesModelMismatch": "\u81EA\u5B9A\u4E49\u8BA1\u4EF7\u89C4\u5219\u5FC5\u987B\u4EC5\u9488\u5BF9\u5F53\u524D\u6240\u9009\u6A21\u578B\u3002",
  "error.jsonArrayRequired": "\u8BF7\u8F93\u5165\u5408\u6CD5\u7684 JSON \u6570\u7EC4\u3002",
  "conn.panelTitle": "\u63A5\u5165\u65B9\u5F0F\u4E0E\u8BA4\u8BC1",
  "conn.panelDesc": "\u9009\u62E9\u63A5\u5165\u65B9\u5F0F\u3001\u534F\u8BAE\u4E0E\u51ED\u636E\u3002",
  "conn.tablistLabel": "\u63A5\u5165\u65B9\u5F0F",
  "conn.tabGoTitle": "Go \u8BA2\u9605",
  "conn.tabGoSub": "\u6708\u8D39\u8BA2\u9605 \xB7 \u4E09\u7A97\u989D\u5EA6",
  "conn.tabGoBadge": "\u63A8\u8350\u9ED8\u8BA4",
  "conn.tabBalanceTitle": "\u6309\u91CF\u4ED8\u8D39",
  "conn.tabBalanceSub": "\u4F59\u989D\u8BA1\u8D39 \xB7 \u5168\u91CF\u6A21\u578B",
  "conn.tabBalanceBadge": "\u5168\u91CF\u76EE\u5F55",
  "conn.tabCustomTitle": "\u81EA\u5B9A\u4E49",
  "conn.tabCustomSub": "BYOK \u6216\u81EA\u5B9A\u4E49\u7F51\u5173",
  "conn.tabCustomBadge": "\u624B\u52A8\u5730\u5740",
  "conn.customUrlLabel": "API \u5730\u5740",
  "conn.customUrlPlaceholder": "https://opencode.ai/inference/custom/conn_... \u6216\u81EA\u5EFA\u7F51\u5173\u5730\u5740",
  "conn.customUrlApply": "\u5E94\u7528\u5730\u5740",
  "conn.customUrlHint": "\u652F\u6301 Console BYOK\uFF08/inference/custom/conn_...\uFF09\u6216\u517C\u5BB9\u53CD\u4EE3\u5730\u5740\u3002",
  "conn.customUrlSaved": "\u5DF2\u66F4\u65B0 API \u5730\u5740",
  "conn.routeLabel": "\u8BF7\u6C42\u8DEF\u7531",
  "conn.routeModeGo": "\u5B98\u65B9 Go \u7F51\u5173",
  "conn.routeModeGoDetected": "\u5B98\u65B9 Go \u7F51\u5173 \xB7 {plan}",
  "conn.routeModeBalance": "\u5B98\u65B9\u6309\u91CF\u7F51\u5173",
  "conn.routeModeByok": "BYOK ({id})",
  "conn.routeModeCustom": "\u81EA\u5B9A\u4E49\u7F51\u5173",
  "conn.protocolLabel": "\u901A\u4FE1\u534F\u8BAE",
  "conn.protoChatTitle": "Chat Completions",
  "conn.protoChatHint": "\u9996\u5B57\u6700\u5FEB \xB7 \u591A\u6570\u6A21\u578B\u539F\u751F",
  "conn.protoResponsesTitle": "OpenAI Responses",
  "conn.protoResponsesHint": "\u52A0\u5BC6\u601D\u8003\u56DE\u653E \xB7 \u6587\u6863\u8F93\u5165",
  "conn.protoAnthropicTitle": "Anthropic Messages",
  "conn.protoAnthropicHint": "\u7B7E\u540D\u601D\u8003\u5757 \xB7 PDF \u539F\u751F\u5757",
  "conn.protoGeminiTitle": "Google Gemini",
  "conn.protoGeminiHint": "\u539F\u751F\u97F3\u89C6\u9891 \xB7 \u601D\u7EF4\u7B7E\u540D",
  "conn.authLabel": "\u8EAB\u4EFD\u51ED\u636E",
  "conn.authCustomBadge": "\u4EC5\u9650 API Key",
  "conn.authApiKey": "API Key \u5BC6\u94A5",
  "conn.authOauth": "Console \u6D4F\u89C8\u5668 OAuth",
  "conn.apiKeyLabel": "API Key \u5BC6\u94A5",
  "conn.apiKeyPlaceholder": "\u8F93\u5165 API Key\uFF08oc_sk_...\uFF09",
  "conn.apiKeyPlaceholderSaved": "\u5DF2\u4FDD\u5B58\uFF08{hint}\uFF09\uFF0C\u8F93\u5165\u65B0\u5BC6\u94A5\u53EF\u8986\u76D6",
  "conn.apiKeySave": "\u4FDD\u5B58\u5BC6\u94A5",
  "conn.apiKeyClear": "\u6E05\u9664",
  "conn.apiKeySavedBadge": "\u5DF2\u4FDD\u5B58 ({hint})",
  "conn.apiKeyEnvBadge": "\u73AF\u5883\u53D8\u91CF ({hint})",
  "conn.apiKeyMissingBadge": "\u5F85\u914D\u7F6E",
  "conn.apiKeySavedMsg": "\u5BC6\u94A5\u5DF2\u4FDD\u5B58\u81F3\u7AEF\u70B9\u79C1\u6709\u76EE\u5F55\u3002",
  "conn.apiKeyClearedMsg": "\u5DF2\u6E05\u9664\u5DF2\u5B58\u5BC6\u94A5\u3002",
  "conn.apiKeyHintGo": "\u9700\u4F7F\u7528\u5F00\u901A Go \u8BA2\u9605\u7684\u5DE5\u4F5C\u533A\u4E2A\u4EBA\u5BC6\u94A5\uFF08Go Teams \u4E0D\u652F\u6301\u670D\u52A1\u8D26\u53F7\uFF09\u3002",
  "conn.apiKeyHintBalance": "\u652F\u6301\u4E2A\u4EBA\u5BC6\u94A5\u6216\u670D\u52A1\u8D26\u53F7\u5BC6\u94A5\u3002",
  "conn.apiKeyHintCustom": "\u586B\u5199 BYOK \u5DE5\u4F5C\u533A\u6216\u81EA\u5B9A\u4E49\u7F51\u5173\u5BC6\u94A5\u3002",
  "conn.apiKeyAdvSummary": "\u73AF\u5883\u53D8\u91CF\u4E0E\u591A\u5BC6\u94A5\u8F6E\u8F6C",
  "conn.secretVarLabel": ".env \u53D8\u91CF\u540D",
  "conn.secretVarPlaceholder": "\u5982 OPENCODE_API_KEY\uFF08\u4E0A\u65B9\u5DF2\u5B58\u5BC6\u94A5\u4F18\u5148\uFF09",
  "conn.keysLabel": "\u5907\u7528\u8F6E\u8F6C\u53D8\u91CF",
  "conn.keysPlaceholder": "OPENCODE_KEY_B;OPENCODE_KEY_C",
  "conn.keysSaveBtn": "\u4FDD\u5B58\u53D8\u91CF",
  "conn.testBtn": "\u6D4B\u8BD5\u8FDE\u63A5",
  "conn.testingBtn": "\u6D4B\u8BD5\u4E2D\u2026",
  "conn.testOk": "\u8FDE\u63A5\u6210\u529F \xB7 {count} \u4E2A\u6A21\u578B\uFF08{ms} ms\uFF09",
  "conn.verifyWorkspace": "\u6838\u9A8C\u5DE5\u4F5C\u533A",
  "conn.verifyingWorkspace": "\u6838\u9A8C\u4E2D\u2026",
  "conn.workspaceVerified": "\u5DE5\u4F5C\u533A\uFF1A{workspace} \xB7 {kind}{role}",
  "conn.workspaceNeedKey": "\u8BF7\u5148\u4FDD\u5B58 API Key \u6216\u5B8C\u6210\u6D4F\u89C8\u5668\u767B\u5F55\u3002",
  "conn.oauthTitle": "Console \u6D4F\u89C8\u5668\u6388\u6743",
  "conn.oauthDesc": "\u6D4F\u89C8\u5668\u786E\u8BA4\u6388\u6743\u7801\u5E76\u9009\u62E9\u5DE5\u4F5C\u533A\uFF0C\u4EE4\u724C\u81EA\u52A8\u5237\u65B0\u3002",
  "conn.oauthLogin": "\u6253\u5F00\u6D4F\u89C8\u5668\u767B\u5F55",
  "conn.oauthSwitchWorkspace": "\u5207\u6362\u5DE5\u4F5C\u533A",
  "conn.oauthReopen": "\u91CD\u65B0\u6253\u5F00\u6388\u6743\u9875",
  "conn.oauthCopyCode": "\u590D\u5236\u6388\u6743\u7801",
  "conn.oauthCopied": "\u5DF2\u590D\u5236",
  "conn.oauthCancel": "\u53D6\u6D88",
  "conn.oauthCodeLabel": "\u6388\u6743\u7801",
  "conn.oauthPending": "\u8BF7\u5728\u6D4F\u89C8\u5668\u786E\u8BA4\u6388\u6743\u7801\u5E76\u9009\u62E9\u5DE5\u4F5C\u533A\u2026",
  "conn.oauthSignedInBadge": "\u5DF2\u8FDE\u63A5",
  "conn.oauthWorkspaceCardLabel": "\u5F53\u524D\u5DE5\u4F5C\u533A",
  "conn.oauthAccountLabel": "{email}",
  "conn.oauthMultiWsCount": "{count} \u4E2A\u5DE5\u4F5C\u533A",
  "conn.oauthSelectWsLabel": "\u5207\u6362\u5DE5\u4F5C\u533A",
  "conn.oauthSsoAction": "\u5B8C\u6210\u5DE5\u4F5C\u533A SSO \u767B\u5F55",
  "conn.oauthDraftNote": "\u8BF7\u70B9\u51FB\u9875\u9762\u300C\u4FDD\u5B58\u300D\u4EE5\u4FDD\u7559\u767B\u5F55\u3002",
  "conn.oauthLogout": "\u9000\u51FA\u767B\u5F55",
  "conn.oauthRevoke": "\u64A4\u9500\u6388\u6743",
  "conn.modelAdvancedSummary": "\u9AD8\u7EA7\u751F\u6210\u53C2\u6570",
  "conn.modelAdvancedDesc": "\u6E29\u5EA6\u3001\u6700\u5927\u8F93\u51FA\u4E0E\u4E0A\u4E0B\u6587\u7A97\u53E3\u7B49\u53EF\u9009\u8986\u76D6\uFF1B\u7559\u7A7A\u65F6\u81EA\u52A8\u6CBF\u7528\u6A21\u578B\u9ED8\u8BA4\u503C\u3002",
  "conn.modelAdvancedCustom": "\u5DF2\u81EA\u5B9A\u4E49",
  "allowance.panelTitle": "\u8BA2\u9605\u989D\u5EA6",
  "allowance.panelDesc": "Go \u8BA2\u9605\u4E09\u7A97\u7528\u91CF\u3002",
  "allowance.windowRolling": "\u6BCF 5 \u5C0F\u65F6",
  "allowance.windowWeekly": "\u6BCF\u5468",
  "allowance.windowMonthly": "\u6BCF\u6708",
  "allowance.viewUsed": "\u5DF2\u7528\u6BD4\u4F8B",
  "allowance.viewRemaining": "\u5269\u4F59\u6BD4\u4F8B",
  "allowance.remainingPct": "\u5269\u4F59 {percent}%",
  "allowance.usedPct": "\u5DF2\u7528 {percent}%",
  "allowance.deltaEstimate": "+{delta}% \u672C\u673A\u4F30\u7B97",
  "allowance.refresh": "\u7ACB\u5373\u5237\u65B0",
  "allowance.reading": "\u6B63\u5728\u67E5\u8BE2\u2026",
  "allowance.resetsIn": "{duration} \u540E\u91CD\u7F6E",
  "allowance.resetsAtLimit": "\u5DF2\u8FBE\u4E0A\u9650",
  "allowance.statusReady": "Go \u989D\u5EA6\u7A97\u53E3",
  "allowance.statusLimited": "\u7A97\u53E3\u5DF2\u9650\u6D41",
  "allowance.statusIdle": "\u5F85\u67E5\u8BE2",
  "allowance.localSpend": "\u672C\u673A\u81EA\u4E0A\u6B21\u67E5\u8BE2 {usd}",
  "allowance.estimated": "\u542B\u672C\u673A\u6D88\u8017\u4F30\u7B97",
  "allowance.readAt": "\u67E5\u8BE2\u4E8E {time}",
  "allowance.stale": "\u4E0A\u6B21\u6570\u636E\uFF08{reason}\uFF09",
  "allowance.notGo": "\u6309\u91CF\u8BA1\u8D39\u65E0\u989D\u5EA6\u7A97\u53E3\uFF0C\u8BF7\u5728\u300C\u7528\u91CF\u4E0E\u6210\u672C\u300D\u67E5\u770B\u82B1\u8D39\u3002",
  "allowance.byokNote": "BYOK \u6258\u7BA1\u8FDE\u63A5\u7531\u4E0A\u6E38\u7ED3\u7B97\uFF0C\u65E0 Go \u989D\u5EA6\u7A97\u53E3\u3002",
  "allowance.notGateway": "\u7AEF\u70B9\u5730\u5740\u4E0D\u662F OpenCode \u7F51\u5173\uFF0C\u65E0\u6CD5\u8BFB\u53D6\u989D\u5EA6\u3002",
  "allowance.noModelPicked": "\u5148\u5728\u300C\u6A21\u578B\u4E0E\u751F\u6210\u300D\u91CC\u9009\u4E00\u4E2A\u6A21\u578B\u3002",
  "allowance.noKeyYet": "\u5148\u5728\u300C\u63A5\u5165\u65B9\u5F0F\u4E0E\u8BA4\u8BC1\u300D\u91CC\u914D\u7F6E\u5BC6\u94A5\u6216\u5B8C\u6210 OAuth \u767B\u5F55\uFF0C\u518D\u91CD\u8BD5\u3002",
  "allowance.notSaved": "\u8BE5\u7AEF\u70B9\u5C1A\u672A\u4FDD\u5B58\u3002\u8BF7\u5148\u70B9\u51FB\u9875\u9762\u300C\u4FDD\u5B58\u300D\uFF0C\u518D\u70B9\u300C\u7ACB\u5373\u5237\u65B0\u300D\u3002",
  "allowance.noSecretName": "\u5C1A\u672A\u914D\u7F6E\u8EAB\u4EFD\u51ED\u636E\u3002\u8BF7\u5728\u300C\u63A5\u5165\u65B9\u5F0F\u4E0E\u8BA4\u8BC1\u300D\u91CC\u4FDD\u5B58 API Key \u6216\u5B8C\u6210\u6D4F\u89C8\u5668 OAuth \u767B\u5F55\u3002",
  "allowance.noSecretValue": "\u5BC6\u94A5\u5C1A\u672A\u5199\u5165\u7AEF\u70B9\u76EE\u5F55\u3002\u8BF7\u5728\u300C\u63A5\u5165\u65B9\u5F0F\u4E0E\u8BA4\u8BC1\u300D\u91CC\u4FDD\u5B58 API Key \u6216\u68C0\u67E5 .env \u914D\u7F6E\u3002",
  "allowance.unauthorized": "\u989D\u5EA6\u63A5\u53E3\u62D2\u6536\u4E86\u8BE5\u51ED\u636E\uFF1A\u8BF7\u6838\u5BF9\u6240\u9009\u5DE5\u4F5C\u533A\u662F\u5426\u5DF2\u5F00\u901A Go \u8BA2\u9605\uFF0C\u6216\u5207\u6362\u81F3\u62E5\u6709 Go \u8BA2\u9605\u7684\u5DE5\u4F5C\u533A\u91CD\u65B0\u6388\u6743\u3002",
  "allowance.modelPrefix": "\u5F53\u524D\u6A21\u578B {model}",
  "allowance.modelContext": "\u4E0A\u4E0B\u6587 {context}",
  "allowance.modelRates": "\u6BCF\u767E\u4E07 token \u8F93\u5165 {input} / \u8F93\u51FA {output}",
  "model.panelTitle": "\u6A21\u578B\u8F93\u5165\u4E0E\u8BA1\u4EF7",
  "model.panelDesc": "\u591A\u6A21\u6001\u8F93\u5165\u4E0E\u76EE\u5F55\u5355\u4EF7\u3002",
  "model.automaticBadge": "\u5B98\u65B9\u76EE\u5F55\u4EF7",
  "model.originLiveBadge": "\u5B9E\u65F6\u76EE\u5F55",
  "model.originSnapshotBadge": "\u5185\u7F6E\u76EE\u5F55",
  "model.customBadge": "\u81EA\u5B9A\u4E49\u8BA1\u4EF7",
  "model.syncCatalogBtn": "\u540C\u6B65\u5B98\u65B9\u76EE\u5F55",
  "model.syncingCatalogBtn": "\u540C\u6B65\u4E2D\u2026",
  "model.syncedCatalogMsg": "\u5DF2\u540C\u6B65 {count} \u4E2A\u6A21\u578B",
  "model.inputGroupLabel": "\u63A5\u53D7\u7684\u8F93\u5165\u7C7B\u578B",
  "model.inputImage": "\u56FE\u7247",
  "model.inputAudio": "\u97F3\u9891",
  "model.inputVideo": "\u89C6\u9891",
  "model.inputFile": "PDF / \u6587\u4EF6",
  "model.declaredFormats": "\u652F\u6301\u683C\u5F0F",
  "model.declaredEmpty": "\u6682\u65E0\u58F0\u660E\uFF0C\u53EF\u70B9\u51FB\u300C\u540C\u6B65\u5B98\u65B9\u76EE\u5F55\u300D\u6216\u300C\u83B7\u53D6\u6A21\u578B\u5217\u8868\u300D\u3002",
  "model.pricingHeading": "\u76EE\u5F55\u8D39\u7387",
  "model.ratesUnit": "USD / \u767E\u4E07 token",
  "model.ratesHint": "USD / \u767E\u4E07 token\u3002",
  "model.rateFree": "\u514D\u8D39 ($0)",
  "model.mirrorTitle": "\u540C\u6B65 Go \u6298\u7B97\u989D\u5230\u300C\u5B9E\u9645\u652F\u51FA\u300D",
  "model.mirrorHint": "\u4EC5\u5BF9\u65B0\u8C03\u7528\u751F\u6548\uFF1B\u624B\u52A8\u8D39\u7387\u4F18\u5148\u3002",
  "model.basisEquivalent": "Go \u8BA2\u9605\u6298\u7B97\u4EF7",
  "model.basisMarginal": "\u6309\u91CF\u7ED3\u7B97\u4EF7",
  "model.advPricingSummary": "\u9AD8\u7EA7\u8BA1\u4EF7\u8BBE\u7F6E",
  "model.advPricingHint": "\u8986\u76D6\u5B98\u65B9\u76EE\u5F55\u5355\u4EF7\uFF0C\u4FDD\u5B58\u540E\u968F\u7AEF\u70B9\u751F\u6548\u3002",
  "model.saveCustomRates": "\u4FDD\u5B58\u81EA\u5B9A\u4E49\u8D39\u7387",
  "model.advancedSummary": "JSON \u89C4\u5219",
  "model.advancedAria": "\u5B8C\u6574\u8BA1\u4EF7\u89C4\u5219",
  "model.applyCustom": "\u5E94\u7528 JSON \u89C4\u5219",
  "model.resetAuto": "\u6062\u590D\u5B98\u65B9\u9ED8\u8BA4",
  "model.draftUpdated": "\u5DF2\u66F4\u65B0\u8BA1\u4EF7\u8349\u7A3F\uFF08\u4FDD\u5B58\u7AEF\u70B9\u540E\u751F\u6548\uFF09",
  "model.tiersNote": "\u542B\u9636\u68AF\u6216\u65F6\u6BB5\u500D\u7387\uFF0C\u5DF2\u81EA\u52A8\u8BA1\u5165\u3002",
  "model.noPublishedPrice": "\u6682\u65E0\u5B98\u65B9\u516C\u5F00\u5355\u4EF7\uFF0C\u53EF\u5728\u4E0B\u65B9\u9AD8\u7EA7\u8BA1\u4EF7\u4E2D\u81EA\u5B9A\u4E49\u3002",
  "model.selectModelFirst": "\u8BF7\u5148\u5728\u4E0A\u65B9\u9009\u62E9\u6A21\u578B\u3002",
  "model.leaveGuard": "\u9AD8\u7EA7\u8BA1\u4EF7\u4FEE\u6539\u5C1A\u672A\u4FDD\u5B58",
  "model.tipNotDeclared": "\u8BE5\u6A21\u578B\u672A\u58F0\u660E\u652F\u6301\u6B64\u7C7B\u8F93\u5165",
  "model.tipProtocolUnsupported": "\u5F53\u524D {protocol} \u534F\u8BAE\u4E0D\u652F\u6301\u6B64\u7C7B\u8F93\u5165",
  "model.tipAutoEnabled": "\u6309\u6A21\u578B\u58F0\u660E\u81EA\u52A8\u542F\u7528\uFF0C\u53EF\u624B\u52A8\u5173\u95ED",
  "model.tipRestoreAttachments": "\u5168\u90E8\u9644\u4EF6\u5DF2\u5173\u95ED\uFF1B\u5F00\u542F\u6B64\u9879\u5C06\u6062\u590D\u81EA\u52A8\u9644\u4EF6",
  "model.meterUncachedInput": "\u672A\u7F13\u5B58\u8F93\u5165",
  "model.meterOutput": "\u8F93\u51FA\uFF08\u542B\u63A8\u7406\uFF09",
  "model.meterCachedInput": "\u7F13\u5B58\u8BFB\u53D6",
  "model.meterCacheWrite": "\u7F13\u5B58\u5199\u5165",
  "model.meterCacheWriteDuration": "\u7F13\u5B58\u5199\u5165 / {duration}",
  "model.meterAudioInput": "\u97F3\u9891\u8F93\u5165",
  "model.meterAudioOutput": "\u97F3\u9891\u8F93\u51FA",
  "model.meterImageInput": "\u56FE\u7247\u8F93\u5165",
  "model.meterImageOutput": "\u56FE\u7247\u8F93\u51FA",
  "model.meterVideoInput": "\u89C6\u9891\u8F93\u5165",
  "model.meterVideoOutput": "\u89C6\u9891\u8F93\u51FA"
};

// src/locales/en.json
var en_default = {
  "config.title": "OpenCode",
  "config.description": "The OpenCode provider: Go subscription, pay-as-you-go, and custom endpoints (BYOK / gateways) over Chat, Responses, Messages or Gemini, with multi-workspace browser OAuth, official read-only catalog pricing, and live allowance windows.",
  "config.protocol": "Protocol",
  "config.protocolHint": "chat posts to /chat/completions, the native path for most models and the fastest one measured; pick responses for Responses-native models such as GPT, Grok and Muse; Messages and Gemini have their own family paths. Console translates every text model to whichever one you pick, item by item across the whole context.",
  "config.billing": "Billed to",
  "config.billingHint": "go spends the Go subscription allowance, balance spends Console credit. Only Go has allowance windows.",
  "config.authMode": "Authentication",
  "config.authModeHint": "api-key uses the endpoint's private key vault or .env rotation; oauth signs in via OpenCode Console multi-workspace browser OAuth.",
  "config.goPlan": "Go plan",
  "config.goPlanHint": "Retained for legacy config compatibility; Go plan tier is now detected automatically.",
  "config.attachments": "Attachments",
  "config.attachmentsHint": "auto follows model declarations; off keeps attachment fallback text. The image switch can still turn images off independently.",
  "config.keys": "Fallback key names",
  "config.keysHint": "Semicolon-separated; rotates in order when the current key is refused.",
  "tier.off": "No thinking",
  "tier.low": "Thinking \xB7 fast",
  "tier.medium": "Thinking \xB7 standard",
  "tier.high": "Thinking \xB7 deeper",
  "error.badProtocol": "Protocol must be {allowed}.",
  "error.badAccessMode": "Access mode must be {allowed}.",
  "error.badBilling": "Billing must be {allowed}.",
  "error.badAuthMode": "Authentication mode must be {allowed}.",
  "error.badOauthProfile": "Invalid credential profile identifier.",
  "error.oauthNotConsole": "Browser OAuth is supported only on official OpenCode modes (Go subscription / Pay-as-you-go); Custom mode uses API Key authentication.",
  "error.oauthNotSignedIn": "Not signed in to OpenCode Console yet. Sign in with your browser under Connection & authentication or switch to API Key.",
  "error.oauthCallbackRequired": "Approve the sign-in request in your browser first.",
  "error.badGoPlan": "Go plan must be {allowed}.",
  "error.badAttachments": "Attachments must be {allowed}.",
  "error.booleanRequired": "Option {key} must be a boolean.",
  "error.plainHttp": "Public baseUrl must use HTTPS; plain HTTP is allowed only for loopback and LAN hosts.",
  "error.instanceRequired": "The endpoint name is missing.",
  "error.unknownMethod": "This panel has no {method} method.",
  "error.invalidMimeQuery": "Invalid MIME query.",
  "error.modelChanged": "Model changed; refresh pricing before applying.",
  "error.invalidGoMirror": "Invalid Go estimate setting.",
  "error.invalidInputSetting": "Invalid input setting.",
  "error.unsupportedInput": "Input type is not supported by the model or protocol.",
  "error.customPricesModelMismatch": "Custom prices must name only the selected model.",
  "error.jsonArrayRequired": "JSON array required.",
  "conn.panelTitle": "Connection & authentication",
  "conn.panelDesc": "Choose connection mode, protocol, and credentials.",
  "conn.tablistLabel": "Connection mode",
  "conn.tabGoTitle": "Go subscription",
  "conn.tabGoSub": "Monthly plan \xB7 3 quota windows",
  "conn.tabGoBadge": "Default",
  "conn.tabBalanceTitle": "Pay-as-you-go",
  "conn.tabBalanceSub": "Console balance \xB7 full catalog",
  "conn.tabBalanceBadge": "Full catalog",
  "conn.tabCustomTitle": "Custom",
  "conn.tabCustomSub": "BYOK or custom gateway",
  "conn.tabCustomBadge": "Manual URL",
  "conn.customUrlLabel": "API URL",
  "conn.customUrlPlaceholder": "https://opencode.ai/inference/custom/conn_... or gateway URL",
  "conn.customUrlApply": "Apply URL",
  "conn.customUrlHint": "Supports Console BYOK (/inference/custom/conn_...) or compatible proxy URLs.",
  "conn.customUrlSaved": "API URL updated",
  "conn.routeLabel": "Route",
  "conn.routeModeGo": "Official Go",
  "conn.routeModeGoDetected": "Official Go \xB7 {plan}",
  "conn.routeModeBalance": "Official Pay-go",
  "conn.routeModeByok": "BYOK ({id})",
  "conn.routeModeCustom": "Custom gateway",
  "conn.protocolLabel": "Protocol",
  "conn.protoChatTitle": "Chat Completions",
  "conn.protoChatHint": "Fastest TTFB \xB7 native default",
  "conn.protoResponsesTitle": "OpenAI Responses",
  "conn.protoResponsesHint": "Encrypted reasoning \xB7 docs",
  "conn.protoAnthropicTitle": "Anthropic Messages",
  "conn.protoAnthropicHint": "Signed thinking \xB7 PDF blocks",
  "conn.protoGeminiTitle": "Google Gemini",
  "conn.protoGeminiHint": "Native audio/video \xB7 signatures",
  "conn.authLabel": "Credentials",
  "conn.authCustomBadge": "API Key only",
  "conn.authApiKey": "API Key",
  "conn.authOauth": "Browser OAuth",
  "conn.apiKeyLabel": "API Key",
  "conn.apiKeyPlaceholder": "Paste API key (oc_sk_...)",
  "conn.apiKeyPlaceholderSaved": "Saved ({hint}); enter new key to replace",
  "conn.apiKeySave": "Save key",
  "conn.apiKeyClear": "Clear",
  "conn.apiKeySavedBadge": "Saved ({hint})",
  "conn.apiKeyEnvBadge": "Env ({hint})",
  "conn.apiKeyMissingBadge": "Not set",
  "conn.apiKeySavedMsg": "API key saved to endpoint vault.",
  "conn.apiKeyClearedMsg": "Saved API key cleared.",
  "conn.apiKeyHintGo": "Use a personal key from a Go-subscribed workspace (Go Teams excludes service accounts).",
  "conn.apiKeyHintBalance": "Supports personal or service account keys.",
  "conn.apiKeyHintCustom": "Enter the BYOK workspace key or upstream gateway key.",
  "conn.apiKeyAdvSummary": "Env vars & key rotation",
  "conn.secretVarLabel": ".env variable",
  "conn.secretVarPlaceholder": "e.g. OPENCODE_API_KEY (saved key above takes priority)",
  "conn.keysLabel": "Fallback rotation vars",
  "conn.keysPlaceholder": "OPENCODE_KEY_B;OPENCODE_KEY_C",
  "conn.keysSaveBtn": "Save vars",
  "conn.testBtn": "Test connection",
  "conn.testingBtn": "Testing\u2026",
  "conn.testOk": "Connected \xB7 {count} models ({ms} ms)",
  "conn.verifyWorkspace": "Check workspace",
  "conn.verifyingWorkspace": "Checking\u2026",
  "conn.workspaceVerified": "Workspace: {workspace} \xB7 {kind}{role}",
  "conn.workspaceNeedKey": "Save an API key or sign in with browser first.",
  "conn.oauthTitle": "Console browser sign-in",
  "conn.oauthDesc": "Confirm the code and pick a workspace in your browser; tokens refresh automatically.",
  "conn.oauthLogin": "Sign in with browser",
  "conn.oauthSwitchWorkspace": "Switch workspace",
  "conn.oauthReopen": "Reopen sign-in page",
  "conn.oauthCopyCode": "Copy code",
  "conn.oauthCopied": "Copied",
  "conn.oauthCancel": "Cancel",
  "conn.oauthCodeLabel": "Code",
  "conn.oauthPending": "Confirm the code and choose a workspace in your browser\u2026",
  "conn.oauthSignedInBadge": "Connected",
  "conn.oauthWorkspaceCardLabel": "Workspace",
  "conn.oauthAccountLabel": "{email}",
  "conn.oauthMultiWsCount": "{count} workspaces",
  "conn.oauthSelectWsLabel": "Switch workspace",
  "conn.oauthSsoAction": "Complete workspace SSO sign-in",
  "conn.oauthDraftNote": "Click Save on the page to keep this sign-in.",
  "conn.oauthLogout": "Sign out",
  "conn.oauthRevoke": "Revoke",
  "conn.modelAdvancedSummary": "Advanced generation parameters",
  "conn.modelAdvancedDesc": "Optional temperature, max output tokens, and context window overrides. Blank fields use model defaults.",
  "conn.modelAdvancedCustom": "Customized",
  "allowance.panelTitle": "Subscription allowance",
  "allowance.panelDesc": "Go subscription quota windows.",
  "allowance.windowRolling": "Every 5 hours",
  "allowance.windowWeekly": "Weekly",
  "allowance.windowMonthly": "Monthly",
  "allowance.viewUsed": "Used %",
  "allowance.viewRemaining": "Remaining %",
  "allowance.remainingPct": "{percent}% left",
  "allowance.usedPct": "{percent}% used",
  "allowance.deltaEstimate": "+{delta}% local est.",
  "allowance.refresh": "Refresh now",
  "allowance.reading": "Reading\u2026",
  "allowance.resetsIn": "resets in {duration}",
  "allowance.resetsAtLimit": "at the limit",
  "allowance.statusReady": "Go windows",
  "allowance.statusLimited": "Rate limited",
  "allowance.statusIdle": "Not read yet",
  "allowance.localSpend": "{usd} spent here since last read",
  "allowance.estimated": "includes local spend estimate",
  "allowance.readAt": "read at {time}",
  "allowance.stale": "last read ({reason})",
  "allowance.notGo": "Console balance has no quota windows. See the Usage page for spend.",
  "allowance.byokNote": "BYOK connections are billed upstream and have no Go quota windows.",
  "allowance.notGateway": "The endpoint URL is not an OpenCode gateway, so allowance cannot be read.",
  "allowance.noModelPicked": "Pick a model under Model and generation first.",
  "allowance.noKeyYet": "Configure an API key or complete browser OAuth under Connection & authentication first.",
  "allowance.notSaved": "This endpoint is not saved yet. Save the connection first, then press Refresh now.",
  "allowance.noSecretName": "No API key saved or secret variable name configured yet. Save an API key or enable Browser OAuth under Connection & authentication.",
  "allowance.noSecretValue": "The key value has not been written to the endpoint directory yet. Save your API key or check .env, then press Refresh now.",
  "allowance.unauthorized": "The usage endpoint refused this credential: verify that the selected workspace has an active Go subscription, or re-authorize that workspace.",
  "allowance.modelPrefix": "Model {model}",
  "allowance.modelContext": "{context} context",
  "allowance.modelRates": "per million tokens in {input} / out {output}",
  "model.panelTitle": "Model inputs and pricing",
  "model.panelDesc": "Multimodal inputs and catalog pricing.",
  "model.automaticBadge": "Official catalog",
  "model.originLiveBadge": "Live catalog",
  "model.originSnapshotBadge": "Built-in catalog",
  "model.customBadge": "Custom pricing",
  "model.syncCatalogBtn": "Sync official catalog",
  "model.syncingCatalogBtn": "Syncing\u2026",
  "model.syncedCatalogMsg": "Synced {count} models",
  "model.inputGroupLabel": "Accepted input types",
  "model.inputImage": "Images",
  "model.inputAudio": "Audio",
  "model.inputVideo": "Video",
  "model.inputFile": "PDF / files",
  "model.declaredFormats": "Declared formats",
  "model.declaredEmpty": "Not declared yet. Sync official catalog or click Fetch models above.",
  "model.pricingHeading": "Catalog rates",
  "model.ratesUnit": "USD / 1M tokens",
  "model.ratesHint": "USD / 1M tokens.",
  "model.rateFree": "Free ($0)",
  "model.mirrorTitle": "Show Go estimates under Actual spend",
  "model.mirrorHint": "Applies to new calls; custom rates take precedence.",
  "model.basisEquivalent": "Go subscription rates",
  "model.basisMarginal": "Pay-as-you-go rates",
  "model.advPricingSummary": "Advanced pricing",
  "model.advPricingHint": "Override official catalog rates for this model.",
  "model.saveCustomRates": "Save custom rates",
  "model.advancedSummary": "JSON rules",
  "model.advancedAria": "Full pricing rules",
  "model.applyCustom": "Apply JSON rules",
  "model.resetAuto": "Restore defaults",
  "model.draftUpdated": "Pricing draft updated (save connection to persist)",
  "model.tiersNote": "Includes tiered or time-window multipliers.",
  "model.noPublishedPrice": "No published official price; set custom rates below if needed.",
  "model.selectModelFirst": "Select a model above first.",
  "model.leaveGuard": "Unsaved custom pricing edits",
  "model.tipNotDeclared": "Not declared by this model",
  "model.tipProtocolUnsupported": "Not supported by the {protocol} protocol",
  "model.tipAutoEnabled": "Follows the model declaration; can be disabled manually",
  "model.tipRestoreAttachments": "All attachments are disabled; enabling this restores automatic attachments",
  "model.meterUncachedInput": "Uncached input",
  "model.meterOutput": "Output (incl. reasoning)",
  "model.meterCachedInput": "Cached read",
  "model.meterCacheWrite": "Cache write",
  "model.meterCacheWriteDuration": "Cache write ({duration})",
  "model.meterAudioInput": "Audio input",
  "model.meterAudioOutput": "Audio output",
  "model.meterImageInput": "Image input",
  "model.meterImageOutput": "Image output",
  "model.meterVideoInput": "Video input",
  "model.meterVideoOutput": "Video output"
};

// src/locales/zh-Hant.json
var zh_Hant_default = {
  "config.title": "OpenCode",
  "config.description": "OpenCode \u7684\u6A21\u578B\u4F9B\u61C9\u5546\uFF1A\u652F\u63F4 Go \u8A02\u95B1\u3001\u6309\u91CF\u4ED8\u8CBB\u8207\u81EA\u8A02\u63A5\u5165\uFF08BYOK / \u9598\u9053\u53CD\u4EE3\uFF09\uFF0C\u6DB5\u84CB Chat\u3001Responses\u3001Messages \u8207 Gemini \u56DB\u5354\u5B9A\uFF0C\u5167\u5EFA\u591A\u5DE5\u4F5C\u5340\u700F\u89BD\u5668 OAuth\u3001\u5B98\u65B9\u552F\u8B80\u76EE\u9304\u8A08\u50F9\u8207\u984D\u5EA6\u9762\u677F\u3002",
  "config.protocol": "\u5354\u5B9A",
  "config.protocolHint": "chat \u8D70 /chat/completions\uFF0C\u662F\u591A\u6578\u6A21\u578B\u7684\u539F\u751F\u8DEF\u5F91\u4E14\u5BE6\u6E2C\u6700\u5FEB\uFF1BGPT\u3001Grok\u3001Muse \u7B49 Responses \u539F\u751F\u6A21\u578B\u9078 responses\uFF1BMessages \u8207 Gemini \u5404\u6709\u5C08\u7528\u5BB6\u65CF\u8DEF\u5F91\u3002Console \u6703\u4F9D\u4E0A\u4E0B\u6587\u9010\u689D\u628A\u6587\u5B57\u6A21\u578B\u7FFB\u8B6F\u5230\u6240\u9078\u5354\u5B9A\u3002",
  "config.billing": "\u8A08\u8CBB\u5E33\u6236",
  "config.billingHint": "go \u8D70 Go \u8A02\u95B1\u984D\u5EA6\uFF0Cbalance \u8D70 Console \u9918\u984D\u3002\u984D\u5EA6\u8996\u7A97\u50C5\u5C0D Go \u8A02\u95B1\u63D0\u4F9B\u3002",
  "config.authMode": "\u8A8D\u8B49\u65B9\u5F0F",
  "config.authModeHint": "api-key \u4F7F\u7528\u9762\u677F\u79C1\u6709\u91D1\u9470\u6216 .env \u8B8A\u6578\u8F2A\u8F49\uFF1Boauth \u4F7F\u7528 OpenCode Console \u591A\u5DE5\u4F5C\u5340\u700F\u89BD\u5668\u767B\u5165\u3002",
  "config.goPlan": "Go \u65B9\u6848",
  "config.goPlanHint": "\u50C5\u7528\u65BC\u820A\u7248\u76F8\u5BB9\uFF1B\u73FE\u5DF2\u7531\u9598\u9053\u8A08\u8CBB\u6E90\u81EA\u52D5\u8B58\u5225\u3002",
  "config.attachments": "\u539F\u751F\u9644\u4EF6",
  "config.attachmentsHint": "auto \u4F9D\u6A21\u578B\u5BA3\u544A\u81EA\u52D5\u50B3\u9001\uFF1Boff \u50C5\u4FDD\u7559\u9644\u4EF6\u6587\u5B57\u3002\u5716\u7247\u958B\u95DC\u4ECD\u53EF\u55AE\u7368\u95DC\u9589\u5716\u7247\u3002",
  "config.keys": "\u5099\u7528\u91D1\u9470\u8B8A\u6578\u540D",
  "config.keysHint": "\u5206\u865F\u5206\u9694\uFF0C\u76EE\u524D\u91D1\u9470\u88AB\u62D2\u6642\u4F9D\u5E8F\u5207\u63DB\u3002",
  "tier.off": "\u4E0D\u601D\u8003",
  "tier.low": "\u601D\u8003 \xB7 \u5FEB",
  "tier.medium": "\u601D\u8003 \xB7 \u6A19\u6E96",
  "tier.high": "\u601D\u8003 \xB7 \u6DF1\u5165",
  "error.badProtocol": "\u5354\u5B9A\u53EA\u80FD\u662F {allowed}\u3002",
  "error.badAccessMode": "\u63A5\u5165\u65B9\u5F0F\u53EA\u80FD\u662F {allowed}\u3002",
  "error.badBilling": "\u8A08\u8CBB\u5E33\u6236\u53EA\u80FD\u662F {allowed}\u3002",
  "error.badAuthMode": "\u8A8D\u8B49\u65B9\u5F0F\u53EA\u80FD\u662F {allowed}\u3002",
  "error.badOauthProfile": "\u7121\u6548\u7684\u6191\u8B49\u5DE5\u4F5C\u968E\u6BB5\u8B58\u5225\u78BC\u3002",
  "error.oauthNotConsole": "\u700F\u89BD\u5668 OAuth \u50C5\u9069\u7528\u65BC OpenCode \u5B98\u65B9\u9598\u9053\uFF08Go \u8A02\u95B1 / \u6309\u91CF\u4ED8\u8CBB\uFF09\uFF1B\u81EA\u8A02\u63A5\u5165\u6A21\u5F0F\u8ACB\u4F7F\u7528 API Key\u3002",
  "error.oauthNotSignedIn": "\u5C1A\u672A\u5B8C\u6210 OpenCode Console \u700F\u89BD\u5668\u767B\u5165\uFF0C\u8ACB\u5728\u300C\u63A5\u5165\u65B9\u5F0F\u8207\u8A8D\u8B49\u300D\u9762\u677F\u5B8C\u6210\u6388\u6B0A\u6216\u5207\u63DB\u70BA API Key\u3002",
  "error.oauthCallbackRequired": "\u8ACB\u5148\u5728\u700F\u89BD\u5668\u4E2D\u5B8C\u6210 OpenCode Console \u6388\u6B0A\u78BA\u8A8D\u3002",
  "error.badGoPlan": "Go \u65B9\u6848\u53EA\u80FD\u662F {allowed}\u3002",
  "error.badAttachments": "\u539F\u751F\u9644\u4EF6\u9078\u9805\u53EA\u80FD\u662F {allowed}\u3002",
  "error.booleanRequired": "\u9078\u9805 {key} \u5FC5\u9808\u70BA\u5E03\u6797\u503C\u3002",
  "error.plainHttp": "\u516C\u7DB2\u4F4D\u5740\u5FC5\u9808\u4F7F\u7528 HTTPS\uFF0C\u7981\u6B62\u900F\u904E\u660E\u6587 HTTP \u50B3\u9001\u91D1\u9470\uFF08\u50C5\u672C\u6A5F\u8207\u5340\u57DF\u7DB2\u8DEF\u5141\u8A31 HTTP\uFF09\u3002",
  "error.instanceRequired": "\u7F3A\u5C11\u7AEF\u9EDE\u540D\u3002",
  "error.unknownMethod": "\u9762\u677F\u4E0D\u5305\u542B {method} \u65B9\u6CD5\u3002",
  "error.invalidMimeQuery": "\u7121\u6548\u7684 MIME \u67E5\u8A62\u53C3\u6578\u3002",
  "error.modelChanged": "\u6A21\u578B\u5DF2\u8B8A\u66F4\uFF0C\u8ACB\u91CD\u65B0\u6574\u7406\u8A08\u50F9\u72C0\u614B\u5F8C\u518D\u5957\u7528\u3002",
  "error.invalidGoMirror": "\u7121\u6548\u7684 Go \u6298\u7B97\u540C\u6B65\u8A2D\u5B9A\u3002",
  "error.invalidInputSetting": "\u7121\u6548\u7684\u8F38\u5165\u985E\u578B\u958B\u95DC\u8A2D\u5B9A\u3002",
  "error.unsupportedInput": "\u76EE\u524D\u6A21\u578B\u6216\u5354\u5B9A\u4E0D\u652F\u63F4\u8A72\u8F38\u5165\u985E\u578B\u3002",
  "error.customPricesModelMismatch": "\u81EA\u8A02\u8A08\u50F9\u898F\u5247\u5FC5\u9808\u50C5\u91DD\u5C0D\u76EE\u524D\u6240\u9078\u6A21\u578B\u3002",
  "error.jsonArrayRequired": "\u8ACB\u8F38\u5165\u5408\u6CD5\u7684 JSON \u9663\u5217\u3002",
  "conn.panelTitle": "\u63A5\u5165\u65B9\u5F0F\u8207\u8A8D\u8B49",
  "conn.panelDesc": "\u9078\u64C7\u63A5\u5165\u65B9\u5F0F\u3001\u5354\u5B9A\u8207\u6191\u8B49\u3002",
  "conn.tablistLabel": "\u63A5\u5165\u65B9\u5F0F",
  "conn.tabGoTitle": "Go \u8A02\u95B1",
  "conn.tabGoSub": "\u6708\u8CBB\u8A02\u95B1 \xB7 \u4E09\u7A97\u984D\u5EA6",
  "conn.tabGoBadge": "\u63A8\u85A6\u9810\u8A2D",
  "conn.tabBalanceTitle": "\u6309\u91CF\u4ED8\u8CBB",
  "conn.tabBalanceSub": "\u9918\u984D\u8A08\u8CBB \xB7 \u5168\u91CF\u6A21\u578B",
  "conn.tabBalanceBadge": "\u5168\u91CF\u76EE\u9304",
  "conn.tabCustomTitle": "\u81EA\u8A02",
  "conn.tabCustomSub": "BYOK \u6216\u81EA\u8A02\u9598\u9053",
  "conn.tabCustomBadge": "\u624B\u52D5\u4F4D\u5740",
  "conn.customUrlLabel": "API \u4F4D\u5740",
  "conn.customUrlPlaceholder": "https://opencode.ai/inference/custom/conn_... \u6216\u81EA\u5EFA\u9598\u9053\u4F4D\u5740",
  "conn.customUrlApply": "\u5957\u7528\u4F4D\u5740",
  "conn.customUrlHint": "\u652F\u63F4 Console BYOK\uFF08/inference/custom/conn_...\uFF09\u6216\u76F8\u5BB9\u53CD\u4EE3\u4F4D\u5740\u3002",
  "conn.customUrlSaved": "\u5DF2\u66F4\u65B0 API \u4F4D\u5740",
  "conn.routeLabel": "\u8ACB\u6C42\u8DEF\u7531",
  "conn.routeModeGo": "\u5B98\u65B9 Go \u9598\u9053",
  "conn.routeModeGoDetected": "\u5B98\u65B9 Go \u9598\u9053 \xB7 {plan}",
  "conn.routeModeBalance": "\u5B98\u65B9\u6309\u91CF\u9598\u9053",
  "conn.routeModeByok": "BYOK ({id})",
  "conn.routeModeCustom": "\u81EA\u8A02\u9598\u9053",
  "conn.protocolLabel": "\u901A\u8A0A\u5354\u5B9A",
  "conn.protoChatTitle": "Chat Completions",
  "conn.protoChatHint": "\u9996\u5B57\u6700\u5FEB \xB7 \u591A\u6578\u6A21\u578B\u539F\u751F",
  "conn.protoResponsesTitle": "OpenAI Responses",
  "conn.protoResponsesHint": "\u52A0\u5BC6\u601D\u8003\u56DE\u653E \xB7 \u6587\u4EF6\u8F38\u5165",
  "conn.protoAnthropicTitle": "Anthropic Messages",
  "conn.protoAnthropicHint": "\u7C3D\u7AE0\u601D\u8003\u5340\u584A \xB7 PDF \u539F\u751F\u5340\u584A",
  "conn.protoGeminiTitle": "Google Gemini",
  "conn.protoGeminiHint": "\u539F\u751F\u97F3\u8A0A\u5F71\u7247 \xB7 \u601D\u7DAD\u7C3D\u7AE0",
  "conn.authLabel": "\u8EAB\u5206\u6191\u8B49",
  "conn.authCustomBadge": "\u50C5\u9650 API Key",
  "conn.authApiKey": "API Key \u91D1\u9470",
  "conn.authOauth": "Console \u700F\u89BD\u5668 OAuth",
  "conn.apiKeyLabel": "API Key \u91D1\u9470",
  "conn.apiKeyPlaceholder": "\u8F38\u5165 API Key\uFF08oc_sk_...\uFF09",
  "conn.apiKeyPlaceholderSaved": "\u5DF2\u5132\u5B58\uFF08{hint}\uFF09\uFF0C\u8F38\u5165\u65B0\u91D1\u9470\u53EF\u8986\u5BEB",
  "conn.apiKeySave": "\u5132\u5B58\u91D1\u9470",
  "conn.apiKeyClear": "\u6E05\u9664",
  "conn.apiKeySavedBadge": "\u5DF2\u5132\u5B58 ({hint})",
  "conn.apiKeyEnvBadge": "\u74B0\u5883\u8B8A\u6578 ({hint})",
  "conn.apiKeyMissingBadge": "\u5F85\u8A2D\u5B9A",
  "conn.apiKeySavedMsg": "\u91D1\u9470\u5DF2\u5132\u5B58\u81F3\u7AEF\u9EDE\u79C1\u6709\u76EE\u9304\u3002",
  "conn.apiKeyClearedMsg": "\u5DF2\u6E05\u9664\u5DF2\u5B58\u91D1\u9470\u3002",
  "conn.apiKeyHintGo": "\u9700\u4F7F\u7528\u958B\u901A Go \u8A02\u95B1\u7684\u5DE5\u4F5C\u5340\u500B\u4EBA\u91D1\u9470\uFF08Go Teams \u4E0D\u652F\u63F4\u670D\u52D9\u5E33\u865F\uFF09\u3002",
  "conn.apiKeyHintBalance": "\u652F\u63F4\u500B\u4EBA\u91D1\u9470\u6216\u670D\u52D9\u5E33\u865F\u91D1\u9470\u3002",
  "conn.apiKeyHintCustom": "\u586B\u5BEB BYOK \u5DE5\u4F5C\u5340\u6216\u81EA\u8A02\u9598\u9053\u91D1\u9470\u3002",
  "conn.apiKeyAdvSummary": "\u74B0\u5883\u8B8A\u6578\u8207\u591A\u91D1\u9470\u8F2A\u8F49",
  "conn.secretVarLabel": ".env \u8B8A\u6578\u540D",
  "conn.secretVarPlaceholder": "\u5982 OPENCODE_API_KEY\uFF08\u4E0A\u65B9\u5DF2\u5B58\u91D1\u9470\u512A\u5148\uFF09",
  "conn.keysLabel": "\u5099\u7528\u8F2A\u8F49\u8B8A\u6578",
  "conn.keysPlaceholder": "OPENCODE_KEY_B;OPENCODE_KEY_C",
  "conn.keysSaveBtn": "\u5132\u5B58\u8B8A\u6578",
  "conn.testBtn": "\u6E2C\u8A66\u9023\u7DDA",
  "conn.testingBtn": "\u6E2C\u8A66\u4E2D\u2026",
  "conn.testOk": "\u9023\u7DDA\u6210\u529F \xB7 {count} \u500B\u6A21\u578B\uFF08{ms} ms\uFF09",
  "conn.verifyWorkspace": "\u6838\u9A57\u5DE5\u4F5C\u5340",
  "conn.verifyingWorkspace": "\u6838\u9A57\u4E2D\u2026",
  "conn.workspaceVerified": "\u5DE5\u4F5C\u5340\uFF1A{workspace} \xB7 {kind}{role}",
  "conn.workspaceNeedKey": "\u8ACB\u5148\u5132\u5B58 API Key \u6216\u5B8C\u6210\u700F\u89BD\u5668\u767B\u5165\u3002",
  "conn.oauthTitle": "Console \u700F\u89BD\u5668\u6388\u6B0A",
  "conn.oauthDesc": "\u700F\u89BD\u5668\u78BA\u8A8D\u6388\u6B0A\u78BC\u4E26\u9078\u64C7\u5DE5\u4F5C\u5340\uFF0C\u6B0A\u6756\u81EA\u52D5\u91CD\u65B0\u6574\u7406\u3002",
  "conn.oauthLogin": "\u958B\u555F\u700F\u89BD\u5668\u767B\u5165",
  "conn.oauthSwitchWorkspace": "\u5207\u63DB\u5DE5\u4F5C\u5340",
  "conn.oauthReopen": "\u91CD\u65B0\u958B\u555F\u6388\u6B0A\u9801",
  "conn.oauthCopyCode": "\u8907\u88FD\u6388\u6B0A\u78BC",
  "conn.oauthCopied": "\u5DF2\u8907\u88FD",
  "conn.oauthCancel": "\u53D6\u6D88",
  "conn.oauthCodeLabel": "\u6388\u6B0A\u78BC",
  "conn.oauthPending": "\u8ACB\u5728\u700F\u89BD\u5668\u78BA\u8A8D\u6388\u6B0A\u78BC\u4E26\u9078\u64C7\u5DE5\u4F5C\u5340\u2026",
  "conn.oauthSignedInBadge": "\u5DF2\u9023\u7DDA",
  "conn.oauthWorkspaceCardLabel": "\u76EE\u524D\u5DE5\u4F5C\u5340",
  "conn.oauthAccountLabel": "{email}",
  "conn.oauthMultiWsCount": "{count} \u500B\u5DE5\u4F5C\u5340",
  "conn.oauthSelectWsLabel": "\u5207\u63DB\u5DE5\u4F5C\u5340",
  "conn.oauthSsoAction": "\u5B8C\u6210\u5DE5\u4F5C\u5340 SSO \u767B\u5165",
  "conn.oauthDraftNote": "\u8ACB\u9EDE\u64CA\u9801\u9762\u300C\u5132\u5B58\u300D\u4EE5\u4FDD\u7559\u767B\u5165\u3002",
  "conn.oauthLogout": "\u767B\u51FA",
  "conn.oauthRevoke": "\u64A4\u92B7\u6388\u6B0A",
  "conn.modelAdvancedSummary": "\u9032\u968E\u751F\u6210\u53C3\u6578",
  "conn.modelAdvancedDesc": "\u6EAB\u5EA6\u3001\u6700\u5927\u8F38\u51FA\u8207\u4E0A\u4E0B\u6587\u8996\u7A97\u7B49\u9078\u586B\u8986\u5BEB\uFF1B\u7559\u7A7A\u6642\u81EA\u52D5\u6CBF\u7528\u6A21\u578B\u9810\u8A2D\u503C\u3002",
  "conn.modelAdvancedCustom": "\u5DF2\u81EA\u8A02",
  "allowance.panelTitle": "\u8A02\u95B1\u984D\u5EA6",
  "allowance.panelDesc": "Go \u8A02\u95B1\u4E09\u7A97\u7528\u91CF\u3002",
  "allowance.windowRolling": "\u6BCF 5 \u5C0F\u6642",
  "allowance.windowWeekly": "\u6BCF\u9031",
  "allowance.windowMonthly": "\u6BCF\u6708",
  "allowance.viewUsed": "\u5DF2\u7528\u6BD4\u4F8B",
  "allowance.viewRemaining": "\u5269\u9918\u6BD4\u4F8B",
  "allowance.remainingPct": "\u5269\u9918 {percent}%",
  "allowance.usedPct": "\u5DF2\u7528 {percent}%",
  "allowance.deltaEstimate": "+{delta}% \u672C\u6A5F\u4F30\u7B97",
  "allowance.refresh": "\u7ACB\u5373\u91CD\u65B0\u6574\u7406",
  "allowance.reading": "\u6B63\u5728\u67E5\u8A62\u2026",
  "allowance.resetsIn": "{duration} \u5F8C\u91CD\u7F6E",
  "allowance.resetsAtLimit": "\u5DF2\u9054\u4E0A\u9650",
  "allowance.statusReady": "Go \u984D\u5EA6\u8996\u7A97",
  "allowance.statusLimited": "\u8996\u7A97\u5DF2\u9650\u6D41",
  "allowance.statusIdle": "\u5F85\u67E5\u8A62",
  "allowance.localSpend": "\u672C\u6A5F\u81EA\u4E0A\u6B21\u67E5\u8A62 {usd}",
  "allowance.estimated": "\u542B\u672C\u6A5F\u6D88\u8017\u4F30\u7B97",
  "allowance.readAt": "\u67E5\u8A62\u65BC {time}",
  "allowance.stale": "\u4E0A\u6B21\u8CC7\u6599\uFF08{reason}\uFF09",
  "allowance.notGo": "\u6309\u91CF\u8A08\u8CBB\u7121\u984D\u5EA6\u8996\u7A97\uFF0C\u8ACB\u5728\u300C\u7528\u91CF\u8207\u6210\u672C\u300D\u6AA2\u8996\u82B1\u8CBB\u3002",
  "allowance.byokNote": "BYOK \u8A17\u7BA1\u9023\u7DDA\u7531\u4E0A\u6E38\u7D50\u7B97\uFF0C\u7121 Go \u984D\u5EA6\u8996\u7A97\u3002",
  "allowance.notGateway": "\u7AEF\u9EDE\u4F4D\u5740\u4E0D\u662F OpenCode \u9598\u9053\uFF0C\u7121\u6CD5\u8B80\u53D6\u984D\u5EA6\u3002",
  "allowance.noModelPicked": "\u5148\u5728\u300C\u6A21\u578B\u8207\u751F\u6210\u300D\u88E1\u9078\u4E00\u500B\u6A21\u578B\u3002",
  "allowance.noKeyYet": "\u5148\u5728\u300C\u63A5\u5165\u65B9\u5F0F\u8207\u8A8D\u8B49\u300D\u88E1\u8A2D\u5B9A\u91D1\u9470\u6216\u5B8C\u6210 OAuth \u767B\u5165\uFF0C\u518D\u91CD\u8A66\u3002",
  "allowance.notSaved": "\u9019\u500B\u7AEF\u9EDE\u5C1A\u672A\u5132\u5B58\u3002\u8ACB\u5148\u9EDE\u64CA\u9801\u9762\u300C\u5132\u5B58\u300D\uFF0C\u518D\u9EDE\u300C\u7ACB\u5373\u91CD\u65B0\u6574\u7406\u300D\u3002",
  "allowance.noSecretName": "\u5C1A\u672A\u8A2D\u5B9A\u8EAB\u5206\u6191\u8B49\u3002\u8ACB\u5728\u300C\u63A5\u5165\u65B9\u5F0F\u8207\u8A8D\u8B49\u300D\u88E1\u5132\u5B58 API Key \u6216\u5B8C\u6210\u700F\u89BD\u5668 OAuth \u767B\u5165\u3002",
  "allowance.noSecretValue": "\u91D1\u9470\u5C1A\u672A\u5BEB\u5165\u7AEF\u9EDE\u76EE\u9304\u3002\u8ACB\u5728\u300C\u63A5\u5165\u65B9\u5F0F\u8207\u8A8D\u8B49\u300D\u88E1\u5132\u5B58 API Key \u6216\u6AA2\u67E5 .env \u8A2D\u5B9A\u3002",
  "allowance.unauthorized": "\u984D\u5EA6\u4ECB\u9762\u62D2\u6536\u4E86\u9019\u500B\u6191\u8B49\uFF1A\u8ACB\u6838\u5C0D\u6240\u9078\u5DE5\u4F5C\u5340\u662F\u5426\u5DF2\u958B\u901A Go \u8A02\u95B1\uFF0C\u6216\u5207\u63DB\u81F3\u64C1\u6709 Go \u8A02\u95B1\u7684\u5DE5\u4F5C\u5340\u91CD\u65B0\u6388\u6B0A\u3002",
  "allowance.modelPrefix": "\u76EE\u524D\u6A21\u578B {model}",
  "allowance.modelContext": "\u4E0A\u4E0B\u6587 {context}",
  "allowance.modelRates": "\u6BCF\u767E\u842C token \u8F38\u5165 {input} / \u8F38\u51FA {output}",
  "model.panelTitle": "\u6A21\u578B\u8F38\u5165\u8207\u8A08\u50F9",
  "model.panelDesc": "\u591A\u6A21\u614B\u8F38\u5165\u8207\u76EE\u9304\u55AE\u50F9\u3002",
  "model.automaticBadge": "\u5B98\u65B9\u76EE\u9304\u50F9",
  "model.originLiveBadge": "\u5373\u6642\u76EE\u9304",
  "model.originSnapshotBadge": "\u5167\u5EFA\u76EE\u9304",
  "model.customBadge": "\u81EA\u8A02\u8A08\u50F9",
  "model.syncCatalogBtn": "\u540C\u6B65\u5B98\u65B9\u76EE\u9304",
  "model.syncingCatalogBtn": "\u540C\u6B65\u4E2D\u2026",
  "model.syncedCatalogMsg": "\u5DF2\u540C\u6B65 {count} \u500B\u6A21\u578B",
  "model.inputGroupLabel": "\u63A5\u53D7\u7684\u8F38\u5165\u985E\u578B",
  "model.inputImage": "\u5716\u7247",
  "model.inputAudio": "\u97F3\u8A0A",
  "model.inputVideo": "\u5F71\u7247",
  "model.inputFile": "PDF / \u6A94\u6848",
  "model.declaredFormats": "\u652F\u63F4\u683C\u5F0F",
  "model.declaredEmpty": "\u66AB\u7121\u5BA3\u544A\uFF0C\u53EF\u9EDE\u64CA\u300C\u540C\u6B65\u5B98\u65B9\u76EE\u9304\u300D\u6216\u300C\u53D6\u5F97\u6A21\u578B\u5217\u8868\u300D\u3002",
  "model.pricingHeading": "\u76EE\u9304\u8CBB\u7387",
  "model.ratesUnit": "USD / \u767E\u842C token",
  "model.ratesHint": "USD / \u767E\u842C token\u3002",
  "model.rateFree": "\u514D\u8CBB ($0)",
  "model.mirrorTitle": "\u540C\u6B65 Go \u6298\u7B97\u984D\u5230\u300C\u5BE6\u969B\u652F\u51FA\u300D",
  "model.mirrorHint": "\u50C5\u5C0D\u65B0\u547C\u53EB\u751F\u6548\uFF1B\u624B\u52D5\u8CBB\u7387\u512A\u5148\u3002",
  "model.basisEquivalent": "Go \u8A02\u95B1\u6298\u7B97\u50F9",
  "model.basisMarginal": "\u6309\u91CF\u7D50\u7B97\u50F9",
  "model.advPricingSummary": "\u9032\u968E\u8A08\u50F9\u8A2D\u5B9A",
  "model.advPricingHint": "\u8986\u5BEB\u5B98\u65B9\u76EE\u9304\u55AE\u50F9\uFF0C\u5132\u5B58\u5F8C\u96A8\u7AEF\u9EDE\u751F\u6548\u3002",
  "model.saveCustomRates": "\u5132\u5B58\u81EA\u8A02\u8CBB\u7387",
  "model.advancedSummary": "JSON \u898F\u5247",
  "model.advancedAria": "\u5B8C\u6574\u8A08\u50F9\u898F\u5247",
  "model.applyCustom": "\u5957\u7528 JSON \u898F\u5247",
  "model.resetAuto": "\u6062\u5FA9\u5B98\u65B9\u9810\u8A2D",
  "model.draftUpdated": "\u5DF2\u66F4\u65B0\u8A08\u50F9\u8349\u7A3F\uFF08\u5132\u5B58\u7AEF\u9EDE\u5F8C\u751F\u6548\uFF09",
  "model.tiersNote": "\u542B\u968E\u68AF\u6216\u6642\u6BB5\u500D\u7387\uFF0C\u5DF2\u81EA\u52D5\u8A08\u5165\u3002",
  "model.noPublishedPrice": "\u66AB\u7121\u5B98\u65B9\u516C\u958B\u55AE\u50F9\uFF0C\u53EF\u5728\u4E0B\u65B9\u9032\u968E\u8A08\u50F9\u4E2D\u81EA\u8A02\u3002",
  "model.selectModelFirst": "\u8ACB\u5148\u5728\u4E0A\u65B9\u9078\u64C7\u6A21\u578B\u3002",
  "model.leaveGuard": "\u9032\u968E\u8A08\u50F9\u4FEE\u6539\u5C1A\u672A\u5132\u5B58",
  "model.tipNotDeclared": "\u8A72\u6A21\u578B\u672A\u5BA3\u544A\u652F\u63F4\u6B64\u985E\u8F38\u5165",
  "model.tipProtocolUnsupported": "\u76EE\u524D {protocol} \u5354\u5B9A\u4E0D\u652F\u63F4\u6B64\u985E\u8F38\u5165",
  "model.tipAutoEnabled": "\u4F9D\u6A21\u578B\u5BA3\u544A\u81EA\u52D5\u555F\u7528\uFF0C\u53EF\u624B\u52D5\u95DC\u9589",
  "model.tipRestoreAttachments": "\u5168\u90E8\u9644\u4EF6\u5DF2\u95DC\u9589\uFF1B\u958B\u555F\u6B64\u9805\u5C07\u6062\u5FA9\u81EA\u52D5\u9644\u4EF6",
  "model.meterUncachedInput": "\u672A\u5FEB\u53D6\u8F38\u5165",
  "model.meterOutput": "\u8F38\u51FA\uFF08\u542B\u63A8\u7406\uFF09",
  "model.meterCachedInput": "\u5FEB\u53D6\u8B80\u53D6",
  "model.meterCacheWrite": "\u5FEB\u53D6\u5BEB\u5165",
  "model.meterCacheWriteDuration": "\u5FEB\u53D6\u5BEB\u5165 / {duration}",
  "model.meterAudioInput": "\u97F3\u8A0A\u8F38\u5165",
  "model.meterAudioOutput": "\u97F3\u8A0A\u8F38\u51FA",
  "model.meterImageInput": "\u5716\u7247\u8F38\u5165",
  "model.meterImageOutput": "\u5716\u7247\u8F38\u51FA",
  "model.meterVideoInput": "\u5F71\u7247\u8F38\u5165",
  "model.meterVideoOutput": "\u5F71\u7247\u8F38\u51FA"
};

// src/webui/client-i18n.ts
var PLACEHOLDER_RE = /\{([A-Za-z0-9_.-]+)\}/g;
function pickClientLocale(language, overlay) {
  const base = language === "zh" ? zh_default : language === "zh-Hant" ? zh_Hant_default : en_default;
  if (!overlay) return base;
  return { ...base, ...overlay };
}
function formatClientMessage(template, vars) {
  if (!vars) return template;
  return template.replace(PLACEHOLDER_RE, (raw, name) => {
    if (!Object.prototype.hasOwnProperty.call(vars, name)) return raw;
    const val = vars[name];
    return val === void 0 || val === null ? raw : String(val);
  });
}

// src/webui/icons-data.ts
var NORI_MINI_MAX_PX = 18;
var NORI_ICONS = {
  "nori-bolt": { std: [["M156 21L140 104L212 99L93 236L112 149L42 155Z", "0.28"], ["M147 16C157 4 171 9 168 25L152 94L209 90C224 89 229 100 219 112L102 241C91 253 77 246 81 231L100 159L43 164C28 165 22 154 32 142ZM140 54L56 144L111 139Q125 138 121 152L108 206L196 110L141 114Q127 115 130 102Z"], ["M191 46L205 26C212 16 227 26 220 36L205 56C198 66 184 56 191 46ZM205 63L226 56C237 52 243 69 232 73L210 79C198 83 193 67 205 63ZM43 198L57 182C65 173 78 184 70 193L56 210C48 219 35 207 43 198Z"]], mini: [["M157 23L141 104L213 100L91 235L111 149L40 155Z", "0.32"], ["M146 15C158 1 176 8 172 26L155 92L209 88C228 86 234 102 222 115L103 242C90 256 73 247 78 229L96 163L43 167C24 169 17 153 30 139ZM136 60L64 141L111 137Q127 136 123 153L111 196L191 113L141 117Q124 118 128 101Z"]] },
  "nori-crown": { std: [["M25 78L77 115L125 36L176 110L231 68L209 203Q134 217 54 210Z", "0.22"], ["M16 81C13 66 22 61 34 69L75 101L115 32Q124 16 134 31L178 96L222 60C234 50 244 57 241 72L219 203Q217 212 207 213Q135 225 56 220Q46 220 44 209ZM40 98L61 201Q134 205 202 195L219 87L184 117Q175 125 168 115L125 53L86 121Q80 131 70 123Z"], ["M9 70C8 47 42 46 43 69C44 92 10 93 9 70ZM107 36C106 12 142 11 143 35C144 59 108 60 107 36ZM213 63C212 40 246 39 247 62C248 85 214 86 213 63ZM51 163Q127 170 211 156L209 174Q129 187 54 181Z"], ["M124 89Q128 79 132 89Q136 109 155 113Q165 117 156 121Q137 126 133 146Q129 157 125 147Q120 127 103 123Q92 119 102 115Q120 110 124 89Z"]], mini: [["M20 73L76 113L126 34L179 110L236 67L207 205L52 209Z", "0.26"], ["M7 77C3 59 14 51 29 62L74 96L113 30Q124 12 137 29L181 93L227 55C241 44 253 53 249 71L220 205Q218 217 206 218L55 222Q43 223 40 210ZM38 99L62 198L199 194L218 93L187 120Q177 129 168 117L126 58L87 121Q79 133 68 123Z"], ["M123 99Q128 87 133 99Q137 119 157 123Q169 128 157 133Q138 138 134 158Q129 171 124 159Q119 139 99 135Q87 130 99 125Q119 120 123 99Z"]] },
  "nori-globe": { std: [["M124 24C185 21 230 65 232 123C234 183 191 231 133 232C194 183 188 70 124 24ZM124 24C64 29 22 77 24 133C26 190 73 235 133 232C70 186 67 76 124 24Z", "0.22"], ["M14 133C11 69 60 17 123 14C187 11 240 60 242 123C245 188 197 239 133 242C69 245 17 197 14 133ZM33 132C35 186 79 226 132 223C186 221 226 178 223 124C221 70 177 31 124 33C71 35 31 80 33 132Z"], ["M117 18L131 29C75 71 81 187 138 227L126 238C62 196 54 74 117 18ZM117 29L130 17C197 67 200 188 140 238L126 227C180 182 174 71 117 29Z"], ["M33 80Q125 97 219 73L224 90Q127 114 28 97ZM31 163Q127 139 226 156L222 173Q129 157 36 180Z"]], mini: [["M125 23C185 20 233 66 234 125C235 186 192 231 131 233C191 180 188 71 125 23ZM125 23C65 25 21 74 22 131C23 190 72 236 131 233C71 183 69 80 125 23Z", "0.25"], ["M10 131C8 65 59 13 125 11C191 9 244 60 246 125C248 191 197 243 131 245C65 247 12 197 10 131ZM34 131C35 182 79 223 131 221C183 220 223 178 222 125C220 74 178 33 125 35C73 36 32 79 34 131Z"], ["M116 17L134 30C79 78 83 182 140 225L123 239C56 191 52 73 116 17ZM116 31L133 16C200 65 204 185 140 239L122 225C178 178 173 74 116 31Z"], ["M22 119L234 114L235 137L22 142Z"]] },
  "nori-heart-key": { std: [["M103 104C87 40 159 -2 207 40C261 86 215 169 151 149L126 175L124 196L95 198L93 225L29 230L28 181Z", "0.22"], ["M93 101C81 31 158 -11 212 32C272 81 226 175 154 159L135 179L134 196Q133 204 125 205L104 207L102 226Q101 235 92 235L34 239Q20 240 19 226L18 184Q18 177 24 171ZM112 106L37 183L38 220L84 217L86 198Q87 190 96 189L116 188L117 174Q117 170 121 166L144 142Q149 137 156 140C207 156 247 86 200 46C160 13 99 49 112 98Q113 103 112 106Z"], ["M167 74C148 52 121 79 141 99L162 118Q168 124 174 117L195 94C212 73 185 53 167 74Z"]], mini: [["M99 101C88 33 162 0 207 40C257 84 218 166 151 151L124 178L122 199L95 201L94 225L29 229L28 179Z", "0.22"], ["M87 97C80 25 161 -12 215 31C276 82 226 176 155 163L136 183L135 200Q134 210 124 211L106 212L105 227Q103 237 93 238L30 241Q16 241 16 227L15 180Q15 173 21 167ZM110 104L40 184L40 216L82 214L83 200Q84 189 95 189L112 188L113 175Q113 171 118 166L142 142Q147 137 156 139C209 151 243 84 199 49C158 15 101 53 110 97Z"], ["M143 86C143 54 191 53 192 84C193 117 143 119 143 86Z"]] },
  "nori-petal-refresh": { std: [["M107 167Q85 118 141 89L144 107L162 107Q165 157 107 167Z", "0.22"], ["M19 111C31 20 143 -9 211 65L209 34C208 22 225 21 226 33L231 89Q232 100 220 99L181 95C169 94 170 77 182 78L203 80C145 17 51 37 37 114C35 126 17 123 19 111ZM237 145C225 236 113 265 45 191L47 222C48 234 31 235 30 223L25 167Q24 156 36 157L75 161C87 162 86 179 74 178L53 176C111 239 205 219 219 142C221 130 239 133 237 145Z"], ["M99 166C85 132 103 96 135 81Q145 76 148 87L151 99L161 99Q171 99 170 110C168 144 144 170 111 174Q102 175 99 166ZM112 158Q145 151 153 115L145 115Q138 116 137 109L135 100Q104 121 112 158Z"]], mini: [["M109 162Q88 105 150 91L148 108L165 108Q154 160 109 162Z", "0.22"], ["M16 109C29 20 143 -8 211 62L209 34C208 20 228 18 229 32L234 88Q235 101 222 101L178 97C165 96 166 76 180 77L198 79C142 23 51 41 37 112C34 126 14 123 16 109ZM240 147C227 236 113 264 45 194L47 222C48 236 28 238 27 224L22 168Q21 155 34 155L78 159C91 160 90 180 76 179L58 177C114 233 205 215 219 144C222 130 242 133 240 147Z"], ["M104 163Q85 109 140 89Q149 86 147 97L145 107L156 106Q168 105 165 117Q152 158 104 163Z"]] },
  "nori-shield-check": { std: [["M126 24Q163 47 220 52C225 140 204 196 132 232C63 204 34 142 34 58Q86 51 126 24Z", "0.22"], ["M116 18Q125 11 135 17Q170 38 214 42Q229 43 230 58C235 140 211 203 141 239Q132 244 122 239C53 208 25 145 24 62Q23 51 35 49Q81 43 116 18ZM126 34Q88 58 43 66C46 139 69 192 132 223C193 191 214 137 212 60Q163 54 126 34Z"], ["M76 129C67 119 80 105 91 114L116 139Q144 103 168 84C179 75 192 89 182 99Q151 128 126 162Q118 173 108 163Z"]], mini: [["M126 24Q167 47 222 53C226 145 196 201 131 232C65 204 32 148 33 57Q88 48 126 24Z", "0.22"], ["M116 16Q125 10 135 15Q175 36 219 41Q234 43 234 57C236 148 208 208 141 241Q131 246 121 241C53 211 21 147 21 61Q21 48 34 46Q79 40 116 16ZM126 37Q86 60 45 67C48 140 71 188 131 220C187 190 211 140 210 64Q165 58 126 37Z"], ["M73 131C60 118 78 100 91 112L115 136L164 83C176 70 195 87 184 100L126 164Q117 175 106 164Z"]] },
  "nori-sliders": { std: [["M53 55A27 27 0 1 1 107 55A27 27 0 1 1 53 55ZM181 110C157 87 128 120 156 142L177 158Q182 162 188 156L209 133C225 109 199 91 181 110ZM66 202A27 27 0 1 1 120 202A27 27 0 1 1 66 202Z", "0.22"], ["M22 48L56 46L57 64L23 66C11 67 10 49 22 48ZM105 45Q171 41 233 42C245 42 245 60 233 60L106 63ZM22 122Q78 123 148 119L149 137Q82 141 22 140C9 140 10 122 22 122ZM211 117L233 116C246 116 246 134 234 134L211 135ZM22 196L67 194L68 212L23 214C11 215 10 197 22 196ZM119 192L233 190C246 190 246 208 234 208L120 210Z"], ["M44 56C42 9 114 6 116 54C118 101 46 104 44 56ZM62 56C63 80 99 78 98 54C97 30 61 32 62 56ZM57 204C55 156 126 152 129 201C131 248 59 251 57 204ZM75 203C76 226 112 225 111 201C110 177 74 179 75 203Z"], ["M180 99C211 77 242 115 213 143L190 165Q182 172 173 165L148 145C118 119 146 79 180 99ZM174 117C154 104 147 122 160 132L181 149L201 130C214 117 201 103 188 116Q181 123 174 117Z"]], mini: [["M51 51A27 27 0 1 1 105 51A27 27 0 1 1 51 51ZM151 127A27 27 0 1 1 205 127A27 27 0 1 1 151 127ZM65 206A27 27 0 1 1 119 206A27 27 0 1 1 65 206Z", "0.25"], ["M21 41L51 40V63L22 64C7 64 6 42 21 41ZM105 39L233 36C249 36 249 59 234 59L105 62ZM21 118L151 116V139L22 141C6 141 6 118 21 118ZM205 115L234 114C249 114 249 137 234 137L205 138ZM21 196L65 195V218L22 219C7 219 6 197 21 196ZM119 194L234 192C249 192 250 215 234 215L119 217Z"], ["M40 51A38 38 0 1 1 116 51A38 38 0 1 1 40 51ZM62 51A16 16 0 1 0 94 51A16 16 0 1 0 62 51ZM140 127A38 38 0 1 1 216 127A38 38 0 1 1 140 127ZM162 127A16 16 0 1 0 194 127A16 16 0 1 0 162 127ZM54 206A38 38 0 1 1 130 206A38 38 0 1 1 54 206ZM76 206A16 16 0 1 0 108 206A16 16 0 1 0 76 206Z"]] },
  "nori-sparkle": { std: [["M101 52Q114 126 190 143Q115 160 106 233Q87 159 19 148Q89 131 101 52Z", "0.22"], ["M90 55C93 40 110 39 113 54C122 104 137 122 189 132C204 135 204 152 189 155C139 166 125 182 117 231C114 247 97 248 94 232C83 182 68 167 20 159C4 156 3 139 19 135C67 123 83 105 90 55ZM103 92Q90 132 53 146Q92 157 104 195Q114 157 155 144Q116 132 103 92Z"], ["M191 20Q196 5 201 20C207 48 212 52 239 58Q253 63 240 68C214 74 208 80 204 106Q200 121 194 107C188 80 183 76 156 71Q141 67 155 61C182 54 187 48 191 20ZM191 189Q195 179 199 188Q203 209 223 213Q233 217 224 221Q204 226 201 244Q197 254 193 244Q188 226 170 223Q159 219 169 215Q187 210 191 189Z"]], mini: [["M105 50Q118 128 198 144Q123 160 109 232Q92 161 21 148Q90 131 105 50Z", "0.29"], ["M91 50C95 33 114 33 118 50C128 100 143 117 193 129C211 133 211 153 194 157C142 170 132 184 122 230C118 249 98 249 94 231C82 183 68 169 20 160C2 156 1 136 19 132C67 120 83 101 91 50ZM105 92Q92 129 57 145Q94 157 108 193Q118 158 157 144Q120 130 105 92Z"], ["M192 17Q198 1 204 17Q210 49 239 55Q255 61 240 67Q210 74 206 102Q200 119 194 103Q187 74 158 69Q141 63 157 56Q187 49 192 17Z"]] },
  "nori-terminal": { std: [["M23 82L22 65Q21 40 47 39L203 33Q229 32 230 59L231 76ZM68 121L110 150L71 185L80 151Z", "0.22"], ["M13 65Q12 31 47 30L202 24Q238 23 239 59L244 186Q245 222 209 223L55 229Q20 230 18 195ZM31 65L36 194Q36 212 54 211L208 205Q227 205 226 187L221 60Q221 42 203 42L48 48Q30 49 31 65Z"], ["M25 78L230 71L231 87L26 94ZM51 63A9 9 0 1 1 69 63A9 9 0 1 1 51 63ZM82 62A9 9 0 1 1 100 62A9 9 0 1 1 82 62Z"], ["M62 128C52 120 63 106 73 113L113 143Q123 150 114 159L77 192C68 200 55 187 64 179L94 152ZM136 172L192 170C204 169 205 187 193 188L137 190C125 191 124 173 136 172Z"]], mini: [["M21 71L21 61Q21 36 45 36L207 31Q231 30 232 57L232 66ZM66 118L111 148L69 184L83 148Z", "0.22"], ["M10 63Q9 26 45 25L205 20Q242 19 243 57L246 191Q247 228 210 229L51 234Q14 235 13 197ZM32 63L35 196Q35 212 51 212L209 207Q225 207 224 191L221 58Q221 42 206 42L46 47Q31 47 32 63Z"], ["M26 67L230 61L231 81L27 87Z"], ["M59 126C47 117 61 100 73 109L114 139Q125 148 115 158L75 193C64 203 49 187 60 177L91 149ZM140 166L193 164C208 164 208 186 193 186L140 188C125 188 125 166 140 166Z"]] },
  "nori-trend": { std: [["M60 160L108 104L148 134L223 52L228 211L60 216Z", "0.22"], ["M19 37C19 25 38 24 38 37Q37 119 42 193Q43 209 61 208L229 203C242 202 243 221 230 222L60 227Q25 228 23 195Q18 113 19 37Z"], ["M55 153Q79 124 99 100Q107 90 117 98L147 122Q178 84 205 60L175 63C162 64 160 46 173 45L226 39Q239 38 238 51L235 105C234 118 216 117 216 104L218 74Q188 104 157 141Q149 150 140 142L109 118L70 166C62 176 47 164 55 153Z"], ["M81 38Q84 27 88 38Q91 55 109 59Q119 62 109 66Q93 70 89 87Q86 97 82 87Q78 71 61 68Q50 64 60 60Q77 56 81 38Z"]], mini: [["M66 155L109 102L148 132L227 49L228 213L66 216Z", "0.26"], ["M16 37C16 21 40 20 40 36L43 194Q43 206 56 206L229 202C245 202 246 226 230 226L55 230Q20 231 19 196Z"], ["M58 147L98 96Q106 85 119 94L147 116L199 60L172 62C155 63 154 39 170 38L226 34Q242 33 241 49L239 106C238 122 214 122 215 105L216 78L157 142Q148 152 138 144L111 122L77 162C67 175 47 160 58 147Z"]] }
};

// src/webui/icons.ts
var SVG_NS = "http://www.w3.org/2000/svg";
function renderPathsSvg(doc, paths, size = 18, className = "") {
  const svg = doc.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 256 256");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("fill", "currentColor");
  svg.setAttribute("aria-hidden", "true");
  svg.style.flexShrink = "0";
  if (className) svg.setAttribute("class", className);
  for (const entry of paths) {
    const path = doc.createElementNS(SVG_NS, "path");
    path.setAttribute("d", entry[0]);
    if (entry.length > 1 && entry[1]) path.setAttribute("opacity", entry[1]);
    svg.appendChild(path);
  }
  return svg;
}
function pickDualPaths(entry, size, variant) {
  if (variant === "mini") return entry.mini;
  if (variant === "std") return entry.std;
  return size <= NORI_MINI_MAX_PX ? entry.mini : entry.std;
}
function svgIcon(doc, id, size = 18, className = "", variant = "auto") {
  return renderPathsSvg(doc, pickDualPaths(NORI_ICONS[id], size, variant), size, className);
}

// src/webui/connection-panel.ts
var PANEL_SYNC_EVENT = "un-opencode-sync";
function broadcastOpenCodeSync() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(PANEL_SYNC_EVENT));
  }
}
var TAB_ORDER = ["go", "balance", "custom"];
var PROTOCOL_WIRE_SUFFIX = {
  chat: "/chat/completions",
  responses: "/responses",
  anthropic: "/messages",
  gemini: "/models/{model}:streamGenerateContent"
};
function safeExternalUrl(raw) {
  const parsed = new URL(raw);
  const localHttp = parsed.protocol === "http:" && (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost" || parsed.hostname === "[::1]");
  if (parsed.protocol !== "https:" && !localHttp || parsed.username || parsed.password) {
    throw new Error("Blocked unsafe external authorization URL");
  }
  return parsed.href;
}
function officialUrlFor(currentUrl, mode, protocol) {
  const gateway = parseGateway(currentUrl);
  if (gateway) return baseUrlOf(gateway, mode, protocol);
  const custom = parseCustomConnection(currentUrl);
  if (custom) return baseUrlOf({ root: `${custom.consoleOrigin}/inference` }, mode, protocol);
  return baseUrlOf({ root: "https://opencode.ai/inference" }, mode, protocol);
}
function formatCredentialKind(kind) {
  if (kind === "personal_key") return "Personal Key";
  if (kind === "service_key") return "Service Account";
  if (kind === "oauth" || kind === "session" || kind === "browser_session") return "Console OAuth";
  return kind;
}
function formatDetectedPlan(plan) {
  if (plan === "go-plus") return "Go Plus";
  if (plan === "go-teams") return "Go Teams";
  return "Go";
}
var connectionPanel = {
  mount: async (ctx) => {
    const { ui, signal } = ctx;
    const doc = ctx.root.ownerDocument;
    let L = pickClientLocale(ctx.language);
    const name = ctx.scope.instance ?? "";
    if (!name) return;
    const root = ui.h("div", "un-opencode-root un-opencode-conn");
    const board = ui.h("div", "un-opencode-board");
    const tablist = ui.h("div", "un-opencode-tabs");
    tablist.setAttribute("role", "tablist");
    tablist.setAttribute("aria-label", L["conn.tablistLabel"]);
    const makeModeTab = (mode, iconId, tone) => {
      const btn = ui.h("button", "un-opencode-tab");
      btn.type = "button";
      btn.id = `un-oc-tab-${mode}`;
      btn.dataset.mode = mode;
      btn.dataset.tone = tone;
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(mode === "go"));
      btn.tabIndex = mode === "go" ? 0 : -1;
      const top = ui.h("div", "un-opencode-tab-top");
      const iconWrap = ui.h("span", "un-opencode-tab-icon");
      iconWrap.append(svgIcon(doc, iconId, 18));
      const titleEl = ui.h("span", "un-opencode-tab-title");
      top.append(iconWrap, titleEl);
      const subEl = ui.h("span", "un-opencode-tab-sub");
      btn.append(top, subEl);
      btn.addEventListener("click", () => void selectAccessMode(mode), { signal });
      return { btn, titleEl, subEl };
    };
    const goTab = makeModeTab("go", "nori-crown", "mint");
    const balanceTab = makeModeTab("balance", "nori-bolt", "sky");
    const customTab = makeModeTab("custom", "nori-sliders", "lavender");
    const modeTabs = {
      go: goTab,
      balance: balanceTab,
      custom: customTab
    };
    tablist.append(goTab.btn, balanceTab.btn, customTab.btn);
    tablist.addEventListener("keydown", (ev) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(ev.key)) return;
      ev.preventDefault();
      const idx = TAB_ORDER.indexOf(currentAccessMode);
      const nextIdx = ev.key === "Home" ? 0 : ev.key === "End" ? TAB_ORDER.length - 1 : ev.key === "ArrowRight" ? (idx + 1) % TAB_ORDER.length : (idx - 1 + TAB_ORDER.length) % TAB_ORDER.length;
      const target = TAB_ORDER[nextIdx];
      const targetBtn = modeTabs[target].btn;
      targetBtn.focus();
      targetBtn.scrollIntoView?.({ block: "nearest", inline: "nearest" });
      void selectAccessMode(target);
    }, { signal });
    const customUrlBox = ui.h("div", "un-opencode-custom-url-box");
    customUrlBox.hidden = true;
    const customUrlLabelEl = ui.h("label", "un-opencode-field-label");
    const customUrlInputId = `un-oc-custom-url-${name}`;
    customUrlLabelEl.htmlFor = customUrlInputId;
    const customUrlRow = ui.h("div", "un-opencode-inline-input");
    const customUrlInput = ui.input({ cls: "mono" });
    customUrlInput.id = customUrlInputId;
    customUrlInput.type = "url";
    customUrlInput.spellcheck = false;
    const customUrlApplyBtn = ui.button("", {
      size: "sm",
      variant: "primary",
      onClick: () => void applyCustomUrl()
    });
    customUrlInput.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        void applyCustomUrl();
      }
    }, { signal });
    customUrlRow.append(customUrlInput, customUrlApplyBtn);
    const customUrlHintEl = ui.h("p", "un-opencode-desc");
    customUrlBox.append(customUrlLabelEl, customUrlRow, customUrlHintEl);
    const routeStrip = ui.h("div", "un-opencode-route");
    const routeLead = ui.h("div", "un-opencode-route-lead");
    const routeIcon = svgIcon(doc, "nori-terminal", 16, "un-opencode-inline-icon");
    const routeLabelEl = ui.h("span", "un-opencode-route-label");
    const routeModePill = ui.h("span", "un-opencode-pill");
    routeLead.append(routeIcon, routeLabelEl, routeModePill);
    const routeCode = ui.h("code", "un-opencode-route-url");
    routeStrip.append(routeLead, routeCode);
    const protoSection = ui.h("div", "un-opencode-block");
    const protoHead = ui.h("div", "un-opencode-label-row");
    const protoLabelEl = ui.h("span", "un-opencode-section-label");
    protoHead.append(protoLabelEl);
    const protoGrid = ui.h("div", "un-opencode-proto-grid");
    protoGrid.setAttribute("role", "radiogroup");
    const protoCards = /* @__PURE__ */ new Map();
    for (const proto of ["chat", "responses", "anthropic", "gemini"]) {
      const btn = ui.h("button", "un-opencode-proto-card");
      btn.type = "button";
      btn.dataset.protocol = proto;
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", "false");
      const titleEl = ui.h("span", "un-opencode-proto-title");
      const pathEl = ui.h("code", "un-opencode-proto-path", PROTOCOL_WIRE_SUFFIX[proto]);
      const hintEl = ui.h("span", "un-opencode-proto-hint");
      btn.append(titleEl, pathEl, hintEl);
      btn.addEventListener("click", () => void selectProtocol(proto), { signal });
      protoCards.set(proto, { btn, titleEl, pathEl, hintEl });
      protoGrid.append(btn);
    }
    protoSection.append(protoHead, protoGrid);
    const authSection = ui.h("div", "un-opencode-block un-opencode-auth-box");
    const authHead = ui.h("div", "un-opencode-head");
    const authHeadLead = ui.h("div", "un-opencode-inline-row");
    const authLabelEl = ui.h("span", "un-opencode-section-label");
    const authStatusPill = ui.h("span", "un-opencode-pill");
    authHeadLead.append(authLabelEl, authStatusPill);
    const authCustomOnlyPill = ui.h("span", "un-opencode-pill");
    authCustomOnlyPill.dataset.tone = "lavender";
    authCustomOnlyPill.hidden = true;
    const authSwitch = ui.h("div", "un-opencode-seg");
    authSwitch.setAttribute("role", "radiogroup");
    const makeAuthBtn = (mode, iconId) => {
      const btn = ui.h("button", "un-opencode-seg-btn");
      btn.type = "button";
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", "false");
      const labelSpan = ui.h("span");
      btn.append(svgIcon(doc, iconId, 15), labelSpan);
      btn.addEventListener("click", () => void selectAuthMode(mode), { signal });
      return { btn, labelSpan };
    };
    const apiKeyModeBtn = makeAuthBtn("api-key", "nori-heart-key");
    const oauthModeBtn = makeAuthBtn("oauth", "nori-globe");
    authSwitch.append(apiKeyModeBtn.btn, oauthModeBtn.btn);
    authHead.append(authHeadLead, authCustomOnlyPill, authSwitch);
    const apiKeyPane = ui.h("div", "un-opencode-auth-pane");
    const apiKeyInputRow = ui.h("div", "un-opencode-inline-input");
    const apiKeyInput = ui.input({ type: "password", cls: "mono" });
    apiKeyInput.autocomplete = "off";
    const saveApiKeyBtn = ui.button("", {
      size: "sm",
      variant: "primary",
      onClick: () => void saveApiKey()
    });
    const clearApiKeyBtn = ui.button("", {
      size: "sm",
      variant: "danger",
      onClick: () => void clearApiKey()
    });
    clearApiKeyBtn.hidden = true;
    apiKeyInput.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        void saveApiKey();
      }
    }, { signal });
    apiKeyInputRow.append(apiKeyInput, saveApiKeyBtn, clearApiKeyBtn);
    const apiKeyHintEl = ui.h("p", "un-opencode-desc");
    const keyAdvFold = ui.h("details", "un-opencode-fold");
    const keyAdvSummary = ui.h("summary", "un-opencode-fold-summary");
    const keyAdvCaret = ui.h("span", "un-opencode-caret");
    keyAdvCaret.setAttribute("aria-hidden", "true");
    const keyAdvLabel = ui.h("span", "un-opencode-fold-title");
    keyAdvSummary.append(keyAdvCaret, keyAdvLabel);
    const keyAdvBody = ui.h("div", "un-opencode-fold-body");
    const secretVarField = ui.h("label", "un-opencode-stack-field");
    const secretVarLabelEl = ui.h("span", "un-opencode-field-label");
    const secretVarInput = ui.input({ cls: "mono" });
    secretVarField.append(secretVarLabelEl, secretVarInput);
    const keysField = ui.h("label", "un-opencode-stack-field");
    const keysLabelEl = ui.h("span", "un-opencode-field-label");
    const keysInput = ui.input({ cls: "mono" });
    const keysHintEl = ui.h("p", "un-opencode-desc");
    keysField.append(keysLabelEl, keysInput, keysHintEl);
    const saveEnvVarsBtn = ui.button("", {
      size: "sm",
      onClick: () => void saveEnvVarOptions()
    });
    const envActions = ui.h("div", "un-opencode-action-row");
    envActions.append(saveEnvVarsBtn);
    keyAdvBody.append(secretVarField, keysField, envActions);
    keyAdvFold.append(keyAdvSummary, keyAdvBody);
    apiKeyPane.append(apiKeyInputRow, apiKeyHintEl, keyAdvFold);
    const oauthPane = ui.h("div", "un-opencode-auth-pane");
    oauthPane.hidden = true;
    const oauthDescEl = ui.h("p", "un-opencode-desc");
    const deviceCodeBox = ui.h("div", "un-opencode-device-box");
    deviceCodeBox.hidden = true;
    const deviceCodeLead = ui.h("div", "un-opencode-inline-row");
    const deviceCodeLabelEl = ui.h("span", "un-opencode-field-label");
    const deviceCodeValueEl = ui.h("code", "un-opencode-device-code");
    deviceCodeLead.append(deviceCodeLabelEl, deviceCodeValueEl);
    const copyCodeBtn = ui.button("", {
      size: "sm",
      onClick: () => void copyDeviceCode()
    });
    deviceCodeBox.append(deviceCodeLead, copyCodeBtn);
    const oauthWsCard = ui.h("div", "un-opencode-ws-card");
    oauthWsCard.hidden = true;
    const oauthWsTop = ui.h("div", "un-opencode-head");
    const oauthWsTitleGroup = ui.h("div", "un-opencode-inline-row");
    oauthWsTitleGroup.append(svgIcon(doc, "nori-shield-check", 16, "un-opencode-inline-icon"));
    const oauthWsNameEl = ui.h("strong", "un-opencode-ws-name");
    oauthWsTitleGroup.append(oauthWsNameEl);
    const oauthMultiCountPill = ui.h("span", "un-opencode-pill");
    oauthMultiCountPill.dataset.tone = "sky";
    oauthMultiCountPill.hidden = true;
    oauthWsTop.append(oauthWsTitleGroup, oauthMultiCountPill);
    const oauthWsMetaEl = ui.h("div", "un-opencode-desc");
    const oauthWsPickerRow = ui.h("div", "un-opencode-inline-input");
    oauthWsPickerRow.hidden = true;
    const oauthWsPickerLabel = ui.h("span", "un-opencode-field-label");
    const oauthWsSelect = ui.h("select", "un-opencode-ws-select");
    oauthWsSelect.addEventListener("change", () => {
      if (oauthWsSelect.value) void switchUnscopedWorkspace(oauthWsSelect.value);
    }, { signal });
    oauthWsPickerRow.append(oauthWsPickerLabel, oauthWsSelect);
    oauthWsCard.append(oauthWsTop, oauthWsMetaEl, oauthWsPickerRow);
    const oauthSsoBox = ui.h("div", "un-opencode-callout");
    oauthSsoBox.dataset.tone = "amber";
    oauthSsoBox.hidden = true;
    const oauthSsoLink = ui.h("a", "un-opencode-ext-link");
    oauthSsoLink.target = "_blank";
    oauthSsoLink.rel = "noopener noreferrer";
    oauthSsoBox.append(oauthSsoLink);
    const oauthDraftEl = ui.h("div", "un-opencode-callout");
    oauthDraftEl.dataset.tone = "lavender";
    oauthDraftEl.hidden = true;
    const oauthActions = ui.h("div", "un-opencode-action-row");
    const oauthLoginBtn = ui.button("", {
      variant: "primary",
      onClick: () => void startOAuthLogin(false)
    });
    const oauthSwitchWsBtn = ui.button("", {
      size: "sm",
      onClick: () => void startOAuthLogin(true)
    });
    const oauthReopenBtn = ui.button("", {
      size: "sm",
      variant: "primary",
      onClick: () => reopenOAuthPage()
    });
    const oauthCancelBtn = ui.button("", {
      size: "sm",
      onClick: () => void cancelOAuthLogin()
    });
    const oauthLogoutBtn = ui.button("", {
      size: "sm",
      onClick: () => void logoutOAuth()
    });
    const oauthRevokeBtn = ui.button("", {
      size: "sm",
      variant: "danger",
      onClick: () => void revokeOAuth()
    });
    oauthActions.append(
      oauthLoginBtn,
      oauthSwitchWsBtn,
      oauthReopenBtn,
      oauthCancelBtn,
      oauthLogoutBtn,
      oauthRevokeBtn
    );
    oauthPane.append(
      oauthDescEl,
      deviceCodeBox,
      oauthWsCard,
      oauthSsoBox,
      oauthDraftEl,
      oauthActions
    );
    const verifyBar = ui.h("div", "un-opencode-verify-bar");
    const wsActionWrap = ui.h("div", "un-opencode-inline-row");
    const testConnBtn = ui.button("", {
      size: "sm",
      onClick: () => void testConnection()
    });
    const verifyWsBtn = ui.button("", {
      size: "sm",
      onClick: () => void verifyWorkspace()
    });
    const wsPill = ui.h("span", "un-opencode-ws-chip");
    wsPill.hidden = true;
    const statusMsg = ui.msgline();
    statusMsg.setAttribute("role", "status");
    wsActionWrap.append(testConnBtn, verifyWsBtn, wsPill, statusMsg);
    verifyBar.append(wsActionWrap);
    authSection.append(authHead, apiKeyPane, oauthPane, verifyBar);
    board.append(tablist, customUrlBox, routeStrip, protoSection, authSection);
    root.append(board);
    ctx.root.append(root);
    let currentAccessMode = "go";
    let currentBilling = "go";
    let currentProtocol = "chat";
    let currentAuthMode = "api-key";
    let currentBaseUrl = "https://opencode.ai/inference/go/openai/v1";
    let rememberedCustomUrl = "";
    let detectedGoPlan;
    let apiKeyConfigured = false;
    let apiKeySource = "none";
    let apiKeyHint = "";
    let consoleSupported = true;
    let oauthState = { signedIn: false, pending: false, draft: true };
    let pendingAuthUrl = "";
    let pendingUserCode = "";
    let apiKeyWorkspaceText = "";
    let working = false;
    let pollHandle = null;
    function clearStatus(clearApiKeyWs = false) {
      statusMsg.textContent = "";
      statusMsg.classList.remove("bad");
      if (clearApiKeyWs) apiKeyWorkspaceText = "";
    }
    function showError(error) {
      if (signal.aborted) return;
      statusMsg.textContent = error instanceof Error ? error.message : String(error);
      statusMsg.classList.add("bad");
    }
    function syncCopy() {
      tablist.setAttribute("aria-label", L["conn.tablistLabel"]);
      goTab.titleEl.textContent = L["conn.tabGoTitle"];
      goTab.subEl.textContent = L["conn.tabGoSub"];
      balanceTab.titleEl.textContent = L["conn.tabBalanceTitle"];
      balanceTab.subEl.textContent = L["conn.tabBalanceSub"];
      customTab.titleEl.textContent = L["conn.tabCustomTitle"];
      customTab.subEl.textContent = L["conn.tabCustomSub"];
      customUrlLabelEl.textContent = L["conn.customUrlLabel"];
      customUrlInput.placeholder = L["conn.customUrlPlaceholder"];
      customUrlApplyBtn.textContent = L["conn.customUrlApply"];
      customUrlHintEl.textContent = L["conn.customUrlHint"];
      routeLabelEl.textContent = L["conn.routeLabel"];
      protoLabelEl.textContent = L["conn.protocolLabel"];
      protoGrid.setAttribute("aria-label", L["conn.protocolLabel"]);
      const protoCopy = {
        chat: [L["conn.protoChatTitle"], L["conn.protoChatHint"]],
        responses: [L["conn.protoResponsesTitle"], L["conn.protoResponsesHint"]],
        anthropic: [L["conn.protoAnthropicTitle"], L["conn.protoAnthropicHint"]],
        gemini: [L["conn.protoGeminiTitle"], L["conn.protoGeminiHint"]]
      };
      for (const [proto, card] of protoCards.entries()) {
        card.titleEl.textContent = protoCopy[proto][0];
        card.hintEl.textContent = protoCopy[proto][1];
      }
      authLabelEl.textContent = L["conn.authLabel"];
      authCustomOnlyPill.textContent = L["conn.authCustomBadge"];
      authSwitch.setAttribute("aria-label", L["conn.authLabel"]);
      apiKeyModeBtn.labelSpan.textContent = L["conn.authApiKey"];
      oauthModeBtn.labelSpan.textContent = L["conn.authOauth"];
      apiKeyInput.setAttribute("aria-label", L["conn.apiKeyLabel"]);
      saveApiKeyBtn.textContent = L["conn.apiKeySave"];
      clearApiKeyBtn.textContent = L["conn.apiKeyClear"];
      keyAdvLabel.textContent = L["conn.apiKeyAdvSummary"];
      secretVarLabelEl.textContent = L["conn.secretVarLabel"];
      secretVarInput.placeholder = L["conn.secretVarPlaceholder"];
      keysLabelEl.textContent = L["conn.keysLabel"];
      keysInput.placeholder = L["conn.keysPlaceholder"];
      keysHintEl.textContent = L["config.keysHint"];
      saveEnvVarsBtn.textContent = L["conn.keysSaveBtn"];
      oauthDescEl.textContent = L["conn.oauthDesc"];
      deviceCodeLabelEl.textContent = L["conn.oauthCodeLabel"];
      copyCodeBtn.textContent = L["conn.oauthCopyCode"];
      oauthWsPickerLabel.textContent = L["conn.oauthSelectWsLabel"];
      oauthSsoLink.textContent = L["conn.oauthSsoAction"];
      oauthDraftEl.textContent = L["conn.oauthDraftNote"];
      oauthLoginBtn.textContent = L["conn.oauthLogin"];
      oauthSwitchWsBtn.textContent = L["conn.oauthSwitchWorkspace"];
      oauthReopenBtn.textContent = L["conn.oauthReopen"];
      oauthCancelBtn.textContent = L["conn.oauthCancel"];
      oauthLogoutBtn.textContent = L["conn.oauthLogout"];
      oauthRevokeBtn.textContent = L["conn.oauthRevoke"];
      testConnBtn.textContent = L["conn.testBtn"];
      verifyWsBtn.textContent = L["conn.verifyWorkspace"];
    }
    function paint() {
      const isCustom = currentAccessMode === "custom";
      const isGo = currentAccessMode === "go";
      for (const mode of TAB_ORDER) {
        const selected = mode === currentAccessMode;
        modeTabs[mode].btn.setAttribute("aria-selected", String(selected));
        modeTabs[mode].btn.tabIndex = selected ? 0 : -1;
      }
      customUrlBox.hidden = !isCustom;
      const activeUrl = isCustom && customUrlInput.value.trim() ? customUrlInput.value.trim() : currentBaseUrl;
      const classified = classifyAddress(activeUrl);
      const effectiveBase = resolvedBaseUrlOf(activeUrl, currentBilling, currentProtocol).replace(/\/+$/, "");
      if (classified.kind === "byok") {
        routeModePill.textContent = formatClientMessage(L["conn.routeModeByok"], {
          id: classified.custom.connectionId
        });
        routeModePill.dataset.tone = "lavender";
      } else if (isCustom || classified.kind === "custom") {
        routeModePill.textContent = L["conn.routeModeCustom"];
        routeModePill.dataset.tone = "amber";
      } else if (isGo) {
        routeModePill.textContent = detectedGoPlan ? formatClientMessage(L["conn.routeModeGoDetected"], { plan: formatDetectedPlan(detectedGoPlan) }) : L["conn.routeModeGo"];
        routeModePill.dataset.tone = "mint";
      } else {
        routeModePill.textContent = L["conn.routeModeBalance"];
        routeModePill.dataset.tone = "sky";
      }
      routeCode.textContent = `${effectiveBase}${PROTOCOL_WIRE_SUFFIX[currentProtocol]}`;
      for (const [proto, card] of protoCards.entries()) {
        const active = proto === currentProtocol;
        card.btn.setAttribute("aria-checked", String(active));
        card.btn.dataset.active = String(active);
      }
      const effectiveAuthMode = isCustom ? "api-key" : currentAuthMode;
      const oauthActive = effectiveAuthMode === "oauth";
      authSwitch.hidden = isCustom;
      authCustomOnlyPill.hidden = !isCustom;
      apiKeyModeBtn.btn.setAttribute("aria-checked", String(!oauthActive));
      apiKeyModeBtn.btn.dataset.active = String(!oauthActive);
      oauthModeBtn.btn.setAttribute("aria-checked", String(oauthActive));
      oauthModeBtn.btn.dataset.active = String(oauthActive);
      apiKeyPane.hidden = oauthActive;
      oauthPane.hidden = !oauthActive;
      if (oauthActive) {
        if (oauthState.signedIn) {
          authStatusPill.textContent = L["conn.oauthSignedInBadge"];
          authStatusPill.dataset.tone = "mint";
        } else if (oauthState.pending) {
          authStatusPill.textContent = L["allowance.reading"];
          authStatusPill.dataset.tone = "amber";
        } else {
          authStatusPill.textContent = L["allowance.statusIdle"];
          authStatusPill.dataset.tone = "slate";
        }
      } else if (apiKeyConfigured) {
        const hint = apiKeyHint || "\u2022\u2022\u2022";
        authStatusPill.textContent = formatClientMessage(
          apiKeySource === "env" ? L["conn.apiKeyEnvBadge"] : L["conn.apiKeySavedBadge"],
          { hint }
        );
        authStatusPill.dataset.tone = "mint";
      } else {
        authStatusPill.textContent = L["conn.apiKeyMissingBadge"];
        authStatusPill.dataset.tone = "slate";
      }
      if (apiKeyConfigured) {
        apiKeyInput.placeholder = formatClientMessage(L["conn.apiKeyPlaceholderSaved"], { hint: apiKeyHint || "\u2022\u2022\u2022" });
      } else {
        apiKeyInput.placeholder = L["conn.apiKeyPlaceholder"];
      }
      clearApiKeyBtn.hidden = apiKeySource !== "stored";
      saveApiKeyBtn.disabled = working;
      clearApiKeyBtn.disabled = working;
      saveEnvVarsBtn.disabled = working;
      customUrlApplyBtn.disabled = working;
      if (isCustom) {
        apiKeyHintEl.textContent = L["conn.apiKeyHintCustom"];
        apiKeyHintEl.hidden = false;
      } else if (isGo) {
        apiKeyHintEl.textContent = L["conn.apiKeyHintGo"];
        apiKeyHintEl.hidden = false;
      } else {
        apiKeyHintEl.textContent = "";
        apiKeyHintEl.hidden = true;
      }
      oauthDescEl.hidden = oauthState.signedIn;
      const activeCode = oauthState.userCode || pendingUserCode;
      deviceCodeBox.hidden = !(oauthState.pending && activeCode);
      if (activeCode) deviceCodeValueEl.textContent = activeCode;
      const ws = oauthState.workspace;
      oauthWsCard.hidden = !oauthState.signedIn;
      if (oauthState.signedIn) {
        oauthWsNameEl.textContent = ws?.workspaceName || oauthState.orgId || oauthState.email || "OpenCode Console";
        const workspaces = oauthState.workspaces ?? ws?.workspaces ?? [];
        if (workspaces.length > 1) {
          oauthMultiCountPill.textContent = formatClientMessage(L["conn.oauthMultiWsCount"], {
            count: String(workspaces.length)
          });
          oauthMultiCountPill.hidden = false;
        } else {
          oauthMultiCountPill.hidden = true;
        }
        const metaParts = [];
        const email = oauthState.email || ws?.subjectName;
        if (email) metaParts.push(formatClientMessage(L["conn.oauthAccountLabel"], { email }));
        if (ws?.workspaceId) metaParts.push(`ID: ${ws.workspaceId}`);
        oauthWsMetaEl.textContent = metaParts.join(" \xB7 ");
        const canInlineSwitch = !oauthState.orgLocked && workspaces.length > 1;
        oauthWsPickerRow.hidden = !canInlineSwitch;
        if (canInlineSwitch) {
          oauthWsSelect.replaceChildren(
            ...workspaces.map((item) => {
              const opt = doc.createElement("option");
              opt.value = item.id;
              opt.textContent = `${item.name} (${item.id})`;
              opt.selected = item.id === (oauthState.orgId ?? ws?.workspaceId);
              return opt;
            })
          );
        }
      }
      if (oauthState.ssoUrl) {
        try {
          oauthSsoLink.href = safeExternalUrl(oauthState.ssoUrl);
          oauthSsoBox.hidden = false;
        } catch {
          oauthSsoBox.hidden = true;
        }
      } else {
        oauthSsoBox.hidden = true;
      }
      oauthDraftEl.hidden = !(oauthState.signedIn && oauthState.draft);
      oauthLoginBtn.hidden = oauthState.pending || oauthState.signedIn;
      oauthLoginBtn.disabled = working;
      oauthSwitchWsBtn.hidden = oauthState.pending || !oauthState.signedIn;
      oauthSwitchWsBtn.disabled = working;
      oauthReopenBtn.hidden = !oauthState.pending;
      oauthCancelBtn.hidden = !oauthState.pending;
      oauthCancelBtn.disabled = working;
      oauthLogoutBtn.hidden = !oauthState.signedIn;
      oauthLogoutBtn.disabled = working;
      oauthRevokeBtn.hidden = !oauthState.signedIn;
      oauthRevokeBtn.disabled = working;
      if (!oauthActive && apiKeyWorkspaceText) {
        wsPill.textContent = apiKeyWorkspaceText;
        wsPill.hidden = false;
      } else {
        wsPill.hidden = true;
      }
      verifyWsBtn.hidden = !consoleSupported;
      testConnBtn.disabled = working;
      verifyWsBtn.disabled = working;
    }
    function applyServerState(next) {
      if (next.localeOverlay) {
        L = pickClientLocale(ctx.language, next.localeOverlay);
        syncCopy();
      }
      currentAccessMode = next.accessMode;
      currentBilling = next.billing;
      currentProtocol = next.protocol;
      currentAuthMode = next.authMode;
      currentBaseUrl = next.baseUrl;
      rememberedCustomUrl = next.customBaseUrl;
      detectedGoPlan = next.detectedGoPlan;
      apiKeyConfigured = next.apiKeyConfigured;
      apiKeySource = next.apiKeySource;
      apiKeyHint = next.apiKeyHint ?? "";
      consoleSupported = next.consoleSupported;
      if (doc.activeElement !== customUrlInput) {
        customUrlInput.value = next.accessMode === "custom" ? next.baseUrl : next.customBaseUrl || "";
      }
      if (doc.activeElement !== secretVarInput) {
        secretVarInput.value = next.secretVar;
      }
      if (doc.activeElement !== keysInput) {
        keysInput.value = next.keys;
      }
      oauthState = next.oauth;
      if (next.oauth.authorizeUrl) pendingAuthUrl = next.oauth.authorizeUrl;
      if (next.oauth.userCode) pendingUserCode = next.oauth.userCode;
      if (!next.oauth.pending) pendingUserCode = "";
      if (next.oauth.error && currentAuthMode === "oauth" && currentAccessMode !== "custom") {
        statusMsg.textContent = next.oauth.error;
        statusMsg.classList.add("bad");
      } else if (oauthState.pending && currentAuthMode === "oauth" && currentAccessMode !== "custom") {
        statusMsg.textContent = L["conn.oauthPending"];
        statusMsg.classList.remove("bad");
      }
      syncPolling();
      paint();
    }
    function syncPolling() {
      if (oauthState.pending && !pollHandle && !signal.aborted) {
        pollHandle = ctx.interval(() => void refreshState(), 1500);
      } else if (!oauthState.pending && pollHandle) {
        pollHandle.dispose();
        pollHandle = null;
      }
    }
    async function refreshState() {
      if (signal.aborted) return;
      try {
        const prevSignedIn = oauthState.signedIn;
        const next = await ctx.invoke("connection-state", [{ name }]);
        if (signal.aborted) return;
        applyServerState(next);
        if (!prevSignedIn && next.oauth.signedIn) {
          clearStatus(true);
          await ctx.refresh();
          broadcastOpenCodeSync();
        }
      } catch (error) {
        showError(error);
      }
    }
    async function selectAccessMode(nextMode) {
      if (nextMode === currentAccessMode || working) return;
      working = true;
      clearStatus(true);
      currentAccessMode = nextMode;
      if (nextMode === "custom") {
        currentAuthMode = "api-key";
        currentBilling = "balance";
        const fallbackCustom = customUrlInput.value.trim() || rememberedCustomUrl || "https://opencode.ai/inference/custom/conn_example";
        customUrlInput.value = fallbackCustom;
      } else {
        currentBilling = nextMode;
        currentBaseUrl = officialUrlFor(currentBaseUrl, nextMode, currentProtocol);
      }
      paint();
      try {
        const payload = { name, accessMode: nextMode };
        if (nextMode === "custom") {
          const candidate = customUrlInput.value.trim() || rememberedCustomUrl;
          if (candidate) payload.baseUrl = candidate;
        }
        const next = await ctx.invoke("set-connection", [payload]);
        if (signal.aborted) return;
        applyServerState(next);
        await ctx.refresh();
        broadcastOpenCodeSync();
      } catch (error) {
        showError(error);
      } finally {
        working = false;
        paint();
      }
    }
    async function applyCustomUrl() {
      const candidate = customUrlInput.value.trim();
      if (!candidate || working) return;
      working = true;
      clearStatus(true);
      const hintedProto = protocolHintOf(candidate);
      if (hintedProto && hintedProto !== currentProtocol) {
        currentProtocol = hintedProto;
      }
      paint();
      try {
        const next = await ctx.invoke("set-connection", [{
          name,
          accessMode: "custom",
          baseUrl: candidate,
          ...hintedProto ? { protocol: hintedProto } : {}
        }]);
        if (signal.aborted) return;
        applyServerState(next);
        statusMsg.textContent = L["conn.customUrlSaved"];
        statusMsg.classList.remove("bad");
        await ctx.refresh();
        broadcastOpenCodeSync();
      } catch (error) {
        showError(error);
      } finally {
        working = false;
        paint();
      }
    }
    async function selectProtocol(nextProtocol) {
      if (nextProtocol === currentProtocol || working) return;
      working = true;
      clearStatus(false);
      currentProtocol = nextProtocol;
      paint();
      try {
        const next = await ctx.invoke("set-connection", [{
          name,
          protocol: nextProtocol
        }]);
        if (signal.aborted) return;
        applyServerState(next);
        await ctx.refresh();
        broadcastOpenCodeSync();
      } catch (error) {
        showError(error);
      } finally {
        working = false;
        paint();
      }
    }
    async function selectAuthMode(nextMode) {
      if (currentAccessMode === "custom" || nextMode === currentAuthMode || working) return;
      working = true;
      clearStatus(true);
      currentAuthMode = nextMode;
      paint();
      try {
        const next = await ctx.invoke("set-connection", [{
          name,
          authMode: nextMode
        }]);
        if (signal.aborted) return;
        applyServerState(next);
        await ctx.refresh();
        broadcastOpenCodeSync();
      } catch (error) {
        showError(error);
      } finally {
        working = false;
        paint();
      }
    }
    async function saveApiKey() {
      const typedKey = apiKeyInput.value.trim();
      if (!typedKey) {
        showError(new Error(L["allowance.noKeyYet"]));
        return;
      }
      working = true;
      clearStatus(true);
      paint();
      try {
        const next = await ctx.invoke("save-api-key", [{
          name,
          apiKey: typedKey
        }]);
        if (signal.aborted) return;
        apiKeyInput.value = "";
        applyServerState(next);
        statusMsg.textContent = L["conn.apiKeySavedMsg"];
        statusMsg.classList.remove("bad");
        await ctx.refresh();
        broadcastOpenCodeSync();
      } catch (error) {
        showError(error);
      } finally {
        working = false;
        paint();
      }
    }
    async function clearApiKey() {
      if (working) return;
      working = true;
      clearStatus(true);
      paint();
      try {
        const next = await ctx.invoke("clear-api-key", [{ name }]);
        if (signal.aborted) return;
        apiKeyInput.value = "";
        applyServerState(next);
        statusMsg.textContent = L["conn.apiKeyClearedMsg"];
        statusMsg.classList.remove("bad");
        await ctx.refresh();
        broadcastOpenCodeSync();
      } catch (error) {
        showError(error);
      } finally {
        working = false;
        paint();
      }
    }
    async function saveEnvVarOptions() {
      if (working) return;
      working = true;
      clearStatus(true);
      paint();
      try {
        const next = await ctx.invoke("save-api-key", [{
          name,
          secretVar: secretVarInput.value.trim(),
          keys: keysInput.value.trim()
        }]);
        if (signal.aborted) return;
        applyServerState(next);
        await ctx.refresh();
        broadcastOpenCodeSync();
      } catch (error) {
        showError(error);
      } finally {
        working = false;
        paint();
      }
    }
    async function startOAuthLogin(forceNew) {
      if (working || currentAccessMode === "custom") return;
      working = true;
      clearStatus(true);
      statusMsg.textContent = L["conn.oauthPending"];
      paint();
      try {
        const reply = await ctx.invoke("oauth-login", [{ name, forceNew }]);
        if (signal.aborted) return;
        pendingAuthUrl = safeExternalUrl(reply.url);
        pendingUserCode = reply.userCode;
        applyServerState(reply.state);
        await ctx.refresh();
        try {
          window.open(pendingAuthUrl, "_blank", "noopener,noreferrer");
        } catch {
        }
      } catch (error) {
        showError(error);
      } finally {
        working = false;
        paint();
      }
    }
    function reopenOAuthPage() {
      if (!pendingAuthUrl) return;
      try {
        window.open(safeExternalUrl(pendingAuthUrl), "_blank", "noopener,noreferrer");
      } catch (error) {
        showError(error);
      }
    }
    async function copyDeviceCode() {
      const code = oauthState.userCode || pendingUserCode;
      if (!code || typeof navigator === "undefined" || !navigator.clipboard) return;
      try {
        await navigator.clipboard.writeText(code);
        copyCodeBtn.textContent = L["conn.oauthCopied"];
        setTimeout(() => {
          if (!signal.aborted) copyCodeBtn.textContent = L["conn.oauthCopyCode"];
        }, 1600);
      } catch {
      }
    }
    async function switchUnscopedWorkspace(workspaceId) {
      if (working) return;
      working = true;
      clearStatus(true);
      paint();
      try {
        const next = await ctx.invoke("oauth-select-workspace", [{ name, workspaceId }]);
        if (signal.aborted) return;
        applyServerState(next);
        await ctx.refresh();
        broadcastOpenCodeSync();
      } catch (error) {
        showError(error);
      } finally {
        working = false;
        paint();
      }
    }
    async function cancelOAuthLogin() {
      try {
        const next = await ctx.invoke("oauth-cancel", [{ name }]);
        if (signal.aborted) return;
        clearStatus(false);
        applyServerState(next);
      } catch (error) {
        showError(error);
      }
    }
    async function logoutOAuth() {
      if (working) return;
      working = true;
      clearStatus(true);
      paint();
      try {
        const next = await ctx.invoke("oauth-logout", [{ name }]);
        if (signal.aborted) return;
        applyServerState(next);
        await ctx.refresh();
        broadcastOpenCodeSync();
      } catch (error) {
        showError(error);
      } finally {
        working = false;
        paint();
      }
    }
    async function revokeOAuth() {
      if (working) return;
      working = true;
      clearStatus(true);
      paint();
      try {
        const next = await ctx.invoke("oauth-revoke", [
          { name, ...oauthState.session ? { session: oauthState.session } : {} }
        ]);
        if (signal.aborted) return;
        applyServerState(next);
        await ctx.refresh();
        broadcastOpenCodeSync();
      } catch (error) {
        showError(error);
      } finally {
        working = false;
        paint();
      }
    }
    async function testConnection() {
      if (working) return;
      working = true;
      clearStatus(false);
      testConnBtn.textContent = L["conn.testingBtn"];
      paint();
      try {
        if (currentAccessMode === "custom" && customUrlInput.value.trim() && customUrlInput.value.trim() !== currentBaseUrl) {
          const synced = await ctx.invoke("set-connection", [{
            name,
            accessMode: "custom",
            baseUrl: customUrlInput.value.trim()
          }]);
          if (signal.aborted) return;
          applyServerState(synced);
        }
        const res = await ctx.invoke("test-connection", [{ name }]);
        if (signal.aborted) return;
        applyServerState(res.state);
        statusMsg.textContent = formatClientMessage(L["conn.testOk"], {
          count: String(res.modelCount),
          ms: String(res.elapsedMs)
        });
        statusMsg.classList.remove("bad");
        broadcastOpenCodeSync();
      } catch (error) {
        showError(error);
      } finally {
        working = false;
        if (!signal.aborted) {
          testConnBtn.textContent = L["conn.testBtn"];
          paint();
        }
      }
    }
    async function verifyWorkspace() {
      if (working) return;
      working = true;
      clearStatus(true);
      verifyWsBtn.textContent = L["conn.verifyingWorkspace"];
      paint();
      try {
        const reply = await ctx.invoke("verify-workspace", [{ name }]);
        if (signal.aborted) return;
        applyServerState(reply.state);
        if (reply.needsSave) {
          statusMsg.textContent = L["conn.workspaceNeedKey"];
          statusMsg.classList.remove("bad");
        } else if (reply.workspace && reply.state.authMode === "api-key") {
          const rolePart = reply.workspace.effectiveRole ? ` (${reply.workspace.effectiveRole})` : "";
          apiKeyWorkspaceText = formatClientMessage(L["conn.workspaceVerified"], {
            workspace: reply.workspace.workspaceName,
            kind: formatCredentialKind(reply.workspace.credentialKind),
            role: rolePart
          });
        }
        paint();
      } catch (error) {
        apiKeyWorkspaceText = "";
        showError(error);
      } finally {
        working = false;
        if (!signal.aborted) {
          verifyWsBtn.textContent = L["conn.verifyWorkspace"];
          paint();
        }
      }
    }
    syncCopy();
    paint();
    await refreshState();
  }
};

// src/webui/model-panel.ts
function meterLabel(L, meter) {
  switch (meter) {
    case "uncachedInput":
      return L["model.meterUncachedInput"];
    case "output":
      return L["model.meterOutput"];
    case "cachedInput":
      return L["model.meterCachedInput"];
    case "detail:cache_write":
      return L["model.meterCacheWrite"];
    case "detail:audio_input":
      return L["model.meterAudioInput"];
    case "detail:audio_output":
      return L["model.meterAudioOutput"];
    case "detail:image_input":
      return L["model.meterImageInput"];
    case "detail:image_output":
      return L["model.meterImageOutput"];
    case "detail:video_input":
      return L["model.meterVideoInput"];
    case "detail:video_output":
      return L["model.meterVideoOutput"];
    default:
      if (meter.startsWith("detail:cache_write_")) {
        return formatClientMessage(L["model.meterCacheWriteDuration"], {
          duration: meter.slice("detail:cache_write_".length)
        });
      }
      return meter;
  }
}
function formatRateUsd(L, perMillion) {
  if (perMillion === 0) return L["model.rateFree"];
  return `$${perMillion}`;
}
function isHostImageSelect(el) {
  if (el.tagName.toLowerCase() !== "select") return false;
  const select = el;
  const rawOptions = select.options ? Array.from(select.options) : Array.from(select.children ?? []).filter(
    (child) => child.tagName?.toLowerCase() === "option"
  );
  return rawOptions.length === 2 && rawOptions[0]?.value === "true" && rawOptions[1]?.value === "false";
}
function readHostImageControl(ctrl) {
  return ctrl.tagName.toLowerCase() === "select" ? ctrl.value === "true" : ctrl.checked;
}
function writeHostImageControl(ctrl, enabled) {
  if (ctrl.tagName.toLowerCase() === "select") {
    const next = String(enabled);
    if (ctrl.value === next) return false;
    ctrl.value = next;
    return true;
  }
  const checkbox = ctrl;
  if (checkbox.checked === enabled) return false;
  checkbox.checked = enabled;
  return true;
}
var modelPanel = {
  mount: async (ctx) => {
    const { ui, signal } = ctx;
    const doc = ctx.root.ownerDocument;
    let L = pickClientLocale(ctx.language);
    const instanceName = ctx.scope.instance;
    if (!instanceName) return;
    const root = ui.h("div", "un-opencode-root");
    const ticket = ui.h("div", "un-opencode-ticket");
    const head = ui.h("div", "un-opencode-head");
    const titleWrap = ui.h("div", "un-opencode-inline-row");
    titleWrap.append(svgIcon(doc, "nori-sparkle", 18, "un-opencode-inline-icon"));
    const modelName = ui.h("div", "un-opencode-model-name", "\u2014");
    titleWrap.append(modelName);
    const badgesWrap = ui.h("div", "un-opencode-inline-row");
    const protoPill = ui.h("span", "un-opencode-pill", "chat");
    protoPill.dataset.tone = "sky";
    badgesWrap.append(protoPill);
    head.append(titleWrap, badgesWrap);
    const switches = ui.h("div", "un-opencode-switches");
    switches.setAttribute("role", "group");
    switches.setAttribute("aria-label", L["model.inputGroupLabel"]);
    const inputTypes = ui.h("p", "un-opencode-code-list");
    const formatSummary = ui.h("summary", "un-opencode-fold-summary");
    const formatCaret = ui.h("span", "un-opencode-caret");
    formatCaret.setAttribute("aria-hidden", "true");
    const formatLabel = ui.h("span", null, L["model.declaredFormats"]);
    formatSummary.append(formatCaret, formatLabel);
    const formatBody = ui.h("div", "un-opencode-fold-body");
    formatBody.append(inputTypes);
    const formatDetails = ui.h("details", "un-opencode-fold");
    formatDetails.append(formatSummary, formatBody);
    const divider = ui.h("hr", "un-opencode-divider");
    const pricingHead = ui.h("div", "un-opencode-head");
    const pricingTitleWrap = ui.h("div", "un-opencode-inline-row");
    const pricingHeadingEl = ui.h("span", "un-opencode-section-label", L["model.pricingHeading"]);
    const pricingUnitEl = ui.h("span", "un-opencode-unit-note", L["model.ratesUnit"]);
    const pricingOriginPill = ui.h("span", "un-opencode-pill", L["model.originSnapshotBadge"]);
    pricingOriginPill.dataset.tone = "mint";
    pricingTitleWrap.append(pricingHeadingEl, pricingUnitEl, pricingOriginPill);
    const syncCatalogBtn = ui.button("", {
      size: "sm",
      onClick: () => void syncOfficialCatalog(true)
    });
    syncCatalogBtn.classList.add("un-opencode-refresh-btn");
    const syncCatalogIcon = svgIcon(doc, "nori-petal-refresh", 13, "un-opencode-refresh-icon");
    const syncCatalogLabel = ui.h("span", null, L["model.syncCatalogBtn"]);
    syncCatalogBtn.append(syncCatalogIcon, syncCatalogLabel);
    pricingHead.append(pricingTitleWrap, syncCatalogBtn);
    const mirror = ui.h("div", "un-opencode-mirror");
    const readonlyQuotes = ui.h("div", "un-opencode-tabular un-opencode-quotes-wrap");
    const status = ui.msgline();
    status.setAttribute("role", "status");
    const advPricingFold = ui.h("details", "un-opencode-fold un-opencode-adv-pricing");
    const advPricingSummary = ui.h("summary", "un-opencode-fold-summary");
    const advPricingCaret = ui.h("span", "un-opencode-caret");
    advPricingCaret.setAttribute("aria-hidden", "true");
    const advPricingLead = ui.h("span", "un-opencode-fold-title");
    advPricingLead.append(svgIcon(doc, "nori-sliders", 15, "un-opencode-inline-icon"));
    const advPricingLabel = ui.h("span", null, L["model.advPricingSummary"]);
    advPricingLead.append(advPricingLabel);
    const advPricingBadge = ui.h("span", "un-opencode-pill", L["model.customBadge"]);
    advPricingBadge.dataset.tone = "amber";
    advPricingBadge.hidden = true;
    advPricingSummary.append(advPricingCaret, advPricingLead, advPricingBadge);
    const advPricingBody = ui.h("div", "un-opencode-fold-body");
    const advPricingHintEl = ui.h("p", "un-opencode-desc", L["model.advPricingHint"]);
    const editableFields = ui.h("div", "un-opencode-tabular");
    const advRateActions = ui.h("div", "un-opencode-action-row");
    const saveCustomRatesBtn = ui.button(L["model.saveCustomRates"], {
      size: "sm",
      variant: "primary",
      onClick: () => void saveEditableRates()
    });
    const resetAutoBtn = ui.button(L["model.resetAuto"], {
      size: "sm",
      onClick: () => void resetPrices()
    });
    resetAutoBtn.hidden = true;
    advRateActions.append(saveCustomRatesBtn, resetAutoBtn);
    const jsonSummary = ui.h("summary", "un-opencode-fold-summary");
    const jsonCaret = ui.h("span", "un-opencode-caret");
    jsonCaret.setAttribute("aria-hidden", "true");
    const jsonLabel = ui.h("span", null, L["model.advancedSummary"]);
    jsonSummary.append(jsonCaret, jsonLabel);
    const jsonBody = ui.h("div", "un-opencode-fold-body");
    const jsonFold = ui.h("details", "un-opencode-fold");
    const raw = ui.textarea({ rows: 9, cls: "mono" });
    raw.setAttribute("aria-label", L["model.advancedAria"]);
    const applyJsonBtn = ui.button(L["model.applyCustom"], {
      size: "sm",
      variant: "primary",
      onClick: () => void saveRaw()
    });
    jsonBody.append(raw, applyJsonBtn);
    jsonFold.append(jsonSummary, jsonBody);
    advPricingBody.append(advPricingHintEl, editableFields, advRateActions, jsonFold);
    advPricingFold.append(advPricingSummary, advPricingBody);
    ticket.append(
      head,
      switches,
      formatDetails,
      divider,
      pricingHead,
      mirror,
      readonlyQuotes,
      status,
      advPricingFold
    );
    root.append(ticket);
    ctx.root.append(root);
    let state;
    let fingerprint = "";
    let busy = false;
    let saving = false;
    let syncingCatalog = false;
    let autoCatalogSynced = false;
    let jsonDirty = false;
    let rateDirty = false;
    let syncingHostImage = false;
    let modelInputTimer;
    let hostAdvSummaryTextEl = null;
    let hostAdvCustomPillEl = null;
    let updateHostAdvBadge;
    const boundHostNodes = /* @__PURE__ */ new WeakSet();
    signal.addEventListener("abort", () => {
      if (modelInputTimer !== void 0) {
        clearTimeout(modelInputTimer);
        modelInputTimer = void 0;
      }
    }, { once: true });
    function locateHostModelContainer() {
      const flow = ctx.root.closest(".connection-flow");
      if (!flow) return { modelBody: null, imageControl: null, modelInput: null };
      const candidates = Array.from(
        flow.querySelectorAll(
          ":scope > .connection-step > .connection-section > .foldbody, :scope > .connection-step > .connection-section"
        )
      ).filter((body) => {
        if (body === ctx.root || body.contains?.(ctx.root)) return false;
        if (body.querySelector?.(".un-opencode-root")) return false;
        if (body.classList?.contains("connection-section") && body.querySelector?.(":scope > .foldbody")) {
          return false;
        }
        return true;
      });
      const findImageCtrl = (container) => {
        const sw = container.querySelector('input.connection-switch[type="checkbox"]');
        if (sw) return sw;
        const selects = container.querySelectorAll(
          ":scope > .fieldrow select, :scope > .connection-field select, :scope > label select"
        );
        for (const sel of selects) {
          if (isHostImageSelect(sel)) return sel;
        }
        return null;
      };
      for (const body of candidates) {
        const imageCtrl = findImageCtrl(body);
        const textInput = body.querySelector(':scope > .connection-field input[type="text"]');
        if (imageCtrl || textInput && body.querySelector?.('input[type="number"]')) {
          return { modelBody: body, imageControl: imageCtrl, modelInput: textInput };
        }
      }
      for (const body of candidates) {
        const textInput = body.querySelector(':scope > .connection-field input[type="text"]');
        if (textInput) {
          return { modelBody: body, imageControl: findImageCtrl(body), modelInput: textInput };
        }
      }
      return { modelBody: null, imageControl: null, modelInput: null };
    }
    function scheduleHostRefresh(delayMs) {
      if (signal.aborted) return;
      if (modelInputTimer !== void 0) {
        clearTimeout(modelInputTimer);
        modelInputTimer = void 0;
      }
      const fire = () => {
        modelInputTimer = void 0;
        if (!signal.aborted) {
          fingerprint = "";
          void refresh();
        }
      };
      if (delayMs <= 0) queueMicrotask(fire);
      else modelInputTimer = setTimeout(fire, delayMs);
    }
    function syncHostImageToggle(enabled, notifyDraft) {
      const { imageControl } = locateHostModelContainer();
      if (!imageControl || !writeHostImageControl(imageControl, enabled)) return;
      syncingHostImage = true;
      try {
        if (notifyDraft) imageControl.dispatchEvent(new Event("change", { bubbles: true }));
      } finally {
        syncingHostImage = false;
      }
    }
    function enhanceHostModelBlock() {
      const { modelBody, imageControl, modelInput } = locateHostModelContainer();
      if (!modelBody || !modelBody.children) return;
      const imageRow = imageControl?.closest(".connection-field") ?? imageControl?.closest(".fieldrow") ?? imageControl?.closest(".connection-toggle") ?? imageControl?.closest("label");
      if (imageRow) {
        imageRow.hidden = true;
        if (imageRow.dataset) imageRow.dataset.unOpencodeHostImage = "1";
      }
      const directChildren = Array.from(modelBody.children);
      const modelFieldRow = directChildren.find(
        (el) => el.classList?.contains("connection-field") && Boolean(el.querySelector?.('input[type="text"]'))
      );
      const fetchRow = directChildren.find(
        (el) => el.classList?.contains("rowbar") && (el.classList?.contains("connection-test") || Boolean(el.querySelector?.("button")))
      );
      if (modelFieldRow && fetchRow && typeof modelFieldRow.before === "function" && modelBody.dataset?.unOpencodeReordered !== "1") {
        if (modelBody.dataset) modelBody.dataset.unOpencodeReordered = "1";
        modelFieldRow.before(fetchRow);
      }
      if (!modelBody.querySelector?.(".un-opencode-host-model-adv")) {
        const currentChildren = Array.from(modelBody.children);
        const optionalNodes = [];
        let firstOptional = null;
        for (let i = 0; i < currentChildren.length; i++) {
          const el = currentChildren[i];
          const isNumericField = Boolean(
            el.classList?.contains("connection-field") && el.querySelector?.('input[type="number"]')
          );
          if (isNumericField) {
            firstOptional ??= el;
            optionalNodes.push(el);
            const nextEl = currentChildren[i + 1];
            if (nextEl?.classList?.contains("msgline")) {
              optionalNodes.push(nextEl);
              i++;
            }
          }
        }
        if (firstOptional && optionalNodes.length > 0 && typeof firstOptional.before === "function") {
          const wrap = ui.h("div", "un-opencode-root un-opencode-host-model-adv");
          const advFold = ui.h("details", "un-opencode-fold");
          const sum = ui.h("summary", "un-opencode-fold-summary");
          const caret = ui.h("span", "un-opencode-caret");
          caret.setAttribute("aria-hidden", "true");
          const titleLead = ui.h("span", "un-opencode-fold-title");
          titleLead.append(svgIcon(doc, "nori-sliders", 15, "un-opencode-inline-icon"));
          hostAdvSummaryTextEl = ui.h("span", null, L["conn.modelAdvancedSummary"]);
          titleLead.append(hostAdvSummaryTextEl);
          hostAdvCustomPillEl = ui.h("span", "un-opencode-pill", L["conn.modelAdvancedCustom"]);
          hostAdvCustomPillEl.dataset.tone = "lavender";
          hostAdvCustomPillEl.hidden = true;
          sum.append(caret, titleLead, hostAdvCustomPillEl);
          const advBody = ui.h("div", "un-opencode-fold-body");
          const gridWrap = ui.h("div", "un-opencode-model-adv-grid");
          firstOptional.before(wrap);
          for (const node of optionalNodes) gridWrap.append(node);
          advBody.append(gridWrap);
          advFold.append(sum, advBody);
          wrap.append(advFold);
          const numericInputs = optionalNodes.map((node) => node.querySelector?.('input[type="number"]') ?? null).filter((el) => Boolean(el));
          const syncCustomBadge = () => {
            const hasAny = numericInputs.some((inp) => inp.value.trim() !== "");
            const anyInvalid = numericInputs.some((inp) => inp.getAttribute("aria-invalid") === "true");
            if (hostAdvCustomPillEl) hostAdvCustomPillEl.hidden = !hasAny;
            if (anyInvalid) advFold.open = true;
          };
          updateHostAdvBadge = syncCustomBadge;
          for (const inp of numericInputs) {
            if (boundHostNodes.has(inp)) continue;
            boundHostNodes.add(inp);
            inp.addEventListener("input", syncCustomBadge, { signal });
            inp.addEventListener("change", syncCustomBadge, { signal });
          }
          syncCustomBadge();
        }
      } else {
        updateHostAdvBadge?.();
      }
      if (modelInput && !boundHostNodes.has(modelInput)) {
        boundHostNodes.add(modelInput);
        modelInput.addEventListener("input", () => scheduleHostRefresh(180), { signal });
        modelInput.addEventListener("change", () => {
          updateHostAdvBadge?.();
          scheduleHostRefresh(0);
        }, { signal });
      }
      if (imageControl && !boundHostNodes.has(imageControl)) {
        boundHostNodes.add(imageControl);
        imageControl.addEventListener("change", () => {
          if (syncingHostImage || signal.aborted) return;
          const desired = readHostImageControl(imageControl);
          const currentEnabled = Boolean(state?.inputs.find((item) => item.kind === "image")?.enabled);
          if (state && desired !== currentEnabled) {
            void saveImageFromHost(desired);
          } else {
            scheduleHostRefresh(0);
          }
        }, { signal });
      }
    }
    async function saveImageFromHost(enabled) {
      if (!state || saving || signal.aborted) return;
      saving = true;
      try {
        await ctx.invoke("input-save", [{ name: instanceName, model: state.model, kind: "image", enabled }]);
        fingerprint = "";
      } catch {
      } finally {
        saving = false;
      }
      if (!signal.aborted) await refresh();
    }
    const inputLabels = () => ({
      image: L["model.inputImage"],
      audio: L["model.inputAudio"],
      video: L["model.inputVideo"],
      file: L["model.inputFile"]
    });
    function syncStaticLabels() {
      switches.setAttribute("aria-label", L["model.inputGroupLabel"]);
      formatLabel.textContent = L["model.declaredFormats"];
      pricingHeadingEl.textContent = L["model.pricingHeading"];
      pricingUnitEl.textContent = L["model.ratesUnit"];
      if (!syncingCatalog) syncCatalogLabel.textContent = L["model.syncCatalogBtn"];
      advPricingLabel.textContent = L["model.advPricingSummary"];
      advPricingBadge.textContent = L["model.customBadge"];
      advPricingHintEl.textContent = L["model.advPricingHint"];
      saveCustomRatesBtn.textContent = L["model.saveCustomRates"];
      resetAutoBtn.textContent = L["model.resetAuto"];
      jsonLabel.textContent = L["model.advancedSummary"];
      raw.setAttribute("aria-label", L["model.advancedAria"]);
      applyJsonBtn.textContent = L["model.applyCustom"];
      if (hostAdvSummaryTextEl) hostAdvSummaryTextEl.textContent = L["conn.modelAdvancedSummary"];
      if (hostAdvCustomPillEl) hostAdvCustomPillEl.textContent = L["conn.modelAdvancedCustom"];
    }
    const report = (error) => {
      if (!signal.aborted) {
        status.textContent = error instanceof Error ? error.message : String(error);
        status.classList.add("bad");
      }
    };
    const editableInputs = [];
    function paintSettings(next) {
      if (next.localeOverlay) {
        L = pickClientLocale(ctx.language, next.localeOverlay);
        syncStaticLabels();
      }
      enhanceHostModelBlock();
      const imageSetting = next.inputs.find((item) => item.kind === "image");
      if (imageSetting?.available || imageSetting?.enabled) {
        syncHostImageToggle(Boolean(imageSetting.enabled), false);
      }
      const key = JSON.stringify(next);
      state = next;
      if (key === fingerprint) return;
      fingerprint = key;
      modelName.textContent = next.model || "\u2014";
      protoPill.textContent = next.protocol;
      if (!next.automatic) {
        pricingOriginPill.textContent = L["model.customBadge"];
        pricingOriginPill.dataset.tone = "amber";
      } else if (next.pricingOrigin === "live") {
        pricingOriginPill.textContent = L["model.originLiveBadge"];
        pricingOriginPill.dataset.tone = "mint";
      } else {
        pricingOriginPill.textContent = L["model.originSnapshotBadge"];
        pricingOriginPill.dataset.tone = "sky";
      }
      pricingOriginPill.hidden = !next.definitions.length;
      advPricingBadge.hidden = next.automatic;
      resetAutoBtn.hidden = next.automatic;
      saveCustomRatesBtn.disabled = !next.model;
      inputTypes.textContent = next.input.join(", ") || L["model.declaredEmpty"];
      const labels = inputLabels();
      switches.replaceChildren();
      for (const setting of next.inputs) {
        const item = ui.h("label", "un-opencode-switch-item");
        item.dataset.disabled = String(!setting.available);
        item.dataset.checked = String(setting.enabled);
        const toggle = ui.h("input", "un-opencode-switch-input");
        toggle.type = "checkbox";
        toggle.setAttribute("role", "switch");
        toggle.checked = setting.enabled;
        toggle.disabled = !setting.available;
        toggle.setAttribute("aria-label", labels[setting.kind]);
        const title = !setting.declared ? L["model.tipNotDeclared"] : !setting.available ? formatClientMessage(L["model.tipProtocolUnsupported"], { protocol: next.protocol }) : next.attachmentsEnabled ? L["model.tipAutoEnabled"] : L["model.tipRestoreAttachments"];
        item.title = title;
        toggle.addEventListener("change", () => {
          if (setting.kind === "image") syncHostImageToggle(toggle.checked, true);
          void saveSwitch("input-save", toggle, { kind: setting.kind });
        }, { signal });
        item.append(ui.h("span", null, labels[setting.kind]), toggle);
        switches.append(item);
      }
      mirror.replaceChildren();
      if (typeof next.mirrorGoSpend === "boolean") {
        const item = ui.h("label", "un-opencode-switch-item");
        item.dataset.checked = String(next.mirrorGoSpend);
        const toggle = ui.h("input", "un-opencode-switch-input");
        toggle.type = "checkbox";
        toggle.checked = next.mirrorGoSpend;
        toggle.setAttribute("role", "switch");
        toggle.setAttribute("aria-label", L["model.mirrorTitle"]);
        toggle.addEventListener("change", () => void saveSwitch("pricing-mirror", toggle), { signal });
        item.append(ui.h("span", null, L["model.mirrorTitle"]), toggle);
        mirror.append(item, ui.h("p", "un-opencode-desc", L["model.mirrorHint"]));
      }
      readonlyQuotes.replaceChildren();
      if (!next.model) {
        readonlyQuotes.append(ui.h("p", "un-opencode-desc", L["model.selectModelFirst"]));
      } else if (!next.definitions.length) {
        readonlyQuotes.append(ui.h("p", "un-opencode-desc", L["model.noPublishedPrice"]));
      } else {
        for (const definition of next.definitions) {
          const group = ui.h("div", "un-opencode-rate-group");
          if (next.definitions.length > 1) {
            const basisLabel = definition.basis === "equivalent" ? L["model.basisEquivalent"] : L["model.basisMarginal"];
            group.append(ui.h("div", "un-opencode-quote-basis", `${definition.currency} \xB7 ${basisLabel}`));
          }
          const quoteGrid = ui.h("div", "un-opencode-quote-grid");
          for (const rule of definition.rules) {
            const card = ui.h("div", "un-opencode-quote-card");
            const labelEl = ui.h("span", "un-opencode-quote-label", meterLabel(L, rule.meter));
            const valueEl = ui.h("strong", "un-opencode-quote-value un-opencode-tabular", formatRateUsd(L, rule.perMillion));
            card.append(labelEl, valueEl);
            quoteGrid.append(card);
          }
          group.append(quoteGrid);
          if (definition.inputBands?.length || definition.timeWindows?.length) {
            group.append(ui.h("p", "un-opencode-desc", L["model.tiersNote"]));
          }
          readonlyQuotes.append(group);
        }
      }
      editableInputs.length = 0;
      editableFields.replaceChildren();
      if (next.model) {
        const seedDefinitions = next.definitions.length ? next.definitions : [{
          models: [next.model],
          currency: "USD",
          basis: next.mirrorGoSpend !== null ? "equivalent" : "marginal",
          source: "webui",
          rules: [
            { meter: "uncachedInput", perMillion: 0 },
            { meter: "output", perMillion: 0 },
            { meter: "cachedInput", perMillion: 0 }
          ]
        }];
        for (const [defIndex, definition] of seedDefinitions.entries()) {
          const group = ui.h("div", "un-opencode-rate-group");
          const basisLabel = definition.basis === "equivalent" ? L["model.basisEquivalent"] : L["model.basisMarginal"];
          group.append(ui.section(`${definition.currency} \xB7 ${basisLabel}`));
          const grid = ui.h("div", "un-opencode-rate-grid");
          for (const rule of definition.rules) {
            const title = meterLabel(L, rule.meter);
            const input = ui.input({ type: "number", value: String(rule.perMillion) });
            input.min = "0";
            input.step = "any";
            input.classList.add("un-opencode-tabular");
            input.setAttribute("aria-label", title);
            input.addEventListener("input", () => {
              rateDirty = true;
            }, { signal });
            editableInputs.push({ defIndex, meter: rule.meter, input });
            grid.append(ui.field(title, input));
          }
          group.append(grid);
          editableFields.append(group);
        }
      }
      if (!jsonDirty) {
        raw.value = JSON.stringify(next.definitions, null, 2);
      }
    }
    async function refresh() {
      enhanceHostModelBlock();
      if (busy || saving || jsonDirty || rateDirty || signal.aborted) return;
      busy = true;
      try {
        const next = await ctx.invoke("pricing-state", [{ name: instanceName }]);
        if (jsonDirty || rateDirty || saving || signal.aborted) return;
        paintSettings(next);
        if (!autoCatalogSynced && !next.catalogFetchedAt) {
          autoCatalogSynced = true;
          void syncOfficialCatalog(false);
        }
      } catch (error) {
        report(error);
      } finally {
        busy = false;
      }
    }
    async function syncOfficialCatalog(explicit) {
      if (syncingCatalog || signal.aborted) return;
      syncingCatalog = true;
      syncCatalogBtn.disabled = true;
      syncCatalogBtn.dataset.loading = "true";
      syncCatalogBtn.setAttribute("aria-busy", "true");
      syncCatalogLabel.textContent = L["model.syncingCatalogBtn"];
      if (explicit) {
        status.textContent = "";
        status.classList.remove("bad");
      }
      try {
        const res = await ctx.invoke("refresh-catalog", [{ name: instanceName }]);
        if (signal.aborted) return;
        if (!jsonDirty && !rateDirty) {
          fingerprint = "";
          paintSettings(res.settings);
        }
        if (explicit) {
          status.textContent = formatClientMessage(L["model.syncedCatalogMsg"], {
            count: String(res.modelCount)
          });
          status.classList.remove("bad");
        }
      } catch (error) {
        if (explicit) report(error);
      } finally {
        syncingCatalog = false;
        if (!signal.aborted) {
          syncCatalogBtn.disabled = false;
          syncCatalogBtn.dataset.loading = "false";
          syncCatalogBtn.setAttribute("aria-busy", "false");
          syncCatalogLabel.textContent = L["model.syncCatalogBtn"];
        }
      }
    }
    async function saveEditableRates() {
      if (!state || !state.model || saving || signal.aborted) return;
      const baseDefs = state.definitions.length ? structuredClone(state.definitions) : [{
        models: [state.model],
        currency: "USD",
        basis: state.mirrorGoSpend !== null ? "equivalent" : "marginal",
        source: "webui",
        rules: editableInputs.map((item) => ({ meter: item.meter, perMillion: 0 }))
      }];
      const editable = baseDefs.map((def, idx) => {
        const { timeWindows: _tw, ...rest } = def;
        const nextRules = rest.rules.map((r) => {
          const found = editableInputs.find((item) => item.defIndex === idx && item.meter === r.meter);
          if (!found) return r;
          if (!found.input.checkValidity() || !found.input.value.trim()) {
            throw new Error(`Invalid rate for ${meterLabel(L, r.meter)}`);
          }
          return { ...r, perMillion: Number(found.input.value) };
        });
        return { ...rest, models: [state.model], source: "webui", rules: nextRules };
      });
      await save(editable, false);
    }
    async function saveSwitch(method, toggle, args = {}) {
      if (!state || saving || signal.aborted) {
        toggle.checked = !toggle.checked;
        return;
      }
      saving = true;
      toggle.disabled = true;
      try {
        await ctx.invoke(method, [{ ...args, name: instanceName, model: state.model, enabled: toggle.checked }]);
        if (signal.aborted) return;
        fingerprint = "";
        status.textContent = L["model.draftUpdated"];
        status.classList.remove("bad");
      } catch (error) {
        if (!signal.aborted) {
          toggle.checked = !toggle.checked;
          if (args.kind === "image") {
            syncHostImageToggle(toggle.checked, true);
          }
        }
        report(error);
      } finally {
        saving = false;
        if (!signal.aborted) toggle.disabled = false;
      }
      if (!signal.aborted) await refresh();
    }
    async function save(definitions, fromJson = false) {
      if (!state || saving || signal.aborted) return;
      saving = true;
      try {
        await ctx.invoke("pricing-save", [{ name: instanceName, model: state.model, definitions }]);
        if (signal.aborted) return;
        rateDirty = false;
        if (fromJson) jsonDirty = false;
        fingerprint = "";
        status.textContent = L["model.draftUpdated"];
        status.classList.remove("bad");
        await ctx.refresh();
      } catch (error) {
        report(error);
      } finally {
        saving = false;
      }
      if (!signal.aborted) await refresh();
    }
    async function saveRaw() {
      try {
        const value = JSON.parse(raw.value);
        if (!Array.isArray(value)) throw new Error(L["error.jsonArrayRequired"]);
        await save(value, true);
      } catch (error) {
        report(error);
      }
    }
    async function resetPrices() {
      if (!state || saving || signal.aborted) return;
      saving = true;
      try {
        await ctx.invoke("pricing-reset", [{ name: instanceName, model: state.model }]);
        if (signal.aborted) return;
        jsonDirty = false;
        rateDirty = false;
        fingerprint = "";
        status.textContent = L["model.draftUpdated"];
        status.classList.remove("bad");
        await ctx.refresh();
      } catch (error) {
        report(error);
      } finally {
        saving = false;
      }
      if (!signal.aborted) await refresh();
    }
    if (typeof window !== "undefined") {
      window.addEventListener(PANEL_SYNC_EVENT, () => {
        fingerprint = "";
        autoCatalogSynced = false;
        void refresh();
      }, { signal });
    }
    raw.addEventListener("input", () => {
      jsonDirty = true;
    }, { signal });
    ctx.guardLeave(() => jsonDirty || rateDirty ? L["model.leaveGuard"] : null);
    enhanceHostModelBlock();
    await refresh();
    if (signal.aborted) return;
    ctx.interval(() => void refresh(), 1400);
  }
};

// src/webui/allowance-panel.ts
var READ_MS = 5 * 6e4;
var LOCAL_MS = 5e3;
var TICK_MS = 1e3;
var WINDOWS = ["rolling", "weekly", "monthly"];
var WINDOW_KEY = {
  rolling: "allowance.windowRolling",
  weekly: "allowance.windowWeekly",
  monthly: "allowance.windowMonthly"
};
function usd(value) {
  return `$${value.toFixed(value < 1 ? 4 : 2)}`;
}
function duration(ms) {
  if (ms <= 0) return "0s";
  const minutes = Math.floor(ms / 6e4);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours}h ${minutes % 60}m`;
  return `${Math.floor(hours / 24)}d ${hours % 24}h`;
}
function fmtPct(value) {
  const clamped = Math.max(0, Math.min(100, value));
  return Number.isInteger(Math.round(clamped * 10) / 10) ? String(Math.round(clamped)) : clamped.toFixed(1);
}
var allowancePanel = {
  mount: async (ctx) => {
    const { ui, signal } = ctx;
    const doc = ctx.root.ownerDocument;
    let L = pickClientLocale(ctx.language);
    const name = ctx.scope.instance ?? "";
    let viewMode = ctx.memo.get("allowanceViewMode", "used") === "remaining" ? "remaining" : "used";
    const root = ui.h("div", "un-opencode-root");
    const ticket = ui.h("div", "un-opencode-ticket");
    const head = ui.h("div", "un-opencode-head");
    const headLeft = ui.h("div", "un-opencode-inline-row");
    headLeft.append(svgIcon(doc, "nori-trend", 18, "un-opencode-inline-icon"));
    const statusPill = ui.h("span", "un-opencode-pill", L["allowance.statusIdle"]);
    statusPill.dataset.tone = "slate";
    headLeft.append(statusPill);
    const viewSwitch = ui.h("div", "un-opencode-seg");
    viewSwitch.setAttribute("role", "radiogroup");
    const usedBtn = ui.h("button", "un-opencode-seg-btn", L["allowance.viewUsed"]);
    usedBtn.type = "button";
    usedBtn.setAttribute("role", "radio");
    const remBtn = ui.h("button", "un-opencode-seg-btn", L["allowance.viewRemaining"]);
    remBtn.type = "button";
    remBtn.setAttribute("role", "radio");
    const setView = (next) => {
      if (viewMode === next) return;
      viewMode = next;
      ctx.memo.set("allowanceViewMode", next);
      paint();
    };
    usedBtn.addEventListener("click", () => setView("used"), { signal });
    remBtn.addEventListener("click", () => setView("remaining"), { signal });
    viewSwitch.append(usedBtn, remBtn);
    head.append(headLeft, viewSwitch);
    const windowsGrid = ui.h("div", "un-opencode-windows-grid un-opencode-tabular");
    const cards = /* @__PURE__ */ new Map();
    for (const win of WINDOWS) {
      const card = ui.h("div", "un-opencode-window-card");
      const top = ui.h("div", "un-opencode-window-top");
      const titleEl = ui.h("span", "un-opencode-window-title", L[WINDOW_KEY[win]]);
      const pctEl = ui.h("span", "un-opencode-window-pct", "\u2014");
      top.append(titleEl, pctEl);
      const trackEl = ui.h("div", "un-opencode-meter-track");
      trackEl.setAttribute("role", "progressbar");
      trackEl.setAttribute("aria-valuemin", "0");
      trackEl.setAttribute("aria-valuemax", "100");
      trackEl.setAttribute("aria-valuenow", "0");
      const baseFill = ui.h("div", "un-opencode-meter-fill");
      const estFill = ui.h("div", "un-opencode-meter-est");
      trackEl.append(baseFill, estFill);
      const meta = ui.h("div", "un-opencode-window-meta");
      const resetEl = ui.h("span", "un-opencode-window-reset", "\u2014");
      const deltaEl = ui.h("span", "un-opencode-window-delta");
      deltaEl.hidden = true;
      meta.append(resetEl, deltaEl);
      card.append(top, trackEl, meta);
      cards.set(win, { card, titleEl, resetEl, pctEl, deltaEl, trackEl, baseFill, estFill });
      windowsGrid.append(card);
    }
    const message = ui.msgline();
    const footnote = ui.h("div", "un-opencode-allowance-meta un-opencode-tabular");
    footnote.hidden = true;
    const refreshButton = ui.button("", { size: "sm", onClick: () => void refresh() });
    refreshButton.classList.add("un-opencode-refresh-btn");
    const refreshIcon = svgIcon(doc, "nori-petal-refresh", 14, "un-opencode-refresh-icon");
    const refreshLabel = ui.h("span", null, L["allowance.refresh"]);
    refreshButton.append(refreshIcon, refreshLabel);
    const footBar = ui.h("div", "un-opencode-allowance-foot");
    const footLeft = ui.h("div", "un-opencode-allowance-foot-left");
    footLeft.append(refreshButton, message);
    footBar.append(footLeft, footnote);
    ticket.append(head, windowsGrid, footBar);
    root.append(ticket);
    ctx.root.append(root);
    let last = null;
    let advance = { rolling: null, weekly: null, monthly: null };
    let spend = {};
    let canRead = false;
    let busy = false;
    function applyOverlay(overlay) {
      if (!overlay) return;
      L = pickClientLocale(ctx.language, overlay);
      refreshLabel.textContent = L["allowance.refresh"];
      usedBtn.textContent = L["allowance.viewUsed"];
      remBtn.textContent = L["allowance.viewRemaining"];
    }
    function paint() {
      const now = Date.now();
      let anyLimited = false;
      usedBtn.dataset.active = String(viewMode === "used");
      usedBtn.setAttribute("aria-checked", String(viewMode === "used"));
      remBtn.dataset.active = String(viewMode === "remaining");
      remBtn.setAttribute("aria-checked", String(viewMode === "remaining"));
      windowsGrid.hidden = !canRead && !last;
      for (const win of WINDOWS) {
        const c = cards.get(win);
        const label = L[WINDOW_KEY[win]];
        c.titleEl.textContent = label;
        const reported = last?.usage[win];
        const extra = Math.max(0, advance[win] ?? 0);
        if (!reported) {
          c.pctEl.textContent = "\u2014";
          c.resetEl.textContent = L["allowance.statusIdle"];
          c.deltaEl.hidden = true;
          c.baseFill.style.width = "0%";
          c.estFill.style.width = "0%";
          c.estFill.style.left = "0%";
          c.trackEl.setAttribute("aria-valuenow", "0");
          c.trackEl.setAttribute("aria-label", label);
          delete c.card.dataset.tone;
          continue;
        }
        const baseUsed = Math.max(0, Math.min(100, reported.percent));
        const totalUsed = Math.max(0, Math.min(100, baseUsed + extra));
        const shownPct = viewMode === "remaining" ? Math.max(0, 100 - totalUsed) : totalUsed;
        if (reported.status === "rate-limited" || totalUsed >= 100) {
          anyLimited = true;
          c.card.dataset.tone = "sakura";
        } else if (totalUsed >= 80) {
          c.card.dataset.tone = "amber";
        } else {
          c.card.dataset.tone = "mint";
        }
        c.pctEl.textContent = formatClientMessage(
          viewMode === "remaining" ? L["allowance.remainingPct"] : L["allowance.usedPct"],
          { percent: fmtPct(shownPct) }
        );
        if (viewMode === "remaining") {
          c.baseFill.style.width = `${100 - totalUsed}%`;
          c.estFill.style.width = "0%";
        } else {
          c.baseFill.style.width = `${baseUsed}%`;
          c.estFill.style.left = `${baseUsed}%`;
          c.estFill.style.width = `${Math.max(0, totalUsed - baseUsed)}%`;
        }
        c.trackEl.setAttribute("aria-valuenow", String(Math.round(shownPct)));
        c.trackEl.setAttribute("aria-label", `${label}: ${c.pctEl.textContent}`);
        const left = Date.parse(reported.resetsAt) - now;
        c.resetEl.textContent = reported.status === "rate-limited" ? L["allowance.resetsAtLimit"] : formatClientMessage(L["allowance.resetsIn"], { duration: duration(left) });
        if (extra >= 0.05) {
          c.deltaEl.textContent = formatClientMessage(L["allowance.deltaEstimate"], { delta: extra.toFixed(1) });
          c.deltaEl.hidden = false;
        } else {
          c.deltaEl.hidden = true;
        }
      }
      if (!last) {
        statusPill.textContent = L["allowance.statusIdle"];
        statusPill.dataset.tone = "slate";
      } else if (anyLimited) {
        statusPill.textContent = L["allowance.statusLimited"];
        statusPill.dataset.tone = "sakura";
      } else {
        statusPill.textContent = L["allowance.statusReady"];
        statusPill.dataset.tone = "mint";
      }
      refreshButton.disabled = busy || !canRead;
      refreshButton.dataset.loading = String(busy);
      refreshButton.setAttribute("aria-busy", String(busy));
      refreshLabel.textContent = busy ? L["allowance.reading"] : L["allowance.refresh"];
      const total = Object.values(spend).reduce((sum, value) => sum + value, 0);
      const parts = [];
      if (total > 0) parts.push(formatClientMessage(L["allowance.localSpend"], { usd: usd(total) }));
      if (last && Object.values(advance).some((value) => value !== null && value > 0)) parts.push(L["allowance.estimated"]);
      if (last) parts.push(formatClientMessage(L["allowance.readAt"], { time: new Date(last.readAt).toLocaleTimeString() }));
      footnote.textContent = parts.join(" \xB7 ");
      footnote.hidden = parts.length === 0;
    }
    async function showState() {
      try {
        const state = await ctx.invoke("state", [{ name }]);
        if (signal.aborted) return false;
        applyOverlay(state.localeOverlay);
        canRead = state.ready;
        message.classList.remove("bad");
        message.textContent = state.ready ? "" : state.reason ?? "";
        paint();
        return state.ready;
      } catch (error) {
        if (signal.aborted) return false;
        canRead = false;
        message.textContent = String(error);
        message.classList.add("bad");
        paint();
        return false;
      }
    }
    async function refresh() {
      if (busy || signal.aborted) return;
      if (!await showState() || signal.aborted) return;
      busy = true;
      paint();
      message.textContent = L["allowance.reading"];
      message.classList.remove("bad");
      try {
        const state = await ctx.invoke("read", [{ name }]);
        if (signal.aborted) return;
        last = state;
        advance = state.advance;
        spend = state.spend;
        message.textContent = "";
        startPolling();
      } catch (error) {
        if (signal.aborted) return;
        const reason = String(error);
        const hint = reason.includes("401") ? ` ${L["allowance.unauthorized"]}` : "";
        message.textContent = `${last ? formatClientMessage(L["allowance.stale"], { reason }) : reason}${hint}`;
        message.classList.add("bad");
      } finally {
        busy = false;
        if (!signal.aborted) paint();
      }
    }
    let polling = false;
    function startPolling() {
      if (polling || signal.aborted) return;
      polling = true;
      ctx.interval(() => void pollLocal(), LOCAL_MS);
      ctx.interval(() => void refresh(), READ_MS);
      ctx.interval(paint, TICK_MS);
    }
    async function pollLocal() {
      if (busy || signal.aborted) return;
      try {
        const state = await ctx.invoke("local", [{ name }]);
        if (signal.aborted) return;
        advance = state.advance;
        spend = state.spend;
        paint();
      } catch {
      }
    }
    if (typeof window !== "undefined") {
      window.addEventListener(PANEL_SYNC_EVENT, () => {
        void showState();
      }, { signal });
    }
    await showState();
  }
};

// src/webui/client.ts
var client_default = {
  panels: {
    connection: connectionPanel,
    allowance: allowancePanel,
    "model-settings": modelPanel
  }
};
export {
  client_default as default
};
