from pkg.report import daily_revenue


def test_paid_only():
    assert daily_revenue([{"paid": True, "total": 2}, {"paid": False, "total": 3}]) == 2
