# 给 grokbot 的独立任务：三种怪物游戏资源优化与动画补齐

## 目标及边界

你负责 Three.js 网页游戏《节目效果》的怪物美术资源处理。另一位开发者同时负责 AI、战斗、导航、空间、衣柜和存档，请不要修改游戏源码、配置、原始模型或 house-overrides.json，避免互相覆盖。

先交付 A：可独立使用的优化模型。B：动画补齐是后续独立交付，不要让动画工作阻塞模型交付。如果工具不支持某项工作，明确列出未完成项，不用空动画或复制同一动作冒充完成。

## 输入

项目目录：`D:\grindworker\新形态人机交互\网页游戏`

只读原始文件：

| 怪物 | 路径 | 当前资源情况 |
| --- | --- | --- |
| Walker | public/assets/models/walker.glb | 约 16.9 MB、99,197 三角面、34 骨骼、无内置动画 |
| Hugger | public/assets/models/hugger.glb | 约 5.7 MB、39,986 三角面、25 骨骼，动画 Armature\|RunFast\|baselayer，约 0.5 秒 |
| Keeper | public/assets/models/keeper.glb | 约 55.1 MB、803,246 三角面、8 个 mesh、无骨骼、无动画 |

项目已有静态资源分析：`docs/monster-assets.json`。其中包围盒来自 glTF accessor 与节点矩阵，并未完整应用蒙皮姿态，不能据此直接推断人体站立高度与正面；必须在实际加载、评估蒙皮后视觉核对。

## A：优先交付优化模型

1. 保留用户选择的怪物外观、轮廓、比例、贴图内容和关键细节。Keeper 必须保持无头造型。不要换人物、增加配件或自行设计新怪物。
2. 优先减面 Keeper；正确保留 UV、法线、材质分配。必要时把高模细节烘焙到法线贴图，禁止仅删掉身体部件降低面数。
3. 优化 Walker、Hugger 时保留可用骨骼、蒙皮权重和 Hugger 原有跑步动画；骨骼名称没有必要就不要修改。不得输出失去蒙皮或动画的“优化版”。
4. 初版预算目标如下，属于工程目标，不以牺牲明显外观为代价硬凑数字。不能达到时报告实测结果与原因。

| 怪物 | 优先目标三角面数 | GLB 文件体积目标 |
| --- | --- | --- |
| Keeper | 40,000–80,000 | ≤ 12 MB |
| Walker | 30,000–60,000 | ≤ 10 MB |
| Hugger | 20,000–40,000 | ≤ 6 MB |

5. 贴图优先最大 2048×2048，小配件可 1024；保留必要透明通道。没有合理收益不要粗暴压到很小。使用标准 PNG/JPEG 内嵌 GLB；暂不引入 KTX2、Draco、Meshopt 或外部解码依赖。当前游戏直接使用 GLTFLoader，没有这些解码器配置。
6. 输出 glTF 2.0 二进制 GLB，贴图全部内嵌，不依赖本机绝对路径或远程 URL。尽量减少不必要的材质槽与 draw call，但不能合并出错误透明效果。
7. 用统一的模型导出契约：+Y 向上、身体正前方 +Z，站立脚底中心为原点，1 单位 = 1 米。Walker 中立站姿高度 1.85 m；Hugger 中立姿态高度 1.10 m；Keeper 中立姿态高度 1.90 m。保持身体比例，按整体统一缩放，不强拉伸。报告原版到导出版的缩放/旋转修正。动画帧不得造成二次单位缩放。
8. 为方便接入，输出根节点名 FC_Walker / FC_Hugger / FC_Keeper。身体视觉在子树 Body 中；有骨骼则保留完整骨架。不要把可见身体放在依赖游戏摄像机的特殊层级里。

输出到新目录，绝不覆盖原文件：

```
public/assets/models/monsters-optimized/walker.game.glb
public/assets/models/monsters-optimized/hugger.game.glb
public/assets/models/monsters-optimized/keeper.game.glb
```

## B：有能力再补齐骨骼与动画

