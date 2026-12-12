# 聪聪学习计划

应用使用 Next.js App Router、React 和 PostgreSQL。学习资料、家庭访问密钥、学生记录和用户上传文件与代码分开管理。发布和回滚流程见 [CLOUD_DEPLOYMENT.md](./CLOUD_DEPLOYMENT.md)。

## 开发与验证

在此目录使用 Node.js 22 LTS 或 24 LTS 和 npm。通过 `npm ci` 安装锁定版本。运行开发服务前，参照 [.env.example](./.env.example) 在 `.env.local` 配置本地家庭密码 `FAMILY_ACCESS_PASSWORD`、独立测试数据库和上传目录。使用 `npm run dev` 启动。真实教材解密和正式发布检查需要服务器保管的独立资料及密钥。

| 命令 | 用途 |
| --- | --- |
| `npm run verify` | 依次检查代码、离线回归、版本接口、Webpack 生产构建、隔离 HTTP 测试和入口脚本体积 |
| `npm run typecheck` | 生成 Next 路由类型并检查整个 TypeScript 项目 |
| `npm run lint:code` | 检查应用、工具和配置，警告也视为失败 |
| `npm run test:architecture` | 离线检查科目导航、数据库契约、词汇、首答、同步、数学题、教材和媒体 |
| `npm run test:app:http` | 在已有生产构建上临时启动本机服务，用模拟数据库及临时目录检查会话、上传、导航和分段下载 |
| `npm run measure:client` | 汇总 Webpack 页面入口及其依赖，排除全局运行时和后续按需加载的脚本 |

默认回归测试不需要生产数据库。SQL 集成测试还可通过 `node scripts/test-study-catalogue.mjs --pglite=/绝对路径/pglite/dist/index.js` 指向独立安装的 PGlite，在内存中验证真实 SQL、排序、复习日期、失败回滚及跨科目校验。

## 代码分工

| 区域 | 主要职责 |
| --- | --- |
| `src/app/page.tsx`、`src/server/family-session.ts` | 布局和首页在同一次服务端渲染中共享会话。首页先校验访问权限，再调用科目查询 |
| `src/app/subjects/[id]/_home` | 课程导航和自定义资料管理。语文、数学和英语首页只获取科目元数据 |
| `src/app/subjects/[id]/vocab` | 词书目录、句子、音频、表单、复习与背词。无单元的历史词只有在界面中才归到“自定义单词” |
| `src/app/api`、`src/server/study-*.ts` | 接口负责请求与响应，服务端模块负责统计、查询和事务。新增同一父项下的记录时先锁定父项再分配顺序 |
| `src/server/word-*.ts`、`src/server/parse-word-list.ts` | 文件解析、去重、批量写入与 SM-2 复习。归档词和保留词指向同一条复习记录 |
| `src/lib/cloud-progress.ts`、`src/server/first-submission.ts` | 同一页面内按进度类型排队保存草稿。正式成绩由服务端判题和首次提交记录决定 |
| `src/server/receive-upload.ts`、`media-response.ts`、`byte-response.ts` | 文件流式写入、完成后发布，统一处理读取权限、HEAD、Range 和取消下载 |
| `src/server/review-file-cache.ts` | 合并同时读取同一教材的请求。缓存已校验的字节，每个缓存实例最多保留 24 MiB，闲置两分钟后释放 |

## 维护约定

- 学生会话和进度按请求隔离。私有资源在读取之前校验权限，文件后缀不决定是否公开。通用草稿同步不会覆盖首次作答成绩。多设备同时编辑同一草稿时，以服务端接受的写入顺序为准。
- 普通资料上传独立校验会话及来源，避开 Next Proxy 的请求体缓冲。默认单文件上限 250 MiB，可通过 `MAX_UPLOAD_BYTES` 调整。线上还受反向代理限制。词表文件与导入数据单独限制为 9 MiB、10,000 个词，超限会提示拆分。
- 添加新课程时保持单栏学习内容，导航放在内容上方。背单词工作区在桌面保留右侧 340px 设置栏。页面需要新增入口时同步更新导航回归和发布检查。
- 正式发布使用独立构建目录，`STUDY_PLAN_LOW_MEMORY_BUILD=1` 时关闭本次发布无法复用的 Webpack 持久缓存。保留已有发布前检查、备份、版本校验和回滚流程。

## National Day mathematics knowledge (117 examples and 89 quizzes)

`/subjects/[id]/national-day-math` is a light, single-column chapter directory.
Readers at `/national-day-math/preparation`, `/u1` through `/u7`, and `/review`
contain only the selected chapter, with all original knowledge, formulas, SVG
diagrams, examples and interactive quizzes preserved. The four thematic activities
are grouped with their corresponding chapter: segmented billing with chapter 2,
binary numbers with chapter 3, the golden ratio with chapter 4, and sports with
chapter 5. Preparation and whole-book review have separate entries.

Chapter cards and readers display submitted count and accuracy using current
version 2 server-graded records only; old self-assessment marks are excluded.
The profile scope, question IDs and eleven reading-completion IDs are unchanged.
Queued cloud saves finish before another chapter loads progress. Old long-page
`#math-section-*` bookmarks redirect to the corresponding chapter reader.
Example answers remain visible; quiz answers are returned only after submission.

```bash
node --test scripts/test-national-day-math-chapters.mjs scripts/test-national-day-math-submission.mjs
```

`scripts/test-national-day-math-browser.mjs` uses the isolated local preview and
dedicated QA Chrome described below. It mocks cloud progress, covers all nine
readers, multi-field grading, immediate navigation, reloads and mobile layout,
and never writes production student progress.

## National Day mathematics practice (700 questions)

`/subjects/[id]/national-day-math-practice` is the chapter directory only. It does
not fetch or render questions. Each of the seven chapter links opens
`/subjects/[id]/national-day-math-practice/CH01` through `CH07`, with ten questions
per page, type/difficulty filters, and a chapter-specific wrong-question list.
The URL selects the chapter even when a different location is restored from cloud progress.

Both the directory and chapter page show answered count, fully correct count,
and accuracy. Accuracy is fully correct questions / submitted unique questions,
rounded to one decimal place, using each question's **latest** submitted result.
Partial multi-item scores do not count as a fully correct question; retries do
not increase the answered count. An unanswered chapter displays `—`, not `0%`.
Existing cloud progress and drafts retain their original scope and schema.

Public JSON and passive SVG files are used without PDF extraction. Private
answers are encrypted in `src/server/holiday-math-700/answers.encrypted.json` and
decrypted only on the server with `HOLIDAY_MATH_700_KEY`; never expose that key
through `NEXT_PUBLIC_*`. Answers and explanations are returned only after a
complete submission. The source quality caveats remain visible in the UI.

Run the automated statistics and grading regression tests with:

```bash
node --test scripts/test-holiday-math-700-stats.mjs scripts/test-holiday-math-700.mjs
```

The browser regression script uses a separate headless Chrome context at
`127.0.0.1:9227` and an isolated preview at `127.0.0.1:3005`. It mocks progress
requests, blocks external browser traffic, and must not run against production
student records. After a production build, run
`node scripts/test-holiday-math-700-privacy.mjs` to check client bundles for private material.
