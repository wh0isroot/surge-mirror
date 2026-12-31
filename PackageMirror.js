// Surge http-request. No body buffering, network calls or persistent storage.
// Each rule matches the entire path, without its query string. The same table
// generates the module's script filters and exact MITM host list.
const tuna = "https://mirrors.tuna.tsinghua.edu.cn";
const ustc = "https://mirrors.ustc.edu.cn";
const maven = "https://maven.aliyun.com/repository";
const nuget = "https://repo.huaweicloud.com/artifactory/api/nuget/v3/nuget-remote";
const crates = "https://rsproxy.cn/api/v1/crates";
const routes = [];

function add(name, hosts, path, target) {
  routes.push({ name, hosts: hosts.split(" "), path, target });
}

// npm, pnpm, Yarn and Bun. Do not match /-/ (auth, audit, ping, etc.).
add("npm", "registry.npmjs.org registry.npmjs.com registry.yarnpkg.com",
  /^\/(?:(?:@|%40)[\w.-]+(?:\/|%2[fF]))?[\w~][\w.~+-]*(?:\/(?:-\/[\w.~+-]+\.tgz|[\w.+~-]+))?\/?$/,
  "https://registry.npmmirror.com$&");
add("node", "nodejs.org",
  /^\/(?:dist|download\/release)\/(index\.(?:json|tab)|(?:v\d[\w.+-]*|latest[\w.-]*)\/.+)$/,
  tuna + "/nodejs-release/$1");

// PyPI Simple uses relative ../../packages/ links. Also handle existing locks
// pointing at files.pythonhosted.org. TUNA does not serve .whl.metadata.
add("pypi", "pypi.org pypi.python.org", /^\/simple(\/[\w.-]+)?\/?$/,
  tuna + "/pypi/web/simple$1/");
add("python-files", "files.pythonhosted.org pypi.org pypi.python.org",
  /^\/packages\/(?!.*\.metadata$).+$/, tuna + "/pypi/web$&");
// Some auxiliary indexes (JLAP, shards, notices) aren't synchronized.
const condaFile = /\/(?:noarch|(?:linux|osx|win)-[\w-]+)\/(?:repodata\.json(?:\.bz2|\.zst)?|current_repodata\.json(?:\.bz2)?|[^/]+\.(?:conda|tar\.bz2))$/;
add("conda", "repo.anaconda.com", new RegExp("^/pkgs/(?:main|r|msys2)" + condaFile.source), tuna + "/anaconda$&");
add("conda-cloud", "conda.anaconda.org", new RegExp("^/(?:conda-forge|bioconda|pytorch)" + condaFile.source),
  tuna + "/anaconda/cloud$&");
add("conda-installer", "repo.anaconda.com", /^\/(?:miniconda|archive)\/[\w.-]+\.(?:sh|pkg|exe)$/, tuna + "/anaconda$&");

// Keep the signed checksum database and normal Go verification intact.
add("go", "proxy.golang.org",
  /^\/(?:.+\/@(?:latest|v\/(?:list|[^/]+\.(?:info|mod|zip)))|sumdb\/sum\.golang\.org\/(?:supported|latest|(?:lookup|tile)\/.+))$/,
  "https://goproxy.cn$&");
add("go-sdk", "go.dev dl.google.com",
  /^\/(?:dl|go)\/(go\d[\w.-]+\.(?:tar\.gz|zip|pkg|msi))$/, "https://mirrors.aliyun.com/golang/$1");

// Leave Cargo's config.json on the original registry. It specifies the API
// for publishing and the default download URL, which is handled separately.
add("cargo-index", "index.crates.io",
  /^\/(?:[12]|3\/[\w-]|[\w-]{2}\/[\w-]{2})\/[\w-]+$/, "https://rsproxy.cn/index$&");
add("cargo-archive", "static.crates.io",
  /^\/crates\/([\w-]+)\/\1-([\w.+%-]+)\.crate$/, crates + "/$1/$2/download");
add("cargo-download", "static.crates.io", /^\/crates\/([\w-]+\/[\w.+%-]+\/download)$/, crates + "/$1");
add("cargo-api", "crates.io", /^\/api\/v1\/crates\/([\w-]+\/[\w.+%-]+\/download)$/, crates + "/$1");
add("rustup", "static.rust-lang.org", /^\/(?:dist|rustup)\/.+$/, "https://rsproxy.cn$&");

