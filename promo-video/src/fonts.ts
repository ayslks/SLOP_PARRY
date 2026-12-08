import { loadFont as loadChakraPetch } from '@remotion/google-fonts/ChakraPetch';

const chakra = loadChakraPetch('normal', {
  weights: ['700'],
  subsets: ['latin'],
});

export const DISPLAY_FONT = `${chakra.fontFamily}, "Noto Sans SC", "Microsoft YaHei UI", "PingFang SC", "SimHei", sans-serif`;
export const MONO_FONT = `${chakra.fontFamily}, Consolas, monospace`;
