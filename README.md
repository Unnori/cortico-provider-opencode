<p align="center">
  <img src="https://readme.sqnori.com/hero/opencode.webp" width="170" alt="cortico-provider-opencode" />
</p>

<h1 align="center">OpenCode 模型供应商 · cortico-provider-opencode</h1>

<p align="center">
  把 OpenCode Console 的四套模型协议收进同一条清清爽爽的端点——默认走 Go 订阅额度，内置实时价目表、订阅额度窗口与多模态附件护栏，让你的 Coo 稳稳对话、账目分明。
</p>

<p align="center">
  简体中文 ｜ <a href="./README_en.md">English</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://readme.sqnori.com/svg/badge?label=Cortico&amp;value=Provider%20API%20v6&amp;tone=lavender&amp;mode=dark" />
    <img src="https://readme.sqnori.com/svg/badge?label=Cortico&amp;value=Provider%20API%20v6&amp;tone=lavender&amp;mode=light" alt="Cortico Provider API v6" />
  </picture>
  <a href="https://www.npmjs.com/package/cortico-provider-opencode">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://readme.sqnori.com/svg/npm/cortico-provider-opencode?mode=dark" />
      <img src="https://readme.sqnori.com/svg/npm/cortico-provider-opencode?mode=light" alt="npm version" />
    </picture>
  </a>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://readme.sqnori.com/svg/badge?label=License&amp;value=MIT&amp;tone=sky&amp;mode=dark" />
    <img src="https://readme.sqnori.com/svg/badge?label=License&amp;value=MIT&amp;tone=sky&amp;mode=light" alt="License MIT" />
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://readme.sqnori.com/svg/badge?label=Node&amp;value=%3E%3D22&amp;tone=mint&amp;mode=dark" />
    <img src="https://readme.sqnori.com/svg/badge?label=Node&amp;value=%3E%3D22&amp;tone=mint&amp;mode=light" alt="Node >= 22" />
  </picture>
</p>

> **Cortico 分层与标签**：`kind = "provider"` · `api = 6` · Tags：无（按官方 `TAGS.md`，模型供应商自有 API Key 不计 `requires-key`，仅连接模型端点不计 `internet`）

---

<!-- UNNORI-GALLERY:START -->
<p align="center">
  <img src="https://img.sqnori.com/readme/screenshots/opencode/01-cover.webp" width="840" alt="OpenCode 宣传首图" />
</p>
<!-- UNNORI-GALLERY:END -->

## ✨ 核心能力

- **四协议统一接入**：单条端点按 `options.protocol` 自由切换 `chat`（默认）、`responses`、`anthropic`（Messages）与 `gemini`，覆盖文本、推理、工具调用与原生多模态附件。
- **Go 订阅与按量余额双轨计费**：默认走 `go` 订阅额度，也可切 `balance` 按量余额；留空时根据粘贴地址自动识别，不把余额端点误刷进订阅路径。
- **内置价目表与订阅额度面板**：随模型实时展示输入/输出/缓存写入/模态费率并支持手填覆盖；Go 端点自带 5 小时 / 每周 / 每月三个额度窗口进度条与重置倒计时，打开面板不偷跑请求。
- **最新批次原生附件与尺寸护栏**：图片、音频、视频、PDF/文档仅随最新一批投递发送，自动按真实文件头与像素尺寸校验，不篡改存储历史。
- **多密钥顺序轮转与传输加固**：支持分号配置多把备用密钥变量名按序轮转；公网地址强制 HTTPS、拒绝重定向泄密、错误正文截断前统一脱敏、目录缓存原子落盘并在 5xx/断网时优雅降级。

---

## 🚀 30 秒本地启用

### 1. 安装扩展

- **Cortico / Coopanion WebUI**：切换至 **高级模式 → 模型供应商 → 扩展市场**，搜索或输入包名 `cortico-provider-opencode`（可带版本号，如 `cortico-provider-opencode@0.7.3`），安装后重启进程生效。
- **本地源码开发**：在扩展安装页直接填入本包目录的绝对路径挂载本地目录，改完源码后重启进程生效。

