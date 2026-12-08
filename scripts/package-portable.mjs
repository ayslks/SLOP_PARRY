import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf-8'));
const version = process.env.RELEASE_VERSION || `v${pkg.version}`;

const releaseDir = path.join(rootDir, 'release');
const stageDir = path.join(releaseDir, `SLOP_PARRY_${version}_Portable`);
const zipName = `SLOP_PARRY_${version}_Portable.zip`;
const zipPath = path.join(releaseDir, zipName);
const standaloneHtmlName = '八股弹反_AI味粉碎机.html';

console.log(`[Package] Building single-file portable build (${version})...`);
execSync('npm run build:portable', {
  cwd: rootDir,
  stdio: 'inherit',
  env: { ...process.env, SINGLE_FILE: 'true' },
});

fs.rmSync(stageDir, { recursive: true, force: true });
fs.mkdirSync(stageDir, { recursive: true });

const builtHtml = path.join(rootDir, 'dist', 'index.html');
if (!fs.existsSync(builtHtml)) {
  throw new Error(`Expected single-file build at ${builtHtml}`);
}

// 1. Standalone zero-dependency HTML game (double-click to play offline in any browser!)
fs.copyFileSync(builtHtml, path.join(stageDir, standaloneHtmlName));
fs.copyFileSync(builtHtml, path.join(releaseDir, standaloneHtmlName));

// 2. Windows one-click batch launcher
const batContent = `@echo off
chcp 65001 >nul
title 八股弹反：AI 味粉碎机 // SLOP PARRY
echo 正在启动《八股弹反：AI 味粉碎机》...
start "" "%~dp0${standaloneHtmlName}"
`;
fs.writeFileSync(path.join(stageDir, '启动游戏.bat'), batContent, 'utf-8');

// 3. Quick player guide txt
const guideTxt = `======================================================
  《八股弹反：AI 味粉碎机 // SLOP PARRY》 ${version}
======================================================

【启动方式】
  - 方式一（推荐）：直接双击「${standaloneHtmlName}」用浏览器打开即可游玩，无需联网、无需安装 Node.js！
  - 方式二（Windows）：双击「启动游戏.bat」自动在默认浏览器中启动。

【核心按键操作】
  - ✦ 黄光弹反（零硬直连弹）：Space / J / 鼠标左键
  - ✕ 红光极限闪避（子弹时间）：K / Shift / 鼠标右键
  - 💥 失衡处决 / 喧响大招：E（失衡时按 Space / 左键亦可）
  - ⚔ 主动快斩：F
  - ⏸ 暂停游戏：ESC / P

【四大 AI 天王 & 二阶段专属大招破招】
  1. CH-01 大肥鱼（DeepSeek）：雷霆大思考持续抽干 Token → 连弹 3 道黄色思考惊雷打断！
  2. CH-02 防御龙（ChatGPT）：全屏合规破折号矩阵 → 按「红光闪避 → 黄光弹反」交替破阵 3 拍！
  3. CH-03 极其猫（Gemini）：百万上下文幻觉风暴 → 无视分身干扰盯紧落点圈化解 3 波！
  4. CH-04 限流克（Claude）：检测到中文封号扫描 → 「中文红光」闪避藏 IP，「英文黄光」弹反装老外！

【项目主页】
  https://github.com/ayslks/SLOP_PARRY
`;
fs.writeFileSync(path.join(stageDir, '游玩说明.txt'), guideTxt, 'utf-8');

// 4. Zip portable folder cleanly cross-platform (PowerShell on Windows, zip on Linux/macOS)
fs.rmSync(zipPath, { force: true });
if (process.platform === 'win32') {
  execSync(
    `powershell -NoProfile -Command "Compress-Archive -Path '${stageDir}\\*' -DestinationPath '${zipPath}' -Force"`,
    { stdio: 'inherit' },
  );
} else {
  execSync(`zip -r "${zipPath}" .`, { cwd: stageDir, stdio: 'inherit' });
}

const zipSizeKb = (fs.statSync(zipPath).size / 1024).toFixed(1);
console.log(`[Package] Done! Created ${zipPath} (${zipSizeKb} KB)`);
