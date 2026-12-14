# 运单核对 · 快递运费对账

[**下载离线版 HTML**](https://github.com/suoyong20-droid/yundan-check/releases/latest/download/yundan.html) · [下载免费技能包](https://github.com/suoyong20-droid/yundan-check/releases/latest/download/yundan-check.zip) · [示例 CSV](examples/bill.csv) · [问题反馈](https://github.com/suoyong20-droid/yundan-check/issues)

商家拿到快递月结账单后，怎么查出重复的运单、算错的续重、与仓库记录不符的计费重量？把同一合同价的 XLSX 或 CSV 文件拖进页面，逐行复算，再导出带原始行号的 Excel 报告。文件留在浏览器内，离线可用，不需要账号或安装插件。

![虚构的十行快递账单核算结果](preview.png)

## 用 10 行模拟账单试一次

用新版 Edge 或 Chrome 打开下载的 `yundan.html`。也可以下载本仓库的 ZIP，解压后打开 `assets/yundan.html`。页面默认展示模拟账单。

| 模拟记录 | 如何读结果 |
| --- | --- |
| YT001801 | 1.2 kg，首重 1 kg 收 3.50 元，每续 1 kg 收 1.50 元。核算 5 元，账单 6.50 元，偏高 1.50 元。 |
| YT001804 | 同一个单号出现两次。两条都列为待核实，防止把分拆计费当成重复收费。 |
| YT001808 | 缺少账单金额，留空待核实。 |

10 行里可核算 7 行。偏高合计 3 元，偏低合计 1 元，另外 3 行待核实。差异供你和承运方逐笔确认，不能据此断言可以退款。

## 核对自己的账单

1. 下载页面内的空模板。把同一承运商、同一费率的明细粘贴到第一张工作表，先移除姓名、电话和地址。保留表头，只粘贴值。
2. 必填 **运单号、计费重量kg、账单金额元**。运单号列用文本，长单号若在源文件里已失真，请重新导出。金额含附加费。附加费元填写合同允许的费用，留空按零计。参考计费重量kg 可选，必须和账单使用相同口径。
3. 选择文件，按合同填写首重、首费、续重和续费。续重不足一档向上取整。点击「核对账单」，可筛选、搜索、导出完整报告或只导出异常。Excel 内含整份账单汇总和计价依据。

**适用边界** 单价版一次核对一组费率，不同报价请分批。重复识别仅在单个文件内生效。跨省报价、退件冲销、阶梯优惠、体积折算等复杂场景须先单独处理。仅第一张表，包括隐藏行，12 MB 以内，最多 5 万条，XLSX 解压所读内容小于 32 MB。无法读取时建议改存 UTF-8 CSV。

如果同一份账单含有多组省份报价，欢迎[反馈分省核算需求](https://github.com/suoyong20-droid/yundan-check/issues/new?title=分省核算需求)。例如，甲省每续 1 kg 加 1.50 元，乙省每续 0.5 kg 加 2 元。只使用虚构数字，**不要上传真实账单、联系方式、单号或合同**。

## 可选的命令行和 Agent 用法

Node.js 18+，无需安装依赖。四个参数依次为首重 kg、首费元、续重 kg、续费元。输出文件必须尚不存在。表格软件打开 CSV 时，请将运单号列按文本导入。

```sh
node scripts/check.cjs examples/bill.csv report.csv 1 3.50 1 1.50
node tests/check.cjs
```

使用支持本地技能的助手时，可以解压上方的免费技能包，或通过 [Skills CLI](https://skills.sh/docs) 安装本仓库里的单价版。

```sh
npx skills add suoyong20-droid/yundan-check --skill yundan-check
```

试用时可以这样提问：“用 yundan-check 核对示例账单。首重 1 kg 收 3.50 元，续重每 1 kg 收 1.50 元。偏高和偏低分开列出，重复运单只标记，不统计差额。”

只将脱敏副本交给助手。网页不依赖 AI。若通过其他助手处理，请另行确认该助手的数据处理方式。

Offline courier invoice audit for Chinese e-commerce. Recompute first-weight and incremental fees, flag duplicated tracking IDs and mismatched billable weights, and export Excel reports locally. MIT licensed.
