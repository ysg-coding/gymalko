# GYMALKO 健身器材商城

英文静态演示商城，价格以美元显示。正式域名为 `gymalko.com`，域名接入待后续完成。

面向访客的页面使用正式英文零售文案，以商品名称、规格、交易状态和可执行的操作为主。评价数量使用常规 Reviews 标注，商品记录区统一说明样例数据来源。未接入的付款、履约和账号服务在相应操作前说明。

- [Cloudflare 在线商城](https://gymalko.developer-b11.workers.dev/)
- [在线订单后台](https://gymalko.developer-b11.workers.dev/admin.html)
- [GitHub 公开仓库](https://github.com/ysg-coding/gymalko)

## 本地运行

在本目录使用 Node.js 20 或更新版本执行 `npm start`。Windows 也可双击 `start-local.cmd`。本地服务仅监听本机，默认端口为 4174。

- [商城首页](http://127.0.0.1:4174/)提供商品分类、搜索和商品详情。
- [订单后台](http://127.0.0.1:4174/admin.html)提供日期筛选、搜索、分页、订单详情和每周趋势。

如需更换端口，在 PowerShell 中先运行 `$env:PORT = '4175'`，再运行 `npm start`。完整站点位于 `dist/`，可直接作为静态目录部署。

## 商品与订单

当前美元售价和同类器材的规格换算见[定价核对表](docs/pricing.md)。套装的拆购总价由组件当前售价计算，已成交的订单和回执保留下单时的价格。

前台每个商品的购买记录、演示评价、评分和后台 Products 页共用同一份历史明细，可以用订单号核对。后台 Customers 和 Finances 分别按匿名顾客及月份汇总，Discounts 显示套装节省金额。

商城包含 21 款商品。六角哑铃、固定式引体杆、五孔杠铃架和 25 LB 杠铃片各有三个实拍角度。仓库提供 `dist/assets/` 下的网页图片，高分辨率原图保存在本地。

购物车保存在浏览器内，每笔模拟订单收取 7 美元固定运费。结算后的订单号采用 `GA-时间编码-四位尾码` 格式，确认页可在当前浏览器会话内刷新。结算、联系、登录和注册均为演示流程，无实际扣款、发货或邮件发送。

订单后台展示 2026 年 6 月 1 日至 12 月 2 日的 814 笔历史样例。订单详情按客户当地时区列出截至新加坡时间 12 月 2 日 16:30 已发生的履约节点。订单可处于处理中、已打包、已发货、已送达、已取消或已退货状态。取消与退货全额退款，财务按原下单月份汇总原交易额、退款和净额。

前台的购买记录和后台商品明细均剔除已取消、已退货订单；评价关联已送达的商品，并记录在收货之后。前台结算仍在浏览器中生成独立回执。

## 验证

运行 `npm test` 检查商品、购物车、订单和账号表单。运行 `npm run check` 校验 JavaScript 语法、各页面渲染、品牌大小写以及图片和样式文件。

## Cloudflare 部署

Cloudflare Workers Builds 已连接本仓库的 `main` 生产分支。推送后，Cloudflare 先运行 `npm test && npm run check`，通过后执行 `npx wrangler deploy`。部署目录和 Worker 名称由 `wrangler.jsonc` 指定。

在已授权访问 `gymalko` Worker 的本地环境中，也可手动执行同一流程。

```sh
npm test
npm run check
npx wrangler deploy
```
