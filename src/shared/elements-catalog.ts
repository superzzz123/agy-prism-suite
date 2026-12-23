// 完整 118 号化学元素百科与 4 档推理力度共享配置（供 MCP App 与 Layer 2 Model Lab 共用）

import { normalizePluginLocale } from '../i18n/locale-utils.js';

export type HeatLevel = 'low' | 'medium' | 'high' | 'xhigh';

export interface HeatSpec {
  id: HeatLevel;
  label: string;
  shortLabel: string;
  desc: string;
  matchRegex: RegExp;
}

export const HEAT_SPECS: HeatSpec[] = [
  { id: 'low', label: 'Low', shortLabel: 'Low', desc: '极速低延迟响应', matchRegex: /\blow\b|minimal/i },
  { id: 'medium', label: 'Medium', shortLabel: 'Med', desc: '均衡日常思考', matchRegex: /\bmedium\b|\bmed\b/i },
  { id: 'high', label: 'High', shortLabel: 'High', desc: '深度复杂推理', matchRegex: /(?<!extra[\s_-]+)\bhigh\b/i },
  { id: 'xhigh', label: 'Extra High', shortLabel: 'XHigh', desc: '极限架构与深度推导', matchRegex: /extra\s*high|\bextra\b|\bxhigh\b|\bmax\b/i }
];

export interface ElementInfo {
  z: number;
  symbol: string;
  zhName: string;
  enName: string;
  mass: string;
  row: number;
  col: number;
  family: 'core' | 'alkali' | 'halogen' | 'noble' | 'radioactive' | 'metal' | 'other';
  familyLabel: string;
  intro: string;
  radioactive: boolean;
  heavy: boolean;
}

export interface FeaturedModelElement {
  symbol: string;
  tone: 'mint' | 'violet' | 'coral' | 'amber' | 'sky';
  color: string;
  accent: string;
  displayName: string;
  familyKey: string;
  matchRegex: RegExp;
  excludeRegex?: RegExp;
}

export const FEATURED_MODEL_ELEMENTS: FeaturedModelElement[] = [
  {
    symbol: 'Ne',
    tone: 'coral',
    color: '#e36e45',
    accent: '#f7a588',
    displayName: 'Gemini 4 Neon',
    familyKey: 'neon',
    matchRegex: /gemini.*neon|\bneon\b/i,
    excludeRegex: /orchestrator/i
  },
  {
    symbol: 'C',
    tone: 'violet',
    color: '#8b5cf6',
    accent: '#c4b5fd',
    displayName: 'Gemini 4 Carbon',
    familyKey: 'carbon',
    matchRegex: /gemini.*carbon|\bcarbon\b/i,
    excludeRegex: /orchestrator/i
  },
  {
    symbol: 'Ar',
    tone: 'mint',
    color: '#14b8a6',
    accent: '#5eead4',
    displayName: 'Gemini 4 Argon',
    familyKey: 'argon',
    matchRegex: /gemini.*argon|\bargon\b/i,
    excludeRegex: /orchestrator/i
  },
  {
    symbol: 'H',
    tone: 'sky',
    color: '#38bdf8',
    accent: '#7dd3fc',
    displayName: 'Gemini 4 Hydrogen',
    familyKey: 'hydrogen',
    matchRegex: /gemini.*hydrogen|\bhydrogen\b|flash[-_\s]?lite/i,
    excludeRegex: /orchestrator/i
  },
  {
    symbol: 'He',
    tone: 'sky',
    color: '#7dd3fc',
    accent: '#bae6fd',
    displayName: 'Gemini Helium',
    familyKey: 'helium',
    matchRegex: /gemini.*helium|\bhelium\b/i,
    excludeRegex: /orchestrator/i
  },
  {
    symbol: 'F',
    tone: 'sky',
    color: '#06b6d4',
    accent: '#67e8f9',
    displayName: 'Gemini 3.8 Flash',
    familyKey: 'flash',
    matchRegex: /\bflash\b/i,
    excludeRegex: /lite/i
  },
  {
    symbol: 'O',
    tone: 'amber',
    color: '#f59e0b',
    accent: '#fde68a',
    displayName: 'Orchestrator 编排器',
    familyKey: 'orchestrator',
    matchRegex: /orchestrator/i
  },
  {
    symbol: 'Kr',
    tone: 'violet',
    color: '#a855f7',
    accent: '#d8b4fe',
    displayName: 'Claude Opus',
    familyKey: 'opus',
    matchRegex: /claude.*opus|\bopus\b/i
  },
  {
    symbol: 'Si',
    tone: 'mint',
    color: '#10b981',
    accent: '#6ee7b7',
    displayName: 'Claude Sonnet',
    familyKey: 'sonnet',
    matchRegex: /claude.*sonnet|\bsonnet\b/i
  },
  {
    symbol: 'Xe',
    tone: 'amber',
    color: '#eab308',
    accent: '#fef08a',
    displayName: 'GPT-OSS / 第三方',
    familyKey: 'gpt',
    matchRegex: /gpt|o3|o4|oss/i
  }
];

