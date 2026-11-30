# 纸质文档与通用物品检视

## 原文与剧情边界

账单 `bill` 与新闻 `record` 的正文仍唯一来自 `src/story/config.js` 中的 `PROLOGUE.documents`。未修改该文件。纸面 CanvasTexture 与文字阅读面板都读取同一份 `title` / `text`，不另存或生成剧情正文。

交互入口仍为 `InteractionSystem.use()` 中原有的文档分支；不增加剧情前置条件。打开时照旧写入去重后的 `state.interactions` / `state.readInfo`，不更改 stage、storyEvents、任务完成条件或电话时序。检视期间沿用 `reading` 控制锁；场景、剧情与音频计时仍遵循现有游戏逻辑。

## 纸张资产

`src/scenes/paper-document.js` 使用 Three.js 分段平面生成轻微卷边、中心折脊和不规则纸边。正背面分别使用程序纸纹 CanvasTexture，加入颗粒、细纤维、折痕、泛黄和边缘磨损。新闻按原文绘制标题与双栏内容；账单按原文绘制标题与正文，未添加金额、日期、人物或额外新闻。

两个物品保留原 ID，与手机一起留在餐桌原位；电脑开场已迁至客厅墙角笔记本。可调整 `src/scenes/apartment-layout.js` 的相应锚点；独立透明交互区域与纸张一起移动。纸面为本地程序几何，不依赖外部 GLB。

新公寓通过 `world.inspectables: Map<id,Object3D>` 查找可拾取根对象。旧公寓回退沿用原有阅读面板。

## 可复用接口

`src/interaction/item-inspector.js` 的 `ItemInspector` 只依赖 Three.js / camera，不包含剧情、任务或 UI 代码。

```js
const inspector = new ItemInspector(camera);
inspector.open(object, {
  rotation: [0, 0, 0], // 物品正面朝向相机时的姿态修正
  readable: false,    // 纸张可开启临时阅读补光
  onReturn() {},
});
inspector.update(dt);      // 在有效游戏帧中调用；暂停时不推进
inspector.rotate(dx, dy);  // 拖动增量，旋转物品而非玩家视角
inspector.scaleBy(1.1);    // 缩放范围 0.65～1.7 倍
inspector.resetView();
inspector.close();         // 平滑放回；完成后调用 onReturn
inspector.cancel();        // 场景切换时立即还原，不调用 onReturn
```

状态：`idle → lifting → holding → returning → idle`。拾起与放回均使用 0.38 秒平滑插值；根据相机宽高比自动调整初始检视尺寸。支持有父级变换的 Object3D，不改变物品父级；放回精确恢复原位置、旋转、缩放、材质与渲染顺序。检视只临时克隆材质，避免改写共享素材；放回时释放克隆，不释放原纹理。

已有游戏集成入口可直接复用于照片、信件、日记、手机等道具：

```js
object.userData.inspection = {rotation: [0, 0, 0], readable: false};
game.interaction.inspectItem(object, {
  title: existingItem.title,
  text: existingItem.text,
  onReturn() {},
});
```

调用者负责物品是否允许检视的业务判断。通用入口不会自行写入剧情阅读记录；文档原有 `document(id)` 分支负责其原记录。当前手机剧情保持原实现，未切换到新检视入口。

## 操作与生命周期

- 原交互键拾取；鼠标拖动或方向键旋转；滚轮、＋/－及按钮缩放；R 或按钮复位。
- “文字阅读”显示可滚动的完整中文原文；“返回物品”回到三维查看。
- Esc / “放回原位”启动放回动画，动画结束后恢复移动与鼠标锁。重复关闭不会覆盖返回起点。
- 暂停、失焦与设置不推进检视动画；恢复时保持物品姿态、缩放和阅读模式，不重新拾取。
- 场景切换、返回主菜单或退出前立即取消检视，恢复物品及材质，清理阅读锁和拖动捕获。

## 验证

- `npm test`：包括纸张曲率/UV/法线、平滑拾取、旋转缩放、父级下精确放回、材质恢复、动画中取消。
- `node tests/documents.browser.cjs`：默认 `http://127.0.0.1:5173/?debug=1`，可用 GAME_URL 指定。验证实际 E 交互、纸面原文、旋转/缩放/复位、文字原文、暂停恢复、返回途中暂停、阅读记录、场景清理和 390×844 阅读布局。截图存系统临时目录。
- `npm run test:browser`：原序章完整回归，包含新闻、账单、洁具、房门、真实来电计时、手机消息、读档与离家进入凶宅。

本次验收：25 项 Node 测试与生产构建通过。Chrome/Playwright 1440×900、390×844 文档专项通过；正文和标题逐字对照现有配置，检视与返回途中暂停、精确还原、场景取消、阅读记录与旧版阅读回退均通过。新公寓完整序章（含 40 秒来电、消息、存档、团队与进入凶宅）回归通过，未出现浏览器运行时错误。
