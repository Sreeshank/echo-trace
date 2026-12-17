"""Synthetic warehouse days with hidden, facility-specific failure modes.

Every facility fails in its own way. A generic investigation rule cannot know
that in advance, which is exactly what persistent memory has to learn.

HYD-01  A label printer that feeds two packing stations restarts. For a few
        minutes after the restart every label in that printer queue lands on
        the next carton, so contents shift along a chain across stations.
BLR-02  On the night shift, two cartons packed back to back at the same
        station in the same box size are sealed with each other's labels.

Both sites also have a dispatch scale that reads heavy on one station, decoy
printer restarts that cause no harm and isolated mispicks, so a naive weight
check produces false alarms.
"""

from __future__ import annotations

import random
from dataclasses import asdict, dataclass, field
from datetime import datetime, timedelta, timezone

IST = timezone(timedelta(hours=5, minutes=30))

# name, grams, price INR, box size, aliases used when parsing complaints
CATALOG = {
    "SW-201": ("Smart watch", 182, 4499, "S", ["watch", "smartwatch"]),
    "EB-110": ("Wireless earbuds", 96, 2299, "S", ["earbuds", "earphones", "buds"]),
    "PB-310": ("Power bank 10000 mAh", 236, 1499, "S", ["power bank", "powerbank"]),
    "SP-420": ("Bluetooth speaker", 412, 2799, "M", ["speaker"]),
    "HP-505": ("Over-ear headphones", 338, 3299, "M", ["headphones", "headset"]),
    "KB-610": ("Mechanical keyboard", 912, 3899, "L", ["keyboard"]),
    "MS-130": ("Wireless mouse", 104, 899, "S", ["mouse"]),
    "TR-720": ("Trimmer", 268, 1799, "M", ["trimmer", "shaver"]),
    "WB-140": ("Steel water bottle", 352, 699, "M", ["bottle", "water bottle"]),
    "LM-830": ("Desk lamp", 744, 1999, "L", ["lamp", "desk lamp"]),
    "CH-150": ("65 W charger", 158, 1299, "S", ["charger", "adapter"]),
    "FT-160": ("Fitness band", 64, 1599, "S", ["fitness band", "band", "tracker"]),
}

FIRST = "Aarav Ananya Vihaan Diya Ishaan Saanvi Reyansh Meera Kabir Aditi Arjun Kavya Rohan Nisha Dev Priya Sai Lakshmi Karthik Sneha Rahul Pooja Vikram Swathi Nikhil Harini Farhan Zoya Manoj Divya".split()
LAST = "Reddy Sharma Iyer Naidu Rao Patel Khan Gupta Nair Menon Verma Joshi Das Pillai Kulkarni Shetty Varma Chowdary Mehta Bose".split()
CITIES = {
    "HYD-01": [
        "Hyderabad",
        "Secunderabad",
        "Warangal",
        "Vijayawada",
        "Karimnagar",
        "Guntur",
    ],
    "BLR-02": ["Bengaluru", "Mysuru", "Hubballi", "Mangaluru", "Tumakuru", "Hosur"],
    "PUN-03": [
        "Pune",
        "Pimpri-Chinchwad",
        "Nashik",
        "Kolhapur",
        "Satara",
        "Aurangabad",
    ],
}
FACILITIES = {
    "HYD-01": dict(
        city="Hyderabad",
        stations=[1, 2, 3, 4],
        printers={"P-A": [1, 2], "P-B": [3, 4]},
        bias_station=3,
        bias=38,
        mode="chain",
        start=(9, 0),
    ),
    "BLR-02": dict(
        city="Bengaluru",
        stations=[1, 2, 3, 4],
        printers={"P-C": [1, 2], "P-D": [3, 4]},
        bias_station=2,
        bias=34,
        mode="pair",
        shift="Night",
        start=(22, 10),
    ),
    # Held out: never used while the agent was developed or tuned. Six stations,
    # day-shift pair swaps, a heavier scale drift. Only the learner can adapt to it.
    "PUN-03": dict(
        city="Pune",
        stations=[1, 2, 3, 4, 5, 6],
        printers={"P-E": [1, 2, 3], "P-F": [4, 5, 6]},
        bias_station=5,
        bias=46,
        mode="pair",
        shift="Day",
        start=(6, 5),
    ),
}
ORDERS_PER_DAY = 1200
NOISE_G = 6


@dataclass
class Order:
    order: str
    customer: str
    city: str
    sku: str
    item: str
    value: int
    station: int
    packer: str
    printer: str
    queue: int
    packed: str
    shift: str
    box: str
    measured: int
    actual: str = ""  # sealed ground truth, never sent to the investigator


@dataclass
class Incident:
    id: str
    facility: str
    day: str
    orders: list[Order]
    printer_events: list[dict]
    complaint_order: str
    complaint_text: str
    affected: list[str]
    mechanism: str
    decoys: list[str] = field(default_factory=list)

    def public(self) -> dict:
        d = asdict(self)
        for o in d["orders"]:
            o.pop("actual")
        for k in ("affected", "mechanism", "decoys"):
            d.pop(k)
        return d

    def truth(self) -> dict[str, str]:
        return {o.order: o.actual for o in self.orders}


def _shift(t: datetime) -> str:
    h = t.hour
    return "Night" if h >= 22 or h < 6 else "Day" if h < 14 else "Evening"


def _weigh(rng, sku, station, fac):
    g = CATALOG[sku][1] + 22  # packaging
    g += rng.gauss(0, NOISE_G)
    if station == fac["bias_station"]:
        g += fac["bias"]
    return round(g)