/** 思考等级催化剂元素：投入此类元素时自动联动切换对应思考强度 */
export const THINKING_CATALYST_MAP: Record<string, { heat: HeatLevel; label: string }> = {
  N: { heat: 'low', label: '轻盈惰化 · 切至 Low' },
  B: { heat: 'medium', label: '稳态均衡 · 切至 Medium' },
  Mg: { heat: 'medium', label: '平衡催化 · 切至 Medium' },
  Al: { heat: 'medium', label: '日常均衡 · 切至 Medium' },
  Ti: { heat: 'high', label: '高强增压 · 切至 High' },
  Fe: { heat: 'high', label: '深度催化 · 切至 High' },
  Co: { heat: 'high', label: '蓝焰推理 · 切至 High' },
  Au: { heat: 'high', label: '高阶熔炼 · 切至 High' },
  Pt: { heat: 'xhigh', label: '超频催化 · 切至 Extra High' },
  W: { heat: 'xhigh', label: '极温聚焦 · 切至 Extra High' },
  Ir: { heat: 'xhigh', label: '极限推导 · 切至 Extra High' }
};

export const EXTRA_MODEL_FALLBACK_SYMBOLS = ['Ge', 'Cu', 'Zn', 'Ag', 'Sn', 'Ga', 'Zr', 'Nb'] as const;

export const FEATURED_SYMBOL_SET = new Set(FEATURED_MODEL_ELEMENTS.map((e) => e.symbol));
export const FEATURED_BY_SYMBOL = new Map(FEATURED_MODEL_ELEMENTS.map((e) => [e.symbol, e]));
export const ALKALI_SYMBOLS = new Set(['Li', 'Na', 'K', 'Rb', 'Cs', 'Fr']);
export const HALOGEN_SYMBOLS = new Set(['F', 'Cl', 'Br', 'I', 'At', 'Ts']);
export const NOBLE_SYMBOLS = new Set(['He', 'Ne', 'Ar', 'Kr', 'Xe', 'Rn', 'Og']);
export const RADIOACTIVE_SYMBOLS = new Set([
  'Tc', 'Pm', 'Po', 'At', 'Rn', 'Fr', 'Ra', 'Ac', 'Th', 'Pa', 'U', 'Np', 'Pu', 'Am', 'Cm',
  'Bk', 'Cf', 'Es', 'Fm', 'Md', 'No', 'Lr', 'Rf', 'Db', 'Sg', 'Bh', 'Hs', 'Mt', 'Ds', 'Rg',
  'Cn', 'Nh', 'Fl', 'Mc', 'Lv', 'Ts', 'Og'
]);
export const HEAVY_SYMBOLS = new Set(['Fe', 'Cu', 'Zn', 'Ag', 'W', 'Os', 'Ir', 'Pt', 'Au', 'Hg', 'Pb']);

type RawEl = [number, string, string, string, string, number, number, string, string];

