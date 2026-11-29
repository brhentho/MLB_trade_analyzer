from experiments.trade_lab import negotiate


IDEA = dict(target="A", incumbent="B", avg=.28, pa=300, incumbent_avg=.22, incumbent_pa=250,
            return_name="C", age=22, potential=55, control=2031, role="SS", seller="TB",
            buyer="DET", replacement="D", slot="1B", delta=6.24)


def scenario(actions):
    choices = iter(actions)

    def turn(role, prompt, allowed, evidence):
        action = next(choices)
        assert action in allowed
        return dict(action=action, deciding_fact="payroll", tradeoff="depth")

    return negotiate(IDEA, 4, turn)


def test_invalid_acceptance_does_not_make_a_deal():
    assert scenario(["original", "accept"])["outcome"] == "invalid_over_budget"


def test_counter_reprices_original_and_decline_ends_negotiation():
    report = scenario(["counter_cash", "accept"])
    assert report["outcome"] == "deal"
    assert "$2.24M" in report["facts"]["counter"]
    assert len(scenario(["decline"])["transcript"]) == 1
