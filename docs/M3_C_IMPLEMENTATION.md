# M3-C 实现与资源接入记录

2026-11-30 更新：下文保留 M3-C 原始实现记录。现行流程改为地下室武器拾取／替换后演出，结束立即开启随机门并推进“想办法离开这里”；三个可躲藏柜体、统一图片九格、29 个新增表面补给候选、测试任务物随机表面与配套 Keeper、交互白光、死亡演出均已接入。新规则及入口见 README 和 SURVIVAL_M3.md，完整新增流程回归为 tests/nov30.browser.cjs。首次遭遇不再以地下室高度和离开地下室为触发条件。旧存档保留物品并一次补入新补给点，原始武器分布不重抽。

本轮接入可试玩的怪物、战斗、随机空间及一处衣柜。正式怪物动画尚未交付，因此不能把本轮描述为最终美术与全部验收完成。没有新建正式仪式道具、剧情、结局或 CP08。

## 实际资源

原文件保留在 `public/assets/models/{walker,hugger,keeper}.glb`；与资源方 manifest 的原始 SHA256 全部一致。游戏改为读取 `public/assets/models/monsters-optimized/` 下的资源，其 SHA256 也与交付 manifest 全部一致。

| 模型 | 正式接入文件 | 三角面 | 文件字节 | 骨骼 / 动画 |
| --- | --- | ---: | ---: | --- |
| Walker | walker.game.glb | 49,999 | 8,136,704 | 34 骨骼；无动画片段 |
| Hugger | hugger.game.glb | 39,986 | 6,041,308 | 25 骨骼；Armature\|RunFast\|baselayer，0.5 秒 |
| Keeper | keeper.game.glb | 60,000 | 11,384,064 | 静态网格；无骨骼、无动画 |

Three.js 实际加载核对了三者 +Y 向上、脚底原点、1.85 / 1.10 / 1.90 m 高度。资源清单和节点/材质/动画分析在 `docs/monster-assets.json`，浏览器场景取样在 `docs/m3-scene-probe.json`。详细优化说明见模型目录中的 `ASSET_REPORT.md` 和 `manifest.json`。报告提到的九张比较图并未全部出现在本地交付目录；实际仅找到 Walker 正面和 Hugger 三视图，不把其余图片当作已交付。

缺失动作使用明确的程序化临时表现：Walker 的少量骨骼摆动、根节点呼吸/攻击倾斜/僵直；Keeper 的根节点攻击前摇、挥击与僵直倾斜。它们不是完整抓挠、步态或受击动画。Hugger 使用现有跑步片段，克隆动画后去掉根/髋部水平位移，其他状态使用临时表现。没有制作正式音效；`monster:sound` 提供接入事件，并复用合成测试声音。

## 模块实际状态

| 模块 | 本轮实现 |
| --- | --- |
| C1 | 模型缓存、SkeletonUtils 骨架克隆、唯一实例、独立射线碰撞代理、共享点位 JSON、编辑器与开发调试入口 |
| C2 | Walker 巡逻、支持地面/楼梯的碰撞采样 A*、门遮挡视野、脚步/枪声调查、3 秒失视转搜索、30 HP 单次攻击、僵直/控制免疫、背刺、地下室一次性遭遇 |
| C3 | 离开首次地下室遭遇后随机门激活；安全落点、房间访问次数保底、独立连接记录；Walker 实际走到源点后使用同一次连接；Hugger 只在抱附时同行；Keeper 不传送 |
| C4 | 二楼走廊 Closet002 原网格前面板分离与转轴；平滑进出、有限观察、无限躲藏、持有物收起、关闭摄像机、目击进入后的 Walker 检查与强制退出 |
| C5 | 合法随机等待点、靠近、夜视身体隐藏、逻辑继续、无伤害抱附、独立禁跑、固定身体方向的回头驱离、逃离/隐蔽重定位、衣柜拒绝及指定独白 |
| C6 | 当前测试任务道具与固定 Keeper 守护点绑定，固定朝向周期攻击、30 HP 单次伤害、武器控制，拾取后保留分身 |
| C7 | 自动化联动、真实 GLB 加载、地图入门/暂停恢复、真实刷新读档及关键原功能回归；不等同于长时间人工试玩、所有门洞实走或全部性能验收 |

