/* 模块②：数据层 —— 内置精简数据
 * 依据：《古诗词评分系统【第九版】》附件。
 * 说明：字表/格律谱/词库均为精简版，后续可抽查纠错；不依赖 fetch，直接内联。
 */
(function (global) {
  'use strict';

  /* ---------- 1. 字表：普通话新韵（一二声平、三四声仄） ---------- */
  /* 格式：字|拼音(声调数字)。入声单列，优先级最高。 */

  var PING_RAW =
    '明|ming2 松|song1 间|jian1 清|qing1 泉|quan2 流|liu2 花|hua1 人|ren2 ' +
    '微|wei1 双|shuang1 飞|fei1 云|yun2 深|shen1 知|zhi1 空|kong1 山|shan1 ' +
    '新|xin1 天|tian1 风|feng1 雷|lei2 霜|shuang1 烟|yan1 霞|xia2 虹|hong2 ' +
    '星|xing1 辰|chen2 春|chun1 秋|qiu1 冬|dong1 朝|zhao1 晨|chen2 昏|hun1 ' +
    '年|nian2 时|shi2 光|guang1 声|sheng1 香|xiang1 心|xin1 情|qing2 愁|chou2 ' +
    '思|si1 欢|huan1 悲|bei1 江|jiang1 河|he2 湖|hu2 溪|xi1 潭|tan2 池|chi2 ' +
    '塘|tang2 波|bo1 涛|tao1 潮|chao2 林|lin2 枝|zhi1 根|gen1 苔|tai2 梅|mei2 ' +
    '兰|lan2 荷|he2 莲|lian2 亭|ting2 台|tai2 楼|lou2 桥|qiao2 门|men2 窗|chuang1 ' +
    '墙|qiang2 金|jin1 银|yin2 珠|zhu1 琴|qin2 棋|qi2 书|shu1 诗|shi1 词|ci2 ' +
    '歌|ge1 茶|cha2 长|chang2 高|gao1 低|di1 宽|kuan1 行|xing2 来|lai2 归|gui1 ' +
    '闻|wen2 听|ting1 能|neng2 之|zhi1 乎|hu1 而|er2 其|qi2 孤|gu1 闲|xian2 ' +
    '幽|you1 桃|tao2 更|geng1 中|zhong1 边|bian1 平|ping2 生|sheng1 同|tong2 ' +
    '多|duo1 何|he2 谁|shui2 君|jun1 吾|wu2 予|yu2 相|xiang1 依|yi1 含|han2 ' +
    '留|liu2 连|lian2 还|huan2 回|hui2 应|ying1 当|dang1 须|xu1 ' +
    '堪|kan1 知|zhi1 常|chang2 临|lin2 登|deng1 游|you2 寻|xun2 逢|feng2';

  var ZE_RAW =
    '照|zhao4 后|hou4 上|shang4 落|luo4 立|li4 雨|yu3 地|di4 电|dian4 过|guo4 ' +
    '露|lu4 雾|wu4 夜|ye4 岁|sui4 影|ying3 味|wei4 意|yi4 恨|hen4 念|nian4 ' +
    '爱|ai4 乐|le4 喜|xi3 怒|nu4 海|hai3 浪|lang4 树|shu4 草|cao3 李|li3 ' +
    '杏|xing4 路|lu4 画|hua4 曲|qu3 酒|jiu3 远|yuan3 近|jin4 浅|qian3 ' +
    '广|guang3 去|qu4 至|zhi4 见|jian4 看|kan4 望|wang4 可|ke3 会|hui4 ' +
    '者|zhe3 也|ye3 且|qie3 寂|ji4 静|jing4 暗|an4 旧|jiu4 柏|bai3 柳|liu3 ' +
    '翠|cui4 秀|xiu4 妙|miao4 淡|dan4 乱|luan4 冷|leng3 ' +
    '暖|nuan3 醉|zui4 梦|meng4 泪|lei4 断|duan4 尽|jin4 半|ban4 ' +
    '在|zai4 向|xiang4 与|yu3 共|gong4 已|yi3 不|bu4 未|wei4 ' +
    '莫|mo4 休|xiu1 怨|yuan4 怅|chang4 悄|qiao1 渐|jian4 忽|hu1';

  /* 常用入声字：古入声，一律按「仄」处理（即使普通话读一二声） */
  var RU_RAW =
    '月|yue4 日|ri4 石|shi2 竹|zhu2 菊|ju2 玉|yu4 雪|xue3 一|yi1 七|qi1 ' +
    '八|ba1 十|shi2 白|bai2 六|liu4 国|guo2 北|bei3 木|mu4 目|mu4 独|du2 ' +
    '湿|shi1 昔|xi1 惜|xi1 夕|xi1 席|xi1 笛|di2 客|ke4 陌|mo4 麦|mai4 ' +
    '脉|mai4 黑|hei1 急|ji2 及|ji2 集|ji2 即|ji2 节|jie2 结|jie2 洁|jie2 ' +
    '杰|jie2 绝|jue2 觉|jue2 角|jue2 药|yao4 隔|ge2 格|ge2 阁|ge2 各|ge4 ' +
    '鹤|he4 合|he2 狭|xia2 甲|jia3 鸭|ya1 压|ya1 杀|sha1 发|fa1 法|fa3 ' +
    '答|da2 达|da2 塔|ta3 踏|ta4 纳|na4 辣|la4 腊|la4 列|lie4 烈|lie4 ' +
    '接|jie1 捷|jie2 灭|mie4 别|bie2 折|zhe2 说|shuo1 约|yue1 熟|shu2 ' +
    '叔|shu1 学|xue2 质|zhi4 实|shi2 识|shi2 职|zhi2 直|zhi2 值|zhi2 ' +
    '得|de2 德|de2 息|xi1 福|fu2 菊|ju2 竹|zhu2 落|luo4';


  /* 扩充常用字表（自动生成，拼音取常用读音；一二声平、三四声仄）。只含原字表未收字，不覆盖既有字与入声字。 */
  var EXTRA_PING_RAW = 
    '的|di1 和|he2 他|ta1 们|men2 于|yu2 出|chu1 分|fen1 成|cheng2 工|gong1 方|fang1 民|min2 经|jing1 着|zhao1 家|jia1 如|ru2 加|jia1 都|dou1 机|ji1 从|cong2 开|kai1 它|ta1 因|yin1 由|you2 些|xie1 然|ran2 前|qian2 形|xing2 全|quan2 关|guan1 原|yuan2 么|yao1 条|tiao2 没|mei2 公|gong1 无|wu2 军|jun1 通|tong1 提|ti2 题|ti2 程|cheng2 员|yuan2 革|ge2 文|wen2 活|huo2 求|qiu2 头|tou2 基|ji1 资|zi1 级|ji2 图|tu2 将|jiang1 她|ta1 期|qi1 农|nong2 区|qu1 强|qiang2 决|jue2 西|xi1 先|xian1 则|ze2 南|nan2 规|gui1 东|dong1 增|zeng1 争|zheng1 阶|jie1 油|you2 极|ji2 交|jiao1 联|lian2 什|shen2 权|quan2 收|shou1 单|dan1 安|an1 身|shen1 车|che1 真|zhen1 积|ji1 完|wan2 离|li2 华|hua2 名|ming2 才|cai2 科|ke1 张|zhang1 元|yuan2 今|jin1 温|wen1 传|chuan2 群|qun2 需|xu1 研|yan2 拉|la1 究|jiu1 观|guan1 织|zhi1 装|zhuang1 持|chi2 音|yin1 容|rong2 儿|er2 商|shang1 非|fei1 难|nan2 千|qian1 周|zhou1 青|qing1 习|xi2 支|zhi1 般|ban1 劳|lao2 团|tuan2 酸|suan1 除|chu2 消|xiao1 称|cheng1 精|jing1 族|zu2 维|wei2 标|biao1 存|cun2 毛|mao2 亲|qin1 斯|si1 查|cha2 型|xing2 王|wang2 层|ceng2 专|zhuan1 京|jing1 圆|yuan2 包|bao1 局|ju2 参|can1 红|hong2 该|gai1 严|yan2 官|guan1 随|sui2 苏|su1 失|shi1 黄|huang2 推|tui1 谈|tan2 神|shen2 批|pi1 营|ying2 防|fang2 球|qiu2 英|ying1 帮|bang1 轮|lun2 师|shi1 围|wei2 材|cai2 排|pai2 供|gong1 封|feng1 施|shi1 溶|rong2 言|yan2 均|jun1 鱼|yu2 章|zhang1 轻|qing1 服|fu2 食|shi2 充|chong1 兵|bing1 源|yuan2 司|si1 足|zu2 田|tian2 击|ji1 兴|xing1 余|yu2 坚|jian1 输|shu1 修|xiu1 城|cheng2 夫|fu1 船|chuan2 财|cai2 吃|chi1 功|gong1 巴|ba1 跟|gen1 虽|sui1 杂|za2 吸|xi1 升|sheng1 阳|yang2 初|chu1 投|tou2 钢|gang1 曾|ceng2 端|duan1 责|ze2 钱|qian2 冲|chong1 承|cheng2 阿|a1 宣|xuan1 环|huan2 超|chao1 州|zhou1 良|liang2 轴|zhou2 优|you1 房|fang2 突|tu1 敌|di2 袁|yuan2 析|xi1 丝|si1 协|xie2 陈|chen2 仍|reng2 罗|luo2 盐|yan2 洋|yang2 漂|piao1 澄|cheng2 核|he2 滑|hua2 穿|chuan1 耕|geng1 逃|tao2 糖|tang2 湾|wan1 岩|yan2 削|xue1 屯|tun2 舟|zhou1 帆|fan1 蓑|suo1 翁|weng1 寒|han2 莺|ying1 蝶|die2 蜂|feng1 鹃|juan1 猿|yuan2 鸥|ou1 鸳|yuan1 鸯|yang1 琉|liu2 璃|li2 珍|zhen1 珊|shan1 瑚|hu2 玲|ling2 珑|long2 斑|ban1 驳|bo2 唯|wei2 辞|ci2 三|san1 扬|yang2 惟|wei2 鹂|li2 鸣|ming2 泊|po1 吴|wu2 玄|xuan2 洪|hong2 荒|huang1 盈|ying2 藏|cang2 腾|teng2 昆|kun1 冈|gang1 阙|que1 姜|jiang1 咸|xian2 鳞|lin2 潜|qian2 翔|xiang2 龙|long2 皇|huang2 衣|yi1 裳|chang2 虞|yu2 陶|tao2 唐|tang2 伐|fa2 殷|yin1 汤|tang1 垂|chui2 黎|li2 臣|chen2 伏|fu2 戎|rong2 羌|qiang1 遐|xia2 宾|bin1 驹|ju1 冰|bing1 汐|xi1 汹|xiong1 澎|peng1 浊|zhuo2 桌|zhuo1 床|chuang2 帘|lian2 屏|ping2 庭|ting2 栏|lan2 杆|gan1 街|jie1 郊|jiao1 峰|feng1 峦|luan2 峡|xia2 穴|xue2 崖|ya2 沙|sha1 洲|zhou1 滩|tan1 涂|tu2 园|yuan2 堤|di1 渠|qu2 沟|gou1 朋|peng2 童|tong2 孙|sun1 兄|xiong1 伯|bo2 姑|gu1 姨|yi2 娘|niang2 妻|qi1 侯|hou2 卒|zu2 侠|xia2 仙|xian1 僧|seng1 尼|ni2 儒|ru2 医|yi1 渔|yu2 樵|qiao2 读|du2 骑|qi2 愉|yu2 怡|yi2 哀|ai1 怜|lian2 烦|fan2 忧|you1 宁|ning2 喧|xuan1 嚣|xiao1 恬|tian2 趋|qu1 奔|ben1 追|zhui1 逐|zhu2 爬|pa2 攀|pan1 浮|fu2 沉|chen2 移|yi2 旋|xuan2 舒|shu1 缩|suo1 蓝|lan2 灰|hui1 棕|zong1 橙|cheng2 苍|cang1 绯|fei1 朱|zhu1 丹|dan1 辉|hui1 煌|huang2 萧|xiao1 凉|liang2 繁|fan2 郭|guo1 乡|xiang1 村|cun1 邻|lin2 坊|fang1 闾|lv2 阎|yan2 轩|xuan1 斋|zhai1 厅|ting1 堂|tang2 闺|gui1 厨|chu2 庄|zhuang1 茅|mao2 柴|chai2 篱|li2 痕|hen2 滴|di1 宵|xiao1 阑|lan2 残|can2 肠|chang2 销|xiao1 魂|hun2 阴|yin1 杯|bei1 壶|hu2 瓶|ping2 盘|pan2 碟|die2 勺|shao2 锅|guo1 钟|zhong1 筝|zheng1 箫|xiao1 笙|sheng1 弦|xian2 狼|lang2 狐|hu2 猴|hou2 獐|zhang1 牛|niu2 羊|yang2 猪|zhu1 鸡|ji1 鹅|e2 鸦|ya1 蝉|chan2 萤|ying2 蛛|zhu1 蛙|wa1 蛇|she2 龟|gui1 麟|lin2 梨|li2 枫|feng1 杨|yang2 槐|huai2 榆|yu2 樟|zhang1 楠|nan2 桑|sang1 梧|wu2 桐|tong2 芭|ba1 蕉|jiao1 蒲|pu2 芦|lu2 藤|teng2 芽|ya2';
  var EXTRA_ZE_RAW = 
    '是|shi4 了|liao3 有|you3 这|zhe4 大|da4 为|wei4 个|ge4 我|wo3 以|yi3 要|yao4 用|yong4 到|dao4 作|zuo4 就|jiu4 对|dui4 主|zhu3 动|dong4 下|xia4 子|zi3 产|chan3 种|zhong3 面|mian4 定|ding4 所|suo3 进|jin4 等|deng3 部|bu4 度|du4 力|li4 里|li3 水|shui3 化|hua4 自|zi4 二|er4 理|li3 起|qi3 小|xiao3 物|wu4 现|xian4 量|liang4 两|liang3 制|zhi4 使|shi3 点|dian3 业|ye4 本|ben3 把|ba3 性|xing4 好|hao3 外|wai4 政|zheng4 四|si4 那|na4 社|she4 义|yi4 事|shi4 表|biao3 样|yang4 重|zhong4 线|xian4 内|nei4 数|shu4 正|zheng4 反|fan3 你|ni3 又|you4 利|li4 比|bi3 或|huo4 但|dan4 气|qi4 第|di4 道|dao4 命|ming4 此|ci3 变|bian4 只|zhi3 解|jie3 问|wen4 建|jian4 系|xi4 很|hen3 最|zui4 代|dai4 想|xiang3 并|bing4 党|dang3 展|zhan3 五|wu3 果|guo3 料|liao4 象|xiang4 位|wei4 入|ru4 总|zong3 次|ci4 品|pin3 式|shi4 设|she4 管|guan3 特|te4 件|jian4 老|lao3 少|shao3 统|tong3 较|jiao4 组|zu3 计|ji4 手|shou3 论|lun4 运|yun4 指|zhi3 几|ji3 九|jiu3 放|fang4 被|bei4 干|gan4 做|zuo4 必|bi4 战|zhan4 任|ren4 取|qu3 据|ju4 处|chu4 队|dui4 给|gei3 色|se4 保|bao3 治|zhi4 造|zao4 百|bai3 热|re4 领|ling3 口|kou3 导|dao3 器|qi4 志|zhi4 世|shi4 济|ji4 术|shu4 受|shou4 认|ren4 证|zheng4 改|gai3 己|ji3 美|mei3 再|zai4 采|cai3 转|zhuan3 切|qie4 打|da3 教|jiao4 速|su4 带|dai4 场|chang3 例|li4 务|wu4 具|ju4 万|wan4 每|mei3 走|zou3 示|shi4 议|yi4 报|bao4 斗|dou4 类|lei4 确|que4 信|xin4 马|ma3 话|hua4 米|mi3 整|zheng3 况|kuang4 土|tu3 许|xu3 步|bu4 记|ji4 段|duan4 界|jie4 律|lv4 叫|jiao4 越|yue4 算|suan4 众|zhong4 布|bu4 复|fu4 际|ji4 验|yan4 矿|kuang4 委|wei3 素|su4 技|ji4 备|bei4 办|ban4 省|sheng3 响|xiang3 史|shi3 感|gan3 便|bian4 往|wang3 历|li4 市|shi4 克|ke4 构|gou4 府|fu3 太|tai4 准|zhun3 号|hao4 率|lv4 划|hua4 选|xuan3 写|xie3 候|hou4 快|kuai4 效|xiao4 院|yuan4 眼|yan3 按|an4 养|yang3 易|yi4 置|zhi4 派|pai4 片|pian4 始|shi3 却|que4 状|zhuang4 育|yu4 厂|chang3 适|shi4 属|shu3 火|huo3 住|zhu4 调|diao4 满|man3 县|xian4 细|xi4 引|yin3 铁|tie3 价|jia4 首|shou3 底|di3 液|ye4 病|bing4 尔|er3 死|si3 讲|jiang3 配|pei4 女|nv3 显|xian3 罪|zui4 艺|yi4 企|qi3 密|mi4 项|xiang4 举|ju3 氧|yang3 势|shi4 告|gao4 破|po4 亚|ya4 注|zhu4 字|zi4 态|tai4 另|ling4 减|jian3 怎|zen3 止|zhi3 案|an4 士|shi4 武|wu3 固|gu4 叶|ye4 视|shi4 仅|jin3 费|fei4 紧|jin3 左|zuo3 早|zao3 害|hai4 续|xu4 试|shi4 判|pan4 护|hu4 某|mou3 练|lian4 差|cha4 致|zhi4 板|ban3 降|jiang4 犯|fan4 负|fu4 范|fan4 继|ji4 似|shi4 故|gu4 够|gou4 送|song4 笔|bi3 占|zhan4 右|you4 富|fu4 汉|han4 检|jian3 助|zhu4 互|hu4 创|chuang4 抗|kang4 考|kao3 坏|huai4 策|ce4 古|gu3 径|jing4 换|huan4 跑|pao3 站|zhan4 简|jian3 述|shu4 副|fu4 帝|di4 射|she4 令|ling4 限|xian4 请|qing3 让|rang4 控|kong4 找|zhao3 否|fou3 纪|ji4 益|yi4 顶|ding3 础|chu3 载|zai4 倒|dao4 坐|zuo4 粉|fen3 略|lve4 胜|sheng4 块|kuai4 剂|ji4 测|ce4 诉|su4 甩|shuai3 警|jing3 赖|lai4 岸|an4 渡|du4 钓|diao4 笠|li4 絮|xu4 燕|yan4 鹿|lu4 鹭|lu4 翡|fei3 琥|hu3 珀|po4 玛|ma3 瑙|nao3 碧|bi4 岭|ling3 宇|yu3 宙|zhou4 昃|ze4 宿|su4 暑|shu3 闰|run4 吕|lv3 丽|li4 剑|jian4 巨|ju4 柰|nai4 菜|cai4 芥|jie4 羽|yu3 鸟|niao3 乃|nai3 吊|diao4 拱|gong3 迩|er3 体|ti3 凤|feng4 夏|xia4 涌|yong3 湃|pai4 窄|zhai3 短|duan3 缓|huan3 午|wu3 旦|dan4 暮|mu4 晦|hui4 朔|shuo4 韵|yun4 奏|zou4 舞|wu3 戏|xi4 墨|mo4 纸|zhi3 砚|yan4 椅|yi3 帐|zhang4 户|hu4 槛|kan3 巷|xiang4 野|ye3 谷|gu3 涧|jian4 瀑|pu4 洞|dong4 圃|pu3 苑|yuan4 囿|you4 坝|ba4 友|you3 侣|lv3 伴|ban4 叟|sou3 稚|zhi4 弟|di4 姊|zi3 妹|mei4 父|fu4 母|mu3 舅|jiu4 婶|shen3 勇|yong3 贾|jia3 纺|fang3 猎|lie4 盼|pan4 悦|yue4 畅|chang4 惘|wang3 惦|dian4 恋|lian4 慕|mu4 恼|nao3 荡|dang4 漾|yang4 滚|gun3 返|fan3 抵|di3 散|san4 聚|ju4 拢|long3 闭|bi4 卷|juan3 绿|lv4 紫|zi3 褐|he4 黛|dai4 绛|jiang4 缟|gao3 皓|hao4 皎|jiao3 亮|liang4 灿|can4 烂|lan4 闹|nao4 郡|jun4 井|jing3 庙|miao4 寺|si4 殿|dian4 榭|xie4 卧|wo4 室|shi4 灶|zao4 墅|shu4 舍|she3 迹|ji4 印|yin4 晚|wan3 漏|lou4 序|xu4 季|ji4 盏|zhan3 筷|kuai4 碗|wan3 釜|fu3 鼎|ding3 磬|qing4 鼓|gu3 瑟|se4 虎|hu3 兔|tu4 鼠|shu3 狗|gou3 雀|que4 鹊|que4 蚁|yi3 枣|zao3 柿|shi4 栗|li4 桂|gui4 柘|zhe4 苇|wei3 藓|xian3 蔓|man4 蕊|rui3 瓣|ban4';

  function parseRaw(raw, pingze) {
    var table = {};
    raw.trim().split(/\s+/).forEach(function (item) {
      var parts = item.split('|');
      if (parts.length !== 2 || !parts[0] || !parts[1]) return;
      table[parts[0]] = { pinyin: parts[1], pingze: pingze };
    });
    return table;
  }

  var CHAR_TABLE = {};
  Object.assign(CHAR_TABLE, parseRaw(PING_RAW, '平'));
  Object.assign(CHAR_TABLE, parseRaw(ZE_RAW, '仄'));
  Object.assign(CHAR_TABLE, parseRaw(RU_RAW, '仄')); // 入声覆盖，优先级最高
  Object.assign(CHAR_TABLE, parseRaw(EXTRA_PING_RAW, '平')); // 扩充常用字（新增，不覆盖）
  Object.assign(CHAR_TABLE, parseRaw(EXTRA_ZE_RAW, '仄')); // 扩充常用字（新增，不覆盖）

  function lookupChar(ch) {
    var hit = CHAR_TABLE[ch];
    if (hit) {
      return { 字: ch, 拼音: hit.pinyin, 平仄: hit.pingze, 已知: true };
    }
    return { 字: ch, 拼音: '', 平仄: '多音', 已知: false };
  }

  /* ---------- 2. 格律谱：四种正格谱（平起/仄起 × 首句入韵/不入韵） ----------
   * lines 每字为「平/仄」；rhymeLines 为 0 基行号，表示句末押平声韵。
   * 四种基本句式：A=仄起仄收、B=平起平收(韵)、C=平起仄收、D=仄起平收(韵)。
   * 句内「对」=同联上下句第2字相反；「粘」=上联下句与下联上句第2字相同。
   * 由此推得八句次序；绝句取前四句。旧接口 getPattern(formId) 仍返回默认谱，
   * getPattern(formId, variantId) 可指定任一谱式。 */

  var LINE_TYPES = {
    '5': { A: '仄仄平平仄', B: '平平仄仄平', C: '平平平仄仄', D: '仄仄仄平平' },
    '7': { A: '平平仄仄平平仄', B: '仄仄平平仄仄平', C: '仄仄平平平仄仄', D: '平平仄仄仄平平' }
  };
  var PATTERN_SEQUENCES = {
    zeBu:   ['A', 'B', 'C', 'D', 'A', 'B', 'C', 'D'],
    zeRu:   ['D', 'B', 'C', 'D', 'A', 'B', 'C', 'D'],
    pingBu: ['C', 'D', 'A', 'B', 'C', 'D', 'A', 'B'],
    pingRu: ['B', 'D', 'A', 'B', 'C', 'D', 'A', 'B']
  };
  var VARIANT_META = {
    zeBu:   { label: '仄起·首句不入韵', short: '仄起不入韵', startTone: '仄', firstRhyme: false },
    zeRu:   { label: '仄起·首句入韵',   short: '仄起入韵',   startTone: '仄', firstRhyme: true },
    pingBu: { label: '平起·首句不入韵', short: '平起不入韵', startTone: '平', firstRhyme: false },
    pingRu: { label: '平起·首句入韵',   short: '平起入韵',   startTone: '平', firstRhyme: true }
  };

  function buildPattern(formId, variantKey, isDefault) {
    var base = {
      'jueju-wu': { name: '五言绝句', track: 'jueju', lineCount: 4, charCount: 5 },
      'jueju-qi': { name: '七言绝句', track: 'jueju', lineCount: 4, charCount: 7 },
      'lvshi-wu': { name: '五言律诗', track: 'lvshi', lineCount: 8, charCount: 5 },
      'lvshi-qi': { name: '七言律诗', track: 'lvshi', lineCount: 8, charCount: 7 }
    }[formId];
    var meta = VARIANT_META[variantKey];
    var seq = PATTERN_SEQUENCES[variantKey];
    var types = LINE_TYPES[String(base.charCount)];
    var lines = seq.slice(0, base.lineCount).map(function (t) { return types[t]; });
    var rhymeLines = [];
    for (var i = 1; i < base.lineCount; i += 2) rhymeLines.push(i);
    if (meta.firstRhyme) rhymeLines.unshift(0);
    rhymeLines.sort(function (a, b) { return a - b; });
    var variant = {
      id: formId + '-' + variantKey,
      baseId: formId,
      variantKey: variantKey,
      name: base.name,
      variantName: meta.label,
      shortName: meta.short,
      track: base.track,
      lineCount: base.lineCount,
      charCount: base.charCount,
      lines: lines,
      rhymeLines: rhymeLines,
      startTone: meta.startTone,
      firstRhyme: meta.firstRhyme,
      note: meta.label + '（正格）' + (base.track === 'lvshi' ? '，中二联对仗' : '')
    };
    variant.label = base.name + ' · ' + meta.label;
    return variant;
  }

  var PATTERNS = {};
  ['jueju-wu', 'jueju-qi', 'lvshi-wu', 'lvshi-qi'].forEach(function (formId) {
    var keys = ['zeBu', 'zeRu', 'pingBu', 'pingRu'];
    var variants = keys.map(function (k) { return buildPattern(formId, k, k === 'zeBu'); });
    var base = variants[0];
    base.variants = variants;
    PATTERNS[formId] = base; // 默认谱保持旧行为：仄起首句不入韵
  });

  /* ---------- 3. 同义词库：精简静态数据（每字 3–5 候选，含平/仄两类） ---------- */
  /* 候选只提供「字词 + 平仄」，不含任何修改理由或推荐理由。 */

  var SYNONYMS = {
    '明': [{字:'明',拼音:'ming2',平仄:'平'},{字:'清',拼音:'qing1',平仄:'平'},{字:'皎',拼音:'jiao3',平仄:'仄'},{字:'皓',拼音:'hao4',平仄:'仄'}],
    '月': [{字:'月',拼音:'yue4',平仄:'仄'},{字:'魄',拼音:'po4',平仄:'仄'},{字:'蟾',拼音:'chan2',平仄:'平'},{字:'辉',拼音:'hui1',平仄:'平'}],
    '山': [{字:'山',拼音:'shan1',平仄:'平'},{字:'岭',拼音:'ling3',平仄:'仄'},{字:'峰',拼音:'feng1',平仄:'平'},{字:'峦',拼音:'luan2',平仄:'平'}],
    '水': [{字:'水',拼音:'shui3',平仄:'仄'},{字:'川',拼音:'chuan1',平仄:'平'},{字:'江',拼音:'jiang1',平仄:'平'},{字:'泉',拼音:'quan2',平仄:'平'}],
    '花': [{字:'花',拼音:'hua1',平仄:'平'},{字:'蕊',拼音:'rui3',平仄:'仄'},{字:'英',拼音:'ying1',平仄:'平'},{字:'朵',拼音:'duo3',平仄:'仄'}],
    '风': [{字:'风',拼音:'feng1',平仄:'平'},{字:'岚',拼音:'lan2',平仄:'平'},{字:'雨',拼音:'yu3',平仄:'仄'},{字:'露',拼音:'lu4',平仄:'仄'}],
    '云': [{字:'云',拼音:'yun2',平仄:'平'},{字:'烟',拼音:'yan1',平仄:'平'},{字:'雾',拼音:'wu4',平仄:'仄'},{字:'霞',拼音:'xia2',平仄:'平'}],
    '人': [{字:'人',拼音:'ren2',平仄:'平'},{字:'客',拼音:'ke4',平仄:'仄'},{字:'士',拼音:'shi4',平仄:'仄'},{字:'翁',拼音:'weng1',平仄:'平'}],
    '归': [{字:'归',拼音:'gui1',平仄:'平'},{字:'还',拼音:'huan2',平仄:'平'},{字:'至',拼音:'zhi4',平仄:'仄'},{字:'返',拼音:'fan3',平仄:'仄'}],
    '空': [{字:'空',拼音:'kong1',平仄:'平'},{字:'寂',拼音:'ji4',平仄:'仄'},{字:'幽',拼音:'you1',平仄:'平'},{字:'静',拼音:'jing4',平仄:'仄'}],
    '新': [{字:'新',拼音:'xin1',平仄:'平'},{字:'鲜',拼音:'xian1',平仄:'平'},{字:'旧',拼音:'jiu4',平仄:'仄'},{字:'陈',拼音:'chen2',平仄:'平'}],
    '声': [{字:'声',拼音:'sheng1',平仄:'平'},{字:'音',拼音:'yin1',平仄:'平'},{字:'响',拼音:'xiang3',平仄:'仄'},{字:'韵',拼音:'yun4',平仄:'仄'}],
    '看': [{字:'看',拼音:'kan4',平仄:'仄'},{字:'望',拼音:'wang4',平仄:'仄'},{字:'观',拼音:'guan1',平仄:'平'},{字:'视',拼音:'shi4',平仄:'仄'}],
    '飞': [{字:'飞',拼音:'fei1',平仄:'平'},{字:'翔',拼音:'xiang2',平仄:'平'},{字:'落',拼音:'luo4',平仄:'仄'},{字:'舞',拼音:'wu3',平仄:'仄'}],
    '深': [{字:'深',拼音:'shen1',平仄:'平'},{字:'幽',拼音:'you1',平仄:'平'},{字:'远',拼音:'yuan3',平仄:'仄'},{字:'密',拼音:'mi4',平仄:'仄'}],
    '知': [{字:'知',拼音:'zhi1',平仄:'平'},{字:'晓',拼音:'xiao3',平仄:'仄'},{字:'明',拼音:'ming2',平仄:'平'},{字:'觉',拼音:'jue2',平仄:'仄'}]
  };

  /* 取拼音的韵部（简化）：去声调数字与声母，再做常见归并，供同韵优先排序 */
  var INITIALS = ['zh', 'ch', 'sh', 'b', 'p', 'm', 'f', 'd', 't', 'n', 'l',
                  'g', 'k', 'h', 'j', 'q', 'x', 'r', 'z', 'c', 's', 'y', 'w'];
  function getFinalOf(pinyin) {
    if (!pinyin) return '';
    var s = String(pinyin).replace(/[0-9]/g, '');
    for (var i = 0; i < INITIALS.length; i++) {
      if (s.indexOf(INITIALS[i]) === 0) return s.slice(INITIALS[i].length);
    }
    return s;
  }

  /* 取单字候选：
   * 1) 手工同义词库命中 → 直接用（无标记，优先）；
   * 2) 未命中 → 取该字同平仄的常用字作为参考候选，带「同平仄」标记，
   *    渲染层据此做视觉区分，避免与同义词混淆；
   * 3) 字本身未收（无法判定平仄）→ 返回空。 */
  function getSynonyms(ch) {
    var manual = SYNONYMS[ch];
    if (manual && manual.length) return manual.slice();
    var info = lookupChar(ch);
    if (!info.已知) return [];
    var myFinal = getFinalOf(info.拼音);
    var pool = [];
    for (var k in CHAR_TABLE) {
      if (k === ch) continue;
      if (CHAR_TABLE[k].pingze === info.平仄) {
        pool.push({ 字: k, 拼音: CHAR_TABLE[k].pinyin, 平仄: info.平仄, 参考: '同平仄',
                    同韵: getFinalOf(CHAR_TABLE[k].pinyin) === myFinal });
      }
    }
    // 同韵部优先，其次保持字表原顺序；两组内部都用 concat 保持稳定
    var same = pool.filter(function (x) { return x.同韵; });
    var other = pool.filter(function (x) { return !x.同韵; });
    return same.concat(other).slice(0, 8).map(function (x) {
      return { 字: x.字, 拼音: x.拼音, 平仄: x.平仄, 参考: x.参考 };
    });
  }

  /* ---------- 3b. 词组同义词库（Bug3 词级换词） ---------- */
  /* key = 可在诗句中整体匹配并替换的原词；value = 该词的同义候选。
   * 候选只提供「词 + 平仄」（整词平仄串），不含任何修改理由。
   * 精简内置版，后续可抽查纠错 / 扩充。 */
  var WORD_SYNONYMS = {
    '明月': [
      {词:'明月',拼音:'ming2 yue4',平仄:'平仄'},
      {词:'清辉',拼音:'qing1 hui1',平仄:'平平'},
      {词:'皓魄',拼音:'hao4 po4',平仄:'仄仄'},
      {词:'冰轮',拼音:'bing1 lun2',平仄:'平平'},
      {词:'素月',拼音:'su4 yue4',平仄:'仄仄'}
    ],
    '清风': [
      {词:'清风',拼音:'qing1 feng1',平仄:'平平'},
      {词:'凉风',拼音:'liang2 feng1',平仄:'平平'},
      {词:'惠风',拼音:'hui4 feng1',平仄:'仄平'},
      {词:'轻风',拼音:'qing1 feng1',平仄:'平平'},
      {词:'和风',拼音:'he2 feng1',平仄:'平平'}
    ],
    '白云': [
      {词:'白云',拼音:'bai2 yun2',平仄:'仄平'},
      {词:'烟云',拼音:'yan1 yun2',平仄:'平平'},
      {词:'浮云',拼音:'fu2 yun2',平仄:'平平'},
      {词:'暮云',拼音:'mu4 yun2',平仄:'仄平'},
      {词:'寒云',拼音:'han2 yun2',平仄:'平平'}
    ],
    '星辰': [
      {词:'星辰',拼音:'xing1 chen2',平仄:'平平'},
      {词:'星河',拼音:'xing1 he2',平仄:'平平'},
      {词:'星月',拼音:'xing1 yue4',平仄:'平仄'},
      {词:'星斗',拼音:'xing1 dou3',平仄:'平仄'},
      {词:'银汉',拼音:'yin2 han4',平仄:'平仄'}
    ],
    '夕阳': [
      {词:'夕阳',拼音:'xi1 yang2',平仄:'仄平'},
      {词:'残阳',拼音:'can2 yang2',平仄:'平平'},
      {词:'斜阳',拼音:'xie2 yang2',平仄:'平平'},
      {词:'落日',拼音:'luo4 ri4',平仄:'仄仄'},
      {词:'暮日',拼音:'mu4 ri4',平仄:'仄仄'}
    ],
    '朝霞': [
      {词:'朝霞',拼音:'zhao1 xia2',平仄:'平平'},
      {词:'暮霞',拼音:'mu4 xia2',平仄:'仄平'},
      {词:'彩霞',拼音:'cai3 xia2',平仄:'仄平'},
      {词:'晴霞',拼音:'qing2 xia2',平仄:'平平'},
      {词:'丹霞',拼音:'dan1 xia2',平仄:'平平'}
    ],
    '暮霭': [
      {词:'暮霭',拼音:'mu4 ai3',平仄:'仄仄'},
      {词:'晨雾',拼音:'chen2 wu4',平仄:'平仄'},
      {词:'烟霭',拼音:'yan1 ai3',平仄:'平仄'},
      {词:'晚烟',拼音:'wan3 yan1',平仄:'仄平'},
      {词:'朝雾',拼音:'zhao1 wu4',平仄:'平仄'}
    ],
    '夜色': [
      {词:'夜色',拼音:'ye4 se4',平仄:'仄仄'},
      {词:'暮色',拼音:'mu4 se4',平仄:'仄仄'},
      {词:'春色',拼音:'chun1 se4',平仄:'平仄'},
      {词:'秋色',拼音:'qiu1 se4',平仄:'平仄'},
      {词:'山色',拼音:'shan1 se4',平仄:'平仄'}
    ],
    '天光': [
      {词:'天光',拼音:'tian1 guang1',平仄:'平平'},
      {词:'日光',拼音:'ri4 guang1',平仄:'仄平'},
      {词:'月光',拼音:'yue4 guang1',平仄:'仄平'},
      {词:'晨光',拼音:'chen2 guang1',平仄:'平平'},
      {词:'霞光',拼音:'xia2 guang1',平仄:'平平'}
    ],
    '银河': [
      {词:'银河',拼音:'yin2 he2',平仄:'平平'},
      {词:'星河',拼音:'xing1 he2',平仄:'平平'},
      {词:'天河',拼音:'tian1 he2',平仄:'平平'},
      {词:'云汉',拼音:'yun2 han4',平仄:'平仄'},
      {词:'银汉',拼音:'yin2 han4',平仄:'平仄'}
    ],
    '新月': [
      {词:'新月',拼音:'xin1 yue4',平仄:'平仄'},
      {词:'弯月',拼音:'wan1 yue4',平仄:'平仄'},
      {词:'残月',拼音:'can2 yue4',平仄:'平仄'},
      {词:'素月',拼音:'su4 yue4',平仄:'仄仄'},
      {词:'皓月',拼音:'hao4 yue4',平仄:'仄仄'}
    ],
    '黄昏': [
      {词:'黄昏',拼音:'huang2 hun1',平仄:'平平'},
      {词:'薄暮',拼音:'bo2 mu4',平仄:'仄仄'},
      {词:'日暮',拼音:'ri4 mu4',平仄:'仄仄'},
      {词:'傍晚',拼音:'bang4 wan3',平仄:'仄仄'},
      {词:'向晚',拼音:'xiang4 wan3',平仄:'仄仄'}
    ],
    '春晓': [
      {词:'春晓',拼音:'chun1 xiao3',平仄:'平仄'},
      {词:'秋晓',拼音:'qiu1 xiao3',平仄:'平仄'},
      {词:'晨曦',拼音:'chen2 xi1',平仄:'平平'},
      {词:'朝晖',拼音:'zhao1 hui1',平仄:'平平'},
      {词:'曙光',拼音:'shu3 guang1',平仄:'仄平'}
    ],
    '秋夜': [
      {词:'秋夜',拼音:'qiu1 ye4',平仄:'平仄'},
      {词:'寒夜',拼音:'han2 ye4',平仄:'平仄'},
      {词:'良宵',拼音:'liang2 xiao1',平仄:'平平'},
      {词:'长夜',拼音:'chang2 ye4',平仄:'平仄'},
      {词:'静夜',拼音:'jing4 ye4',平仄:'仄仄'}
    ],
    '朝露': [
      {词:'朝露',拼音:'zhao1 lu4',平仄:'平仄'},
      {词:'晨露',拼音:'chen2 lu4',平仄:'平仄'},
      {词:'清露',拼音:'qing1 lu4',平仄:'平仄'},
      {词:'白露',拼音:'bai2 lu4',平仄:'仄仄'},
      {词:'寒露',拼音:'han2 lu4',平仄:'平仄'}
    ],
    '青山': [
      {词:'青山',拼音:'qing1 shan1',平仄:'平平'},
      {词:'苍山',拼音:'cang1 shan1',平仄:'平平'},
      {词:'翠岭',拼音:'cui4 ling3',平仄:'仄仄'},
      {词:'碧峰',拼音:'bi4 feng1',平仄:'仄平'},
      {词:'青嶂',拼音:'qing1 zhang4',平仄:'平仄'}
    ],
    '绿水': [
      {词:'绿水',拼音:'lv4 shui3',平仄:'仄仄'},
      {词:'碧水',拼音:'bi4 shui3',平仄:'仄仄'},
      {词:'清波',拼音:'qing1 bo1',平仄:'平平'},
      {词:'澄江',拼音:'cheng2 jiang1',平仄:'平平'},
      {词:'碧流',拼音:'bi4 liu2',平仄:'仄平'}
    ],
    '江流': [
      {词:'江流',拼音:'jiang1 liu2',平仄:'平平'},
      {词:'河流',拼音:'he2 liu2',平仄:'平平'},
      {词:'源泉',拼音:'yuan2 quan2',平仄:'平平'},
      {词:'碧涧',拼音:'bi4 jian4',平仄:'仄仄'},
      {词:'激浪',拼音:'ji1 lang4',平仄:'仄仄'}
    ],
    '山川': [
      {词:'山川',拼音:'shan1 chuan1',平仄:'平平'},
      {词:'山河',拼音:'shan1 he2',平仄:'平平'},
      {词:'峰峦',拼音:'feng1 luan2',平仄:'平平'},
      {词:'丘壑',拼音:'qiu1 he4',平仄:'平仄'},
      {词:'岭谷',拼音:'ling3 gu3',平仄:'仄仄'}
    ],
    '幽谷': [
      {词:'幽谷',拼音:'you1 gu3',平仄:'平仄'},
      {词:'深谷',拼音:'shen1 gu3',平仄:'平仄'},
      {词:'空谷',拼音:'kong1 gu3',平仄:'平仄'},
      {词:'峻岭',拼音:'jun4 ling3',平仄:'仄仄'},
      {词:'峭壁',拼音:'qiao4 bi4',平仄:'仄仄'}
    ],
    '溪流': [
      {词:'溪流',拼音:'xi1 liu2',平仄:'平平'},
      {词:'清溪',拼音:'qing1 xi1',平仄:'平平'},
      {词:'山泉',拼音:'shan1 quan2',平仄:'平平'},
      {词:'涧水',拼音:'jian4 shui3',平仄:'仄仄'},
      {词:'幽泉',拼音:'you1 quan2',平仄:'平平'}
    ],
    '清泉': [
      {词:'清泉',拼音:'qing1 quan2',平仄:'平平'},
      {词:'碧涧',拼音:'bi4 jian4',平仄:'仄仄'},
      {词:'幽泉',拼音:'you1 quan2',平仄:'平平'},
      {词:'寒溪',拼音:'han2 xi1',平仄:'平平'},
      {词:'冷涧',拼音:'leng3 jian4',平仄:'仄仄'}
    ],
    '大江': [
      {词:'大江',拼音:'da4 jiang1',平仄:'仄平'},
      {词:'长河',拼音:'chang2 he2',平仄:'平平'},
      {词:'江河',拼音:'jiang1 he2',平仄:'平平'},
      {词:'巨川',拼音:'ju4 chuan1',平仄:'仄平'},
      {词:'名川',拼音:'ming2 chuan1',平仄:'平平'}
    ],
    '湖光': [
      {词:'湖光',拼音:'hu2 guang1',平仄:'平平'},
      {词:'水光',拼音:'shui3 guang1',平仄:'仄平'},
      {词:'波光',拼音:'bo1 guang1',平仄:'平平'},
      {词:'山光',拼音:'shan1 guang1',平仄:'平平'},
      {词:'天光',拼音:'tian1 guang1',平仄:'平平'}
    ],
    '烟波': [
      {词:'烟波',拼音:'yan1 bo1',平仄:'平平'},
      {词:'波澜',拼音:'bo1 lan2',平仄:'平平'},
      {词:'清波',拼音:'qing1 bo1',平仄:'平平'},
      {词:'碧波',拼音:'bi4 bo1',平仄:'仄平'},
      {词:'寒波',拼音:'han2 bo1',平仄:'平平'}
    ],
    '远山': [
      {词:'远山',拼音:'yuan3 shan1',平仄:'仄平'},
      {词:'寒山',拼音:'han2 shan1',平仄:'平平'},
      {词:'孤山',拼音:'gu1 shan1',平仄:'平平'},
      {词:'青山',拼音:'qing1 shan1',平仄:'平平'},
      {词:'苍山',拼音:'cang1 shan1',平仄:'平平'}
    ],
    '孤峰': [
      {词:'孤峰',拼音:'gu1 feng1',平仄:'平平'},
      {词:'独岭',拼音:'du2 ling3',平仄:'仄仄'},
      {词:'危峰',拼音:'wei1 feng1',平仄:'平平'},
      {词:'奇峰',拼音:'qi2 feng1',平仄:'平平'},
      {词:'秀峰',拼音:'xiu4 feng1',平仄:'仄平'}
    ],
    '石上': [
      {词:'石上',拼音:'shi2 shang4',平仄:'仄仄'},
      {词:'崖前',拼音:'ya2 qian2',平仄:'平平'},
      {词:'涧底',拼音:'jian4 di3',平仄:'仄仄'},
      {词:'峰顶',拼音:'feng1 ding3',平仄:'平仄'},
      {词:'岩畔',拼音:'yan2 pan4',平仄:'平仄'}
    ],
    '松间': [
      {词:'松间',拼音:'song1 jian1',平仄:'平平'},
      {词:'竹外',拼音:'zhu2 wai4',平仄:'仄仄'},
      {词:'林中',拼音:'lin2 zhong1',平仄:'平平'},
      {词:'柳下',拼音:'liu3 xia4',平仄:'仄仄'},
      {词:'梅边',拼音:'mei2 bian1',平仄:'平平'}
    ],
    '空山': [
      {词:'空山',拼音:'kong1 shan1',平仄:'平平'},
      {词:'深林',拼音:'shen1 lin2',平仄:'平平'},
      {词:'幽谷',拼音:'you1 gu3',平仄:'平仄'},
      {词:'寒山',拼音:'han2 shan1',平仄:'平平'},
      {词:'荒径',拼音:'huang1 jing4',平仄:'平仄'}
    ],
    '流水': [
      {词:'流水',拼音:'liu2 shui3',平仄:'平仄'},
      {词:'逝水',拼音:'shi4 shui3',平仄:'仄仄'},
      {词:'清泉',拼音:'qing1 quan2',平仄:'平平'},
      {词:'长河',拼音:'chang2 he2',平仄:'平平'},
      {词:'飞瀑',拼音:'fei1 pu4',平仄:'平仄'}
    ],
    '落花': [
      {词:'落花',拼音:'luo4 hua1',平仄:'仄平'},
      {词:'飞花',拼音:'fei1 hua1',平仄:'平平'},
      {词:'残花',拼音:'can2 hua1',平仄:'平平'},
      {词:'繁花',拼音:'fan2 hua1',平仄:'平平'},
      {词:'落英',拼音:'luo4 ying1',平仄:'仄平'}
    ],
    '芳草': [
      {词:'芳草',拼音:'fang1 cao3',平仄:'平仄'},
      {词:'青草',拼音:'qing1 cao3',平仄:'平仄'},
      {词:'春草',拼音:'chun1 cao3',平仄:'平仄'},
      {词:'秋草',拼音:'qiu1 cao3',平仄:'平仄'},
      {词:'野草',拼音:'ye3 cao3',平仄:'仄仄'}
    ],
    '垂柳': [
      {词:'垂柳',拼音:'chui2 liu3',平仄:'平仄'},
      {词:'杨柳',拼音:'yang2 liu3',平仄:'平仄'},
      {词:'青柳',拼音:'qing1 liu3',平仄:'平仄'},
      {词:'弱柳',拼音:'ruo4 liu3',平仄:'仄仄'},
      {词:'烟柳',拼音:'yan1 liu3',平仄:'平仄'}
    ],
    '青松': [
      {词:'青松',拼音:'qing1 song1',平仄:'平平'},
      {词:'苍松',拼音:'cang1 song1',平仄:'平平'},
      {词:'古松',拼音:'gu3 song1',平仄:'仄平'},
      {词:'寒松',拼音:'han2 song1',平仄:'平平'},
      {词:'劲松',拼音:'jing4 song1',平仄:'仄平'}
    ],
    '翠竹': [
      {词:'翠竹',拼音:'cui4 zhu2',平仄:'仄仄'},
      {词:'修竹',拼音:'xiu1 zhu2',平仄:'平仄'},
      {词:'疏竹',拼音:'shu1 zhu2',平仄:'平仄'},
      {词:'青竹',拼音:'qing1 zhu2',平仄:'平仄'},
      {词:'寒竹',拼音:'han2 zhu2',平仄:'平仄'}
    ],
    '寒梅': [
      {词:'寒梅',拼音:'han2 mei2',平仄:'平平'},
      {词:'疏梅',拼音:'shu1 mei2',平仄:'平平'},
      {词:'老梅',拼音:'lao3 mei2',平仄:'仄平'},
      {词:'红梅',拼音:'hong2 mei2',平仄:'平平'},
      {词:'白梅',拼音:'bai2 mei2',平仄:'仄平'}
    ],
    '落叶': [
      {词:'落叶',拼音:'luo4 ye4',平仄:'仄仄'},
      {词:'残叶',拼音:'can2 ye4',平仄:'平仄'},
      {词:'飞叶',拼音:'fei1 ye4',平仄:'平仄'},
      {词:'黄叶',拼音:'huang2 ye4',平仄:'平仄'},
      {词:'秋叶',拼音:'qiu1 ye4',平仄:'平仄'}
    ],
    '红叶': [
      {词:'红叶',拼音:'hong2 ye4',平仄:'平仄'},
      {词:'霜叶',拼音:'shuang1 ye4',平仄:'平仄'},
      {词:'丹叶',拼音:'dan1 ye4',平仄:'平仄'},
      {词:'落叶',拼音:'luo4 ye4',平仄:'仄仄'},
      {词:'秋叶',拼音:'qiu1 ye4',平仄:'平仄'}
    ],
    '新芽': [
      {词:'新芽',拼音:'xin1 ya2',平仄:'平平'},
      {词:'春芽',拼音:'chun1 ya2',平仄:'平平'},
      {词:'嫩芽',拼音:'nen4 ya2',平仄:'仄平'},
      {词:'新枝',拼音:'xin1 zhi1',平仄:'平平'},
      {词:'嫩叶',拼音:'nen4 ye4',平仄:'仄仄'}
    ],
    '春芳': [
      {词:'春芳',拼音:'chun1 fang1',平仄:'平平'},
      {词:'秋实',拼音:'qiu1 shi2',平仄:'平仄'},
      {词:'晚秀',拼音:'wan3 xiu4',平仄:'仄仄'},
      {词:'时芳',拼音:'shi2 fang1',平仄:'平平'},
      {词:'群英',拼音:'qun2 ying1',平仄:'平平'}
    ],
    '秋芳': [
      {词:'秋芳',拼音:'qiu1 fang1',平仄:'平平'},
      {词:'残芳',拼音:'can2 fang1',平仄:'平平'},
      {词:'晚芳',拼音:'wan3 fang1',平仄:'仄平'},
      {词:'寒香',拼音:'han2 xiang1',平仄:'平平'},
      {词:'秋实',拼音:'qiu1 shi2',平仄:'平仄'}
    ],
    '山花': [
      {词:'山花',拼音:'shan1 hua1',平仄:'平平'},
      {词:'野花',拼音:'ye3 hua1',平仄:'仄平'},
      {词:'幽花',拼音:'you1 hua1',平仄:'平平'},
      {词:'林花',拼音:'lin2 hua1',平仄:'平平'},
      {词:'繁花',拼音:'fan2 hua1',平仄:'平平'}
    ],
    '芳树': [
      {词:'芳树',拼音:'fang1 shu4',平仄:'平仄'},
      {词:'嘉树',拼音:'jia1 shu4',平仄:'平仄'},
      {词:'绿树',拼音:'lv4 shu4',平仄:'仄仄'},
      {词:'春树',拼音:'chun1 shu4',平仄:'平仄'},
      {词:'古木',拼音:'gu3 mu4',平仄:'仄仄'}
    ],
    '苔痕': [
      {词:'苔痕',拼音:'tai2 hen2',平仄:'平平'},
      {词:'藓迹',拼音:'xian3 ji4',平仄:'仄仄'},
      {词:'草痕',拼音:'cao3 hen2',平仄:'仄平'},
      {词:'花痕',拼音:'hua1 hen2',平仄:'平平'},
      {词:'霜痕',拼音:'shuang1 hen2',平仄:'平平'}
    ],
    '柳絮': [
      {词:'柳絮',拼音:'liu3 xu4',平仄:'仄仄'},
      {词:'飞絮',拼音:'fei1 xu4',平仄:'平仄'},
      {词:'杨花',拼音:'yang2 hua1',平仄:'平平'},
      {词:'落絮',拼音:'luo4 xu4',平仄:'仄仄'},
      {词:'轻絮',拼音:'qing1 xu4',平仄:'平仄'}
    ],
    '微雨': [
      {词:'微雨',拼音:'wei1 yu3',平仄:'平仄'},
      {词:'细雨',拼音:'xi4 yu3',平仄:'仄仄'},
      {词:'轻雨',拼音:'qing1 yu3',平仄:'平仄'},
      {词:'疏雨',拼音:'shu1 yu3',平仄:'平仄'},
      {词:'寒雨',拼音:'han2 yu3',平仄:'平仄'}
    ],
    '夜雨': [
      {词:'夜雨',拼音:'ye4 yu3',平仄:'仄仄'},
      {词:'秋雨',拼音:'qiu1 yu3',平仄:'平仄'},
      {词:'春雨',拼音:'chun1 yu3',平仄:'平仄'},
      {词:'寒雨',拼音:'han2 yu3',平仄:'平仄'},
      {词:'冷雨',拼音:'leng3 yu3',平仄:'仄仄'}
    ],
    '秋风': [
      {词:'秋风',拼音:'qiu1 feng1',平仄:'平平'},
      {词:'春风',拼音:'chun1 feng1',平仄:'平平'},
      {词:'凉风',拼音:'liang2 feng1',平仄:'平平'},
      {词:'寒风',拼音:'han2 feng1',平仄:'平平'},
      {词:'朔风',拼音:'shuo4 feng1',平仄:'仄平'}
    ],
    '晨霜': [
      {词:'晨霜',拼音:'chen2 shuang1',平仄:'平平'},
      {词:'寒霜',拼音:'han2 shuang1',平仄:'平平'},
      {词:'清霜',拼音:'qing1 shuang1',平仄:'平平'},
      {词:'秋霜',拼音:'qiu1 shuang1',平仄:'平平'},
      {词:'薄霜',拼音:'bo2 shuang1',平仄:'仄平'}
    ],
    '暮雪': [
      {词:'暮雪',拼音:'mu4 xue3',平仄:'仄仄'},
      {词:'飞雪',拼音:'fei1 xue3',平仄:'平仄'},
      {词:'春雪',拼音:'chun1 xue3',平仄:'平仄'},
      {词:'寒雪',拼音:'han2 xue3',平仄:'平仄'},
      {词:'白雪',拼音:'bai2 xue3',平仄:'仄仄'}
    ],
    '薄雾': [
      {词:'薄雾',拼音:'bo2 wu4',平仄:'仄仄'},
      {词:'轻雾',拼音:'qing1 wu4',平仄:'平仄'},
      {词:'晨雾',拼音:'chen2 wu4',平仄:'平仄'},
      {词:'烟雾',拼音:'yan1 wu4',平仄:'平仄'},
      {词:'寒雾',拼音:'han2 wu4',平仄:'平仄'}
    ],
    '烟雨': [
      {词:'烟雨',拼音:'yan1 yu3',平仄:'平仄'},
      {词:'云雨',拼音:'yun2 yu3',平仄:'平仄'},
      {词:'春雨',拼音:'chun1 yu3',平仄:'平仄'},
      {词:'秋雨',拼音:'qiu1 yu3',平仄:'平仄'},
      {词:'密雨',拼音:'mi4 yu3',平仄:'仄仄'}
    ],
    '风雪': [
      {词:'风雪',拼音:'feng1 xue3',平仄:'平仄'},
      {词:'霜雪',拼音:'shuang1 xue3',平仄:'平仄'},
      {词:'雨雪',拼音:'yu3 xue3',平仄:'仄仄'},
      {词:'寒雪',拼音:'han2 xue3',平仄:'平仄'},
      {词:'飞雪',拼音:'fei1 xue3',平仄:'平仄'}
    ],
    '骤雨': [
      {词:'骤雨',拼音:'zhou4 yu3',平仄:'仄仄'},
      {词:'急雨',拼音:'ji2 yu3',平仄:'仄仄'},
      {词:'暴雨',拼音:'bao4 yu3',平仄:'仄仄'},
      {词:'疏雨',拼音:'shu1 yu3',平仄:'平仄'},
      {词:'甘雨',拼音:'gan1 yu3',平仄:'平仄'}
    ],
    '春寒': [
      {词:'春寒',拼音:'chun1 han2',平仄:'平平'},
      {词:'秋寒',拼音:'qiu1 han2',平仄:'平平'},
      {词:'夜寒',拼音:'ye4 han2',平仄:'仄平'},
      {词:'天寒',拼音:'tian1 han2',平仄:'平平'},
      {词:'岁寒',拼音:'sui4 han2',平仄:'仄平'}
    ],
    '新晴': [
      {词:'新晴',拼音:'xin1 qing2',平仄:'平平'},
      {词:'初晴',拼音:'chu1 qing2',平仄:'平平'},
      {词:'晚晴',拼音:'wan3 qing2',平仄:'仄平'},
      {词:'秋晴',拼音:'qiu1 qing2',平仄:'平平'},
      {词:'春晴',拼音:'chun1 qing2',平仄:'平平'}
    ],
    '残雪': [
      {词:'残雪',拼音:'can2 xue3',平仄:'平仄'},
      {词:'积雪',拼音:'ji1 xue3',平仄:'平仄'},
      {词:'寒雪',拼音:'han2 xue3',平仄:'平仄'},
      {词:'暮雪',拼音:'mu4 xue3',平仄:'仄仄'},
      {词:'春雪',拼音:'chun1 xue3',平仄:'平仄'}
    ],
    '轻烟': [
      {词:'轻烟',拼音:'qing1 yan1',平仄:'平平'},
      {词:'炊烟',拼音:'chui1 yan1',平仄:'平平'},
      {词:'暮烟',拼音:'mu4 yan1',平仄:'仄平'},
      {词:'寒烟',拼音:'han2 yan1',平仄:'平平'},
      {词:'云烟',拼音:'yun2 yan1',平仄:'平平'}
    ],
    '霜风': [
      {词:'霜风',拼音:'shuang1 feng1',平仄:'平平'},
      {词:'寒风',拼音:'han2 feng1',平仄:'平平'},
      {词:'朔风',拼音:'shuo4 feng1',平仄:'仄平'},
      {词:'秋风',拼音:'qiu1 feng1',平仄:'平平'},
      {词:'凉风',拼音:'liang2 feng1',平仄:'平平'}
    ],
    '雨声': [
      {词:'雨声',拼音:'yu3 sheng1',平仄:'仄平'},
      {词:'风声',拼音:'feng1 sheng1',平仄:'平平'},
      {词:'泉声',拼音:'quan2 sheng1',平仄:'平平'},
      {词:'钟声',拼音:'zhong1 sheng1',平仄:'平平'},
      {词:'涛声',拼音:'tao1 sheng1',平仄:'平平'}
    ],
    '归舟': [
      {词:'归舟',拼音:'gui1 zhou1',平仄:'平平'},
      {词:'渔舟',拼音:'yu2 zhou1',平仄:'平平'},
      {词:'孤舟',拼音:'gu1 zhou1',平仄:'平平'},
      {词:'客舟',拼音:'ke4 zhou1',平仄:'仄平'},
      {词:'行舟',拼音:'xing2 zhou1',平仄:'平平'}
    ],
    '归雁': [
      {词:'归雁',拼音:'gui1 yan4',平仄:'平仄'},
      {词:'征雁',拼音:'zheng1 yan4',平仄:'平仄'},
      {词:'寒雁',拼音:'han2 yan4',平仄:'平仄'},
      {词:'去鸿',拼音:'qu4 hong2',平仄:'仄平'},
      {词:'落雁',拼音:'luo4 yan4',平仄:'仄仄'}
    ],
    '游子': [
      {词:'游子',拼音:'you2 zi3',平仄:'平仄'},
      {词:'客子',拼音:'ke4 zi3',平仄:'仄仄'},
      {词:'行人',拼音:'xing2 ren2',平仄:'平平'},
      {词:'归人',拼音:'gui1 ren2',平仄:'平平'},
      {词:'远客',拼音:'yuan3 ke4',平仄:'仄仄'}
    ],
    '故人': [
      {词:'故人',拼音:'gu4 ren2',平仄:'仄平'},
      {词:'友人',拼音:'you3 ren2',平仄:'仄平'},
      {词:'佳人',拼音:'jia1 ren2',平仄:'平平'},
      {词:'离人',拼音:'li2 ren2',平仄:'平平'},
      {词:'情人',拼音:'qing2 ren2',平仄:'平平'}
    ],
    '相思': [
      {词:'相思',拼音:'xiang1 si1',平仄:'平平'},
      {词:'幽思',拼音:'you1 si1',平仄:'平平'},
      {词:'别绪',拼音:'bie2 xu4',平仄:'仄仄'},
      {词:'愁怀',拼音:'chou2 huai2',平仄:'平平'},
      {词:'乡梦',拼音:'xiang1 meng4',平仄:'平仄'}
    ],
    '愁绪': [
      {词:'愁绪',拼音:'chou2 xu4',平仄:'平仄'},
      {词:'心绪',拼音:'xin1 xu4',平仄:'平仄'},
      {词:'情绪',拼音:'qing2 xu4',平仄:'平仄'},
      {词:'幽怀',拼音:'you1 huai2',平仄:'平平'},
      {词:'别绪',拼音:'bie2 xu4',平仄:'仄仄'}
    ],
    '乡愁': [
      {词:'乡愁',拼音:'xiang1 chou2',平仄:'平平'},
      {词:'离愁',拼音:'li2 chou2',平仄:'平平'},
      {词:'闲愁',拼音:'xian2 chou2',平仄:'平平'},
      {词:'新愁',拼音:'xin1 chou2',平仄:'平平'},
      {词:'旧愁',拼音:'jiu4 chou2',平仄:'仄平'}
    ],
    '别情': [
      {词:'别情',拼音:'bie2 qing2',平仄:'仄平'},
      {词:'离情',拼音:'li2 qing2',平仄:'平平'},
      {词:'柔情',拼音:'rou2 qing2',平仄:'平平'},
      {词:'深情',拼音:'shen1 qing2',平仄:'平平'},
      {词:'幽情',拼音:'you1 qing2',平仄:'平平'}
    ],
    '心事': [
      {词:'心事',拼音:'xin1 shi4',平仄:'平仄'},
      {词:'心愿',拼音:'xin1 yuan4',平仄:'平仄'},
      {词:'情怀',拼音:'qing2 huai2',平仄:'平平'},
      {词:'幽怀',拼音:'you1 huai2',平仄:'平平'},
      {词:'愁怀',拼音:'chou2 huai2',平仄:'平平'}
    ],
    '相逢': [
      {词:'相逢',拼音:'xiang1 feng2',平仄:'平平'},
      {词:'相遇',拼音:'xiang1 yu4',平仄:'平仄'},
      {词:'重逢',拼音:'chong2 feng2',平仄:'平平'},
      {词:'初见',拼音:'chu1 jian4',平仄:'平仄'},
      {词:'相见',拼音:'xiang1 jian4',平仄:'平仄'}
    ],
    '离别': [
      {词:'离别',拼音:'li2 bie2',平仄:'平仄'},
      {词:'分手',拼音:'fen1 shou3',平仄:'平仄'},
      {词:'辞别',拼音:'ci2 bie2',平仄:'平仄'},
      {词:'惜别',拼音:'xi1 bie2',平仄:'仄仄'},
      {词:'告别',拼音:'gao4 bie2',平仄:'仄仄'}
    ],
    '寂寞': [
      {词:'寂寞',拼音:'ji4 mo4',平仄:'仄仄'},
      {词:'孤独',拼音:'gu1 du2',平仄:'平仄'},
      {词:'寂寥',拼音:'ji4 liao2',平仄:'仄平'},
      {词:'冷清',拼音:'leng3 qing1',平仄:'仄平'},
      {词:'幽寂',拼音:'you1 ji4',平仄:'平仄'}
    ],
    '孤独': [
      {词:'孤独',拼音:'gu1 du2',平仄:'平仄'},
      {词:'孤单',拼音:'gu1 dan1',平仄:'平平'},
      {词:'寂寞',拼音:'ji4 mo4',平仄:'仄仄'},
      {词:'寂寥',拼音:'ji4 liao2',平仄:'仄平'},
      {词:'孑立',拼音:'jie2 li4',平仄:'仄仄'}
    ],
    '夜思': [
      {词:'夜思',拼音:'ye4 si1',平仄:'仄平'},
      {词:'秋思',拼音:'qiu1 si1',平仄:'平平'},
      {词:'乡思',拼音:'xiang1 si1',平仄:'平平'},
      {词:'幽思',拼音:'you1 si1',平仄:'平平'},
      {词:'愁思',拼音:'chou2 si1',平仄:'平平'}
    ],
    '离人': [
      {词:'离人',拼音:'li2 ren2',平仄:'平平'},
      {词:'游人',拼音:'you2 ren2',平仄:'平平'},
      {词:'客人',拼音:'ke4 ren2',平仄:'仄平'},
      {词:'归人',拼音:'gui1 ren2',平仄:'平平'},
      {词:'行人',拼音:'xing2 ren2',平仄:'平平'}
    ],
    '日暮': [
      {词:'日暮',拼音:'ri4 mu4',平仄:'仄仄'},
      {词:'岁暮',拼音:'sui4 mu4',平仄:'仄仄'},
      {词:'春暮',拼音:'chun1 mu4',平仄:'平仄'},
      {词:'秋暮',拼音:'qiu1 mu4',平仄:'平仄'},
      {词:'向晚',拼音:'xiang4 wan3',平仄:'仄仄'}
    ],
    '春深': [
      {词:'春深',拼音:'chun1 shen1',平仄:'平平'},
      {词:'秋深',拼音:'qiu1 shen1',平仄:'平平'},
      {词:'夜深',拼音:'ye4 shen1',平仄:'仄平'},
      {词:'更深',拼音:'geng1 shen1',平仄:'平平'},
      {词:'幽深',拼音:'you1 shen1',平仄:'平平'}
    ],
    '此时': [
      {词:'此时',拼音:'ci3 shi2',平仄:'仄平'},
      {词:'今时',拼音:'jin1 shi2',平仄:'平平'},
      {词:'当时',拼音:'dang1 shi2',平仄:'平平'},
      {词:'昔时',拼音:'xi1 shi2',平仄:'仄平'},
      {词:'来时',拼音:'lai2 shi2',平仄:'平平'}
    ],
    '今夜': [
      {词:'今夜',拼音:'jin1 ye4',平仄:'平仄'},
      {词:'昨夜',拼音:'zuo2 ye4',平仄:'仄仄'},
      {词:'寒夜',拼音:'han2 ye4',平仄:'平仄'},
      {词:'长夜',拼音:'chang2 ye4',平仄:'平仄'},
      {词:'深夜',拼音:'shen1 ye4',平仄:'平仄'}
    ],
    '明朝': [
      {词:'明朝',拼音:'ming2 zhao1',平仄:'平平'},
      {词:'来朝',拼音:'lai2 zhao1',平仄:'平平'},
      {词:'今朝',拼音:'jin1 zhao1',平仄:'平平'},
      {词:'来日',拼音:'lai2 ri4',平仄:'平仄'},
      {词:'明旦',拼音:'ming2 dan4',平仄:'平仄'}
    ],
    '经年': [
      {词:'经年',拼音:'jing1 nian2',平仄:'平平'},
      {词:'常年',拼音:'chang2 nian2',平仄:'平平'},
      {词:'年年',拼音:'nian2 nian2',平仄:'平平'},
      {词:'昨年',拼音:'zuo2 nian2',平仄:'仄平'},
      {词:'昔年',拼音:'xi1 nian2',平仄:'仄平'}
    ],
    '终日': [
      {词:'终日',拼音:'zhong1 ri4',平仄:'平仄'},
      {词:'整日',拼音:'zheng3 ri4',平仄:'仄仄'},
      {词:'尽日',拼音:'jin4 ri4',平仄:'仄仄'},
      {词:'连日',拼音:'lian2 ri4',平仄:'平仄'},
      {词:'竟日',拼音:'jing4 ri4',平仄:'仄仄'}
    ],
    '须臾': [
      {词:'须臾',拼音:'xu1 yu2',平仄:'平平'},
      {词:'俄顷',拼音:'e2 qing3',平仄:'平仄'},
      {词:'瞬间',拼音:'shun4 jian1',平仄:'仄平'},
      {词:'刹那',拼音:'cha4 na4',平仄:'仄仄'},
      {词:'片刻',拼音:'pian4 ke4',平仄:'仄仄'}
    ],
    '独立': [
      {词:'独立',拼音:'du2 li4',平仄:'仄仄'},
      {词:'独坐',拼音:'du2 zuo4',平仄:'仄仄'},
      {词:'孤坐',拼音:'gu1 zuo4',平仄:'平仄'},
      {词:'伫立',拼音:'zhu4 li4',平仄:'仄仄'},
      {词:'静立',拼音:'jing4 li4',平仄:'仄仄'}
    ],
    '徘徊': [
      {词:'徘徊',拼音:'pai2 huai2',平仄:'平平'},
      {词:'踌躇',拼音:'chou2 chu2',平仄:'平平'},
      {词:'流连',拼音:'liu2 lian2',平仄:'平平'},
      {词:'伫立',拼音:'zhu4 li4',平仄:'仄仄'},
      {词:'顾盼',拼音:'gu4 pan4',平仄:'仄仄'}
    ],
    '凝望': [
      {词:'凝望',拼音:'ning2 wang4',平仄:'平仄'},
      {词:'远望',拼音:'yuan3 wang4',平仄:'仄仄'},
      {词:'遥望',拼音:'yao2 wang4',平仄:'平仄'},
      {词:'眺望',拼音:'tiao4 wang4',平仄:'仄仄'},
      {词:'注视',拼音:'zhu4 shi4',平仄:'仄仄'}
    ],
    '回首': [
      {词:'回首',拼音:'hui2 shou3',平仄:'平仄'},
      {词:'回头',拼音:'hui2 tou2',平仄:'平平'},
      {词:'回望',拼音:'hui2 wang4',平仄:'平仄'},
      {词:'顾盼',拼音:'gu4 pan4',平仄:'仄仄'},
      {词:'回眸',拼音:'hui2 mou2',平仄:'平平'}
    ],
    '长啸': [
      {词:'长啸',拼音:'chang2 xiao4',平仄:'平仄'},
      {词:'高歌',拼音:'gao1 ge1',平仄:'平平'},
      {词:'长歌',拼音:'chang2 ge1',平仄:'平平'},
      {词:'悲歌',拼音:'bei1 ge1',平仄:'平平'},
      {词:'狂歌',拼音:'kuang2 ge1',平仄:'平平'}
    ],
    '归来': [
      {词:'归去',拼音:'gui1 qu4',平仄:'平仄'},
      {词:'归来',拼音:'gui1 lai2',平仄:'平平'},
      {词:'还来',拼音:'huan2 lai2',平仄:'平平'},
      {词:'回去',拼音:'hui2 qu4',平仄:'平仄'},
      {词:'归至',拼音:'gui1 zhi4',平仄:'平仄'}
    ],
    '泪痕': [
      {词:'泪痕',拼音:'lei4 hen2',平仄:'仄平'},
      {词:'愁痕',拼音:'chou2 hen2',平仄:'平平'},
      {词:'墨痕',拼音:'mo4 hen2',平仄:'仄平'},
      {词:'啼痕',拼音:'ti2 hen2',平仄:'平平'},
      {词:'旧痕',拼音:'jiu4 hen2',平仄:'仄平'}
    ],
    '月影': [
      {词:'月影',拼音:'yue4 ying3',平仄:'仄仄'},
      {词:'花影',拼音:'hua1 ying3',平仄:'平仄'},
      {词:'竹影',拼音:'zhu2 ying3',平仄:'仄仄'},
      {词:'云影',拼音:'yun2 ying3',平仄:'平仄'},
      {词:'树影',拼音:'shu4 ying3',平仄:'仄仄'}
    ],
    '松声': [
      {词:'松声',拼音:'song1 sheng1',平仄:'平平'},
      {词:'泉声',拼音:'quan2 sheng1',平仄:'平平'},
      {词:'风声',拼音:'feng1 sheng1',平仄:'平平'},
      {词:'雨声',拼音:'yu3 sheng1',平仄:'仄平'},
      {词:'钟声',拼音:'zhong1 sheng1',平仄:'平平'}
    ],
    '霜痕': [
      {词:'霜痕',拼音:'shuang1 hen2',平仄:'平平'},
      {词:'雪迹',拼音:'xue3 ji4',平仄:'仄仄'},
      {词:'露痕',拼音:'lu4 hen2',平仄:'仄平'},
      {词:'烟痕',拼音:'yan1 hen2',平仄:'平平'},
      {词:'冰纹',拼音:'bing1 wen2',平仄:'平平'}
    ],
    '晚来': [
      {词:'晚来',拼音:'wan3 lai2',平仄:'仄平'},
      {词:'夜至',拼音:'ye4 zhi4',平仄:'仄仄'},
      {词:'暮归',拼音:'mu4 gui1',平仄:'仄平'},
      {词:'夕临',拼音:'xi1 lin2',平仄:'仄平'},
      {词:'秋深',拼音:'qiu1 shen1',平仄:'平平'}
    ],
    '人事': [
      {词:'人事',拼音:'ren2 shi4',平仄:'平仄'},
      {词:'世态',拼音:'shi4 tai4',平仄:'仄仄'},
      {词:'物情',拼音:'wu4 qing2',平仄:'仄平'},
      {词:'尘事',拼音:'chen2 shi4',平仄:'平仄'},
      {词:'天时',拼音:'tian1 shi2',平仄:'平平'}
    ],
    '夜深': [
      {词:'夜深',拼音:'ye4 shen1',平仄:'仄平'},
      {词:'昼静',拼音:'zhou4 jing4',平仄:'仄仄'},
      {词:'秋高',拼音:'qiu1 gao1',平仄:'平平'},
      {词:'晓寒',拼音:'xiao3 han2',平仄:'仄平'},
      {词:'日暮',拼音:'ri4 mu4',平仄:'仄仄'}
    ],
    '新雨': [
      {词:'新雨',拼音:'xin1 yu3',平仄:'平仄'},
      {词:'微霜',拼音:'wei1 shuang1',平仄:'平平'},
      {词:'骤雨',拼音:'zhou4 yu3',平仄:'仄仄'},
      {词:'轻烟',拼音:'qing1 yan1',平仄:'平平'},
      {词:'暮雪',拼音:'mu4 xue3',平仄:'仄仄'}
    ],
    '王孙': [
      {词:'王孙',拼音:'wang2 sun1',平仄:'平平'},
      {词:'游子',拼音:'you2 zi3',平仄:'平仄'},
      {词:'客子',拼音:'ke4 zi3',平仄:'仄仄'},
      {词:'归人',拼音:'gui1 ren2',平仄:'平平'},
      {词:'故人',拼音:'gu4 ren2',平仄:'仄平'}
    ]
  };

  function getWordSynonyms(word) {
    return (WORD_SYNONYMS[word] || []).slice();
  }

  /* 找「包含点击位置那个字」的最长词条（双向匹配）。
   * 旧实现只从 startIndex 向后匹配，点词尾字会漏掉整词。
   * 新实现枚举所有词条，凡其覆盖区间包含 startIndex 即候选，取最长。
   * chars 为单字字符数组；返回 { word: 词, start: 起点, length: 长度 }，无匹配返回 null。 */
  function findWordAt(chars, startIndex) {
    var keys = Object.keys(WORD_SYNONYMS);
    var best = null;
    for (var i = 0; i < keys.length; i++) {
      var w = keys[i];
      var len = w.length;
      if (len < 2) continue;
      // 起点 st 满足：st <= startIndex <= st+len-1，且区间不越界
      var stMin = Math.max(0, startIndex - len + 1);
      var stMax = Math.min(startIndex, chars.length - len);
      for (var st = stMin; st <= stMax; st++) {
        var seg = chars.slice(st, st + len).join('');
        if (seg === w && (!best || len > best.length)) {
          best = { word: w, start: st, length: len };
          break; // 同一词只需一个覆盖位置
        }
      }
    }
    return best;
  }

  /* ---------- 4. 文案模板：固定句式占位，待后续替换 ---------- */

  var TEXT_TEMPLATES = {
    // 百分比制文案：统一以「格律完整度百分比」呈现，不再出现主观评级字样
    summary: '格律完整度：{total}%。完整度扣减明细：平仄违规减{pzCut}%，押韵出韵减{ymCut}%，{dzLabel}减{dzCut}%。',
    lineExpected: '第{index}句应然平仄：{pattern}',
    candidate: '{字}（{平仄}）'
  };

  /* ---------- 5. 扩展位：其余轨道第一版不实现 ---------- */

  var TRACKS = {
    jueju: { enabled: true, name: '绝句' },
    lvshi: { enabled: true, name: '律诗' },
    guti:  { enabled: false, name: '古体诗', note: 'UI 入口已开放（宽松口径：押韵+齐言+通用诗病），引擎接入中' },
    ci:    { enabled: true, name: '词', note: '词牌谱/多音字/领字三份数据已接入，按词牌检测' },
    dayou: { enabled: false, name: '打油诗', note: '第一版不实现' }
  };

  /* 取谱：不传 variantId 时返回默认谱（向后兼容）；传入时取对应正格。 */
  function getPattern(formId, variantId) {
    var base = PATTERNS[formId];
    if (!base) return null;
    if (!variantId || variantId === base.id) return base;
    var list = base.variants || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === variantId) return list[i];
    }
    return base;
  }
  function getPatternVariants(formId) {
    var base = PATTERNS[formId];
    return base ? (base.variants || []).slice() : [];
  }
  function getTrack(formId) {
    var p = PATTERNS[formId];
    return p ? p.track : null;
  }
  global.PoemData = {
    CHAR_TABLE: CHAR_TABLE,
    PATTERNS: PATTERNS,
    SYNONYMS: SYNONYMS,
    WORD_SYNONYMS: WORD_SYNONYMS,
    TEXT_TEMPLATES: TEXT_TEMPLATES,
    TRACKS: TRACKS,
    lookupChar: lookupChar,
    getSynonyms: getSynonyms,
    getWordSynonyms: getWordSynonyms,
    findWordAt: findWordAt,
    getPattern: getPattern,
    getPatternVariants: getPatternVariants,
    getTrack: getTrack
  };
})(window);
