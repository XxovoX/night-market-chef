"""仅在临时副本编译 TapTap 渠道，仍使用主线 build.mjs 和共用战斗引擎。"""
import base64
import json
import re
import shutil
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory


def replace(text, pattern, replacement=""):
    updated, count = re.subn(pattern, lambda _: replacement, text, flags=re.S)
    if count != 1:
        raise ValueError("主线结构已变，请核对渠道适配范围 " + pattern)
    return updated


with TemporaryDirectory(dir="taptap") as tmp:
    root = Path(tmp)
    for folder in ("assets", "web"):
        shutil.copytree(folder, root / folder)
    for source in ("build.mjs", "chengdu-art.mjs"):
        shutil.copy(source, root)
    web = Path("web.ts").read_text()
    # 只删除赞赏探测函数及入口，保留相邻的营业面板和菜单刷新逻辑。
    web = replace(web, r"(?m)^  function syncXhsRewardEntry\(\) \{.*?^  \}\n")
    web = replace(web, r"    // 小红书容器展示官方分享与赞赏入口[^\n]*\n    \$\('btn-share-app'\)[^\n]*\n    syncXhsRewardEntry\(\);\n")
    web = replace(web, r"(?m)^ +syncXhsRewardEntry\(\);\n")
    web = replace(web, r"platform\.isXhsMiniTool\(\) \|\| ")
    web = replace(web, r"const onXhs = .*? : isTouch", """const isTouch = inputMode === 'touch';
    $('receipt-preview-tip').textContent = isTouch""")
    web = replace(web, r"    // 小红书容器：用官方分享.*?\n    \$\('receipt-share-actions'\).*?;")
    web = replace(web, r"    \$\('receipt-preview-actions'\)\.classList.*?;")
    web = replace(web, r"    // 小红书小工具：优先展示.*?\n    renderLocalRank", "    renderLocalRank")
    web = replace(web, r"  // 小红书官方能力.*?triggerXhsReward;\n  .*?triggerXhsReward;")
    web = re.sub(r"(?m)^ *(?:void )?platform\.xhs.*?; *$", "", web)
    web = replace(web, "  window.addEventListener\\('blur', autoPauseIfPlaying\\);", """  window.addEventListener('blur', autoPauseIfPlaying);
  const landscape = matchMedia('(orientation:landscape) and (pointer:coarse)');
  window.addEventListener('resize', () => { if (landscape.matches) autoPauseIfPlaying(); });""")
    web = web.replace('回头客加赏', '收摊奖励')
    (root / "web.ts").write_text(web)
    p = root / "web/modals.ts"
    shell = replace(p.read_text(), r' *<div class="receipt-share-actions hidden".*?</div>')
    shell = re.sub(r'(?m)^ *<button [^\n]*id="btn-(?:reward-menu|reward-receipt|share-app)"[^\n]*\n', '', shell)
    p.write_text(shell.replace('回头客加赏', '收摊奖励'))
    p = root / "web/styles.ts"
    p.write_text(re.sub(r'(?m)^(?:\.btn-tip|\.receipt-share-actions|/\* 小红书).*$', '', p.read_text()))
    p = root / "web/meta.ts"
    p.write_text(p.read_text().replace('回头客打赏', '回头客红包'))
    p = root / "assets/scripts/updates.ts"
    log = replace(p.read_text(), "  const xhsReward = .*?  const latest", "  const latest")
    # 沿用当前共用更新列表，后续新版本自动保留。
    log = replace(log, r"  const previous = .*?\n    : \[", "  return [")
    log = replace(log, r", previous\[edition\]\];", "];")
    p.write_text(log)
    p = root / "assets/scripts/platform.ts"
    code = replace(p.read_text(), r"/\*\* 小红书.*?const RANK_STORAGE_KEY", "const RANK_STORAGE_KEY")
    code = replace(code, "const XHS_RANK_BOARD.*?declare const __WX_ADS__", "declare const __WX_ADS__")
    code = replace(code, r"  /\*\* 是否运行在小红书.*?  rewardMode", "  rewardMode")
    code = replace(code, "return xhsCapsuleInsets;", "return {top: 0, right: 0};")
    code = replace(code, "    // 小红书容器：向平台排行榜.*?  loadLocalRank", "  },\n\n  loadLocalRank")
    code = replace(code, r"  /\*\*\s*\* 读取小红书.*?  haptic\(", "  haptic(")
    code = replace(code, r"  /\*\* 是否具备官方分享能力.*", "};\n")
    code = replace(code, r"getMiniHost\(\) \|\| getXhsMiniTool\(\)", """{
      vibrateShort({ type }: { type: string }) {
        navigator.vibrate?.(type === 'heavy' ? 32 : type === 'medium' ? 20 : 10);
      }
    }""")
    p.write_text(code)
    subprocess.run(["node", "../check-settlement.mjs"], cwd=root, check=True)
    (root / "tsconfig.json").write_text(json.dumps({"extends":"../../tsconfig.json",
        "include":["web.ts","web/**/*.ts","assets/scripts/**/*.ts"],"exclude":["assets/scripts/NightMarket.ts"]}))
    subprocess.run(["npx", "--no-install", "tsc", "--noEmit"], cwd=root, check=True)
    subprocess.run(["node", "build.mjs"], cwd=root, check=True)
    bundle = (root / "dist/app.js").read_text()
    # 只从检查副本剔除与源文件完全相同的音频串，避免把音频数据误判为渠道调用。
    for audio in (root / "assets/resources/audio").glob("*.m4a"):
        sample = '"' + base64.b64encode(audio.read_bytes()).decode("ascii") + '"'
        if sample not in bundle:
            raise ValueError("离线音频缺失 " + audio.name)
        bundle = bundle.replace(sample, '""')
    clear = re.sub(r'\\u([a-fA-F0-9]{4})', lambda m: chr(int(m[1], 16)), bundle)
    hit = re.search(r"xhs|小红书|rewardAuthor|btn-reward-(menu|receipt)|请摊主加个餐|打赏|赞赏|发笔记|btn-tip|https?://", clear, re.I)
    if hit:
        raise ValueError("请核对渠道残留 " + hit[0])
    target = Path("taptap/h5-dist")
    if target.exists():
        raise ValueError("请使用新的干净主线副本出包，避免覆盖上次构建。")
    (root / "dist/night-market-chef-web-mobile.zip").unlink(missing_ok=True)
    (root / "dist").rename(target)
