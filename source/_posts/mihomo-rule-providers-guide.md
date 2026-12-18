---
title: Mihomo 规则集 rule-providers 入门：type、behavior 与 RULE-SET
seoTitle: Mihomo 规则集 rule-providers 入门 | Clash Note
date: 2026-12-11 09:00:00
updated: 2026-12-12 12:00:00
order: 28
hub: wiki
categories: [Mihomo 知识库]
tags: [Mihomo, rule-providers, RULE-SET, 规则集, 配置文件]
description: Mihomo rule-providers 规则集入门：说明 type、behavior、format、interval、path 各字段的含义与搭配，给出 RULE-SET 的引用写法、示例配置和常见报错的排查方向。
applies: Mihomo（Clash.Meta）内核；Clash Verge Rev、Clash Party 等基于 Mihomo 的客户端
verified: 内容依据 2026-12-11 阅读的 Mihomo 官方文档整理，未在任何客户端中实机测试；示例使用占位域名，需按自己的规则文件调整。
faq:
  - q: behavior 写错了会怎样？
    a: 官方文档要求 behavior 与规则文件的实际内容格式一致。写错时具体的报错文字本站未核对，建议先对照规则文件的实际内容格式再选择。
  - q: mrs 格式能用在所有 behavior 上吗？
    a: 不能。文档写明 mrs 目前只支持 behavior 为 domain 或 ipcidr。想用 classical 时，请使用 yaml 或 text 格式。
  - q: path 可以随便写到任意目录吗？
    a: 不行。出于安全限制，路径需位于内核的 HomeDir（启动参数 -d 指定的目录）之内，其他位置要通过 SAFE_PATHS 环境变量额外指定。
sources:
  - { t: Mihomo 文档 - 规则集合 rule-providers, u: "https://wiki.metacubex.one/config/rule-providers/" }
  - { t: Mihomo 文档 - DNS 配置（fake-ip-filter 引入 rule-set）, u: "https://wiki.metacubex.one/config/dns/" }
---

**结论：** rule-providers 就是把一批规则放进单独的文件或链接里，在 `rules` 中用一行 `RULE-SET,规则集名,策略` 整体引用。配置时最关键的三件事是：`type` 决定规则从哪里来，`behavior` 必须与文件里的内容格式一致，`format` 决定文件怎么解析（`mrs` 只支持 `domain` 和 `ipcidr`）。

> 本站没有真实的客户端截图，本文不展示任何截图，只用配置文本说明。

## 一、为什么需要规则集

规则一多，`rules` 里会堆出几百上千行，很难维护，也不好整体更新。规则集把这些条目拆到独立文件里，主配置只保留一行引用。更新时只需要换文件，或让内核按间隔自动拉取，不必动主配置。下面按字段逐个说明。

## 二、适用范围与前提

- 适用于 Mihomo（Clash.Meta）内核，以及 Clash Verge Rev、Clash Party 等基于 Mihomo 的客户端。
- 本文只依据官方文档中"规则集合"页面（以及 DNS 页面里提到规则集的部分）整理。
- 路由规则页（`rules` 的完整语法）本站未单独核对，所以 `RULE-SET` 在 `rules` 里更多写法（例如附加参数）本站未核对，下文只写文档里能确认的三段形式。
- 如果你对 YAML 缩进和引号还不熟，先读 [Mihomo YAML 配置基础](/posts/mihomo-yaml-basics/)。

## 三、字段说明

**什么是规则集。** 它是配置顶层 `rule-providers` 下的一个命名条目，名字必须有且不能重复，之后在 `RULE-SET` 里用这个名字引用。

**type（必须）。** 可选 `http`、`file`、`inline` 三种。

- `http`：从链接下载，此时必须配置 `url`。
- `file`：使用本地已有的文件。
- `inline`：规则直接写在配置里，`payload` 字段只在这种类型下生效。

**behavior。** 可选 `domain`、`ipcidr`、`classical`，必须与文件的实际格式一致。各取值对应的具体文件写法，本站未逐项核对，请以官方文档为准。

**format。** 可选 `yaml`、`text`、`mrs`，默认是 `yaml`。`mrs` 目前只支持 `behavior` 为 `domain` 或 `ipcidr`，可以用 `mihomo convert-ruleset` 把其他格式转换过来（具体命令参数本站未核对）。

**interval。** 更新间隔，单位是秒。

**path。** 规则文件保存路径。不填时，内核用 `url` 的 MD5 作为文件名。出于安全限制，路径需要位于 HomeDir（即 `-d` 参数指定的目录）之内；放在其他位置，要通过 `SAFE_PATHS` 环境变量指定。

