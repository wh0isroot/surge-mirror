// node tools/test.js [--online]   (no npm packages or active Surge profile required)
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const vm = require("node:vm");
const { routes, rewrite, gateway, gatewayHost, aliases } = require("../PackageMirror.js");
const { build, file, remote } = require("./build.js");
const cli = promisify(execFile);
const tuna = "mirrors.tuna.tsinghua.edu.cn/";
const ustc = "mirrors.ustc.edu.cn/";
const itoa = "rsproxy.cn/api/v1/crates/itoa/1.0.14/download";
const wheel = "packages/f9/9b/335f9764261e915ed497fcdeb11df5dfd6f7bf257d4a6a2a686d80da4d54/requests-2.32.3-py3-none-any.whl";
const bottle = "v2/homebrew/core/hello/blobs/sha256:78566829e680af4ececbe5b3aa596c06f9bd0c7b83172a50c4347510a0d8cf0a";
const android = "com/android/tools/build/gradle/8.5.2/gradle-8.5.2.pom";
const kotlin = "org/jetbrains/kotlin/jvm/org.jetbrains.kotlin.jvm.gradle.plugin/2.0.21/org.jetbrains.kotlin.jvm.gradle.plugin-2.0.21.pom";
const gem = "rake-13.2.1.gem";
const samples = [
  ["registry.npmjs.org/@types%2fnode", "registry.npmmirror.com/@types%2fnode"],
  ["registry.npmjs.org/@types/node/-/node-22.0.0.tgz", "registry.npmmirror.com/@types/node/-/node-22.0.0.tgz"],
  ["registry.yarnpkg.com/is-number/-/is-number-7.0.0.tgz", "registry.npmmirror.com/is-number/-/is-number-7.0.0.tgz"],
  ["nodejs.org/dist/index.json", tuna + "nodejs-release/index.json"],
  ["nodejs.org/download/release/v22.14.0/node-v22.14.0-headers.tar.gz", tuna + "nodejs-release/v22.14.0/node-v22.14.0-headers.tar.gz"],
  ["pypi.org/simple/requests/", tuna + "pypi/web/simple/requests/"],
  ["pypi.python.org/simple/pip", tuna + "pypi/web/simple/pip/"],
  ["files.pythonhosted.org/" + wheel, tuna + "pypi/web/" + wheel],
  ["pypi.org/" + wheel, tuna + "pypi/web/" + wheel],
  ["repo.anaconda.com/pkgs/main/osx-arm64/repodata.json.zst", tuna + "anaconda/pkgs/main/osx-arm64/repodata.json.zst"],
  ["conda.anaconda.org/conda-forge/noarch/repodata.json.zst", tuna + "anaconda/cloud/conda-forge/noarch/repodata.json.zst"],
  ["repo.anaconda.com/miniconda/Miniconda3-latest-MacOSX-arm64.sh", tuna + "anaconda/miniconda/Miniconda3-latest-MacOSX-arm64.sh"],
  ["proxy.golang.org/golang.org/x/mod/@latest", "goproxy.cn/golang.org/x/mod/@latest"],
  ["proxy.golang.org/golang.org/x/text/@v/v0.17.0.info", "goproxy.cn/golang.org/x/text/@v/v0.17.0.info"],
  ["proxy.golang.org/sumdb/sum.golang.org/supported", "goproxy.cn/sumdb/sum.golang.org/supported"],
  ["go.dev/dl/go1.25.0.darwin-arm64.tar.gz", "mirrors.aliyun.com/golang/go1.25.0.darwin-arm64.tar.gz"],
  ["index.crates.io/it/oa/itoa", "rsproxy.cn/index/it/oa/itoa"],
  ["static.crates.io/crates/itoa/itoa-1.0.14.crate", itoa],
  ["static.crates.io/crates/itoa/1.0.14/download", itoa],
  ["crates.io/api/v1/crates/itoa/1.0.14/download", itoa],
  ["static.rust-lang.org/dist/channel-rust-stable.toml", "rsproxy.cn/dist/channel-rust-stable.toml"],
  ["formulae.brew.sh/api/formula/hello.json", ustc + "homebrew-bottles/api/formula/hello.json"],
  ["formulae.brew.sh/api/formula.jws.json", ustc + "homebrew-bottles/api/formula.jws.json"],
  ["formulae.brew.sh/api/internal/packages.arm64_sequoia.jws.json", ustc + "homebrew-bottles/api/internal/packages.arm64_sequoia.jws.json"],
  ["ghcr.io/" + bottle, ustc + "homebrew-bottles/" + bottle],
  ["packages.macports.org/zlib/zlib-1.3.2_0.darwin_27.arm64.tbz2", tuna + "macports/packages/zlib/zlib-1.3.2_0.darwin_27.arm64.tbz2"],
  ["distfiles.macports.org/zlib/zlib-1.3.1.tar.xz", tuna + "macports/distfiles/zlib/zlib-1.3.1.tar.xz"],
  ["repo.maven.apache.org/maven2/junit/junit/4.13.2/junit-4.13.2.pom", "maven.aliyun.com/repository/central/junit/junit/4.13.2/junit-4.13.2.pom"],
  ["dl.google.com/dl/android/maven2/" + android, "maven.aliyun.com/repository/google/" + android],
  ["maven.google.com/" + android, "maven.aliyun.com/repository/google/" + android],
  ["plugins.gradle.org/m2/" + kotlin, "maven.aliyun.com/repository/gradle-plugin/" + kotlin],
  ["services.gradle.org/distributions/gradle-8.10.2-bin.zip", "mirrors.huaweicloud.com/gradle/gradle-8.10.2-bin.zip"],
  ["pub.dev/api/packages/http", "pub.flutter-io.cn/api/packages/http"],
  ["api.nuget.org/v3-flatcontainer/newtonsoft.json/13.0.3/newtonsoft.json.13.0.3.nupkg",
    "repo.huaweicloud.com/artifactory/api/nuget/v3/nuget-remote/newtonsoft.json/13.0.3/newtonsoft.json.13.0.3.nupkg"],
  ["repo.packagist.org/p2/monolog/monolog.json", "mirrors.cloud.tencent.com/composer/p2/monolog/monolog.json"],
  ["index.rubygems.org/versions", tuna + "rubygems/versions"],
  ["rubygems.org/downloads/" + gem, tuna + "rubygems/gems/" + gem],
  ["cloud.r-project.org/src/contrib/PACKAGES.gz", tuna + "CRAN/src/contrib/PACKAGES.gz"],
  ["cran.r-project.org/src/contrib/PACKAGES.gz", tuna + "CRAN/src/contrib/PACKAGES.gz"],
  ["bioconductor.org/packages/release/bioc/src/contrib/PACKAGES.gz", tuna + "bioconductor/packages/release/bioc/src/contrib/PACKAGES.gz"],
  ["cpan.metacpan.org/modules/02packages.details.txt.gz", tuna + "CPAN/modules/02packages.details.txt.gz"],
  ["hackage.haskell.org/root.json", tuna + "hackage/root.json"],
  ["hackage-content.haskell.org/package/bytestring-0.11.5.3/bytestring-0.11.5.3.tar.gz", tuna + "hackage/package/bytestring-0.11.5.3.tar.gz"],
  ["elpa.gnu.org/packages/archive-contents", tuna + "elpa/gnu/archive-contents"],
  ["elpa.nongnu.org/nongnu/archive-contents", tuna + "elpa/nongnu/archive-contents"],
  ["melpa.org/packages/archive-contents", tuna + "elpa/melpa/archive-contents"],
  ["stable.melpa.org/packages/archive-contents", tuna + "elpa/stable-melpa/archive-contents"],
  ["mirror.ctan.org/systems/texlive/tlnet/tlpkg/texlive.tlpdb.xz", tuna + "CTAN/systems/texlive/tlnet/tlpkg/texlive.tlpdb.xz"],
  ["deb.debian.org/debian/dists/trixie/InRelease", tuna + "debian/dists/trixie/InRelease"],
  ["security.debian.org/debian-security/dists/bookworm-security/InRelease", tuna + "debian-security/dists/bookworm-security/InRelease"],
  ["archive.ubuntu.com/ubuntu/dists/noble/InRelease", tuna + "ubuntu/dists/noble/InRelease"],
  ["security.ubuntu.com/ubuntu/dists/noble-security/InRelease", tuna + "ubuntu/dists/noble-security/InRelease"],
  ["ports.ubuntu.com/ubuntu-ports/dists/noble/InRelease", tuna + "ubuntu-ports/dists/noble/InRelease"],
  ["old-releases.ubuntu.com/ubuntu/dists/mantic/InRelease", ustc + "ubuntu-old-releases/ubuntu/dists/mantic/InRelease"],
  ["dl-cdn.alpinelinux.org/alpine/v3.21/main/x86_64/APKINDEX.tar.gz", tuna + "alpine/v3.21/main/x86_64/APKINDEX.tar.gz"],
  ["geo.mirror.pkgbuild.com/core/os/x86_64/core.db", tuna + "archlinux/core/os/x86_64/core.db"],
  ["http.kali.org/kali/dists/kali-rolling/InRelease", ustc + "kali/dists/kali-rolling/InRelease"],
  ["mirror.stream.centos.org/9-stream/BaseOS/x86_64/os/repodata/repomd.xml", ustc + "centos-stream/9-stream/BaseOS/x86_64/os/repodata/repomd.xml"],
  ["dl.rockylinux.org/pub/rocky/9/BaseOS/x86_64/os/repodata/repomd.xml", ustc + "rocky/9/BaseOS/x86_64/os/repodata/repomd.xml"],
  ["dl.fedoraproject.org/pub/fedora/linux/releases/43/Everything/x86_64/os/repodata/repomd.xml", ustc + "fedora/releases/43/Everything/x86_64/os/repodata/repomd.xml"],
  ["download.fedoraproject.org/pub/epel/9/Everything/x86_64/repodata/repomd.xml", ustc + "epel/9/Everything/x86_64/repodata/repomd.xml"],
  ["download.opensuse.org/tumbleweed/repo/oss/repodata/repomd.xml", ustc + "opensuse/tumbleweed/repo/oss/repodata/repomd.xml"],
  ["raspbian.raspberrypi.org/raspbian/dists/bookworm/InRelease", ustc + "raspbian/raspbian/dists/bookworm/InRelease"],
  ["archive.raspberrypi.com/debian/dists/bookworm/InRelease", ustc + "raspberrypi/debian/dists/bookworm/InRelease"],
  ["downloads.openwrt.org/releases/24.10.0/packages/x86_64/base/Packages.gz", ustc + "openwrt/releases/24.10.0/packages/x86_64/base/Packages.gz"],
  ["download.proxmox.com/debian/pve/dists/bookworm/InRelease", ustc + "proxmox/debian/pve/dists/bookworm/InRelease"],
  ["download.docker.com/linux/debian/dists/bookworm/InRelease", ustc + "docker-ce/linux/debian/dists/bookworm/InRelease"],
  ["pkgs.k8s.io/core:/stable:/v1.32/deb/InRelease", ustc + "kubernetes/core:/stable:/v1.32/deb/InRelease"],
  ["packages.ros.org/ros2/ubuntu/dists/noble/InRelease", ustc + "ros2/ubuntu/dists/noble/InRelease"],
  ["apt.llvm.org/noble/dists/llvm-toolchain-noble-19/InRelease", tuna + "llvm-apt/noble/dists/llvm-toolchain-noble-19/InRelease"],
  ["packages.termux.dev/apt/termux-main/dists/stable/InRelease", ustc + "termux/apt/termux-main/dists/stable/InRelease"],
  ["repo.msys2.org/msys/x86_64/msys.db", ustc + "msys2/msys/x86_64/msys.db"],
  ["pkg.freebsd.org/FreeBSD:14:amd64/quarterly/meta.conf", ustc + "freebsd-pkg/FreeBSD:14:amd64/quarterly/meta.conf"],
  ["cache.nixos.org/nix-cache-info", tuna + "nix-channels/store/nix-cache-info"],
  ["channels.nixos.org/nixos-unstable/nixexprs.tar.xz", tuna + "nix-channels/nixos-unstable/nixexprs.tar.xz"],
];

