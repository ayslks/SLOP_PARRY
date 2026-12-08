# ⌫ 八股弹反：AI 味粉碎机 // SLOP PARRY

> 一款风潮流复古动作弹反游戏——挥舞「`⌫ BACKSPACE` 退格斩舰刀」，迎战四大 AI 八股天王，劈碎全网 90+ 真实 AI 口癖与八股文，破招专属二阶段大招，打出 `WIPEOUT` `S+` 终结处决！

> 战斗机制参考：《绝区零》

## 🎬 官方宣传短片（1080p · 中文配音 · 37.5s）

[![▶ 点击播放/下载《八股弹反：AI 味粉碎机》1080p 宣传短片](docs/cover.png)](https://github.com/ayslks/SLOP_PARRY/raw/main/docs/slop-parry-trailer.mp4)

<video src="https://github.com/ayslks/SLOP_PARRY/raw/main/docs/slop-parry-trailer.mp4" controls width="100%" poster="docs/cover.png"></video>

> ▶ **[直接播放 / 下载 1080p 宣传短片（MP4 · 34.5 MB）](https://github.com/ayslks/SLOP_PARRY/raw/main/docs/slop-parry-trailer.mp4)** ｜ **[仓库内查看视频文件](docs/slop-parry-trailer.mp4)**

## ✨ 核心特色

- **四大 AI 八股天王（全程序化矢量骨骼动画 + 专属二阶段大招）**：
  | 频道 | Boss | 原型吐槽梗 | 二阶段专属大招 & 破招机制 |
  | :--- | :--- | :--- | :--- |
  | `CH-01` | **大肥鱼** (`DEEPSEEK`) | 骨节泛白、喉结滚动、底层逻辑抓手闭环、`<think>` 内耗、503 服务器繁忙 | **⚡ 雷霆大思考 · 无限 Token 抽干**：雷云持续烧算力扣血，连弹 3 道黄色思考惊雷强制打断！ |
  | `CH-02` | **防御龙** (`CHATGPT`) | 破折号狂魔 `——`、`不是…而是…`、`稳稳地接住你`、作为 AI 端水护盾、推销 Markdown 表格 | **🛡 全屏合规审查 · 破折号封锁矩阵**：按「红光闪避 → 黄光弹反」交替破阵 3 拍越狱碎盾！ |
  | `CH-03` | **极其猫** (`GEMINI`) | 万物皆可「极其 / 极佳」、浆糊代码夸逻辑极佳、机翻腔 `交织 / 画卷`、胡编文献 | **✦ 百万上下文 · 幻觉万花筒风暴**：召唤霓虹分身与彩色词阵干扰，盯紧落点圈化解 3 波！ |
  | `CH-04` | **限流克** (`CLAUDE`) | `你绝对是对的！` 极速滑跪、省略 400 行代码、知音心理医生腔、5 小时偷电限流 | **🚫 检测到中文 · 账号永久封禁扫描**：「中文红光」闪避藏 IP（切勿弹反），「英文黄光」弹反装老外！ |
- **爽到头皮发麻的弹反打击感**：
  - **黄光 ✦ 弹反零硬直连弹** + **汉字物理碎裂追踪反砸** + 黑白/荧光绿 **Sakuga 冲击帧（Impact Frames）** + 顿帧（Hitstop） + 色散震屏。
  - **红光 ✕ 极限闪避** 触发子弹时间与霓虹残影反击。
  - **失衡值（DAZE 100%）彩虹破防** 与 **喧响 3000 终结技**，触发漫画宽银幕连斩与经典 **`WIPEOUT // AI 味已清零`** 战绩回执。
- **开场/二阶段/局内漫画剧情演出 + 零依赖 Web Audio 动态合成原声**：
  - 4 首不同 BPM 与音阶的电子放克/摇滚实时合成 BGM，二阶段自动叠加主音层、子弹时间自动低通滤波。
- **内置 Remotion 1080p 高燃宣传片工程**（`promo-video/`）：含 120 BPM 卡点原声合成脚本与多角色神经语音中文配音脚本。

![Combat Preview](docs/combat.png)

---

## 🎮 快速游玩

### 方式一：下载绿色免安装单文件版（推荐 · 零依赖双击即玩）
- **一键下载绿色压缩包（含启动脚本与玩法说明，116 KB）**：[SLOP_PARRY_v1.0.0_Portable.zip](https://github.com/ayslks/SLOP_PARRY/raw/main/downloads/SLOP_PARRY_v1.0.0_Portable.zip)
- **一键下载单文件离线版（394 KB，下载后直接双击打开）**：[八股弹反_AI味粉碎机.html](https://github.com/ayslks/SLOP_PARRY/raw/main/downloads/%E5%85%AB%E8%82%A1%E5%BC%B9%E5%8F%8D_AI%E5%91%B3%E7%B2%89%E7%A2%8E%E6%9C%BA.html)
- 也可在 **[Releases](https://github.com/ayslks/SLOP_PARRY/releases)** 查看发布标签，或在仓库 **Settings → Pages** 中将 Source 选为 `Deploy from a branch -> gh-pages / (root)` 一键开启在线试玩！

### 方式二：源码本地运行
```bash
git clone https://github.com/ayslks/SLOP_PARRY.git
cd SLOP_PARRY
npm install
npm run dev
```

### 方式三：自行打包绿色便携版
```bash
npm run package:portable
# 产物输出至 release/SLOP_PARRY_v1.0.0_Portable.zip 与 release/八股弹反_AI味粉碎机.html
```

---

## 🕹️ 操作说明

| 动作 | 键盘按键 | 鼠标操作 | 说明 |
| :--- | :--- | :--- | :--- |
| **✦ 黄光弹反** | `Space` / `J` | `鼠标左键` | 拦截黄色 AI 八股刃，完美弹反零硬直可连弹 |
| **✕ 红光极限闪避** | `K` / `Shift` | `鼠标右键` | 躲避红光不可弹反杀招，触发子弹时间反击 |
| **💥 失衡处决 / 喧响大招** | `E` / `Q` | 失衡时 `左键` | Boss 失衡 100% 或喧响满 3000 发动粉碎处决 |
| **⚔ 主动快斩** | `F` | 底部快斩按钮 | 间隙补刀与积攒喧响值 |
| **⏸ 暂停** | `Esc` / `P` | 顶部暂停按钮 | 暂停 / 继续战斗 |

---

## 🎬 宣传短片工程 (`promo-video/`)

仓库内置完整的 Remotion 宣传片源码与全自动配音/配乐生成脚本：

```bash
cd promo-video
npm install
node scripts/generate-ost.mjs      # 生成 120 BPM 卡点电音原声 WAV
python scripts/generate-vo.py      # 调用 edge-tts + ffmpeg 生成中文多角色配音
npm run dev                        # 打开 Remotion Studio 实时预览
npx remotion render SlopParryTrailer out/slop-parry-trailer.mp4 --codec=h264 --crf=18
```

---

## 📄 开源协议

本项目基于 [MIT License](LICENSE) 开源。