**url 与 proxy。** `url` 供 `http` 类型使用。`proxy` 字段可以指定通过某个代理下载或更新规则集。`proxy` 具体填什么（节点名还是代理组名）本站未核对。

**RULE-SET 的用法。** 在 DNS 页面的示例里，写法是 `RULE-SET,reject-domain,fake-ip` 这样的三段形式，即"RULE-SET，规则集名，策略"。另外，文档的语法页提到 `rule-set` 只支持 `behavior` 为 `domain` 或 `classical`；DNS 页面也说，`fake-ip-filter` 中引用的自定义规则集，`behavior` 必须是 `domain` 或 `classical`。

## 四、配置示例

下面的链接和域名都是占位值，请换成你自己的规则文件。

```yaml
rule-providers:
  example-rules:
    type: http
    behavior: domain
    format: yaml
    url: "https://example.com/rules/example.yaml"
    path: ./ruleset/example.yaml
    interval: 86400

rules:
  - RULE-SET,example-rules,DIRECT
  - MATCH,DIRECT
```

逐行含义：`example-rules` 是规则集名；从 `example.com` 下载 yaml 格式、内容全是域名的规则；保存到 `path` 指定的位置（相对路径 `./ruleset/` 具体落在哪里，本站未核对）；每 86400 秒（一天）更新一次。`rules` 里第一行 `RULE-SET` 引用该规则集并指定策略 `DIRECT`。第二行 `MATCH,DIRECT` 取自官方文档示例的写法，`MATCH` 在 `rules` 中的语法本站未核对（路由规则页未读），自己使用时请对照官方文档。策略请按自己的配置填写。

## 五、常见错误

1. **behavior 与文件内容不符。** 文档强调二者必须一致。先打开规则文件看内容，再决定写哪个值。
2. **mrs 配 classical。** 文档写明 mrs 仅支持 `domain` 和 `ipcidr`。
3. **type 是 http 却没写 url。** 此时 `url` 是必须的。
4. **path 指到 HomeDir 之外。** 文档要求路径位于 HomeDir 之内，请改回 HomeDir 之内，或按文档用 `SAFE_PATHS` 指定。
5. **规则集名重复，或 RULE-SET 里的名字与 rule-providers 里不一致。** 名字必须唯一，引用时要完全一致。
6. **缩进或引号问题。** 这类问题属于 YAML 写法，排查方法见 [YAML 报错怎么看、怎么改](/posts/clash-yaml-error-fix/)。

## 六、正常结果怎么判断

- 配置能正常加载，客户端不提示错误。
- `path` 指向的位置出现了下载好的规则文件（`http` 类型首次拉取成功后）。
- 访问命中规则集的网站，实际走向与你写的策略一致。判断走向时，可以参考[系统代理与 TUN 模式的区别](/posts/system-proxy-vs-tun/)，先确认流量确实进入了内核。

客户端日志里加载规则集成功或失败的具体文字，本站未核对，不提供逐字对照。

## 七、失败后的下一步

1. 先确认 YAML 能被解析，缩进统一用 2 个空格，不要用 Tab。
2. 核对 `behavior`、`format` 与文件内容三者是否匹配。
3. `http` 类型下载不到时，检查 `url` 是否能在浏览器里访问；如果该链接需要经代理才能访问，可以尝试配置 `proxy` 字段（具体填什么本站未核对）。
4. 文件已下载但规则不生效，检查 `rules` 中 `RULE-SET` 那一行的写法与规则集名是否正确；`rules` 的匹配顺序本站未核对（路由规则页未读），请查阅官方文档。
5. 如果出现整体直连或全部走代理的现象，可对照[全局、直连与规则模式怎么选](/posts/clash-rule-global-direct-mode/)。
6. 如果把规则集用在 DNS 的 `fake-ip-filter` 里导致解析异常，可参考[DNS 泄露检测](/posts/dns-leak-check/)里的检查思路。

## 八、回退方法

- 先把新增的 `rule-providers` 和对应的 `RULE-SET` 行整段注释或删除，让配置回到改动前，确认客户端恢复正常。
- 之后再一次只加一个规则集，逐个验证。
- 如果你的客户端会在更新订阅时覆盖配置，用覆写保存自己的改动，方法见[规则覆写与防止更新覆盖配置](/posts/override-keep-config-on-update/)。

## 更新记录

- 2026-12-11：首次发布，依据官方文档整理，未经客户端实机验证。
