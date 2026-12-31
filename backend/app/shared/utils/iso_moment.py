"""Moments as ISO 8601."""

from datetime import UTC, datetime


def iso_milliseconds(moment: datetime) -> str:
    """`2026-12-31T10:46:10.746Z`: in UTC, to the millisecond."""
    return moment.astimezone(UTC).isoformat(timespec="milliseconds").replace("+00:00", "Z")
