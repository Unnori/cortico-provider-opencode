# Changelog

## 0.8.0

升级三页签接入控制台（Go 订阅／按量付费／自定义）、OpenCode Console 多工作区浏览器 OAuth 登录与面板私有密钥托管，默认折叠模型高级生成参数并将计价改为官方目录只读展示（自定义覆盖收进高级设置），同时根治 Gemini 协议下 `Gemini 4 Argon` 概率无响应问题。

### 三页签连接台、多工作区 OAuth 与官方只读计价

- 新增「接入方式与认证」三页签控制台：**Go 订阅**、**按量付费** 与 **自定义**（手动 API 地址输入，原生兼容 BYOK `/inference/custom/<connection_id>` 与企业网关反代，并在自定义模式下仅保留 API Key 鉴权）；移除下方重复的宿主连接卡片，改由面板 `0o600` 私有密钥库独立托管 API Key（兼容 `.env` 多密钥轮转与一键连接测试），Go 订阅档位由服务端与响应 `billing_source` 自动识别。
- 对齐 OpenCode 官方多工作区浏览器 OAuth 协议（`/console/auth/device/code` `supports_org_scope: true` + `x-org-id` 请求头 + `/api/user` & `/api/orgs` & `/api/v2/config` 核验），解决多工作区账号 OAuth 登录后工作区核验 401 报错问题，支持令牌自动刷新、SSO 提示与云端撤权。
- 模型选择区块兼容新版宿主 DOM，默认折叠温度、最大输出与上下文窗口等高级生成参数；「模型输入与计价」面板自动同步并只读展示官方目录费率，自定义费率与完整 JSON 规则统一收纳至折叠的「高级计价设置」抽屉；集成「樱夜来信」手绘双尺寸图标子集。
- 对齐上游 `@opencode/ai` 线缆规范，放开非 Gemini 协议的音视频支持（继续严格受模型 `modalities.input` 声明与用户开关约束）：Chat Completions 支持 `input_audio`（Qwen Omni 自动采用 `data:` URL）与 `video_url`，OpenAI Responses 支持 `input_audio` 与 `input_video`（含工具回执），Anthropic Messages 支持 `video` 块（继续屏蔽协议不支持的音频），并补齐 `.mov`（`video/quicktime`）与 `.mkv`（`video/x-matroska`）魔数识别。

### Gemini 4 Argon 无响应修复

- 修复流式思考块（`thought: true`）写入 `partial.output` 后被误判为已有正文，从而跳过 1s 补试并返回空 `incomplete` 被宿主静默吞回合的问题；补试后仍无可见正文时如实抛出 `GenerationError` 交由宿主 `ResubmitPolicy` 处理。
- 修复工具回执后紧跟图文多模态用户消息拆出连续两个 `user` 回合、并行 `functionCall` 第 2 项起混入 `skip_thought_signature_validator` 污染签名、思考期未提交正文时 SSE 断流未触发传输层重试、终帧先抛错丢失同帧正文及空 `STOP` 无输出等问题；补齐 `gemini-4-neon`、`gemini-helium` 思考档位与 `LANGUAGE` 结束原因。

## 0.7.5

兼容新版宿主（v0.2.29+）模型区块将「接受图片」改为「是／否」下拉框的界面变更。

- 扩展面板样式中的宿主多模态接管规则，在「模型输入与计价」渲染统一输入开关后同时隐藏新版宿主的「是／否」下拉框与旧版宿主的拨动开关，继续由面板统一接管 `multimodal` 字段，不影响其他供应商面板。

## 0.7.4

修复 Chat Completions 协议下 `keepThinking` 历史思考回放失效，以及流式/非流式入站思考文本字段的兼容性解析问题。

### Chat 协议思考链修复