可在 A 交付后继续。Keeper 需要先绑定骨骼；Walker 与 Hugger 优先复用已有骨架和合法兼容动作，必要时重定向。静态模型不算有骨骼动画。

动作名称严格按下表，放在各自 GLB 的 animations 数组里。不得把三种角色塞入同一 GLB。

| 模型 | 循环动作 | 单次动作 |
| --- | --- | --- |
| Walker | Idle、Walk、Run、Stagger | Attack、Recover、Inspect |
| Hugger | Waiting、Approach、Attached、Flee | Attach、Detach |
| Keeper | Idle、Stagger | Attack、Recover |

动作要求：

- 所有移动动作原地播放（in-place），根节点不随动画累计平移或转向。游戏负责移动和朝向；允许骨盆自然起伏。
- Walker Attack 是抓挠，Keeper Attack 必须具有清楚前摇、挥击和恢复；Keeper 不做寻找目标、追逐或自动转向动作。
- Walker Inspect 表现为伸手查看柜门，不要自带衣柜、玩家或镜头。
- Hugger Attach / Attached / Detach 只表现自身身体动作，不加入玩家模型，不控制摄像机；游戏负责挂点、回头观察和抱附解除。
- Stagger 可循环用于不同持续时间；Recover 独立播放。不要把 2 / 4 / 6 秒硬焊到单条受击动作。
- 不需要死亡、处决、强制镜头、正式音效或对白。
- 提供每条单次动作的建议前摇结束、命中时刻、恢复结束，单位为秒；这些是接入元数据，游戏逻辑仍由另一位开发者控制。
- 用现有合法动作或程序制作，记录来源与授权。不购买付费资产或启动付费服务；需要收费的选项只报告，不执行。

B 完成后另存 `walker.animated.glb`、`hugger.animated.glb`、`keeper.animated.glb`，仍放在 monsters-optimized 目录，保留 A 的 .game.glb，不覆盖已经交付版本。

## 随资源交付的说明

在同一输出目录新增 `manifest.json`，内容至少包含：

```json
{
  "version": 1,
  "units": "meter",
  "up": "+Y",
  "forward": "+Z",
  "origin": "feet-center",
  "models": {
    "walker": {
      "file": "walker.game.glb",
      "height": 1.85,
      "triangles": 0,
      "bytes": 0,
      "bones": 0,
      "materials": 0,
      "textures": [],
      "clips": [],
      "missingClips": [],
      "sourceTransformCorrection": {},
      "notes": []
    }
  }
}
```

示例中的 0 必须替换为实测值；hugger、keeper 同样列出。textures 写名称、尺寸、格式；clips 写名称、时长、是否循环、是否 in-place，攻击动作附事件时间。无法测量的项写 null 并说明原因，不能编数字。

另交付 `ASSET_REPORT.md`，写清前后面数/体积/材质数量、实际完成项、缺失项、授权来源和验证工具。附原版与优化版同视角的正面、侧面、背面对比图；有动画则附短视频或帧序列。预览资料放在 `docs/monster-asset-delivery/`，不要放进游戏加载目录。

## 验收

- 原始三个 GLB 的 SHA256 未变化。
- 新 GLB 可在 Three.js GLTFLoader 中直接加载；贴图完整，没有缺文件、NaN 变换、破面或蒙皮爆炸。
- 中立姿态满足 +Y / +Z / 米制 / 脚底中心原点，角色高度符合约定。所有动作播放后仍保持正确尺度与脚底关系。
- 面数、纹理大小和体积实测写入说明。没有运行浏览器或帧率测试，就明确写“未测试”，不要宣称性能验收通过。
- Hugger 原有跑步动画保留；导出前后都能正常播放。
- 有新增动作就逐条播放检查，循环衔接正常、根节点不漂移、不同动作不会依赖同一条被重命名的假动作。
- 只交付资源与说明，游戏代码和项目配置由另一位开发者接入。

如果时间或工具能力有限，先只完成 Keeper 的 A，再做 Walker、Hugger 的 A，最后再评估 B。请先返回第一批可用文件及 manifest，不用等所有动画完成。
