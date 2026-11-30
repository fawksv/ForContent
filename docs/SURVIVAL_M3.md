# V0.2.0 M3-A/B：第二阶段生存与受控物资

本文件按本轮确认规则更新，覆盖此前 M3 的“瞬间治疗、原点换武器、武器独立备用弹药”等临时行为。

## 已实现

- 生存系统只在 PHASE_2_OTHERWORLD 启用。序章、公寓和凶宅第一阶段不创建生存物资，不使用体力倍率、伤害、武器、背包或躲藏功能。
- 生命值 100，无自然回血。体力 100，持续奔跑 6 秒耗尽，停止奔跑 1 秒后恢复，再用 8 秒从零恢复满。耗尽后可正常行走和攻击；持续按住奔跑键不会反复抽取刚恢复的一点体力，松开后可再次奔跑。
- 左下保留生命条，新增细体力条，满体力淡出。右下圆栏显示武器轮廓图标；枪械显示弹匣/备用数量，未装备枪械显示 ×/×。
- 低生命暗红边缘和心跳提示可配置。`AudioSystem.setHeartbeatClip(buffer)` 可替换合成测试心跳，`survival:heartbeat` 为音效反馈接口。减弱动态设置会降低暗红边缘强度。
- 统一九格：每格一个急救包、一个任务道具或最多十发弹药，三选一；取消急救包和备用弹药的独立数量上限，所有物品共用九格，按拾取顺序排列。拾取弹药不要求持枪，携带空间不足时保留点位剩余弹药，不丢弃超额数量。
- 任务道具占统一背包格，取消独立无限分类与分页；武器继续不占格。消耗后其余物品维持相对拾取顺序，弹药先合并已有未满格。
- 背包只锁玩家操作，场景和威胁逻辑继续运行。受攻击关闭背包并恢复控制。
- 急救包包扎两秒，完成后才恢复四十生命并扣除一个。受击取消包扎，不治疗、不消耗；治疗时不能奔跑、攻击或换弹。暂停、设置和失焦暂停治疗计时；读档/换场景取消未完成的治疗。
- 单武器槽，武器不占普通格，不提供主动丢弃。替换后的旧武器直接放在新武器所在点位。弹匣属于独立武器实例，备用弹药属于玩家背包；反复替换和读档不会补满弹匣。
- 手枪、菜刀、撬棍和急救箱复用现有 GLB，按统一尺寸归一化。菜刀平放，场景和手持模型各有基础朝向配置；攻击包含基础手持摆动/后坐动作。拾取物不加入玩家阻挡碰撞，使用原场景的遮挡射线进行拾取与攻击。

默认 B 背包、E 交互、鼠标左键攻击、R 换弹、左 Shift 奔跑。所有动作读取 Settings 键位；设置页可改绑攻击/奔跑，兼容原交互、摄像机、背包和换弹自定义设置。

测试参数集中在 `src/survival/config.js` 的 SURVIVAL、ITEMS、ITEM_POOLS。武器伤害、距离、间隔、僵直、倒地时长均为临时配置，不代表正式平衡。

## 受控随机物资

每个 ItemSpawnPoint 包含唯一 id、room、position、rotation、allowedTypes、pool/weights 和运行时 status、instanceId、remaining、replacements。物资池条目为 `{item, weight}`，null 允许空点。坐标和朝向始终来自关卡配置，只抽取物品，不随机生成 XYZ。

支持 random（加权候选）、story（指定关键物品保证生成）及兼容旧 fixed 数据。近战点通过 `guarantee: "melee"` 排除空项和枪械，保证至少一把近战武器。

当前保留七个基础点位，并增加 29 个经碰撞、台面支撑和可达交互检查的桌面/箱顶候选点，包含一个中性任务道具占位，不增加任何剧情、仪式设定或任务要求。普通补给和近战候选采用加权物资池，枪械池暂只有现有手枪。

