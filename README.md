# 《节目效果》FOR CONTENT

Three.js + Vite，PC键鼠第一人称游戏。公寓与凶宅使用 GLB 美术。V0.2.0 流程：主菜单→出租屋→团队集合→入屋自由探索60秒→主动查看团队群聊→一楼异常灯光及镜头引导→手机无信号→第二阶段HUD及背包解锁。第二阶段已接入基础生存、武器、物资与怪物/空间基础联动；正式怪物动画与完整人工验收仍待完成。

## 运行

```sh
npm install
npm run dev
npm test
npm run build
```

WASD移动、鼠标转头、E交互、C举放摄像机、Esc暂停。阅读文件时Esc先放下纸张。设备键与交互键可改绑。

电脑通知和打开聊天为自动动画；手机使用独立通知卡片。设置中可减弱屏幕动态特效。

新版剧情存于 for-content.progress.v2，旧版进度保留在v1而不自动导入。设置独立保存，沿用原设置。八个检查点 CP00–CP07：坐姿、起身、公寓手机完成、抵达外围、设备领取、进入凶宅、凶宅群聊完成、异界开启。另每40秒有效游戏时间覆盖自动存档；暂停/失焦不计时，动画/加载期间延后至安全状态保存。继续游戏恢复最新位置、朝向、门与探索进度，兼容原v2检查点。

原版代码和设计：Git标签 v0.1.0，归档分支 archive/v0.1.0，提交46e8bf5。当前在 develop/v0.2.0 增量修改。归档仅在本机，无远程备份。

详见 GAME_DESIGN.md。浏览器回归：先启动服务，再执行 npm run test:browser（默认5173，可通过GAME_URL配置，需附?debug=1）。

公寓迁移与调试说明见 [APARTMENT_MIGRATION.md](docs/APARTMENT_MIGRATION.md)。开发地址追加 `?debug=1` 后按 F3 显示碰撞、交互区与坐标。追加 `?apartment=legacy` 可回退原公寓；旧公寓浏览器回归使用 `npm run test:browser:legacy`，GAME_URL 需带 `?debug=1&apartment=legacy`。

存档专项回归：开发服务启动后运行 `node tests/autosave.browser.cjs`（默认5175，或通过GAME_URL指定带 `?debug=1` 的地址）。

新闻与账单使用程序纸张、中文 CanvasTexture 和通用物品检视：拖动旋转、滚轮缩放、文字阅读、Esc 平滑放回。实现与扩展接口见 [ITEM_INSPECTION.md](docs/ITEM_INSPECTION.md)。专项验证：`node tests/documents.browser.cjs`。

摄像机遵循 Notion FC-7（2026-11-28）：仅凶宅内可举起，自动录制并显示录制时长；黄绿色夜视帮助暗处探索。屋外按键提示“现在还没必要开始拍摄”。

开场已迁到客厅墙角的原有笔记本：坐垫低坐姿，交互起身后自由探索。餐桌手机、新闻和账单保持原位；原台式电脑不再加载。


## 凶宅 V0.2.0

采用 `public/assets/models/abandoned_house.glb`，保留原始文件和附带街区背景，只编辑凶宅组件。依据最新要求保留原户型，不补造客房/儿童房，保留原模型两处卫生间的原有马桶，已删除误放在走廊的新增马桶。血条不显示“生命值”文字。

开发入口：`?debug=1`，右上角可跳转凶宅、重置剧情、跳过等待、触发消息/异常、开启第二阶段；F3 显示碰撞、房间和触发区；F4 打开组件编辑器，可在列表或画面中选取组件，修改变换、显隐、碰撞、交互和剧情触发参数。保存写入 `public/assets/house-overrides.json`，正式构建会加载它；生产版本没有编辑或调试入口。手电功能及设置已完全移除，仅使用摄像机夜视。背包默认 B、换弹默认 R，均可改绑；第二阶段前只提示“现在没必要这么做”。

凶宅保存沿用 v2 存档。新增 `house` 阶段及一次性事件状态；演出中途的存档读取回到稳定调查状态。旧灰盒位置因场景版本不同会回退新出生点，已记录的公寓序章进度仍兼容。