攻击判定以玩家地面位置和固定躯干高度为依据，蹲下不能躲掉 Walker / Keeper 攻击。暂停冻结逻辑；背包不暂停怪物。脚步来源于玩家实际移动，蹲下不发声，行走比奔跑小。武器动画和有效帧仍使用已有 ViewmodelSystem。

## 状态机与参数位置

- `src/survival/monsters.js`：Walker / Hugger / Keeper 分立行为分支与共享武器控制、感知、呈现、快照。
- `src/survival/monster-config.js`：怪物速度、感知、攻击时长/范围、声音传播、空间安全距离。正式控制值：手枪 2 秒、小刀普通 2 秒、撬棍 4 秒、背刺 6 秒；恢复控制免疫 1 秒（测试值）。
- `src/survival/navigation.js`：基于真实碰撞和地面支持的导航，楼层高度参与节点键；运行时分帧处理 A*，避免完整寻路阻塞一帧。同步 `path()` 仅用于验证。
- `src/survival/space.js`：连接历史、随机落点、Walker 合法到达点、柜内过渡与占用。保留使用中的连接，历史闲置记录限制为约 128 条。
- `public/assets/monster-level.json`：实际关卡点位。玩家/怪物点位统一以站立眼高记录，运行时转换为地面坐标。不是每个装饰衣柜都能躲藏。

Walker 的 ControlImmunity 以独立剩余时间表示，同时继续正常追逐/搜索/巡逻；不把它当成冻结行动的额外僵直。Keeper 不读取视觉或声音、不追人、不转向锁人。Hugger 不使用攻击或僵直状态。

## 编辑器

开发地址加 `?debug=1`，F4 打开原有组件编辑器；“房间及后续玩法配置”增加 Hugger 等待角落和 Keeper 守护点。所有分类支持创建、JSON 修改位置/朝向、删除、显示标记和保存至项目。保存逻辑写入原有 `house-overrides.json`，正式游戏也读取。默认初始数据来自 `monster-level.json`；旧逻辑文件缺少怪物分类时补入合法默认点，保留旧房间和已有自定义点。

常用字段：

- monsterSpawns：`types: ["walker"]`。
- huggerWaitingPoints：至少两个合法点；不放进柜体。
- keeperGuardPoints：`itemId` 必须对应当前任务道具生成点 ID。
- safeLandings：`player` / `monster` 是否允许使用；同一房间可配多个互相分离的点。
- doorTriggers：引用原有 `door` ID，`position` 位于实际门洞中心，`radius` 是进入触发半径；正门不参与随机传送。
- closets：需 `component`、`inside`、`exit`、`inspect`、`doorAxis`、`doorSide`、`doorThickness`、`swing`；只有经过配置且能分离前面板的衣柜才启用。新增柜体需重新加载地图完成网格绑定，不是保存后立刻自动识别任意模型。

保存时检查房间引用、地面支持、身体碰撞、任务守护绑定、柜内视角和退出/检查点。它不是完整自动几何审查；新柜体仍须目视确认转轴、前面板与可观察缝隙。当前唯一启用柜体 ID 为 `upper-hall-closet`。

开发面板的“怪物 / 空间调试”查看数量、状态、路径、最后发现位置、控制时间、连接及衣柜。支持追逐、抱附、驱离、Keeper 周期、重置到合法点、程序动作预览及参数 JSON 调整。执行调试操作后以 `debug_threats` 阻止本次运行写档，重新载入恢复正常；不会额外创建正式 Walker / Hugger。生产构建不挂载该面板。

