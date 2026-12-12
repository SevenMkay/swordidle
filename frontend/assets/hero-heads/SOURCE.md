# MakeHuman hm08 头部资产

- 底模、眼球和脸型滑块来自 [MakeHuman 源码仓库的固定提交](https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data)。资产版权声明见 [MakeHuman LICENSE](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/LICENSE.md)。
- 肤质来自官方 [MakeHuman System Assets](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html) 的 young_asian_male 和 young_asian_female。眉毛使用 eyebrow001，睫毛使用 eyelashes01，眼睛使用上游 high-poly 和 brown_eye。
- 上述数据采用 CC0 1.0。许可全文见同目录的 LICENSE.CC0.md。
- 导出器位于 tools/export_makehuman_heads.py。它只读取上游 CC0 数据，按官方滑块和参照点拟合，保留头部和颈部并转为 WebGL 数据。导出数据也包含贴合各头模的发根采样。游戏继续用原角色骨骼。

重新导出时，准备固定提交的 MakeHuman checkout 和已解压的官方系统资产包，再运行以下命令。需要 Python、NumPy 和 Pillow。

```text
py tools/export_makehuman_heads.py <MakeHuman checkout> <system assets> frontend/assets/hero-heads/mh08-data.js
```

## 四套男装与月下芙蕖

- 青篁客、鹤归云、曜金君和丹枫影使用 Mint 的 [East Asian Man Head](https://mint.gg/free-3d-models/east-asian-man-head)。月下芙蕖使用同一作者库的 [East Asian Woman Head](https://mint.gg/free-3d-models/east-asian-woman-head)。两个模型都按 CC0 1.0 提供。
- 保留上游面部几何和肤色贴图，裁掉原模型的衣领，将头部对齐角色现有头骨位置，再采样长发发根。
- 下载原页的 GLB 之后，可用同一套 Python 依赖重新生成运行时资产。

```text
py tools/export_qing_head.py <East Asian Man Head.glb> frontend/assets/hero-heads/qing-head-data.js
py tools/export_qing_head.py <East Asian Woman Head.glb> frontend/assets/hero-heads/lotus-head-data.js --model lotus
```
