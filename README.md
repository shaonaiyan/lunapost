# 星夜邮局 · LUNAPOST

一段可以亲手拆开的盲盒演示。纸盒落到胡桃木桌面，点击盒身拿近，转到正面拉开封条，再向上掀盖。包装采用黑猫邮差 Luna 的手办产品图，盒内为空。

![落桌后的包装盒](web/frames/lift0.webp)

## 直接试玩

下载 `offline/Lunapost_Luna.html`，用支持 WebGL 2 的桌面浏览器打开。文件内嵌了实时渲染用的贴图与 Three.js，可以离线运行。

## 运行源码

在仓库根目录运行以下命令。

```sh
python -m http.server 8000 --directory web
```

访问 [本地演示](http://localhost:8000/)。也可将 `web/` 直接部署为静态网站。浏览器无法使用 WebGL 2 时，网页会切换至预渲染兼容模式，旋转角度和撕条姿态有限。

## 操作

- 点击盒身拿近，再次点击放回。放回后保留拆封状态。
- 在近看状态拖动旋转，滚轮或双指缩放。
- 抓住红色拉片向右撕，可松手后继续。撕完向上掀盖，点击盒盖合上。
- 空格逐步演示，Esc 放回，R 重新装盒。

## 工程结构

| 文件 | 内容 |
| --- | --- |
| `web/main.js` | 交互与状态切换 |
| `web/box.js` | 盒身、内耳、封条几何与撕裂求解 |
| `web/motion.js` | 落桌碰撞与拿起、放回动作 |
| `web/light.js`、`web/render.js` | GLSL 材质、桌面反射、投影和兼容渲染 |
| `web/sound.js` | 纸张和碰撞音效 |
| `web/frames/` | 兼容模式图像序列 |
| `models/Lunapost_Luna.glb` | 带材质的五部件静态纸盒模型，以米为单位 |
| `models/Lunapost.blend` | Blender 4.3.2 编辑工程，含贴图、相机和灯光 |

模型文件只包含包装。物理求解与交互由网页代码实现。Three.js r180 的 MIT 许可见 [web/LICENSE](web/LICENSE)。

## 还原模型

模型分卷保存在 `models/`。下载整个仓库并解压，在根目录运行 `python models/restore.py`，即可合并并校验上表中的两个模型。网页试玩无需此步骤。