### 2. 配置端点地址与计费账户

网关根为 `https://opencode.ai/inference`。地址只用来识别网关，**家族路径由 `options.protocol` 决定，计费段由 `options.billing` 决定**：

| 填写地址 | 含义（`options.billing` 留空时的自动识别结果） |
| :--- | :--- |
| `https://opencode.ai/inference/go/openai/v1` | Go 订阅（默认值） |
| `https://opencode.ai/inference/openai/v1` | Console 按量余额 |
| `https://opencode.ai/inference` | 裸网关根，默认走 Go 订阅，家族路径由协议补齐 |
| 自定义代理 / 私有网关地址 | 原样使用，不改写路径（公网地址必须为 `https://`） |

- `options.billing` 取值：`go`（Go / Go Plus / Go Teams 订阅额度，路径带 `/go`）或 `balance`（Console 余额按次计费，不带 `/go`）。
- 留空时：地址含 `/go` 判为 `go`；带家族路径（`/openai/v1`、`/anthropic/v1`、`/google/v1beta`、`/v1/models`）但无 `/go` 判为 `balance`；裸 `/inference` 默认 `go`。显式设置选项时始终以选项为准。
- 两套账户的可用模型清单不同（例如 Opus 一类高级模型仅在 `balance` 账户提供），模型列表会携带当前密钥实时拉取，并按账号权限过滤。

### 3. 拉取模型列表并保存

新建端点时无需先手填模型名——`normalize()` 会自动清理空白 `spec`，你可以直接填好 API Key 并点击「获取模型列表」。选中模型后会自动补全 OpenCode 文档默认项（`temperature = 1`、`maxTokens = 8192`，已有手填值不会被覆盖）；保存端点后即可在控制台启用。

---

## 🔌 协议选型与思考档位

> <img src="https://img.sqnori.com/stickers/Nori_idea.webp" width="58" align="left" alt="Nori 亮起小灯泡" />
> <strong>为什么默认选 <code>chat</code></strong>：在 100k 上下文实测中，<code>chat</code> 首字节 2.3 秒、总耗时 3.5 秒；<code>responses</code> 首字节 5.5 秒、总耗时 6.0 秒。Go 侧多数模型原路走 Chat Completions，免去网关逐条翻译上下文的额外开销。<br clear="left" />

| `options.protocol` | 请求路径 | 特点与适配细节 |
| :--- | :--- | :--- |
| `chat`（默认） | `POST <baseUrl>/chat/completions` | 多数 Go 模型的原生路径，首字延迟最低；工具回执媒体自动放到完整回执组之后的 user 消息。 |
| `responses` | `POST <baseUrl>/responses` | 按 Responses 契约发包并回放同源加密思考块，不伪造思考文本；保留多模态工具输出。 |
| `anthropic` | `POST <baseUrl>/messages` | Messages SSE 翻译为框架校验的 Chat 形状，保留签名思考块与 `redacted_thinking`，工具回执支持原生图片/PDF 内容块。 |
| `gemini` | `POST <baseUrl>/models/<模型>:streamGenerateContent?alt=sse` | 使用 `Authorization: Bearer` 鉴权与 `parametersJsonSchema` 工具声明；末轮为 model 时自动补极短 user 轮 `(继续。)`；按 call id 缓存 `thoughtSignature`（进程重启或缺失时以官方 `skip_thought_signature_validator` 兜底）；每请求路径通过 `AsyncLocalStorage` 隔离，并发零串扰。 |

- **思考档位**：端点页提供 `不思考` / `思考 · 快 (low)` / `思考 · 标准 (medium)` / `思考 · 深入 (high)` 四档，按官方型号表映射到对应协议参数（详见 [协议核对清单](./docs/protocol-compatibility.md)）。未知型号不强套私有原生思考参数。

---

## 🖼️ 模型输入与原生附件