// Homebrew's signed indexes and public bottles. The mirror's OCI manifest
// coverage is incomplete, so leave manifests and all other GHCR tenants alone.
add("brew-api", "formulae.brew.sh",
  /^\/api\/(?:(?:formula|cask)(?:(?:_tap_migrations)?(?:\.jws)?|\/[\w@%+.-]+)\.json|internal\/(?:packages\.[\w-]+\.jws\.json|executables\.txt))(?:\.gz)?$/,
  ustc + "/homebrew-bottles$&");
add("brew-bottle", "ghcr.io",
  /^\/v2\/homebrew\/core\/[\w.-]+(?:\/[\w.-]+)?\/blobs\/sha256:[a-f0-9]{64}$/,
  ustc + "/homebrew-bottles$&");
add("macports-pkg", "packages.macports.org", /^\/[^/]+\/.+\.tbz2(?:\.rmd160)?$/, tuna + "/macports/packages$&");
add("macports-src", "distfiles.macports.org", /^\/[^/]+\/.+$/, tuna + "/macports/distfiles$&");

add("maven", "repo.maven.apache.org repo1.maven.org", /^\/maven2\/(.+)$/, maven + "/central/$1");
add("android", "dl.google.com", /^\/(?:dl\/)?android\/maven2\/(.+)$/, maven + "/google/$1");
add("google-maven", "maven.google.com", /^\/[^/]+\/.+$/, maven + "/google$&");
add("gradle-plugins", "plugins.gradle.org", /^\/m2\/(.+)$/, maven + "/gradle-plugin/$1");
add("gradle", "services.gradle.org downloads.gradle.org",
  /^\/distributions\/(gradle-\d+(?:\.\d+)+-(?:bin|all)\.zip)$/, "https://mirrors.huaweicloud.com/gradle/$1");
add("dart", "pub.dev pub.dartlang.org",
  /^\/api\/(?:packages\/\w+(?:\/versions\/[\w.+-]+)?|archives\/[\w.+-]+\.tar\.gz)$/,
  "https://pub.flutter-io.cn$&");

// Keep discovery, advisory, signature and publishing endpoints upstream.
add("nuget", "api.nuget.org", /^\/v3-flatcontainer\/([\w.-]+\/(?:index\.json|[\w.+-]+\/[\w.+-]+\.nupkg))$/,
  nuget + "/$1");
add("composer", "repo.packagist.org", /^\/p2\/[\w.-]+\/[\w.~-]+\.json$/,
  "https://mirrors.cloud.tencent.com/composer$&");
// /info/* may redirect back to rubygems.org. Do not create a redirect loop.
add("rubygems", "rubygems.org index.rubygems.org",
  /^\/(?:versions|(?:latest_|prerelease_)?specs\.4\.8\.gz|quick\/Marshal\.4\.8\/[\w.+-]+\.gemspec\.rz)$/,
  tuna + "/rubygems$&");
add("gems", "rubygems.org index.rubygems.org", /^\/(?:gems|downloads)\/([\w.+-]+\.gem)$/,
  tuna + "/rubygems/gems/$1");
add("cran", "cran.r-project.org cloud.r-project.org cran.rstudio.com",
  /^\/(?:src\/contrib|bin\/(?:macosx|windows)\/.+)\/.+$/, tuna + "/CRAN$&");
add("bioconductor", "bioconductor.org", /^\/packages\/(?:release|devel|\d+\.\d+)\/.+\/contrib\/.+$/,
  tuna + "/bioconductor$&");
add("cpan", "cpan.metacpan.org www.cpan.org cpan.org",
  /^\/(?:authors|modules|indices)\/.+$/, tuna + "/CPAN$&");
add("hackage", "hackage.haskell.org hackage-content.haskell.org",
  /^\/(?:0[01]-index\.tar\.gz|(?:root|timestamp|snapshot|mirrors)\.json|package\/[\w.+-]+\.tar\.gz)$/,
  tuna + "/hackage$&");
add("hackage-archive", "hackage.haskell.org hackage-content.haskell.org",
  /^\/package\/([\w.+-]+)\/\1\.tar\.gz$/, tuna + "/hackage/package/$1.tar.gz");
add("elpa", "elpa.gnu.org", /^\/packages\/(.+)$/, tuna + "/elpa/gnu/$1");
add("nongnu", "elpa.nongnu.org", /^\/nongnu\/(.+)$/, tuna + "/elpa/nongnu/$1");
add("melpa", "melpa.org", /^\/packages\/(.+)$/, tuna + "/elpa/melpa/$1");
add("melpa-stable", "stable.melpa.org", /^\/packages\/(.+)$/, tuna + "/elpa/stable-melpa/$1");
add("ctan", "mirror.ctan.org mirrors.ctan.org", /^\/systems\/texlive\/tlnet\/.+$/, tuna + "/CTAN$&");

