"""Lets stock dbt-core run where threads and processes do not exist (Pyodide). Import before dbt."""
import concurrent.futures as cf
import itertools, os, sys, types
from contextlib import contextmanager

os.environ.update(DBT_SEND_ANONYMOUS_USAGE_STATS="false", DBT_STATIC_PARSER="false", DBT_VERSION_CHECK="false", DBT_PRINTER_WIDTH="60")

class SemLock:
    SEM_VALUE_MAX = 2**31 - 1
    def __init__(self, kind, value, maxvalue, name, unlink):
        self.kind, self.maxvalue, self.handle, self.name, self._n = kind, maxvalue, 0, None, 0
    def acquire(self, block=True, timeout=None):
        self._n += 1
        return True
    def release(self): self._n -= 1
    def __enter__(self): return self.acquire()
    def __exit__(self, *a): self.release()
    def _count(self): return self._n
    def _is_mine(self): return self._n > 0
    def _get_value(self): return 1
    def _is_zero(self): return False
    def _after_fork(self): pass

_mp = types.ModuleType("_multiprocessing")
_mp.SemLock, _mp.sem_unlink = SemLock, lambda name: None
sys.modules["_multiprocessing"] = _mp
try:
    import _posixsubprocess  # noqa: F401
except ImportError:
    _ps = types.ModuleType("_posixsubprocess")
    _ps.fork_exec = None
    sys.modules["_posixsubprocess"] = _ps

_ids = itertools.count(1)
_stack = ["main"]

@contextmanager
def as_thread(name):
    """dbt keeps one database connection per thread, so each inline job needs its own identity."""
    _stack.append(name)
    try: yield
    finally: _stack.pop()

import multiprocessing.pool as pool  # noqa: E402

class InlinePool:
    def __init__(self, processes=None, initializer=None, initargs=(), **kw):
        self._name = f"worker-{next(_ids)}"
        if initializer: initializer(*initargs)
    def apply_async(self, func, args=(), kwds={}, callback=None, error_callback=None):
        with as_thread(self._name): result = func(*args, **kwds)
        if callback: callback(result)
    def close(self): pass
    def join(self): pass
    def terminate(self): pass

class InlineExecutor(cf.Executor):
    def __init__(self, max_workers=None, thread_name_prefix="", initializer=None, initargs=()):
        if initializer: initializer(*initargs)
    def submit(self, fn, /, *args, **kw):
        future = cf.Future()
        try:
            with as_thread(f"exec-{next(_ids)}"): future.set_result(fn(*args, **kw))
        except Exception as e: future.set_exception(e)
        return future

pool.ThreadPool = InlinePool
cf.ThreadPoolExecutor = InlineExecutor

from dbt.adapters.base.connections import BaseConnectionManager  # noqa: E402
BaseConnectionManager.get_thread_identifier = staticmethod(lambda: (0, _stack[-1]))

# The adapter gates microbatch behind DuckDB 1.4 together with merge, but implements it as delete+insert,
# which the older DuckDB build available in Pyodide also supports.
from dbt.adapters.duckdb.impl import DuckDBAdapter  # noqa: E402
_strategies = DuckDBAdapter.valid_incremental_strategies
def _with_microbatch(self): return [*dict.fromkeys([*_strategies(self), "microbatch"])]
_with_microbatch.__dict__.update(_strategies.__dict__)
DuckDBAdapter.valid_incremental_strategies = _with_microbatch