「获取模型列表」读取网关 `modalities.input`、上下文与 `cost` 声明（缺失字段从 `models.dev` 对应账户段补充，内置 2026-11-17 公开快照兜底）。选定模型后按声明自动发送附件；「模型输入与计价」面板并排提供**图片、音频、视频、PDF / 文件**四个拨动开关，其中图片开关直接接管并写入宿主 `multimodal` 字段（面板渲染后仅在当前 OpenCode 连接页自动隐藏上方「模型与生成」中重复的「接受图片」入口，其他模型供应商不受影响），其余分别对应 `options.inputAudio`、`options.inputVideo`、`options.inputFiles`，全部关闭可设 `options.attachments: "off"`。

| 协议 | 图片 | 文档 | 音频 | 视频 | 编码格式与说明 |
| :--- | :---: | :---: | :---: | :---: | :--- |
| `chat` | ✅ | ✅ | ❌ | ❌ | 图片走 `image_url`，PDF 走 `file`；音视频限定为原生 `gemini` |
| `responses` | ✅ | ✅ | ❌ | ❌ | 图片走 `input_image`，受支持的 PDF / 文本与办公文档走 `input_file` |
| `anthropic` | ✅ | ✅ | ❌ | ❌ | 图片走 `image`，PDF / `text/plain` 走 `document`；工具回执内保留原生内容块 |
| `gemini` | ✅ | ✅ | ✅ | ✅ | 模型声明支持的图片、原生音频（保留源字节，识别 MP3 别名 / Ogg Opus / 带 ID3 的 AAC）、视频与 PDF 均走 `inlineData` |

- **最新批次发送窗口（`0.7.1+`）**：原生附件仅随最新一批投递及其工具循环发送；下一批用户消息或 Core 外部事件到达后，旧附件只保留说明文字、引用与既有回答，不再重复传输原始字节，也不改写存储历史。追问原文件细节时，由你重新上传或由 World/工具重新附带原 blob 句柄即可。
- **字节与尺寸护栏**：按真实文件头校验（不轻信扩展名/MIME），单附件上限 **20 MiB**，单请求媒体合计上限 **40 MiB**；图片长边上限为少于 15 张 **8192 px**、15 张及以上 **4096 px**（仅解析 PNG/JPEG/WebP 文件头，不解码像素）。
- **优雅降级**：不支持、超限或不可读的附件在发送前降级为文本并记录原因；上游明确拒收媒体（`400`/`413`/`415`/`422`，排除上下文超长）且尚未产出内容时，去掉本次媒体重试一次并按模型记忆失败附件哈希。
- **运行时能力查询**：
  - World 扩展统一调用框架 `host.modelFacts.accepts(mime)` 实时查询，不要只看静态 `describe.input`；
  - 外部应用可通过面板公开只读 `GET` 接口查询（沿用部署 WebUI 鉴权，单次最多 128 个 MIME）：
    ```js
    const args = [{ name: '你的端点名', mimes: ['image/png', 'audio/wav', 'video/mp4', 'application/pdf'] }];
    const url = `/api/webui/providers/llm%3Aopencode/panels/model-settings/input-capabilities?args=${encodeURIComponent(JSON.stringify(args))}`;
    const capabilities = await fetch(url).then((r) => r.json());
    ```

---

## 💰 价目与订阅额度面板

> <img src="https://img.sqnori.com/stickers/Nori_peek.webp" width="58" align="left" alt="Nori 扶墙探头观察" />
> <strong>安静看数不偷跑</strong>：打开订阅额度面板不会在后台擅自发网；先经本地只读 <code>state</code> 核对地址与已保存密钥，点击「立即刷新」成功读取官方额度后才开启每 5 分钟轮询，两次刷新之间由本机消耗账本平滑推进进度条。<br clear="left" />

端点编辑页的段落按 **连接 → 模型与生成 → 订阅额度 → 模型输入与计价 → 协议** 顺序排列：