- 向 `OpenCodeChat` 透传宿主的 `keepThinking` 回调，并向 `renderMessagesWithMedia` 传递 `{ keepReasoning: spec.thinking }`，避免历史与当前轮次 `reasoning_content` 被无条件剥离。
- 新增 `roundReasoning` 轮次裁剪：关闭历史保留时，以最新非 `head` 用户消息与 `external_event_frame`（含并入前一条纯文本回复的场景）为界移除已完成轮次推理，保留 `head` 合成开头与当前活跃工具回路；关闭思考（`reasoning.effort: "none"`）时不输出 `reasoning_content`，且跨协议 `encrypted_content` 不泄漏至 Chat 请求。
- 为 `OpenCodeChat` 补齐 `OpenCodeChatAssembly` 与非流式归一化，在 `reasoning_content` 缺失时将 `reasoning`、`reasoning_text` 及 `reasoning_details` 中的 `reasoning.text` 明文归入 `reasoning_content`（忽略 `reasoning.encrypted`），修复 `hy4` 等路由流式仅下发 `delta.reasoning` 导致无法保存和回放推理的问题。

## 0.7.3

加固传输与目录缓存安全、修复面板异步竞态并解耦宿主样式、收口多语言与用户外部翻译槽位，并按 11 月 30 日后原价更新价目快照。

### 安全与稳定性

- 校验自定义服务地址时禁止公网明文 `http://` 传输密钥，仅允许本机回环与局域网使用明文 HTTP；错误正文截断前统一脱敏密钥、令牌前缀、代理凭证与邮箱 PII。
- 声明 `handlesRefusedAttachments: true` 并接管 `413` 附件回退，避免与框架外层 `AttachmentFallback` 重复重试；补齐 Gemini `input token count ... exceeds` 上下文超长识别。
- `OpenCodeGemini` 改为按 `AsyncLocalStorage` 隔离每请求路径，消除并发修改共享字段；`USER_AGENT` 直接同步 `package.json` 版本号。
- 模型目录缓存改为 `0o700`/`0o600` 原子写入，补齐在途去重、`models.dev` 5 分钟失败退避、网关 5xx/断网降级、有界全局缓存与 `mtime` 签名防高频读盘，并实现 `ProviderInstance.stop()`。

### WebUI、多语言、计费快照与发布资产

- `allowance-panel` 与 `model-panel` 全面补齐 `ctx.signal.aborted` 卸载竞态守卫，声明 `allowance` 面板只读 `getMethods`；重构为 `.un-opencode-*` 轻融合样式、拨动开关与等宽数字排版，并在面板渲染后自动隐藏当前 OpenCode 页上方重复的「接受图片」开关以统一接管 `multimodal`。
- 全部操作者文案收口至 `src/locales/{zh,en,zh-Hant}.json` 单一真源，补齐此前漏翻译的校验与面板报错，并支持 `<stateRoot>/_locales/opencode/<lang>.json` 五道护栏外部用户 AI 翻译覆写。
- 按 2026 年 11 月 30 日后恢复原价同步 `gemini-4-argon` 与 `gemini-4-carbon` 价目快照；Gemini 音频附件识别 MP3 别名并保留 Ogg Opus 与带 ID3 的 AAC。
- 升级 512×512 Provider 图标至 `assets/icon.png`，补齐市场封面截图、中英双语 README、`ASSETS_LICENSE.md`、CI 与 `.tgz` 打包校验。

## 0.7.2

修复 Gemini 对话卡顿、OpenCode Go 费用统计和并发请求中的会话与密钥轮转问题。

### Gemini 对话稳定性

- 将紧跟工具回执的用户文字合并到同一个用户轮，保留并行工具回执的顺序。
- 流式请求遇到 `MALFORMED_RESPONSE` 或 `MALFORMED_FUNCTION_CALL` 时，若模型还未输出内容，等待 1 秒补试一次。有原生附件时，本次补试移除附件并保留文字和工具回执。无原生附件时原样补试。
- 补试仍遇到同类错误时，将本轮标记为未完成。已生成内容时直接保留流式正文、丢弃未确认的工具调用。失败尝试也记录上游提供的用量和响应 ID，便于查账和排错。

### Go 计费与额度

