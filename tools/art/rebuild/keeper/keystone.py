"""Fit the Windrise cleft and six chipped stones to the unmodified ports."""

from keeper import build as assemble

STUDIES = ("cleft-v1",)


def build():
    assemble(("cleft-v3", "hub-v2", "spalls-v3", "cipher-v2"))
