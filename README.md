# loon-g1-body-rewrite

Loon 插件：改写 `one.google.com` 方案页下发的 Google One / Gemini 商品编号（SKU），让 Apple 收银台按另一个档位报价；附带本机控制台，可在 Safari 里切模板、看抓包日志、导出 TXT。

脚本基线移植自 [Dgkncn/g1-acq-plus](https://github.com/Dgkncn/g1-acq-plus) `v9.6.0`（Shadowrocket 版），接口按 Loon 的脚本 API 适配。

## 装之前先看这三点

- 只有 **Loon + MitM 证书已信任** 时才生效，跟 Shadowrocket 一样依赖 HTTPS 解密。
- 内建默认档是 **`g1.ios.20tb.m.v2` → `com.google.gemini.2tb.ai.m.3month_ip_99p`**（0.05折 / $0.29 开 Pro 5TB），进升级页点 **Ultra 5x (20TB)** 触发。
- 写脚本用的是本仓库 `main` 分支的 raw 地址，**代码没推上去之前装上去会白屏**（脚本 404）。

## 安装

1. Loon → 底部「插件」→ 右上角 `+` → 粘贴：

   ```text
   https://cdn.jsdelivr.net/gh/ka1er/loon-g1-body-rewrite@main/g1-body-rewrite.plugin
   ```

   `raw.githubusercontent.com` 能通的话也可以直接用 `https://raw.githubusercontent.com/ka1er/loon-g1-body-rewrite/main/g1-body-rewrite.plugin`。

2. 开 MitM：Loon →「设置」→「MitM」→ 打开 MitM 开关 → 生成并安装证书 → 到 **系统设置 → 通用 → 关于本机 → 证书信任设置** 里把 Loon 证书打开。
3. 「插件」页确认本插件为启用状态。
4. Safari 打开控制台：<https://one.google.com/g1-sku-report>

插件里的两个脚本已经默认走 jsDelivr（`cdn.jsdelivr.net`），因为 Loon 拉 `raw.githubusercontent.com` 在国内经常超时、插件页显示「资源异常」。jsDelivr 也不通时，把插件里两处 `script-path` 换成：

```text
https://testingcf.jsdelivr.net/gh/ka1er/loon-g1-body-rewrite@main/g1-acq.js
https://testingcf.jsdelivr.net/gh/ka1er/loon-g1-body-rewrite@main/g1-sku-report.js
```

## 插件里都配了什么

```text
[Rule]    AND,((PROTOCOL,UDP),(DEST-PORT,443)),REJECT      # 逼 HTTP/3 回落 TCP，否则 QUIC 绕开 MitM
[Script]  http-response  ^https://one\.google\.com/        # 改写 + 抓包日志
          http-request   ^https://one\.google\.com/g1-sku-report  # 本机控制台
[Mitm]    hostname = one.google.com
```

UDP 443 是全局限流，如果你有别的 App 依赖 QUIC，可以换成只针对 Google 的写法（插件里已注释）：

```text
AND,((PROTOCOL,UDP),(DEST-PORT,443),(DOMAIN-SUFFIX,google.com)),REJECT
```

## 控制台怎么用

打开 <https://one.google.com/g1-sku-report>：

- **预制映射模板**：点某张卡片的「应用模板」即写入本地配置，下一次方案页响应就按新规则改写；卡片会标「当前规则一致」。
- **映射管理**：手动加/改/删规则（完整 SKU 精确匹配，或以点结尾的前缀匹配），最多 30 条。
- **实时抓包日志**：每条经过 `one.google.com` 的请求都会记录路径、RPC、正文长度、识别到的原始 SKU、实际改写结果和正文切片；日志为空说明流量根本没走到脚本。
- **导出**：顶部按钮导出 TXT / JSON，排查时直接把 TXT 发给别人看。

## 模板与实测状态

状态来自上游 `v9.6.0` 的 2026-11-26 真机实测记录，我这里没有复测，照搬标注：

| 状态 | 模板 | 改写 |
| --- | --- | --- |
| ✅ 默认启用 | `pro-1yuan` 0.05折 / $0.29 开 Pro 5TB | `g1.ios.20tb.m.v2` → `com.google.gemini.2tb.ai.m.3month_ip_99p` |
| ✅ 备选入口 | `pro-1yuan-from-2tb` | `g1.ios.2tb.ai.m` → 同上 |
| ✅ 土区真 Ultra | `tr-ultra-legacy` | `g1.ios.30tb.ai.pro.m` → `g1.ios.30tb.m`；`g1.ios.20tb.m.v2` → `g1.ios.20tb.m` |
| ⚠️ 促销已停 | `pro-12months-90p` | `g1.ios.2tb.ai.m` → `g1.2tb.ai.12months_ip_90p`（弹窗回落原价 $19.99/月） |
| ❌ 已下架 | `ultra-75p` / `ultra-1m-free` | 三个月 75p、1 个月免费试用，点击报「购买交易未完成」 |
| 🕵️ 探测用 | `probe-batch-1..4` | 10 个槽位塞 10 个候选编号，一个个点按钮试哪个能弹收银台 |

## 与旧版插件的区别

| | 旧版 `[Rewrite]` | 现在 |
| --- | --- | --- |
| 生效路径 | 只匹配 `one.google.com/ai?` | `/ai`、`/plans`、`/subscribe`、`/upsell`、`/about/plans` |
| 用的档位 | Ultra 三个月 `..._90p.acq`（上游标注已下架） | 默认 99p Pro 5TB，可切土区 Ultra 老定价 |
| 换档方式 | 改插件文本重新装 | 控制台一键切模板，不用动插件 |
| 排查 | 没有 | 实时抓包日志 + TXT 导出 |
| QUIC | 没处理，可能被绕过 | 拦截 UDP 443 逼回 TCP |

旧版那两条 `g1.ai.ultra.3months_ip_90p.acq` / `g1.20tb.3months_ip_90p.acq`，按上游 README 的记录是「iOS 与 Google Play 端均已下架」，所以我没有保留为模板（保留只会误导）。

## 排查

控制台打不开：

1. 插件没启用，或 Loon 总开关没开。
2. MitM 没开 / 证书没在系统里信任。
3. 规则把 `one.google.com` 直连了。
4. 插件里 `script-path` 的地址 404（代码还没推到 `main`）。

控制台能开但日志为空：从后台彻底划掉 Google App / Google One App 再进方案页；还空就检查是不是别的插件/规则先接管了 `one.google.com`。

点了 Ultra 5x 还是原价：确认控制台右下「最近一次映射执行」里 `hitCount > 0`，再看是不是 Apple ID 区域和档位不匹配（土区档位需要土区 Apple ID）。价格最终以 Apple 收银台为准。

## 目录

| 文件 | 作用 |
| --- | --- |
| `g1-body-rewrite.plugin` | Loon 插件本体（规则 + 脚本入口 + MitM） |
| `g1-acq.js` | 响应改写 + 抓包记录 |
| `g1-sku-report.js` | 本机控制台页面（HTML / JSON / TXT 导出） |
| `tests/g1-loon.test.cjs` | 模拟 Loon 运行环境的测试 |

跑测试：

```text
node --test tests/
```

## 版本

改写的映射集基线是上游 `v9.6.0`；本仓库只用一个版本来源——`g1-sku-report.js` 里的 `VERSION`（当前 `v9.6.0-loon`），插件描述里的版本号指的是上游基线。

## 致谢

- [crhywun/g1-acq](https://github.com/crhywun/g1-acq)：原始改写引擎
- [Dgkncn/g1-acq-plus](https://github.com/Dgkncn/g1-acq-plus)：`v9.6.0` 映射集、控制台与模板体系
- [@duwqijlk](https://github.com/duwqijlk)：`com.google.gemini.2tb.ai.m.3month_ip_99p` 实测方案（PR #8）
- [@cehomecambodia-lang](https://github.com/cehomecambodia-lang)：Ultra 1 个月免费试用映射（PR #3）

上游仓库未附许可证文件，本仓库是个人自用移植；要公开发布或再分发前，先和上游确认授权。仅供学习研究，账号与支付后果自行承担。
