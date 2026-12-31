# PackageMirror · 中国大陆软件包镜像

只安装一个 [PackageMirror.sgmodule](PackageMirror.sgmodule)。它内含 JavaScript，共用 64 条下载规则，覆盖 82 个源站域名和 34 个快捷路径。

- **透明换源**。包管理器继续访问原站，Surge 将匹配的匿名下载发往中国大陆 HTTPS 镜像。默认仅开启 HTTP 原站换源。
- **自定义域名**。访问 `http://mirror.home.arpa/npm/lodash` 会收到 302。加上 `/proxy/` 前缀，Surge 会直接向镜像请求数据。

## 安装与参数

在 Surge 的「模块」中选择「从 URL 安装」，粘贴下方地址，启用模块并打开「脚本」。在 Surge Mac 6.13.0 和 6.13.1 上验证过。

```text
https://raw.githubusercontent.com/wh0isroot/surge-mirror/main/PackageMirror.sgmodule
```

右键模块，选择「编辑参数 / Edit Arguments…」，改好后在参数窗口和模块列表分别点「应用」。下表中的 `1` 表示开启，`0` 表示关闭。

| 参数 | 默认值 | 作用 |
| --- | --- | --- |
| `domain` | `mirror.home.arpa` | 自定义入口。只填专用的小写域名，不能带协议、端口、通配符或路径。不要使用源站或镜像站域名 |
| `http` | `1` | 自动替换 HTTP 原站下载 |
| `https` | `0` | 自动替换 HTTPS 原站下载。开启后将 82 个源站域名追加到 MitM 列表 |
| `source` | 上方订阅地址 | 在线安装保留默认值。离线加载时填 `PackageMirror.sgmodule` |

两个开关都设为 `0` 时，仅保留自定义入口。即便 `https=0`，入口域名本身仍会加入 MitM，方便已信任证书的设备访问 HTTPS 入口。只使用 HTTP 入口无需开启 MitM。

**单文件的工作方式**　模块头的 `#!arguments` 同时是 JavaScript 首行。Surge 读取配置时跳过以分号开头的脚本行，JavaScriptCore 执行时跳过块注释内的配置。在线模式下 Surge 的脚本缓存会再读取同一个模块 URL，无需另外下载或托管 JS。仓库中的 [PackageMirror.js](PackageMirror.js) 是可读源码，供维护和测试。

**本地安装**　把下载的 `PackageMirror.sgmodule` 放在当前配置目录，保留文件名，编辑参数将 `source` 设为 `PackageMirror.sgmodule`。需要从第一次加载起就完全离线时，可在放入目录前把首行的 `source:` 后面的 URL 替换为该文件名，或使用下方的本地构建命令。不要同时启用本地版和订阅版。只从可信来源加载模块和脚本。

## 入口用法

用实际设置的域名替换下文的 `mirror.home.arpa`。在入口根路径可查看快捷路径列表。原站域名也能用作路径前缀，支持的路径与透明换源相同。

| 请求路径 | 作用 |
| --- | --- |
| `/npm/lodash` | 302 到 `https://registry.npmmirror.com/lodash` |
| `/proxy/npm/lodash` | 由 Surge 请求上面的镜像，直接返回元数据 |
| `/pypi/simple/requests/` | 清华 TUNA 的 PyPI Simple 索引 |
| `/go/golang.org/x/mod/@latest` | Goproxy.cn 的 Go 模块元数据 |
| `/cargo/config.json` | 返回只含下载地址的 Cargo 稀疏索引配置 |
| `/maven/junit/junit/4.13.2/junit-4.13.2.pom` | 阿里云 Maven Central |
| `/debian/dists/trixie/InRelease` | 清华 TUNA 的 Debian 索引 |
| `/registry.npmjs.org/lodash` | 用完整原站域名选择 npm 下载规则 |

```sh
curl -sSI http://mirror.home.arpa/npm/lodash
curl -fsS http://mirror.home.arpa/proxy/npm/is-number/7.0.0
npm view is-number@7.0.0 version --registry=http://mirror.home.arpa/npm/
GOPROXY=http://mirror.home.arpa/go go mod download golang.org/x/mod@v0.17.0

# 客户端信任 Surge CA 后可用 HTTPS 入口
python3 -m pip download --no-deps --index-url https://mirror.home.arpa/pypi/simple requests==2.32.3
```

`/proxy/` 保留 Range、条件请求等下载头，不缓存整包。镜像自己的 CDN 跳转及索引里的绝对下载链接仍可能由客户端直接访问。HTTP 入口的第一跳是明文，建议只在可信网络使用，保留包签名、散列和锁文件验证。

## 内网与 SmartDNS

入口由 Surge 的 HTTP 引擎响应。客户端可显式使用 Surge HTTP 代理，也可让流量经过开启增强模式的 Surge 网关。模块不会在局域网地址上新开 80 或 443 端口。只把域名解析成电脑的物理 IP 通常无法工作。

如果局域网使用 SmartDNS-rs，可以将**精确入口域名**交给同机 Surge 虚拟网卡 DNS，并让客户端到虚拟地址段的流量经过该网关。以下示例适用于已配置 IPv4 虚拟地址路由的网络。替换 `<SURGE_DNS>` 为实际的 Surge DNS 地址，避免指回 SmartDNS 自己。已有对应上游组时复用该组。

```conf
server <SURGE_DNS> -group package-mirror -exclude-default-group
nameserver /-.mirror.home.arpa/package-mirror
domain-rules /-.mirror.home.arpa/ -no-cache
address /-.mirror.home.arpa/#6
```