初始化前，`auditSpawnAccess` 沿实际凶宅碰撞采样可行走路径，检查桌面支撑、可达交互距离和遮挡；门叶视为可打开，不随机生成路径或物资位置。近战保底必须位于地下室遭遇前可达区域，关键道具与普通物资都必须能取得。编辑器保存同样执行检查；无保底、悬空或不可达配置会显示错误并拒绝保存。

分布在第二阶段首次初始化时确定，连同空点结果一并进入 CP07 快照；CP07 成功前不会发布怪物准备事件。以后仅恢复已保存的分布和实例，不重新抽取。2026-11-30 的旧档迁移仅补入缺失的新 surface: 补给点一次，保留原有点位；此后同样不重抽。编辑物资点只影响新一轮，避免编辑或重进房间改变本轮分布。

## F4 关卡编辑器

使用开发地址 `?debug=1`，进入凶宅，按 F4。正式游戏没有编辑入口。

1. 原组件选择、变换、碰撞和剧情配置保持可用。
2. 在“物资生成点”点击创建，选择点位，在 JSON 中编辑位置、朝向、房间引用、允许物品、池或权重，然后点击应用。新点初始位置仅作编辑起点，需要移到桌面等可见表面后保存。
3. 在“房间及后续玩法配置”选择房间区域、房门触发区域、玩家安全传送点、怪物出生点、巡逻点或衣柜点。点击当前位置创建、编辑 JSON、应用或删除。
4. 房间使用固定字符串 id 和 x/z/floor/w/d 区域。点位使用固定 id、room、position、rotation、radius；门触发另有 door 与 targetRoom。位置和朝向是世界坐标与弧度。安全传送点 position 是玩家眼睛位置。
5. 编辑时显示房间框和不同颜色的点位标记。被引用的房间不能直接删除；ID 不应随意更改。
6. “保存至项目”写入 `public/assets/house-overrides.json` 的 spawnPoints 和 logic；生产构建读取相同文件。仅应用而未保存不跨刷新持久化。

既有 HOUSE_ROOMS ID 保持稳定。默认安全落点从原有支持/碰撞采样结果转换，门触发基于原门 ID 建立，供后续配置微调；怪物出生、巡逻和衣柜默认列表为空，避免提前放置正式怪物或改变剧情。

## 存档兼容与 FC-9

本轮读取核对的 FC-9：<https://app.notion.com/p/42625cb856288114ac37ce3f910a5ab4>，页面更新标记为 2026-11-28。

保留原 v3 存档封装、`for-content.progress.v2` 主键、`for-content.checkpoint.backup` 备用及独立设置，不新增手动存档或玩家多槽位。仍兼容原 v2 剧情档。

生存内部 schema 升到 version 2，保存 health、stamina、regenWait、库存引用、全局备用弹药、instances、当前武器、完整点位结果和空间接口状态。危险、治疗、动画、加载或不安全位置延迟存档；死亡/结局禁止覆盖存活档。临时治疗/攻击动画不写入可恢复档。

旧 M3 生存 version 1 保留生命、已抽取结果、拾取和消耗状态，按原点位建立武器实例，旧备用弹药迁为玩家备用弹药，初次补充满体力。旧开发档若超过新携带上限，保留已有急救包并限制后续拾取；超出新容量的备用弹药保留在原武器配置点的迁移弹药包中，不凭空删除。旧 CP07 没有生存字段时只补建一次，随后正常保存。旧第一阶段档不提前初始化生存。

正常暂停返回菜单保留存档。死亡“再次尝试”读取最新有效档，损坏时使用最近关键快照；死亡“回到主菜单”清除本轮主档/备用，但保留设置。CP07 的物资状态与剧情状态先写入，再发布后续接口。

资源过渡现在等待完整 world.ready，避免复用凶宅模型的外围场景在团队资源尚未完成时先启动剧情；室内新增门触发配置不会应用到外围场景。

## 下一轮接口（不含完整玩法）

`game.survival`：