const RAW_ELEMENTS: RawEl[] = [
  [1,'H','氢','Hydrogen','1.008',1,1,'非金属','宇宙最轻且最丰富的元素，恒星核聚变的起点，象征极速轻盈响应。'],
  [2,'He','氦','Helium','4.003',1,18,'稀有气体','极其稳定的惰性轻气体，沸点全宇宙最低，适合冷静高速任务。'],
  [3,'Li','锂','Lithium','6.94',2,1,'碱金属','最轻的金属，储能密度极高，遇水反应剧烈。'],
  [4,'Be','铍','Beryllium','9.012',2,2,'碱土金属','轻质高刚度金属，常用于航天望远镜镜坯与 X 射线窗。'],
  [5,'B','硼','Boron','10.81',2,13,'类金属','高硬度耐高温，是硼硅实验玻璃烧瓶的核心成分。'],
  [6,'C','碳','Carbon','12.01',2,14,'非金属','生命与有机世界的骨架，从柔软石墨到璀璨金刚石皆由其构筑。'],
  [7,'N','氮','Nitrogen','14.01',2,15,'非金属','占地球大气约 78%，液氮常用于超导与低温冷却。'],
  [8,'O','氧','Oxygen','16.00',2,16,'非金属','强氧化性与生命呼吸之源，助燃几乎一切剧烈化学反应。'],
  [9,'F','氟','Fluorine','19.00',2,17,'卤素','电负性最强、最凶猛的非金属，几乎能与所有元素发生剧烈反应。'],
  [10,'Ne','氖','Neon','20.18',2,18,'稀有气体','通电绽放炽热红橙霓虹光芒，象征主力旗舰级创造力与锋芒。'],
  [11,'Na','钠','Sodium','22.99',3,1,'碱金属','质软银白金属，遇水即剧烈燃烧爆响并释放耀眼黄光。'],
  [12,'Mg','镁','Magnesium','24.31',3,2,'碱土金属','燃烧时发出刺目白光，广泛用于轻量化合金与光学闪光。'],
  [13,'Al','铝','Aluminium','26.98',3,13,'贫金属','地壳最丰富的金属，表面致密氧化膜赋予其卓越抗蚀性。'],
  [14,'Si','硅','Silicon','28.09',3,14,'类金属','现代芯片、人工智能算力与石英玻璃的基石元素。'],
  [15,'P','磷','Phosphorus','30.97',3,15,'非金属','白磷在空气中极易自燃发微光，亦是 DNA 骨架关键成分。'],
  [16,'S','硫','Sulfur','32.06',3,16,'非金属','火山口常见的明黄色结晶，燃烧产生独特蓝色火焰。'],
  [17,'Cl','氯','Chlorine','35.45',3,17,'卤素','黄绿色强氧化性活性气体，与碱金属相遇瞬间剧烈化合。'],
  [18,'Ar','氩','Argon','39.95',3,18,'稀有气体','稳定的保护气体，通电呈冷冽青紫微光，适合可靠高频编排。'],
  [19,'K','钾','Potassium','39.10',4,1,'碱金属','比钠更活泼，落水即燃起丁香紫色火焰并迸裂火花。'],
  [20,'Ca','钙','Calcium','40.08',4,2,'碱土金属','构筑骨骼与大理石的坚固结构元素。'],
  [21,'Sc','钪','Scandium','44.96',4,3,'过渡金属','航空级铝钪合金的关键强化微量金属。'],
  [22,'Ti','钛','Titanium','47.87',4,4,'过渡金属','高强轻质耐蚀的航天金属，拥有冷冽金属光泽。'],
  [23,'V','钒','Vanadium','50.94',4,5,'过渡金属','赋予特种钢材极强韧性，离子溶液可呈现五彩斑斓色泽。'],
  [24,'Cr','铬','Chromium','52.00',4,6,'过渡金属','硬度极高的金属，红宝石与祖母绿的迷人色泽皆源自它。'],
  [25,'Mn','锰','Manganese','54.94',4,7,'过渡金属','炼钢脱氧与高能电池正极不可或缺的过渡金属。'],
  [26,'Fe','铁','Iron','55.85',4,8,'过渡金属','恒星核聚变的终点元素，构筑现代文明的钢铁脊梁。'],
  [27,'Co','钴','Cobalt','58.93',4,9,'过渡金属','赋予釉料深邃钴蓝色泽，也是高温涡轮合金核心成分。'],
  [28,'Ni','镍','Nickel','58.69',4,10,'过渡金属','耐蚀且具铁磁性，常与铁共同构成行星地核。'],
  [29,'Cu','铜','Copper','63.55',4,11,'过渡金属','优异的导电导热红铜金属，承载电能与信号高速流动。'],
  [30,'Zn','锌','Zinc','65.38',4,12,'过渡金属','常用于镀层防腐与精密压铸合金。'],
  [31,'Ga','镓','Gallium','69.72',4,13,'贫金属','熔点仅 29.8°C，放在掌心即化为液态金属，也是半导体核心。'],
  [32,'Ge','锗','Germanium','72.63',4,14,'类金属','世界上第一只晶体管的诞生地，红外光学镜片良材。'],
  [33,'As','砷','Arsenic','74.92',4,15,'类金属','砷化镓高频射频芯片的核心掺杂元素。'],
  [34,'Se','硒','Selenium','78.97',4,16,'非金属','具备独特光电导效应，光线下导电能力剧增。'],
  [35,'Br','溴','Bromine','79.90',4,17,'卤素','常温下唯一的深红棕色液态非金属，挥发性与活性极强。'],
  [36,'Kr','氪','Krypton','83.80',4,18,'稀有气体','电离闪耀锐利紫白强光，曾用于定义国际“米”基准，象征深度推理。'],
  [37,'Rb','铷','Rubidium','85.47',5,1,'碱金属','超精密原子钟心脏元素，遇空气即可自燃。'],
  [38,'Sr','锶','Strontium','87.62',5,2,'碱土金属','焰色反应呈深绯红，常用于烟花与超高精度光晶格钟。'],
  [39,'Y','钇','Yttrium','88.91',5,3,'过渡金属','YAG 固体激光晶体与高温超导陶瓷核心成员。'],
  [40,'Zr','锆','Zirconium','91.22',5,4,'过渡金属','耐极端高温腐蚀，氧化锆人造钻石折射率极高。'],
  [41,'Nb','铌','Niobium','92.91',5,5,'过渡金属','粒子对撞机与核磁共振超导磁体关键材料。'],
  [42,'Mo','钼','Molybdenum','95.95',5,6,'过渡金属','高熔点难熔金属，可在炽热环境下保持结构刚性。'],
  [43,'Tc','锝','Technetium','[98]',5,7,'过渡金属','首个由人工合成的放射性过渡元素，用于医学显像。'],
  [44,'Ru','钌','Ruthenium','101.1',5,8,'过渡金属','铂族贵金属催化剂，可显著提升芯片互连与磁盘密度。'],
  [45,'Rh','铑','Rhodium','102.9',5,9,'过渡金属','极高反射率与极度稀有的银白贵金属。'],
  [46,'Pd','钯','Palladium','106.4',5,10,'过渡金属','能吸收自身体积数百倍氢气，顶级催化贵金属。'],
  [47,'Ag','银','Silver','107.9',5,11,'过渡金属','全元素导电率与光学反射率冠军。'],
  [48,'Cd','镉','Cadmium','112.4',5,12,'过渡金属','量子点色彩调控与核反应堆中子吸收控制棒材质。'],
  [49,'In','铟','Indium','114.8',5,13,'贫金属','柔软低熔点金属，氧化铟锡透明导电膜撑起触控屏。'],
  [50,'Sn','锡','Tin','118.7',5,14,'贫金属','电子焊料核心金属，低温下可发生奇特“锡疫”相变。'],
  [51,'Sb','锑','Antimony','121.8',5,15,'类金属','凝固时体积微膨，常用于精密铸造与阻燃材料。'],
  [52,'Te','碲','Tellurium','127.6',5,16,'类金属','热电制冷芯片与相变存储器的关键成员。'],
  [53,'I','碘','Iodine','126.9',5,17,'卤素','紫黑色金属光泽片晶，受热直接升华为瑰丽紫色蒸汽。'],
  [54,'Xe','氙','Xenon','131.3',5,18,'稀有气体','深空离子推进器工质与高强闪光灯核心，代表跨界融合能力。'],
  [55,'Cs','铯','Cesium','132.9',6,1,'碱金属','金黄色极活泼金属，定义国际“秒”基准，遇水剧烈爆炸。'],
  [56,'Ba','钡','Barium','137.3',6,2,'碱土金属','焰色翠绿，硫酸钡广泛用于医学 X 光造影。'],
  [72,'Hf','铪','Hafnium','178.5',6,4,'过渡金属','现代先进制程晶体管高介电栅极（High-K）功臣。'],
  [73,'Ta','钽','Tantalum','180.9',6,5,'过渡金属','抗强酸侵蚀之王，高可靠固态电容常用材质。'],
  [74,'W','钨','Tungsten','183.8',6,6,'过渡金属','纯金属最高熔点（3422°C），坚硬沉重的耐火之王。'],
  [75,'Re','铼','Rhenium','186.2',6,7,'过渡金属','最稀有的难熔金属之一，护航喷气发动机高温叶片。'],
  [76,'Os','锇','Osmium','190.2',6,8,'过渡金属','自然界密度最高的致密蓝灰贵金属。'],
  [77,'Ir','铱','Iridium','192.2',6,9,'过渡金属','极度耐腐蚀的陨石指纹元素，见证了白垩纪小行星撞击。'],
  [78,'Pt','铂','Platinum','195.1',6,10,'过渡金属','沉稳高贵的催化剂之王，历久弥新不易氧化。'],
  [79,'Au','金','Gold','197.0',6,11,'过渡金属','延展性极致的璀璨贵金属，中子星并合铸就的永恒光芒。'],
  [80,'Hg','汞','Mercury','200.6',6,12,'过渡金属','常温下唯一的液态金属，表面张力极强如银珠滚动。'],
  [81,'Tl','铊','Thallium','204.4',6,13,'贫金属','柔软蓝灰金属，特定光谱呈鲜明翠绿色。'],
  [82,'Pb','铅','Lead','207.2',6,14,'贫金属','致密柔软，出色的电离辐射与声波屏蔽屏障。'],
  [83,'Bi','铋','Bismuth','209.0',6,15,'贫金属','缓慢结晶时能长出阶梯状彩虹氧化膜几何晶体。'],
  [84,'Po','钋','Polonium','[209]',6,16,'放射性类金属','居里夫人发现的高能 α 放射性元素，微克即可炽热发光。'],
  [85,'At','砹','Astatine','[210]',6,17,'放射性卤素','地壳中最稀有的天然放射性卤素，瞬息衰变。'],
  [86,'Rn','氡','Radon','[222]',6,18,'放射性稀有气体','致密放射性惰性气体，低温凝固时会发出暗红磷光。'],
  [87,'Fr','钫','Francium','[223]',7,1,'放射性碱金属','半衰期仅 22 分钟的极端活泼碱金属，极度狂暴不稳。'],
  [88,'Ra','镭','Radium','[226]',7,2,'放射性碱土金属','黑暗中自发泛起幽蓝微光的强放射性碱土金属。'],
  [104,'Rf','𬬻','Rutherfordium','[267]',7,4,'超重元素','人工合成超重过渡元素，向原子核物理之父卢瑟福致敬。'],
  [105,'Db','𬭊','Dubnium','[268]',7,5,'超重元素','实验室粒子加速器碰撞诞生的短寿命超重核。'],
  [106,'Sg','𬭳','Seaborgium','[269]',7,6,'超重元素','以核化学泰斗西博格命名的超重金属元素。'],
  [107,'Bh','𬭛','Bohrium','[270]',7,7,'超重元素','致敬量子力学奠基人玻尔的极端不稳定超重核。'],
  [108,'Hs','𬭶','Hassium','[277]',7,8,'超重元素','推测密度极高的超重元素，仅存数秒即裂变。'],
  [109,'Mt','鿏','Meitnerium','[278]',7,9,'超重元素','致敬核裂变先驱迈特纳的人工超重元素。'],
  [110,'Ds','𫟼','Darmstadtium','[281]',7,10,'超重元素','毫秒级衰变的高能人工合成元素。'],
  [111,'Rg','𬬭','Roentgenium','[282]',7,11,'超重元素','致敬 X 射线发现者伦琴的超重贵金属族成员。'],
  [112,'Cn','鿔','Copernicium','[285]',7,12,'超重元素','相对论效应极强，推测常温可能呈气态的奇特超重金属。'],
  [113,'Nh','鿭','Nihonium','[286]',7,13,'超重元素','亚洲团队首次命名的超重元素，寿命以秒计。'],
  [114,'Fl','𫓧','Flerovium','[289]',7,14,'超重元素','靠近理论“稳定岛”边缘的高能超重核。'],
  [115,'Mc','镆','Moscovium','[290]',7,15,'超重元素','瞬息之间释放 α 粒子链式衰变的超重元素。'],
  [116,'Lv','𫟷','Livermorium','[293]',7,16,'超重元素','极不稳定的超重氧族成员，仅存数十毫秒。'],
  [117,'Ts','鿬','Tennessine','[294]',7,17,'超重卤素','元素周期表最重的卤素位超重核，易失稳裂解。'],
  [118,'Og','鿫','Oganesson','[294]',7,18,'超重稀有位','已知原子序数之巅（118 号），强烈相对论效应令其极度狂暴难测！'],
  [57,'La','镧','Lanthanum','138.9',8,3,'镧系稀土','镧系之首，高折射率低色散专业相机镜头玻璃功臣。'],
  [58,'Ce','铈','Cerium','140.1',8,4,'镧系稀土','最丰富的稀土，精密光学玻璃抛光与打火石火源。'],
  [59,'Pr','镨','Praseodymium','140.9',8,5,'镧系稀土','护目镜黄绿滤光玻璃与高强磁体添加剂。'],
  [60,'Nd','钕','Neodymium','144.2',8,6,'镧系稀土','钕铁硼永磁之王，支撑现代电机与声学器件。'],
  [61,'Pm','钷','Promethium','[145]',8,7,'放射性稀土','镧系中唯一的强放射性核素，以盗火者普罗米修斯命名。'],
  [62,'Sm','钐','Samarium','150.4',8,8,'镧系稀土','耐高温钐钴永磁体的核心稀土元素。'],
  [63,'Eu','铕','Europium','152.0',8,9,'镧系稀土','紫外光下绽放极纯正红光与蓝光，防伪荧光标配。'],
  [64,'Gd','钆','Gadolinium','157.3',8,10,'镧系稀土','极高磁矩与热中子吸收截面，MRI 造影剂核心。'],
  [65,'Tb','铽','Terbium','158.9',8,11,'镧系稀土','纯正翠绿荧光粉与超磁致伸缩材料关键元素。'],
  [66,'Dy','镝','Dysprosium','162.5',8,12,'镧系稀土','防止高性能永磁体在高温下退磁的守护稀土。'],
  [67,'Ho','钬','Holmium','164.9',8,13,'镧系稀土','天然元素中磁矩最强，常用于精密医用激光器。'],
  [68,'Er','铒','Erbium','167.3',8,14,'镧系稀土','掺铒光纤放大器让跨越海洋的互联网光脉冲永不衰减。'],
  [69,'Tm','铥','Thulium','168.9',8,15,'镧系稀土','稀土家族最稀有成员之一，用于便携微焦点射线源。'],
  [70,'Yb','镱','Ytterbium','173.0',8,16,'镧系稀土','超高功率光纤激光器与光晶格原子钟优选元素。'],
  [71,'Lu','镥','Lutetium','175.0',8,17,'镧系稀土','镧系中最致密坚硬，用于 PET 医学闪烁晶体。'],
  [89,'Ac','锕','Actinium','[227]',9,3,'锕系放射性','锕系之首，在暗处泛起清冷蓝白切伦科夫式微光。'],
  [90,'Th','钍','Thorium','232.0',9,4,'锕系放射性','丰度高于铀的下一代熔盐核能潜力燃料。'],
  [91,'Pa','镤','Protactinium','231.0',9,5,'锕系放射性','极其稀有且具强放射性的过渡锕系金属。'],
  [92,'U','铀','Uranium','238.0',9,6,'锕系放射性','经典裂变核燃料，过量聚集或高温混配瞬间引爆链式反应！'],
  [93,'Np','镎','Neptunium','[237]',9,7,'锕系放射性','首个超铀元素，以海王星命名。'],
  [94,'Pu','钚','Plutonium','[244]',9,8,'锕系放射性','深空探测器核电池核心，亦是极度危险的临界炸炉催化剂！'],
  [95,'Am','镅','Americium','[243]',9,9,'锕系放射性','极微量隐藏于离子式烟雾报警器中的放射性元素。'],
  [96,'Cm','锔','Curium','[247]',9,10,'锕系放射性','致敬居里夫妇，火星车 α 粒子 X 射线光谱仪核心。'],
  [97,'Bk','锫','Berkelium','[247]',9,11,'锕系放射性','合成更重超铀元素的关键靶材。'],
  [98,'Cf','锎','Californium','[251]',9,12,'锕系放射性','超强中子发射源，微克级即可点亮反应堆启动中子。'],
  [99,'Es','锿','Einsteinium','[252]',9,13,'锕系放射性','致敬爱因斯坦，在强放射性蓝光中急速衰变。'],
  [100,'Fm','镄','Fermium','[257]',9,14,'锕系放射性','致敬核反应堆先驱费米的百号人工元素。'],
  [101,'Md','钔','Mendelevium','[258]',9,15,'锕系放射性','向元素周期表缔造者门捷列夫致敬的第 101 号元素。'],
  [102,'No','锘','Nobelium','[259]',9,16,'锕系放射性','以诺贝尔命名的短寿命人工锕系核素。'],
  [103,'Lr','铹','Lawrencium','[266]',9,17,'锕系放射性','锕系压轴元素，以回旋加速器发明者劳伦斯命名。']
];

