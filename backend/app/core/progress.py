"""Request-scoped progress for the existing synchronous ingestion pipeline."""
import asyncio
from contextvars import ContextVar
import json
from threading import Event

from fastapi import HTTPException
from fastapi.responses import StreamingResponse
from starlette.concurrency import run_in_threadpool

_report = ContextVar("ingestion_progress", default=None)


def progress(stage=None, **metrics):
    report = _report.get()
    if report:
        report(stage, metrics)


class Cancelled(Exception):
    pass


def stream_analysis(analyze, payload, owner):
    async def events():
        loop = asyncio.get_running_loop()
        queue = asyncio.Queue()
        stopped = Event()

        def send(event):
            loop.call_soon_threadsafe(queue.put_nowait, event)

        def report(stage, metrics):
            if stopped.is_set():
                raise Cancelled()
            if stage:
                send({"stage": stage, **metrics})

        def run():
            token = _report.set(report)
            try:
                send({"result": analyze(payload, owner)})
            except HTTPException as error:
                send({"error": error.detail, "status": error.status_code})
            except Cancelled:
                pass
            finally:
                _report.reset(token)
                send(None)

        worker = asyncio.create_task(run_in_threadpool(run))
        try:
            while (event := await queue.get()) is not None:
                yield json.dumps(event, ensure_ascii=False) + "\n"
            await worker
        finally:
            stopped.set()

    return StreamingResponse(events(), media_type="application/x-ndjson",
                             headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"})