- **自动计价与手填覆盖**：优先采用网关实时 `cost` 声明，其次内置 2026-11-17 快照与官方价表，覆盖未缓存输入、输出（含推理）、缓存读取、不同时长缓存写入及音视频模态费率，完整 JSON 保留上下文阶梯与峰谷时段规则；未声明费率保持留空而不猜为免费。点「恢复自动价格」可清除当前模型与通配覆盖，其他模型专用覆盖不受影响。
- **Go 折算与余额分离**：`balance` 计入 `marginal`（实际余额支出），`go` 计入 `equivalent`（订阅折算额）。新建 Go 端点默认开启「同步 Go 折算额到『实际支出』」（`options.mirrorGoSpend`），手填实际支出费率优先；当网关明确回报某次请求已由 Console 余额扣费（如 Go 超额转余额）时，「实际支出」直接记录网关美元金额，且不重复计入 Go 额度估算。
- **订阅额度面板（仅 Go）**：展示每 5 小时、每周、每月三个窗口的进度条与重置倒计时，数据源为 [OpenCode Go 官方额度接口](https://opencode.ai/docs/console/go/#usage)；两次查询之间按本机账本消耗估算推进（5 小时占月额度 20%、每周 50%、每月 100%），脚注标明「含本机消耗估算」，下一次网关读数到达即覆盖校正。

---

## 🛡️ 多密钥轮转与安全隐私边界

> <img src="https://img.sqnori.com/stickers/Nori_plead.webp" width="58" align="left" alt="Nori 拜托提醒" />
> <strong>安全提醒</strong>：公网地址禁止使用明文 <code>http://</code>（仅放行本机回环与 RFC1918 局域网地址）；模型列表、模型资料与额度查询全部拒绝 HTTP 重定向并设 20 秒超时与流式字节封顶；错误正文在截断前会先脱敏密钥、<code>Bearer</code>/<code>sk-</code>/<code>AIza</code> 令牌前缀、代理凭证与邮箱。<br clear="left" />

- **多把密钥顺序轮转**：在 `options.keys` 中以分号列出备用密钥环境变量名（例如 `CORTICO_KEY_B;CORTICO_KEY_C`），密钥值仍存放在部署 `.env` 或进程环境中，不进 `config.json`。仅在当前密钥收到 `401/403` 时前进到下一把可用密钥，并发请求遇同一把旧密钥被拒时共享新密钥而不跳号；进程内不自动回退旧密钥以免反复打穿 Prompt 缓存。
- **本地存储与权限**：仅在端点目录 `<部署根>/providers/<端点名>/models.json` 写入模型声明缓存（目录 `0o700`、临时文件 `wx` + `0o600` 原子替换），不写入聊天记录或密钥，不接触任何 World 或 Persona 数据。

---

## 🧩 Cortico 契约、Tags 与 Philosophy 对齐

1. **四层边界与自描述契约**：严格作为 `kind = "provider"`（API v6）扩展运行，随包附带与代码同步校验的 [describe.json](./describe.json)。不预设默认模型名，不触碰 Persona、Memory 或任何 World 配置与数据；在 `create()` 声明 `handlesRefusedAttachments: true` 与 `stop()`，与框架 `ProviderRegistry` 清晰划分职责。
2. **Cortico Tags 留空说明**：`cortico.tags` 为 `[]`。对照官方 `TAGS.md` 词表：模型供应商自身 API Key 不属于 `requires-key`，仅访问所配置的模型端点与公开元数据不属于 `internet`，且本扩展调用的是 OpenCode Console/Go 文档化公开接口，不属于 `unofficial-api`。
3. **Philosophy 三原则真实落点**：
   - **面向未来设计**：不锁死任何模型 ID，目录外的新模型可直接手填使用；未知型号不套用猜测的原生思考参数；流式断流后的半文保留（`src/salvage.ts`）显式隔离为 `fallback`（且严禁抢救已被用户取消的请求）。
   - **最小先验干预**：附件能力以模型实时声明与协议编码能力的交集为准；仅在真实超限、不支持或格式损坏的硬边界降级为文本并留客观说明，不静默修改历史上下文。
   - **诚实的认知论**：上游未报告的计量项或费率一律记为未知而不填 `0`；目录查询仅在 5xx 或断网时降级到缓存/静态快照，对 `401/403` 鉴权拒收、重定向、超时与响应超限如实报错。

---

<details>
<summary>📋 折叠参考：完整配置项、外部用户 AI 翻译槽位、排错表、源码清单与本地验证</summary>

### 端点选项（`providers.<端点名>.options`）

| 选项键 | 可选值 / 格式 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `protocol` | `chat` / `responses` / `anthropic` / `gemini` | `chat` | 与网关通信的协议族 |
| `billing` | `go` / `balance` | 按地址识别，裸根默认 `go` | 计费账户（订阅额度 vs Console 余额） |
| `goPlan` | `go` / `go-plus` / `go-teams` | `go` | 仅调整本机额度估算的月度限额，不改变实际扣费账户 |
| `attachments` | `auto` / `off` | `auto` | 原生附件总开关，`off` 时全部附件仅发文本 |
| `inputAudio` / `inputVideo` / `inputFiles` | `boolean` | 省略为自动 | 在面板中独立关闭音频、视频或 PDF/文件输入（图片共用宿主 `multimodal`） |
| `mirrorGoSpend` | `boolean` | 新建 Go 端点默认 `true` | 将 Go 订阅折算额同步计入「实际支出」，手动实际支出费率优先 |
| `keys` | 分号分隔的环境变量名 | 空 | 按顺序在 `401/403` 后轮转的备用密钥变量名 |

### 多语言与外部用户 AI 翻译槽位

WebUI 界面内置简体中文（`zh` 主源）、英文（`en`）与繁体中文（`zh-Hant`），其余语种经 Cortico 官方 `pick()` 回退。若需要其他语种（如 `ja`、`ko`、`fr` 等），可将翻译后的平铺 JSON（参考包内只读 `src/locales/zh.json` 与 `src/locales/en.json`）放入 npm 包外持久目录：

```text
<部署根>/providers/_locales/opencode/<lang>.json
```

运行时自动经过 5 道安全护栏（标准语种白名单、256 KiB 上限与坏 JSON 容错、键白名单防原型污染、空槽位 `""` 跳过、`{var}` 占位符一致性逐键校验）热加载，扩展升级永不覆盖。

### 常见排错

| 现象 | 原因与处理 |
| :--- | :--- |
| `OpenCode usage: HTTP 401` | 报错中的 `[key sent via bearer, N chars]` / `[no key]` 会标明密钥是否发出；推理可用不代表额度可读，请核对工作区是否开通 Go 订阅或改用同一密钥。模块会自动补试 `x-api-key` 并记住有效头。 |
| `400 Model is unavailable` | 所选模型不在当前计费账户清单中（如把仅限 `balance` 的模型发到了 `go` 端点）。切换 `options.billing` 或换用该账户可用模型。 |
| 音视频开关置灰 | 音视频仅在显式选择 `options.protocol: gemini` 且模型声明支持时开放，扩展不会擅自切换协议。 |
| 找不到额度面板 | Provider 面板作为端点编辑页段落展示，需在 Cortico / Coopanion WebUI 中切换到**高级模式**查看。 |

### 已知限制

- 免费档模型仅允许 OpenCode 官方客户端调用，第三方客户端即使携带密钥也可能收到 `403`；付费与 Go 模型不受影响。
- Go 额度接口暂时失败时，面板保留上次成功数据并附失败说明。
- 仅当上游返回且能匹配报价项的用量细分才计算金额，缺失或缓存时长不匹配时保持未知。
- 扩展本身不修改桌面端聊天文件选择器；外部入口需先把文件作为 blob 或 data URL 提交给框架。

### 源码结构一览

| 路径 | 职责 |
| :--- | :--- |
| `src/index.ts` | `ProviderModule` 定义、配置组、规范化、校验、计价、`accepts`、`contextOverflow` 与实例工厂 |
| `src/options.ts` / `src/address.ts` | 端点选项解析、网关根识别与计费路径推导 |
| `src/native.ts` / `src/anthropic.ts` / `src/gemini.ts` | Responses、Chat、Messages、Gemini 四协议客户端、流式翻译与本机消耗账本 |
| `src/protocol-contract.ts` / `src/signatures.ts` / `src/salvage.ts` | 型号思考参数表、Gemini `thoughtSignature` 有界缓存与断流半文 `fallback` 抢救 |
| `src/attachments.ts` / `src/attachment-window.ts` / `src/images.ts` | 最新批次附件窗口、真实文件头校验、图片像素限制与文本降级 |
| `src/catalog.ts` / `src/model-metadata.ts` / `src/pricing.ts` / `src/meters.ts` | 三层模型目录缓存（去重/退避/降级）、条件费率求值、官方价目与网关细分计量 |
| `src/http.ts` / `src/identity.ts` / `src/rotation.ts` / `src/usage.ts` | 公网明文 HTTP 拦截、流式字节封顶、截断前脱敏、`x-opencode-session`、多密钥轮转与 Go 额度读取 |
| `src/locales/` & `src/strings.ts` | 单一真源平铺多语言 JSON 与五道护栏外部翻译加载器 |
| `src/webui/` & `dist/webui.{js,css}` | 宿主页签轻融合面板（订阅额度 + 模型输入与计价）与预构建浏览器产物 |
| `scripts/` & `docs/protocol-compatibility.md` | 确定性 WebUI 构建脚本、真实 `.tgz` 发布校验脚本与四协议核对清单 |

### 本地验证命令

```bash
# 1. 类型检查（Node + Web）+ 全量单测 + WebUI 构建
pnpm run verify

# 2. 真实 .tgz 发布包验收
npm pack --ignore-scripts
node scripts/check-release-package.mjs cortico-provider-opencode-*.tgz

# 3. Cortico 框架自描述与装载检查（在 Cortico 仓库根目录执行）
pnpm describe:extension <本扩展目录>
pnpm check:extension <本扩展目录>
```

</details>

<!-- 1. 明暗自适应四角星渐隐分割线 -->
<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://readme.sqnori.com/svg/divider?mode=dark" />
    <img src="https://readme.sqnori.com/svg/divider?mode=light" alt="divider" width="100%" />
  </picture>
</p>

<!-- 2. 云纪的 Cortico 扩展家族（Unnori Suite） -->
<details>
<summary>✨ 云纪的 Cortico 扩展家族（Unnori Suite）</summary>

<!-- UNNORI-SUITE:START -->
| 分类 | 扩展 | 扩展市场包名 | 简介 | 链接 |
| :--- | :--- | :--- | :--- | :---: |
| 陪伴 | 漂流瓶 (Bottle) | `cortico-world-bottle` | 和桌宠一起写信、捞信、回信与留小纸条的海边信箱 | [GitHub](https://github.com/Unnori/cortico-world-bottle-client) / [npm](https://www.npmjs.com/package/cortico-world-bottle) |
| 游戏 | 跳舞的线 (Dancing Line) | `cortico-world-dancingline` | 可逆 Steam 注入与双语立绘气泡陪玩伴侣 | [GitHub](https://github.com/Unnori/cortico-world-dancingline) / [npm](https://www.npmjs.com/package/cortico-world-dancingline) |
| 游戏 | Steam 伴侣 | `cortico-world-steam` | Steam 状态感知、战绩汇报与游戏陪伴工具集 | [GitHub](https://github.com/Unnori/cortico-world-steam) / [npm](https://www.npmjs.com/package/cortico-world-steam) |
| 游戏 | PEAK 爬山伴侣 | `cortico-world-peak` | 深入 PEAK 游戏内协助攀爬与救援的桌宠 Mod（开发中） | 开发中 |
| 通讯 | 微信 ClawBot | `cortico-world-wechat-claw` | 微信桌面端消息观察与对话桥接 | [GitHub](https://github.com/Unnori/cortico-world-wechat-claw) / [npm](https://www.npmjs.com/package/cortico-world-wechat-claw) |
| 通讯 | 企业微信 WeCom | `cortico-world-wecom` | 企业微信应用双向消息与客服通道 | [GitHub](https://github.com/Unnori/cortico-world-wecom) / [npm](https://www.npmjs.com/package/cortico-world-wecom) |
| 工具 | Office 办公 | `cortico-world-office` | 文档与应用协作陪伴边界扩展 | [GitHub](https://github.com/Unnori/cortico-world-office) / [npm](https://www.npmjs.com/package/cortico-world-office) |
| 工具 | OpenCode Quota | `cortico-world-opencode-quota` | 用量与配额状态诊断面板 | [GitHub](https://github.com/Unnori/cortico-world-opencode-quota) / [npm](https://www.npmjs.com/package/cortico-world-opencode-quota) |
| 模型 | Gemini Gateway | `cortico-provider-gemini-gateway` | 多姿势接入 Gemini 能力的轻量网关端点 | [GitHub](https://github.com/Unnori/cortico-provider-gemini-gateway) / [npm](https://www.npmjs.com/package/cortico-provider-gemini-gateway) |
| 模型 | **OpenCode Provider** | `cortico-provider-opencode` | 面向 OpenCode 协议兼容的模型接入端 | **[已在此处]** |
<!-- UNNORI-SUITE:END -->

</details>

<!-- 3. 专属动态小纸条卡片 -->
<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://readme.sqnori.com/note/@opencode?mode=dark" />
    <img src="https://readme.sqnori.com/note/@opencode?mode=light" alt="Cat Note" />
  </picture>
</p>

<!-- 4. 自制 OC 举牌计数器 -->
<p align="center">
  <img src="https://counter.sqnori.com/@Unnori.cortico-provider-opencode?length=5&amp;height=112&amp;gap=2&amp;hd=1" alt="Visits" />
</p>

<!-- 5. 折叠微信赞赏区 -->
<details>
<summary>☕ 请猫猫喝杯奶茶（微信赞赏与留言）</summary>

<p align="center">
  <em>“有钱的捧个钱场，没钱的捧个人场～啥都不捧也可以～祝身体倍儿棒！”</em><br/>
  微信扫码赞赏时<strong>可以选择匿名</strong>，也欢迎顺手<strong>留下一句话</strong>（打个招呼或点播想看的扩展都行～）
</p>

<p align="center">
  <img src="https://img.sqnori.com/2026/11/d2f19471e015c047bdeaf020ac6a3ea8.jpg" width="210" alt="米诺Minus 的微信赞赏码" />
  &nbsp;&nbsp;&nbsp;&nbsp;
  <img src="https://img.sqnori.com/stickers/Nori_love.webp" width="196" alt="云纪递爱心表情包（画师：米画师 @十一飒）" />
</p>

<p align="center">
  <sub>
    右侧表情包画师：米画师 <a href="https://www.mihuashi.com/profiles/368212">@十一飒</a> ｜ 约稿人：@云纪<br/>
    允许日常聊天用作表情包，<strong>严禁 AI 生图/训练投喂、冒作个人 OC 或任何商业用途</strong>，完整条款见 <a href="https://img.sqnori.com/stickers/LICENSE">stickers/LICENSE</a> 与 <a href="./ASSETS_LICENSE.md">ASSETS_LICENSE.md</a>。
  </sub>
</p>

</details>

<!-- 6. 轻量撒花感谢语 + 三 OC 联名署名章 + 分层版权一行说明 -->
<p align="center">
  <img src="https://img.sqnori.com/stickers/Nori_sparkle.webp" width="56" align="middle" alt="Nori 抱爱心撒花" />
  &nbsp;如果这个小扩展正好帮到你，欢迎点颗 Star 或在赞赏栏留句话，三只小家伙都会超开心～
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://readme.sqnori.com/svg/crest?mode=dark" />
    <img src="https://readme.sqnori.com/svg/crest?mode=light" alt="Made with love by 云纪 & 云洄 & Gemini" />
  </picture>
</p>

<p align="center">
  <sub>
    云纪表情包（<code>Nori_*.webp</code>）画师：米画师 <a href="https://www.mihuashi.com/profiles/368212">@十一飒</a>（约稿人 @云纪，见 <a href="https://img.sqnori.com/stickers/LICENSE">stickers/LICENSE</a>）；其余装饰配图均为 AI 辅助生成（含二创改造形象），详见 <a href="./ASSETS_LICENSE.md">ASSETS_LICENSE.md</a>。
  </sub>
</p>