// Distribution repositories. Match package trees, not arbitrary web pages,
// signing-key bootstrap URLs, mirror selectors or container registry APIs.
add("debian", "deb.debian.org ftp.debian.org", /^\/debian\/(?:dists|pool)\/.+$/, tuna + "$&");
add("debian-security", "deb.debian.org security.debian.org",
  /^\/debian-security\/(?:dists|pool)\/.+$/, tuna + "$&");
add("ubuntu", "archive.ubuntu.com security.ubuntu.com us.archive.ubuntu.com",
  /^\/ubuntu\/(?:dists|pool)\/.+$/, tuna + "$&");
add("ubuntu-ports", "ports.ubuntu.com", /^\/ubuntu-ports\/(?:dists|pool)\/.+$/, tuna + "$&");
add("ubuntu-old", "old-releases.ubuntu.com", /^\/ubuntu\/(?:dists|pool)\/.+$/, ustc + "/ubuntu-old-releases$&");
add("alpine", "dl-cdn.alpinelinux.org dl-1.alpinelinux.org dl-2.alpinelinux.org",
  /^\/alpine\/(?:v\d+\.\d+|edge|latest-stable)\/.+$/, tuna + "$&");
add("arch", "geo.mirror.pkgbuild.com", /^\/(?:core|extra|multilib)(?:-testing|-staging)?\/os\/.+$/,
  tuna + "/archlinux$&");
add("kali", "http.kali.org kali.download", /^\/kali\/(?:dists|pool)\/.+$/, ustc + "$&");
add("centos", "mirror.stream.centos.org", /^\/\d+-stream\/.+$/, ustc + "/centos-stream$&");
add("rocky", "dl.rockylinux.org", /^\/pub\/rocky\/(.+)$/, ustc + "/rocky/$1");
add("fedora", "download.fedoraproject.org dl.fedoraproject.org",
  /^\/pub\/fedora\/linux\/((?:releases|updates|development)\/.+)$/, ustc + "/fedora/$1");
add("epel", "download.fedoraproject.org dl.fedoraproject.org", /^\/pub\/epel\/(.+)$/, ustc + "/epel/$1");
add("opensuse", "download.opensuse.org", /^\/(?:distribution|update|tumbleweed)\/.+$/, ustc + "/opensuse$&");
add("raspbian", "raspbian.raspberrypi.org archive.raspbian.org",
  /^\/raspbian\/(?:dists|pool)\/.+$/, ustc + "/raspbian$&");
add("raspberrypi", "archive.raspberrypi.com archive.raspberrypi.org",
  /^\/debian\/(?:dists|pool)\/.+$/, ustc + "/raspberrypi$&");
add("openwrt", "downloads.openwrt.org", /^\/(?:releases|snapshots)\/.+$/, ustc + "/openwrt$&");
add("proxmox", "download.proxmox.com",
  /^\/debian\/(?:pve|pbs|ceph-[a-z]+)\/(?:dists|pool)\/.+$/, ustc + "/proxmox$&");
add("docker-ce", "download.docker.com",
  /^\/linux\/(?:ubuntu|debian|centos|fedora|rhel|raspbian)\/(?!gpg$).+$/, ustc + "/docker-ce$&");
add("kubernetes", "pkgs.k8s.io",
  /^\/core:\/stable:\/v\d+\.\d+\/(?:deb|rpm)\/(?!Release\.key$|repodata\/repomd\.xml\.key$).+$/,
  ustc + "/kubernetes$&");
add("ros", "packages.ros.org", /^\/ros2?\/ubuntu\/(?:dists|pool)\/.+$/, ustc + "$&");
add("llvm", "apt.llvm.org", /^\/[a-z]+\/(?:dists|pool)\/.+$/, tuna + "/llvm-apt$&");
add("termux", "packages.termux.dev", /^\/apt\/termux-(?:main|root|x11)\/(?:dists|pool)\/.+$/,
  ustc + "/termux$&");
add("msys2", "repo.msys2.org mirror.msys2.org", /^\/(?:msys|mingw)\/.+$/, ustc + "/msys2$&");
add("freebsd", "pkg.freebsd.org",
  /^\/FreeBSD:\d+:[\w-]+\/(?:latest|quarterly)\/.+$/, ustc + "/freebsd-pkg$&");