- 在宿主设置页新建 OpenCode Go 端点时，默认将订阅折算额同步到「实际支出」。已有端点可在面板按需开启，手填的实际支出费率优先，同步只计入后续请求。
- 订阅额度面板只累计折算额，避免同步到「实际支出」后重复计入。Go 超额转余额扣费时，「实际支出」优先记录 OpenCode 报告的实际美元金额，该笔费用排除在 Go 额度估算之外。

### 会话与密钥轮转

- Chat、Responses、Anthropic Messages 和 Gemini 的传输重试沿用各自请求的 `x-opencode-session`，避免并发时串用会话标识。
- 收到 `401` 或 `403` 时，根据实际被拒的密钥决定是否轮转。并发请求收到同一把密钥的拒绝时，共用已选出的备用密钥，避免跳过可用密钥。

## 0.7.1

Bug 修复：减少历史媒体的重复输入。

- 图片、音频、视频、PDF 等原生附件只随最新一批投递发送；同批工具循环保留，下一批到来后只保留旧附件说明、引用与已有分析文字。
- 兼容用户消息与 Core 外部事件的合成工具帧；同批连续输入合并判断，合成 head 提示不切换批次，尚未给模型看的工具附件不会被提前剔除。
- 旧 blob 和内嵌媒体均在读取／解码前过滤，不计入本次大小与图片数量限制；存储历史不变，新事件或工具回执重新附带原句柄即可再次分析。
- 验证：245 项测试、Node/Web 类型检查通过；微信 → 真实 Core → 本地模拟 Gemini 验证旧媒体在下一批移除、重新上传 PDF 可恢复原生输入。

## 0.7.0

Bug 修复与模型输入、计价能力更新。

- 对照 OpenCode 与各原生 API 官方文档统一核对四协议，记录并修复 16 项兼容差异，详见 `docs/protocol-compatibility.md`。
- Gemini 工具声明改用官方 `parametersJsonSchema`，保留数字 enum／布尔／const／引用；修复工具参数 TYPE_STRING 400，不修改 World 的原始 schema 或参数类型。
- Chat 工具回执媒体移动到完整回执组之后的 user 消息；统一协议 MIME 限制、静态 GIF 与文本文档编码，文件开关覆盖明确的文本 MIME。
- 思考控制按官方型号表区分；Messages 保留签名和 redacted_thinking，Responses 默认加密回放；补齐原生工具选择、采样限制、终态失败和断流语义，以及 Gemini 推理 token 与网关 cost 保留。
- 修复 Messages／Anthropic 转换将工具回执中的图片和 PDF／文档丢弃的问题；媒体保留在原生 `tool_result.content` 中，纯文本回执保持原格式。
- Gemini 保留 Core 外部事件与工具回执中的原生附件：完整工具响应组之后附上媒体，修复类型判断为支持但请求只剩文字的问题；并行调用的响应数与顺序不变。
- 隐藏 OpenCode 端点上方重复的「接受图片」，由适配器面板中的图片开关统一控制原 `multimodal` 字段；增加只读 `input-capabilities` 面板方法，外部应用可查询实际 MIME 支持，World 继续使用 `host.modelFacts.accepts()`。
- 音视频仅允许通过显式选中的原生 Gemini 协议发送，其他协议保留图片和受支持的 PDF／文档输入；不自动切换协议。
- 修复模型计价面板未使用宿主表单样式导致输入框显示异常；在适配器面板内并排提供图片、音频、视频、PDF／文件开关，补齐旧缓存缺失的模型声明。
- 从网关模型元数据识别精确输入 MIME、上下文、费用和 Go 套餐额度；按模型自动启用附件，保留图片开关与全部附件关闭选项。
- 模型声明与协议编码共同决定图片、原生音频、视频、PDF/文件的发送；不支持、不可读或超限的内容发送前退回文本，明确媒体拒绝时仅重试一次文本请求，并按模型记住失败附件哈希。
- 模型输入与计价面板随所选模型自动显示完整费率，支持手动覆盖和恢复自动价格；覆盖缓存写入时长、音频价格、上下文阶梯、日期折扣与峰谷倍率。
- 补齐上游费用细分计量，缺失用量或时长不匹配时保持未知；加入 2026-11-17 公开模型/计价快照。
- 本次只修改适配器，未修改桌面聊天上传入口。真实推理网关待验收。
- 验证：232 项测试、Node/Web 类型检查、框架装载、自描述与构建检查通过；微信 → 真实 Core → 本地模拟 Gemini 的端到端验证通过。

