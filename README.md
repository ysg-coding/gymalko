# GYMALKO 健身器材商城

英文静态演示商城，价格以美元显示。正式域名为 `gymalko.com`，域名接入待后续完成。

- [Cloudflare 在线商城](https://gymalko.developer-b11.workers.dev/)
- [在线订单后台](https://gymalko.developer-b11.workers.dev/admin.html)
- [GitHub 公开仓库](https://github.com/ysg-coding/gymalko)

## 本地运行

在本目录使用 Node.js 20 或更新版本执行 `npm start`。Windows 也可双击 `start-local.cmd`。本地服务仅监听本机，默认端口为 4174。

- [商城首页](http://127.0.0.1:4174/)提供商品分类、搜索和商品详情。
- [订单后台](http://127.0.0.1:4174/admin.html)提供日期筛选、搜索、分页、订单详情和每周趋势。

如需更换端口，在 PowerShell 中先运行 `$env:PORT = '4175'`，再运行 `npm start`。完整站点位于 `dist/`，可直接作为静态目录部署。

## 商品与订单

商城包含 21 款商品。六角哑铃、固定式引体杆、五孔杠铃架和 25 LB 杠铃片各有三个实拍角度。仓库提供 `dist/assets/` 下的网页图片，高分辨率原图保存在本地。

购物车保存在浏览器内，每笔模拟订单收取 7 美元固定运费。结算后的订单号采用 `GA-时间编码-四位尾码` 格式，确认页可在当前浏览器会话内刷新。结算、联系、登录和注册均为演示流程，无实际扣款、发货或邮件发送。

订单后台独立展示 2026 年 6 月 1 日至 12 月 2 日的历史样例，共 185 天、814 笔。日期和时间按模拟客户所在的美国时区显示，数据快照截至新加坡时间 12 月 2 日 16:00。后台可直接访问，客户信息均为虚构。

## 验证

运行 `npm test` 检查商品、购物车、订单和账号表单。运行 `npm run check` 校验 JavaScript 语法、各页面渲染、品牌大小写以及图片和样式文件。

## Cloudflare 部署

`wrangler.jsonc` 将 `dist/` 发布到名为 `gymalko` 的 Worker。在已授权访问此 Worker 的环境中，可运行以下命令部署当前版本。

```sh
npm test
npm run check
npx wrangler deploy
```
