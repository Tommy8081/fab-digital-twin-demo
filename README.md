# Fab 设备自动化 · 2.5D/3D 数字孪生寻址与监控大屏原型

> 面向半导体 Fab 设备自动化课打造的 **零独立显卡（核显 / 办公 PC / 大屏电视盒子稳跑 60 FPS）**、**纯本地平面底图秒升 2.5D/3D** 的自动化电脑寻址与实时监控大屏原型。

🌐 **在线预览地址（GitHub Pages）**：[https://tommy8081.github.io/fab-digital-twin-demo/](https://tommy8081.github.io/fab-digital-twin-demo/)  
📦 **GitHub 仓库**：[https://github.com/Tommy8081/fab-digital-twin-demo](https://github.com/Tommy8081/fab-digital-twin-demo)

---

## ✨ 核心亮点与业务设计原则

1. **贴合 Fab 现场真实物理分布（严守非机台内部约束）**
   - 所有被管设备（**OPI 操作员终端**、**Sensor 采集工控机**、**Stocker/OHB 货架电脑**）均精准布设于 **Bay 操作道侧、Chase 维修道柱位（C01~C12）机柜旁或 Stocker 货架区**，绝不装在机台内部；机台区域仅作简洁平面线框参照，避免冗余建模。
2. **100% 浏览器本地加载（符合 Fab 资安红线）**
   - 「更换本地 Fab 底图」与「替换现场实拍图」完全基于浏览器原生 `FileReader` 在本机内存处理，**零外部图片上传请求**，不留存任何厂区图纸到远端服务器。
3. **白底图纸一键变大屏科技暗黑底图**
   - 公司手头的 Visio / PPT / Excel / CAD 导出平面图通常为白底黑线。点击顶部 **「🌙 暗黑科技滤镜」**，系统在本地 Canvas 自动将白底智能反相为深海蓝科技底色（`#091426` 基调 + 青蓝线条），让红/黄/绿状态呼吸灯在大屏几米外依然一眼清晰；也可一键切回 **「☀️ 浅色原图」**。
4. **3D 垂直分层彻底解决货架叠放遮挡痛点**
   - 货架电脑原生支持 **`1F / 2F / 3F` 垂直高度层**与镂空三层机架微缩模型（带垂直引线落点），同一平面 `(u, v)` 坐标上下叠放 3 台电脑也能在 3D 视角下清晰区分、逐台点选。
5. **Bay 级联动告警 + 秒级飞跃寻址 + 现场“最后一米”定位**
   - 任一 Bay 内出现离线或 Sensor 越限告警时，整条 Bay 2.5D 立体边框联动红光脉冲呼吸；
   - 顶部搜索框支持按 `Hostname / IP / Bay / 柱位关键词` 秒级定位，0.8 秒平滑镜头飞跃并用金色聚光环高亮目标；
   - 点击任意电脑弹出右侧详情抽屉：物理寻址指引、现场安装位置示意图（支持本地替换实拍图）、CPU/内存/C盘/D盘遥测条、关键守护进程状态与最近 30 采样点实时 Sensor 趋势曲线。
6. **无 GPU 极致轻量性能**
   - 基于纯原生 HTML/CSS/JS + Three.js（零构建步骤），单设备 3D 模型严格控制在 `< 200` 三角面，关闭昂贵实时阴影改用轻量径向接触阴影，`devicePixelRatio` 上限锁定为 `2`，底部状态栏实时显示 FPS、三角面数与 Draw Calls。

---

## 🚀 10 秒上手：在公司内网替换真实 Fab 底图与打点

### 方式一：直接在线体验
打开 [https://tommy8081.github.io/fab-digital-twin-demo/](https://tommy8081.github.io/fab-digital-twin-demo/)（底图与照片均纯本地读取，不上传网络）。

### 方式二：下载仓库在公司本地 / 内网一键运行
```bash
git clone https://github.com/Tommy8081/fab-digital-twin-demo.git
cd fab-digital-twin-demo

# 任选其一启动本地静态服务（推荐，体验最稳）：
python -m http.server 8080
# 或 Node.js：
npx serve -l 8080 .
```
随后在 Chrome / Edge 打开 `http://127.0.0.1:8080` 即可。（注：如果公司内网完全断外网无法访问 jsDelivr/unpkg CDN，只需提前将 `three@0.169.0` 的 `three.module.js` 与 `OrbitControls.js` 放到仓库 `./vendor/` 目录，并修改 `index.html` 中 `<script type="importmap">` 指向 `./vendor/` 即可 100% 离线运行。）

### 替换真实 Fab 底图 & 零代码日常维护步骤
1. 点击顶部工具栏 **「🖼️ 更换本地 Fab 底图」**，选择你本地的 `PNG / JPG / WEBP / SVG` 厂区简易平面图；
   - 系统自动按新图宽高比缩放 3D 地板，所有设备基于归一化坐标 `(u, v) ∈ [0, 1]` 自动对齐不跑偏。
2. 如底图是白底黑线，确保 **「🌙 暗黑科技滤镜」** 为开启状态。
3. 点击顶部 **「✏️ 编辑 / 打点模式」**：
   - **新增设备**：直接点击底图上对应的走廊、柱位或货架空地，填写 Hostname、类型（OPI/Sensor/货架）、层高（`1F/2F/3F`）、IP 与现场位置指引；
   - **调整位置**：鼠标左键按住已有 3D 电脑直接拖拽至准确走廊位置，松手自动更新 `(u, v)` 与所属 Bay；
   - **修改/删除**：点击已有电脑弹窗修改属性或删除；
   - **持久化与团队共享**：点击 **「💾 保存到浏览器」** 写入本地 `localStorage`，或点击 **「📤 导出 JSON 台账」** 发给同事，同事点 **「📥 导入 JSON」** 即可同步整厂点位。

---

## 📁 项目结构（极简零构建）

```text
fab-digital-twin-demo/
├── index.html   # 主入口（HUD 布局 + Three.js ES Module importmap）
├── styles.css   # 工业级大屏暗黑视觉样式
├── data.js      # Bay 分区定义、32 台预置示例台账与现场安装 SVG 示意图生成器
├── app.js       # Three.js 3D 场景、暗黑滤镜、交互打点、详情抽屉与 Sensor 实时曲线引擎
└── README.md    # 使用说明与后端接入规范
```

---

## 🔌 后续对接真实数据（Ping / Telegraf / FastAPI）接口建议

原型前端数据完全解耦，后续只需在 `app.js` 中用定时 `fetch('/api/v1/fab/devices')` 或 WebSocket 替换内置模拟波动即可接入真实监控数据。推荐单台设备 JSON 返回格式如下：

```json
{
  "id": "dev-10",
  "hostname": "FAB2-SEN-B03-02",
  "type": "sensor",
  "bay": "Bay-03",
  "u": 0.438,
  "v": 0.285,
  "layer": "1F",
  "status": "alarm",
  "alarmReason": "CDA 气压超上限阈值 (0.78 MPa > 0.72 MPa)",
  "ip": "10.68.13.202",
  "mac": "00:1B:44:23:AA:02",
  "os": "Ubuntu 22.04 LTS RT",
  "owner": "林佳豪 (Sensor 组)",
  "location": "Bay-03 西侧 Chase 走廊 · C05 柱位机柜 1F 下层",
  "cpu": 68,
  "mem": 64,
  "diskC": 58,
  "diskD": 62,
  "latency": 3.1,
  "uptime": "128d 07h 19m",
  "daemons": [
    { "name": "SensorCollector.service", "ok": true },
    { "name": "Telegraf_Agent", "ok": true }
  ],
  "sensor": {
    "label": "CDA 压缩空气气压",
    "unit": "MPa",
    "min": 0.50,
    "max": 0.85,
    "lowLimit": 0.58,
    "highLimit": 0.72,
    "history": [0.65, 0.66, 0.67, 0.74, 0.78]
  }
}
```

### 常见自动化课采集链路建议
- **在线状态与延迟**：后端 FastAPI / Go 定时并发 ICMP Ping + TCP 端口探测（5~10s 周期）。
- **主机性能（CPU / 内存 / C 盘 / 进程）**：在各工控机部署轻量 **Telegraf** 或 **Windows Exporter / Node Exporter** 写入 InfluxDB / Prometheus，大屏后端聚合输出 JSON。
- **Sensor 实时曲线**：通过 Modbus TCP / OPC-UA / MQTT 采集网关汇聚最近 30 个采样点写入时序库（InfluxDB / TDengine）供详情抽屉实时拉取。
