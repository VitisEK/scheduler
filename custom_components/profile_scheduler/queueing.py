"""One serial, reconcilable action lane per scheduler topic."""

import asyncio
from collections.abc import Callable, Coroutine
from dataclasses import dataclass
from typing import TYPE_CHECKING, Any

from homeassistant.core import Context, HomeAssistant

if TYPE_CHECKING:
    from .zigbee import TemperatureRequest


@dataclass(frozen=True)
class BlockRequest:
    """An accepted occurrence, not a replay of a missed one-shot."""

    topic_id: str
    row_id: str
    occurrence: str
    name: str
    actions: list[dict[str, Any]]
    thermostats: dict[str, TemperatureRequest]
    context: Context
    command_delay: float = 0


class TopicQueue:
    """Finish a block before taking the next, without resetting at every boundary."""

    def __init__(
        self,
        hass: HomeAssistant,
        execute: Callable[[BlockRequest], Coroutine[Any, Any, None]],
        is_current: Callable[[BlockRequest], bool],
        failed: Callable[[BlockRequest, Exception], None],
    ) -> None:
        self._hass = hass
        self._execute = execute
        self._is_current = is_current
        self._failed = failed
        self._pending: dict[str, BlockRequest] = {}
        self._running: BlockRequest | None = None
        self._worker: asyncio.Task[None] | None = None
        self._attempt: asyncio.Task[None] | None = None
        self._changed = asyncio.Event()
        self._closed = False
        self._delay = 0.0
        self._finished_at: float | None = None

    def reconcile(self, valid: set[str], accepted: list[BlockRequest], delay: float) -> None:
        """Keep valid queued occurrences in FIFO order and append a sorted new batch."""
        self._delay = delay
        self._pending = {key: item for key, item in self._pending.items() if key in valid}
        if self._running is not None and self._running.occurrence not in valid:
            if self._attempt is not None and not self._attempt.cancelling():
                self._attempt.cancel()
        for request in accepted:
            if self._running is None or request.occurrence != self._running.occurrence:
                self._pending.setdefault(request.occurrence, request)
        self._changed.set()
        if self._pending and self._worker is None and not self._closed:
            self._worker = self._hass.async_create_background_task(
                self._run(), "profile_scheduler:topic-queue", eager_start=False
            )

    def stop(self) -> list[asyncio.Task[None]]:
        """Invalidate immediately; callers may wait for cleanup outside self-control."""
        self._closed = True
        self._pending.clear()
        tasks = [task for task in (self._attempt, self._worker) if task and not task.done()]
        for task in tasks:
            if not task.cancelling():
                task.cancel()
        return tasks

    async def _run(self) -> None:
        worker = asyncio.current_task()
        assert worker is not None
        try:
            while self._pending and not self._closed:
                request = next(iter(self._pending.values()))
                if not self._is_current(request):
                    self._pending.pop(request.occurrence, None)
                    continue
                remaining = (
                    self._finished_at + self._delay - self._hass.loop.time()
                    if self._finished_at is not None
                    else 0
                )
                if remaining > 0:
                    self._changed.clear()
                    try:
                        async with asyncio.timeout(remaining):
                            await self._changed.wait()
                    except TimeoutError:
                        pass
                    # The head, validity and delay may all have changed while waiting.
                    continue
                self._pending.pop(request.occurrence)
                self._running = request
                self._attempt = self._hass.async_create_background_task(
                    self._execute(request), "profile_scheduler:topic-block", eager_start=False
                )
                try:
                    # Stopping the worker must not cancel the attempt twice while
                    # HA Script is stopping a service that controls this scheduler.
                    await asyncio.shield(self._attempt)
                except asyncio.CancelledError:
                    if worker.cancelling():
                        raise
                except Exception as err:
                    self._failed(request, err)
                finally:
                    self._finished_at = self._hass.loop.time()
                    self._running = None
                    self._attempt = None
        finally:
            self._worker = None