## 存档兼容

没有更换 `for-content.progress.v2`、备用检查点、设置 key 或外层封装版本 3。保留 40 秒有效游戏时间与 CP00–CP07。`survival.version` 继续为 2，增加可选 `threats`、空间访问记录和连接字段；旧第二阶段存档缺少这些字段时补默认值，不重新抽物资、不重放第一阶段。

保存怪物稳定位置/朝向、点位 ID、Keeper 任务绑定、僵直/免疫剩余时间和首次遭遇。追逐、攻击、抱附、传送和柜内/过渡通过原有安全队列延迟存档；恢复安全后才提交。柜内快照本轮不支持可靠恢复，因此不写柜内存档；旧版本仅有逻辑 closet 标记时清理该标记并恢复正常控制。正式运行不写 Attached 状态的快照。

首次遭遇已完成的旧档会保留随机空间解锁；其他缺少新遭遇标记的旧档按未触发初始化。既有生命值、体力、武器实例、弹药、任务拾取及剧情状态保留。正常新局在一楼可达点保证随机近战；明确固定的编辑器物品配置仍具有优先权。

## 验证与边界

- 单元测试：`npm test`，81 项通过，包括正式控制值、不叠加控制、单次 30 HP、蹲下命中、最后确认位置、障碍绕行与旧物资迁移。
- 构建：`npm run build` 通过；仍有 Three.js 主包超过 500 kB 的体积提示。
- `tests/monsters.browser.cjs`：真实模型加载、点位检查、地下室遭遇、控制保护、Hugger/夜视/禁跑/驱离、衣柜拒绝、柜内过渡与强制检查、随机连接、门遮挡、Walker 同连接实际追踪、跨楼层路径、安全存档队列、真实刷新后唯一性与已拾取任务状态。逐项结果保存在 `docs/m3-browser-results.json`。
- `tests/house-entry-m3.browser.cjs`：正常屋外正门交互进入、场景资源就绪、淡出归零、控制解锁、暂停/继续；在原 5178 地址通过，无运行错误。曾发现原端口未监听，已恢复原端口服务，避免让用户因更换端口丢失可见存档来源。
- `tests/house-story.browser.cjs` 与 `tests/save-safety.browser.cjs`：原剧情、CP07、危险延迟、损坏回退、死亡与重试回归通过。
- `tests/viewmodel.browser.cjs`：手枪有效帧/弹药、换弹、小刀连续同一刺击、撬棍反馈、治疗、手机/检视/真实衣柜互斥、夜视保留已装备武器、死亡收起通过。原测试中的固定下垂阈值和假衣柜已改为当前握持参数与正式组件；没有为了测试更改握持或攻击动作。
- 前端验证使用现有 Playwright / 本机 Chrome；本会话没有 Browser 插件。截图位于系统临时目录 `m3-walker-view.png`、`m3-keeper-view.png`、`m3-hugger-view.png`、`m3-closet-inside.png`，用于实际检查，不当作正式游戏资源。

尚未完成或不能宣称通过：正式动画 B 档、完整怪物音效、其他衣柜逐一验证、所有门洞/家具组合长时间实际行走、所有配置修改的可达性证明、不同 GPU/浏览器的 FPS 和内存长测、整轮任务的人工生存平衡试玩。Keeper 暂只绑定现有“任务道具（测试占位）”，没有自行设计正式仪式内容。

## 本轮主要新增/修改文件

新增：`src/survival/monster-config.js`、`monsters.js`、`navigation.js`、`level.js`、`debug.js`；`src/scenes/hiding-doors.js`；`public/assets/monster-level.json`；`tools/analyze-monsters.mjs`、`probe-m3.cjs`、`configure-m3.cjs`、`visual-m3.cjs`；`tests/monsters.test.js`、`monsters.browser.cjs`、`house-entry-m3.browser.cjs`；本报告及资源/运行分析 JSON。

