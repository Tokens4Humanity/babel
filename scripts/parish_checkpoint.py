"""Preserve online work when adding a newly captured source to the offline edition.
The baseline is the snapshot in use before the online job started. Only advances
from that baseline are overlaid, so old duplicates do not reappear after a repair.
"""


def combine(capture, baseline, current):
    if current["checkedAt"] < baseline["checkedAt"]:
        raise ValueError("Current release predates baseline")
    if current["checkedAt"] > capture["checkedAt"]:
        raise ValueError("Recapture after the latest online release")
    for key in ("latestBatch", "nextItaly", "pageChecks"):
        if key in current:
            capture[key] = current[key]
    units = {u["id"]: u for u in current["units"]}
    if set(units) != {u["id"] for u in capture["units"]}:
        raise ValueError("Jurisdiction index changed")
    for u in capture["units"]:
        live = units[u["id"]]
        if live.get("attempted"):
            u.update(live)
    urls = {url: n for n, url in enumerate(capture["urls"])}
    entries = {r[1]: r for r in capture["rows"]}
    observed = {
        (r[0], capture["urls"][r[4]])
        for r in entries.values()
        if r[7] not in ("review", "detail")
    }

    def exact(d, r):
        return (
            r[:4]
            + [d["urls"][r[4]]]
            + r[5:8]
            + ([d["urls"][r[8]]] if len(r) > 8 else [])
        )

    older = {r[1]: exact(baseline, r) for r in baseline["rows"]}
    for row in current["rows"]:
        r = row.copy()
        url = current["urls"][r[4]]
        key = r[1]
        if older.get(key) == exact(current, r):
            continue
        old = entries.get(key)
        if old:
            if old[5] and not r[5]:
                continue
            if old[7] not in ("detail", "review", "it") and old[5]:
                continue
            if r[6] < old[6]:
                continue
        elif (r[0], url) in observed and r[7] in ("detail", "review"):
            continue
        r[4] = urls.setdefault(url, len(urls))
        if len(r) > 8:
            r[8] = urls.setdefault(current["urls"][r[8]], len(urls))
        entries[key] = r
    capture["urls"] = list(urls)
    capture["rows"] = list(entries.values())

    def failure(d):
        return {(r["see"], r["url"]): r for r in d["failures"]}

    errors = failure(capture)
    old = failure(baseline)
    live = failure(current)
    for key in old.keys() - live.keys():
        errors.pop(key, None)
    for key, r in live.items():
        if key not in old or key in errors:
            errors[key] = r
    recovered = {(r[0], capture["urls"][r[4]]) for r in entries.values() if r[5]}
    capture["failures"] = [r for k, r in errors.items() if k not in recovered]
    return capture
