/**
 * Fab 设备自动化 2.5D/3D 数字孪生 — 默认底图分区与预置 32 台自动化电脑台账
 * 约束：所有 OPI 电脑、Sensor 电脑、货架电脑均位于 Bay 操作道、Chase 维修道柱位或 Stocker/OHB 货架区，
 * 绝不装在机台内部；坐标采用归一化百分比 (u, v) ∈ [0, 1]，更换任意宽高比本地 Fab 底图时自动对齐不跑偏。
 */
(function (global) {
  const BAY_ZONES = [
    { id: 'Bay-01', name: 'Bay-01', process: '光刻区 Litho', u1: 0.055, v1: 0.075, u2: 0.225, v2: 0.435 },
    { id: 'Bay-02', name: 'Bay-02', process: '刻蚀区 Etch', u1: 0.240, v1: 0.075, u2: 0.410, v2: 0.435 },
    { id: 'Bay-03', name: 'Bay-03', process: '薄膜区 CVD', u1: 0.425, v1: 0.075, u2: 0.595, v2: 0.435 },
    { id: 'Bay-04', name: 'Bay-04', process: '扩散区 Diff', u1: 0.610, v1: 0.075, u2: 0.780, v2: 0.435 },
    { id: 'Bay-05', name: 'Bay-05', process: '抛光区 CMP', u1: 0.055, v1: 0.565, u2: 0.225, v2: 0.925 },
    { id: 'Bay-06', name: 'Bay-06', process: '注入区 Implant', u1: 0.240, v1: 0.565, u2: 0.410, v2: 0.925 },
    { id: 'Bay-07', name: 'Bay-07', process: '量测区 Metro', u1: 0.425, v1: 0.565, u2: 0.595, v2: 0.925 },
    { id: 'Bay-08', name: 'Bay-08', process: '湿法区 WetClean', u1: 0.610, v1: 0.565, u2: 0.780, v2: 0.925 },
    { id: 'Stocker', name: 'Stocker 货架区', process: 'AMHS / OHB 立体仓', u1: 0.815, v1: 0.075, u2: 0.955, v2: 0.925 }
  ];

  // Helper to generate realistic 30-point sensor history
  function makeSeries(base, amp, len, breachAtEnd, upper) {
    const arr = [];
    for (let i = 0; i < len; i++) {
      const wave = Math.sin(i * 0.45) * amp * 0.55 + (Math.cos(i * 1.13) * amp * 0.35);
      let v = base + wave;
      if (breachAtEnd && i >= len - 6) {
        v = upper + amp * (0.35 + (i - (len - 6)) * 0.14);
      }
      arr.push(Number(v.toFixed(2)));
    }
    return arr;
  }

  const DEFAULT_DEVICES = [
    // ==================== BAY-01 (Litho) ====================
    {
      id: 'dev-01',
      hostname: 'FAB2-OPI-B01-01',
      type: 'opi',
      bay: 'Bay-01',
      u: 0.140,
      v: 0.195,
      layer: '1F',
      status: 'online',
      ip: '10.68.11.101',
      mac: '00:1B:44:11:3A:B1',
      os: 'Windows 10 IoT LTSC 2021',
      owner: '陈志强 (自动化课)',
      location: 'Bay-01 中央操作道北段 · LIT-01 对侧立柱终端',
      cpu: 28,
      mem: 46,
      diskC: 54,
      diskD: 38,
      latency: 2.1,
      uptime: '48d 14h 22m',
      daemons: [
        { name: 'EAP_Agent.exe', ok: true },
        { name: 'OPI_UI_Shell.exe', ok: true },
        { name: 'WatchdogSvc', ok: true }
      ],
      sensor: {
        label: '环境温度监控',
        unit: '°C',
        min: 20.0,
        max: 23.0,
        lowLimit: 20.5,
        highLimit: 22.5,
        history: makeSeries(21.4, 0.35, 30, false, 22.5)
      }
    },
    {
      id: 'dev-02',
      hostname: 'FAB2-OPI-B01-02',
      type: 'opi',
      bay: 'Bay-01',
      u: 0.140,
      v: 0.345,
      layer: '1F',
      status: 'online',
      ip: '10.68.11.102',
      mac: '00:1B:44:11:3A:B2',
      os: 'Windows 10 IoT LTSC 2021',
      owner: '陈志强 (自动化课)',
      location: 'Bay-01 中央操作道南段 · 靠近主干道入口支架',
      cpu: 31,
      mem: 51,
      diskC: 61,
      diskD: 42,
      latency: 1.9,
      uptime: '62d 08h 11m',
      daemons: [
        { name: 'EAP_Agent.exe', ok: true },
        { name: 'OPI_UI_Shell.exe', ok: true },
        { name: 'WatchdogSvc', ok: true }
      ],
      sensor: {
        label: '洁净室相对湿度',
        unit: '%RH',
        min: 38,
        max: 50,
        lowLimit: 40,
        highLimit: 47,
        history: makeSeries(43.2, 1.2, 30, false, 47)
      }
    },
    {
      id: 'dev-03',
      hostname: 'FAB2-SEN-B01-01',
      type: 'sensor',
      bay: 'Bay-01',
      u: 0.068,
      v: 0.255,
      layer: '1F',
      status: 'online',
      ip: '10.68.11.201',
      mac: '00:1B:44:21:9C:01',
      os: 'Ubuntu 22.04 LTS RT',
      owner: '林佳豪 (Sensor 组)',
      location: 'Bay-01 西侧 Chase 维修道 · C01 柱位挂壁工控箱',
      cpu: 24,
      mem: 39,
      diskC: 44,
      diskD: 51,
      latency: 1.4,
      uptime: '112d 05h 40m',
      sensorTargets: [
        { du: 0.028, dv: -0.045, label: '微振探头 V-101' },
        { du: 0.025, dv: 0.052, label: 'CDA 支管压力 P-101' }
      ],
      daemons: [
        { name: 'SensorCollector.service', ok: true },
        { name: 'ModbusTCP_Bridge', ok: true },
        { name: 'Telegraf_Agent', ok: true }
      ],
      sensor: {
        label: '地面微振动速度',
        unit: 'mm/s',
        min: 0.0,
        max: 1.8,
        lowLimit: 0.05,
        highLimit: 1.2,
        history: makeSeries(0.42, 0.14, 30, false, 1.2)
      }
    },

    // ==================== BAY-02 (Etch) ====================
    {
      id: 'dev-04',
      hostname: 'FAB2-OPI-B02-01',
      type: 'opi',
      bay: 'Bay-02',
      u: 0.325,
      v: 0.205,
      layer: '1F',
      status: 'warning',
      alarmReason: 'C 盘剩余空间不足 (89%)，建议清理 EAP 日志',
      ip: '10.68.12.101',
      mac: '00:1B:44:12:4D:A1',
      os: 'Windows 10 IoT LTSC 2021',
      owner: '周明轩 (自动化课)',
      location: 'Bay-02 操作道北侧 · ETC-01/02 通道立柱终端',
      cpu: 74,
      mem: 76,
      diskC: 89,
      diskD: 64,
      latency: 4.3,
      uptime: '87d 21h 09m',
      daemons: [
        { name: 'EAP_Agent.exe', ok: true },
        { name: 'OPI_UI_Shell.exe', ok: true },
        { name: 'LogRotator.exe', ok: false }
      ],
      sensor: {
        label: '机柜散热温度',
        unit: '°C',
        min: 22,
        max: 48,
        lowLimit: 24,
        highLimit: 40,
        history: makeSeries(36.4, 1.8, 30, false, 40)
      }
    },
    {
      id: 'dev-05',
      hostname: 'FAB2-OPI-B02-02',
      type: 'opi',
      bay: 'Bay-02',
      u: 0.325,
      v: 0.355,
      layer: '1F',
      status: 'online',
      ip: '10.68.12.102',
      mac: '00:1B:44:12:4D:A2',
      os: 'Windows 10 IoT LTSC 2021',
      owner: '周明轩 (自动化课)',
      location: 'Bay-02 操作道南段 · 靠近 Central Spine 转角',
      cpu: 22,
      mem: 42,
      diskC: 51,
      diskD: 30,
      latency: 2.0,
      uptime: '39d 03h 18m',
      daemons: [
        { name: 'EAP_Agent.exe', ok: true },
        { name: 'OPI_UI_Shell.exe', ok: true },
        { name: 'WatchdogSvc', ok: true }
      ],
      sensor: {
        label: '洁净室颗粒 (0.3μm)',
        unit: 'pcs/ft³',
        min: 0,
        max: 40,
        lowLimit: 0,
        highLimit: 25,
        history: makeSeries(11.5, 2.8, 30, false, 25)
      }
    },
    {
      id: 'dev-06',
      hostname: 'FAB2-SEN-B02-01',
      type: 'sensor',
      bay: 'Bay-02',
      u: 0.252,
      v: 0.240,
      layer: '1F',
      status: 'online',
      ip: '10.68.12.201',
      mac: '00:1B:44:22:7F:11',
      os: 'Ubuntu 22.04 LTS RT',
      owner: '林佳豪 (Sensor 组)',
      location: 'Bay-02 西侧 Chase 走廊 · C03 柱位机柜中层',
      cpu: 35,
      mem: 48,
      diskC: 42,
      diskD: 56,
      latency: 1.7,
      uptime: '95d 11h 02m',
      sensorTargets: [
        { du: 0.025, dv: -0.05, label: '排气压差 ΔP-201' },
        { du: 0.028, dv: 0.045, label: '冷却水流量 F-202' }
      ],
      daemons: [
        { name: 'SensorCollector.service', ok: true },
        { name: 'OPCUA_Gateway', ok: true },
        { name: 'Telegraf_Agent', ok: true }
      ],
      sensor: {
        label: 'CDA 压缩空气气压',
        unit: 'MPa',
        min: 0.50,
        max: 0.80,
        lowLimit: 0.58,
        highLimit: 0.72,
        history: makeSeries(0.65, 0.018, 30, false, 0.72)
      }
    },
    {
      id: 'dev-07',
      hostname: 'FAB2-SEN-B02-02',
      type: 'sensor',
      bay: 'Bay-02',
      u: 0.398,
      v: 0.310,
      layer: '2F',
      status: 'online',
      ip: '10.68.12.202',
      mac: '00:1B:44:22:7F:12',
      os: 'Ubuntu 22.04 LTS RT',
      owner: '林佳豪 (Sensor 组)',
      location: 'Bay-02 东侧 Chase 走廊 · C04 柱位机柜 2F 上层',
      cpu: 29,
      mem: 44,
      diskC: 48,
      diskD: 49,
      latency: 1.6,
      uptime: '71d 19h 45m',
      sensorTargets: [
        { du: -0.025, dv: -0.04, label: '真空泵振动 V-204' },
        { du: -0.028, dv: 0.042, label: '特气管路漏液 L-205' }
      ],
      daemons: [
        { name: 'SensorCollector.service', ok: true },
        { name: 'OPCUA_Gateway', ok: true },
        { name: 'Telegraf_Agent', ok: true }
      ],
      sensor: {
        label: '真空泵振动幅值',
        unit: 'mm/s',
        min: 0.0,
        max: 3.5,
        lowLimit: 0.2,
        highLimit: 2.4,
        history: makeSeries(1.18, 0.22, 30, false, 2.4)
      }
    },

    // ==================== BAY-03 (CVD) — HAS ACTIVE SENSOR ALARM ====================
    {
      id: 'dev-08',
      hostname: 'FAB2-OPI-B03-01',
      type: 'opi',
      bay: 'Bay-03',
      u: 0.510,
      v: 0.190,
      layer: '1F',
      status: 'online',
      ip: '10.68.13.101',
      mac: '00:1B:44:13:5B:01',
      os: 'Windows 10 IoT LTSC 2021',
      owner: '王思远 (自动化课)',
      location: 'Bay-03 操作道北段 · CVD-01 对侧工位终端',
      cpu: 26,
      mem: 49,
      diskC: 57,
      diskD: 41,
      latency: 2.3,
      uptime: '53d 10h 05m',
      daemons: [
        { name: 'EAP_Agent.exe', ok: true },
        { name: 'OPI_UI_Shell.exe', ok: true },
        { name: 'WatchdogSvc', ok: true }
      ],
      sensor: {
        label: '走廊环境温度',
        unit: '°C',
        min: 20,
        max: 24,
        lowLimit: 20.5,
        highLimit: 23.0,
        history: makeSeries(21.7, 0.3, 30, false, 23.0)
      }
    },
    {
      id: 'dev-09',
      hostname: 'FAB2-OPI-B03-02',
      type: 'opi',
      bay: 'Bay-03',
      u: 0.510,
      v: 0.350,
      layer: '1F',
      status: 'online',
      ip: '10.68.13.102',
      mac: '00:1B:44:13:5B:02',
      os: 'Windows 10 IoT LTSC 2021',
      owner: '王思远 (自动化课)',
      location: 'Bay-03 操作道南段 · CVD-03/04 中间立柱',
      cpu: 33,
      mem: 55,
      diskC: 63,
      diskD: 45,
      latency: 2.2,
      uptime: '44d 02h 31m',
      daemons: [
        { name: 'EAP_Agent.exe', ok: true },
        { name: 'OPI_UI_Shell.exe', ok: true },
        { name: 'WatchdogSvc', ok: true }
      ],
      sensor: {
        label: '洁净室颗粒 (0.3μm)',
        unit: 'pcs/ft³',
        min: 0,
        max: 40,
        lowLimit: 0,
        highLimit: 25,
        history: makeSeries(14.1, 2.2, 30, false, 25)
      }
    },
    {
      id: 'dev-10',
      hostname: 'FAB2-SEN-B03-02',
      type: 'sensor',
      bay: 'Bay-03',
      u: 0.438,
      v: 0.285,
      layer: '1F',
      status: 'alarm',
      alarmReason: 'CDA 气压超上限阈值 (0.78 MPa > 0.72 MPa)，请巡检 C05 柱减压阀',
      ip: '10.68.13.202',
      mac: '00:1B:44:23:AA:02',
      os: 'Ubuntu 22.04 LTS RT',
      owner: '林佳豪 (Sensor 组)',
      location: 'Bay-03 西侧 Chase 走廊 · C05 柱位机柜 1F 下层',
      cpu: 68,
      mem: 64,
      diskC: 58,
      diskD: 62,
      latency: 3.1,
      uptime: '128d 07h 19m',
      sensorTargets: [
        { du: 0.026, dv: -0.055, label: 'CDA 主管路压力 P-302 (超标)' },
        { du: 0.030, dv: 0.035, label: '氮气流量计 N2-304' },
        { du: 0.018, dv: 0.072, label: '走廊微振探头 V-305' }
      ],
      daemons: [
        { name: 'SensorCollector.service', ok: true },
        { name: 'AlarmDispatcher.service', ok: true },
        { name: 'Telegraf_Agent', ok: true }
      ],
      sensor: {
        label: 'CDA 压缩空气气压',
        unit: 'MPa',
        min: 0.50,
        max: 0.85,
        lowLimit: 0.58,
        highLimit: 0.72,
        history: makeSeries(0.66, 0.025, 30, true, 0.72)
      }
    },
    {
      id: 'dev-11',
      hostname: 'FAB2-SEN-B03-03',
      type: 'sensor',
      bay: 'Bay-03',
      u: 0.583,
      v: 0.215,
      layer: '1F',
      status: 'online',
      ip: '10.68.13.203',
      mac: '00:1B:44:23:AA:03',
      os: 'Ubuntu 22.04 LTS RT',
      owner: '林佳豪 (Sensor 组)',
      location: 'Bay-03 东侧 Chase 走廊 · C06 柱位机柜 1F',
      cpu: 21,
      mem: 38,
      diskC: 40,
      diskD: 47,
      latency: 1.5,
      uptime: '84d 12h 50m',
      sensorTargets: [
        { du: -0.028, dv: -0.038, label: '工艺冷却水温度 T-308' },
        { du: -0.025, dv: 0.050, label: '排风风速 S-309' }
      ],
      daemons: [
        { name: 'SensorCollector.service', ok: true },
        { name: 'ModbusTCP_Bridge', ok: true },
        { name: 'Telegraf_Agent', ok: true }
      ],
      sensor: {
        label: 'PCW 工艺冷却水温',
        unit: '°C',
        min: 16,
        max: 24,
        lowLimit: 18,
        highLimit: 22,
        history: makeSeries(19.6, 0.45, 30, false, 22)
      }
    },

    // ==================== BAY-04 (Diffusion) ====================
    {
      id: 'dev-12',
      hostname: 'FAB2-OPI-B04-01',
      type: 'opi',
      bay: 'Bay-04',
      u: 0.695,
      v: 0.210,
      layer: '1F',
      status: 'online',
      ip: '10.68.14.101',
      mac: '00:1B:44:14:6C:11',
      os: 'Windows 10 IoT LTSC 2021',
      owner: '陈志强 (自动化课)',
      location: 'Bay-04 操作道北段 · DIF-01 炉管区操作终端',
      cpu: 25,
      mem: 43,
      diskC: 52,
      diskD: 39,
      latency: 1.8,
      uptime: '66d 09h 14m',
      daemons: [
        { name: 'EAP_Agent.exe', ok: true },
        { name: 'OPI_UI_Shell.exe', ok: true },
        { name: 'WatchdogSvc', ok: true }
      ],
      sensor: {
        label: '走廊温度巡检',
        unit: '°C',
        min: 20,
        max: 25,
        lowLimit: 20.5,
        highLimit: 23.5,
        history: makeSeries(22.1, 0.4, 30, false, 23.5)
      }
    },
    {
      id: 'dev-13',
      hostname: 'FAB2-SEN-B04-01',
      type: 'sensor',
      bay: 'Bay-04',
      u: 0.768,
      v: 0.305,
      layer: '1F',
      status: 'online',
      ip: '10.68.14.201',
      mac: '00:1B:44:24:1D:01',
      os: 'Ubuntu 22.04 LTS RT',
      owner: '黄宇航 (Sensor 组)',
      location: 'Bay-04 东侧 Chase 走廊 · C08 柱位机柜 1F 下层',
      cpu: 31,
      mem: 47,
      diskC: 49,
      diskD: 54,
      latency: 1.9,
      uptime: '104d 18h 27m',
      sensorTargets: [
        { du: -0.025, dv: -0.048, label: '炉管区排气温度 T-401' },
        { du: -0.024, dv: 0.044, label: '气体侦测器 G-402' }
      ],
      daemons: [
        { name: 'SensorCollector.service', ok: true },
        { name: 'OPCUA_Gateway', ok: true },
        { name: 'Telegraf_Agent', ok: true }
      ],
      sensor: {
        label: '排风管温度',
        unit: '°C',
        min: 20,
        max: 45,
        lowLimit: 22,
        highLimit: 38,
        history: makeSeries(30.5, 1.4, 30, false, 38)
      }
    },
    {
      id: 'dev-14',
      hostname: 'FAB2-RCK-B04-01',
      type: 'rack',
      bay: 'Bay-04',
      u: 0.624,
      v: 0.375,
      layer: '1F',
      status: 'online',
      ip: '10.68.14.151',
      mac: '00:1B:44:34:8E:01',
      os: 'Windows Server 2022 IoT',
      owner: '张博彦 (AMHS 组)',
      location: 'Bay-04 西南角 Chase 通信货架 · 1F 下层机位',
      cpu: 38,
      mem: 57,
      diskC: 59,
      diskD: 61,
      latency: 1.3,
      uptime: '140d 02h 10m',
      daemons: [
        { name: 'SECS_GEM_Host.exe', ok: true },
        { name: 'MCS_Bridge.exe', ok: true },
        { name: 'WatchdogSvc', ok: true }
      ],
      sensor: {
        label: '机架进风温度',
        unit: '°C',
        min: 18,
        max: 35,
        lowLimit: 20,
        highLimit: 30,
        history: makeSeries(24.6, 0.8, 30, false, 30)
      }
    },
    {
      id: 'dev-15',
      hostname: 'FAB2-RCK-B04-02',
      type: 'rack',
      bay: 'Bay-04',
      u: 0.624,
      v: 0.375,
      layer: '2F',
      status: 'online',
      ip: '10.68.14.152',
      mac: '00:1B:44:34:8E:02',
      os: 'Windows Server 2022 IoT',
      owner: '张博彦 (AMHS 组)',
      location: 'Bay-04 西南角 Chase 通信货架 · 2F 中层机位（同柱叠放）',
      cpu: 42,
      mem: 61,
      diskC: 64,
      diskD: 53,
      latency: 1.4,
      uptime: '140d 02h 08m',
      daemons: [
        { name: 'SECS_GEM_Host.exe', ok: true },
        { name: 'MCS_Bridge.exe', ok: true },
        { name: 'WatchdogSvc', ok: true }
      ],
      sensor: {
        label: '机架中层温度',
        unit: '°C',
        min: 18,
        max: 36,
        lowLimit: 20,
        highLimit: 31,
        history: makeSeries(26.1, 0.9, 30, false, 31)
      }
    },

    // ==================== BAY-05 (CMP) ====================
    {
      id: 'dev-16',
      hostname: 'FAB2-OPI-B05-01',
      type: 'opi',
      bay: 'Bay-05',
      u: 0.140,
      v: 0.675,
      layer: '1F',
      status: 'online',
      ip: '10.68.15.101',
      mac: '00:1B:44:15:2A:01',
      os: 'Windows 10 IoT LTSC 2021',
      owner: '周明轩 (自动化课)',
      location: 'Bay-05 操作道北段 · CMP-01/02 过道立柱终端',
      cpu: 29,
      mem: 48,
      diskC: 56,
      diskD: 43,
      latency: 2.1,
      uptime: '51d 17h 33m',
      daemons: [
        { name: 'EAP_Agent.exe', ok: true },
        { name: 'OPI_UI_Shell.exe', ok: true },
        { name: 'WatchdogSvc', ok: true }
      ],
      sensor: {
        label: '洁净室相对湿度',
        unit: '%RH',
        min: 38,
        max: 52,
        lowLimit: 40,
        highLimit: 48,
        history: makeSeries(44.5, 1.3, 30, false, 48)
      }
    },
    {
      id: 'dev-17',
      hostname: 'FAB2-OPI-B05-02',
      type: 'opi',
      bay: 'Bay-05',
      u: 0.140,
      v: 0.825,
      layer: '1F',
      status: 'online',
      ip: '10.68.15.102',
      mac: '00:1B:44:15:2A:02',
      os: 'Windows 10 IoT LTSC 2021',
      owner: '周明轩 (自动化课)',
      location: 'Bay-05 操作道南段 · CMP-03 走廊终端',
      cpu: 34,
      mem: 52,
      diskC: 60,
      diskD: 37,
      latency: 2.5,
      uptime: '33d 06h 12m',
      daemons: [
        { name: 'EAP_Agent.exe', ok: true },
        { name: 'OPI_UI_Shell.exe', ok: true },
        { name: 'WatchdogSvc', ok: true }
      ],
      sensor: {
        label: '走廊温度巡检',
        unit: '°C',
        min: 20,
        max: 24,
        lowLimit: 20.5,
        highLimit: 23.0,
        history: makeSeries(21.6, 0.32, 30, false, 23.0)
      }
    },
    {
      id: 'dev-18',
      hostname: 'FAB2-SEN-B05-01',
      type: 'sensor',
      bay: 'Bay-05',
      u: 0.068,
      v: 0.745,
      layer: '1F',
      status: 'online',
      ip: '10.68.15.201',
      mac: '00:1B:44:25:6B:01',
      os: 'Ubuntu 22.04 LTS RT',
      owner: '黄宇航 (Sensor 组)',
      location: 'Bay-05 西侧 Chase 走廊 · C09 柱位浆料监控箱',
      cpu: 27,
      mem: 41,
      diskC: 45,
      diskD: 50,
      latency: 1.8,
      uptime: '79d 22h 04m',
      sensorTargets: [
        { du: 0.028, dv: -0.048, label: '研磨液管路压力 P-501' },
        { du: 0.025, dv: 0.046, label: '漏液检测线 L-502' }
      ],
      daemons: [
        { name: 'SensorCollector.service', ok: true },
        { name: 'ModbusTCP_Bridge', ok: true },
        { name: 'Telegraf_Agent', ok: true }
      ],
      sensor: {
        label: 'Slurry 管路压力',
        unit: 'MPa',
        min: 0.20,
        max: 0.55,
        lowLimit: 0.28,
        highLimit: 0.45,
        history: makeSeries(0.36, 0.02, 30, false, 0.45)
      }
    },

    // ==================== BAY-06 (Implant) — HAS OFFLINE PC ====================
    {
      id: 'dev-19',
      hostname: 'FAB2-OPI-B06-01',
      type: 'opi',
      bay: 'Bay-06',
      u: 0.325,
      v: 0.685,
      layer: '1F',
      status: 'online',
      ip: '10.68.16.101',
      mac: '00:1B:44:16:7C:01',
      os: 'Windows 10 IoT LTSC 2021',
      owner: '王思远 (自动化课)',
      location: 'Bay-06 操作道北段 · IMP-01 走廊终端',
      cpu: 30,
      mem: 49,
      diskC: 55,
      diskD: 40,
      latency: 2.0,
      uptime: '47d 15h 44m',
      daemons: [
        { name: 'EAP_Agent.exe', ok: true },
        { name: 'OPI_UI_Shell.exe', ok: true },
        { name: 'WatchdogSvc', ok: true }
      ],
      sensor: {
        label: '环境温度监控',
        unit: '°C',
        min: 20,
        max: 24,
        lowLimit: 20.5,
        highLimit: 23.0,
        history: makeSeries(21.5, 0.28, 30, false, 23.0)
      }
    },
    {
      id: 'dev-20',
      hostname: 'FAB2-SEN-B06-01',
      type: 'sensor',
      bay: 'Bay-06',
      u: 0.398,
      v: 0.765,
      layer: '1F',
      status: 'offline',
      alarmReason: 'ICMP 心跳超时 (>180s)，请排查 C10 柱位交换机网口与工控机电源',
      ip: '10.68.16.201',
      mac: '00:1B:44:26:8D:01',
      os: 'Ubuntu 22.04 LTS RT',
      owner: '黄宇航 (Sensor 组)',
      location: 'Bay-06 东侧 Chase 维修道 · C10 柱位机柜 1F 下层',
      cpu: 0,
      mem: 0,
      diskC: 67,
      diskD: 52,
      latency: null,
      uptime: '离线 (00d 00h 04m)',
      sensorTargets: [
        { du: -0.028, dv: -0.045, label: '高压柜温度 T-601 (断联)' },
        { du: -0.025, dv: 0.048, label: '微振探头 V-602 (断联)' }
      ],
      daemons: [
        { name: 'SensorCollector.service', ok: false },
        { name: 'OPCUA_Gateway', ok: false },
        { name: 'Telegraf_Agent', ok: false }
      ],
      sensor: {
        label: '高压冷却液流量',
        unit: 'L/min',
        min: 0,
        max: 20,
        lowLimit: 8.5,
        highLimit: 16.0,
        history: [12.4,12.2,12.5,12.1,12.3,12.4,12.0,12.2,12.3,12.1,12.4,12.2,12.1,12.3,12.0,12.2,12.1,12.3,12.0,11.9,12.1,12.0,11.8,11.9,0,0,0,0,0,0]
      }
    },

    // ==================== BAY-07 (Metrology) ====================
    {
      id: 'dev-21',
      hostname: 'FAB2-OPI-B07-01',
      type: 'opi',
      bay: 'Bay-07',
      u: 0.510,
      v: 0.675,
      layer: '1F',
      status: 'online',
      ip: '10.68.17.101',
      mac: '00:1B:44:17:9E:01',
      os: 'Windows 10 IoT LTSC 2021',
      owner: '陈志强 (自动化课)',
      location: 'Bay-07 操作道北段 · MET-01 量测区立柱终端',
      cpu: 24,
      mem: 45,
      diskC: 48,
      diskD: 35,
      latency: 1.6,
      uptime: '73d 04h 51m',
      daemons: [
        { name: 'EAP_Agent.exe', ok: true },
        { name: 'OPI_UI_Shell.exe', ok: true },
        { name: 'WatchdogSvc', ok: true }
      ],
      sensor: {
        label: '洁净室微振 (量测级)',
        unit: 'μm/s',
        min: 0,
        max: 25,
        lowLimit: 0,
        highLimit: 16,
        history: makeSeries(7.8, 1.6, 30, false, 16)
      }
    },
    {
      id: 'dev-22',
      hostname: 'FAB2-OPI-B07-02',
      type: 'opi',
      bay: 'Bay-07',
      u: 0.510,
      v: 0.835,
      layer: '1F',
      status: 'online',
      ip: '10.68.17.102',
      mac: '00:1B:44:17:9E:02',
      os: 'Windows 10 IoT LTSC 2021',
      owner: '陈志强 (自动化课)',
      location: 'Bay-07 操作道南段 · MET-03 对侧移动支架',
      cpu: 37,
      mem: 54,
      diskC: 62,
      diskD: 47,
      latency: 2.0,
      uptime: '29d 19h 16m',
      daemons: [
        { name: 'EAP_Agent.exe', ok: true },
        { name: 'OPI_UI_Shell.exe', ok: true },
        { name: 'WatchdogSvc', ok: true }
      ],
      sensor: {
        label: '环境温度监控',
        unit: '°C',
        min: 20,
        max: 23,
        lowLimit: 20.8,
        highLimit: 22.2,
        history: makeSeries(21.3, 0.22, 30, false, 22.2)
      }
    },
    {
      id: 'dev-23',
      hostname: 'FAB2-SEN-B07-01',
      type: 'sensor',
      bay: 'Bay-07',
      u: 0.438,
      v: 0.750,
      layer: '1F',
      status: 'online',
      ip: '10.68.17.201',
      mac: '00:1B:44:27:4F:01',
      os: 'Ubuntu 22.04 LTS RT',
      owner: '林佳豪 (Sensor 组)',
      location: 'Bay-07 西侧 Chase 走廊 · C11 柱位防震采集箱',
      cpu: 19,
      mem: 36,
      diskC: 39,
      diskD: 44,
      latency: 1.2,
      uptime: '156d 11h 09m',
      sensorTargets: [
        { du: 0.026, dv: -0.042, label: '光学平台隔振 V-701' },
        { du: 0.028, dv: 0.046, label: '洁净颗粒探头 PT-702' }
      ],
      daemons: [
        { name: 'SensorCollector.service', ok: true },
        { name: 'FFT_VibAnalyzer', ok: true },
        { name: 'Telegraf_Agent', ok: true }
      ],
      sensor: {
        label: '地面微振动速度',
        unit: 'mm/s',
        min: 0.0,
        max: 1.5,
        lowLimit: 0.05,
        highLimit: 0.9,
        history: makeSeries(0.31, 0.09, 30, false, 0.9)
      }
    },

    // ==================== BAY-08 (Wet Clean) ====================
    {
      id: 'dev-24',
      hostname: 'FAB2-OPI-B08-01',
      type: 'opi',
      bay: 'Bay-08',
      u: 0.695,
      v: 0.685,
      layer: '1F',
      status: 'online',
      ip: '10.68.18.101',
      mac: '00:1B:44:18:3D:01',
      os: 'Windows 10 IoT LTSC 2021',
      owner: '王思远 (自动化课)',
      location: 'Bay-08 操作道北段 · WET-01 防溅支架终端',
      cpu: 27,
      mem: 46,
      diskC: 53,
      diskD: 39,
      latency: 2.4,
      uptime: '41d 08h 30m',
      daemons: [
        { name: 'EAP_Agent.exe', ok: true },
        { name: 'OPI_UI_Shell.exe', ok: true },
        { name: 'WatchdogSvc', ok: true }
      ],
      sensor: {
        label: '酸碱排风压差',
        unit: 'Pa',
        min: -120,
        max: -20,
        lowLimit: -100,
        highLimit: -45,
        history: makeSeries(-72, 6.5, 30, false, -45)
      }
    },
    {
      id: 'dev-25',
      hostname: 'FAB2-SEN-B08-01',
      type: 'sensor',
      bay: 'Bay-08',
      u: 0.768,
      v: 0.785,
      layer: '1F',
      status: 'warning',
      alarmReason: 'CPU 负载持续偏高 (88%)，建议检查 FFT 采样频率配置',
      ip: '10.68.18.201',
      mac: '00:1B:44:28:5E:01',
      os: 'Ubuntu 22.04 LTS RT',
      owner: '黄宇航 (Sensor 组)',
      location: 'Bay-08 东侧 Chase 走廊 · C12 柱位防腐蚀机柜',
      cpu: 88,
      mem: 79,
      diskC: 69,
      diskD: 74,
      latency: 5.8,
      uptime: '91d 01h 55m',
      sensorTargets: [
        { du: -0.026, dv: -0.045, label: 'UPW 纯水电导率 EC-801' },
        { du: -0.025, dv: 0.042, label: '化学品漏液光纤 L-802' }
      ],
      daemons: [
        { name: 'SensorCollector.service', ok: true },
        { name: 'ModbusTCP_Bridge', ok: true },
        { name: 'Telegraf_Agent', ok: true }
      ],
      sensor: {
        label: 'UPW 超纯水电阻率',
        unit: 'MΩ·cm',
        min: 16.0,
        max: 18.5,
        lowLimit: 17.5,
        highLimit: 18.4,
        history: makeSeries(18.12, 0.08, 30, false, 18.4)
      }
    },

    // ==================== STOCKER / AMHS RACK ZONE (Multi-Layer 1F / 2F / 3F!) ====================
    // Vertical Stack #1: STK-R01 (1F, 2F, 3F at exact same u,v!)
    {
      id: 'dev-26',
      hostname: 'FAB2-STK-R01-1F',
      type: 'rack',
      bay: 'Stocker',
      u: 0.855,
      v: 0.220,
      layer: '1F',
      status: 'online',
      ip: '10.68.20.11',
      mac: '00:1B:44:40:01:01',
      os: 'Windows Server 2022 IoT',
      owner: '张博彦 (AMHS 组)',
      location: 'Stocker 货架区北侧 R01 立体架 · 1F 底层 (主控 PC)',
      cpu: 41,
      mem: 58,
      diskC: 54,
      diskD: 62,
      latency: 1.1,
      uptime: '182d 09h 14m',
      daemons: [
        { name: 'StockerLink.exe', ok: true },
        { name: 'OHT_HandoverSvc', ok: true },
        { name: 'WatchdogSvc', ok: true }
      ],
      sensor: {
        label: '货架 1F 进风温度',
        unit: '°C',
        min: 18,
        max: 35,
        lowLimit: 20,
        highLimit: 29,
        history: makeSeries(23.8, 0.7, 30, false, 29)
      }
    },
    {
      id: 'dev-27',
      hostname: 'FAB2-STK-R01-2F',
      type: 'rack',
      bay: 'Stocker',
      u: 0.855,
      v: 0.220,
      layer: '2F',
      status: 'online',
      ip: '10.68.20.12',
      mac: '00:1B:44:40:01:02',
      os: 'Windows Server 2022 IoT',
      owner: '张博彦 (AMHS 组)',
      location: 'Stocker 货架区北侧 R01 立体架 · 2F 中层 (FOUP RFID 采集 PC)',
      cpu: 35,
      mem: 52,
      diskC: 49,
      diskD: 51,
      latency: 1.2,
      uptime: '182d 09h 10m',
      daemons: [
        { name: 'StockerLink.exe', ok: true },
        { name: 'RFID_ReaderSvc', ok: true },
        { name: 'WatchdogSvc', ok: true }
      ],
      sensor: {
        label: '货架 2F 机箱温度',
        unit: '°C',
        min: 18,
        max: 36,
        lowLimit: 20,
        highLimit: 30,
        history: makeSeries(25.2, 0.8, 30, false, 30)
      }
    },
    {
      id: 'dev-28',
      hostname: 'FAB2-STK-R01-3F',
      type: 'rack',
      bay: 'Stocker',
      u: 0.855,
      v: 0.220,
      layer: '3F',
      status: 'warning',
      alarmReason: 'C 盘空间达 87%（顶层 3F 货架备机，建议定期归档日志）',
      ip: '10.68.20.13',
      mac: '00:1B:44:40:01:03',
      os: 'Windows Server 2022 IoT',
      owner: '张博彦 (AMHS 组)',
      location: 'Stocker 货架区北侧 R01 立体架 · 3F 顶层 (OHT 调度备机)',
      cpu: 56,
      mem: 71,
      diskC: 87,
      diskD: 68,
      latency: 2.6,
      uptime: '119d 14h 02m',
      daemons: [
        { name: 'StockerLink.exe', ok: true },
        { name: 'MCS_Standby.exe', ok: true },
        { name: 'LogArchiver.exe', ok: false }
      ],
      sensor: {
        label: '货架 3F 顶层温度',
        unit: '°C',
        min: 20,
        max: 38,
        lowLimit: 21,
        highLimit: 32,
        history: makeSeries(29.4, 0.9, 30, false, 32)
      }
    },

    // Vertical Stack #2: STK-R02 (1F & 2F)
    {
      id: 'dev-29',
      hostname: 'FAB2-STK-R02-1F',
      type: 'rack',
      bay: 'Stocker',
      u: 0.922,
      v: 0.440,
      layer: '1F',
      status: 'online',
      ip: '10.68.20.21',
      mac: '00:1B:44:40:02:01',
      os: 'Windows Server 2022 IoT',
      owner: '张博彦 (AMHS 组)',
      location: 'Stocker 货架区中段 R02 机架 · 1F 底层 (N2 Purge 控制 PC)',
      cpu: 33,
      mem: 49,
      diskC: 46,
      diskD: 40,
      latency: 1.0,
      uptime: '164d 03h 29m',
      daemons: [
        { name: 'StockerLink.exe', ok: true },
        { name: 'N2_PurgeCtrl.exe', ok: true },
        { name: 'WatchdogSvc', ok: true }
      ],
      sensor: {
        label: 'N2 吹扫流量',
        unit: 'L/min',
        min: 10,
        max: 40,
        lowLimit: 18,
        highLimit: 32,
        history: makeSeries(24.5, 1.4, 30, false, 32)
      }
    },
    {
      id: 'dev-30',
      hostname: 'FAB2-STK-R02-2F',
      type: 'rack',
      bay: 'Stocker',
      u: 0.922,
      v: 0.440,
      layer: '2F',
      status: 'online',
      ip: '10.68.20.22',
      mac: '00:1B:44:40:02:02',
      os: 'Windows Server 2022 IoT',
      owner: '张博彦 (AMHS 组)',
      location: 'Stocker 货架区中段 R02 机架 · 2F 中层 (OHB 天车通信 PC)',
      cpu: 29,
      mem: 46,
      diskC: 43,
      diskD: 39,
      latency: 1.1,
      uptime: '164d 03h 28m',
      daemons: [
        { name: 'StockerLink.exe', ok: true },
        { name: 'OHB_Router.exe', ok: true },
        { name: 'WatchdogSvc', ok: true }
      ],
      sensor: {
        label: '货架 2F 温湿度',
        unit: '°C',
        min: 18,
        max: 35,
        lowLimit: 20,
        highLimit: 30,
        history: makeSeries(24.9, 0.65, 30, false, 30)
      }
    },

    // Vertical Stack #3: STK-R03 (1F, 2F, 3F)
    {
      id: 'dev-31',
      hostname: 'FAB2-STK-R03-1F',
      type: 'rack',
      bay: 'Stocker',
      u: 0.865,
      v: 0.760,
      layer: '1F',
      status: 'online',
      ip: '10.68.20.31',
      mac: '00:1B:44:40:03:01',
      os: 'Windows Server 2022 IoT',
      owner: '张博彦 (AMHS 组)',
      location: 'Stocker 货架区南侧 R03 立体架 · 1F 下层 (AGV 交接终端)',
      cpu: 36,
      mem: 54,
      diskC: 51,
      diskD: 48,
      latency: 1.3,
      uptime: '97d 12h 41m',
      daemons: [
        { name: 'StockerLink.exe', ok: true },
        { name: 'AGV_Dispatch.exe', ok: true },
        { name: 'WatchdogSvc', ok: true }
      ],
      sensor: {
        label: '货架 1F 进风温度',
        unit: '°C',
        min: 18,
        max: 34,
        lowLimit: 20,
        highLimit: 29,
        history: makeSeries(23.5, 0.7, 30, false, 29)
      }
    },
    {
      id: 'dev-32',
      hostname: 'FAB2-STK-R03-3F',
      type: 'rack',
      bay: 'Stocker',
      u: 0.865,
      v: 0.760,
      layer: '3F',
      status: 'online',
      ip: '10.68.20.33',
      mac: '00:1B:44:40:03:03',
      os: 'Windows Server 2022 IoT',
      owner: '张博彦 (AMHS 组)',
      location: 'Stocker 货架区南侧 R03 立体架 · 3F 顶层 (天车轨道监控 PC)',
      cpu: 44,
      mem: 59,
      diskC: 57,
      diskD: 55,
      latency: 1.5,
      uptime: '97d 12h 39m',
      daemons: [
        { name: 'StockerLink.exe', ok: true },
        { name: 'OHT_TrackMon.exe', ok: true },
        { name: 'WatchdogSvc', ok: true }
      ],
      sensor: {
        label: '颗粒计数 (天车轨道)',
        unit: 'pcs/ft³',
        min: 0,
        max: 40,
        lowLimit: 0,
        highLimit: 25,
        history: makeSeries(12.8, 2.4, 30, false, 25)
      }
    }
  ];

  // Built-in SVG site installation schematic generator ("最后一米现场寻址示意图")
  function buildSiteSchematicSVG(dev) {
    const typeColor = dev.type === 'opi' ? '#38bdf8' : dev.type === 'sensor' ? '#2dd4bf' : '#fbbf24';
    const statusColor = dev.status === 'online' ? '#22c55e' : dev.status === 'warning' ? '#f59e0b' : '#ef4444';
    const layer = dev.layer || '1F';

    if (dev.type === 'rack') {
      const y3 = 18, y2 = 52, y1 = 86;
      const activeY = layer === '3F' ? y3 : layer === '2F' ? y2 : y1;
      return `
        <svg viewBox="0 0 340 126" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="bgR" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#071426"/><stop offset="100%" stop-color="#0d223f"/>
            </linearGradient>
          </defs>
          <rect width="340" height="126" fill="url(#bgR)"/>
          <line x1="18" y1="116" x2="322" y2="116" stroke="#1e3a5f" stroke-width="2"/>
          <!-- 3-Tier Open Metal Rack -->
          <rect x="44" y="12" width="108" height="104" fill="none" stroke="#475569" stroke-width="2.5" rx="3"/>
          <line x1="44" y1="47" x2="152" y2="47" stroke="#475569" stroke-width="2"/>
          <line x1="44" y1="81" x2="152" y2="81" stroke="#475569" stroke-width="2"/>
          <!-- Tier boxes -->
          <rect x="54" y="${y3}" width="88" height="22" rx="3" fill="${layer === '3F' ? 'rgba(251,191,36,0.28)' : '#0f2038'}" stroke="${layer === '3F' ? typeColor : '#334155'}" stroke-width="${layer === '3F' ? 2 : 1}"/>
          <rect x="54" y="${y2}" width="88" height="22" rx="3" fill="${layer === '2F' ? 'rgba(251,191,36,0.28)' : '#0f2038'}" stroke="${layer === '2F' ? typeColor : '#334155'}" stroke-width="${layer === '2F' ? 2 : 1}"/>
          <rect x="54" y="${y1}" width="88" height="22" rx="3" fill="${layer === '1F' ? 'rgba(251,191,36,0.28)' : '#0f2038'}" stroke="${layer === '1F' ? typeColor : '#334155'}" stroke-width="${layer === '1F' ? 2 : 1}"/>
          <text x="62" y="33" fill="#94a3b8" font-size="10" font-family="monospace">3F 顶层机位</text>
          <text x="62" y="67" fill="#94a3b8" font-size="10" font-family="monospace">2F 中层机位</text>
          <text x="62" y="101" fill="#94a3b8" font-size="10" font-family="monospace">1F 底层机位</text>
          <!-- Active indicator arrow -->
          <circle cx="132" cy="${activeY + 11}" r="4.5" fill="${statusColor}"/>
          <path d="M164 ${activeY + 11} L196 ${activeY + 11}" stroke="${typeColor}" stroke-width="2" stroke-dasharray="4 2"/>
          <polygon points="158,${activeY + 11} 166,${activeY + 6} 166,${activeY + 16}" fill="${typeColor}"/>
          <!-- Right callout -->
          <rect x="198" y="22" width="128" height="82" rx="6" fill="rgba(10,22,42,0.88)" stroke="rgba(251,191,36,0.45)" stroke-width="1"/>
          <text x="208" y="40" fill="#fde68a" font-size="11" font-weight="bold">货架分层精准定位</text>
          <text x="208" y="57" fill="#e2e8f0" font-size="10.5" font-family="monospace">目标层高: ${layer}</text>
          <text x="208" y="73" fill="#94aecb" font-size="9.5">通道侧正面面向机架</text>
          <text x="208" y="88" fill="#94aecb" font-size="9.5">核对资产贴纸与网口号</text>
        </svg>`;
    }

    if (dev.type === 'sensor') {
      return `
        <svg viewBox="0 0 340 126" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="bgS" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#061424"/><stop offset="100%" stop-color="#0a2538"/>
            </linearGradient>
          </defs>
          <rect width="340" height="126" fill="url(#bgS)"/>
          <line x1="16" y1="114" x2="324" y2="114" stroke="#1e3a5f" stroke-width="2"/>
          <!-- Cleanroom Column (C0x) -->
          <rect x="34" y="10" width="38" height="104" fill="#172a45" stroke="#475569" stroke-width="2"/>
          <text x="41" y="28" fill="#7dd3fc" font-size="10" font-family="monospace" font-weight="bold">柱位</text>
          <text x="39" y="42" fill="#94a3b8" font-size="9">Chase</text>
          <!-- Wall-mounted IPC Box beside column -->
          <rect x="76" y="42" width="66" height="44" rx="4" fill="rgba(45,212,191,0.22)" stroke="${typeColor}" stroke-width="2"/>
          <circle cx="88" cy="54" r="4" fill="${statusColor}"/>
          <rect x="97" y="50" width="36" height="7" rx="1.5" fill="#0f2940" stroke="#2dd4bf" stroke-width="1"/>
          <text x="84" y="76" fill="#ccfbf1" font-size="9.5" font-family="monospace">IPC ${layer}</text>
          <!-- Sensor Conduit Lines to Corridor Piping -->
          <path d="M142 54 Q165 54 176 36" fill="none" stroke="#2dd4bf" stroke-width="1.8" stroke-dasharray="4 2"/>
          <path d="M142 72 Q165 72 176 92" fill="none" stroke="#2dd4bf" stroke-width="1.8" stroke-dasharray="4 2"/>
          <circle cx="178" cy="34" r="4" fill="#2dd4bf"/>
          <circle cx="178" cy="93" r="4" fill="#2dd4bf"/>
          <!-- Callout -->
          <rect x="194" y="18" width="134" height="88" rx="6" fill="rgba(10,22,42,0.88)" stroke="rgba(45,212,191,0.45)" stroke-width="1"/>
          <text x="204" y="37" fill="#5eead4" font-size="11" font-weight="bold">Chase 柱位工控箱</text>
          <text x="204" y="54" fill="#e2e8f0" font-size="9.5">位于维修道柱侧机柜</text>
          <text x="204" y="69" fill="#86efac" font-size="9.5">✓ 非机台内部免拆机</text>
          <text x="204" y="85" fill="#94aecb" font-size="9.5">外接走廊管路传感器</text>
        </svg>`;
    }

    // OPI Stand
    return `
      <svg viewBox="0 0 340 126" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="bgO" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#071326"/><stop offset="100%" stop-color="#0d2644"/>
          </linearGradient>
        </defs>
        <rect width="340" height="126" fill="url(#bgO)"/>
        <line x1="16" y1="114" x2="324" y2="114" stroke="#1e3a5f" stroke-width="2"/>
        <!-- Background Tool Outline (Reference Only) -->
        <rect x="20" y="20" width="52" height="94" fill="rgba(30,58,95,0.28)" stroke="#334155" stroke-dasharray="4 3"/>
        <text x="27" y="66" fill="#64748b" font-size="9.5">机台参照</text>
        <!-- OPI Floor Stand in Walkway -->
        <rect x="98" y="108" width="44" height="6" rx="2" fill="#475569"/>
        <rect x="116" y="48" width="8" height="60" fill="#64748b"/>
        <!-- Tilted Monitor -->
        <rect x="94" y="22" width="52" height="32" rx="3" fill="rgba(56,189,248,0.22)" stroke="${typeColor}" stroke-width="2"/>
        <circle cx="138" cy="30" r="3.5" fill="${statusColor}"/>
        <line x1="102" y1="34" x2="128" y2="34" stroke="#7dd3fc" stroke-width="2"/>
        <line x1="102" y1="42" x2="122" y2="42" stroke="#38bdf8" stroke-width="1.5"/>
        <!-- Keyboard tray -->
        <rect x="102" y="62" width="38" height="5" rx="1.5" fill="#94a3b8"/>
        <!-- Callout -->
        <rect x="172" y="20" width="154" height="84" rx="6" fill="rgba(10,22,42,0.88)" stroke="rgba(56,189,248,0.45)" stroke-width="1"/>
        <text x="182" y="39" fill="#7dd3fc" font-size="11" font-weight="bold">Bay 操作道 OPI 立柱终端</text>
        <text x="182" y="57" fill="#e2e8f0" font-size="9.5">独立立柱 / 洁净室推车支架</text>
        <text x="182" y="73" fill="#94aecb" font-size="9.5">位于操作道明面位置</text>
        <text x="182" y="89" fill="#86efac" font-size="9.5">支持上传现场实拍图替换</text>
      </svg>`;
  }

  global.FAB_TWIN_PRESET = {
    BAY_ZONES,
    DEFAULT_DEVICES,
    buildSiteSchematicSVG
  };
})(window);