修改：`src/survival/system.js`、`space.js`、`config.js`、`state.js`；`src/scenes/imported-house.js`、`house-logic.js`、`house-editor.js`；`src/main.js`、`src/core/autosave.js`、`src/interaction/interaction.js`、`src/style.css`；现有持有物浏览器回归按当前握持参数与真实衣柜组件更新断言。没有修改原始怪物 GLB。

Ctrl 蹲下及脚步改动的文件来自前一轮：`src/player/player.js`、`src/config.js`、`src/core/settings.js`、`src/core/input.js`、`src/audio/audio.js`、`src/ui/ui.js`。本轮复用其地面高度与声音事件，避免把蹲下眼高当成玩家落到下一层。

## 试玩反馈修正

### 序章团队消息恢复

重复的原因是旧恢复逻辑预先把两条消息全部放到电脑上，再从头播放追加消息的时间线。现在以 `prologueIntro` 保存通知是否已触发、已收到条数、当前演出步骤和该步骤已经经过的时间。恢复时重建已收到的消息并从剩余时间继续；收到两条后不会变成四条。

使用原有 `writeSave` / SaveSystem 与原存档 key，在 CP00 内保存这段固定坐姿 UI 演出进度，不新增检查点。仅对该段不移动玩家的坐姿演出允许稳定快照；普通过场和危险状态仍延迟。回主菜单前也保存当前步骤时间。对应新增 `src/story/intro-progress.js`，修改 `src/story/controller.js`、`src/main.js`、`src/core/save.js`。

`tests/intro-resume.browser.cjs` 实际验证通知出现、第一条未播完、第二条未播完、全部完成四种主菜单往返，以及真正刷新页面再继续；消息数量分别保持 0 / 1 / 2 / 2，未播完的步骤不重置经过时间，没有运行错误。

### 夜视过亮

原先 0.65 的全场环境提亮和屏幕 CSS 亮度叠加会洗白墙面。现在减少全场补光，使用有限距离红外照明、柔和亮部压缩、较深的绿色、边缘衰减和很轻的传感器颗粒。亮度设置对夜视单独补偿，普通视角不被压暗。世界与第一人称持有物仍只经过同一条 world → held → sensor → output 管线；红色测试片在关闭夜视后恢复原像素值。

同一 1280×800 Chrome 视角、最高亮度 1.8 的取样中，绿色通道接近饱和的比例：走廊从约 44% 降到 0%，窗边从约 73% 降到 0%。这只是两个固定视角的对比，不是全地图曝光或 FPS 验收。`tools/check-night-vision.cjs` 检查默认/最高亮度及持有物颜色恢复；截图和指标在临时目录 `night-before-*` / `night-after-*`。修改 `src/player/night-vision.js` 与主渲染调用。

### 衣柜真实交互

浏览器专项已从实际外部站位瞄准柜门，验证射线命中 `hidingSpot`，通过当前绑定交互键进入，而不只调用内部 `enterCloset()`。目前仅第二阶段二楼走廊 `upper-hall-closet` 启用；其余三个装饰柜仍未配置，第一阶段也不开放躲藏。

### Hugger 肩背抱附视角调整

保留原始模型尺寸；抱附时根据模型头部观察骨骼计算视觉抬升，使眼睛接近玩家当前眼高，身体锚点位于背后约 0.48 m，实际面部距离约 0.29 m。身体方向锁定抱附时的朝向，转动观察视角不会使模型继续躲到摄像机背后。蹲下时同步调整抬升；松脱时平滑落回地面，逻辑地面位置不被视觉抬升污染。跨空间到达时重新建立玩家背后的身体锚点，保留抱附状态。夜视不可见与肉眼回头驱离规则不变。参数集中在 monster-config.js 的 Hugger 配置。tests/hugger-attachment.browser.cjs 已验证站立/蹲下平视、约 29 cm 面部距离、朝向解耦、肉眼驱离与夜视隐藏。