add("nix-cache", "cache.nixos.org", /^\/(?:nix-cache-info|[a-z0-9]+\.narinfo|nar\/[\w.-]+)$/,
  tuna + "/nix-channels/store$&");
add("nix-channels", "channels.nixos.org", /^\/(?:nixos|nixpkgs)-[\w.-]+\/.+$/, tuna + "/nix-channels$&");

// The LAN entry and transparent mode share one allowlist.
// Each short name expands to an original host and an optional path prefix.
const gatewayHost = "mirror.home.arpa";
function validDomain(value) {
  return typeof value === "string" && value.length <= 253 &&
    /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(value);
}
const aliases = {
  npm: "registry.npmjs.org", node: "nodejs.org/dist", pypi: "pypi.org",
  conda: "repo.anaconda.com", "conda-cloud": "conda.anaconda.org",
  go: "proxy.golang.org", "go-sdk": "go.dev/dl", cargo: "index.crates.io",
  crates: "static.crates.io/crates", rustup: "static.rust-lang.org",
  brew: "formulae.brew.sh/api", bottles: "ghcr.io/v2/homebrew/core",
  maven: "repo.maven.apache.org/maven2", android: "maven.google.com",
  "gradle-plugins": "plugins.gradle.org/m2", gradle: "services.gradle.org/distributions",
  pub: "pub.dev", nuget: "api.nuget.org/v3-flatcontainer", composer: "repo.packagist.org",
  gems: "rubygems.org", cran: "cran.r-project.org", cpan: "cpan.metacpan.org",
  hackage: "hackage.haskell.org", debian: "deb.debian.org/debian",
  "debian-security": "security.debian.org/debian-security",
  ubuntu: "archive.ubuntu.com/ubuntu", "ubuntu-ports": "ports.ubuntu.com/ubuntu-ports",
  alpine: "dl-cdn.alpinelinux.org/alpine", arch: "geo.mirror.pkgbuild.com",
  openwrt: "downloads.openwrt.org", proxmox: "download.proxmox.com",
  docker: "download.docker.com", k8s: "pkgs.k8s.io", nix: "cache.nixos.org",
};

// Go escapes uppercase module-path and version letters as ! followed by a
// lowercase letter. The HTTP client may percent-encode that exclamation mark.
// Validate the complete Go download/lookup path before normalizing just %21.
function escapedGoPath(path) {
  const normalized = path.replace(/%21/g, "!");
  const check = normalized.replace(/%2b/gi, "+").replace(/%7e/gi, "~");
  const match = /^\/([^@]+)\/@(?:latest|v\/(?:list|([^/]+)\.(?:info|mod|zip)))$/.exec(check) ||
    /^\/sumdb\/sum\.golang\.org\/lookup\/([^@]+)@([^/]+)$/.exec(check);
  if (!match || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z][a-z0-9-]*(?:\/(?:[a-z0-9._~-]|![a-z])+)*$/.test(match[1])) return null;
  if (match[2] && !/^(?:[a-z0-9._+~-]|![a-z])+$/.test(match[2])) return null;
  return normalized;
}