function classifyFamily(s: string): ElementInfo['family'] {
  if (RADIOACTIVE_SYMBOLS.has(s)) return 'radioactive';
  if (FEATURED_SYMBOL_SET.has(s)) return 'core';
  if (ALKALI_SYMBOLS.has(s)) return 'alkali';
  if (HALOGEN_SYMBOLS.has(s)) return 'halogen';
  if (NOBLE_SYMBOLS.has(s)) return 'noble';
  if (HEAVY_SYMBOLS.has(s)) return 'metal';
  return 'other';
}

export const ALL_ELEMENTS: ElementInfo[] = RAW_ELEMENTS.map(
  ([z, symbol, zhName, enName, mass, row, col, familyLabel, intro]) => ({
    z,
    symbol,
    zhName,
    enName,
    mass,
    row,
    col,
    family: classifyFamily(symbol),
    familyLabel,
    intro,
    radioactive: RADIOACTIVE_SYMBOLS.has(symbol),
    heavy: HEAVY_SYMBOLS.has(symbol)
  })
);

const HEAT_DESC_I18N: Record<HeatLevel, readonly [string, string]> = {
  low: ['極速低延遲回應', 'Ultra-fast, low-latency response'],
  medium: ['均衡日常思考', 'Balanced everyday thinking'],
  high: ['深度複雜推理', 'Deep complex reasoning'],
  xhigh: ['極限架構與深度推導', 'Maximum architecture & deep reasoning']
};

