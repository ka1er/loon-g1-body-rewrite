<p align="center">
  <img src="./assets/readme/hero.svg" width="100%"
       alt="Loon 插件：在 Google 方案页将 SKU g1.ios.20tb.m.v2 替换为插件设置中选择的目标 SKU">
</p>

# loon-g1-body-rewrite

这是一个用于 Google One AI 方案页的 Loon 插件。在插件设置里从五个目标 SKU 中选择一个，插件会把页面响应中的旧 SKU 替换为所选目标。

| 插件中的选择项 | 目标 SKU |
| --- | --- |
| GoogleMobile（默认） | `com.google.GoogleMobile.30tb.m` |
| Chrome iOS | `com.google.chrome.ios.30tb.m` |
| Gmail | `com.google.Gmail.30tb.m` |
| Maps | `com.google.Maps.30tb.m` |
| Calendar | `com.google.calendar.30tb.m` |

插件只在 `https://one.google.com/ai` 方案页响应中，将精确匹配的 `g1.ios.20tb.m.v2` 替换成当前选择项。其他 SKU 和其他网址保持原样。需要 Loon 3.5.1（983）或更新版本。

## 使用方法

1. 在 Loon 的「插件」页面点击添加，导入插件：

   ```text
   https://raw.githubusercontent.com/ka1er/loon-g1-body-rewrite/main/g1-body-rewrite.plugin
   ```

2. 确认 Loon 插件已启用，并开启 MitM、信任 Loon 证书。
3. 在插件详情的设置项中选择目标 SKU，再打开 Google One / Google AI 升级方案页。

如果此前已经安装过这个插件，在 Loon 的插件页面更新它即可。

Google 是否接受所选 SKU、最终套餐与价格以设备端实际显示为准。

## 本地验证

需要 Node.js，在仓库目录运行：

```bash
node --test tests/
```
