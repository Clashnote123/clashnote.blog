---
title: Mihomo DNS 模式：Fake-IP 与 Redir-Host 有什么区别
date: 2026-12-11 09:00:00
updated: 2026-12-11 09:00:00
order: 26
hub: wiki
categories: [Mihomo 知识库]
tags: [Mihomo, DNS, fake-ip, redir-host, 配置文件]
description: Mihomo 的 fake-ip 与 redir-host 有何区别：enhanced-mode 取值、fake-ip-filter、各类 nameserver 的分工、TUN dns-hijack 的关系，附示例与回退。
applies: Mihomo（Clash.Meta）内核；Clash Verge Rev、Clash Party 等基于 Mihomo 的客户端
verified: 本文依据 2026-12-11 阅读的 Mihomo 官方文档整理，未在任何客户端中实机测试；文档未写明的默认值与行为，文中均标为"本站未核对"。
faq:
  - q: fake-ip 和 redir-host 该选哪个？
    a: 官方文档给出的默认值是 redir-host。是否改用 fake-ip，取决于你想让 DNS 与路由如何配合；改动前请先备份配置，回退方法见文末。
  - q: fake-ip-filter 是做什么的？
    a: 写在这里的域名不会被分配 fakeip 映射，适合放局域网域名或必须拿到真实 IP 的服务。支持通配写法，也可以引入规则集。
  - q: 开了 TUN 还需要关心 DNS 配置吗？
    a: 需要。TUN 的 dns-hijack 只负责把 DNS 请求导进内核自带的 dns 模块，请求怎么解析仍由 dns 段决定，两处要配合检查。
sources:
  - { t: Mihomo 文档：DNS 配置, u: "https://wiki.metacubex.one/config/dns/" }
  - { t: Mihomo 文档：Tun 入站配置, u: "https://wiki.metacubex.one/config/inbound/tun/" }
---

## 结论

`enhanced-mode` 有 `fake-ip` 与 `redir-host` 两个可选值，官方文档写明默认是 `redir-host`。二者是 DNS 与路由配合方式的两种选择，文档没有给出"哪个更好"的结论。没有明确需求时保持默认即可；改动前先备份配置，出问题可按文末方法回退。

> 本站没有真实截图，本文不展示任何界面图，只提供文字说明和可复制的配置片段。

## 一、用户通常遇到的问题

改 DNS 配置多半出于下面几种情形：

- 看到别人的配置里写着 `enhanced-mode: fake-ip`，不知道自己的默认值是什么、要不要跟着改。
- 切换后某些局域网设备、游戏或内网域名打不开，不确定问题出在 DNS 还是节点。
- 开了 TUN 之后担心 DNS 请求没有走内核，想知道 `dns-hijack` 与 `dns:` 段是什么关系。
- 节点域名解析不出来，订阅更新或节点测速失败。

这些现象的原因可能不同，下面先把字段的分工讲清楚，再给排查顺序。

## 二、适用范围与前提

- 适用于 Mihomo（Clash.Meta）内核，以及 Clash Verge Rev、Clash Party 等基于 Mihomo 的客户端。
- 本文只涉及配置文件中的 `dns:` 段，以及 `tun:` 段里与 DNS 直接相关的 `dns-hijack`、`strict-route`、`dns-mode`。
- 前提是配置文件能正常加载。如果客户端连配置都读不进去，先看 [YAML 报错怎么看、怎么改](/posts/clash-yaml-error-fix/)。
- 如果你对配置文件的整体结构还不熟，建议先读 [Mihomo 配置文件基础](/posts/mihomo-yaml-basics/)。
- 内核版本不同，字段支持可能有差异。文档里没有给出各字段的引入版本，本站未核对。

## 三、字段说明

### 1. enhanced-mode：fake-ip 与 redir-host

`enhanced-mode` 可选 `fake-ip` 或 `redir-host`，默认 `redir-host`。两种模式在内核内部的具体处理细节，本站未核对，这里只陈述文档明确写出的部分。

### 2. fake-ip-range 与 fake-ip-filter

- `fake-ip-range`：fakeip 使用的 IP 段。文档提到 TUN 的默认 IPv4 地址也参考这个值。文档没有给出它的默认值，只有示例值 `198.18.0.1/16`。
- `fake-ip-filter`：列在其中的地址不会下发 fakeip 映射。支持域名通配，也可以用 `rule-set:` 引入域名集合。
- `fake-ip-filter-mode`：可选 `blacklist`、`whitelist`、`rule`，默认 `blacklist`。选 `rule` 时，写法与路由里的 `rules` 一致。引入自定义规则集时，规则集的 `behavior` 必须是 `domain` 或 `classical`。

### 3. 几类 nameserver 的分工

| 字段 | 作用 | 要点 |
|---|---|---|
| `default-nameserver` | 解析 DNS 服务器自身的域名 | 必须写 IP，可以是加密 DNS |
| `nameserver` | 默认域名解析服务器 | 日常解析的主力 |
| `fallback` | 后备解析服务器 | 配置后默认启用 `fallback-filter`，其 `geoip-code` 默认为 `CN` |
| `proxy-server-nameserver` | 只用于解析代理节点的域名 | 不填时，遵循 `nameserver-policy`、`nameserver` 和 `fallback` |

