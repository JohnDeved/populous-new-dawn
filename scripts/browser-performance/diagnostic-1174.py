"""One fixed read-only diagnostic; never emits a normal #1174 check or benchmark result."""
import hashlib, json, os, re, stat, subprocess, sys
from pathlib import Path

REPO = "JohnDeved/populous-new-dawn"
B = "bcd99d2642964e4ffcfac88df492117c2e5ad297"
H = "05598b602b520f8b13da83cef5f68c0b35022d53"
BR, HR = "perf/browser-build-log-spool", "diagnostics/1174-control-05598b6"
TREES = ("8847b5b1f40ac11dd86bc5df3fc8f976dcb6e585", "67a94ec7e0c6ca13ce0a44a87150ddc8ba48270e")
APP = "10b23e61544182e89aac4a92eb4014325f4c8259"

def need(condition, reason):
    if not condition: raise ValueError(reason)

def number(s):
    need(isinstance(s, str) and re.fullmatch(r"[1-9][0-9]{0,8}", s) and s != "1174", "use a distinct real control PR")
    return int(s)

def admit(n, pr):
    need(type(pr.get("number")) is int and pr["number"] == number(n), "PR mismatch")
    need(pr.get("state") == "open" and pr.get("draft") is True and pr.get("merged") is False, "control PR must remain open and draft")
    for role, ref, sha in (("base",BR,B),("head",HR,H)):
        side = pr[role]
        need(side["repo"]["full_name"] == REPO and side["ref"] == ref and side["sha"] == sha, "unexpected repository, branch or commit")
    return {"subjectPR":1174,"diagnosticPR":pr["number"],"diagnosticBase":B,"diagnosticHead":H}

def trees():
    for path, sha, tree in zip(("harness","candidate"),(B,H),TREES):
        out=subprocess.check_output(["git","-C",path,"rev-parse","HEAD","HEAD^{tree}","HEAD:app"], text=True).splitlines()
        need(out == [sha,tree,APP],"unreviewed checkout")
        need(not subprocess.check_output(["git","-C",path,"status","--porcelain","--untracked-files=no"]), "changed tracked files")

def receipt(env):
    shard = env["BENCHMARK_SHARD"]
    need(shard in ("world","recovery"),"shard")
    p=Path("harness/outputs/browser-performance")/shard
    report,raw=(json.loads((p/name).read_text()) for name in ("report.json","receipt.json"))
    expected={"repository":REPO, "prNumber":number(env["PR_NUMBER"]), "headSha":H,"baseSha":B,"harnessSha":B,
              "runId":int(env["GITHUB_RUN_ID"]),"runAttempt":int(env["GITHUB_RUN_ATTEMPT"])}
    need(report["identity"] == expected == raw["identity"] and report["status"]=="complete" and "failure" not in raw,"identity/incomplete")
    need(report["shard"]==shard and [x["side"] for x in report["runs"]]==["base","head","head","base","base","head"],"shard/order")
    need(all(x["status"]=="complete" for x in report["runs"]),"partial session")
    need([x["side"] for x in raw["builds"]]==["base","head"],"missing builds")
    launcher=raw["browser"]
    need(launcher["browserPath"]=="/opt/google/chrome/chrome" and launcher["browserVersion"]=="Google Chrome 155.0.8059.84"
         and launcher["pin"]["packageSha256"]=="8fbd2ae69cdf7ee98b7513c3396a7b5e06f974f8625fdd590df3091dd0c3e9de","incorrect launcher")
    need(len(raw["sessions"])==6 and all(q.get("browserVersion")=="155.0.8059.84" and "failure" not in q and not q.get("timedOut") for q in raw["sessions"]),"missing launches")
    logs={}
    for b in raw["builds"]:
        need(b["code"]==0 and b["signal"] is None and b["timedOut"] is False and b["cappedLog"] is False and not b.get("incompleteLog"),"incomplete log")
        log=p/("build-"+b["side"]+".log"); st=log.lstat()
        need(stat.S_ISREG(st.st_mode) and stat.S_IMODE(st.st_mode)==0o600 and 0<st.st_size<=8*1024*1024,"capture scope")
        logs[b["side"]]={"bytes":st.st_size,"sha256":hashlib.sha256(log.read_bytes()).hexdigest()}
    # Keep stock reports and original classifications unchanged. Only our envelope names the result.
    return {"result":"candidate-v2-build-capture-observed","diagnosticPR":expected["prNumber"],"subjectPR":1174,"shard":shard,
            "logs":logs,"usesCohortResultsForClaim":False,"qualifiesOriginalPR":False,"measuresPerformance":False}

if __name__=="__main__":
    mode=sys.argv[1]
    if mode=="number": number(os.environ["PR_NUMBER"])
    elif mode=="meta": print(json.dumps(admit(os.environ["PR_NUMBER"],json.load(sys.stdin))))
    elif mode=="trees": trees()
    elif mode=="receipt": print(json.dumps(receipt(os.environ)))
    else: raise ValueError("unknown mode")
