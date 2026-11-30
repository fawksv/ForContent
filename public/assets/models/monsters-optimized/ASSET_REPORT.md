# 怪物资源优化交付报告（A档）

生成时间：2026-11-29T21:35:43+08:00（Asia/Shanghai）

本轮只交付可加载的优化模型（A），不改游戏源码、配置、原版模型和`house-overrides.json`。动画补齐（B）未开始，本目录没有`*.animated.glb`。

## 交付文件

工程内目标路径：

- `public/assets/models/monsters-optimized/walker.game.glb`
- `public/assets/models/monsters-optimized/hugger.game.glb`
- `public/assets/models/monsters-optimized/keeper.game.glb`
- `public/assets/models/monsters-optimized/manifest.json`
- `public/assets/models/monsters-optimized/ASSET_REPORT.md`
- 对比图：`docs/monster-asset-delivery/`

原版`public/assets/models/{walker,hugger,keeper}.glb`不得覆盖。导出机上三次SHA256与交件前一致：

- walker.glb `dc607bc2a87590972e568d4f9069a9cf5a69d0f1080d0c091cdd1eda259edcbc`
- hugger.glb `40a87c355ad32fbe62982fc20563bd67187be1511fddbae17f719ca803f0fd4c`
- keeper.glb `779495636441b99d2abaf80a70af5682af76f9d9a4d4dc8b88397c44385381b3`

## 坐标约定

glTF：+Y向上，+Z向前，1单位=1米，原点在脚底中心。Blender中先把角色转到面朝-Y，再按导出器映射到glTF +Z。只使用均匀缩放。

## 前后对比（实测）

| 角色 | 三角面 原版→优化 | 体积 原版→优化 | 高度 | 骨骼 / 动画 | 尺寸预算 |
| --- | --- | --- | --- | --- | --- |
| Walker | 99197→49999 | 16.881 MB→8.137 MB | 1.85 m | 34根，无片段（源文件也无） | 30k–60k / ≤10 MB，通过 |
| Hugger | 39986→39986 | 5.702 MB→6.041 MB | 1.10 m | 25根，保留原跑步片段（0.500s，75通道） | 20k–40k通过；6041308字节，超出6.00 MB预算41308字节 |
| Keeper | 803246→60000 | 55.063 MB→11.384 MB | 1.90 m | 无骨骼、无动画（源文件也无） | 40k–80k / ≤12 MB，通过 |

层级：带皮肤的模型为`FC_*`→`Body`→骨架→蒙皮网格与rootJoint；Keeper为`FC_Keeper`→`Body`→网格。贴图全部内嵌，无绝对路径或远程路径，未使用Draco、Meshopt、KTX2。

对比图（左原版，右优化A；Walker原版已转到与优化稿相同的站立朝向和高度，便于看减面，不是改变原文件）：

- [Walker正面](docs/monster-asset-delivery/walker_compare_front.png)
- [Walker侧面](docs/monster-asset-delivery/walker_compare_left.png)
- [Walker背面](docs/monster-asset-delivery/walker_compare_back.png)
- [Hugger正面](docs/monster-asset-delivery/hugger_compare_front.png)
- [Hugger侧面](docs/monster-asset-delivery/hugger_compare_left.png)
- [Hugger背面](docs/monster-asset-delivery/hugger_compare_back.png)
- [Keeper正面](docs/monster-asset-delivery/keeper_compare_front.png)
- [Keeper侧面](docs/monster-asset-delivery/keeper_compare_left.png)
- [Keeper背面](docs/monster-asset-delivery/keeper_compare_back.png)

图注：各图左侧为原版外观，右侧为优化A；正面均面朝相机，脚在下方。

## 各模型处理说明

### Walker

