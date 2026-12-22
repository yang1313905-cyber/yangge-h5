import type {
  CampaignPrizeConfig,
  CityDealers,
  QuizQuestion,
  SheepPersona,
  SheepTypeId,
} from './types.ts';

export const SHEEP_TYPE_ORDER: readonly SheepTypeId[] = [
  'vibe',
  'explorer',
  'racer',
  'steady',
] as const;

/**
 * 活动核心配置（可按 12 月 28 日最终定稿一键修改奖品、名额、公众号与车型信息）
 */
export const CAMPAIGN_CONFIG: CampaignPrizeConfig = {
  campaignId: 'sdh-yangge-2027',
  campaignVersion: '2027-v3',
  consentVersion: '2027-privacy-v1',
  prizeName: '新大洲本田限量黑色抽绳包',
  totalQuota: 100,
  likesRequired: 10,
  prizeImageUrl: './images/prize-bag.jpg',
  deadlineHint: '2027 羊年新春限定活动 · 限量 100 只，先到先得，领完即止',
  officialAccountName: '新大洲本田',
  officialAccountId: 'SDH-HONDA',
};

// 原稿从左到右为绵羊、山羊、羚羊、岩羊。继续使用原来的四个计分 ID。
export const SHEEP_PERSONAS: Record<SheepTypeId, SheepPersona> = {
  vibe: {
    id: 'vibe',
    name: '绵羊型',
    badgeTitle: '温和感知者',
    shortTags: ['共情', '审美', '从容'],
    quote: '都行呀，你定。慢一点也没关系，好风景都要慢慢看。',
    description: [
      '你自带松弛的氛围感，习惯留意身边人的细微需求，待人真诚且有耐心。',
      '你不喜欢激烈争辩，并非没有主见，只是更看重关系与感受。',
      '你审美敏锐，选东西优先看质感、外观和适配度；比起硬核参数，更在意整体是否契合自己。做事沉稳细致，不追求速度，更看重完成质量。',
    ],
    mbtiCode: 'ENFP-Y',
    themeColor: '#b756a8',
    dimensionBase: { style: 96, adventure: 74, agility: 78, practical: 80 },
    vehicle: { modelCode: 'NS150LA', modelName: '新大洲本田 NS150LA', category: '优雅不解释 经典时尚场' },
  },
  steady: {
    id: 'steady',
    name: '山羊型',
    badgeTitle: '务实行动者',
    shortTags: ['执行', '务实', '抗压'],
    quote: '先做了再说。什么路都行，我是全能的。',
    description: [
      '你习惯用行动代替反复讨论，遇到问题更看重落地成本、维护便利性和长期实用性。',
      '你不喜欢空泛的情怀，更在意事情能否稳定推进、是否省心。',
      '你嘴上不一定会表达关心，却总会用实际行动提供支持；在团队中，你是能主动推动进度的人，擅长把想法变成结果。',
    ],
    mbtiCode: 'ISFJ-Y',
    themeColor: '#257eb0',
    dimensionBase: { style: 78, adventure: 76, agility: 80, practical: 98 },
    vehicle: { modelCode: 'NS150ES', modelName: '新大洲本田 NS150ES', category: '全能与生俱来 日常皆是主场' },
  },
  racer: {
    id: 'racer',
    name: '羚羊型',
    badgeTitle: '智享运动者',
    shortTags: ['好奇', '科技', '格局'],
    quote: '走走走。别问我下一步，我下一步才刚想好。',
    description: [
      '你天生对新鲜事物和智能科技保持好奇，反应快、感染力强，喜欢在变化和体验中找到乐趣。',
      '重复的流程容易让你失去状态，灵活的节奏、未知的路线和新鲜的玩法，更能激发你的行动力。',
      '你擅长快速融入人群，也懂得给自己留出空间；看似随性，真正需要帮忙时，你总会第一时间出现。',
    ],
    mbtiCode: 'ISTP-Y',
    themeColor: '#0066c8',
    dimensionBase: { style: 88, adventure: 86, agility: 97, practical: 72 },
    vehicle: { modelCode: 'NS150GX', modelName: '新大洲本田 NS150GX', category: '豪华运动派 智享新境界' },
  },
  explorer: {
    id: 'explorer',
    name: '岩羊型',
    badgeTitle: '旷野探索者',
    shortTags: ['自由', '探索', '硬核'],
    quote: '没事，我来。别人看到的是悬崖，我看到的是落脚点。',
    description: [
      '你有很强的韧性和判断力，面对复杂路况或未知挑战时不会急于退缩，更习惯先观察、寻找落点，再稳步向前。',
      '你不擅长说漂亮话，却愿意用实际行动解决问题。你的社交圈不大，但对认可的人足够真诚、可靠；',
      '比起平坦常规的道路，你更享受突破边界、发现新风景的过程。',
    ],
    mbtiCode: 'ENTJ-Y',
    themeColor: '#c9180c',
    dimensionBase: { style: 82, adventure: 98, agility: 88, practical: 84 },
    vehicle: { modelCode: 'NS150XC', modelName: '新大洲本田 NS150XC', category: '硬派不问路 探索任意野' },
  },
};