检查命令：`node tools/analyze-house.mjs`、`npm test`、`npm run build`。开发服务器启动后可运行 `tests/house-assets.browser.cjs`、`house-interactions.browser.cjs`、`house-story.browser.cjs`、`house-timer.browser.cjs`、`house-editor.browser.cjs`；默认端口5174。构建后运行 `node tests/house-production.browser.cjs` 检查生产入口。浏览器回归使用现有 Playwright 和本机 Chrome。

交付说明与修改清单：`docs/HOUSE_V020.txt`；原始节点层级、材质清单、各网格边界和SHA256：`docs/house-model-analysis.json`。


## 定时与剧情检查点存档升级

每40秒有效游戏时间与CP00–CP07即时检查点共用同一请求队列、保存接口和恢复接口。新封装版本为3，沿用 `for-content.progress.v2` 存储键并兼容旧v2；后台备用关键快照为 `for-content.checkpoint.backup`。仅成功保存会重置存档时钟，剧情计时不受影响。加载、演出、检视、危险位置和未来追击/攻击/传送状态会延迟保存；死亡/结局禁止写档。

当前数据结构、检查点接入、回退规则、死亡生命周期接口及测试见 `docs/SAVE_UPGRADE.txt`。存档单元测试：`npm test`；浏览器专项：`node tests/save-checkpoints.browser.cjs`、`node tests/save-safety.browser.cjs`，默认开发地址5174。`docs/save-checkpoint-fixtures.json` 包含实际流程生成的八个检查点示例。

外部到达场景现也使用同一凶宅GLB，不再先显示灰盒。凶宅群聊为从上往下的聊天气泡，公寓锁屏通知保持原样。地下室在一楼左侧走廊的标识门后，演出展示向下楼梯后恢复原位置、原朝向和控制。住宅采用午夜环境与局部窗边月光，摄像机为黄绿色夜视，取景器只显示四角短线；任务提示在右上角。
门口团队已使用新增的女负责人及男成员模型。角色自然垂手、随主角转身，说话人有点头和手势，暂停同步冻结；CP04读档不重播对话。实现及素材署名见 docs/TEAM_CHARACTERS.txt 和 public/assets/character-credits.txt。手枪模型署名见 public/assets/model-credits.txt。

M3-A/B 生存框架：见 [SURVIVAL_M3.md](docs/SURVIVAL_M3.md)。左键攻击、B 背包、R 换弹；F4 支持配置物资生成点。专项回归：`node tests/survival.browser.cjs`（默认端口 5175，可用 GAME_URL 覆盖）。

M3-A/B 已按确认规则更新：第二阶段有限体力、2 秒可中断治疗、统一九格（每格 1 个急救包／1 个任务道具／最多 10 发子弹，按拾取顺序）、无独立物品数量上限。替换武器留在新武器原点，弹匣随实例保存。F4 新增房间、门触发、安全落点、怪物出生/巡逻及衣柜配置；详细操作、兼容规则、接口和测试见 [SURVIVAL_M3.md](docs/SURVIVAL_M3.md)。默认左 Shift 奔跑，攻击与奔跑也可改绑。

M3-C 怪物与空间：实现、实际模型清单、配置/编辑器、旧档兼容、测试与未完成项见 [M3_C_IMPLEMENTATION.md](docs/M3_C_IMPLEMENTATION.md)。第二阶段拾取或替换地下室武器后触发 Walker 演出，结束立即解锁随机门与“想办法离开这里”；可躲藏柜体为一楼、二楼走廊及主卧三处。正式控制时间为手枪/普通小刀 2 秒、撬棍 4 秒、背刺 6 秒。开场团队消息支持退出后接续，夜视已压低过曝并保留距离衰减。


2026-11-30：统一图片九格、交互白光、29 个新增桌面／箱顶补给候选、任务物随机表面、地下室首次遭遇、死亡演出及寻路分帧优化已接入。补给每局一次，旧档保留原分布并补入新点一次。完整新增流程回归：`node tests/nov30.browser.cjs`（默认 5178），另运行怪物、原剧情、材料及存档安全专项。任务物仍为测试占位，正式仪式与其他结局未制作。