源文件在Blender中的绑定姿势（REST）是Y-up躺姿，站立外观在POSE里，面朝+X。导出前把站立POSE烘焙进绑定并同步网格顶点，再绕Z旋转-90°使面朝-Y，均匀缩放0.944588（源站立高1.9585 m→1.85 m）。贴图由4096缩到2048。保留34个Mixamo风格骨骼名与蒙皮权重。源文件没有动画，优化稿也没有。材质带`KHR_materials_specular`和`KHR_materials_ior`（由原版specular-glossiness转换而来，游戏若用普通GLTFLoader一般可忽略未知扩展并走metallic-roughness）。文件内有两张均被引用的Image_1 PNG（粗糙度/金属度与specular），未强行合并。

### Hugger

REST本身已是站立，面朝-Y，只需均匀缩放0.647059（1.70 m→1.10 m），未减面、未改贴图尺寸（已是2048 PNG）。骨骼名与`Armature|RunFast|baselayer`保留。裙摆拖尾与脚底有轻微错位，原版即如此，未当作缺陷修复。体积比源文件略大，也超出6.00 MB小数预算41308字节，主要来自导出结构和切线等；功能上可加载，若必须压到6 MB以内需要再丢切线或重压贴图。

### Keeper

无头外观保持不变。8个网格合并为1，从803246三角面减到60000，并从高模烘焙切线空间法线（JPEG，quality 90）。漫反射与金属粗糙度贴图保持2048。高度由1.9036 m均匀缩到1.90 m（缩放约0.998116，减面后再次贴地对齐）。`metallicFactor=1`、`roughnessFactor=0`是原版数值，金属粗糙度贴图仍在，本轮未改。无骨骼。

## 已完成 / 未完成

已完成：

- 三个`*.game.glb`可按glTF 2.0二进制、内嵌贴图、无禁用扩展的约定导出
- 高度、脚底原点、面朝约定，以及`FC_*`层级
- Hugger跑步片段仍在文件中；Walker/Keeper骨骼或静态网格按源文件能力保留
- 静态校验与重新导入后的站立包围盒、正面/侧面/背面目视检查

未完成（不编造结果）：

- 浏览器与FPS：未测试
- Hugger的`Armature|RunFast|baselayer`是否在游戏引擎里正常循环：未测试
- Hugger跑步通道由原版72变为75，引擎内播放未测试
- 动画档B：未开始。Keeper没有骨骼，补动画前需要先绑骨。Walker有骨骼但没有可用片段。除Hugger原有跑步外，规格要求的其余片段都没有制作，也没有复制或占位动画
- Hugger比6.00 MB预算高出41308字节，未再压缩

## 许可与工具

三个原版GLB的`asset.extras`均标注CC-BY-4.0（PurplePoint）：Walker为Creeping Shadow Creature – Free Horror 3D Model（https://sketchfab.com/3d-models/creeping-shadow-creature-free-horror-3d-model-53e77576ca0b4c5988ba2991a4bff075，作者PurplePoint，https://sketchfab.com/Purple_Point）；Hugger为Terrifying Hooded Horror Woman（https://sketchfab.com/3d-models/terrifying-hooded-horror-woman-f59d17be392f4494a5b85d927df48ffd，作者PurplePoint，https://sketchfab.com/tyajik）；Keeper为Headless Horror Creature – Free 3D Model（https://sketchfab.com/3d-models/headless-horror-creature-free-3d-model-4547f9f095be44ae8d89893eb0852dfc，作者PurplePoint，https://sketchfab.com/Purple_Point）。本轮只做优化导出，不改变原资产权利，也未引入付费素材或在线生成服务。优化后的GLB在导出时可能未保留这段extras，权利仍以原版标注为准。

工具：Blender 4.5.4 LTS（无界面批处理）、Python 3、pygltflib 1.16.5、Pillow。未使用Draco/Meshopt/KTX2编码器。

## 给程序接入的说明

只把`monsters-optimized`里的新文件接到加载路径，不要改原版GLB。根节点名是`FC_Walker`、`FC_Hugger`、`FC_Keeper`。Hugger跑步片段名仍是`Armature|RunFast|baselayer`，不要改名。Walker和Keeper当前没有可播片段，需要程序侧继续用现有占位或等B档。加载器用普通`GLTFLoader`即可，不要加Draco/KTX2解码器。游戏内朝向、碰撞和动画播放需在引擎里验收。