// 读屏文字与画面一致。按《羊年 H5 题目逻辑设定》P7–9 配置主、副类型及愿望题。
export const QUIZ_QUESTIONS: readonly QuizQuestion[] = [
  {
    id: 1,
    tag: '生活节奏：一个毫无计划的休息日',
    title: '在没有工作的休息日，睡到自然醒后。你会去做什么？',
    options: [
      { id: 'A', label: '起床拉开窗帘，惬意放松的收拾家务', sheepType: 'vibe', secondaryType: 'steady' },
      { id: 'B', label: '找出想去很久的店，喊上朋友后出门', sheepType: 'racer', secondaryType: 'vibe' },
      { id: 'C', label: '打开备忘录，认真规划今日份要做的事', sheepType: 'steady', secondaryType: 'explorer' },
      { id: 'D', label: '毫无目的的骑上车，独自闲逛', sheepType: 'explorer', secondaryType: 'racer' },
    ],
  },
  {
    id: 2,
    tag: '充电方式：连轴转一周之后',
    title: '连续高强度的工作告一段落后，你想怎么犒劳自己？',
    options: [
      { id: 'A', label: '约朋友喝酒唱歌，尽情释放后回家倒头就睡', sheepType: 'racer', secondaryType: 'vibe' },
      { id: 'B', label: '把待办事项重新梳理一遍，有条理地推进', sheepType: 'steady', secondaryType: 'vibe' },
      { id: 'C', label: '一个人出去骑车，逃离人群', sheepType: 'explorer', secondaryType: 'racer' },
      { id: 'D', label: '没什么不同，在家里做一些平常会做的事，按部就班的生活', sheepType: 'vibe', secondaryType: 'steady' },
    ],
  },
  {
    id: 3,
    tag: '消费决策：买一件要用很多年的东西',
    title: '买一件长期物件，影响你最终下单的决定性因素是什么？',
    options: [
      { id: 'A', label: '感觉很新鲜，很有趣！立刻买了！', sheepType: 'racer', secondaryType: 'vibe' },
      { id: 'B', label: '同类产品逐项比参数、比口碑，性价比最高才买。', sheepType: 'steady', secondaryType: 'explorer' },
      { id: 'C', label: '只看耐不耐用，极限条件下还扛得住就买，价格差不多就行。', sheepType: 'explorer', secondaryType: 'steady' },
      { id: 'D', label: '愿意为颜值买单，美丽就可以购买！', sheepType: 'vibe', secondaryType: 'racer' },
    ],
  },
  {
    id: 4,
    tag: '社交偏好：周五晚上的局',
    title: '周五晚上，你更想去哪个局？',
    options: [
      { id: 'A', label: '三五个熟人去经常去的饭馆，热闹畅聊', sheepType: 'explorer', secondaryType: 'racer' },
      { id: 'B', label: '窝在朋友温暖的家里，跟朋友、宠物共度', sheepType: 'vibe', secondaryType: 'explorer' },
      { id: 'C', label: '全是陌生人的玩乐局：万一有惊喜呢？', sheepType: 'racer', secondaryType: 'steady' },
      { id: 'D', label: '社交商务局，努力拓宽人脉', sheepType: 'steady', secondaryType: 'racer' },
    ],
  },
  {
    id: 5,
    tag: '2027 目标：哪个是你的第一目标？',
    title: '2027年，你最想实现的一个目标是什么？',
    tieBreakOnly: true,
    options: [
      { id: 'A', label: '颜值在线：拍照不用修，出门有精神～', sheepType: 'vibe' },
      { id: 'B', label: '身体扛造：少生病、吃得好、睡得香没烦恼！', sheepType: 'explorer' },
      { id: 'C', label: '家人安稳：家人和睦健康，平平淡淡的安稳', sheepType: 'steady' },
      { id: 'D', label: '说走就走：有随时可以出发奔赴远方的自由', sheepType: 'racer' },
    ],
  },
];

