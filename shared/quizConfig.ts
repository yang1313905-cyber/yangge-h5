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
  campaignVersion: '2027-v1',
  consentVersion: '2027-privacy-v1',
  prizeName: '新大洲本田限量黑色抽绳包',
  totalQuota: 100,
  likesRequired: 10,
  prizeImageUrl: './images/prize-bag.jpg',
  deadlineHint: '2027 羊年新春限定活动 · 限量 100 只，先到先得，领完即止',
  officialAccountName: '新大洲本田',
  officialAccountId: 'SDH-HONDA',
};

/**
 * 4 种“羊格”人格 + 4 款新大洲本田匹配车型软植入配置
 * 注：车型以新大洲本田在售主力代表车型作为羊年限定推荐示例，定稿时可直接替换字段。
 */
export const SHEEP_PERSONAS: Record<SheepTypeId, SheepPersona> = {
  vibe: {
    id: 'vibe',
    name: '颜控漫游羊',
    mbtiCode: 'ENFP-Y',
    badgeTitle: '漫游美学派 · 街拍显眼包',
    shortTags: ['松弛感天花板', '自带审美滤镜', '浪漫生活家'],
    avatarUrl: './images/sheep-vibe.jpg',
    themeColor: '#D9436B',
    softBg: '#FFF0F4',
    fortuneTitle: '上上签 · 颜运爆棚 万事顺心',
    fortunePoem: '春风得意马蹄疾，羊年漫游皆大片',
    fortuneDesc:
      '2027 丁未羊年，你的好心情就是最强好运磁铁！所行皆有风景、所遇皆是温柔，街角咖啡香与高赞朋友圈全都被你拿捏。',
    personalityDesc:
      '不赶路、只感受路。比起“跑多远”，你更在意“这一程够不够好看、够不够自在”。你是朋友眼里审美在线的宝藏玩家，懂得把日常通勤过成浪漫剧场。',
    bestPartnerId: 'steady',
    bestPartnerNote: '你负责出片与浪漫，TA 负责贴心托底，绝配搭子',
    shareCopy:
      '测出我的 2027 羊格是【ENFP-Y 颜控漫游羊】！本命座驾匹配新大洲本田 NS125LA，新年签抽到“颜运爆棚·万事顺心”～求朋友们帮忙点满 10 个赞，冲击限量黑色抽绳包！',
    dimensionBase: {
      style: 96,
      adventure: 74,
      agility: 78,
      practical: 80,
    },
    vehicle: {
      modelCode: 'NS125LA',
      modelName: '新大洲本田 NS125LA',
      editionTag: '2027 羊年限定推荐 · 复古时尚踏板',
      category: '复古休旅踏板',
      tagline: '高颜值复古圆灯美学，随手一拍都是街拍主角',
      highlights: [
        '圆润经典复古造型与低饱和高级配色，出街自带回头率',
        '新一代 eSP 动力 + ACG 静音启动，清晨轻盈出发不打扰好心情',
        'SmartKey 无钥匙系统与贴心座桶空间，精致通勤一键搞定',
      ],
      matchReason:
        '懂生活审美的漫游羊，值得一台同样高颜值的复古搭子——停在咖啡馆门前，你和 NS125LA 本身就是风景。',
      accentColor: '#D9436B',
    },
  },
  explorer: {
    id: 'explorer',
    name: '破风领航羊',
    mbtiCode: 'ENTJ-Y',
    badgeTitle: '山海自由派 · 天生带队官',
    shortTags: ['说走就走', '掌控全场', '远方爱好者'],
    avatarUrl: './images/sheep-explorer.jpg',
    themeColor: '#E60012',
    softBg: '#FFF1F0',
    fortuneTitle: '上上签 · 纵横山海 一路生花',
    fortunePoem: '长风破浪会有时，羊年万里任纵横',
    fortuneDesc:
      '2027 丁未羊年，你的行动版图将迎来大突破！敢想敢冲、格局打开，每一次拧动油门都驶向新机遇，新年跨界破圈、一路领跑。',
    personalityDesc:
      '你的字典里没有“将就”和“宅着”。别人还在做攻略，你已经把路线标到了山顶日出。热爱自由的风，更享受前路尽在掌控的笃定感。',
    bestPartnerId: 'racer',
    bestPartnerNote: '同频高能组合，周末跑山探索从不爽约',
    shareCopy:
      '测出我的 2027 羊格是【ENTJ-Y 破风领航羊】！本命座驾匹配新大洲本田 NS150GX，新年抽到“纵横山海·一路生花”上上签！求赞满 10 个领官方限量黑色抽绳包～',
    dimensionBase: {
      style: 82,
      adventure: 98,
      agility: 88,
      practical: 84,
    },
    vehicle: {
      modelCode: 'NS150GX',
      modelName: '新大洲本田 NS150GX',
      editionTag: '2027 羊年限定推荐 · 跨界龙骨踏板',
      category: '跨界水冷龙骨踏板',
      tagline: '150cc 水冷四气门动力，城际穿梭与山海摩旅皆从容',
      highlights: [
        '150cc 水冷四气门动力平台，城郊奔赴动力充沛顺畅',
        '摇篮式中置龙骨车架 + 双通道 ABS & TCS，多路况稳稳掌控',
        '7 寸 TFT 全彩智能仪表 + 互联配置，导航与车况一眼尽览',
      ],
      matchReason:
        '天生爱探索的领航羊，需要强悍底盘与充沛水冷动力相伴——有 NS150GX 在，地图上没有去不了的远方。',
      accentColor: '#E60012',
    },
  },
  racer: {
    id: 'racer',
    name: '疾风先锋羊',
    mbtiCode: 'ISTP-Y',
    badgeTitle: '机甲锐意派 · 街头玩风家',
    shortTags: ['锋芒不藏', '果断飒爽', '拒绝平庸'],
    avatarUrl: './images/sheep-racer.jpg',
    themeColor: '#1E3A8A',
    softBg: '#EEF4FF',
    fortuneTitle: '上上签 · 锋芒尽显 捷报频传',
    fortunePoem: '飒沓流星快意行，羊年开挂抢先机',
    fortuneDesc:
      '2027 丁未羊年，你的锐气与果断就是通关密码！拒绝内耗与拖延，今年灵感爆发、办事利落，在自己的赛道上弯道超车、捷报连连。',
    personalityDesc:
      '酷是你的气场，爽是你的准则。对千篇一律毫无兴趣，你偏爱凌厉线条、精准操控响应以及人群中一眼就能认出的个性锋芒。',
    bestPartnerId: 'explorer',
    bestPartnerNote: '默契高能战友，一起把每个周末玩出速度感',
    shareCopy:
      '测出我的 2027 羊格是【ISTP-Y 疾风先锋羊】！匹配新大洲本田 NS125FX 裂刃，抽到“锋芒尽显·捷报频传”签！各位搭子点个赞凑齐 10 赞，冲官方限量黑色抽绳包！',
    dimensionBase: {
      style: 88,
      adventure: 86,
      agility: 97,
      practical: 72,
    },
    vehicle: {
      modelCode: 'NS125FX',
      modelName: '新大洲本田 NS125FX 裂刃',
      editionTag: '2027 羊年限定推荐 · 机甲运动踏板',
      category: '机甲运动踏板',
      tagline: '硬朗机甲折面造型，释放年轻锋芒与街头灵动操控',
      highlights: [
        '凌厉机甲折面先锋设计语言，打破常规、街头自带高辨识度',
        '灵巧车身调校与敏捷操控反馈，城市车流穿行游刃有余',
        '运动风驾乘姿态兼顾日常实用配置，酷飒骑行随时开场',
      ],
      matchReason:
        '不走寻常路的先锋羊，和凌厉机甲风的 NS125FX 裂刃一拍即合——出手利落，气场永远快人一步。',
      accentColor: '#1E3A8A',
    },
  },
  steady: {
    id: 'steady',
    name: '稳健享乐羊',
    mbtiCode: 'ISFJ-Y',
    badgeTitle: '实用松弛派 · 宝藏靠谱王',
    shortTags: ['靠谱定心丸', '满载烟火气', '从容享生活'],
    avatarUrl: './images/sheep-steady.jpg',
    themeColor: '#C27803',
    softBg: '#FFF8E6',
    fortuneTitle: '上上签 · 岁岁安稳 满载而归',
    fortunePoem: '喜气洋洋福满仓，羊年从容尽欢颜',
    fortuneDesc:
      '2027 丁未羊年，你的踏实与温暖将收获沉甸甸的回报！生活有条不紊、好运稳步进账，装得下烟火日常，也守得住每一份小确幸。',
    personalityDesc:
      '你是大家最信赖的宝藏伙伴。懂得在快节奏里保有一份松弛，选车与过日子一样：空间够能装、骑行够安稳，才能把热爱稳稳带在身边。',
    bestPartnerId: 'vibe',
    bestPartnerNote: '一稳一潮的黄金拍档，把平凡日常过出仪式感',
    shareCopy:
      '测出我的 2027 羊格是【ISFJ-Y 稳健享乐羊】！匹配新大洲本田 NS150ES 大平踏，抽到“岁岁安稳·满载而归”上上签！帮我点个赞集满 10 赞，领官方限量黑色抽绳包～',
    dimensionBase: {
      style: 78,
      adventure: 76,
      agility: 80,
      practical: 98,
    },
    vehicle: {
      modelCode: 'NS150ES',
      modelName: '新大洲本田 NS150ES',
      editionTag: '2027 羊年限定推荐 · 运动实用大平踏',
      category: '运动大平踏板',
      tagline: '宽敞平踏实用能装，兼顾 150 充沛动力与安稳驾乘',
      highlights: [
        '宽大实用平踏脚部空间，年货礼盒、日常采买、露营装备轻松安放',
        '150cc 动力平台配合双通道 ABS & TCS，通勤出游双重安心',
        '舒适气囊减震与全彩仪表，长短途骑行都稳健从容',
      ],
      matchReason:
        '把日子过得既踏实又享受的稳健羊，遇上大平踏 NS150ES——装下生活烟火，也稳稳承载周末自由。',
      accentColor: '#C27803',
    },
  },
};