- `registerMonster(object, adapter)`：adapter 提供稳定 id、receiveHit(payload)，可提供 canSee(position)、snapshot()/restore(data)。保存时捕获快照，重新注册时恢复。注销函数清理注册。
- 攻击 payload 包含 damage、stagger、knockdown、recoverable、instanceId、weapon、source。`RecoverableThreat` 提供 active/stagger/down 的可恢复状态及回调，不实现永久杀死怪物。
- `damage(amount, source)`、`setDanger(reason, active)`、`survival:damage`、`survival:attack` 对接怪物与反馈。外部追击用 chased，内部短战斗用 combat，避免互相清除安全限制。
- `space.completeBasementEncounter()` 才解锁空间连接配置接口；CP07 的 doors-ready 仅表示基础设施准备，不开启随机传送。
- `space.connect({from,to,door})`、`space.pursuitPath(from,to)` 保存房间连接并返回跨房间追击路径；所有怪物可共享同一连接图。
- `teleport(async transfer)` 仅在遭遇完成后可调用，执行控制锁、禁写和落点验证；调用方负责选房及场景切换，本轮不随机传送玩家。
- `space.reportSight(room, position)` 保存最后发现位置，供后续视线/搜索 AI 使用；本轮不开发家具搜索。
- `space.enterCloset(id)` / `exitCloset()` / `discoverCloset(monsterId)` 使用已配置衣柜点，无躲藏时间上限。进入时调用怪物 canSee，保存目击者；目击进入即 discovered，已发现状态可受攻击。没有衣柜动画或正式搜索 AI。
- `ritualItems()` 返回任务占位引用，`consumeQuest(id)` 提供消耗与持久化接口；不规定仪式内容、正式道具或最终结局。

## 修改文件

- 生存：`src/survival/config.js`、`state.js`、`system.js`、`space.js`。
- 关卡：新增 `src/scenes/house-logic.js`、`spawn-access.js`；修改 `house-editor.js`、`imported-house.js`。
- UI：`src/ui/backpack.js`、新增 `weapon-icons.js`、`ui.js`、`index.html`、`src/style.css`。
- 接入：`src/main.js`、`src/player/player.js`、`src/audio/audio.js`、`src/core/input.js`、`settings.js`、`autosave.js`、`save.js`、`src/story/house-controller.js`、`controller.js`、`vite.config.js`。
- 测试：更新 `tests/survival.test.js`、`survival.browser.cjs`，原存档/编辑器测试支持 GAME_URL 和更明确的失败信息。
- 文档：本文件、README；八检查点专项重新生成 `docs/save-checkpoint-fixtures.json` 与对应截图。

## 验证与范围

单元测试 61 项通过；覆盖新规则、旧剧情/碰撞/检视、存档、实例替换、弹药守恒、体力时序、旧数据迁移、权重/关键保底、逻辑字段和可恢复僵直。

浏览器使用现有 Playwright + 本机 Chrome（未提供 Browser 插件）。生存专项以 1280×800 检查实际 GLB 和拾取射线、世界继续运行、治疗打断/完成、改键、六秒体力、换弹及替换、任务分类、刷新继续、低生命 HUD、编辑器全部分类增删改和写盘重读、死亡/正常菜单。另检查 390×844 背包布局，零页面/console 错误。

CP00–CP07 已逐个实际生成并逐个刷新恢复，验证 CP07 在怪物接口前写入、关闭标签后恢复；危险延后、损坏回退、死亡禁写、死亡菜单清档及设置保留已验证。原凶宅第一阶段剧情、组件编辑器回归通过。完整公寓到凶宅入屋回归通过，包含真实四十秒手机等待、文件检视、门、消息、读档、团队集合及摄像机设备领取，零浏览器错误。

命令：`npm test`、`npm run build`，开发服务后以 GAME_URL 指定地址运行 `node tests/survival.browser.cjs`、`house-story.browser.cjs`、`house-editor.browser.cjs`、`save-safety.browser.cjs`、`save-checkpoints.browser.cjs`、`apartment.browser.cjs`。

本轮不包含正式怪物设计、完整 AI、首次遭遇剧情、衣柜动画、随机空间生成、正式仪式或最终结局；上述内容只提供数据与对接边界。Windows Chrome 以外浏览器、低端 GPU 长期性能没有专项验收。Three.js 构建仍有既有大包体积提示。