const CATALYST_LABEL_I18N: Record<string, readonly [string, string]> = {
  N: ['輕盈惰化 · 切至 Low', 'Light Inerting · Switch to Low'],
  B: ['穩態均衡 · 切至 Medium', 'Steady Balance · Switch to Medium'],
  Mg: ['平衡催化 · 切至 Medium', 'Balanced Catalyst · Switch to Medium'],
  Al: ['日常均衡 · 切至 Medium', 'Daily Balance · Switch to Medium'],
  Ti: ['高強增壓 · 切至 High', 'High-Strength Boost · Switch to High'],
  Fe: ['深度催化 · 切至 High', 'Deep Catalyst · Switch to High'],
  Co: ['藍焰推理 · 切至 High', 'Blue-Flame Reasoning · Switch to High'],
  Au: ['高階熔煉 · 切至 High', 'High-Tier Smelting · Switch to High'],
  Pt: ['超頻催化 · 切至 Extra High', 'Overclock Catalyst · Switch to Extra High'],
  W: ['極溫聚焦 · 切至 Extra High', 'High-Temp Focus · Switch to Extra High'],
  Ir: ['極限推導 · 切至 Extra High', 'Extreme Reasoning · Switch to Extra High']
};

const FAMILY_LABEL_I18N: Record<string, readonly [string, string]> = {
  非金属: ['非金屬', 'Nonmetal'],
  稀有气体: ['稀有氣體', 'Noble Gas'],
  碱金属: ['鹼金屬', 'Alkali Metal'],
  碱土金属: ['鹼土金屬', 'Alkaline Earth'],
  类金属: ['類金屬', 'Metalloid'],
  卤素: ['鹵素', 'Halogen'],
  贫金属: ['貧金屬', 'Post-Transition'],
  过渡金属: ['過渡金屬', 'Transition Metal'],
  放射性类金属: ['放射性類金屬', 'Radioactive Metalloid'],
  放射性卤素: ['放射性鹵素', 'Radioactive Halogen'],
  放射性稀有气体: ['放射性稀有氣體', 'Radioactive Noble Gas'],
  放射性碱金属: ['放射性鹼金屬', 'Radioactive Alkali'],
  放射性碱土金属: ['放射性鹼土金屬', 'Radioactive Alkaline Earth'],
  超重元素: ['超重元素', 'Superheavy Element'],
  超重卤素: ['超重鹵素', 'Superheavy Halogen'],
  超重稀有位: ['超重稀有位', 'Superheavy Noble'],
  镧系稀土: ['鑭系稀土', 'Lanthanide'],
  放射性稀土: ['放射性稀土', 'Radioactive Lanthanide'],
  锕系放射性: ['錒系放射性', 'Actinide']
};

