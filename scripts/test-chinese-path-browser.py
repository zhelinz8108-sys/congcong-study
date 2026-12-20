"""Optional local integration test after the production build. See docs/chinese-path/PROGRESS.md."""

from pathlib import Path
from playwright.sync_api import sync_playwright
import os, uuid, subprocess, time, urllib.request, socket, re
import tempfile

here = Path(__file__).resolve().parent
scratch = Path(tempfile.mkdtemp(prefix="chinese-path-"))
print("Local QA output", scratch)

env = dict(
    os.environ,
    NODE_ENV="production",
    NEXT_TELEMETRY_DISABLED="1",
    DATABASE_URL="postgresql://127.0.0.1:1/fixture",
    FAMILY_ACCESS_PASSWORD=uuid.uuid4().hex,
    FAMILY_ACCESS_SECRET=uuid.uuid4().hex,
    ALLOW_LOCAL_DATA_FALLBACK="false",
    STORAGE_ROOT=str(scratch / "storage"),
    HOLIDAY_MATH_700_KEY=uuid.uuid4().hex + uuid.uuid4().hex,
)
with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
base = f"http://127.0.0.1:{port}"
review = base + "/chinese"
server = subprocess.Popen(
    [
        "node",
        "--require",
        str(here / "chinese-path-fixture.cjs"),
        "node_modules/next/dist/bin/next",
        "start",
        "-H",
        "127.0.0.1",
        "-p",
        str(port),
    ],
    cwd=here.parent / "study-plan",
    env=env,
    stdout=open(scratch / "han-qa.log", "w"),
    stderr=subprocess.STDOUT,
)
try:
    for i in range(120):
        try:
            if urllib.request.urlopen(base + "/api/version", timeout=1).status == 200:
                break
        except Exception:
            time.sleep(0.1)
    with sync_playwright() as p:
        b = p.chromium.launch(
            executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium"), headless=True
        )
        errors = []
        for w, h in [(390, 850), (1280, 980), (320, 740), (768, 900)]:
            ctx = b.new_context(
                locale="zh-CN",
                viewport={"width": w, "height": h},
                has_touch=w < 800,
                device_scale_factor=1,
            )
            if w == 390:
                for url in ["/chinese", "/subjects/testchinese/chinese"]:
                    r = ctx.request.get(base + url)
                    assert r.ok and "data-chinese-path" not in r.text(), r.status
                assert not ctx.request.get(base + "/api/chinese/path").ok
            login = ctx.request.post(
                base + "/api/access/login",
                data={"password": env["FAMILY_ACCESS_PASSWORD"]},
            )
            assert login.ok
            page = ctx.new_page()
            page.set_default_timeout(9000)

            def route(r):
                if not r.request.url.startswith(base):
                    return r.abort()
                if r.request.method == "GET":
                    return r.continue_()
                return r.fulfill(
                    response=r.fetch(
                        headers={
                            **r.request.headers,
                            "origin": "https://congcong-study.cn",
                            "sec-fetch-site": "same-origin",
                        }
                    )
                )

            page.route("**/*", route)
            page.on("pageerror", lambda e: errors.append(str(e)[:180]))
            page.on(
                "response",
                lambda res: print(res.status, res.url) if res.status >= 400 else None,
            )
            res = page.goto(review, wait_until="load")
            assert res.ok and "data-chinese-path" in res.text(), res.status
            page.locator("#lesson").wait_for()

            def check(label):
                page.wait_for_timeout(110)
                print(w, label, flush=True)
                page.screenshot(
                    path=str(scratch / ("han-" + str(w) + "-" + label + ".png"))
                )
                assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
                assert not errors, errors

            def btn(s):
                page.get_by_role("button", name=s, exact=True).first.click()

            def text(s):
                page.get_by_text(s, exact=False).filter(visible=True).first.wait_for()

            def saved():
                page.get_by_text("✓ 已保存", exact=False).first.wait_for()

            check("start")
            if w == 390:
                btn("先做起点诊断 →")
                for i in range(12):
                    page.locator("#lesson button").first.click()
                    btn("提交选择")
                    saved()
                    btn("下一题" if i != 11 else "看分领域建议")
                check("probes")
                btn("今日学习")
                page.locator("#lesson button").first.click()
                btn("提交并看讲解")
                saved()
                page.get_by_text("写订正或一句学习小结").click()
                page.get_by_label("订正内容").fill("应保留雨天改去门厅的条件。")
                btn("保存订正")
                text("我的订正与小结")
                btn("下一步 →")
                page.get_by_placeholder("写字词、读音或补全句子").fill("jí")
                page.locator("#lesson textarea").first.fill("周六九点下雨去学校门厅。")
                page.locator("#lesson input[type=checkbox]").first.check()
                btn("提交并看讲解")
                saved()
                text("回忆准确")
                btn("下一步 →")
                page.locator("#lesson button").first.click()
                page.get_by_text("需要提示", exact=False).first.click()
                page.locator("#lesson textarea").first.fill("四班周四三点去花房。")
                btn("提交并看讲解")
                saved()
                check("transfer")
                btn("下一步 →")
                for i, s in enumerate(["初稿", "修改稿", "定稿"]):
                    page.locator("#lesson textarea").first.fill(
                        "周六在一楼集合。\n"
                        + ["非常开心。", "雨天在门口等。", "若下雨，改在门厅等。"][i]
                    )
                    page.get_by_placeholder("哪一句变了？为什么？").fill("改清地点")
                    page.get_by_text("分项自评 · 可选 14 项", exact=False).click()
                    page.locator("#lesson details[open] select").first.select_option(
                        "1"
                    )
                    for e in page.locator("#lesson input[type=checkbox]").all():
                        e.check()
                    btn("保存" + s + "并看建议")
                    saved()
                    text("第 2 段")
                    text("审题 · 想再改一改")
                    if i < 2:
                        btn("接着写" + ["修改稿", "定稿"][i])
                check("draft")
                btn("下一步 →")
                btn("开始计时")
                page.locator("#lesson textarea").first.fill("应把下雨的例外写完整。")
                btn("提交并看讲解")
                saved()
                btn("复习与报告")
                text("5 / 90 课")
                check("report")
                btn("写作档案")
                page.locator("section details").first.locator("summary").first.click()
                text("若下雨，改在门厅等。")
                check("archive")
                btn("今日学习")
                page.get_by_label("学期", exact=True).select_option("9")
                page.get_by_label("教学周").select_option("179")
                page.wait_for_timeout(300)
                page.reload()
                text("写给未来读者")
                assert page.get_by_label("教学周").input_value() == "179"
                page.get_by_role("button", name=re.compile("限时验收")).first.click()
                btn("开始计时")
                text("毕业展拟用")
                check("last")
                btn("阅读与整书")
                text("儒林外史")
                btn("写一页阅读笔记")
                page.locator("#lesson textarea").first.fill(
                    "开篇比较不同人物的读书经历，第十页。"
                )
                btn("提交并看讲解")
                saved()
                api = base + "/api/chinese/path"
                record = ctx.request.get(api).json()
                assert len(record["log"]) == 21, len(record["log"])
                assert record["log"]["0-3-2"]["answer"]["ratings"][0] == 1
                first = record["log"]["0-0-0"]["answer"]
                reply = ctx.request.post(
                    api,
                    data={
                        "profile": record["profile"],
                        "answer": {**first, "choice": 1 - first["choice"]},
                    },
                )
                assert (
                    reply.json()["entry"]["answer"] == first
                    and reply.json()["entry"]["replayed"]
                )
                assert (
                    ctx.request.post(
                        api, data={"profile": "wrong", "answer": first}
                    ).status
                    == 409
                )
                assert (
                    ctx.request.post(
                        api,
                        headers={"Origin": "https://example.org"},
                        data={"profile": record["profile"], "answer": first},
                    ).status
                    == 403
                )
                btn("五年路径")
                btn("中考综合练习 · 原创一卷 →")
                page.get_by_role("button", name=re.compile("1.*积累与表达")).click()
                for title in ["校刊征稿", "溪亭", "末班渡船", "模拟观察", "旧渡船"]:
                    btn("开始计时")
                    text(title)
                    page.locator("#lesson textarea").first.fill(
                        "我先检查题目中的要求，接下来逐一记录依据。"
                    )
                    btn("提交并看讲解")
                    saved()
                    btn("下一步 →")
                check("mock")
                assert len(ctx.request.get(api).json()["log"]) == 26
                assert (
                    ctx.request.post(
                        api,
                        data={
                            "profile": record["profile"],
                            "answer": {
                                **first,
                                "day": 3,
                                "attempt": 2,
                                "week": 3,
                                "text": "换了一句。",
                                "note": "测试",
                            },
                        },
                    ).status
                    == 409
                )
                page.get_by_label("学期", exact=True).select_option("0")
                page.wait_for_timeout(300)
            for tab in ["五年路径", "技能树", "阅读与整书", "写作档案", "复习与报告"]:
                btn(tab)
                check(tab)
            ctx.close()
        b.close()
finally:
    server.terminate()
    server.wait(timeout=15)
