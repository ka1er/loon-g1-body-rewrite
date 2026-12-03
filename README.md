<p align="center">
  <img src="./assets/readme/hero.svg" width="100%"
       alt="Loon 插件：固定将 Google 方案页 SKU g1.ios.20tb.m.v2 改写为 com.google.GoogleMobile.30tb.m">
</p>

# loon-g1-body-rewrite

这是一个只做单条 SKU 替换的 Loon 插件，没有模板选择页、管理页面或其他套餐映射。

| 方案页下发的 SKU | 替换为 |
| --- | --- |
| `g1.ios.20tb.m.v2` | `com.google.GoogleMobile.30tb.m` |

插件只在 `https://one.google.com/ai` 方案页响应中执行精确匹配。其他 SKU 和其他网址保持原样。

## 使用方法

1. 在 Loon 的「插件」页面点击添加，导入插件：

   ```text
   https://raw.githubusercontent.com/ka1er/loon-g1-body-rewrite/main/g1-body-rewrite.plugin
   ```

2. 确认 Loon 插件已启用，并开启 MitM、信任 Loon 证书。
3. 打开 Google One / Google AI 升级方案页。无需再打开 Safari 管理页或选择模板。

如果此前已经安装过这个插件，在 Loon 的插件页面更新它即可。

本插件按截图设置 SKU 映射；Google 是否接受该 SKU、最终套餐与价格以设备端实际显示为准。

## 本地验证

需要 Node.js，在仓库目录运行：

```bash
node --test tests/
```