function readRequest(request, domain) {
  if (!request || !/^(GET|HEAD)$/.test(request.method) || !request.headers) return null;

  // Parse without the browser URL API. Allow only default ports and a short
  // list of numeric cache/download parameters to cross hosts.
  const parsed = /^(https?):\/\/([a-z0-9.-]+)(?::(\d+))?(\/[^?#\\\s]*)(\?[^#\s]*)?$/i.exec(request.url);
  if (!parsed) return null;
  const [, scheme, authority, port, path, query = ""] = parsed;
  const host = authority.toLowerCase();
  const defaultPort = scheme.toLowerCase() === "https" ? "443" : "80";
  if (port && port !== defaultPort) return null;
  if (query && !query.slice(1).split("&").every(q => /^(?:t|_|cachebust|download|raw)=\d+$/.test(q))) return null;
  if (/\/\/|\/\.{1,2}(?:\/|$)|%(?!40|2b|3a|7e|2f|21)|[\x00-\x1f\x7f]/i.test(path)) return null;
  // %21 is allowed only in the Go authority or its exact LAN mounts.
  if (/%21/.test(path) && host !== "proxy.golang.org" &&
      !(typeof domain === "string" && host === domain.toLowerCase() && /^\/(?:proxy\/)?(?:go|proxy\.golang\.org)\//.test(path))) return null;

  // Copy only headers for cache validation, content negotiation and resume.
  const headers = {};
  for (const field of Object.keys(request.headers)) {
    const value = request.headers[field];
    const key = field.toLowerCase();
    if (key === "host" || key === ":authority") {
      const actual = String(value).toLowerCase();
      if (actual !== host && actual !== host + ":" + defaultPort) return null;
      if (key === "host") headers.Host = host;
    }
    // Homebrew sends this fixed anonymous marker to GHCR. Never forward it.
    if (host === "ghcr.io" && key === "authorization" && value === "Bearer QQ==") continue;
    if (/authorization|cookie|token|api[-_]?key|auth[-_]?key|signature|credential|secret|password|otp|csrf/i.test(key)) return null;
    if (/^(transfer-encoding|expect|upgrade)$/.test(key) || (key === "content-length" && String(value) !== "0")) return null;
    if (/^(accept|accept-encoding|accept-language|cache-control|pragma|user-agent|range|if-range|if-match|if-none-match|if-modified-since|if-unmodified-since)$/.test(key)) {
      headers[field] = value;
    }
  }
  return { host, path, query, headers };
}

function targetFor({ host, path, query, headers }) {
  const route = routes.find(r => r.hosts.includes(host) && r.path.test(path));
  if (!route || (route.name !== "npm" && /%2f/i.test(path))) return null;
  if (/%21/.test(path) || (route.name === "go" && /!/.test(path))) {
    if (route.name !== "go") return null;
    path = escapedGoPath(path);
    if (!path) return null;
  }
  const url = path.replace(route.path, route.target) + query;
  // Surge supplies Host for HTTP/1.1 and synthesizes :authority for HTTP/2.
  // Adding a second Host to an HTTP/2 request makes some mirrors return 400.
  if (headers.Host) headers.Host = url.split("/")[2];
  return { url, headers };
}

function rewrite(request) {
  const input = readRequest(request);
  return (input && targetFor(input)) || {};
}

function gateway(request, domain = gatewayHost) {
  function reply(status, body, extra = {}) {
    const headers = {
      "Cache-Control": "no-store",
      "Content-Type": "text/plain; charset=utf-8",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
      ...extra,
    };
    return { response: { status, headers, body: request.method === "HEAD" ? "" : body } };
  }
  if (!/^(GET|HEAD)$/.test(request.method)) return reply(405, "Read-only\n", { Allow: "GET, HEAD" });
  const input = readRequest(request, domain);
  if (!input || !validDomain(domain) || input.host !== domain.toLowerCase()) {
    return reply(400, "Invalid or authenticated request\n");
  }
  if (input.path === "/") {
    return reply(200, [
      "软件包镜像 · " + input.host, "",
      "302 跳转     /npm/lodash", "直接转发     /proxy/npm/lodash",
      "PyPI 索引    /pypi/simple/requests/", "Go 模块      /go/golang.org/x/mod/@latest",
      "原站路径     /registry.npmjs.org/lodash", "",
      "快捷路径", Object.keys(aliases).map(name => "/" + name + "/").join("  "), "",
    ].join("\n"));
  }
  const match = /^\/(proxy\/)?([a-z0-9.-]+)(\/.*)?$/.exec(input.path);
  if (!match) return reply(404, "Unknown package path\n");
  const [, proxy, name, suffix = "/"] = match;
  const mount = Object.prototype.hasOwnProperty.call(aliases, name) ? aliases[name] : name;
  const [host, ...prefix] = mount.split("/");
  const path = prefix.length ? "/" + prefix.join("/") + suffix : suffix;
  // A read-only Cargo registry needs a download base, but no publishing API.
  if (host === "index.crates.io" && path === "/config.json") {
    return reply(200, JSON.stringify({ dl: crates }), { "Content-Type": "application/json" });
  }
  const target = targetFor({ ...input, host, path: name === "pypi" && path === "/" ? "/simple/" : path });
  if (!target) return reply(404, "Unknown package path\n");
  return proxy ? target : reply(302, "", { Location: target.url });
}

if (typeof $done === "function") {
  $done(typeof $argument === "string" && $argument.startsWith("gateway:")
    ? gateway($request, $argument.slice(8)) : rewrite($request));
} else if (typeof module !== "undefined") {
  module.exports = { routes, rewrite, gateway, gatewayHost, aliases, validDomain };
}
