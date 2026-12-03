#!/usr/bin/env python3
"""마지막 커튼콜 case.json 검증기.

사용법:
    python3 tools/check_case.py            # data/case.json 검사
    python3 tools/check_case.py 다른.json  # 다른 파일 검사

검사하는 것:
  1. 참조 무결성: 없는 ID를 가리키는 곳이 없는가
  2. 생산자 유일성: 같은 단서를 두 행동이 만들지 않는가 (최단 경로 계산의 전제)
  3. 모두 얻을 수 있는가: 모든 진술, 증거, 증언, 플래그가 도달 가능한가
  4. 반전 건너뛰기 차단: 반전 1, 2 없이 차유리를 깰 수 없는가
  5. 반전 1, 2 순서 자유: 둘 중 무엇을 먼저 해도 되는가
  6. 거짓말 커버: 거짓말과 착각 진술마다 깨는 방법이 있는가
  7. 짝 중복: 같은 (진술, 제시물) 짝이 두 곳에 정의되지 않았는가
  8. 알리바이 표: 범인이 아닌 사람마다 빠지는 근거를 얻을 수 있는가
  9. 엔딩 조건: 모든 지목이 엔딩으로 이어지는가
 10. 행동 예산: 최단 경로와 여유
"""
import itertools
import json
import os
import sys

