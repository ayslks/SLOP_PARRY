import type { AchievementDef, AchievementId } from './types';

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_blood',
    title: '首次去味',
    desc: '击败任意一位 AI 八股天王',
    icon: '⚔',
    color: '#D8FF00',
  },
  {
    id: 'tutorial_graduate',
    title: '打工人岗前毕业',
    desc: '完成新手训练场全部实战演练',
    icon: '🎓',
    color: '#00F0FF',
  },
  {
    id: 'no_damage_clear',
    title: '绝对纯净 · 无伤通关',
    desc: '承受 0 点伤害击败一位 Boss',
    icon: '🛡',
    color: '#D8FF00',
  },
  {
    id: 'all_perfect_parry',
    title: '只狼级刀感',
    desc: '通关且全场 0 普通格挡、完美弹反 ≥ 8 次',
    icon: '✦',
    color: '#FFE600',
  },
  {
    id: 'speedrun_demon',
    title: '极速拔网线',
    desc: '在 45 秒内粉碎一位 Boss',
    icon: '⚡',
    color: '#00F0FF',
  },
  {
    id: 'on_beat_virtuoso',
    title: '节拍共振大师',
    desc: '单局达成 ≥ 5 次踩拍完美弹反 (ON-BEAT)',
    icon: '🎵',
    color: '#FF4D9E',
  },
  {
    id: 'close_quarters_brawler',
    title: '近身贴脸压制',
    desc: '单局在「近身站位」完成 ≥ 6 次完美弹反',
    icon: '🔥',
    color: '#FF6B00',
  },
  {
    id: 'iron_posture',
    title: '架势不动如山',
    desc: '全场 0 次架势崩溃并击败 Boss',
    icon: '⛰',
    color: '#38BDF8',
  },
  {
    id: 'combo_15',
    title: '连弹不停歇',
    desc: '单局达到 15 HIT 以上连击',
    icon: '💥',
    color: '#FFE600',
  },
  {
    id: 'custom_slop_shredder',
    title: '自制八股粉碎机',
    desc: '在「自定义词库」模式中粉碎自己粘贴的 AI 废话',
    icon: '✂',
    color: '#A855F7',
  },
  {
    id: 'four_kings_cleared',
    title: '四大天王全扫荡',
    desc: '击败全部四位主频道 AI Boss（解锁真结局 CH-05）',
    icon: '👑',
    color: '#FFE600',
  },
  {
    id: 'omni_slop_vanquished',
    title: '终极真结局 · 缝合终结者',
    desc: '击败隐藏最终 Boss「CH-05 缝合总座」',
    icon: '🏆',
    color: '#D8FF00',
  },
  {
    id: 'one_hit_legend',
    title: '一击必杀传说',
    desc: '在「一击必杀 (1HP)」极限难度下击败任意 Boss',
    icon: '💀',
    color: '#FF2A4B',
  },
];

export const ACHIEVEMENT_MAP: Record<AchievementId, AchievementDef> = Object.fromEntries(
  ACHIEVEMENTS.map((a) => [a.id, a]),
) as Record<AchievementId, AchievementDef>;
