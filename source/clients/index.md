---
title: 客户端下载
h1: Clash 下载：各系统客户端怎么选、去哪里下载
layout: page
seoTitle: Clash 下载：各系统客户端与官方下载渠道 | Clash Note
description: Clash 下载前先看：Clash Verge Rev、Clash Party、FlClash 等客户端的官方项目页、最新稳定版核对记录、系统与 CPU 对照及安全下载注意事项。
updated: 2026-12-12 12:00:00
---

先说结论：**客户端请只从项目的官方发布页下载**，不要使用网盘、第三方站点转发的安装包。本站不托管任何客户端安装文件。

> 重要：Clash 客户端本身不提供节点，需要服务商提供兼容订阅。机场订阅怎么拿，见[向机场客服索取 Clash 订阅](/posts/get-clash-subscription-from-support/)；官方客户端不等同于 Clash 客户端。

## 客户端一览（项目页核对于 2026-12-11）

下表中的版本信息，是 2026-12-11 读取各项目 GitHub 主页与 Releases 页面所得（"最新稳定版"指页面标注 Latest 且非预发布的版本）。发布页会随时更新，**以你打开时的页面为准**。

| 客户端 | 系统 | 最新稳定版（页面标注 Latest） | 项目页 | 维护状态（页面上看到的） |
|---|---|---|---|---|
| Clash Verge Rev | Windows / macOS / Linux | v2.5.10（2026-11-03） | [项目页](https://github.com/clash-verge-rev/clash-verge-rev) · [Releases](https://github.com/clash-verge-rev/clash-verge-rev/releases) | 未见归档或停止声明；页面注明不再支持 Windows 7 |
| Clash Party | Windows / macOS / Linux | v2.0.5（2026-11-20） | [项目页](https://github.com/mihomo-party-org/clash-party) · [Releases](https://github.com/mihomo-party-org/clash-party/releases) | 未见归档或停止声明；项目简介为 "Another Mihomo GUI" |
| FlClash | Windows / macOS / Linux / Android | v0.9.5（2026-11-26） | [项目页](https://github.com/chen08209/FlClash) · [Releases](https://github.com/chen08209/FlClash/releases) | 未见归档或停止声明；页面显示仓库在 concord-net/FlClash 名下，迁移原因页面未说明；另有预发布版本，不是稳定版 |
| Clash Meta for Android | Android | v2.11.37（2026-11-11，页面未显示年份，按发布顺序推断） | [项目页](https://github.com/MetaCubeX/ClashMetaForAndroid) · [Releases](https://github.com/MetaCubeX/ClashMetaForAndroid/releases) | 未见归档或停止声明；README 写明最低 Android 5.0，推荐 7.0 及以上 |
| Mihomo（内核） | 各平台 | v1.19.34（2026-11-11） | [Releases](https://github.com/MetaCubeX/mihomo/releases) | 未见归档或停止声明；客户端已内置内核，一般无需单独安装 |

**没有核实的部分：** iOS 上是否有开源的官方 Clash 客户端、各项目发布页的完整资产列表（页面文本只显示一部分）、各软件的具体界面行为，本站都没有核实。iOS 上常见的是付费闭源应用，请自行核对开发者与评价，本站不做推荐。

## 按系统和 CPU 选择安装包

各项目的文件命名并不统一（x64 / amd64 / x86_64，arm64 / aarch64 混用），下载时对照下表和项目发布页：

| 项目 | Windows | macOS | Linux | Android |
|---|---|---|---|---|
| Clash Verge Rev | x64 安装包 setup.exe、ARM64 安装包，另有内置 WebView2 的版本 | aarch64 `.dmg`（Apple 芯片）、x64 `.dmg`（Intel） | deb（amd64 / arm64 / armhf）、rpm（x86_64 / aarch64 / armhfp） | — |
| Clash Party | Windows 10/11 有 64 位、32 位（ia32）、ARM64 的安装版与便携版；Windows 7/8 另有单独版本 | macOS 11+ 的 pkg（Intel / Apple Silicon）；macOS 10.15+ 另有 catalina 版 | deb、rpm、pacman、tar.gz，均有 64 位与 ARM64 | — |
| FlClash | 安装包与便携版（x64 / ARM64） | dmg（arm64 / amd64），另有 Homebrew 安装方式；页面提示 macOS 未公证，首次打开需额外操作 | AppImage、deb、rpm（amd64 / arm64） | APK（arm64、armv7、amd64） |
| Clash Meta for Android | — | — | — | README 列出的架构为 armeabi-v7a、arm64-v8a、x86、x86_64（具体文件名发布页未显示） |

以上整理自 2026-12-11 读取的发布页文字，**资产命名可能随版本变化**，请以你下载页面上的实际文件名为准。

## 已停更的客户端

Clash for Windows 作者已在 2023 年停止维护并删除项目。现在网上流传的"Clash for Windows 安装包"来源不明，**不建议下载**。同理，早期的 Clash 内核已不再更新，社区主流转向 Mihomo。

## 下载与安装的安全检查

1. 只从上表的项目发布页（Releases）下载，选择与你系统和 CPU 架构对应的安装包。
2. 看发布页的版本号、发布时间；优先稳定版，不要为了尝鲜装预发布版本（FlClash 等项目会同时发布预发布版本）。
3. 能核对校验值（SHA256）时核对一下。
4. 不要运行来历不明的"破解版""整合包"。
5. 项目主页上出现的推广链接、赞助信息属于该项目页面的内容，与本站无关，请自行判断。

## 安装之后

- Windows：[Clash Verge Rev Windows 11 安装与使用](/posts/clash-verge-rev-windows-install/)
- macOS：[Clash Verge Rev macOS 安装与使用指南](/posts/clash-verge-rev-macos/)
- Android：[Android 使用 Clash 导入订阅教程](/posts/clash-android-import-guide/)
- Clash Party：[Clash Party 安装与导入订阅教程](/posts/clash-party-install-import/)
- 选机场前：[Clash 机场怎么选](/posts/how-to-choose-clash-airport/)
- 订阅导入：[正确导入订阅链接](/posts/clash-verge-rev-import-subscription/)
- 遇到问题：[故障排查索引](/troubleshooting/)

## 更新记录

- 2026-11-06：首次发布。
- 2026-11-07：增加 Clash Party 条目与 Clash 下载相关标题。
- 2026-12-11：逐项核对各项目发布页（版本、日期、维护状态、平台与架构命名），增加按系统与 CPU 选择安装包的对照表。