/**
 * 6 道趣味“羊格”测试题（> KPI 要求的 4 道题）
 * 每道题严格对应 4 种羊格与 4 款车特征，且 A/B/C/D 映射顺序交错分布避免位置偏差。
 */
export const QUIZ_QUESTIONS: readonly QuizQuestion[] = [
  {
    id: 1,
    tag: 'Q1 · 新年第一程',
    title: '2027 羊年大年初一清晨，你要开启开年第一趟骑行，目的地怎么选？',
    subtitle: '凭第一直觉选择，测测你的开年骑行灵魂',
    options: [
      {
        id: 'A',
        label: '先去复古街区和氛围感咖啡馆打卡，拍一组开年九宫格大片',
        sheepType: 'vibe',
        traitHint: '颜控漫游 · 复古美学',
      },
      {
        id: 'B',
        label: '直奔郊外盘山公路追新年第一缕日出，把视野与格局一起打开',
        sheepType: 'explorer',
        traitHint: '破风领航 · 跨界远行',
      },
      {
        id: 'C',
        label: '带上给亲友准备的年货礼盒顺路拜年，再去湖边泡壶热茶晒太阳',
        sheepType: 'steady',
        traitHint: '稳健享乐 · 实用满载',
      },
      {
        id: 'D',
        label: '趁清晨街道畅通来一趟利落城市巡航，享受凌厉过弯的痛快感',
        sheepType: 'racer',
        traitHint: '疾风先锋 · 灵动操控',
      },
    ],
  },
  {
    id: 2,
    tag: 'Q2 · 新年运势签',
    title: '跨年钟声响起，如果能瞬间接住一道 2027 羊年好运签，你最想抽哪一张？',
    subtitle: '融入新年运势祝福，测测你最渴望的开年能量',
    options: [
      {
        id: 'A',
        label: '【山海通行签】说走就走的底气拉满，全年自由跨界无边界',
        sheepType: 'explorer',
        traitHint: '自由远方',
      },
      {
        id: 'B',
        label: '【满载丰收签】生活稳稳当当、口袋鼓鼓囊囊，平安顺遂常相伴',
        sheepType: 'steady',
        traitHint: '稳健丰收',
      },
      {
        id: 'C',
        label: '【高能开挂签】锐气全开、弯道超车，凡事抢占先机拿下主场',
        sheepType: 'racer',
        traitHint: '锋芒领先',
      },
      {
        id: 'D',
        label: '【颜值顺遂签】全年状态在线、灵感爆棚，所见皆是高赞好风景',
        sheepType: 'vibe',
        traitHint: '美学顺心',
      },
    ],
  },
  {
    id: 3,
    tag: 'Q3 · 本命座驾直觉',
    title: '挑选陪你闯荡 2027 的本命摩托车，第一眼最容易戳中你的是哪一点？',
    subtitle: '四种车辆特质直觉匹配，找到与你灵魂共振的搭档',
    options: [
      {
        id: 'A',
        label: '凌厉硬朗的机甲折面造型，停在街头必须一眼惊艳、绝不撞款',
        sheepType: 'racer',
        traitHint: '机甲运动感',
      },
      {
        id: 'B',
        label: '圆润复古的高级质感配色，静音启动丝滑出发，怎么拍都上镜',
        sheepType: 'vibe',
        traitHint: '复古高颜值',
      },
      {
        id: 'C',
        label: '宽敞能装的大平踏脚部空间，加双通道 ABS+TCS 稳稳护航',
        sheepType: 'steady',
        traitHint: '大平踏高实用',
      },
      {
        id: 'D',
        label: '150cc 水冷动力、中置龙骨车架和大屏导航，长途山路都能扛',
        sheepType: 'explorer',
        traitHint: '跨界水冷实力',
      },
    ],
  },
  {
    id: 4,
    tag: 'Q4 · 羊年聚会角色',
    title: '春节假期车友群临时发起“羊年迎春骑行局”，你在群里通常是哪种画风？',
    subtitle: 'MBTI 社交人格切片：看看你在队伍里扮演什么角色',
    options: [
      {
        id: 'A',
        label: '默默把天气、停车点、保温杯和补给清单安排妥当的靠谱担当',
        sheepType: 'steady',
        traitHint: '靠谱定心丸',
      },
      {
        id: 'B',
        label: '直接回个闪电表情“几点发车？集合点见！”，主打利落不拖泥带水',
        sheepType: 'racer',
        traitHint: '飒爽行动派',
      },
      {
        id: 'C',
        label: '火速甩出 3 家宝藏高颜值打卡点，并提醒大家穿红金元素更好出片',
        sheepType: 'vibe',
        traitHint: '氛围制造机',
      },
      {
        id: 'D',
        label: '顺手发一条百公里环山路线图：“别光坐着喝茶，我带队去山顶看云海！”',
        sheepType: 'explorer',
        traitHint: '天生带队官',
      },
    ],
  },
  {
    id: 5,
    tag: 'Q5 · 出行装备哲学',
    title: '趁着羊年好天气周末出游，你的车上与随身装备通常是怎样的画风？',
    subtitle: '从打包习惯看穿你的真实生活节奏',
    options: [
      {
        id: 'A',
        label: '墨镜、拍立得、丝巾和冰拿铁——装备可精简，仪式感与氛围绝不能少',
        sheepType: 'vibe',
        traitHint: '精致出街派',
      },
      {
        id: 'B',
        label: '蓝牙拉力盔、防风冲锋衣与运动相机——随时切换山海探索模式',
        sheepType: 'explorer',
        traitHint: '专业探险装备',
      },
      {
        id: 'C',
        label: '手机、钥匙加一副酷炫短手套轻装上阵——拒绝累赘，操控越轻越爽',
        sheepType: 'racer',
        traitHint: '轻装极速派',
      },
      {
        id: 'D',
        label: '露营椅、保温壶、伴手礼通通带上——车能装得下，心情才最踏实',
        sheepType: 'steady',
        traitHint: '满载舒适派',
      },
    ],
  },
  {
    id: 6,
    tag: 'Q6 · 压轴开运祝福',
    title: '最后一步！选一句最戳你的 2027 羊年开运座右铭，作为朋友圈开年宣言：',
    subtitle: '本句将注入你的专属羊格运势签（并在分数打平时一锤定音）',
    options: [
      {
        id: 'A',
        label: '“2027 喜气洋洋、稳稳当当，把热爱与好运通通满载回家！”',
        sheepType: 'steady',
        traitHint: '稳健满载祝福',
      },
      {
        id: 'B',
        label: '“2027 扬眉吐气、美美出发，把平凡日常骑成浪漫大片！”',
        sheepType: 'vibe',
        traitHint: '浪漫美学祝福',
      },
      {
        id: 'C',
        label: '“2027 步履不停、破风领航，山海远方皆是我的主场！”',
        sheepType: 'explorer',
        traitHint: '破风远行祝福',
      },
      {
        id: 'D',
        label: '“2027 锋芒全开、一骑绝尘，新一年就要玩得比风更痛快！”',
        sheepType: 'racer',
        traitHint: '先锋开挂祝福',
      },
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
  { step: 1, id: 'quiz', label: '6题测羊格', route: '#/quiz/1' },
  { step: 2, id: 'result', label: '羊格&车型', route: '#/result' },
  { step: 3, id: 'share', label: '集赞海报', route: '#/share' },
  { step: 4, id: 'lead', label: '留资登记', route: '#/lead' },
  { step: 5, id: 'success', label: '领奖凭证', route: '#/success' },
] as const;

export const VEHICLE_MODEL_OPTIONS = SHEEP_TYPE_ORDER.map((id) => ({
  sheepType: id,
  modelCode: SHEEP_PERSONAS[id].vehicle.modelCode,
  modelName: SHEEP_PERSONAS[id].vehicle.modelName,
  category: SHEEP_PERSONAS[id].vehicle.category,
}));
