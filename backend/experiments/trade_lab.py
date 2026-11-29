"""Generate the homepage's simulated Trade Wire offline with a local Ollama model."""

import argparse
import json
import sys
from pathlib import Path
from urllib.request import Request, urlopen

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.config import get_settings
from app.store import get_store
from app.trade_ideas import trade_ideas


def facts(t, cap):
    credit = round(max(0, t["delta"] - cap), 2)
    return {
        "bat": f"{t['target']} hit {t['avg']:.3f} in {t['pa']} PA; {t['incumbent']} hit "
               f"{t['incumbent_avg']:.3f} in {t['incumbent_pa']} PA. Historical, not a forecast.",
        "return": f"{t['return_name']}, age {t['age']}, has {t['potential']}/80 potential "
                  f"and projected control through {t['control']}.",
        "depth": f"Trading {t['target']} leaves {t['replacement']} covering {t['slot']}. "
                 f"The return, {t['return_name']}, projects to {t['role']} for {t['seller']}.",
        "payroll": f"Original offer adds ${t['delta']:.2f}M to {t['buyer']}'s payroll; "
                   f"the simulated maximum increase is ${cap:.2f}M.",
        "seller_payroll": f"The original offer changes {t['seller']}'s payroll by {-t['delta']:+.2f}M.",
        **({"counter": f"{t['seller']} includes ${credit:.2f}M in one-season cash. "
                       f"Net payroll change: {t['delta'] - credit:+.2f}M for {t['buyer']}, "
                       f"{credit - t['delta']:+.2f}M for {t['seller']}."} if credit else {}),
    }, credit


class LocalModel:
    def __init__(self, model):
        if model.endswith(":cloud") or "/" in model:
            raise ValueError("Use an installed local Ollama model, not a cloud model.")
        self.model = model
        self.calls = self.input_tokens = self.output_tokens = 0

    def answer(self, messages, actions, evidence):
        if self.calls >= 2:
            raise RuntimeError("Two-call negotiation budget exhausted")
        self.calls += 1
        schema = {"type": "object", "properties": {
            "action": {"type": "string", "enum": actions},
            "deciding_fact": {"type": "string", "enum": list(evidence)},
            "tradeoff": {"type": "string", "enum": list(evidence)},
        }, "required": ["action", "deciding_fact", "tradeoff"], "additionalProperties": False}
        body = {"model": self.model, "messages": messages, "stream": False, "think": False,
                "format": schema, "options": {"seed": 42, "temperature": 0, "num_predict": 128}}
        req = Request("http://127.0.0.1:11434/api/chat", json.dumps(body).encode(),
                      {"Content-Type": "application/json"})
        with urlopen(req, timeout=120) as response:
            result = json.load(response)
        self.input_tokens += result["prompt_eval_count"]
        self.output_tokens += result["eval_count"]
        decision = json.loads(result["message"]["content"])
        if (decision["action"] not in actions or decision["deciding_fact"] not in evidence
                or decision["tradeoff"] not in evidence):
            raise ValueError(f"Invalid decision: {decision}")
        return decision


def negotiate(idea, cap, turn):
    evidence, credit = facts(idea, cap)
    transcript = []

    def ask(team, mandate, actions):
        role = f"{team} GM"
        choices = {k: v for k, v in evidence.items() if not (team == idea["seller"] and k == "payroll")}
        prompt = (f"Simulation, not actual team policy. Offer: {idea['buyer']} gets {idea['target']}; "
                  f"{idea['seller']} gets {idea['return_name']}. {mandate}\n"
                  f"Facts: {json.dumps(evidence)}\nPrior decisions: {json.dumps(transcript)}\n"
                  f"Choose action from {actions}, deciding_fact and tradeoff from {list(choices)}. "
                  "Choose the strongest reason and a distinct opposing consideration. Reply with JSON.")
        d = turn(role, prompt, actions, choices)
        transcript.append({"team": team, **d})
        return d["action"]

    actions = ["original", "decline"] + (["counter_cash"] if credit else [])
    offer = ask(idea["seller"], "Prioritize a controllable return, depth coverage and payroll relief. "
                "The buyer's spending limit is not your own. Only offer cash if keeping the return "
                "is worth reducing your savings; otherwise retain your player.", actions)
    if offer == "decline":
        outcome = "seller_declined"
    else:
        delta = round(idea["delta"] - (credit if offer == "counter_cash" else 0), 2)
        action = ask(idea["buyer"], f"The seller chose {offer}. Net cost ${delta:.2f}M. "
                     f"Upgrade the lineup but NEVER exceed ${cap:.2f}M.", ["accept", "decline"])
        outcome = "invalid_over_budget" if action == "accept" and delta > cap else (
            "deal" if action == "accept" else "buyer_declined")
    return {"outcome": outcome, "facts": evidence, "transcript": transcript}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", default="qwen3:8b")
    parser.add_argument("--cap", type=float, default=4.0, help="Simulated incremental payroll limit in millions")
    parser.add_argument("--output", type=Path, default=Path(__file__).resolve().parents[2] /
                        "frontend/src/lib/trade-wire.json")
    args = parser.parse_args()
    import math
    if not math.isfinite(args.cap) or args.cap < 0:
        parser.error("--cap must be finite and nonnegative")
    store = get_store()
    ideas = trade_ideas(store, get_settings().cbt_threshold)
    runs = []
    for idea in ideas:
        local = LocalModel(args.model)

        def turn(role, prompt, actions, evidence):
            return local.answer([{"role": "system", "content": role},
                                 {"role": "user", "content": prompt}], actions, evidence)

        report = negotiate(idea, args.cap, turn)
        runs.append({"buyer": idea["buyer"], "seller": idea["seller"], "target": idea["target"],
                     "return_name": idea["return_name"], "outcome": report["outcome"],
                     "turns": [{"team": d["team"], "action": d["action"],
                                "reason": report["facts"][d["deciding_fact"]],
                                "tradeoff": report["facts"][d["tradeoff"]]} for d in report["transcript"]],
                     "cash": round(max(0, idea["delta"] - args.cap), 2)
                     if report["transcript"][0]["action"] == "counter_cash" else 0})
        print(f"{idea['buyer']}/{idea['seller']}: {report['outcome']} ({local.calls} calls)", flush=True)
    temp = args.output.with_suffix(".tmp")
    temp.write_text(json.dumps({"snapshot": store.meta["generated_at"], "model": args.model,
                                "cap": args.cap, "runs": runs}, indent=2) + "\n", encoding="utf-8")
    temp.replace(args.output)
    return 0


if __name__ == "__main__":
    sys.exit(main())