/**
 * 留资可选省市与新大洲本田体验门店列表（可在定稿时接入真实经销商接口或替换）
 */
export const CITY_DEALER_LIST: readonly CityDealers[] = [
  {
    province: '上海市',
    city: '上海市',
    dealers: ['新大洲本田上海青浦旗舰体验中心', '新大洲本田浦东新区授权专卖店', '新大洲本田闵行虹桥体验店'],
  },
  {
    province: '江苏省',
    city: '苏州市',
    dealers: ['新大洲本田苏州太仓品牌体验店', '新大洲本田苏州工业园区旗舰店', '新大洲本田昆山授权店'],
  },
  {
    province: '江苏省',
    city: '南京市',
    dealers: ['新大洲本田南京江宁旗舰店', '新大洲本田南京鼓楼授权专卖店'],
  },
  {
    province: '浙江省',
    city: '杭州市',
    dealers: ['新大洲本田杭州萧山形象旗舰店', '新大洲本田杭州余杭授权体验店', '新大洲本田杭州滨江店'],
  },
  {
    province: '广东省',
    city: '广州市',
    dealers: ['新大洲本田广州番禺旗舰体验中心', '新大洲本田广州白云授权专卖店'],
  },
  {
    province: '广东省',
    city: '深圳市',
    dealers: ['新大洲本田深圳龙华旗舰店', '新大洲本田深圳宝安体验中心'],
  },
  {
    province: '四川省',
    city: '成都市',
    dealers: ['新大洲本田成都高新品牌体验店', '新大洲本田成都武侯授权专卖店', '新大洲本田成都双流旗舰店'],
  },
  {
    province: '重庆市',
    city: '重庆市',
    dealers: ['新大洲本田重庆渝北摩旅旗舰中心', '新大洲本田重庆九龙坡授权店'],
  },
  {
    province: '北京市',
    city: '北京市',
    dealers: ['新大洲本田北京朝阳旗舰体验店', '新大洲本田北京昌平授权专卖店'],
  },
  {
    province: '天津市',
    city: '天津市',
    dealers: ['新大洲本田天津东丽旗舰体验店', '新大洲本田天津滨海新区授权店'],
  },
  {
    province: '湖北省',
    city: '武汉市',
    dealers: ['新大洲本田武汉洪山形象店', '新大洲本田武汉江汉授权专卖店'],
  },
  {
    province: '其他地区',
    city: '其他城市',
    dealers: ['就近安排当地新大洲本田官方授权门店联系'],
  },
];

export const MAIN_JUMP_FLOW = [
  { step: 0, id: 'home', label: '封面启程', route: '#/home' },
  { step: 1, id: 'quiz', label: '5题测羊格', route: '#/quiz/1' },
  { step: 2, id: 'result', label: '羊格&车型', route: '#/result' },
  { step: 3, id: 'share', label: '分享我的羊格', route: '#/share' },
  { step: 4, id: 'lead', label: '留资登记', route: '#/lead' },
  { step: 5, id: 'success', label: '领奖凭证', route: '#/success' },
] as const;

export const VEHICLE_MODEL_OPTIONS = SHEEP_TYPE_ORDER.map((id) => ({
  sheepType: id,
  modelCode: SHEEP_PERSONAS[id].vehicle.modelCode,
  modelName: SHEEP_PERSONAS[id].vehicle.modelName,
  category: SHEEP_PERSONAS[id].vehicle.category,
}));
