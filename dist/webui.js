// src/locales/zh.json
var zh_default = {
  "config.title": "OpenCode",
  "config.description": "OpenCode \u7684\u6A21\u578B\u4F9B\u5E94\u5546\uFF1A\u9ED8\u8BA4\u8D70 Go \u8BA2\u9605\u989D\u5EA6\uFF0C\u652F\u6301 Responses\u3001Chat\u3001Messages \u4E0E Gemini\uFF0C\u5185\u7F6E\u4EF7\u76EE\u4E0E\u989D\u5EA6\u9762\u677F\u3002",
  "config.protocol": "\u534F\u8BAE",
  "config.protocolHint": "chat \u8D70 /chat/completions\uFF0C\u662F\u591A\u6570\u6A21\u578B\u7684\u539F\u751F\u8DEF\u5F84\u4E14\u5B9E\u6D4B\u6700\u5FEB\uFF1BGPT\u3001Grok\u3001Muse \u7B49 Responses \u539F\u751F\u6A21\u578B\u9009 responses\uFF1BMessages \u4E0E Gemini \u5404\u6709\u4E13\u7528\u5BB6\u65CF\u8DEF\u5F84\u3002Console \u4F1A\u6309\u4E0A\u4E0B\u6587\u9010\u6761\u628A\u6587\u672C\u6A21\u578B\u7FFB\u8BD1\u5230\u6240\u9009\u534F\u8BAE\u3002",
  "config.billing": "\u8BA1\u8D39\u8D26\u6237",
  "config.billingHint": "go \u8D70 Go \u8BA2\u9605\u989D\u5EA6\uFF0Cbalance \u8D70 Console \u4F59\u989D\u3002\u989D\u5EA6\u7A97\u53E3\u4EC5\u5BF9 Go \u8BA2\u9605\u63D0\u4F9B\u3002",
  "config.goPlan": "Go \u5957\u9910",
  "config.goPlanHint": "\u4EC5\u7528\u4E8E\u672C\u673A\u989D\u5EA6\u4F30\u7B97\uFF0C\u4E0D\u6539\u53D8\u5B9E\u9645\u6263\u8D39\u8D26\u6237\u3002",
  "config.attachments": "\u539F\u751F\u9644\u4EF6",
  "config.attachmentsHint": "auto \u6309\u6A21\u578B\u58F0\u660E\u81EA\u52A8\u53D1\u9001\uFF1Boff \u53EA\u4FDD\u7559\u9644\u4EF6\u6587\u672C\u3002\u56FE\u50CF\u5F00\u5173\u4ECD\u53EF\u5355\u72EC\u5173\u95ED\u56FE\u7247\u3002",
  "config.keys": "\u5907\u7528\u5BC6\u94A5\u53D8\u91CF\u540D",
  "config.keysHint": "\u6309\u987A\u5E8F\u7528\u5206\u53F7\u5206\u9694\uFF0C\u4F8B\u5982 CORTICO_KEY_B;CORTICO_KEY_C\u3002\u5F53\u524D\u5BC6\u94A5\u88AB\u62D2\u540E\u624D\u6362\u4E0B\u4E00\u6761\uFF1B\u7559\u7A7A\u5219\u4EC5\u4F7F\u7528\u7AEF\u70B9\u4E3B\u5BC6\u94A5\u3002\u989D\u5EA6\u8BFB\u6570\u59CB\u7EC8\u5BF9\u5E94\u5F53\u524D\u751F\u6548\u5BC6\u94A5\u3002",
  "tier.off": "\u4E0D\u601D\u8003",
  "tier.low": "\u601D\u8003 \xB7 \u5FEB",
  "tier.medium": "\u601D\u8003 \xB7 \u6807\u51C6",
  "tier.high": "\u601D\u8003 \xB7 \u6DF1\u5165",
  "error.badProtocol": "\u534F\u8BAE\u53EA\u80FD\u662F {allowed}\u3002",
  "error.badBilling": "\u8BA1\u8D39\u8D26\u6237\u53EA\u80FD\u662F {allowed}\u3002",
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
  "allowance.panelTitle": "\u8BA2\u9605\u989D\u5EA6",
  "allowance.panelDesc": "\u6BCF 5 \u5C0F\u65F6\u3001\u6BCF\u5468\u3001\u6BCF\u6708\u7684\u7528\u91CF\u4E0E\u91CD\u7F6E\u65F6\u95F4\uFF1B\u4EC5\u5BF9 Go \u8BA2\u9605\u63D0\u4F9B\u3002",
  "allowance.windowRolling": "\u6BCF 5 \u5C0F\u65F6",
  "allowance.windowWeekly": "\u6BCF\u5468",
  "allowance.windowMonthly": "\u6BCF\u6708",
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
  "allowance.notGo": "\u8BE5\u7AEF\u70B9\u6309\u91CF\u8BA1\u8D39\uFF0C\u6CA1\u6709\u989D\u5EA6\u7A97\u53E3\u3002\u82B1\u8D39\u8BF7\u67E5\u770B\u300C\u7528\u91CF\u4E0E\u6210\u672C\u300D\u9875\u3002",
  "allowance.notGateway": "\u7AEF\u70B9\u5730\u5740\u4E0D\u662F OpenCode \u7F51\u5173\uFF0C\u65E0\u6CD5\u8BFB\u53D6\u989D\u5EA6\u3002",
  "allowance.noModelPicked": "\u5148\u5728\u300C\u6A21\u578B\u4E0E\u751F\u6210\u300D\u91CC\u9009\u4E00\u4E2A\u6A21\u578B\u3002",
  "allowance.noKeyYet": "\u5148\u5728\u300C\u8FDE\u63A5\u300D\u91CC\u586B\u597D API Key \u5E76\u4FDD\u5B58\u7AEF\u70B9\uFF0C\u518D\u70B9\u300C\u7ACB\u5373\u5237\u65B0\u300D\u3002",
  "allowance.notSaved": "\u8BE5\u7AEF\u70B9\u5C1A\u672A\u4FDD\u5B58\u3002\u9762\u677F\u4EC5\u8BFB\u53D6\u5DF2\u4FDD\u5B58\u7684\u914D\u7F6E\uFF0C\u6D4F\u89C8\u5668\u91CC\u521A\u8F93\u5165\u7684\u5BC6\u94A5\u8FD8\u770B\u4E0D\u5230\u2014\u2014\u8BF7\u5148\u4FDD\u5B58\uFF0C\u518D\u70B9\u300C\u7ACB\u5373\u5237\u65B0\u300D\u3002",
  "allowance.noSecretName": "\u7AEF\u70B9\u7684\u5BC6\u94A5\u53D8\u91CF\u540D\u4E3A\u7A7A\u3002\u5728\u300C\u8FDE\u63A5\u300D\u91CC\u586B\u597D API Key\uFF0C\u4FDD\u5B58\u65F6\u4F1A\u81EA\u52A8\u751F\u6210\u53D8\u91CF\u540D\u3002",
  "allowance.noSecretValue": "\u5BC6\u94A5\u503C\u5C1A\u672A\u5199\u5165\u7AEF\u70B9\u76EE\u5F55\u3002\u586B\u597D API Key \u5E76\u4FDD\u5B58\u540E\uFF0C\u518D\u70B9\u300C\u7ACB\u5373\u5237\u65B0\u300D\u3002",
  "allowance.unauthorized": "\u989D\u5EA6\u63A5\u53E3\u62D2\u6536\u4E86\u8BE5\u5BC6\u94A5\uFF1A\u63A8\u7406\u53EF\u7528\u4E0D\u4EE3\u8868\u989D\u5EA6\u53EF\u8BFB\u3002\u8BF7\u6838\u5BF9\u5DE5\u4F5C\u533A\u662F\u5426\u6709 Go \u8BA2\u9605\uFF0C\u6216\u6539\u7528 OpenCode \u4E2D\u7684\u540C\u4E00\u5BC6\u94A5\u3002",
  "allowance.modelPrefix": "\u5F53\u524D\u6A21\u578B {model}",
  "allowance.modelContext": "\u4E0A\u4E0B\u6587 {context}",
  "allowance.modelRates": "\u6BCF\u767E\u4E07 token \u8F93\u5165 {input} / \u8F93\u51FA {output}",
  "model.panelTitle": "\u6A21\u578B\u8F93\u5165\u4E0E\u8BA1\u4EF7",
  "model.panelDesc": "\u6309\u6A21\u578B\u4E0E\u534F\u8BAE\u63A7\u5236\u56FE\u7247\u3001\u97F3\u9891\u3001\u89C6\u9891\u4E0E\u6587\u4EF6\u8F93\u5165\uFF0C\u5E76\u67E5\u770B\u6216\u8986\u76D6\u6BCF\u767E\u4E07 token \u8D39\u7387\u3002",
  "model.automaticBadge": "\u81EA\u52A8\u4EF7\u683C",
  "model.customBadge": "\u81EA\u5B9A\u4E49\u4EF7\u683C",
  "model.inputGroupLabel": "\u63A5\u53D7\u7684\u8F93\u5165\u7C7B\u578B",
  "model.inputImage": "\u56FE\u7247",
  "model.inputAudio": "\u97F3\u9891",
  "model.inputVideo": "\u89C6\u9891",
  "model.inputFile": "PDF / \u6587\u4EF6",
  "model.declaredFormats": "\u67E5\u770B\u6A21\u578B\u58F0\u660E\u7684\u683C\u5F0F",
  "model.declaredEmpty": "\u6682\u672A\u83B7\u5F97\u58F0\u660E\uFF0C\u8BF7\u5148\u70B9\u51FB\u300C\u83B7\u53D6\u6A21\u578B\u5217\u8868\u300D\u3002",
  "model.ratesHint": "\u5355\u4F4D\uFF1AUSD / \u767E\u4E07 token\u3002\u81EA\u52A8\u4EF7\u683C\u968F\u6A21\u578B\u4E0E\u8D26\u6237\u66F4\u65B0\uFF0C\u4FEE\u6539\u968F\u7AEF\u70B9\u4FDD\u5B58\u751F\u6548\u3002",
  "model.mirrorTitle": "\u540C\u6B65 Go \u6298\u7B97\u989D\u5230\u300C\u5B9E\u9645\u652F\u51FA\u300D",
  "model.mirrorHint": "\u5BF9\u65B0\u8C03\u7528\u751F\u6548\u3002\u91D1\u989D\u4ECD\u4E3A\u8BA2\u9605\u4F30\u7B97\uFF0C\u624B\u52A8\u8BBE\u7F6E\u7684\u5B9E\u9645\u652F\u51FA\u8D39\u7387\u4F18\u5148\u3002",
  "model.basisEquivalent": "\u8BA2\u9605\u989D\u5EA6\u8BA1\u4EF7",
  "model.basisMarginal": "\u4F59\u989D\u8D39\u7528\u8BA1\u4EF7",
  "model.advancedSummary": "\u5B8C\u6574\u8BA1\u4EF7\u89C4\u5219\uFF08JSON\uFF09",
  "model.advancedAria": "\u5B8C\u6574\u8BA1\u4EF7\u89C4\u5219",
  "model.applyCustom": "\u5E94\u7528\u81EA\u5B9A\u4E49\u89C4\u5219",
  "model.resetAuto": "\u6062\u590D\u81EA\u52A8\u4EF7\u683C",
  "model.draftUpdated": "\u5DF2\u66F4\u65B0\u7AEF\u70B9\u8349\u7A3F",
  "model.tiersNote": "\u542B\u4E0A\u4E0B\u6587\u9636\u68AF\u6216\u65F6\u6BB5\u89C4\u5219\uFF0C\u8BE6\u89C1\u5B8C\u6574\u8BA1\u4EF7\u89C4\u5219\u3002",
  "model.noPublishedPrice": "\u6682\u65E0\u5DF2\u77E5\u4EF7\u683C\uFF0C\u4EC5\u8BB0\u5F55\u7528\u91CF\u3002",
  "model.leaveGuard": "\u6A21\u578B\u8BBE\u7F6E\u5C1A\u672A\u5E94\u7528",
  "model.tipNotDeclared": "\u8BE5\u6A21\u578B\u672A\u58F0\u660E\u652F\u6301\u6B64\u7C7B\u8F93\u5165",
  "model.tipAudioVideoGeminiOnly": "\u5F53\u524D\u6269\u5C55\u4EC5\u901A\u8FC7\u539F\u751F Gemini \u534F\u8BAE\u53D1\u9001\u97F3\u89C6\u9891",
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
  "config.description": "The OpenCode provider: a Go subscription by default, over Responses, Chat, Messages or the Gemini API, with built-in prices and an allowance panel.",
  "config.protocol": "Protocol",
  "config.protocolHint": "chat posts to /chat/completions, the native path for most models and the fastest one measured; pick responses for Responses-native models such as GPT, Grok and Muse; Messages and Gemini have their own family paths. Console translates every text model to whichever one you pick, item by item across the whole context.",
  "config.billing": "Billed to",
  "config.billingHint": "go spends the Go subscription allowance, balance spends Console credit. Only Go has allowance windows.",
  "config.goPlan": "Go plan",
  "config.goPlanHint": "Used for local allowance estimates; does not change the account billed.",
  "config.attachments": "Attachments",
  "config.attachmentsHint": "auto follows model declarations; off keeps attachment fallback text. The image switch can still turn images off independently.",
  "config.keys": "Fallback key names",
  "config.keysHint": "Separated by semicolons, in priority order, for example CORTICO_KEY_B;CORTICO_KEY_C. The next key is used only after the current one is refused. Empty means this endpoint uses its own key alone. The allowance read always reports the active key.",
  "tier.off": "No thinking",
  "tier.low": "Thinking \xB7 fast",
  "tier.medium": "Thinking \xB7 standard",
  "tier.high": "Thinking \xB7 deeper",
  "error.badProtocol": "Protocol must be {allowed}.",
  "error.badBilling": "Billing must be {allowed}.",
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
  "allowance.panelTitle": "Subscription allowance",
  "allowance.panelDesc": "Usage and reset times for the 5-hour, weekly and monthly windows; available for Go subscriptions only.",
  "allowance.windowRolling": "Every 5 hours",
  "allowance.windowWeekly": "Weekly",
  "allowance.windowMonthly": "Monthly",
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
  "allowance.notGo": "This endpoint bills the Console balance, which has no allowance windows. Spend is on the Usage page.",
  "allowance.notGateway": "The endpoint URL is not an OpenCode gateway, so allowance cannot be read.",
  "allowance.noModelPicked": "Pick a model under Model and generation first.",
  "allowance.noKeyYet": "Fill in the API key under Connection and save the endpoint, then press Refresh now.",
  "allowance.notSaved": "This endpoint is not saved yet. The panel reads the saved configuration, so it cannot see a key that only exists in the browser \u2014 save first, then press Refresh now.",
  "allowance.noSecretName": "The endpoint has no secret variable name. Fill in the API key under Connection; saving derives the name.",
  "allowance.noSecretValue": "The key value has not been written to the endpoint directory. Fill it in and save, then press Refresh now.",
  "allowance.unauthorized": "The usage endpoint refused this key: a key that can generate is not always a key that can read allowance. Check that this workspace has a Go subscription, or use the key OpenCode itself uses.",
  "allowance.modelPrefix": "Model {model}",
  "allowance.modelContext": "{context} context",
  "allowance.modelRates": "per million tokens in {input} / out {output}",
  "model.panelTitle": "Model inputs and pricing",
  "model.panelDesc": "Manage image, audio, video and file input switches by model and protocol, and inspect or override per-million-token rates.",
  "model.automaticBadge": "Automatic prices",
  "model.customBadge": "Custom prices",
  "model.inputGroupLabel": "Accepted input types",
  "model.inputImage": "Images",
  "model.inputAudio": "Audio",
  "model.inputVideo": "Video",
  "model.inputFile": "PDF / files",
  "model.declaredFormats": "Declared formats",
  "model.declaredEmpty": "Unknown. Fetch the model list to read declarations.",
  "model.ratesHint": "USD per million tokens. Automatic rates follow this model and account. Changes are saved with the connection.",
  "model.mirrorTitle": "Show Go estimates under Actual spend",
  "model.mirrorHint": "Applies to new calls. The amount is a subscription estimate. Manual Actual spend rates take precedence.",
  "model.basisEquivalent": "Subscription allowance",
  "model.basisMarginal": "Balance cost",
  "model.advancedSummary": "Full pricing rules (JSON)",
  "model.advancedAria": "Full pricing rules",
  "model.applyCustom": "Apply custom rules",
  "model.resetAuto": "Use automatic prices",
  "model.draftUpdated": "Connection draft updated",
  "model.tiersNote": "Context tiers or time windows are included in the full rules.",
  "model.noPublishedPrice": "No published price; only usage will be recorded.",
  "model.leaveGuard": "Unapplied model setting changes",
  "model.tipNotDeclared": "Not declared by this model",
  "model.tipAudioVideoGeminiOnly": "This extension sends audio and video only through the native Gemini protocol",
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
  "config.description": "OpenCode \u7684\u6A21\u578B\u4F9B\u61C9\u5546\uFF1A\u9810\u8A2D\u8D70 Go \u8A02\u95B1\u984D\u5EA6\uFF0C\u652F\u63F4 Responses\u3001Chat\u3001Messages \u8207 Gemini\uFF0C\u5167\u5EFA\u50F9\u76EE\u8207\u984D\u5EA6\u9762\u677F\u3002",
  "config.protocol": "\u5354\u5B9A",
  "config.protocolHint": "chat \u8D70 /chat/completions\uFF0C\u662F\u591A\u6578\u6A21\u578B\u7684\u539F\u751F\u8DEF\u5F91\u4E14\u5BE6\u6E2C\u6700\u5FEB\uFF1BGPT\u3001Grok\u3001Muse \u7B49 Responses \u539F\u751F\u6A21\u578B\u9078 responses\uFF1BMessages \u8207 Gemini \u5404\u6709\u5C08\u7528\u5BB6\u65CF\u8DEF\u5F91\u3002Console \u6703\u4F9D\u4E0A\u4E0B\u6587\u9010\u689D\u628A\u6587\u5B57\u6A21\u578B\u7FFB\u8B6F\u5230\u6240\u9078\u5354\u5B9A\u3002",
  "config.billing": "\u8A08\u8CBB\u5E33\u6236",
  "config.billingHint": "go \u8D70 Go \u8A02\u95B1\u984D\u5EA6\uFF0Cbalance \u8D70 Console \u9918\u984D\u3002\u984D\u5EA6\u8996\u7A97\u50C5\u5C0D Go \u8A02\u95B1\u63D0\u4F9B\u3002",
  "config.goPlan": "Go \u65B9\u6848",
  "config.goPlanHint": "\u50C5\u7528\u65BC\u672C\u6A5F\u984D\u5EA6\u4F30\u7B97\uFF0C\u4E0D\u6539\u8B8A\u5BE6\u969B\u6263\u8CBB\u5E33\u6236\u3002",
  "config.attachments": "\u539F\u751F\u9644\u4EF6",
  "config.attachmentsHint": "auto \u4F9D\u6A21\u578B\u5BA3\u544A\u81EA\u52D5\u50B3\u9001\uFF1Boff \u50C5\u4FDD\u7559\u9644\u4EF6\u6587\u5B57\u3002\u5716\u7247\u958B\u95DC\u4ECD\u53EF\u55AE\u7368\u95DC\u9589\u5716\u7247\u3002",
  "config.keys": "\u5099\u7528\u91D1\u9470\u8B8A\u6578\u540D",
  "config.keysHint": "\u6309\u9806\u5E8F\u4EE5\u5206\u865F\u5206\u9694\uFF0C\u4F8B\u5982 CORTICO_KEY_B;CORTICO_KEY_C\u3002\u76EE\u524D\u91D1\u9470\u88AB\u62D2\u5F8C\u624D\u63DB\u4E0B\u4E00\u689D\uFF1B\u7559\u7A7A\u5247\u50C5\u4F7F\u7528\u7AEF\u9EDE\u4E3B\u91D1\u9470\u3002\u984D\u5EA6\u8B80\u6578\u59CB\u7D42\u5C0D\u61C9\u76EE\u524D\u751F\u6548\u91D1\u9470\u3002",
  "tier.off": "\u4E0D\u601D\u8003",
  "tier.low": "\u601D\u8003 \xB7 \u5FEB",
  "tier.medium": "\u601D\u8003 \xB7 \u6A19\u6E96",
  "tier.high": "\u601D\u8003 \xB7 \u6DF1\u5165",
  "error.badProtocol": "\u5354\u5B9A\u53EA\u80FD\u662F {allowed}\u3002",
  "error.badBilling": "\u8A08\u8CBB\u5E33\u6236\u53EA\u80FD\u662F {allowed}\u3002",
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
  "allowance.panelTitle": "\u8A02\u95B1\u984D\u5EA6",
  "allowance.panelDesc": "\u6BCF 5 \u5C0F\u6642\u3001\u6BCF\u9031\u3001\u6BCF\u6708\u7684\u7528\u91CF\u8207\u91CD\u7F6E\u6642\u9593\uFF1B\u50C5\u5C0D Go \u8A02\u95B1\u63D0\u4F9B\u3002",
  "allowance.windowRolling": "\u6BCF 5 \u5C0F\u6642",
  "allowance.windowWeekly": "\u6BCF\u9031",
  "allowance.windowMonthly": "\u6BCF\u6708",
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
  "allowance.notGo": "\u9019\u500B\u7AEF\u9EDE\u6309\u91CF\u8A08\u8CBB\uFF0C\u6C92\u6709\u984D\u5EA6\u8996\u7A97\u3002\u82B1\u8CBB\u8ACB\u67E5\u770B\u300C\u7528\u91CF\u8207\u6210\u672C\u300D\u9801\u3002",
  "allowance.notGateway": "\u7AEF\u9EDE\u4F4D\u5740\u4E0D\u662F OpenCode \u9598\u9053\uFF0C\u7121\u6CD5\u8B80\u53D6\u984D\u5EA6\u3002",
  "allowance.noModelPicked": "\u5148\u5728\u300C\u6A21\u578B\u8207\u751F\u6210\u300D\u88E1\u9078\u4E00\u500B\u6A21\u578B\u3002",
  "allowance.noKeyYet": "\u5148\u5728\u300C\u9023\u7DDA\u300D\u88E1\u586B\u597D API Key \u4E26\u5132\u5B58\u7AEF\u9EDE\uFF0C\u518D\u9EDE\u300C\u7ACB\u5373\u91CD\u65B0\u6574\u7406\u300D\u3002",
  "allowance.notSaved": "\u9019\u500B\u7AEF\u9EDE\u5C1A\u672A\u5132\u5B58\u3002\u9762\u677F\u50C5\u8B80\u53D6\u5DF2\u5132\u5B58\u7684\u8A2D\u5B9A\uFF0C\u700F\u89BD\u5668\u88E1\u525B\u8F38\u5165\u7684\u91D1\u9470\u9084\u770B\u4E0D\u5230\u2014\u2014\u8ACB\u5148\u5132\u5B58\uFF0C\u518D\u9EDE\u300C\u7ACB\u5373\u91CD\u65B0\u6574\u7406\u300D\u3002",
  "allowance.noSecretName": "\u7AEF\u9EDE\u7684\u91D1\u9470\u8B8A\u6578\u540D\u70BA\u7A7A\u3002\u5728\u300C\u9023\u7DDA\u300D\u88E1\u586B\u597D API Key\uFF0C\u5132\u5B58\u6642\u6703\u81EA\u52D5\u7522\u751F\u8B8A\u6578\u540D\u3002",
  "allowance.noSecretValue": "\u91D1\u9470\u503C\u5C1A\u672A\u5BEB\u5165\u7AEF\u9EDE\u76EE\u9304\u3002\u586B\u597D API Key \u4E26\u5132\u5B58\u5F8C\uFF0C\u518D\u9EDE\u300C\u7ACB\u5373\u91CD\u65B0\u6574\u7406\u300D\u3002",
  "allowance.unauthorized": "\u984D\u5EA6\u4ECB\u9762\u62D2\u6536\u4E86\u9019\u500B\u91D1\u9470\uFF1A\u63A8\u7406\u53EF\u7528\u4E0D\u7B49\u65BC\u984D\u5EA6\u53EF\u8B80\u3002\u8ACB\u6838\u5C0D\u5DE5\u4F5C\u5340\u662F\u5426\u6709 Go \u8A02\u95B1\uFF0C\u6216\u6539\u7528 OpenCode \u4E2D\u7684\u540C\u4E00\u91D1\u9470\u3002",
  "allowance.modelPrefix": "\u76EE\u524D\u6A21\u578B {model}",
  "allowance.modelContext": "\u4E0A\u4E0B\u6587 {context}",
  "allowance.modelRates": "\u6BCF\u767E\u842C token \u8F38\u5165 {input} / \u8F38\u51FA {output}",
  "model.panelTitle": "\u6A21\u578B\u8F38\u5165\u8207\u8A08\u50F9",
  "model.panelDesc": "\u4F9D\u6A21\u578B\u8207\u5354\u5B9A\u63A7\u5236\u5716\u7247\u3001\u97F3\u8A0A\u3001\u5F71\u7247\u8207\u6A94\u6848\u8F38\u5165\uFF0C\u4E26\u6AA2\u8996\u6216\u8986\u5BEB\u6BCF\u767E\u842C token \u8CBB\u7387\u3002",
  "model.automaticBadge": "\u81EA\u52D5\u50F9\u683C",
  "model.customBadge": "\u81EA\u8A02\u50F9\u683C",
  "model.inputGroupLabel": "\u63A5\u53D7\u7684\u8F38\u5165\u985E\u578B",
  "model.inputImage": "\u5716\u7247",
  "model.inputAudio": "\u97F3\u8A0A",
  "model.inputVideo": "\u5F71\u7247",
  "model.inputFile": "PDF / \u6A94\u6848",
  "model.declaredFormats": "\u6AA2\u8996\u6A21\u578B\u5BA3\u544A\u7684\u683C\u5F0F",
  "model.declaredEmpty": "\u66AB\u672A\u7372\u5F97\u5BA3\u544A\uFF0C\u8ACB\u5148\u9EDE\u64CA\u300C\u53D6\u5F97\u6A21\u578B\u5217\u8868\u300D\u3002",
  "model.ratesHint": "\u55AE\u4F4D\uFF1AUSD / \u767E\u842C token\u3002\u81EA\u52D5\u50F9\u683C\u96A8\u6A21\u578B\u8207\u5E33\u6236\u66F4\u65B0\uFF0C\u4FEE\u6539\u96A8\u7AEF\u9EDE\u5132\u5B58\u751F\u6548\u3002",
  "model.mirrorTitle": "\u540C\u6B65 Go \u6298\u7B97\u984D\u5230\u300C\u5BE6\u969B\u652F\u51FA\u300D",
  "model.mirrorHint": "\u5C0D\u65B0\u547C\u53EB\u751F\u6548\u3002\u91D1\u984D\u4ECD\u70BA\u8A02\u95B1\u4F30\u7B97\uFF0C\u624B\u52D5\u8A2D\u5B9A\u7684\u5BE6\u969B\u652F\u51FA\u8CBB\u7387\u512A\u5148\u3002",
  "model.basisEquivalent": "\u8A02\u95B1\u984D\u5EA6\u8A08\u50F9",
  "model.basisMarginal": "\u9918\u984D\u8CBB\u7528\u8A08\u50F9",
  "model.advancedSummary": "\u5B8C\u6574\u8A08\u50F9\u898F\u5247\uFF08JSON\uFF09",
  "model.advancedAria": "\u5B8C\u6574\u8A08\u50F9\u898F\u5247",
  "model.applyCustom": "\u5957\u7528\u81EA\u8A02\u898F\u5247",
  "model.resetAuto": "\u6062\u5FA9\u81EA\u52D5\u50F9\u683C",
  "model.draftUpdated": "\u5DF2\u66F4\u65B0\u7AEF\u9EDE\u8349\u7A3F",
  "model.tiersNote": "\u542B\u4E0A\u4E0B\u6587\u968E\u68AF\u6216\u6642\u6BB5\u898F\u5247\uFF0C\u8A73\u898B\u5B8C\u6574\u8A08\u50F9\u898F\u5247\u3002",
  "model.noPublishedPrice": "\u66AB\u7121\u5DF2\u77E5\u50F9\u683C\uFF0C\u50C5\u8A18\u9304\u7528\u91CF\u3002",
  "model.leaveGuard": "\u6A21\u578B\u8A2D\u5B9A\u5C1A\u672A\u5957\u7528",
  "model.tipNotDeclared": "\u8A72\u6A21\u578B\u672A\u5BA3\u544A\u652F\u63F4\u6B64\u985E\u8F38\u5165",
  "model.tipAudioVideoGeminiOnly": "\u76EE\u524D\u64F4\u5145\u50C5\u900F\u904E\u539F\u751F Gemini \u5354\u5B9A\u50B3\u9001\u97F3\u8A0A\u8207\u5F71\u7247",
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
var modelPanel = {
  mount: async (ctx) => {
    const { ui } = ctx;
    let L = pickClientLocale(ctx.language);
    const root = ui.h("div", "un-opencode-root");
    const ticket = ui.h("div", "un-opencode-ticket");
    const head = ui.h("div", "un-opencode-head");
    const modelName = ui.h("div", "un-opencode-model-name", "\u2014");
    const modePill = ui.h("span", "un-opencode-pill", L["model.automaticBadge"]);
    modePill.dataset.tone = "lavender";
    head.append(modelName, modePill);
    const switches = ui.h("div", "un-opencode-switches");
    switches.setAttribute("role", "group");
    switches.setAttribute("aria-label", L["model.inputGroupLabel"]);
    const inputTypes = ui.h("p", "un-opencode-code-list");
    const formatSummary = ui.h("summary", null, L["model.declaredFormats"]);
    const formatDetails = ui.h("details", "un-opencode-details");
    formatDetails.append(formatSummary, inputTypes);
    const divider = ui.h("hr", "un-opencode-divider");
    const info = ui.h("p", "un-opencode-desc", L["model.ratesHint"]);
    const status = ui.msgline();
    const fields = ui.h("div", "un-opencode-tabular");
    const mirror = ui.h("div", "un-opencode-mirror");
    const advancedSummary = ui.h("summary", null, L["model.advancedSummary"]);
    const advanced = ui.h("details", "un-opencode-details");
    const raw = ui.textarea({ rows: 10, cls: "mono" });
    raw.setAttribute("aria-label", L["model.advancedAria"]);
    const apply = ui.button(L["model.applyCustom"], { onClick: () => void saveRaw() });
    const reset = ui.button(L["model.resetAuto"], { onClick: () => void resetPrices() });
    const actions = ui.rowbar();
    actions.append(reset, status);
    advanced.append(advancedSummary, raw, apply);
    ticket.append(head, switches, formatDetails, divider, info, mirror, fields, actions, advanced);
    root.append(ticket);
    ctx.root.append(root);
    let state;
    let fingerprint = "";
    let busy = false;
    let saving = false;
    let jsonDirty = false;
    let rateDirty = false;
    const inputLabels = () => ({
      image: L["model.inputImage"],
      audio: L["model.inputAudio"],
      video: L["model.inputVideo"],
      file: L["model.inputFile"]
    });
    function syncStaticLabels() {
      switches.setAttribute("aria-label", L["model.inputGroupLabel"]);
      formatSummary.textContent = L["model.declaredFormats"];
      info.textContent = L["model.ratesHint"];
      advancedSummary.textContent = L["model.advancedSummary"];
      raw.setAttribute("aria-label", L["model.advancedAria"]);
      apply.textContent = L["model.applyCustom"];
      reset.textContent = L["model.resetAuto"];
    }
    const report = (error) => {
      if (!ctx.signal.aborted) {
        status.textContent = String(error);
        status.classList.add("bad");
      }
    };
    async function refresh() {
      if (busy || saving || jsonDirty || rateDirty || ctx.signal.aborted) return;
      busy = true;
      try {
        const next = await ctx.invoke("pricing-state", [{ name: ctx.scope.instance }]);
        if (jsonDirty || rateDirty || saving || ctx.signal.aborted) return;
        if (next.localeOverlay) {
          L = pickClientLocale(ctx.language, next.localeOverlay);
          syncStaticLabels();
        }
        const key = JSON.stringify(next);
        state = next;
        if (key === fingerprint) return;
        fingerprint = key;
        modelName.textContent = next.model || "\u2014";
        modePill.textContent = next.automatic ? L["model.automaticBadge"] : L["model.customBadge"];
        modePill.dataset.tone = next.automatic ? "lavender" : "amber";
        inputTypes.textContent = next.input.join(", ") || L["model.declaredEmpty"];
        const labels = inputLabels();
        switches.replaceChildren();
        for (const setting of next.inputs) {
          const item = ui.h("label", "un-opencode-switch-item");
          item.dataset.disabled = String(!setting.available);
          const toggle = ui.h("input", "un-opencode-switch-input");
          toggle.type = "checkbox";
          toggle.setAttribute("role", "switch");
          toggle.checked = setting.enabled;
          toggle.disabled = !setting.available;
          toggle.setAttribute("aria-label", labels[setting.kind]);
          const title = !setting.declared ? L["model.tipNotDeclared"] : !setting.available ? (setting.kind === "audio" || setting.kind === "video") && next.protocol !== "gemini" ? L["model.tipAudioVideoGeminiOnly"] : formatClientMessage(L["model.tipProtocolUnsupported"], { protocol: next.protocol }) : next.attachmentsEnabled ? L["model.tipAutoEnabled"] : L["model.tipRestoreAttachments"];
          item.title = title;
          toggle.addEventListener("change", () => void saveSwitch("input-save", toggle, { kind: setting.kind }), { signal: ctx.signal });
          item.append(ui.h("span", null, labels[setting.kind]), toggle);
          switches.append(item);
        }
        mirror.replaceChildren();
        if (typeof next.mirrorGoSpend === "boolean") {
          const item = ui.h("label", "un-opencode-switch-item");
          const toggle = ui.h("input", "un-opencode-switch-input");
          toggle.type = "checkbox";
          toggle.checked = next.mirrorGoSpend;
          toggle.setAttribute("role", "switch");
          toggle.setAttribute("aria-label", L["model.mirrorTitle"]);
          toggle.addEventListener("change", () => void saveSwitch("pricing-mirror", toggle), { signal: ctx.signal });
          item.append(ui.h("span", null, L["model.mirrorTitle"]), toggle);
          mirror.append(item, ui.h("p", "un-opencode-desc", L["model.mirrorHint"]));
        }
        fields.replaceChildren();
        for (const [index, definition] of next.definitions.entries()) {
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
            }, { signal: ctx.signal });
            input.addEventListener("change", () => {
              if (!state || !input.checkValidity() || !input.value.trim()) return;
              const definitions = structuredClone(state.definitions).map((value) => {
                const { timeWindows: _, ...editable } = value;
                return { ...editable, models: [state.model], source: "webui" };
              });
              definitions[index].rules.find((value) => value.meter === rule.meter).perMillion = Number(input.value);
              void save(definitions);
            }, { signal: ctx.signal });
            grid.append(ui.field(title, input));
          }
          group.append(grid);
          if (definition.inputBands?.length || definition.timeWindows?.length) {
            group.append(ui.msgline(L["model.tiersNote"]));
          }
          fields.append(group);
        }
        if (!next.definitions.length) fields.append(ui.msgline(L["model.noPublishedPrice"]));
        if (!jsonDirty) raw.value = JSON.stringify(next.definitions, null, 2);
      } catch (error) {
        report(error);
      } finally {
        busy = false;
      }
    }
    async function saveSwitch(method, toggle, args = {}) {
      if (!state || saving || ctx.signal.aborted) {
        toggle.checked = !toggle.checked;
        return;
      }
      saving = true;
      toggle.disabled = true;
      try {
        await ctx.invoke(method, [{ ...args, name: ctx.scope.instance, model: state.model, enabled: toggle.checked }]);
        if (ctx.signal.aborted) return;
        fingerprint = "";
        status.textContent = L["model.draftUpdated"];
        status.classList.remove("bad");
      } catch (error) {
        if (!ctx.signal.aborted) toggle.checked = !toggle.checked;
        report(error);
      } finally {
        saving = false;
        if (!ctx.signal.aborted) toggle.disabled = false;
      }
      if (!ctx.signal.aborted) await refresh();
    }
    async function save(definitions, fromJson = false) {
      if (!state || saving || ctx.signal.aborted) return;
      saving = true;
      try {
        await ctx.invoke("pricing-save", [{ name: ctx.scope.instance, model: state.model, definitions }]);
        if (ctx.signal.aborted) return;
        rateDirty = false;
        if (fromJson) jsonDirty = false;
        fingerprint = "";
        status.textContent = L["model.draftUpdated"];
        status.classList.remove("bad");
      } catch (error) {
        report(error);
      } finally {
        saving = false;
      }
      if (!ctx.signal.aborted) await refresh();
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
      if (!state || saving || ctx.signal.aborted) return;
      saving = true;
      try {
        await ctx.invoke("pricing-reset", [{ name: ctx.scope.instance, model: state.model }]);
        if (ctx.signal.aborted) return;
        jsonDirty = false;
        rateDirty = false;
        fingerprint = "";
        status.classList.remove("bad");
      } catch (error) {
        report(error);
      } finally {
        saving = false;
      }
      if (!ctx.signal.aborted) await refresh();
    }
    raw.addEventListener("input", () => {
      jsonDirty = true;
    }, { signal: ctx.signal });
    ctx.guardLeave(() => jsonDirty || rateDirty ? L["model.leaveGuard"] : null);
    await refresh();
    if (ctx.signal.aborted) return;
    ctx.interval(() => void refresh(), 1e3);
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
var allowancePanel = {
  mount: async (ctx) => {
    const { ui } = ctx;
    let L = pickClientLocale(ctx.language);
    const name = ctx.scope.instance ?? "";
    const root = ui.h("div", "un-opencode-root");
    const ticket = ui.h("div", "un-opencode-ticket");
    const head = ui.h("div", "un-opencode-head");
    const statusPill = ui.h("span", "un-opencode-pill", L["allowance.statusIdle"]);
    statusPill.dataset.tone = "slate";
    const modelLine = ui.h("div", "un-opencode-desc un-opencode-tabular");
    head.append(statusPill);
    const barsWrap = ui.h("div", "un-opencode-bars un-opencode-tabular");
    const bars = /* @__PURE__ */ new Map();
    for (const window of WINDOWS) {
      const bar = ui.progress({ max: 100, value: 0, label: L[WINDOW_KEY[window]] });
      bars.set(window, bar);
      barsWrap.append(bar.el);
    }
    const divider = ui.h("hr", "un-opencode-divider");
    const message = ui.msgline();
    const footnote = ui.h("div", "un-opencode-desc un-opencode-tabular");
    const refreshButton = ui.button(L["allowance.refresh"], { size: "sm", variant: "plain", onClick: () => void refresh() });
    const actionBar = ui.rowbar();
    actionBar.append(refreshButton, message);
    ticket.append(head, modelLine, barsWrap, divider, actionBar, footnote);
    root.append(ticket);
    ctx.root.append(root);
    let last = null;
    let advance = { rolling: null, weekly: null, monthly: null };
    let spend = {};
    let busy = false;
    function applyOverlay(overlay) {
      if (!overlay) return;
      L = pickClientLocale(ctx.language, overlay);
      refreshButton.textContent = L["allowance.refresh"];
    }
    function paint() {
      const now = Date.now();
      let anyLimited = false;
      for (const window of WINDOWS) {
        const bar = bars.get(window);
        const reported = last?.usage[window];
        const extra = advance[window] ?? 0;
        const percent = reported ? Math.min(100, reported.percent + extra) : 0;
        bar.setValue(percent);
        const label = L[WINDOW_KEY[window]];
        if (!reported) {
          bar.setLabel(label);
          continue;
        }
        if (reported.status === "rate-limited") anyLimited = true;
        const left = Date.parse(reported.resetsAt) - now;
        const stateText = reported.status === "rate-limited" ? L["allowance.resetsAtLimit"] : formatClientMessage(L["allowance.resetsIn"], { duration: duration(left) });
        bar.setLabel(`${label} \xB7 ${stateText}`);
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
      const total = Object.values(spend).reduce((sum, value) => sum + value, 0);
      const parts = [];
      if (total > 0) parts.push(formatClientMessage(L["allowance.localSpend"], { usd: usd(total) }));
      if (last && Object.values(advance).some((value) => value !== null && value > 0)) parts.push(L["allowance.estimated"]);
      if (last) parts.push(formatClientMessage(L["allowance.readAt"], { time: new Date(last.readAt).toLocaleTimeString() }));
      footnote.textContent = parts.join(" \xB7 ");
    }
    async function showState() {
      try {
        const state = await ctx.invoke("state", [{ name }]);
        if (ctx.signal.aborted) return false;
        applyOverlay(state.localeOverlay);
        message.classList.remove("bad");
        message.textContent = state.ready ? "" : state.reason ?? "";
        paint();
        return state.ready;
      } catch (error) {
        if (ctx.signal.aborted) return false;
        message.textContent = String(error);
        message.classList.add("bad");
        return false;
      }
    }
    async function refresh() {
      if (busy || ctx.signal.aborted) return;
      if (!await showState() || ctx.signal.aborted) return;
      busy = true;
      message.textContent = L["allowance.reading"];
      message.classList.remove("bad");
      try {
        const state = await ctx.invoke("read", [{ name }]);
        if (ctx.signal.aborted) return;
        last = state;
        advance = state.advance;
        spend = state.spend;
        message.textContent = "";
        startPolling();
      } catch (error) {
        if (ctx.signal.aborted) return;
        const reason = String(error);
        const hint = reason.includes("401") ? ` ${L["allowance.unauthorized"]}` : "";
        message.textContent = `${last ? formatClientMessage(L["allowance.stale"], { reason }) : reason}${hint}`;
        message.classList.add("bad");
      } finally {
        busy = false;
        if (!ctx.signal.aborted) paint();
      }
    }
    let polling = false;
    function startPolling() {
      if (polling || ctx.signal.aborted) return;
      polling = true;
      ctx.interval(() => void pollLocal(), LOCAL_MS);
      ctx.interval(() => void refresh(), READ_MS);
      ctx.interval(paint, TICK_MS);
    }
    async function pollLocal() {
      void paintModel();
      if (busy || ctx.signal.aborted) return;
      try {
        const state = await ctx.invoke("local", [{ name }]);
        if (ctx.signal.aborted) return;
        advance = state.advance;
        spend = state.spend;
        paint();
      } catch {
      }
    }
    async function paintModel() {
      try {
        const state = await ctx.invoke("model", [{ name }]);
        if (ctx.signal.aborted) return;
        modelLine.textContent = state.line;
      } catch {
        if (ctx.signal.aborted) return;
        modelLine.textContent = "";
      }
    }
    await paintModel();
    if (ctx.signal.aborted) return;
    await showState();
  }
};

// src/webui/client.ts
var client_default = { panels: { allowance: allowancePanel, "model-settings": modelPanel } };
export {
  client_default as default
};