const CORE_ELEMENT_INTRO_EN: Record<string, string> = {
  H: 'Lightest element in the cosmos; symbolizes rapid, featherweight responses.',
  He: 'Inert cryogenic noble gas; ideal for cool, low-latency tasks.',
  B: 'Heat-resistant metalloid used in borosilicate lab glass.',
  C: 'Backbone of organic complexity, from graphite to diamond.',
  N: '78% of Earth’s atmosphere; cryogenic coolant for fast, steady runs.',
  O: 'Vital oxidizer fueling orchestration across complex workflows.',
  F: 'Most electronegative element; fast, reactive flash energy.',
  Ne: 'Radiant red-orange neon glow; flagship creativity and precision.',
  Mg: 'Bright lightweight metal balancing reactivity and stability.',
  Al: 'Abundant lightweight metal for balanced everyday tasks.',
  Si: 'Foundation of modern silicon chips and AI compute.',
  Ar: 'Reliable noble shield gas for dependable high-frequency work.',
  Ti: 'High-strength aerospace metal for deep reasoning.',
  Fe: 'End-point of stellar fusion; steel backbone of complex logic.',
  Co: 'Deep cobalt-blue turbine metal for intense reasoning.',
  Kr: 'Brilliant violet-white discharge gas symbolizing deep synthesis.',
  Xe: 'Ion-thruster propellant representing versatile cross-domain power.',
  W: 'Highest melting point of pure metals (3422°C) for extreme focus.',
  Ir: 'Ultra-dense corrosion-proof metal for maximum derivation.',
  Pt: 'Premier catalytic noble metal for overclocked synthesis.',
  Au: 'Timeless conductive noble metal forged in neutron-star mergers.',
  U: 'Classic fissile fuel; unstable in excess—triggers chain reactions!',
  Pu: 'Deep-space RTG core and volatile critical-mass overload catalyst!',
  Og: 'Heaviest known element (#118); extreme relativistic instability!'
};