const config = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
assert.equal(config, build());
assert.equal(config.split("\n")[0], "#!arguments=domain:" + gatewayHost + ",http:1,https:0,source:" + remote);
assert.equal((config.match(/^#!arguments=/gm) || []).length, 1);
assert(!config.includes("script-path=PackageMirror.js"));
const filters = [...config.matchAll(/^#!REQUIREMENT \{\{\{(https?)\}\}\}==1 pkg-cn-\1-(\S+) = type=http-request,pattern=(.+?),script-path=\{\{\{source\}\}\},engine=jsc$/gm)]
  .map(([, protocol, name, pattern]) => ({ protocol, name, regex: new RegExp(pattern) }));
const hosts = config.match(/^#!REQUIREMENT \{\{\{https\}\}\}==1 hostname = %APPEND% \{\{\{domain\}\}\}, (.+)$/m)[1].split(", ");
assert.equal(filters.length, routes.length * 2);
assert(config.includes("#!REQUIREMENT {{{https}}}!=1 hostname = %APPEND% {{{domain}}}\n"));
assert(config.includes("pattern=^https?://\\Q{{{domain}}}\\E(?::[0-9]+)?/,script-path={{{source}}},engine=jsc,argument=gateway:{{{domain}}}"));
assert.equal(config.split("script-path=").length - 1, filters.length + 1);
assert.deepEqual(hosts, [...new Set(routes.flatMap(r => r.hosts))]);
assert(hosts.every(h => /^[a-z0-9.-]+$/.test(h)));
assert(!/skip-server-cert-verify|ca-p12|ca-passphrase/i.test(config));

const request = (url, headers = {}, method = "GET") => rewrite({ url, method, headers });
const custom = "packages.lab.example";
const standalone = build({ local: true, hostname: custom, https: "1" });
assert.equal(standalone.split("\n")[0], "#!arguments=domain:" + custom + ",http:1,https:1,source:" + file);
assert.equal(standalone.slice(standalone.indexOf("\n")), config.slice(config.indexOf("\n")));
const script = new vm.Script(config, { filename: file });
function packaged(url, argument, method = "GET", headers = {}) {
  const results = [];
  const globals = { $request: { url, method, headers }, $done: value => results.push(value) };
  if (argument !== undefined) globals.$argument = argument;
  script.runInNewContext(globals);
  assert.equal(results.length, 1);
  return JSON.parse(JSON.stringify(results[0]));
}
const base = "http://" + custom;
const entry = (path, method = "GET", headers = {}) =>
  packaged(base + path, "gateway:" + custom, method, headers);
for (const hostname of ["https://bad.test", "localhost", "host.test:80", "*.test", "user@host.test",
  "bad..test", "foo-.test", "host.test\n[Script]", "name.test,another.test", "registry.npmjs.org"]) {
  assert.throws(() => build({ hostname }));
}
assert.throws(() => build({ http: "yes" }));
assert.throws(() => build({ https: "2" }));
const covered = new Set();
const targets = new Set();
for (const [source, target] of samples) {
  const url = "https://" + source;
  const expected = "https://" + target;
  const matching = filters.filter(f => f.regex.test(url));
  assert.equal(matching.length, 1, "filter count for " + url);
  const route = routes.find(r => r.name === matching[0].name);
  covered.add(route.name);
  const mirror = new URL(expected).host;
  assert(!hosts.includes(mirror));
  assert.deepEqual(packaged(url), { url: expected, headers: {} });
  assert.deepEqual(packaged(url, undefined, "GET", { Host: new URL(url).host }),
    { url: expected, headers: { Host: mirror } });
  const redirect = entry("/" + source).response;
  assert.equal(redirect.status, 302, source);
  assert.equal(redirect.headers.Location, expected, source);
  assert.equal(redirect.headers["Cache-Control"], "no-store");
  assert.deepEqual(entry("/proxy/" + source), { url: expected, headers: {} });
  assert.deepEqual(entry("/proxy/" + source, "GET", { host: custom }),
    { url: expected, headers: { Host: mirror } });
  for (const host of route.hosts) {
    const variant = url.replace(new URL(url).host, host);
    for (const [scheme, method] of [["http", "HEAD"], ["https", "GET"]]) {
      const input = variant.replace("https:", scheme + ":");
      const hits = filters.filter(f => f.regex.test(input));
      assert.equal(hits.length, 1, input);
      assert.equal(hits[0].protocol, scheme);
      assert.equal(hits[0].name, route.name);
      assert.deepEqual(request(input, { Host: host }, method), { url: expected, headers: { Host: mirror } }, input);
    }
  }
  assert.deepEqual(request(expected), {});
  assert.deepEqual(request(url, { Authorization: "Bearer private" }), {});
  assert.deepEqual(request(url, {}, "PUT"), {});
  targets.add(expected);
}
assert.deepEqual(routes.filter(r => !covered.has(r.name)), []);

const npm = "https://registry.npmjs.org/react";
const skip = [
  npm + "?token=secret", npm + "?X-Amz-Signature=123", npm + "?write=true", npm + "?t=1&key=2",
  "https://registry.npmjs.org/-/v1/login", "https://registry.npmjs.org/-/npm/v1/security/audits",
  "https://registry.npmjs.org.evil.example/react", "https://evil.example/registry.npmjs.org/react",
  "https://registry.npmjs.org:443@evil.example/react", "https://user:pass@registry.npmjs.org/react",
  "https://registry.npmjs.org:8443/react", "https://registry.npmjs.org:80/react",
  "https://pypi.org/pypi/requests/json", "https://pypi.org/account/login/",
  "https://files.pythonhosted.org/" + wheel + ".metadata", "https://upload.pypi.org/legacy/",
  "https://conda.anaconda.org/t/private/conda-forge/noarch/repodata.json",
  "https://conda.anaconda.org/conda-forge/label/dev/noarch/repodata.json",
  "https://conda.anaconda.org/conda-forge/noarch/repodata_shards.msgpack.zst",
  "https://repo.anaconda.com/pkgs/main/channeldata.json", "https://repo.anaconda.com/pkgs/main/noarch/repodata.jlap",
  "https://conda.anaconda.org/private/noarch/repodata.json", "https://index.crates.io/config.json",
  "https://crates.io/api/v1/crates/new", "https://static.crates.io/crates/foo/bar-1.0.0.crate",
  "https://ghcr.io/v2/homebrew/core/hello/manifests/2.12.3", "https://ghcr.io/v2/private/" + bottle,
  "https://ghcr.io/token", "https://dl.google.com/chrome/mac/stable/GGRO/googlechrome.dmg",
  "https://repo1.maven.org/maven2/../../private", "https://repo1.maven.org/maven2/%2e%2e/login",
  "https://repo1.maven.org/maven2/%252e%252e/login", "https://repo1.maven.org/maven2/a%2Fb/private",
  "https://repo1.maven.org/maven2//other", "https://rubygems.org/info/rake",
  "https://repo.packagist.org/packages.json", "https://api.nuget.org/v3/index.json",
  "https://api.nuget.org/v3-flatcontainer/newtonsoft.json/13.0.3/newtonsoft.json.nuspec",
  "https://download.docker.com/linux/debian/gpg", "https://pkgs.k8s.io/core:/stable:/v1.32/deb/Release.key",
  "https://registry-1.docker.io/v2/library/debian/manifests/latest", "https://github.com/user/project",
];
for (const url of skip) {
  assert.deepEqual(request(url), {}, url);
  assert.deepEqual(packaged(url), {}, url);
}
for (const method of ["POST", "PATCH", "DELETE", "CONNECT", "OPTIONS"]) assert.deepEqual(request(npm, {}, method), {});
for (const header of ["cookie", "AUTHORIZATION", "Proxy-Authorization", "X-API-Key", "npm-otp",
  "Private-Token", "X-NuGet-ApiKey", "Content-Length", "Transfer-Encoding", "Host", ":authority"]) {
  assert.deepEqual(request(npm, { [header]: "private" }), {}, header);
}
assert.deepEqual(request(npm, { Authorization: "Bearer QQ==" }), {});
assert.deepEqual(request("https://ghcr.io/" + bottle, { Host: "ghcr.io", Authorization: "Bearer QQ==" }), {
  url: "https://" + ustc + "homebrew-bottles/" + bottle, headers: { Host: "mirrors.ustc.edu.cn" },
});
assert.deepEqual(request(npm + "?t=1&download=1", {
  host: "registry.npmjs.org:443", "X-Custom": "private", Referer: "https://private.example/",
  Accept: "application/json", "If-None-Match": "etag", Range: "bytes=100-",
}), {
  url: "https://registry.npmmirror.com/react?t=1&download=1",
  headers: { Host: "registry.npmmirror.com", Accept: "application/json", "If-None-Match": "etag", Range: "bytes=100-" },
});
assert(entry("/").response.body.includes(custom));
assert.equal(entry("/", "HEAD").response.body, "");
assert.equal(entry("/npm/lodash", "HEAD").response.headers.Location, "https://registry.npmmirror.com/lodash");
assert.equal(entry("/npm/@types%2fnode").response.headers.Location, "https://registry.npmmirror.com/@types%2fnode");
assert.equal(entry("/pypi/").response.headers.Location, "https://" + tuna + "pypi/web/simple/");
assert.equal(entry("/go/golang.org/x/mod/@latest").response.headers.Location, "https://goproxy.cn/golang.org/x/mod/@latest");
const escapedModule = "github.com/!sher!clock!holmes/webpush-go";
const goDownload = escapedModule + "/@v/v1.4.0.zip";
const goLookup = "sumdb/sum.golang.org/lookup/" + escapedModule + "@v1.4.0";
for (const canonical of [goDownload, goLookup, escapedModule + "/@v/v1.4.0-!r!c1.info"]) {
  for (const spelling of [canonical, canonical.replaceAll("!", "%21")]) {
    const url = "https://goproxy.cn/" + canonical;
    assert.equal(request("https://proxy.golang.org/" + spelling).url, url);
    assert.equal(packaged("https://proxy.golang.org/" + spelling).url, url);
    for (const mount of ["/go/", "/proxy.golang.org/"]) {
      assert.equal(entry(mount + spelling).response.headers.Location, url);
      assert.equal(entry("/proxy" + mount + spelling).url, url);
      assert.equal(packaged(base + mount + spelling, "gateway:" + custom).response.headers.Location, url);
    }
  }
}
for (const pathname of [
  "/go/github.com/%21Sher/webpush-go/@v/v1.4.0.zip",
  "/go/github.com/%21/webpush-go/@v/v1.4.0.zip",
  "/go/github.com/%21%21sher/webpush-go/@v/v1.4.0.zip",
  "/go/github.com/%2521sher/webpush-go/@v/v1.4.0.zip",
  "/go/github.com/%21sher/../webpush-go/@v/v1.4.0.zip",
  "/go/github.com/%21sher/%2e%2e/webpush-go/@v/v1.4.0.zip",
  "/go/github.com/%21sher%2fwebpush-go/@v/v1.4.0.zip",
  "/go/github.com/%21sher%00/webpush-go/@v/v1.4.0.zip",
  "/go/github.com/%21sher/webpush-go/@v/v1.4.0.zip?token=secret",
  "/go/github.com/%21sher/webpush-go/@v/v1.4.0.zip#fragment",
  "/go/sumdb/sum.golang.org/tile/%21sher",
  "/go/169.254.169.254/%21sher/@v/v1.4.0.zip",
  "/npm/%21sher", "/pypi/packages/%21sher", "/proxy/localhost/%21sher",
]) {
  const result = entry(pathname);
  assert([400, 404].includes(result.response.status), pathname);
  assert(!result.url && !result.response.headers.Location, pathname);
}
assert.deepEqual(request("https://pypi.org/packages/%21sher"), {});
assert.deepEqual(request("https://proxy.golang.org/github.com/%21sher/webpush-go/@v/v1.4.0.zip", { Authorization: "private" }), {});
assert.equal(entry("/go/" + goDownload.replaceAll("!", "%21"), "GET", { Authorization: "private" }).response.status, 400);
assert.deepEqual(JSON.parse(entry("/cargo/config.json").response.body), { dl: "https://rsproxy.cn/api/v1/crates" });
assert.equal(entry("/cargo/config.json", "HEAD").response.body, "");
assert.deepEqual(entry("/proxy/pypi/" + wheel, "GET", { Range: "bytes=0-15", "X-Internal": "drop" }), {
  url: "https://" + tuna + "pypi/web/" + wheel, headers: { Range: "bytes=0-15" },
});
// A real HTTP/2 request from Surge provides no Host. Preserve that distinction.
for (const headers of [{ accept: "text/html" }, { ":authority": "pypi.org", accept: "text/html" }]) {
  assert.deepEqual(packaged("https://pypi.org/simple/requests/", undefined, "GET", headers), {
    url: "https://" + tuna + "pypi/web/simple/requests/", headers: { accept: "text/html" },
  });
}
for (const [name, mount] of Object.entries(aliases)) {
  const sample = samples.find(([source]) => source.startsWith(mount + "/"));
  assert(sample, "Missing example for /" + name + "/");
  const pathname = "/" + name + sample[0].slice(mount.length);
  assert.equal(entry(pathname).response.headers.Location, "https://" + sample[1], pathname);
  assert.equal(entry("/proxy" + pathname).url, "https://" + sample[1], pathname);
}
for (const pathname of ["/example.com/file", "/proxy/localhost/", "/proxy/169.254.169.254/latest/",
  "/proxy/https://invalid.test/", "/proxy/npm/../data", "/proxy/npm/%2e%2e", "/proxy/npm/-/v1/login",
  "/npm/lodash?token=secret", "/__proto__/x", "/constructor/x", "/proxy/registry.npmjs.org.evil.test/x"]) {
  const result = entry(pathname);
  assert([400, 404].includes(result.response.status), pathname);
  assert(!result.url && !result.response.headers.Location);
}
for (const header of ["Authorization", "Cookie", "X-Auth-Token", "npm-otp", "Content-Length", "Host"]) {
  assert.equal(entry("/proxy/npm/react", "GET", { [header]: "private" }).response.status, 400);
}
for (const method of ["POST", "PUT", "PATCH", "CONNECT", "DELETE", "OPTIONS"]) {
  assert.equal(entry("/npm/react", method).response.status, 405);
}
assert.equal(packaged("https://" + custom + "/npm/react", "gateway:" + custom).response.status, 302);
assert.equal(packaged(base + ".evil.test/npm/react", "gateway:" + custom).response.status, 400);
assert.equal(packaged(base + ":8080/npm/react", "gateway:" + custom).response.status, 400);
assert.equal(gateway({ url: "http://" + gatewayHost + "/", headers: {}, method: "GET" }).response.status, 200);
console.log("Offline OK:", covered.size, "rules,", hosts.length, "hosts,", samples.length,
  "examples,", Object.keys(aliases).length, "aliases, embedded JS and bypass checks");

async function probe(url) {
  const { stdout } = await cli("curl", ["-q", "--head", "--silent", "--show-error", "--location",
    "--proto", "=https", "--max-redirs", "5", "--retry", "1", "--connect-timeout", "6", "--max-time", "18",
    "--output", "/dev/null", "--write-out", "%{response_code} %{url_effective}", url]);
  const [status, final] = stdout.split(" ");
  assert.match(status, /^2\d\d$/, stdout);
  assert(!hosts.includes(new URL(final).hostname), "redirected to an origin: " + final);
}

async function checkOnline() {
  const pending = [...targets];
  let failures = 0;
  async function checkNext() {
    while (pending.length) {
      const url = pending.shift();
      try { await probe(url); }
      catch (err) {
        failures++;
        console.error("Failed:", url, err.message);
      }
    }
  }
  await Promise.all(Array.from({ length: 5 }, checkNext));
  console.log("Online:", targets.size - failures, "of", targets.size, "unique mirror URLs passed");
  if (failures) process.exitCode = 1;
}
if (process.argv.includes("--online")) checkOnline();
