def daily_revenue(invoices):
    total = 0
    for invoice in invoices:
        if invoice.get("paid"):
            total += invoice["total"]
    return total