def _complaint(rng, o: Order, received: str) -> str:
    want, got = CATALOG[o.sku][0].lower(), CATALOG[received][0].lower()
    return rng.choice(
        [
            f"Hi, order #{o.order} arrived today. I ordered a {want} but the box had a {got} inside.",
            f"Order {o.order}: received {got} instead of the {want} I paid for. Please fix this.",
            f"Wrong item delivered for #{o.order}. Expected {want}, got {got}. Very disappointed.",
        ]
    )


def generate(facility: str, index: int, seed: int = 7) -> Incident:
    """One day at one facility with exactly one harmful failure event."""
    rng = random.Random(f"{seed}-{facility}-{index}")
    fac = FACILITIES[facility]
    day = datetime(2026, 11, 2, tzinfo=IST) + timedelta(
        days=index * 2 + list(FACILITIES).index(facility) % 2
    )
    start = day.replace(hour=fac["start"][0], minute=fac["start"][1])
    skus = list(CATALOG)
    orders: list[Order] = []
    queues = {p: 0 for p in fac["printers"]}
    clock = {s: start + timedelta(seconds=rng.randint(0, 90)) for s in fac["stations"]}
    for n in range(ORDERS_PER_DAY):
        st = rng.choice(fac["stations"])
        clock[st] += timedelta(seconds=rng.randint(60, 150))
        t = clock[st]
        printer = next(p for p, sts in fac["printers"].items() if st in sts)
        queues[printer] += 1
        sku = rng.choice(skus)
        orders.append(
            Order(
                order=f"{facility[:3]}{index:02d}{n:04d}{rng.randint(10, 99)}",
                customer=f"{rng.choice(FIRST)} {rng.choice(LAST)}",
                city=rng.choice(CITIES[facility]),
                sku=sku,
                item=CATALOG[sku][0],
                value=CATALOG[sku][2],
                station=st,
                packer=f"PK-{st}{rng.choice('AB')}",
                printer=printer,
                queue=queues[printer],
                packed=t.isoformat(),
                shift=_shift(t),
                box=CATALOG[sku][3],
                measured=0,
                actual=sku,
            )
        )
    orders.sort(key=lambda o: o.packed)
    queues = {p: 0 for p in fac["printers"]}
    for o in orders:  # labels print in packing order
        queues[o.printer] += 1
        o.queue = queues[o.printer]
    ts = [datetime.fromisoformat(o.packed) for o in orders]
    span = ts[-1] - ts[0]

    def at(frac):
        return ts[0] + span * frac

    events, affected, decoys = [], [], []
    if fac["mode"] == "chain":
        printer = rng.choice(list(fac["printers"]))
        restart = at(rng.uniform(0.25, 0.7))
        events.append(dict(printer=printer, event="restart", at=restart.isoformat()))
        minutes = rng.randint(4, 7)
        q = [
            o
            for o in orders
            if o.printer == printer
            and restart
            <= datetime.fromisoformat(o.packed)
            <= restart + timedelta(minutes=minutes)
        ]
        q.sort(key=lambda o: o.queue)
        # label of carton i went to carton i+1: contents rotate along the queue
        contents = [o.sku for o in q]
        for i, o in enumerate(q):
            o.actual = contents[i - 1] if i else contents[-1]
        affected = [o.order for o in q if o.actual != o.sku]
        mechanism = f"Printer {printer} restart shifted {len(q)} labels by one"
        decoy_printer = rng.choice(
            [p for p in fac["printers"] if p != printer] or [printer]
        )
        events.append(
            dict(
                printer=decoy_printer,
                event="restart",
                at=at(rng.uniform(0.05, 0.2)).isoformat(),
            )
        )
    else:
        nights = [o for o in orders if o.shift == fac["shift"]]
        pairs = []
        for st in fac["stations"]:
            seq = [o for o in nights if o.station == st]
            for a, b in zip(seq, seq[1:]):
                if a.box == b.box and a.sku != b.sku:
                    pairs.append((a, b))
        rng.shuffle(pairs)
        used: set[str] = set()
        chosen, want = [], rng.randint(3, 4)
        for a, b in pairs:
            if a.order in used or b.order in used:
                continue
            chosen.append((a, b))
            used |= {a.order, b.order}
            if len(chosen) == want:
                break
        for a, b in chosen:
            a.actual, b.actual = b.sku, a.sku
        affected = [o.order for pair in chosen for o in pair]
        mechanism = f"{fac['shift']}-shift back-to-back swaps, {len(chosen)} pairs"
        events.append(
            dict(
                printer=rng.choice(list(fac["printers"])),
                event="restart",
                at=at(rng.uniform(0.3, 0.6)).isoformat(),
            )
        )

    # an isolated mispick elsewhere, unrelated to the event
    lone = rng.choice([o for o in orders if o.order not in affected])
    lone.actual = rng.choice(
        [s for s in skus if s != lone.sku and CATALOG[s][3] == lone.box]
    )
    decoys.append(lone.order)

    for o in orders:
        o.measured = _weigh(rng, o.actual, o.station, fac)

    loud = rng.choice(affected)
    lo = next(o for o in orders if o.order == loud)
    return Incident(
        id=f"{facility}-INC-{index + 1:02d}",
        facility=facility,
        day=day.date().isoformat(),
        orders=orders,
        printer_events=sorted(events, key=lambda e: e["at"]),
        complaint_order=loud,
        complaint_text=_complaint(rng, lo, lo.actual),
        affected=[a for a in affected if a != loud],
        mechanism=mechanism,
        decoys=decoys,
    )