## 0.6.4

Bug 修复版本。

- 图片发送前按真实字节限制为 PNG、JPEG、WebP;GIF、未知格式和无有效尺寸的图片退回文本,避免历史附件反复触发上游 400。`accepts()` 同步收紧,并记录拒绝原因。
- 图片数量按完整请求计算,修复较早的大图未按多图阈值检查、重复附件重置计数和请求间计数串扰;内嵌 data URL 图片采用同样检查。
- 模型列表、模型资料与额度查询禁止重定向,增加下载超时和流式响应体上限,额度错误中的当前密钥先脱敏再截取。
- 模型资料使用不继承原型的字典,避免 `constructor`、`__proto__` 等模型名与对象原型键冲突。
- 用户取消请求时保持失败语义,不再通过断流恢复返回正常结果。
- Messages 工具参数累积和 Gemini 签名缓存增加大小限制。
- 178 项测试通过,类型检查与框架装载检查通过;未做真实网关实测。

## 0.6.3

- 修 400 `Request is missing x-opencode-session and cannot be routed efficiently`:网关把空值当成缺失。实测同一个 chat 请求,带正常 id 返回 200,空字符串与完全不带都返回这条 400。
- `identityHeaders()` 不再透传空值:空参数改用进程内一个稳定的探测 id,所以任何路径都不会再发出空 session。对话类请求原本就一直是 uuid,这次堵住的是模型列表那条路径。
- 测试 116 → 120 条。

## 0.6.2

- 修「获取模型列表比实际可用的多很多」:列表请求只带了 Accept,没带密钥,于是网关按未鉴权处理,返回整个目录。实测同一个端点:不带密钥 86 个,带你自己的密钥 13 个。
- 列表请求现在带 Authorization,并且每次读取当前密钥,所以实例建好之后再保存密钥也会立即收窄列表。
- 顺带修正上一版的结论:网关的模型列表按账号过滤,不是固定清单。之前看到「带不带密钥都是 30 个」只在 Go 路径上碰巧相同。
- 测试 113 → 116 条。

## 0.6.1

- 修「填了按量余额的地址,拿到的还是 Go 的模型列表」。地址栏的任何路径都会被归一化到网关根,而计费选项留空时无条件用 go,于是余额地址仍然打到 /go/v1/models,列表是订阅的 30 个。
- 计费选项留空时改由地址判断:含 /go 段就是 Go,写了家族路径却没有 /go(/openai/v1、/anthropic/v1、/google/v1beta、/v1/models)就是按量余额,只有裸的 /inference 才用默认值。显式选中时以选项为准。
- 两套账户的清单不同:Go 30 个,按量余额 12 个,Opus 一类高级模型只在余额里。
- 测试 107 → 113 条。

## 0.6.0

- 修 Messages 方言从不流式:`buildResponseBody` 覆写后绕过了基类设置流标志的那一行,请求一直以非流式发出,于是框架拿到一整段 JSON 却按 SSE 解析,一个事件都收不到。表现是发送后这一轮立刻结束、没有回复。现在 `applyStreamFlags()` 在该覆写里被调用。
- 修 Messages 方言的用量全是 null:`message_start` 携带的 token 计数被丢弃,`finish()` 补终止块时也不带用量。修复后实测 4/4 次请求都记录到用量(修复前 5/29),同一条回复的耗时中位从 3580ms 降到 2506ms。
- 思考档位现在真正送达四个协议。原来只有 chat 与 responses 发送,anthropic 与 gemini 完全忽略这个设置。实测不设参数时上游仍会自行推理(chat 85 个推理 token、anthropic 141 个),所以「不思考」必须显式关闭。
- anthropic 用 `thinking: { type: disabled }` 关、`{ type: adaptive }` 配 `output_config.effort` 开:Haiku 5.5 拒绝旧的 `enabled` + `budget_tokens` 写法。
- gemini 用 `thinkingLevel`(LOW/MEDIUM/HIGH),它拒绝 `thinkingBudget`。这一系没有「不思考」档,最低是 LOW,所以 gemini 下的「不思考」是最低思考。
- 测试 100 → 107 条。

