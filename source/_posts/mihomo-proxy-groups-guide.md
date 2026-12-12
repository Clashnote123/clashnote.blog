---
title: Mihomo 策略组（proxy-groups）怎么写：字段、类型与常见错误
date: 2026-12-11 09:00:00
updated: 2026-12-11 09:00:00
order: 27
hub: wiki
categories: [Mihomo 知识库]
tags: [proxy-groups, 策略组, Mihomo, 配置文件, 健康检查]
description: Clash 策略组 proxy-groups 的写法说明：整理 name、type、proxies、use、url、interval 等通用字段的含义，给出最小可用示例，并列出名称不一致、引用不存在的组等常见错误。
applies: Mihomo（Clash.Meta）内核，依据 Mihomo 官方文档；各客户端的界面与行为本站未核对
verified: 本文依据 2026-12-11 阅读的 Mihomo 官方文档整理，未在任何客户端中实机测试；各类型的专属行为本站未核对，示例为占位配置。
faq:
  - q: url 健康检查会测试 use 引入的节点吗？
    a: 按官方文档，url 只检查 proxies 字段里列出的代理，不检查通过 use 引入的代理集合。需要测速的节点，要确认它们确实出现在 proxies 中。
  - q: 策略组里还能写 interface-name 和 routing-mark 吗？
    a: 官方文档把这两个字段在代理组里的写法标注为弃用，应改写到代理节点上的同名字段。新配置不建议再放进策略组。
  - q: select、url-test、fallback 到底有什么区别？
    a: 官方文档导航列出了这些类型名，但本站没有读取各类型子页面，因此本站未核对各类型的专属行为，请直接看官方对应页面。
sources:
  - { t: Mihomo 文档：代理组, u: "https://wiki.metacubex.one/config/proxy-groups/" }
  - { t: Mihomo 文档：语法手册, u: "https://wiki.metacubex.one/handbook/syntax/" }
---

**结论：** 策略组是 `proxy-groups` 下的一组列表，每一项至少要有 `name` 和 `type`，再用 `proxies`（或 `use`）说明组里有哪些成员。`url` 的健康检查只覆盖 `proxies` 里的代理；`interface-name`、`routing-mark` 在组里已弃用。其余各类型的专属行为本站未核对。

## 一、用户遇到的问题

改配置时，可能卡在这几处：

- 组里没有预期的节点，或者节点和预期不一致。
- 想让组自动测速，却发现部分节点没有延迟数据。
- 照着旧教程写了 `interface-name`、`routing-mark`，不确定新版本还要不要。

本文只整理官方文档里能确认的内容，不能确认的地方会直接写明。

## 二、适用范围与前提

- 本文依据 Mihomo 官方文档整理，不涉及具体客户端的界面或行为。
- 本文假设你的配置文件已经是合法 YAML。如果连基本缩进都有问题，请先看 [Clash 配置文件 YAML 报错怎么看、怎么改](/posts/clash-yaml-error-fix/)。
- 想先了解配置文件整体结构，可以读 [Mihomo YAML 配置基础](/posts/mihomo-yaml-basics/)。
- 本站没有真实截图，因此本文不展示任何界面图，只给文字和配置。

## 三、字段与类型说明

### 策略组是做什么的

策略组在 `proxy-groups` 下定义，用 `name` 命名，用 `proxies` 或 `use` 指定组内成员。规则如何引用组名，本站没有读取路由规则页，未核对。

### 常用通用字段

| 字段 | 是否必须 | 含义 |
|---|---|---|
| `name` | 必须 | 策略组名称，供规则和其他组引用 |
| `type` | 必须 | 组的类型 |
| `proxies` | 否 | 直接列出组内成员 |
| `use` | 否 | 引入代理集合（proxy-providers）中的代理 |
| `url` | 否 | 健康检查使用的测试地址 |
| `interval` | 否 | 健康检查间隔，单位为秒；不为 0 时启用定时测试 |
| `lazy` | 否 | 官方文档写默认为 true，含义是未选中该组时不进行测试 |
| `timeout` | 否 | 健康检查超时，单位为毫秒 |
| `max-failed-times` | 否 | 官方文档写默认值为 5，具体计数细节本站未核对 |

