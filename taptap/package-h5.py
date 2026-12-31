#!/usr/bin/env python3
"""在 Mac 游戏项目根目录运行。只读取源文件，打包已构建的 H5 静态目录。"""
import argparse
from datetime import datetime, timezone
import hashlib
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import posixpath
import re
import subprocess
import sys
from tempfile import TemporaryDirectory
from urllib.parse import unquote, urlsplit
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path.cwd().resolve()
BRIDGE = Path(__file__).resolve().with_name("taptap-bridge.js")
FOLDER = "zhenxiang"
SKIP = {"node_modules", "__MACOSX", "coverage", "tests", "test", "docs"}
TEXT = {".html", ".htm", ".js", ".mjs", ".css", ".json", ".webmanifest", ".svg", ".xml", ".txt"}
STATIC = TEXT | set((".wasm .data .bin .atlas .png .jpg .jpeg .gif .avif .webp .ktx .ktx2 "
                     ".ico .mp3 .mp4 .m4a .ogg .wav .webm .aac .flac .ttf .otf .woff .woff2").split())
BLOCK = re.compile(r"<!--\s*XHS_ONLY_BEGIN\s*-->.*?<!--\s*XHS_ONLY_END\s*-->"
                   r"|/\*\s*XHS_ONLY_BEGIN\s*\*/.*?/\*\s*XHS_ONLY_END\s*\*/", re.S)
SUSPECT = re.compile(r"小红书|赞赏|打赏|xiaohongshu|xhslink|xhs[._:/-]|(?:^|[^a-z])xhs(?:[^a-z]|$)"
                     r"|xhs(?:sdk|pay|reward|donate|tip)|showRewardButton|createRewardButton", re.I)
DIRECT = re.compile(r"\b(?:TapSDK|TapTapSDK|TapTap|TapLogin|TapCloudSave)\s*[\[(.]")
CSS_URL = re.compile(r"""(?:url\(\s*|@import\s+)['"]?([^'"\s)]+)""", re.I)


def check(ok, message):
    if not ok:
        raise ValueError(message)


def git(*args):
    return subprocess.check_output(["git", *args], text=True).rstrip("\n")


def clean_head():
    dirty = git("status", "--porcelain", "--untracked-files=no")
    check(not dirty, "有已跟踪文件改动，请先核对主线和构建结果。\n" + dirty)
    return git("rev-parse", "HEAD")


def baseline(args):
    check(Path(git("rev-parse", "--show-toplevel")).resolve() == ROOT, "请在游戏 Git 根目录执行")
    head = clean_head()
    extra = git("ls-files", "--others", "--exclude-standard", "--", ".", ":(exclude)taptap/**")
    check(not extra, "存在未跟踪文件，先确认已纳入主线或通过 .gitignore 排除。\n" + extra[:800])
    if args.baseline:
        check(re.fullmatch(r"[a-fA-F0-9]{40,64}", args.baseline), "请提供已核实的完整提交号")
        latest = args.baseline.lower()
        source = "人工确认主线 SHA（未联网）"
    else:
        git("check-ref-format", "--branch", args.branch)
        ref = "refs/heads/" + args.branch
        latest = git("ls-remote", "--exit-code", "origin", ref).split()[0]
        source = "origin/" + args.branch
    check(head == latest, f"本地 HEAD {head} 与 {source} {latest} 不一致，先同步主线并重建")
    return head, source


def collect(web):
    check(web.is_dir() and (web / "index.html").is_file(), "静态目录根部须有小写 index.html")
    check(web == ROOT or ROOT in web.parents, "静态目录应位于当前项目内")
    tracked = set(git("ls-files", "-z").split("\0")) if web == ROOT else None
    files = {}
    for base, dirs, names in os.walk(web, onerror=raise_walk_error):
        dirs[:] = [d for d in dirs if not d.startswith(".") and d not in SKIP
                   and not (Path(base) == ROOT and d == "taptap")]
        for d in dirs:
            check(not (Path(base) / d).is_symlink(), "不接受目录软链接 " + d)
        for filename in names:
            path = Path(base) / filename
            rel = path.relative_to(web).as_posix()
            if filename.startswith(".") or filename in {"package.json", "package-lock.json"}:
                continue
            if tracked is not None and rel not in tracked:
                continue
            if path.suffix.lower() not in STATIC or filename.endswith(".config.js"):
                continue
            check(path.is_file() and not path.is_symlink() and "\\" not in rel, "异常路径 " + rel)
            check(not SUSPECT.search(rel), "疑似小红书资源，请从发行目录移除 " + rel)
            files[rel] = path
    check("index.html" in files, "入口须精确命名为 index.html，根目录模式下还须纳入 Git")
    check(BRIDGE.name not in files, "脚本将注入桥接文件，请移除重复的 " + BRIDGE.name)
    return files


