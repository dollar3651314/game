/**
 * 游戏配置（非密钥，可以提交到仓库）。
 * 上线前需要运营方在抖音开放平台后台拿到以下信息后填写：
 *  - 广告位 ID：开放平台 → 流量主/广告 → 新建激励视频、插屏广告位
 *  - 著作权登记号：软著下证后填写，会显示在开始页的健康游戏忠告下方
 * 小游戏 AppID 不在这里，已填在 platform/douyin/project.config.json（构建时可用环境变量 DOUYIN_APPID 覆盖）。
 */
export const CONFIG = {
  title: '别按常理来',
  ads: {
    /** 激励视频广告位 ID（空字符串 = 未配置，提示功能会免费发放） */
    rewardedVideoAdUnitId: '',
    /** 插屏广告位 ID（空字符串 = 不展示插屏） */
    interstitialAdUnitId: '',
    /** 每通过几关最多弹一次插屏（另受平台频控约束，见 game/adPolicy.ts） */
    interstitialEveryNLevels: 3,
  },
  copyright: {
    /** 计算机软件著作权登记号，例如「2027SR0000000」；留空时开始页显示占位文字 */
    registrationNo: '',
    /** 著作权人/运营方展示名（可留空） */
    holder: '',
  },
  share: {
    title: '别按常理来：第一关就有人数错了，你能过几关？',
  },
} as const;

/** 健康游戏忠告（国家新闻出版署要求的标准文本） */
export const HEALTH_ADVICE: readonly string[] = [
  '抵制不良游戏，拒绝盗版游戏。',
  '注意自我保护，谨防受骗上当。',
  '适度游戏益脑，沉迷游戏伤身。',
  '合理安排时间，享受健康生活。',
];
