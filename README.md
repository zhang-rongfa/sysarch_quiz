# 架构蓝图 · 系统架构设计师题库（MVP）

软考高级「系统架构设计师」移动端刷题 PWA。纯静态、无依赖、可离线，iPhone 通过 Safari「添加到主屏幕」即可像 App 一样使用。

## 功能

- **章节小测**：6 章共 54 道原创模拟题（依据 2022 修订版考纲整理）
- **模拟考试**：随机抽题 40 题 / 限时 80 分钟（按正式 2 分钟/题折算），自动判分并对照 45 分合格线
- **交卷后出答案与解析**：逐题显示正确答案、你的选择、知识点标签和详细解析；支持「全部 / 错题·未答」筛选
- **答题卡**：随时查看已答/未答/当前题，点击跳转
- **错题本**：错题自动收录，支持展开看解析、整本重练；错题重练答对后自动移出
- **学习记录**：累计作答、正确率、各章掌握度、练习历史，数据保存在本机 localStorage
- **离线可用**：Service Worker 缓存应用外壳与题库

## 目录结构

```
sysarch-quiz/
├── index.html              # 应用入口
├── styles.css              # 样式（蓝图/工程图纸视觉主题）
├── app.js                  # 路由、答题、判分、错题本、统计逻辑
├── questions.js            # 题库数据（window.QUESTION_BANK）
├── manifest.webmanifest    # PWA 清单
├── sw.js                   # Service Worker 离线缓存
└── icons/                  # 应用图标 180/192/512
```

## 本地预览

```bash
cd sysarch-quiz
python3 -m http.server 8000
# 浏览器打开 http://localhost:8000
```

手机与电脑同一局域网时，可用 `http://<电脑IP>:8000` 访问（注意：非 HTTPS 下 Service Worker 不生效，离线功能需 HTTPS）。

## 部署（HTTPS）

把整个 `sysarch-quiz/` 目录上传到任意静态托管即可，无需构建：

- GitHub Pages：新建仓库，上传文件，Settings → Pages 开启
- Cloudflare Pages：直接上传目录
- 其他：Nginx / 对象存储静态网站托管均可

## iPhone 安装

1. 用 **Safari** 打开部署后的网址
2. 点击底部「分享」按钮 → **添加到主屏幕**
3. 从主屏幕启动，即为全屏 App 体验，断网也能刷题

## 更新题库

编辑 `questions.js`，在 `chapters` 中定义章节、在 `questions` 中追加题目：

```js
{
  id: 'arch-13',           // 全局唯一
  chapterId: 'arch',       // 对应 chapters[].id
  knowledge: '架构评估',    // 知识点标签
  stem: '题干……',
  options: ['A项', 'B项', 'C项', 'D项'],
  answer: 1,               // 正确选项下标（0=A, 1=B, 2=C, 3=D）
  analysis: '解析……'
}
```

注意事项：

- **每次修改静态资源（HTML/CSS/JS/题库）后，请把 `sw.js` 里的 `CACHE` 版本号 +1**（如 `sysarch-quiz-v2` → `v3`），否则已安装的 PWA 会继续使用旧缓存。
- 题目总数变化后，模拟卷题量（`app.js` 中 `MOCK_COUNT`）会自动按 `min(40, 总题数)` 调整；若题库扩到 75+，可改为 75 题 / 150 分钟。
- 题目文本会经过 `esc()` 转义后展示，无需手动处理 HTML 字符。
- 进度数据保存在浏览器 localStorage（key：`ruankao-arch-v1`），清理站点数据会清空进度。

## 后续可扩展

- 导入真题 / 外部题库 JSON，批量扩充题目
- 学习数据导出 / 导入（换设备迁移进度）
- 案例分析、论文写作专项模块
- 题目收藏、按知识点练习、每日一练
- 真正上架 App Store 的原生 SwiftUI 版本（需要 macOS + Xcode + Apple 签名）
