# Agent 面试题库

一个无需安装依赖的静态 Q&A 页面。题目和答案由 `data/questions.json` 提供，页面支持关键词搜索、主题筛选、难度排序、全部展开/收起和答题自评；答案默认折叠。

题库结合了 `agentAgent面试题.pdf` 中的 14 个面试主题，并补充了基础 Agent 与 RAG 专项题。RAG 题覆盖文档入库、切分、召回与重排、上下文与引用、评测，以及生产环境中的权限和数据新鲜度。PDF 是图片型文档，题干经本地 OCR 提取后归纳改写；其中产品行为、默认参数和价格可能随版本变化。

## 本地预览

浏览器需要通过本地 HTTP 服务读取 JSON 文件，不能直接用 `file://` 打开 `index.html`。在项目目录运行：

```bash
python3 -m http.server 8000
```

然后访问 <http://localhost:8000>。

## 添加或修改题目

编辑 `data/questions.json`，在 `questions` 数组中添加一个对象：

```json
{
  "id": "your-unique-id",
  "category": "核心机制",
  "difficulty": 3,
  "source": "自定义",
  "question": "在这里填写问题？",
  "keywords": ["关键词", "可选"],
  "answer": [
    "答案的第一段。",
    "答案的第二段。"
  ],
  "keyPoints": ["可选的要点一", "可选的要点二"],
  "interviewTip": "可选的面试表达提示。"
}
```

- `id` 要唯一；`category` 用于分类筛选。
- `difficulty` 必须是 `1`–`5`，页面会从低到高排序；相同难度按 JSON 中的顺序显示。
- 若要新增分类，也把分类名加入文件顶部的 `categories` 数组。
- `answer` 可以写成字符串，也可以写成字符串数组；数组中的每一项显示为一个段落。
- `source`、`keywords`、`keyPoints` 和 `interviewTip` 都是可选字段。搜索会同时匹配问题、答案、关键词和要点。
- 可选的 `reference` 对象可为题目添加补充详解抽屉；结构示例可参考 `rag-chunking-strategy` 题，包含方法原理、适用场景和取舍。
- JSON 字符串使用双引号，最后一项后不要添加逗号。

## 自评打分

每题可自评 0–5 分：0 未答出、1 能提关键词、2 基本理解、3 回答完整、4 能做权衡、5 可落地验证。成绩只统计已评分题，并按题目难度加权；权重与评分说明位于 `data/questions.json` 的 `scoring` 对象中。

分数保存在当前浏览器的 `localStorage`，不会写回 JSON，也不会同步到其他浏览器或设备。修改题目时请保持 `id` 不变，这样已有自评记录才能对应到原题。

通常只需修改这个 JSON 文件，页面会自动显示新增内容；要调整评分规则时修改 `scoring` 对象。
