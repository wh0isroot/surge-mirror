// Build the published module, or print a local variant without touching it.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { parseArgs } = require("node:util");
const { routes, gatewayHost, validDomain } = require("../PackageMirror.js");

const file = "PackageMirror.sgmodule";
const remote = "https://raw.githubusercontent.com/wh0isroot/surge-mirror/main/" + file;
const hosts = [...new Set(routes.flatMap(route => route.hosts))];
const domain = "{{{domain}}}";
const enabled = protocol => "#!REQUIREMENT {{{" + protocol + "}}}==1 ";
const script = ",script-path={{{source}}},engine=jsc";

function embeddedScript() {
  // Start each top-level JS statement with an empty statement. Surge treats
  // these lines as comments. No runtime eval, base64, external JS or minifier.
  const source = fs.readFileSync(path.join(__dirname, "../PackageMirror.js"), "utf8");
  const statements = source.split("\n")
    .filter(line => line.trim() && !line.trimStart().startsWith("//"))
    .join("\n").split(/\n(?=const |function |add\(|if \()/);
  return [
    ";(() => {",
    ...statements.map(text => ";  " + text.split("\n").map(line => line.trim()).join(" ")),
    ";})();",
  ];
}

function build({ hostname = gatewayHost, http = "1", https = "0", local = false } = {}) {
  if (!validDomain(hostname) || hosts.includes(hostname.toLowerCase())) {
    throw new Error("Use a dedicated DNS name without a scheme, port or path.");
  }
  if (![http, https].every(value => ["0", "1"].includes(value))) {
    throw new Error("Use 0 or 1 for --http and --https.");
  }
  // The only metadata line is also a JavaScript hashbang. Keep it first.
  const lines = [
    "#!arguments=domain:" + hostname.toLowerCase() + ",http:" + http + ",https:" + https + ",source:" + (local ? file : remote),
    ";/*",
    "# PackageMirror · 中国大陆软件包镜像",
    "# domain 填内网域名。http 和 https 分别控制原站透明换源，1 开 0 关。HTTPS 需要信任 Surge CA。",
    "# 在线安装请保留 source 默认值。离线放入配置目录后可填 PackageMirror.sgmodule。",
    "# 入口默认返回 302，/proxy/ 前缀直接转发。只处理公开下载。",
    "# Generated from PackageMirror.js by node tools/build.js.",
    "",
    "[General]",
    "always-raw-tcp-hosts = %INSERT% -" + domain + ":80, -" + domain + ":443",
    "force-http-engine-hosts = %APPEND% " + domain,
    "",
    "[MITM]",
    "#!REQUIREMENT {{{https}}}!=1 hostname = %APPEND% " + domain,
    enabled("https") + "hostname = %APPEND% " + domain + ", " + hosts.join(", "),
    "",
    "[Script]",
    "pkg-cn-gateway = type=http-request,pattern=^https?://\\Q" + domain + "\\E(?::[0-9]+)?/" +
      script + ",argument=gateway:" + domain,
  ];

  for (const route of routes) {
    const domains = route.hosts.join("|").replace(/\./g, "\\.");
    const source = route.path.source;
    if (!source.startsWith("^") || !source.endsWith("$") || route.path.flags || source.includes(",")) {
      throw new Error("Expected an anchored Surge-compatible path regex for " + route.name);
    }
    // Non-capturing groups keep the path's backreference numbers intact.
    const uri = source.slice(1, -1).replace(/\\\//g, "/");
    for (const [protocol, port] of [["http", 80], ["https", 443]]) {
      const pattern = "^" + protocol + "://(?:" + domains + ")(?::" + port + ")?" + uri + "(?:\\?.*)?$";
      lines.push(enabled(protocol) + "pkg-cn-" + protocol + "-" + route.name +
        " = type=http-request,pattern=" + pattern + script);
    }
  }
  if (lines.some(line => line.includes("*/"))) throw new Error("Unexpected end of the JS comment");
  lines.push("", "# Embedded JavaScript · see PackageMirror.js for the formatted source", ";*/", ...embeddedScript(), "");
  const output = lines.join("\n");
  new vm.Script(output, { filename: file });
  return output;
}

if (require.main === module) {
  const { values } = parseArgs({ options: {
    check: { type: "boolean" }, local: { type: "boolean" },
    domain: { type: "string" }, http: { type: "string" }, https: { type: "string" },
  } });
  if (values.local) {
    if (values.check) throw new Error("--local writes to stdout and cannot be combined with --check.");
    process.stdout.write(build({ local: true, hostname: values.domain, http: values.http, https: values.https }));
  } else {
    if ([values.domain, values.http, values.https].some(value => value !== undefined)) {
      throw new Error("Custom settings require --local. Redirect stdout to a private file outside the repository.");
    }
    const output = build();
    const destination = path.join(__dirname, "..", file);
    if (values.check) {
      if (fs.readFileSync(destination, "utf8") !== output) throw new Error("Run node tools/build.js to refresh " + file);
    } else {
      fs.writeFileSync(destination, output);
    }
    console.log(file + " · " + routes.length + " rules, " + hosts.length + " hosts, JS included");
  }
}

module.exports = { build, file, remote };
