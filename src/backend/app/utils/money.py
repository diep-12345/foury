def allocate_discount(lines: list[int], discount: int) -> list[int]:
    """Allocate an integer discount across lines without losing remainder."""
    if discount < 0 or any(line < 0 for line in lines):
        raise ValueError("Line amounts and discount must be non-negative")

    subtotal = sum(lines)
    if discount > subtotal:
        raise ValueError("Discount cannot exceed the order subtotal")
    if subtotal == 0:
        return [0 for _ in lines]

    shares = [discount * line // subtotal for line in lines]
    remainder = discount - sum(shares)
    remainder_order = sorted(
        range(len(lines)),
        key=lambda index: (
            -(discount * lines[index] % subtotal),
            index,
        ),
    )

    for index in remainder_order[:remainder]:
        shares[index] += 1

    return shares


def refund_share(
    net: int,
    quantity: int,
    before: int,
    returning: int,
) -> int:
    """Allocate a line's net amount cumulatively across returned units."""
    if net < 0 or quantity <= 0 or before < 0 or returning <= 0:
        raise ValueError("Refund amount and quantities are invalid")
    if before + returning > quantity:
        raise ValueError("Returned quantity exceeds the purchased quantity")

    return (
        net * (before + returning) // quantity
        - net * before // quantity
    )