另外文档还提到 `expected-status` 等字段，本站没有逐项核对，需要时请查官方页面。官方示例里 `url` 用的是 `https://www.gstatic.com/generate_204`，`interval` 为 300。

### 类型名

官方文档导航列出的类型有：内置代理组、手动选择（`select`）、自动选择（`url-test`）、自动回退（`fallback`）、负载均衡（`load-balance`）、链式代理（`relay`）。这些名字只是从导航确认的。**本站未核对各类型的专属行为，请看官方页面**，下文的例子也不会替它们下行为结论。另外，`tolerance` 字段没有在总览页的字段目录和示例里出现，本站同样未核对，不建议凭印象使用。

### 两个容易踩的细节

1. **url 只检查 proxies。** 官方明确说，健康检查只覆盖 `proxies` 字段中的代理，不覆盖通过 `use` 引入的代理集合。
2. **interface-name、routing-mark 在组里已弃用。** 官方标注应改用代理节点中的同名字段。

## 四、配置示例

下面的字段在官方总览页里都能找到。组名、节点名都是占位，请换成你自己的。示例只演示字段写法，组与组之间的引用关系以及 `proxies` 里能否写 `DIRECT` 等内置项，本站未核对（未读取内置代理组页面）。

```yaml
proxy-groups:
  - name: "auto"
    type: url-test
    proxies:
      - 节点A
      - 节点B
    url: "https://www.gstatic.com/generate_204"
    interval: 300
    timeout: 5000
```

说明：

- `auto` 是一个带健康检查的组，`proxies` 里的 `节点A`、`节点B` 是占位名，真实使用时换成你自己的节点名。
- 缩进统一用 2 个空格，不要用 Tab（YAML 通用写法）。

规则部分的写法可参考 [规则模式与全局、直连模式](/posts/clash-rule-global-direct-mode/)。

## 五、常见错误

1. **名称拼写不一致。** 例如大小写不同、多一个空格或全角字符。一般做法是让引用处与定义处的名称保持一致；具体匹配规则本站未核对。
2. **引用了不存在的节点。** 具体报错文字本站未核对，请以你的日志原文为准。
3. **缺少必须字段。** `name` 或 `type` 漏写，整个组就不完整。
4. **以为 url 会检查 use 的节点。** 如前所述，只检查 `proxies`。
5. **把弃用字段留在组里。** `interface-name`、`routing-mark` 应放到节点上。
6. **订阅更新后手写的组不见了。** 本站没有核对这种情况的原因，可以先看 [规则覆写与防止更新覆盖配置](/posts/override-keep-config-on-update/)。

## 六、正常结果怎么判断

- 配置能正常加载，日志里没有新的 error。
- 开启健康检查的组（`interval` 不为 0）里，列在 `proxies` 中的节点可以观察是否有测试结果。具体界面因客户端而异，本站未实机验证。

## 七、失败后的下一步

1. 打开日志，找最早的一条 error，记下原文。如果是 YAML 语法问题，回到 [YAML 报错排查](/posts/clash-yaml-error-fix/)。
2. 如果配置加载成功但组里没有节点，看 [导入订阅后没有节点](/posts/no-nodes-after-import/)。
3. 如果节点全部超时，看 [所有节点都超时](/posts/all-nodes-timeout/)；把 `url` 换成可访问的测试地址也是一个排查方向。
4. 一次只改一处，改完保存并重新加载，再观察结果。

## 八、回退方法

- 修改前先复制一份原配置文件备份。
- 出问题时，把 `proxy-groups` 恢复为备份中的内容，重新加载配置。
- 如果是用客户端的扩展或覆写写入的内容，先在客户端里关闭或删除这段覆写，确认能启动，再重新按最小示例一点点加回去。

## 更新记录

- 2026-12-11：首次发布，依据官方文档整理，未经客户端实机验证。