OK, BAD, WARN = "✅", "❌", "⚠️ "


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, "..", "data", "case.json")
    with open(path, encoding="utf-8") as f:
        d = json.load(f)

    errors, warns = [], []
    claims, ev = d["claims"], d["evidence"]
    memos, tests = d["memos"], d["testimonies"]
    people = {p["id"] for p in d["people"]}
    flags = set(d["flags"])
    items = set(claims) | set(ev) | set(memos) | set(tests)
    known_ids = items | flags | people

    def check_ref(x, where):
        if x not in known_ids:
            errors.append(f"{where}: 없는 ID '{x}'")

    # ---------- 행동 만들기 ----------
    actions = {}  # name -> dict
    order = []

    def add(name, **a):
        actions[name] = a
        order.append(name)

    for loc in d["locations"]:
        for e in loc["hotspots"]:
            check_ref(e, f"장소 {loc['id']}")
            add(f"조사 {loc['name']} > {ev.get(e, {}).get('name', e)}",
                kind="조사", need=[], alts=[], req=[], gives=[e])
    for q in d["questions"]:
        check_ref(q["ask"], q["id"])
        check_ref(q["about"], q["id"])
        for x in q.get("requires", []) + q["gives"]:
            check_ref(x, q["id"])
        need = [q["about"]] if q["about"] in items else []
        add(f"질문 {q['id']} ({q['ask']}에게 {q['about']})",
            kind="질문", need=need, alts=[], req=q.get("requires", []), gives=q["gives"])
    for c in d["contradictions"]:
        for x in [c["press"]] + c["present"] + c.get("requires", []) + c.get("unlock", []) + c.get("set", []):
            check_ref(x, c["id"])
        if c["press"] not in claims:
            errors.append(f"{c['id']}: 들이밀 대상 {c['press']}는 진술(claims)이어야 함")
        missing_deflect = set(c.get("requires", [])) - set(c.get("deflect", {}))
        if missing_deflect:
            warns.append(f"{c['id']}: 조건 {sorted(missing_deflect)}이 모자랄 때 보여 줄 deflect 대사가 없음")
        add(f"모순 {c['id']} ({c['press']} ← {'/'.join(c['present'])})",
            kind="모순", need=[c["press"]], alts=c["present"], req=c.get("requires", []),
            gives=c.get("unlock", []) + c.get("set", []), cid=c["id"])
    for nm in d.get("nearMiss", []):
        for x in [nm["press"]] + nm["present"]:
            check_ref(x, "nearMiss")

    initial = {k for k, v in claims.items() if v.get("initial")} | set(memos)

    # ---------- 생산자 유일성 ----------
    producer = {}
    for name in order:
        for g in actions[name]["gives"]:
            if g in producer:
                errors.append(f"'{g}'를 만드는 행동이 둘: {producer[g]} / {name}")
            producer[g] = name
    for x in items | flags:
        if x not in initial and x not in producer:
            errors.append(f"'{x}'를 얻을 방법이 없음")

    # ---------- 도달 가능성 ----------
    def reach(excluded=()):
        known, done = set(initial), set()
        changed = True
        while changed:
            changed = False
            for name in order:
                a = actions[name]
                if name in done or name in excluded:
                    continue
                if all(x in known for x in a["need"] + a["req"]) and (not a["alts"] or any(x in known for x in a["alts"])):
                    done.add(name)
                    known |= set(a["gives"])
                    changed = True
        return known

    full = reach()
    unreachable = sorted((items | flags) - full)
    if unreachable:
        errors.append(f"도달 불가: {unreachable}")

    # ---------- 반전 게이트 ----------
    gate_lines = []
    for flag, label in [("mask_swap", "반전 1(가면)"), ("death_moved", "반전 2(사망 시각)")]:
        k = reach(excluded={producer[flag]})
        if "cha_broken" in k:
            errors.append(f"{label} 없이 차유리를 깰 수 있음 (순서 건너뛰기)")
        else:
            gate_lines.append(f"{label} 없이는 차유리를 깰 수 없음")
    if "death_moved" in reach(excluded={producer["mask_swap"]}) and "mask_swap" in reach(excluded={producer["death_moved"]}):
        gate_lines.append("반전 1과 2는 어느 쪽을 먼저 해도 됨")
    else:
        warns.append("반전 1과 2 중 하나가 다른 하나를 꼭 먼저 요구함")

    # ---------- 거짓말 커버 ----------
    pressed = {c["press"] for c in d["contradictions"]}
    for k, v in claims.items():
        if (v.get("lie") or v.get("mistake")) and k not in pressed and not v.get("resolvedBy"):
            errors.append(f"거짓/착각 진술 {k}를 깨는 방법이 없음")
        if v.get("tell") and not v.get("lie"):
            warns.append(f"{k}: 거짓말이 아닌데 버릇(tell)이 붙어 있음")
        if v.get("lie") and not v.get("tell"):
            warns.append(f"{k}: 거짓말인데 버릇(tell)이 없음")

    # ---------- 짝 중복 ----------
    seen = {}
    def mark(press, present, where):
        for key in [(press, present)]:
            if key in seen:
                errors.append(f"짝 {key}가 {seen[key]}와 {where}에 중복")
            seen[key] = where
    for c in d["contradictions"]:
        for p in c["present"]:
            mark(c["press"], p, c["id"])
            if c.get("symmetric"):
                mark(p, c["press"], c["id"] + "(대칭)")
    for i, nm in enumerate(d.get("nearMiss", [])):
        for p in nm["present"]:
            mark(nm["press"], p, f"nearMiss#{i}")

    # ---------- 최단 경로 ----------
    alt_names = [n for n in order if actions[n]["alts"]]

    def closure(targets, choice):
        acts, stack = set(), list(targets)
        while stack:
            t = stack.pop()
            if t in initial:
                continue
            if t not in producer:
                return None
            n = producer[t]
            if n in acts:
                continue
            acts.add(n)
            a = actions[n]
            stack.extend(a["need"] + a["req"] + ([choice[n]] if a["alts"] else []))
        return acts

    def min_cost(targets):
        best = None
        for combo in itertools.product(*[actions[n]["alts"] for n in alt_names]):
            choice = dict(zip(alt_names, combo))
            acts = closure(targets, choice)
            if acts is not None and (best is None or len(acts) < len(best)):
                best = acts
        return best

    def play_order(acts):
        known, seq, left = set(initial), [], set(acts)
        while left:
            for name in order:
                if name not in left:
                    continue
                a = actions[name]
                if all(x in known for x in a["need"] + a["req"]) and (not a["alts"] or any(x in known for x in a["alts"])):
                    seq.append(name)
                    known |= set(a["gives"])
                    left.discard(name)
                    break
            else:
                break
        return seq

    acc = {q["id"]: q for q in d["accusation"]["questions"]}
    if acc["A1"]["answer"] != d["meta"]["culprit"]:
        errors.append("지목 정답(A1)과 meta.culprit이 다름")

    solve_targets = ["cha_broken", "mask_swap", "death_moved", "alive_2110"]
    true_targets = solve_targets + [x for e in d["endings"] if e["id"] == "true" for x in e["when"].get("has", [])]
    min_solve = min_cost(["cha_broken"])
    min_true = min_cost(true_targets)
    hotspots = [e for loc in d["locations"] for e in loc["hotspots"]]
    explore = min_cost(true_targets + hotspots)
    everything = min_cost(true_targets + hotspots + [t for q in d["questions"] for t in q["gives"]])

    # ---------- 알리바이 ----------
    elim_lines = []
    for pid in people:
        e = d["eliminations"].get(pid)
        if not e:
            errors.append(f"알리바이 표에 {pid}가 없음")
            continue
        miss = [x for x in e["by"] if x not in full and x not in initial]
        for x in e["by"]:
            check_ref(x, f"eliminations.{pid}")
        if miss:
            errors.append(f"{pid}의 근거 {miss}를 얻을 수 없음")
        else:
            tag = "범인 근거" if e.get("culprit") else "빠지는 근거"
            elim_lines.append(f"{pid}: {tag} {', '.join(e['by'])}")

    # ---------- 엔딩 ----------
    covered = set()
    for e in d["endings"]:
        for x in e["when"].get("has", []):
            check_ref(x, f"엔딩 {e['id']}")
        covered |= set(e["when"].get("culpritAnswer", []))
    if not set(acc["A1"]["options"]) <= covered | {d["meta"]["culprit"]}:
        errors.append(f"엔딩이 없는 지목: {set(acc['A1']['options']) - covered}")

    # ---------- 출력 ----------
    print(f"검사 파일: {os.path.relpath(path)}")
    print(f"진술 {len(claims)} · 메모 {len(memos)} · 증언 {len(tests)} · 증거 {len(ev)} · "
          f"핫스팟 {len(hotspots)} · 질문 {len(d['questions'])} · 모순 {len(d['contradictions'])} · 아까운 짝 {len(d.get('nearMiss', []))}")
    print()
    print(f"{OK if not unreachable else BAD} 모든 단서 도달 가능")
    for g in gate_lines:
        print(f"{OK} {g}")
    for l in elim_lines:
        print(f"{OK} 알리바이 {l}")
    print()
    print("행동 수 (모순 시도 실패 없이 계산)")
    for label, acts in [("차유리 깨기까지", min_solve), ("진 엔딩 조건까지", min_true),
                        ("진 엔딩 + 핫스팟 전부", explore), ("진 엔딩 + 핫스팟 + 질문 전부", everything)]:
        print(f"  {label:<20} {len(acts) if acts else '불가'}")
    for diff, v in d["rules"]["difficulty"].items():
        n = v["actions"]
        print(f"  [{diff}] 예산 {n} → 진 엔딩 최단 기준 여유 {n - len(min_true)}, 핫스팟 전부 기준 여유 {n - len(explore)}")
    print()
    print("진 엔딩 최단 경로")
    for i, s in enumerate(play_order(min_true), 1):
        print(f"  {i:>2}. {s}")
    print()
    for w in warns:
        print(f"{WARN}{w}")
    for e in errors:
        print(f"{BAD} {e}")
    print()
    print("결과:", "통과" if not errors else f"오류 {len(errors)}개")
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