## 0.5.2

- 修 Gemini 方言的 400:上游拒绝工具 schema 里的 additionalProperties,报 Invalid JSON payload received. Unknown name additionalProperties at tools[0].function_declarations[10].parameters。
- 新增 geminiSchema():把每个工具的 parameters 收敛到 Gemini 接受的关键字集合,递归处理 properties、items、anyOf/oneOf/allOf/not;无法识别的字段丢弃而不是拒绝整个请求。
- 触发条件是工具表里有 World 带 additionalProperties(内建的 web_search 就是),位置靠后的工具会报错,所以单个简单工具测不出来。
- 测试 90 → 95 条,覆盖递归清洗、真实 web_search 字段保留、非法输入替换。

## 0.5.1

- 流在上游被切断时,已经说出来的文字不再被丢弃。框架在错误里保存了快照(GenerationError.partial),但没有任何上层代码读它:一旦吐过文字就不再重试,于是内容直接作废、整轮重来。
- respond() 现在把这种快照包成 incomplete 响应返回,reason 为 stream_interrupted,与真正的输出截断区分开。一个字都没吐就失败的仍然照常失败重试——没有内容可显示,救它等于吞掉错误。
- 起因是一次 46.2 秒中断(Chat transport ended without finish_reason):框架三个超时都远大于 46 秒,所以是上游自己关的流;重试累积起来就是用户感觉到的长时间无响应。
- 测试 85 → 90 条。这一版没有线上实测:账号额度已用尽,造不出该场景,证据是代码路径与单元测试。

## 0.5.0

