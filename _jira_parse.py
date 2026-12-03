import json, re
from collections import defaultdict, Counter
from datetime import datetime, timedelta

path = r"C:\Users\user\.cursor\projects\c-Studies-KPO\agent-tools\2f86c2a4-0c6b-4593-8292-28c34f07777d.txt"
# The MCP output may not be pure JSON - try to find JSON
text = open(path, encoding="utf-8", errors="replace").read()
# try load as json directly
try:
    data = json.loads(text)
except Exception:
    # maybe wrapped
    m = re.search(r"\{[\s\S]*\}", text)
    data = json.loads(m.group(0))

issues = data.get("issues") or data
print("count", len(issues))

def secs_to_h(s):
    if s is None: return 0.0
    return round(s/3600, 2)

rows = []
for i in issues:
    f = i.get("fields") or i
    # MCP may flatten
    key = i.get("key")
    summary = f.get("summary") if isinstance(f, dict) else i.get("summary")
    if summary is None:
        summary = i.get("summary")
    status = f.get("status")
    if isinstance(status, dict):
        status = status.get("name") or (status.get("category") if isinstance(status.get("category"), str) else status.get("category",{}).get("name"))
    else:
        status = i.get("status",{})
        if isinstance(status, dict):
            status = status.get("name")
    itype = f.get("issuetype") or i.get("issue_type") or {}
    if isinstance(itype, dict):
        itype = itype.get("name")
    created = f.get("created") or i.get("created")
    resolved = f.get("resolutiondate") or i.get("resolutiondate")
    toe = f.get("timeoriginalestimate")
    ts = f.get("timespent")
    # from flattened MCP result maybe different
    if toe is None and "timetracking" in (f or {}):
        tt = f["timetracking"]
        toe = tt.get("originalEstimateSeconds")
        ts = tt.get("timeSpentSeconds") if ts is None else ts
    parent = None
    p = f.get("parent") if isinstance(f, dict) else None
    if isinstance(p, dict):
        parent = p.get("key")
    rows.append({
        "key": key,
        "summary": summary,
        "type": itype,
        "status": status,
        "created": created,
        "resolved": resolved,
        "estimate_h": secs_to_h(toe),
        "spent_h": secs_to_h(ts),
        "parent": parent,
    })

# Print table
print("KEY\tTYPE\tSTATUS\tEST_H\tSPENT_H\tCREATED\tRESOLVED\tSUMMARY")
for r in rows:
    c = (r["created"] or "")[:10]
    res = (r["resolved"] or "")[:10]
    print(f"{r['key']}\t{r['type']}\t{r['status']}\t{r['estimate_h']}\t{r['spent_h']}\t{c}\t{res}\t{r['summary']}")

print("\n=== TYPE COUNTS ===")
print(Counter(r["type"] for r in rows))
print("=== STATUS ===")
print(Counter(r["status"] for r in rows))

tasks = [r for r in rows if r["type"] != "Эпик"]
print("tasks_non_epic", len(tasks))
print("sum_estimate_h", round(sum(r["estimate_h"] for r in tasks),2))
print("sum_spent_h", round(sum(r["spent_h"] for r in tasks),2))

# burndown by week using resolutiondate
print("\n=== CLOSED BY WEEK ===")
by_week = defaultdict(int)
for r in tasks:
    if r["resolved"]:
        dt = datetime.fromisoformat(r["resolved"].replace("Z","+00:00") if "Z" in r["resolved"] else r["resolved"])
        monday = (dt.date() - timedelta(days=dt.weekday())).isoformat()
        by_week[monday] += 1
    else:
        # try changelog for Done transition - skip for now
        print("UNRESOLVED", r["key"], r["status"])
for w in sorted(by_week):
    print(w, by_week[w])

# Also try parse changelog for when moved to Done if resolutiondate missing