### 4. respect-rules 的注意事项

`respect-rules` 让 DNS 连接遵守路由规则，使用它需要同时配置 `proxy-server-nameserver`。文档强烈不建议它与 `prefer-h3` 一起使用。文档示例中该项写的是 `false`，但没有说明默认值，本站未核对。另外文档标注 `geosite` 字段已废弃，应改用 `nameserver-policy`。

### 5. 与 TUN 的关系

- `dns-hijack`：把匹配的连接导入内核内部的 dns 模块。不写协议时按 `udp://` 处理，文档示例是 `any:53` 与 `tcp://any:53`。
- `dns-mode`：可选 `disabled`、`native`、`hijack`。留空时，Windows 和 Linux 在启用 `auto-route` 的情况下默认是 `hijack`，macOS 默认是 `disabled`。
- `strict-route`：启用 `auto-route` 时执行严格路由。文档说 Windows 下它会添加防火墙规则以阻止 DNS 泄露，并可能影响 VirtualBox 等应用。

简单说：`dns-hijack` 决定"DNS 请求能不能进入内核的 dns 模块"，`dns:` 段决定"进来之后怎么解析"。TUN 本身打不开的问题见 [TUN 模式无法开启](/posts/tun-mode-cannot-enable/)。

## 四、配置示例

下面的片段只使用上文提到的字段，域名均为占位，请替换成你自己的。缩进为 2 个空格，不要用 Tab。

```yaml
dns:
  enable: true
  enhanced-mode: fake-ip
  fake-ip-range: 198.18.0.1/16
  fake-ip-filter:
    - '*.lan'
    - '+.example.com'
  default-nameserver:
    - 223.5.5.5
  nameserver:
    - https://dns.example.com/dns-query
  fallback:
    - tls://dns.example.net
  proxy-server-nameserver:
    - https://dns.example.com/dns-query
  respect-rules: false

tun:
  enable: true
  stack: mixed
  auto-route: true
  auto-detect-interface: true
  dns-hijack:
    - any:53
  strict-route: true
```

这是为了说明字段位置的示例，不是推荐配置。上线前请把占位地址换成可用的 DNS，并确认你的客户端是否允许直接改这一段，否则更新订阅时可能被覆盖，见[规则覆写与防止更新覆盖配置](/posts/override-keep-config-on-update/)。

## 五、常见错误

1. **把 `default-nameserver` 写成域名。** 它必须是 IP。
2. **`respect-rules` 的配置不符合文档要求。** 需同时配置 `proxy-server-nameserver`、避免与 `prefer-h3` 并用、不再使用已废弃的 `geosite`，详见第三节第 4 小节。
3. **`fake-ip-filter` 引入的规则集 `behavior` 写成 `ipcidr`。** 文档要求这里只能是 `domain` 或 `classical`。
4. **把 `dns-hijack` 当成 DNS 服务器设置。** 它只负责导流，不负责选择上游。
5. **缩进错位或夹带 Tab。** 会直接导致 YAML 读取失败。

## 六、正常结果怎么判断

以下几条是本站的一般经验判断，不是官方文档的内容，也未在客户端中实测：

- 客户端能正常加载配置，没有 YAML 错误提示。
- 网页能正常打开，局域网和内网域名也能访问。
- 订阅更新、节点测速没有出现与域名解析相关的失败。
- 用 [DNS 泄漏检测](/posts/dns-leak-check/)里的方法检查，结果符合你的预期。

不代表某一客户端一定出现这样的结果。

## 七、失败后的下一步

1. 先确认是不是 DNS 问题。能连上但打不开网页，可对照[已连接但无法上网](/posts/connected-but-no-web/)，先排除节点和系统代理的问题。
2. 只有个别域名异常时，可以试着把该域名加入 `fake-ip-filter`，一次只改一处（本站的一般经验，文档未给出排障顺序）。
3. 节点域名解析不出来，可检查 `proxy-server-nameserver` 是否可用，它是文档中专门用于解析节点域名的字段；其余字段是否参与，本站未核对。
4. 开了 TUN 后异常，核对 `dns-hijack`、`strict-route`，必要时暂时关掉 `strict-route` 观察是否恢复，但要知道这会放弃文档所说的 Windows 防火墙防泄露规则。
5. 查看客户端日志，以最早出现的错误为准，不要凭猜测连续修改多处。

## 八、回退方法

1. 改动前先备份整份配置文件，文件名带上日期。
2. 把 `enhanced-mode` 改回 `redir-host`（文档中的默认值），删掉自己新增的 `fake-ip-range`、`fake-ip-filter` 等项，重载配置。
3. 如果问题来自 TUN，先把 `tun:` 段的 `enable` 改为 `false`，确认能恢复上网，再逐项排查。
4. 实在无法恢复时，用备份文件覆盖，或在客户端重新导入原订阅。

## 更新记录

2026-12-11：首次发布，依据官方文档整理，未经客户端实机验证。
