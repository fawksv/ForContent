# 《节目效果》FOR CONTENT

Three.js + Vite，PC键鼠灰盒。当前 V0.2 序章：主菜单→出租屋→手机通知→团队集合→进入凶宅，入屋后不再推进剧情，无拍摄计时或评分。

## 运行

```sh
npm install
npm run dev
npm test
npm run build
```

WASD移动、鼠标转头、E交互、C举放摄像机、F手电、Esc暂停。阅读文件时Esc先放下纸张。设备键与交互键可改绑。

电脑通知和打开聊天为自动动画；手机使用独立通知卡片。设置中可减弱屏幕动态特效。

新版剧情存于 for-content.progress.v2，旧版进度保留在v1而不自动导入。设置独立保存，沿用原设置。五个检查点：坐姿、手机完成、抵达外围、设备领取、进入凶宅。

原版代码和设计：Git标签 v0.1.0，归档分支 archive/v0.1.0，提交46e8bf5。当前在 develop/v0.2.0 增量修改。归档仅在本机，无远程备份。

详见 GAME_DESIGN.md。浏览器回归：先启动服务，再执行 npm run test:browser（默认5175，可通过GAME_URL配置，需附?debug=1）。