def raise_walk_error(exc):
    raise exc


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.refs = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "base":
            check(attrs.get("href", "./") in (".", "./"), "请将 base href 改为 ./ 后重建")
        if tag == "link" and attrs.get("rel", "").lower() in (
                "stylesheet", "icon", "manifest", "preload", "modulepreload"):
            self.refs.append(attrs.get("href"))
        if tag in ("script", "img", "audio", "video", "source", "iframe", "embed"):
            self.refs.append(attrs.get("src"))
        if tag == "video":
            self.refs.append(attrs.get("poster"))


def validate_refs(name, body, files):
    refs = []
    if name.endswith((".html", ".htm")):
        parser = Links()
        parser.feed(body)
        parser.close()
        refs.extend(parser.refs)
    if name.endswith(".css"):
        refs.extend(CSS_URL.findall(re.sub(r"/\*.*?\*/", "", body, flags=re.S)))
    for ref in refs:
        if not ref or ref.startswith(("#", "data:", "blob:")):
            continue
        url = urlsplit(ref)
        path = unquote(url.path)
        check(not (url.scheme or url.netloc or path.startswith("/") or "\\" in path),
              f"{name} 请改用包内相对资源 {ref[:140]}")
        resolved = posixpath.normpath(posixpath.join(posixpath.dirname(name), path))
        check(resolved in files, f"{name} 引用缺失或路径大小写不符 {ref[:140]}")