- 超限图片不再让会话卡死:发往上游前按 DeepSeek 的像素限制检查图片,超限的那一张从**本次请求**里拿掉,消息与文字保留,框架改发附件的 `fallbackText`。历史里的图片同样检查,所以一次超限不会让后续每一轮都失败。
- 限制随图片数量变化:少于 15 张时长边 8192px,15 张及以上 4096px。只解析文件头(JPEG SOF / PNG IHDR / WebP VP8X),不解码像素。
- 头读不出来的图片照常发送:猜一个拒绝会丢掉上游本来接受的图。
- 实测(真实编码的 PNG,尺寸取自 Issue #653):430×15222 与 413×14602 被拦下,436×503 通过,8192 通过、8193 拦下。测试 74 → 85 条。

## 0.4.1

- 修 Messages 方言的 `Chat transport ended without finish_reason`。`message_delta` 是 Messages 流里唯一带 stop reason 与用量的事件,连接在它之前断掉时,翻译层没有终止块可交,框架就把整轮判成失败。
- `MessagesAssembly.finish()` 现在会先补一个终止块再收尾:已经吐过内容、只是没走到终止事件的一轮,变成完整回复而不是错误。一个字符都没吐就断的,仍由框架正常重试(它本来就不会走到 finish)。
- 三个新测试:内容后断流、正常终止不重复收尾、max_tokens 判为不完整。66 → 74 条。

## 0.4.0

- 一个端点可以用多把密钥:`options.keys` 按顺序列出备用密钥变量名(分号分隔)。当前密钥被账号拒绝(额度用完或限流)后才换下一条,而且**不回头**——被拒意味着那个窗口已经用完,提前切回只会再丢一次缓存。
- 轮转靠框架已有的重试:**401/403 时**由 `onAuthError` 前进一位并让框架重试一次,`429/5xx` 由框架的重试循环处理,每次尝试的 `headers()` 都重新取当前密钥。
- 只有一把密钥时不轮转:行为与 0.3.9 完全一致。
- 额度读数仍是**当前在用**那把密钥的窗口;换密钥后因为端点 `.env` 指纹变了,实例会重建,面板读到的是新密钥的额度。
- 实测:第一次用无效密钥 → `401`,框架自动重试换成有效密钥 → `200`,轮换真实生效。测试 66 → 71 条。

## 0.3.9

- 真正修掉 Gemini 的 400:0.3.8 把问题判成「历史以 model 轮收尾」,方向错了。用真实会话重放才看清:框架给每个工具结果单独一条消息,而 0.3.8 让每个 `functionResponse` 各自成轮;一个 model 轮有 2–4 个 `functionCall` 时,response 数量就对不上,网关报 `number of function response parts is equal to the number of function call parts`。
- 规则改成:同一轮的并行结果**必须合并进同一个 response 轮**(文本绝不混入),这样 3 个 call 对 3 个 response、4 对 4。
- 修法用真实历史验证:把 `session-main.jsonl` 的 189 条真实条目喂给改后的翻译器,配对错位从 14 处降到 **0 处**,同一份 body 发到网关返回 **200**。
- 测试 62 → 66 条,新增并行结果合并与「文本不混入 response 轮」两条。

## 0.3.8

- 修 Gemini 方言的 `400 Requests ending with a model turn are not supported`:Gemini 要求 `contents` 以 user 轮结尾,而框架在「一轮以助手消息收尾」或「推送事件打断」时,历史正好停在 model 轮上。
- 翻译器发现末轮是 model 时补一条极短的 user 轮(`(继续。)`),让请求重新合法;已经以 user 结尾的历史不动。悬空的 `functionCall` 也一并覆盖。
- 实测:同一段历史以 model 结尾 → 400;补一条 user 轮 → 200 且正常作答(流式同样通过,并仍返回签名)。新增 3 条测试。

## 0.3.7

- 修 Gemini 方言在带工具的第二轮直接 400:`Function call is missing a thought_signature`。Gemini 3 起要求每个 `functionCall` 回传时带上模型给它的 `thoughtSignature`,而框架的 Chat 形状历史只保留 `{ id, type, function }`,签名放不进去。
- 新增 `src/signatures.ts`:按 call id 记住签名(有上限,长对话不会无限增长),回放历史时按 id 取回。进程重启或遇到更早的历史时,用 Gemini 文档里的 `skip_thought_signature_validator` 兜底放行,而不是丢掉这一轮。
- 实测确认:同一段历史不带签名 → 400;带哨兵 → 200 且模型正常回话(流式同样通过)。新增 4 条测试覆盖存、取、兜底与上限。

## 0.3.6

- 发布物带上 MIT 许可证文件 `LICENSE`;`package.json` 补 `repository` / `homepage` / `bugs`,npm 页因此链回仓库。
- README 增加「安装」一节:包名、link 本地目录、npm 与仓库链接。
- 新增 `.gitattributes`:行尾统一 LF,二进制不参与转换。
- 代码与行为未变,这一版只为把这些元数据带进发布物。

## 0.3.5

- 默认协议从 `responses` 改成 `chat`。同一段 100k 上下文实测:chat 首字节 2.3 秒、总耗时 3.5 秒;responses 首字节 5.5 秒、总耗时 6.0 秒。Go 侧多数模型(GLM / Kimi / MiniMax / DeepSeek / Qwen-Max)都是 Chat 原生,responses 要网关逐条翻译整份上下文,上下文越长代价越大。GPT / Grok / Muse 这类 Responses 原生模型仍然可以手动切回。
- 协议选项的说明写清了怎么选,不再只是列路径。**已保存的端点不受影响**(它们各自写了 `options.protocol`),只有没显式指定协议的老端点会跟着走新的默认值。

## 0.3.4

- 首个发布版:作者云纪,描述改为简体中文,图标为 512×512 PNG(`cortico.icon`)。
- 额度面板把「读不到」的三种原因分开说:端点还没保存(`host.editing`)、密钥变量名为空、密钥值没写进端点目录。之前一律说「先填好 API Key」,而真正的原因往往是端点还是草稿——框架给面板的是浏览器里的草稿 entry,刚输入的密钥值只在浏览器里,服务端看不到。
- 预填的输出上限不会再挡住保存:上下文窗口比 8192 还小的模型改成填窗口的一半,`validateSpec` 的「上下文必须大于输出」因此不会被触发。
- 预填与面板读取都只对**已保存**的端点生效,这是面板契约的限制,不是这一版的取舍。

## 0.3.3

- 额度面板不再在打开时就发请求:新建端点还没有密钥,那时候请求只能换来 401。改为先用本地的 `state` 判断能不能读,不能读就把原因写在面板上;轮询只在**第一次手动刷新成功之后**才启动。
- 轮询间隔从 60 秒改成 5 分钟。
- 补上四个思考档位(不思考 / 快 / 标准 / 深入),effort 用网关认的 `low` / `medium` / `high`。
- 选中模型后预填 `temperature = 1`、`maxTokens = 8192`,与 OpenCode 文档里的默认一致;运营者自己填过的值不动。

## 0.3.2

- 模型块上移到连接块下面:填完密钥往下就是「获取模型列表」与模型选择,不必先翻到底部再回到顶部测试连接。
- 上下文上限的查询改成延迟读缓存:实例往往在拉列表之前就建好了,旧写法拿不到刚写进去的模型信息,于是「当前模型」一行没有上下文。
- 额度读取失败时说明密钥到底发了没有:错误信息带上 `[key sent, N chars]` 或 `[no key]`,401 时面板再补一句「推理能用不等于额度能读」。

## 0.3.1

- 空模型不再挡住模型清单:`normalize()` 把 `spec.model` 为空的 spec 丢掉,于是「获取模型列表」不必先填模型名。测试连接仍要求先选模型,因为探测请求本身要带模型名。
- 每个请求都带 `x-opencode-session`:Go 端点会拒收没有这个头的请求(400)。没有会话 id 的探测请求改用端点自己的稳定 id。
- 额度面板的密钥改为调用时现读:端点是先建实例、后保存密钥的,旧写法拿到的是空密钥,于是 401。失败信息现在带上响应正文。
- 模型清单按 models.dev(OpenCode 自己读的那份模型库)补上上下文上限、最大输出与图片支持,按端点缓存一天,端点编辑页选中模型即可自动填入。
- 额度面板新增一行「当前模型」:上下文与每百万 token 的输入/输出价,因为端点里的价目表是覆盖用、模块内置价目生效时它是空的。

## 0.3.0

- 补上 Gemini 家族:`options.protocol` 新增 `gemini`,路径 `/google/v1beta/models/<模型>:generateContent`,流式走 `:streamGenerateContent?alt=sse`。密钥同时以 `Authorization: Bearer` 与 `x-goog-api-key` 发出,两边各读自己认的那个。工具结果按 call id 找回函数名,因为 Gemini 只认名字。

## 0.2.0

- 默认走 Go 订阅:新端点的地址与 `options.billing` 都指向 Go,`balance` 在配置里切换。去掉 `auto` 与它的试错换侧,计费账户只剩 `go` / `balance`。
- 补上 Messages 方言:`options.protocol` 新增 `anthropic`,请求走 `/anthropic/v1/messages`;回程的 SSE 翻成框架已校验的 Chat 形状,工具调用与计量因此与另外两个方言同路。
- 新增「订阅额度」面板:每 5 小时 / 每周 / 每月的进度条与重置倒计时,60 秒轮询,另有「立即刷新」按钮。两次查询之间按本机消耗推进进度条,此时脚注标出「含本机消耗估算」。

## 0.1.0

- OpenCode Console 网关作为供应商:一条端点用 Responses 或 Chat Completions,Console 会把全部文本模型翻译到所选的那一套。
- 模型清单取自网关根 `/v1/models`(免鉴权);价目内置按量与 Go 两张表,含长上下文档、Go 的峰谷时段与限时折扣。
