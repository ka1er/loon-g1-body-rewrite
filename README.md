<p align="center">
  <img src="./assets/readme/hero.svg" width="100%"
       alt="loon-g1-body-rewrite：改写 one.google.com 方案页下发 SKU 的 Loon 插件，附 Safari 本机控制台、实时抓包与 TXT 导出">
</p>

# loon-g1-body-rewrite

Loon（iOS）插件：拦截并改写 `one.google.com` 方案页下发的 Google One / Gemini 商品编号（SKU），让 Apple 收银台按指定目标档位报价；附带 Safari 本机控制台，可一键切换预制模板、手动管理映射规则、查看实时抓包日志并导出 TXT / JSON。

脚本基线移植自 [Dgkncn/g1-acq-plus](https://github.com/Dgkncn/g1-acq-plus) `v9.6.0`（Shadowrocket 版），接口按 Loon 脚本 API 完整适配，核心映射引擎保持一致。

## 与旧版插件的区别

| 对比维度 | 旧版 `[Rewrite]` 插件 | 当前 Loon 脚本版 |
| --- | --- | --- |
| 生效路径 | 仅匹配 `one.google.com/ai?` | `/ai`、`/plans`、`/subscribe`、`/upsell`、`/about/plans`（含多账号 `/u/N/`） |
| 默认档位 | Ultra 三个月 `..._90p.acq`（上游标注已下架） | 默认 99% OFF Pro 5TB，可一键切土区真 Ultra 老定价 |
| 换档方式 | 修改插件文本后重新安装 | Safari 本机控制台一键切换模板，无需改动插件 |
| 调试排查 | 无抓包记录 | 实时抓包日志（最近 25 条）+ 候选 SKU 清单 + TXT / JSON 导出 |
| QUIC 处理 | 未拦截，HTTP/3 易绕过 MitM | 拦截 UDP 443 迫使回落 TCP |

> 旧版两条 `g1.ai.ultra.3months_ip_90p.acq` / `g1.20tb.3months_ip_90p.acq` 按上游记录已在 iOS 与 Google Play 端下架，本仓库不再保留为模板。

## 预制模板与实测状态

状态来自上游 `v9.6.0` 的 `2026-11-26` 真机实测记录，本仓库未复测，照搬标注：

| 状态 | 模板 | 改写映射 |
| --- | --- | --- |
| ✅ 默认启用 | `pro-1yuan` 0.05折 / $0.29 开 Pro 5TB | `g1.ios.20tb.m.v2` → `com.google.gemini.2tb.ai.m.3month_ip_99p` |
| ✅ 备选入口 | `pro-1yuan-from-2tb` | `g1.ios.2tb.ai.m` → `com.google.gemini.2tb.ai.m.3month_ip_99p` |
| ✅ 土区真 Ultra | `tr-ultra-legacy` | `g1.ios.30tb.ai.pro.m` → `g1.ios.30tb.m`；`g1.ios.20tb.m.v2` → `g1.ios.20tb.m` |
| ⚠️ 促销已停 | `pro-12months-90p` | `g1.ios.2tb.ai.m` → `g1.2tb.ai.12months_ip_90p`（弹窗回落原价 $19.99/月） |
| ❌ 已下架 | `ultra-75p` / `ultra-1m-free` | 三个月 75p、1 个月免费试用，点击报「购买交易未完成」 |
| 🕵️ 探测用 | `probe-batch-1..4` | 10 个按钮槽位写入 10 个候选编号，逐个点击测试是否能弹收银台 |

## 工作原理

<p align="center">
  <img src="./assets/readme/flow.svg" width="100%"
       alt="loon-g1-body-rewrite 工作管线：Loon 拦截 UDP 443 并 MitM 解密 one.google.com，g1-acq.js 全量采集 SKU 并仅改写方案页，与本地存储及 g1-sku-report.js 控制台双向协同">
</p>

插件声明了三段配置（位于 [`g1-body-rewrite.plugin`](./g1-body-rewrite.plugin)）：

```text
[Rule]    AND,((PROTOCOL,UDP),(DEST-PORT,443)),REJECT              # 逼 HTTP/3 回落 TCP，防止 QUIC 绕开 MitM
[Script]  http-response  ^https://one\.google\.com/                # g1-acq.js：方案页改写 + 全量抓包采集
          http-request   ^https://one\.google\.com/g1-sku-report   # g1-sku-report.js：Safari 本机控制台
[Mitm]    hostname = one.google.com
```

- **精准改写边界**：`g1-acq.js` 对所有经过 `one.google.com` 的响应执行原始 SKU 采集与调试日志记录，但只在方案页路径执行替换；非目标接口（如 `/_/OneWebUi/data/batchexecute`）只采样不改写，避免冲掉「最近一次映射执行」记录。
- **词边界与单次替换**：正则匹配严格避开转义引号 `\"` 与邻接标识符，完整 SKU 精确规则优先，其次按最长前缀匹配，单次替换不串联。
- **仅限 Google 的 QUIC 规则**：若其他 App 依赖 UDP 443，可将 `[Rule]` 改为插件内已注释的限定写法：

```text
AND,((PROTOCOL,UDP),(DEST-PORT,443),(DOMAIN-SUFFIX,google.com)),REJECT
```

## 快速安装

装前先确认三点：

- 必须开启 **Loon 总开关 + 已信任的 MitM 证书**，依赖 HTTPS 解密生效。
- 内建默认规则为 **`g1.ios.20tb.m.v2` → `com.google.gemini.2tb.ai.m.3month_ip_99p`**（0.05折 / $0.29 开 Pro 5TB），进入升级页点击 **Ultra 5x (20TB)** 触发。
- 脚本地址指向仓库 `main` 分支；若自行 Fork 修改，须先推送到 `main` 再安装，否则脚本会 404 白屏。

### 1. 导入插件

打开 **Loon → 底部「插件」→ 右上角 `+`**，粘贴插件地址：

```text
https://raw.githubusercontent.com/ka1er/loon-g1-body-rewrite/main/g1-body-rewrite.plugin
```

插件本体走 GitHub raw（Loon 拉取正常）；内部两个脚本默认走 jsDelivr（`cdn.jsdelivr.net`），避免国内拉 `raw.githubusercontent.com` 超时报「资源异常」。若 jsDelivr 默认节点也不通，可将插件内两处 `script-path` 改为：

```text
https://testingcf.jsdelivr.net/gh/ka1er/loon-g1-body-rewrite@main/g1-acq.js
https://testingcf.jsdelivr.net/gh/ka1er/loon-g1-body-rewrite@main/g1-sku-report.js
```

### 2. 开启并信任 MitM 证书

1. **Loon → 设置 → MitM** → 打开 MitM 总开关 → 生成并安装描述文件。
2. 前往 iOS **系统设置 → 通用 → 关于本机 → 证书信任设置**，开启对 Loon 证书的完全信任。
3. 回到 Loon「插件」页确认本插件处于启用状态。

### 3. 打开本机控制台

在 Safari 访问：<https://one.google.com/g1-sku-report>

- **预制映射模板**：点击卡片上的「应用模板」即写入本机配置，下一次进入方案页按新规则改写；匹配中的模板会标「当前规则一致」。
- **映射管理**：手动增/改/删规则（完整 SKU 精确匹配，或以 `.` 结尾的前缀匹配），最多保存 30 条，表单带 revision 乐观锁防止旧页面误覆盖。
- **iOS 隐藏活动链接诱捕器**：内置 8 条带 `utm_campaign` 参数的入口链接，便于触发服务端下发隐藏 SKU 并收入候选清单。
- **实时抓包日志与导出**：记录最近 25 条经过 `one.google.com` 的请求路径、RPC、正文长度、原始 SKU、改写结果与正文切片，顶部支持一键导出 `g1-debug-log.txt` / `g1-sku-report.json`。

## 排查清单

- **控制台打不开**：
  1. 确认插件已启用且 Loon 顶部总开关已打开；
  2. 确认 MitM 总开关已开、证书已在系统「证书信任设置」中勾选信任；
  3. 确认分流规则没有将 `one.google.com` 设为直连绕过；
  4. 确认插件内 `script-path` 可访问（未 404 或资源异常）。
- **控制台能开但日志为空**：从系统后台彻底划掉 Google App / Google One App 后重新进入方案页；若仍为空，检查是否有同域名的其他插件或规则抢先接管了 `one.google.com`。
- **点了 Ultra 5x 还是原价**：查看控制台「最近一次映射执行」中 `hitCount > 0` 是否成立，再核对 Apple ID 区域与档位是否匹配（如土区老定价需土区 Apple ID）。最终扣款金额一律以 Apple 收银台弹窗为准。

## 目录与测试

| 文件 | 作用 |
| --- | --- |
| [`g1-body-rewrite.plugin`](./g1-body-rewrite.plugin) | Loon 插件本体（QUIC 规则 + 脚本入口 + MitM 主机名） |
| [`g1-acq.js`](./g1-acq.js) | `http-response` 响应改写、候选 SKU 采集与调试日志记录 |
| [`g1-sku-report.js`](./g1-sku-report.js) | `http-request` 本机控制台（模板切换、规则编辑、TXT / JSON 导出） |
| [`tests/g1-loon.test.cjs`](./tests/g1-loon.test.cjs) | 模拟 Loon 运行环境的自动化测试（13 项用例） |

运行本地测试（需 Node.js）：

```bash
node --test tests/
```

## 版本与致谢

- **版本**：映射集基线为上游 `v9.6.0`；本仓库统一以 [`g1-sku-report.js`](./g1-sku-report.js) 中的 `VERSION` 为唯一版本源（当前 `v9.6.0-loon`），插件描述里的版本号指上游基线。
- **致谢**：
  - [crhywun/g1-acq](https://github.com/crhywun/g1-acq)：原始改写引擎
  - [Dgkncn/g1-acq-plus](https://github.com/Dgkncn/g1-acq-plus)：`v9.6.0` 映射集、控制台与模板体系
  - [@duwqijlk](https://github.com/duwqijlk)：`com.google.gemini.2tb.ai.m.3month_ip_99p` 实测方案（PR #8）
  - [@cehomecambodia-lang](https://github.com/cehomecambodia-lang)：Ultra 1 个月免费试用映射（PR #3）

> 上游仓库未附许可证文件，本仓库为个人自用移植；公开发布或再分发前请先与上游确认授权。项目仅供学习研究，账号与支付后果自行承担。