export function getHeatSpecDesc(spec: HeatSpec, locale?: string | null): string {
  const norm = normalizePluginLocale(locale);
  if (norm === 'en') return HEAT_DESC_I18N[spec.id][1];
  if (norm === 'zh-TW') return HEAT_DESC_I18N[spec.id][0];
  return spec.desc;
}

export function getFeaturedModelDisplayName(feat: FeaturedModelElement, locale?: string | null): string {
  const norm = normalizePluginLocale(locale);
  if (norm === 'en') {
    if (feat.familyKey === 'orchestrator') return 'Orchestrator';
    if (feat.familyKey === 'gpt') return 'GPT-OSS / 3rd-Party';
  } else if (norm === 'zh-TW') {
    if (feat.familyKey === 'orchestrator') return 'Orchestrator 編排器';
  }
  return feat.displayName;
}

export function getCatalystLabel(symbol: string, locale?: string | null): string | undefined {
  const base = THINKING_CATALYST_MAP[symbol];
  if (!base) return undefined;
  const norm = normalizePluginLocale(locale);
  const row = CATALYST_LABEL_I18N[symbol];
  if (norm === 'en') return row?.[1] ?? base.label;
  if (norm === 'zh-TW') return row?.[0] ?? base.label;
  return base.label;
}

export function getElementDisplayName(el: ElementInfo, locale?: string | null): string {
  return normalizePluginLocale(locale) === 'en' ? el.enName : el.zhName;
}

export function getElementFamilyLabel(el: ElementInfo, locale?: string | null): string {
  const norm = normalizePluginLocale(locale);
  const row = FAMILY_LABEL_I18N[el.familyLabel];
  if (norm === 'en') return row?.[1] ?? el.familyLabel;
  if (norm === 'zh-TW') return row?.[0] ?? el.familyLabel;
  return el.familyLabel;
}

export function getElementIntro(el: ElementInfo, locale?: string | null): string {
  const norm = normalizePluginLocale(locale);
  if (norm === 'en') {
    if (CORE_ELEMENT_INTRO_EN[el.symbol]) return CORE_ELEMENT_INTRO_EN[el.symbol];
    const fam = FAMILY_LABEL_I18N[el.familyLabel]?.[1] ?? 'Element';
    if (el.radioactive) return `Radioactive ${fam.toLowerCase()} (#${el.z}, mass ${el.mass}) — volatile in excess.`;
    return `${fam} · Atomic #${el.z} · Atomic mass ${el.mass}.`;
  }
  return el.intro;
}
