"""Screen one-for-one scenarios against the same depth and contract models as the War Room."""

from functools import lru_cache

from .roster import active_roster, depth_chart, evaluate_trade, payroll_by_year
from .store import Store


@lru_cache(maxsize=1)
def trade_ideas(store: Store, threshold: float) -> list[dict]:
    season = store.meta["plan_season"]
    clubs = {t["abbrev"]: store.roster(t["id"]) for t in store.teams}
    charts = {key: depth_chart(players) for key, players in clubs.items()}
    payroll = {key: payroll_by_year(players).get(season, 0) for key, players in clubs.items()}
    candidates = []
    for buyer, chart in charts.items():
        active = {p["id"] for p in active_roster(chart)}
        youth = [
            p
            for p in clubs[buyer]
            if p["id"] not in active
            and 0 < p["age"] <= 25
            and p["contract"]["control_through"] >= season + 2
            and p["pot"] >= 45
        ]
        for slot, incumbent in chart["lineup"].items():
            if (
                not incumbent
                or incumbent["war"] >= 1
                or not incumbent["stats"].get("avg")
                or incumbent["stats"].get("pa", 0) < 150
            ):
                continue
            for bat in store.players:
                seller = bat["team"]
                if (
                    seller == buyer
                    or seller not in charts
                    or bat["position"] != slot
                    or bat["group"] != "hitter"
                    or bat["stats"].get("pa", 0) < 250
                    or bat["war"] < incumbent["war"] + 1
                ):
                    continue
                avg = bat["stats"].get("avg") or 0
                gain = avg - incumbent["stats"]["avg"]
                if gain < 0.025 or bat["contract"]["control_through"] < season:
                    continue
                for young in youth:
                    if young["age"] + 2 > bat["age"] or young["surplus"] < 0:
                        continue
                    deal = evaluate_trade([bat], [young], season)
                    delta = deal["payroll_delta_team_a"].get(season, 0)
                    if deal["fairness_score"] < 70 or payroll[buyer] + delta > threshold:
                        continue
                    seller_chart = depth_chart([p for p in clubs[seller] if p != bat] + [young])
                    spot = next((s for s, p in seller_chart["lineup"].items() if p == young), None)
                    if not spot:
                        for role, limit in (("rotation", 5), ("bullpen", 8), ("bench", 4)):
                            if young in seller_chart[role][:limit]:
                                spot = f"{role} #{seller_chart[role].index(young) + 1}"
                                break
                    if not spot:
                        continue
                    buyer_chart = depth_chart([p for p in clubs[buyer] if p != young] + [bat])
                    if buyer_chart["lineup"][slot] != bat:
                        continue
                    replacement = seller_chart["lineup"][slot]
                    if not replacement:
                        continue
                    score = deal["fairness_score"] + min(gain, 0.12) * 100 + min(5, bat["war"] - incumbent["war"])
                    candidates.append(
                        (
                            score,
                            {
                                "buyer": buyer,
                                "seller": seller,
                                "slot": slot,
                                "target": bat["name"],
                                "bats": bat["bats"],
                                "avg": avg,
                                "pa": bat["stats"]["pa"],
                                "incumbent": incumbent["name"],
                                "incumbent_avg": incumbent["stats"]["avg"],
                                "incumbent_pa": incumbent["stats"]["pa"],
                                "return_name": young["name"],
                                "age": young["age"],
                                "potential": young["pot"],
                                "control": young["contract"]["control_through"],
                                "role": spot,
                                "target_control": bat["contract"]["control_through"],
                                "target_glove": bat["ratings"].get("glove"),
                                "incumbent_glove": incumbent["ratings"].get("glove"),
                                "replacement": replacement["name"] if replacement else None,
                                "delta": delta,
                                "buyer_before": payroll[buyer],
                                "seller_before": payroll[seller],
                            },
                        )
                    )
    selected, used = [], set()
    for _, idea in sorted(candidates, key=lambda x: -x[0]):
        pair = {idea["buyer"], idea["seller"]}
        if not pair & used:
            selected.append(idea)
            used.update(pair)
        if len(selected) == 3:
            break
    return selected
