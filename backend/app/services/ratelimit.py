"""Buyruqlar chastotasini cheklash (REST va WebSocket uchun umumiy)."""

import time
from collections import deque

CMD_LIMIT = (
    20  # bitta manzildan daqiqada ko'pi bilan shuncha buyruq (ommaviy ko'rgazma: nasosni "chaqnatib" yubormaslik uchun)
)
_cmd_times: dict[str, deque[float]] = {}


def command_ok(ip: str) -> bool:
    now = time.monotonic()
    q = _cmd_times.setdefault(ip, deque())
    while q and now - q[0] > 60:
        q.popleft()
    if len(q) >= CMD_LIMIT:
        return False
    q.append(now)
    if len(_cmd_times) > 2000:  # xotira himoyasi
        _cmd_times.clear()
    return True


def reset() -> None:
    _cmd_times.clear()
