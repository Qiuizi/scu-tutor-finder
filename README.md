# 川大导师速查 · SCU Tutor Finder

把已有的导师资料放在一起，**按研究方向筛选，跨学院对比，带着待核实的问题去看原文**。v1.1.0 是一份可直接用浏览器打开的离线网页，无需安装、登录或配置 API。

[下载离线版 HTML](https://github.com/Qiuizi/scu-tutor-finder/releases/download/v1.1.0/Tutor-1.1.0-Offline.html) · [查看发布说明](https://github.com/Qiuizi/scu-tutor-finder/releases/tag/v1.1.0) · [下载校验和](https://github.com/Qiuizi/scu-tutor-finder/releases/download/v1.1.0/SHA256SUMS.txt)

> **非校方网站。** 这个版本不附真实名录，也不自动抓取资料。内置 6 条虚构记录；实际使用时，请手动选择自己有权使用的 JSON。职称、历史名录和同名线索都不能证明当年有招生名额。

## 三步试用

1. 下载 `Tutor-1.1.0-Offline.html`，双击后用 Chrome 或 Edge 打开。无需解压，也不用启动服务器。
2. 搜索 **机器学习**，会从 6 条样例中找到 3 条。点样本 A 和样本 D 的 **＋ 加入**。也可以先选 A，再搜「医学影像」加入 D，已选记录会保留。
3. 点 **并排对比**。两条记录都有「机器学习」标签，但 D 仅是研招目录的姓名线索。点 **导出核对表**，用 Obsidian 或文本编辑器打开 `Tutor-Sample.md`。

![虚构样例：搜机器学习后，两个学院有三条记录可加入同一候选清单](docs/shortlist.png)

## 换成自己的资料

点 **导入本地 JSON**，按住 Ctrl 可一次选多个文件。文件里的记录顺序保持不变，不按职称、论文数量或所谓的匹配度排名。

| 已有文件 | 该选什么 |
| --- | --- |
| 旧版 Tutor | `teachers.json`，顶层为记录数组 |
| 新版学院数据 | 从 `web/public/data-next/colleges/` 挑选一个或多个学院 JSON；不要选 `index.json` |
| 本地整理的资料 | 将下面的例子保存为 UTF-8 编码的 `example.json`，再导入 |
| 想重复试验 | 下载或使用源码中的 [合成样例](shortlist/example.json)，也可以点 **清除数据，回到样例** |

```json
{
  "collegeName": "示例学院",
  "teachers": [
    {
      "name": "记录甲",
      "title": "副教授",
      "research": ["图学习", "推荐系统"],
      "source": "homepage",
      "supervision": { "master": true }
    },
    {
      "name": "记录乙",
      "research": ["推荐系统", "信息检索"],
      "source": "yz-catalog",
      "confidence": "low"
    }
  ]
}
```

- **格式。** 每条记录要有非空的 `name`，还要有 `research`、`college`、`source`、`supervision`、`supervisor`、`title` 或 `rank` 中至少一项。`research` 用字符串数组表示，未知可用空数组。每批最多 64 个文件、合计 24 MiB 和 12,000 条记录，每条至多 256 个方向标签。
- **替换。** 一次导入为一批，不与上一批叠加。格式错误时保留旧列表；已有本地数据或候选时，成功解析后也要确认才会替换。跨院比较请在同一次导入中选择多个文件。
- **检索。** 多个关键词用空格分开，所有词都须命中。支持姓名、学院、职称和研究方向，忽略英文大小写与全角半角差异。`/` 聚焦搜索框，`Esc` 可清除搜索词；**重置筛选** 恢复整批数据。首屏最多显示 30 条，可继续展开。

## 怎么读对比结果

![虚构样例：同一个研究标签，资料来源和下一步核对任务却不同](docs/compare.png)

| 看到的标注 | 该怎么解读 |
| --- | --- |
| 共同方向 | 所选记录都有相同的方向标签。只做文本规范化，不推断语义相近，也不判断导师水平。 |
| 硕导 / 博导 | 只有导入数据的 `supervision` 或 `supervisor` 中相应布尔字段明确为 `true` 才显示；不从教授、副教授等职称推断。 |
| 身份关联待核实 | 可能只匹配到了姓名，或来源标记为低置信度。同名条目分开保留，请先核对院系与研究组。 |
| 含历史资料 / 资料可能过期 | 回到近期的个人主页、学院原文或当年目录确认，不能直接视为现状。 |
| 未见明确标注 / 方向待补 | 只表明当前文件缺少相应信息，不表示没有资格或没有研究方向。 |

选 **2–4 条** 可对比，选 **1–4 条** 即可导出。导入后的核对表文件名为 `Tutor-Shortlist.md`，按加入顺序使用「候选 1、候选 2……」代号，保留方向标签、资料来源类型和下一步核对任务。导出前请记住代号对应关系；Markdown 不能还原原始记录。

## 隐私与边界

- 离线 HTML 在当前页面内处理文件，不发起联网请求，也不写入浏览器本地存储。**刷新或关闭页面后清单会清空**，请提前导出。原始 JSON 不会被修改。
- 导出不复制姓名、学院、邮箱、办公室、个人主页或简介字段。研究方向是自由文本，仍可能含可识别信息，**不是完全匿名**。分享前请逐项检查，反馈问题时请用虚构样例复现。
- 长文本按字段截断显示：姓名、职称和学院最多 120 个字符，单个方向最多 180 个字符。原始数据有疑问时请回到来源核对。
- 本说明和截图对应 **v1.1.0** 标签的离线发布包。它不包含采集器、模型问答接口、真实名录或自动部署工作流，也不意味着原有线上站点已同步更新。

## 校验与开发

在下载目录执行以下 PowerShell 命令，把结果与 `SHA256SUMS.txt` 对照：

```powershell
Get-FileHash .\Tutor-1.1.0-Offline.html -Algorithm SHA256
```

### 复现离线版

检出发布标签，用 Node.js 22 或更高版本运行。**根目录无需安装第三方依赖。** 构建脚本只读取本仓库内的模板、模型脚本、样式与合成示例，不会打包本机名录。

```sh
git clone --branch v1.1.0 --depth 1 https://github.com/Qiuizi/scu-tutor-finder.git
cd scu-tutor-finder
npm run release:shortlist
npm test
npm run test:browser -- --release
```

浏览器测试需要本机 Chrome 或 Edge；不在常见位置时，设置 `CHROME_PATH` 指向浏览器可执行文件。测试使用独立临时配置和合成 JSON，检查混合导入、筛选保留、同名提示、替换确认、真实下载、窄屏布局和网络请求。交付文件与校验和生成在 `release/`，源码中的 [web/public/shortlist.html](web/public/shortlist.html) 与交付文件内容一致。

### 可选：Next.js 网页入口

```sh
npm ci --prefix web
npm --prefix web run lint
npm run build
npm start
```

打开 `http://127.0.0.1:3000`。不带名录的干净版本会直接加载离线工作台。需要静态目录时执行 `npm run build:static`，输出到 `web/out/`；子路径部署先设置 `NEXT_PUBLIC_BASE_PATH`。静态构建会拒绝存在 `web/public/data`、`web/public/data-next` 或 `web/app/api` 的工作树。**不要把私人资料放进 public 目录**，也不要把旧数据工作区直接部署。

| 路径 | 作用 |
| --- | --- |
| `shortlist/model.mjs` | 数据投影、标注、组合筛选与 Markdown 导出 |
| `shortlist/app.js`、`shell.html`、`style.css` | 页面状态、无障碍控件与响应式布局 |
| `scripts/build-shortlist.mjs` | 内联资源、生成内容安全策略哈希和 SHA-256 |
| `tests/` | 单元测试和浏览器验收，全部使用合成数据 |