不要把查询返回的临时虚拟 IP 写死。改完域名时同时调整这三条域名规则，校验并重载 SmartDNS，然后从另一台内网设备执行 `dig mirror.home.arpa A` 和 `curl -I http://mirror.home.arpa/npm/lodash`。仅在 Surge 参数表里改名不会自动修改其他 DNS 服务。

## 透明换源检查

```sh
curl -fsS http://registry.npmjs.org/is-number/7.0.0 |
  python3 -c 'import json, sys; print(json.load(sys.stdin)["dist"]["tarball"])'
```

预期输出 `https://registry.npmmirror.com/is-number/-/is-number-7.0.0.tgz`。开启 `https=1` 后，把原站 URL 换成 HTTPS 也应得到同一地址。命令行客户端若没有经过 Surge，请指定它的 HTTP 代理或检查增强模式。

**HTTPS 信任范围**　启用 HTTPS 换源或 HTTPS 入口时，需要开启 MitM，并让对应客户端信任本机 Surge CA。独立证书库需要单独配置。MitM 在路径匹配之前按域名解密，即使脚本决定放行，Surge 也能看到该域名下的 HTTPS 请求，包括共用域名上的登录流量。共享网关建议保持 `https=0`。模块不包含证书或私钥，不设置跳过上游证书校验。请保持服务器证书验证开启。

## 覆盖范围

| 软件源 | 镜像与范围 |
| --- | --- |
| npm、pnpm、Yarn、Bun | npmmirror 的包元数据、带作用域的包和 tarball。Node.js 发布包与头文件用清华 TUNA |
| pip、uv、Poetry、Conda | 清华 TUNA 的 PyPI Simple 索引和包文件、Anaconda 默认频道、conda-forge、bioconda、pytorch 及安装包 |
| Go、Cargo、rustup | [Goproxy.cn](https://goproxy.cn/) 处理 Go 模块和代理中的校验数据库请求，阿里云提供 Go 安装包，[RsProxy](https://rsproxy.cn/) 提供 Cargo 稀疏索引、crate 下载和 Rust 工具链 |
| Homebrew、MacPorts | [中科大](https://mirrors.ustc.edu.cn/help/homebrew-bottles.html) 提供 Homebrew API 和公开的 Core 预编译包，清华 TUNA 提供 MacPorts 包与源码 |
| Maven、Gradle、Android、Dart | 阿里云的 Central、Google Maven 和 Gradle 插件仓库，华为云的 Gradle 发行包，Flutter 中国镜像的 Pub 元数据与归档 |
| NuGet、Composer、RubyGems | 华为云的 NuGet v3 包和版本列表，腾讯云的 Composer 2 元数据，清华 TUNA 的 Gem 文件和部分索引 |
| 其他语言与工具 | 清华 TUNA 的 CRAN、Bioconductor、CPAN、Hackage、ELPA、MELPA、TeX Live、Nix 缓存和频道 |
| 系统软件仓库 | 清华 TUNA 或中科大的 Debian、Ubuntu、Alpine、Arch、Kali、CentOS Stream、Rocky、Fedora、EPEL、openSUSE、树莓派、OpenWrt、Proxmox、FreeBSD、MSYS2 和 Termux 仓库 |
| 开发与运维 | 清华 TUNA 或中科大的 Docker CE 软件包、Kubernetes 稳定版 deb/rpm、ROS、ROS 2 和 LLVM 仓库 |

## 请求边界

- 仅处理匹配域名和路径的匿名 GET、HEAD。带认证头、Cookie、签名或未知参数的请求，以及上传、发布和非默认端口请求，不做透明换源。内网入口遇到这些请求会返回 400、404 或 405，不支持任意目标转发。Homebrew 向 GHCR 发送的固定匿名标记 `Bearer QQ==` 会在公开下载时移除。
- 公共源的匿名请求也可能含有私有包名。请给私有作用域指定独立源，不要向入口发送令牌。保留 Cargo 原站的 `config.json`、NuGet 和 Composer 服务发现、PyPI 项目 JSON 与独立元数据、RubyGems 的 `/info/`、Homebrew OCI 清单等接口。
- Git/SSH、任意 GitHub Releases、Docker Hub 容器镜像和通用对象存储不在覆盖范围。镜像连接沿用当前分流策略。上游同步可能有延迟，失败后不会自动回源。可临时关闭对应开关重试。
- Surge 只会执行第一个匹配的请求脚本。若其他模块也匹配同一地址，请检查顺序。关闭模块后，包管理器可能继续使用已经缓存的元数据和下载链接。

## 构建与验证

安装时无需 Node.js。维护时使用 Node.js 20 或更新版本，无需安装 npm 依赖。修改源码后重新生成单文件。自定义本地构建只输出到标准输出，避免把部署参数写回公开版。

```sh
node tools/build.js
node tools/build.js --check
node tools/test.js
node tools/test.js --online

# 示例在仓库外生成本地版，替换为自己的目标目录
node tools/build.js --local --domain mirror.home.arpa --http 1 --https 0 > ../PackageMirror.sgmodule
```

离线测试覆盖生成物内的 JS、每条规则、两种协议、快捷路径以及认证和异常请求。在线测试额外用 curl 检查镜像样例及最终跳转，结果随镜像同步状态变化。

参考 Surge 官方的[模块参数](https://manual.nssurge.com/profile/module.html)、[条件配置](https://manual.nssurge.com/profile/requirement.html)、[配置注释](https://manual.nssurge.com/profile/format.html)、[脚本加载](https://manual.nssurge.com/scripting/overview.html)与[请求脚本接口](https://manual.nssurge.com/scripting/http-request.html)。