def inject(html):
    check(html.strip(), "index.html 为空")
    check(BRIDGE.name not in html, "入口已手动加载桥接，请去除重复引用")
    head = re.search(r"<head\b[^>]*>", html, re.I)
    if not head:
        start = re.match(r"\s*(?:<!doctype[^>]*>\s*)?(?:<html\b[^>]*>)?", html, re.I).end()
        html = html[:start] + "<head></head>" + html[start:]
        head = re.search("<head>", html, re.I)
    check(not re.search(r"<script\b", html[:head.start()], re.I), "游戏脚本须放在 head 开始标签之后")
    meta = "" if re.search(r"""<meta\b[^>]*\bname\s*=\s*['"]?viewport\b""", html, re.I) else (
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">')
    charset = "" if re.search(r"<meta\b[^>]*charset\s*=", html, re.I) else '<meta charset="utf-8">'
    addition = charset + meta + """
<meta name="screen-orientation" content="portrait">
<style id="zx-portrait">
@media (orientation:landscape) and (pointer:coarse) {
  body::after { content:"请竖屏游玩"; position:fixed; inset:0; display:grid;
    place-items:center; z-index:2147483647; background:#102338; color:#ffe7ac;
    font:600 22px sans-serif; pointer-events:auto; }
}
</style>
<script src="./taptap-bridge.js"></script>
"""
    return html[:head.end()] + addition + html[head.end():]


def prepare(name, body, files, report):
    markers = body.count("XHS_ONLY_")
    body, count = BLOCK.subn("", body)
    if count:
        report["移除专属块"][name] = count
    check(markers == 2 * count and "XHS_ONLY_" not in body, name + " 的 XHS_ONLY 标记残缺或嵌套")
    for pattern, hint in [(SUSPECT, "疑似赞赏或小红书残留"), (DIRECT, "疑似直接调用 SDK，请在适配器中隔离")]:
        match = pattern.search(body)
        if match:
            line = body.count("\n", 0, match.start()) + 1
            raise ValueError(f"{name} 第 {line} 行{hint}（{match.group().strip()}）")
    if re.search(r"""(?:orientation["']?\s*[:=]\s*["']landscape|screen\.orientation\.lock\(\s*["']landscape|screen-orientation["'][^>]*landscape)""", body, re.I):
        raise ValueError(name + " 存在横屏配置")
    if name == "index.html":
        body = inject(body)
    validate_refs(name, body, files)
    if re.search(r"https?://|(?:fetch|WebSocket|XMLHttpRequest)\s*\(", body, re.I):
        report["需人工核查网络引用"].append(name)
    if "ZXTap" in body:
        report["含ZXTap字样"].append(name)
    if "Content-Security-Policy" in body:
        report["需核查CSP"].append(name)
    return body.encode("utf-8")


def package(args):
    head, source = baseline(args)
    print(f"基线 {source} = {head}", flush=True)
    if args.build:
        subprocess.run(args.build, check=True)
        check(clean_head() == head, "构建中 HEAD 发生变化")
    web = Path(args.web).resolve()
    files = collect(web)
    files[BRIDGE.name] = BRIDGE
    now = datetime.now(timezone.utc)
    report = {
        "app": 1244605, "UTC": now.isoformat(), "基线来源": source, "HEAD": head,
        "静态目录": str(web.relative_to(ROOT)), "执行构建": bool(args.build),
        "移除专属块": {}, "需人工核查网络引用": [], "含ZXTap字样": [], "需核查CSP": [],
        "待实机": ["竖屏及触控", "赞赏入口移除", "SDK 缺失、拒绝与超时", "离线冷启动、结算、读档"]
    }
    out = ROOT / "taptap" / "out"
    check(web == ROOT or (web != out and web not in out.parents and out not in web.parents),
          "静态目录和 taptap/out 不可重叠")
    out.mkdir(parents=True, exist_ok=True)
    stem = "zhenxiang-" + head[:12] + now.strftime("-%Y%m%dT%H%M%S%fZ")
    target = out / (stem + ".zip")
    with TemporaryDirectory(dir=out) as tmp:
        archive = Path(tmp) / target.name
        with ZipFile(archive, "w", ZIP_DEFLATED, compresslevel=9) as z:
            for name, path in sorted(files.items()):
                entry = FOLDER + "/" + name
                if path != BRIDGE and path.suffix.lower() in TEXT:
                    z.writestr(entry, prepare(name, path.read_bytes().decode("utf-8-sig"), files, report))
                else:
                    z.write(path, entry)
        with ZipFile(archive) as z:
            check(z.testzip() is None, "CRC 校验失败")
            check({n.split("/")[0] for n in z.namelist()} == {FOLDER}, "ZIP 顶层有多余项目")
            check(FOLDER + "/index.html" in z.namelist(), "ZIP 入口缺失")
            sizes = {i.filename: i.file_size for i in z.infolist()}
            report.update({"ZIP": target.name, "ZIP字节": archive.stat().st_size,
                           "解压字节": sum(sizes.values()), "文件数": len(sizes), "文件字节": sizes})
        digest = hashlib.sha256()
        with archive.open("rb") as data:
            for block in iter(lambda: data.read(1024 * 1024), b""):
                digest.update(block)
        report["SHA256"] = digest.hexdigest()
        check(clean_head() == head, "打包期间基线发生变化")
        target.with_suffix(".json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n",
                                               encoding="utf-8")
        archive.rename(target)
    print(target.relative_to(ROOT))
    print("ZIP {ZIP字节} B，解压 {解压字节} B，共 {文件数} 个文件，CRC 通过".format(**report))
    if not report["含ZXTap字样"]:
        print("未检出 ZXTap 调用，请确认已使用项目自身的降级逻辑或接入桥接")
    print("详见同名 JSON。仍需按清单实机验收，不会自动上传。")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--web", default="dist", help="构建后的目录，默认 dist，纯静态仓库可用 .")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--branch", default="main", help="origin 主线分支名，默认 main")
    mode.add_argument("--baseline", help="无网络时使用已独立确认的完整主线提交号")
    parser.add_argument("--build", nargs=argparse.REMAINDER, help="置于末尾，后接项目的构建命令")
    try:
        package(parser.parse_args())
    except (OSError, ValueError, subprocess.CalledProcessError) as exc:
        sys.exit("打包中止，请核对输入和基线。\n" + str(exc))
