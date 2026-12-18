"""Phase 8, OS and Networking retrofit: tier A/B lessons move to lesson format v3.1 (one module per PR).

Worked programs are small Python models of what the kernel or the network does, labelled as models
in their stories; the simulators already in the lessons stay as they are.
"""
import json
from pathlib import Path

import pytest
import yaml

from app.services.curriculum import trace_path

CONTENT = Path(__file__).resolve().parents[2] / "content"

RETRO = {
    "os/m0-start-here": ["what-an-os-does", "user-kernel-mode", "syscalls"],
    "os/m2-threads-scheduling": ["concurrency-vs-parallelism", "context-switch", "process-vs-thread", "scheduling"],
    "os/m3-synchronization": ["race-conditions", "producer-consumer", "mutex", "semaphore", "atomics-cas"],
    "os/m4-deadlocks": ["deadlock", "priority-inversion"],
    "os/m5-memory": ["virtual-memory", "paging-tlb", "page-replacement", "copy-on-write", "oom-and-leaks"],
    "os/m6-files-io": ["file-descriptors", "io-models-epoll", "ipc", "page-cache-fsync"],
    "os/m7-python-bridge": ["asyncio-event-loop", "choose-model", "gil"],
    "os/m8-practical-linux": ["disk-memory-tools", "namespaces-cgroups", "permissions", "process-tools",
                              "slow-server-first-minute", "systemd-journalctl"],
    "os/m9-getting-hired": ["interview-map", "numericals"],
    "networking/m0-start-here": ["client-server", "latency-bandwidth", "layers", "packets"],
    "networking/m1-addresses": ["cidr-subnets", "ip-addresses", "mac-arp", "nat", "ping-traceroute", "routing"],
    "networking/m2-transport": ["connection-reuse", "flow-congestion", "ports-sockets", "reliability", "tcp-vs-udp", "timeouts", "tcp-lifecycle"],
    "networking/m3-dns": ["dns", "ttl-caching", "dns-debugging"],
    "networking/m4-http": ["http-versions", "http-wire", "curl-debugging", "grpc-rest-graphql", "realtime"],
    "networking/m5-tls-journey": ["certificates", "tls", "type-a-url"],
    "networking/m6-traffic-cloud": ["cdn", "load-balancers", "proxies", "vpc-subnets"],
    "networking/m7-debug-hired": ["cant-connect", "interview-map", "numericals"],
    "os/m1-processes": ["program-vs-process", "memory-layout", "fork-exec-wait", "process-states", "signals"],
}
LESSONS = [(folder, slug) for folder, slugs in RETRO.items() for slug in slugs]


def _plain(value):
    """A trace result with its `$dict` wrappers turned back into dicts."""
    if isinstance(value, dict) and "$dict" in value:
        return {k: _plain(v) for k, v in value["$dict"]}
    if isinstance(value, list):
        return [_plain(v) for v in value]
    return value


def _raw(folder: str, slug: str) -> dict:
    return yaml.safe_load((CONTENT / folder / f"{slug}.lesson.yaml").read_text())


def _result(folder: str, slug: str):
    return _plain(json.loads(trace_path(CONTENT / folder / f"{slug}.lesson.yaml").read_text())["result"])


def _worked(folder: str, slug: str) -> dict:
    ns: dict = {}
    exec(_raw(folder, slug)["worked_scenario"]["code"], ns)
    return ns


def test_os_m0_worked_programs_end_with_the_results_the_lessons_describe():
    # open allowed, open refused, the last free block, then a full disk; the retry after cleanup works
    assert _result("os/m0-start-here", "what-an-os-does") == [
        ["ok", "EACCES", "ok", "ENOSPC"], "ok", ["line 1", "line 2"]]
    # one bad instruction ends one process; both system calls cross and come back
    assert _result("os/m0-start-here", "user-kernel-mode") == [
        {"editor": "finished", "buggy": "killed at step 1", "music": "finished"},
        ["editor: in and out", "music: in and out"]]
    # 20 records: 20 writes unbuffered, 5 buffered; a crash at record 10 loses 16 held bytes
    assert _result("os/m0-start-here", "syscalls") == [20, [5, 0], [2, 16]]


def test_os_m0_the_rules_are_what_change_the_outcome():
    os_does = _worked("os/m0-start-here", "what-an-os-does")
    perms = {"a.log": ["api"]}
    assert os_does["kernel"](("open", "db", "a.log"), [], perms) == "EACCES"
    assert os_does["kernel"](("write", "api", "x"), ["1", "2"], perms) == "ok"     # one block still free
    assert os_does["kernel"](("write", "api", "x"), ["1", "2", "3"], perms) == "ENOSPC"
    modes = _worked("os/m0-start-here", "user-kernel-mode")
    crossings: list = []
    assert modes["run"]({"name": "x", "ops": ["syscall", "syscall"]}, crossings) == "finished"
    assert len(crossings) == 2
    assert modes["run"]({"name": "x", "ops": ["change_page_table"]}, []) == "killed at step 0"
    calls = _worked("os/m0-start-here", "syscalls")
    records = ["1234567\n"] * 4                      # exactly one full buffer
    assert calls["buffered"](records) == [1, 0]
    assert calls["buffered"](records + ["1234567\n"], crash_at=4) == [0, 32]   # nothing written, 32 lost


def test_os_m1_worked_programs_end_with_the_results_the_lessons_describe():
    m1 = "os/m1-processes"
    # 4 PIDs, one program; 12 tries pass with per-process counts, 3 with a shared store
    assert _result(m1, "program-vs-process") == [[4101, 4102, 4103, 4104], 12, 3]
    # 100,000 items on the heap; the stack is empty after a short run; the 21st frame overflows
    assert _result(m1, "memory-layout") == [100000, 0, "stack full at n=60"]
    # only the checked failure stops the deploy; every child was waited for
    assert _result(m1, "fork-exec-wait") == [
        "carried on after ls (0)", "carried on after migrate (1)", "stopped: migrate exited 1", [500]]
    # 1 core: workers queue; 4 cores: all run, then all wait
    assert _result(m1, "process-states") == [
        ["R--", "WR-", "WWR", "WWW", "RWW"], ["RRR", "WWW", "WWW", "WWW", "RRR"]]
    killed = {"exit": "SIGKILL", "after_s": 10, "cut_off": 4}
    assert _result(m1, "signals") == [killed, {"exit": "clean", "after_s": 3, "cut_off": 0}, killed]


def test_os_m1_the_rules_are_what_change_the_outcome():
    m1 = "os/m1-processes"
    procs = _worked(m1, "program-vs-process")
    store: dict = {}
    assert [procs["allowed"](store, "u") for _ in range(4)] == [True, True, True, False]
    layout = _worked(m1, "memory-layout")
    stack: list = []
    layout["count_down"](stack, 19)                  # 20 frames: exactly fits
    assert stack == []
    with pytest.raises(RecursionError):
        layout["count_down"]([], 20)                 # 21 frames
    fork = _worked(m1, "fork-exec-wait")
    table = {1: {"program": "init", "parent": 0}}
    assert fork["run"](table, 1, "ls", True) == "carried on after ls (0)"
    assert table == {1: {"program": "init", "parent": 0}}   # the child is gone after wait
    states = _worked(m1, "process-states")
    assert states["timeline"](2)[0] == "RR-"
    sig = _worked(m1, "signals")
    no_handler = {"pid1": "python", "handles_term": False, "drain_s": 0}
    assert sig["stop"](no_handler, 2)["exit"] == "SIGKILL"
    on_time = {"pid1": "python", "handles_term": True, "drain_s": 10}
    assert sig["stop"](on_time, 2)["cut_off"] == 0


def test_os_m2_worked_programs_end_with_the_results_the_lessons_describe():
    m2 = "os/m2-threads-scheduling"
    # waits overlap on one core; CPU work needs more cores
    assert _result(m2, "concurrency-vs-parallelism") == {"db": [1000, 100, 100], "resize": [1000, 1000, 250]}
    assert _result(m2, "context-switch") == {"small": [100, 0.05], "huge": [100800, 6.3], "sized": [4000, 0.25]}
    # processes: 3 copies, the bug stays in worker 2; threads: 1 copy, everyone loses their sessions
    assert _result(m2, "process-vs-thread") == {
        "processes": [240, [["asha", "ben"], ["asha"], []]], "threads": [80, [[], [], []]]}
    assert _result(m2, "scheduling") == {
        "fcfs": [{"P1": 0, "P2": 24, "P3": 27}, 17.0],
        "sjf": [{"P2": 0, "P3": 3, "P1": 6}, 3.0],
        "rr": [{"P1": 6, "P2": 4, "P3": 7}, 5.67]}


def test_os_m2_the_rules_are_what_change_the_outcome():
    m2 = "os/m2-threads-scheduling"
    conc = _worked(m2, "concurrency-vs-parallelism")
    assert conc["concurrent"]([(10, 0)] * 3, 2) == 15           # 30 ms of CPU over 2 cores, rounded up
    ctx = _worked(m2, "context-switch")
    assert ctx["switches"](10, 2, 0) == 200                      # slices only
    pvt = _worked(m2, "process-vs-thread")
    app = {"x": []}
    shared = pvt["start"]("threads", app, 2)
    assert shared[0] is shared[1] is app
    copies = pvt["start"]("processes", app, 2)
    assert copies[0] is not copies[1] and copies[0] == app
    sched = _worked(m2, "scheduling")
    assert sched["round_robin"]([("a", 5), ("b", 2)], 2) == {"a": 2, "b": 2}   # b ends at 4, a at 7
    assert sched["round_robin"]([("a", 3)], 100) == {"a": 0}


def test_os_m3_worked_programs_end_with_the_results_the_lessons_describe():
    m3 = "os/m3-synchronization"
    assert _result(m3, "race-conditions") == [7, 6]                 # interleaved: a lost update
    assert _result(m3, "producer-consumer") == [
        ["P2", None, None], ["P1", "P2", None], ["queued", "queued", "queued", "busy, retry later"]]
    assert _result(m3, "mutex") == [[6, 0], [7, 4]]                   # the lock costs B 4 waits
    assert _result(m3, "semaphore") == [[3, 3, [[0, 1, 2], [3, 4, 5], [6]]], [7, 1, [[0, 1, 2, 3, 4, 5, 6]]]]
    assert _result(m3, "atomics-cas") == [7, [["A", True], ["B", False], ["B", True]]]


def test_os_m3_the_rules_are_what_change_the_outcome():
    m3 = "os/m3-synchronization"
    race = _worked(m3, "race-conditions")
    assert race["run"]([("A", "read"), ("A", "add"), ("B", "read"), ("A", "write"),
                        ("B", "add"), ("B", "write")], 0) == 1          # B read before A wrote
    pc = _worked(m3, "producer-consumer")
    assert pc["accept"](["a"], 0) == ["busy, retry later"]
    mutex = _worked(m3, "mutex")
    assert mutex["run"](list("AAAAABBBBB"), True) == [7, 0]             # no overlap, no waits
    sem = _worked(m3, "semaphore")
    assert sem["run"](4, 2)[:2] == [2, 2]
    cas = _worked(m3, "atomics-cas")
    mem = {"value": 1}
    assert cas["cas"](mem, 2, 3) is False and mem == {"value": 1}


def test_os_m4_worked_programs_end_with_the_results_the_lessons_describe():
    m4 = "os/m4-deadlocks"
    # unordered: X and Y wait for each other (a circle); ordered: only Y waits
    assert _result(m4, "deadlock") == [[{"X": "Y", "Y": "X"}, True], [{"Y": "X"}, False]]
    # without inheritance High ends after Medium; with it, right after Low releases the lock
    assert _result(m4, "priority-inversion") == [{"M": 6, "L": 7, "H": 8}, {"L": 3, "H": 4, "M": 8}]


def test_os_m4_the_rules_are_what_change_the_outcome():
    m4 = "os/m4-deadlocks"
    dl = _worked(m4, "deadlock")
    assert dl["has_cycle"]({"a": "b", "b": "c", "c": "a"}) is True
    assert dl["has_cycle"]({"a": "b", "b": "c"}) is False
    three = [("X", "a", "b"), ("Y", "b", "c"), ("Z", "c", "a")]
    assert dl["has_cycle"](dl["waits_for"](three, False)) is True
    assert dl["has_cycle"](dl["waits_for"](three, True)) is False


def test_os_m5_worked_programs_end_with_the_results_the_lessons_describe():
    m5 = "os/m5-memory"
    assert _result(m5, "virtual-memory") == [[36964, 122980], "segfault", [2000, 8]]
    # the lesson's 20,500 -> 36,884; close addresses mostly hit, spread ones all miss
    assert _result(m5, "paging-tlb") == [
        [[36884, 36888, 36984, 12388, 36892], {"hit": 3, "miss": 2}],
        [[12388, 28772, 36884, 12488], {"hit": 0, "miss": 4}]]
    assert _result(m5, "page-replacement") == {"lesson": [6, 6, 4], "hot page": [6, 5, 5]}
    assert _result(m5, "copy-on-write") == [[8, True], [12, True]]
    assert _result(m5, "oom-and-leaks") == [{"killed_hour": 4, "exit_code": 137},
                                            {"killed_hour": None, "used_mb": 400}]


def test_os_m5_the_rules_are_what_change_the_outcome():
    m5 = "os/m5-memory"
    vm = _worked(m5, "virtual-memory")
    assert vm["translate"]({0: 1}, 4095) == 8191 and vm["translate"]({0: 1}, 4096) == "segfault"
    pr = _worked(m5, "page-replacement")
    belady = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5]                  # FIFO gets worse with more frames
    assert pr["faults"](belady, 3, "fifo") == 9 and pr["faults"](belady, 4, "fifo") == 10
    assert pr["faults"](belady, 3, "optimal") <= pr["faults"](belady, 3, "lru")
    cow = _worked(m5, "copy-on-write")
    assert cow["snapshot"]([]) == [6, True]
    oom = _worked(m5, "oom-and-leaks")
    assert oom["run"](3, None) == {"killed_hour": None, "used_mb": 500}   # 15 reports: still under 512


def test_os_m6_worked_programs_end_with_the_results_the_lessons_describe():
    m6 = "os/m6-files-io"
    assert _result(m6, "file-descriptors") == [3, 3, "request 5: Too many open files", "ok, 3 open"]
    assert _result(m6, "io-models-epoll") == [{"select": 30, "epoll": 5}, [[3, 7], [1], [9, 2]]]
    assert _result(m6, "ipc") == ["done at tick 3", "hung: child blocked on chunk 4", "done at tick 9"]
    assert _result(m6, "page-cache-fsync") == [[], ["order1"], ["order1", "order2"]]


def test_os_m6_the_rules_are_what_change_the_outcome():
    m6 = "os/m6-files-io"
    fds = _worked(m6, "file-descriptors")
    assert fds["open_fd"]({1, 2}) == 0
    assert fds["serve"](4, False) == "ok, 7 open"                    # 3 + 4 leaked, still under 8
    ipc = _worked(m6, "ipc")
    assert ipc["run"](4, "wait") == "done at tick 4"                 # exactly fills the pipe, then exits
    cache = _worked(m6, "page-cache-fsync")
    assert cache["run"]([(0, "write", "a"), (30, "power cut", None)]) == ["a"]   # written back at 30 s


def test_os_m7_worked_programs_end_with_the_results_the_lessons_describe():
    m7 = "os/m7-python-bridge"
    assert _result(m7, "asyncio-event-loop") == [
        {"r1": 1, "r2": 2, "r3": 3, "/health": 3}, {"/health": 0, "r1": 1, "r2": 1, "r3": 1}]
    assert _result(m7, "choose-model") == {
        "partner API": "async def", "legacy DB": "thread", "image resize": "process pool"}
    assert _result(m7, "gil") == {"api": [900, 300, 300], "resize": [3000, 3000, 1000]}


def test_os_m7_the_rules_are_what_change_the_outcome():
    m7 = "os/m7-python-bridge"
    choose = _worked(m7, "choose-model")["choose"]
    assert choose({"cpu_ms": 50, "wait_ms": 50, "async_lib": False}) == "thread"   # a tie counts as waiting
    gil = _worked(m7, "gil")["elapsed"]
    assert gil([(100, 500), (100, 0)], "threads") == 600      # the longest job still bounds it


def test_os_m8_worked_programs_end_with_the_results_the_lessons_describe():
    m8 = "os/m8-practical-linux"
    assert _result(m8, "disk-memory-tools") == [["/var/log/app", 38], 47, 52]
    assert _result(m8, "namespaces-cgroups") == [
        {48213: 1, 48240: 2, 48241: 3}, "65 workers, 3900 MB: OOM-killed", "3 workers, 180 MB: ok"]
    assert _result(m8, "permissions") == [False, True, False, True, False]
    assert _result(m8, "process-tools") == ["worker.py", [812], ["812 still running", "812 gone"]]
    assert _result(m8, "slow-server-first-minute") == [
        ["CPU saturated, load rising"], ["dmesg: OOM killer at work", "low available memory"]]
    assert _result(m8, "systemd-journalctl") == [
        [["run 1 exited 1"], "failed"], [["run 1 exited 1", "run 2 exited 1"], "active"],
        [["run 1 exited 0"], "inactive"], ["DB_URL"]]


def test_os_m8_the_rules_are_what_change_the_outcome():
    m8 = "os/m8-practical-linux"
    perms = _worked(m8, "permissions")
    script = {"owner": "asha", "group": "dev", "mode": 0o750}
    assert perms["allowed"](script, "ben", ["dev"], "x") is True
    assert perms["allowed"](script, "eve", ["web"], "r") is False
    triage = _worked(m8, "slow-server-first-minute")["triage"]
    calm = {"cores": 8, "load": [1.0, 1.0, 1.0], "dmesg": "", "disk_util": 95, "avail_mb": 4000, "total_mb": 8000}
    assert triage(calm) == ["disk saturated"]
    sysd = _worked(m8, "systemd-journalctl")["supervise"]
    assert sysd([0, 0], "always") == [["run 1 exited 0", "run 2 exited 0"], "active"]


def test_os_m9_worked_programs_end_with_the_results_the_lessons_describe():
    m9 = "os/m9-getting-hired"
    assert _result(m9, "interview-map") == [
        {"missing": ["scope", "evidence", "tradeoff"], "in_order": True}, {"missing": [], "in_order": True}]
    assert _result(m9, "numericals") == {"fcfs": [{"P1": 0, "P2": 4, "P3": 6}, 3.33],
                                         "sjf": [{"P1": 0, "P3": 3, "P2": 5}, 2.67]}


def test_os_m9_the_rules_are_what_change_the_outcome():
    m9 = "os/m9-getting-hired"
    grade = _worked(m9, "interview-map")["grade"]
    assert grade([("tradeoff", "t"), ("scope", "s")]) == {"missing": ["mechanism", "evidence"], "in_order": False}
    schedule = _worked(m9, "numericals")["schedule"]
    assert schedule([("A", 3, 2)], "fcfs") == [{"A": 0}, 0.0]          # the CPU idles until A arrives


def test_net_m0_worked_programs_end_with_the_results_the_lessons_describe():
    F = 'networking/m0-start-here'
    assert _result(F, 'client-server') == ['steps 4-5: GET /menu -> 200', 'step 2, connect: nothing on 198.51.100.9:443', 'steps 4-5: GET /cart -> 404']
    assert _result(F, 'latency-bandwidth') == {'small calls': [3754, 3752, 154], '100 MB file': [8150, 4150]}
    assert _result(F, 'layers') == ['transport', 'application', 'none']
    assert _result(F, 'packets') == [685, {'small request': True, 'full-size packet': False, 'after lowering MTU': True}]


def test_net_m0_the_rules_are_what_change_the_outcome():
    F = 'networking/m0-start-here'
    site = _worked(F, "client-server")["open_site"]
    bad_cert = {"dns": {"a.example": "192.0.2.1"},
                "servers": {"192.0.2.1": {"ports": [443], "cert_ok": False, "routes": {}}}}
    assert site(bad_cert, "a.example", "/") == "step 3, secure: bad certificate"
    assert site(bad_cert, "b.example", "/") == "step 1, find: no address"
    lat = _worked(F, "latency-bandwidth")
    assert lat["dashboard_ms"](10, 100, 1, 100) == 1001            # round trips dominate small calls
    layers = _worked(F, "layers")["lowest_broken"]
    assert layers({"cable": False, "answers_ping": False, "open_ports": [], "http_status": 500}) == "link"
    pk = _worked(F, "packets")
    assert pk["packet_count"](1460, 1500) == 1 and pk["packet_count"](1461, 1500) == 2


def test_net_m1_worked_programs_end_with_the_results_the_lessons_describe():
    F = 'networking/m1-addresses'
    assert _result(F, 'cidr-subnets') == {'/28': 11, '/25': 123, 'need': 18, 'smallest fit': '/27'}
    assert _result(F, 'ip-addresses') == {'curl inside': '200 OK', 'health check': 'connection refused', 'with --host 0.0.0.0': '200 OK'}
    assert _result(F, 'mac-arp') == ['to aa:01: delivered', 'to aa:01: lost', 'to bb:02: delivered']
    assert _result(F, 'nat') == {'5432:5432': ['forwarded to 172.17.0.2:5432', 'forwarded to 172.17.0.2:5432'], '127.0.0.1:5432:5432': ['dropped', 'forwarded to 172.17.0.2:5432']}
    assert _result(F, 'ping-traceroute') == [['1 office router', '2 * * *', '3 backbone', '4 * * *'], '100% loss', 'connected']
    assert _result(F, 'routing') == {'before': 'eth0', 'hijacked': 'vpn0', 'fixed': ['eth0', 'vpn0'], 'database': 'eth1'}


def test_net_m1_the_rules_are_what_change_the_outcome():
    F = 'networking/m1-addresses'
    cidr = _worked(F, "cidr-subnets")
    assert cidr["usable"](16) == 65531 and cidr["smallest_fit"](11) == "/28" and cidr["smallest_fit"](12) == "/27"
    ip = _worked(F, "ip-addresses")["answers"]
    assert ip("0.0.0.0", "127.0.0.1") == "200 OK" and ip("0.0.0.0", "10.9.9.9") == "not this machine"
    nat = _worked(F, "nat")
    assert nat["arrive"](nat["rule"]("8080:8000"), "a scanner", 9999) == "dropped"
    assert nat["rule"]("8080:8000")["to"] == "172.17.0.2:8000"
    trace = _worked(F, "ping-traceroute")
    assert trace["tcp_check"](trace["PATH"], 22) == "refused"
    rt = _worked(F, "routing")
    assert rt["matches"]("10.0.1.42", "10.0.0.0/16") and not rt["matches"]("10.1.0.1", "10.0.0.0/16")
    assert rt["route"]([("0.0.0.0/0", "eth0", 100), ("0.0.0.0/0", "eth1", 10)], "8.8.8.8") == "eth1"


def test_net_m2_worked_programs_end_with_the_results_the_lessons_describe():
    F = 'networking/m2-transport'
    assert _result(F, 'connection-reuse') == [{'ms': 1550, 'TIME_WAIT': 10}, {'ms': 650, 'TIME_WAIT': 0}]
    assert _result(F, 'flow-congestion') == {'fresh ms': 600, 'warm ms': 240, '200 KB fresh trips': 4, 'cwnd 100 after a loss': 70}
    assert _result(F, 'ports-sockets') == [['socket 1', 'socket 2', 'socket 1'], 'stuck at webhook 14', 'all sent']
    assert _result(F, 'reliability') == {'short': [[2, 2], 'timeout, +200 ms'], 'long': [[2, 2, 2, 2, 2, 2], 'fast retransmit, +50 ms']}
    assert _result(F, 'tcp-vs-udp') == {'tcp': [[0, 300, 300, 300, 300, 300], 300], 'udp': [[0, 100, 150, 200, 250], 100]}
    assert _result(F, 'timeouts') == {'retry?': [True, False, True, False], 'ceilings': [100, 200, 400, 800, 1600, 2000], 'waits': [50, 180, 40]}
    assert _result(F, 'tcp-lifecycle') == [{'proxy': 'TIME_WAIT', 'db': 'CLOSED'}, {'lb': 'FIN_WAIT_2', 'api': 'CLOSE_WAIT'}, 466]


def test_net_m2_the_rules_are_what_change_the_outcome():
    F = 'networking/m2-transport'
    reuse = _worked(F, "connection-reuse")
    assert reuse["shared_client"](1) == reuse["client_per_request"](1) | {"TIME_WAIT": 0}
    flow = _worked(F, "flow-congestion")
    assert flow["round_trips"](14_600, 10) == 1 and flow["round_trips"](14_601, 10) == 2
    ports = _worked(F, "ports-sockets")["worker"]
    assert ports(10, False, 10) == "stuck at webhook 8" and ports(5, True, 4) == "all sent"
    rel = _worked(F, "reliability")
    assert rel["acks"]([2, 1, 3], 3) == [1, 3, 4]               # out of order, then caught up
    assert rel["recovery"]([2, 2, 2, 2], 50, 200) == "fast retransmit, +50 ms"
    udp = _worked(F, "tcp-vs-udp")
    assert udp["tcp_seen"](999, 300) == udp["TICKS"]            # nothing lost, nothing waits
    to = _worked(F, "timeouts")
    assert to["may_retry"]("PUT", 504, False) is True and to["may_retry"]("POST", 503, False) is False
    life = _worked(F, "tcp-lifecycle")["teardown"]
    assert life("api", "client", True)[1] == {"api": "TIME_WAIT", "client": "CLOSED"}


def test_net_m3_worked_programs_end_with_the_results_the_lessons_describe():
    F = 'networking/m3-dns'
    assert _result(F, 'dns') == [[['root', 'tld-com', 'ns1.example.net'], '198.51.100.42'], [[], 'temporary failure in name resolution']]
    assert _result(F, 'ttl-caching') == {'at 0 s': 'NXDOMAIN', 'at 60 and 1,799 s': ['NXDOMAIN', 'NXDOMAIN'], 'at 1,800 s': '203.0.113.20'}
    assert _result(F, 'dns-debugging') == {'host': 'NOERROR from 127.0.0.53', 'container, public': 'NOERROR from 8.8.8.8', 'container, private': 'NXDOMAIN from 8.8.8.8'}


def test_net_m3_the_rules_are_what_change_the_outcome():
    F = 'networking/m3-dns'
    dns = _worked(F, "dns")
    assert dns["resolve"]("api.example.com.", [53])[1] == "198.51.100.42"
    ttl = _worked(F, "ttl-caching")["lookup"]
    zone, cache = {"records": {"a.example": "192.0.2.1"}, "ttl": 60, "negative_ttl": 30}, {}
    assert ttl(cache, zone, "a.example", 0) == "192.0.2.1"
    zone["records"]["a.example"] = "192.0.2.2"
    assert ttl(cache, zone, "a.example", 59) == "192.0.2.1" and ttl(cache, zone, "a.example", 60) == "192.0.2.2"
    dbg = _worked(F, "dns-debugging")
    assert dbg["nameserver"]("nameserver 10.0.0.2", True) == "10.0.0.2"      # a real resolver works inside too


def test_net_m4_worked_programs_end_with_the_results_the_lessons_describe():
    F = 'networking/m4-http'
    assert _result(F, 'http-versions') == {'HTTP/1.1': {'done': {'R1': 3, 'R2': 2, 'R3': 2}, 'handshakes': 3}, 'HTTP/2': {'done': {'R1': 3, 'R2': 3, 'R3': 3}, 'handshakes': 1}, 'HTTP/3': {'done': {'R1': 3, 'R2': 2, 'R3': 2}, 'handshakes': 1}}
    assert _result(F, 'http-wire') == [400, 200, ['ok', 'fine']]
    assert _result(F, 'curl-debugging') == {'phases': {'dns': 10, 'tcp': 230, 'tls': 250, 'wait': 250}, 'biggest': 'tls', 'network ms': 728}
    assert _result(F, 'grpc-rest-graphql') == {'L4': {'pod-a': 9, 'pod-b': 0, 'pod-c': 0}, 'L7': {'pod-a': 3, 'pod-b': 3, 'pod-c': 3}}
    assert _result(F, 'realtime') == {'no heartbeat': 'closed at 90 s', 'ping every 25 s': 'open at 300 s', 'busy chat': 'open at 300 s'}


def test_net_m4_the_rules_are_what_change_the_outcome():
    F = 'networking/m4-http'
    hv = _worked(F, "http-versions")
    assert hv["finish"]("HTTP/3")["done"]["R2"] < hv["finish"]("HTTP/2")["done"]["R2"]
    wire = _worked(F, "http-wire")
    assert wire["request"]("/", "a.example") == "GET / HTTP/1.1\r\nHost: a.example\r\n\r\n"
    assert wire["split_bodies"]("HTTP/1.1 200 OK\r\nContent-Length: 0\r\n\r\n") == [""]
    curl = _worked(F, "curl-debugging")
    assert curl["biggest"](curl["phase_ms"](0.5, 0.51, 0.52, 0.53)) == "dns"
    lb = _worked(F, "grpc-rest-graphql")
    assert lb["l7"](4) == {"pod-a": 2, "pod-b": 1, "pod-c": 1}
    rt = _worked(F, "realtime")["survives"]
    assert rt([], 0, 60, 60) == "open at 60 s" and rt([], 0, 60, 61) == "closed at 60 s"


def test_net_m5_worked_programs_end_with_the_results_the_lessons_describe():
    F = 'networking/m5-tls-journey'
    assert _result(F, 'certificates') == ['ok', 'ok', 'name mismatch', 'certificate has expired']
    assert _result(F, 'tls') == {'round trips': {'1.2': 3, '1.3': 2, '0-RTT': 1}, 'accept all': 2, 'safe only': 0}
    assert _result(F, 'type-a-url') == {'cold': [['DNS', 'TCP', 'TLS 1.3', 'HTTP'], 612], 'Connection: close': [['TCP', 'TLS 1.3', 'HTTP'], 462], 'keep-alive': [['HTTP'], 162]}


def test_net_m5_the_rules_are_what_change_the_outcome():
    F = 'networking/m5-tls-journey'
    certs = _worked(F, "certificates")
    assert certs["handshake"]("api.example.com", 400) == "ok" and certs["handshake"]("api.example.com", 401) != "ok"
    certs["CHAIN"].clear()                            # without the intermediate, "Inter CA" is not a trusted root
    assert certs["handshake"]("api.example.com", 1) == "unknown issuer"
    tls = _worked(F, "tls")
    assert tls["server"]([("GET", "/menu"), ("POST", "/charge")], "safe only", []) == 0
    url = _worked(F, "type-a-url")["wait_ms"]
    assert url(False, True) == [["DNS", "HTTP"], 312]


def test_net_m6_worked_programs_end_with_the_results_the_lessons_describe():
    F = 'networking/m6-traffic-cloud'
    assert _result(F, 'cdn') == {'public': ['/account for ann', '/account for ann (from cache)', '/account for cy'], 'private': ['/account for ann', '/account for bo', '/account for cy']}
    assert _result(F, 'load-balancers') == {'tcp check': [200, 200, 500, 200, 200, 500], 'http check': [200, 200, 200, 200, 200, 200]}
    assert _result(F, 'proxies') == {'1M': 413, '10M': 200, 'app logs': '203.0.113.50'}
    assert _result(F, 'vpc-subnets') == {'test db': [True, 'out through the internet gateway'], 'api pod': [False, 'out through the NAT gateway'], 'lb': [True, 'out through the internet gateway']}


def test_net_m6_the_rules_are_what_change_the_outcome():
    F = 'networking/m6-traffic-cloud'
    cdn = _worked(F, "cdn")["edge"]
    cache: dict = {}
    assert cdn(cache, "/p", "ann", 0, "public, max-age=60") == "/p for ann"
    assert cdn(cache, "/p", "bo", 60, "public, max-age=60") == "/p for bo"     # expired at exactly 60 s
    lb = _worked(F, "load-balancers")
    assert lb["healthy"]({"port_open": False, "db_ok": True}, "http") is False
    px = _worked(F, "proxies")
    assert px["client_ip"]({"peer": "10.0.1.5", "headers": {}}) == "10.0.1.5"
    vpc = _worked(F, "vpc-subnets")
    assert vpc["outbound"]({"subnet": "public", "public_ip": False}) == "no way out"


def test_net_m7_worked_programs_end_with_the_results_the_lessons_describe():
    F = 'networking/m7-debug-hired'
    assert _result(F, 'cant-connect') == ['TCP: reached, nothing listening; check the app', 'TCP: dropped; check firewalls and routes', "all four steps pass; look at the app's own logs"]
    assert _result(F, 'interview-map') == {'hang': ['dns: dig api.example.com', 'tcp: nc -vz -w 3 api.example.com 443'], 'dns': ['dns: dig api.example.com']}
    assert _result(F, 'numericals') == {'/26': {'total': 64, 'usable': 62, 'aws usable': 59}, '10 MB': 850.0, 'https cold, warm': [160, 40], '4,000 km floor': 40.0}


def test_net_m7_the_rules_are_what_change_the_outcome():
    F = 'networking/m7-debug-hired'
    cc = _worked(F, "cant-connect")["diagnose"]
    assert cc({"dns": "NXDOMAIN", "tcp": "refused", "tls": "ok", "http": "200"}).startswith("DNS")   # first failure wins
    im = _worked(F, "interview-map")["walk"]
    assert len(im("something odd")) == 4 and len(im("certificate error")) == 3
    num = _worked(F, "numericals")
    assert num["subnet"](28) == {"total": 16, "usable": 14, "aws usable": 11}
    assert num["https_ms"](150, True) == 600


@pytest.mark.parametrize("folder, slug", LESSONS)
def test_practice_runs_pass_the_solution_and_fail_the_starter(client, folder, slug):
    raw = _raw(folder, slug)
    assert raw["format"] == "v3.1"
    block = raw["practice_scenario"]
    solved = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": block["solution"]})
    assert solved.status_code == 200, solved.text
    assert solved.json()["passed"] is True and solved.json()["passed_count"] == solved.json()["total_count"]
    started = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": block["starter"]})
    assert started.status_code == 200, started.text
    assert started.json()["passed"] is False


BAD = [
    ("os/m0-start-here", "what-an-os-does", ""),                                               # empty code
    ("os/m0-start-here", "what-an-os-does", "def grant_memory(requests, total):\n    return ['ñ']"),  # non-ASCII
    ("os/m0-start-here", "user-kernel-mode", "def outcome(ops, user)\n    return 'x'"),        # SyntaxError
    ("os/m0-start-here", "user-kernel-mode", "def outcome(ops, user):\n    return ops + user"),  # TypeError
    ("os/m0-start-here", "syscalls", "def count_writes(sizes, buffer_size):\n    while True:\n        pass"),  # never returns
    ("os/m0-start-here", "syscalls", "def count_writes(sizes, buffer_size):\n    return 1 / 0"),  # ZeroDivisionError
    ("os/m1-processes", "program-vs-process", ""),                                             # empty code
    ("os/m1-processes", "memory-layout", "def frames_needed(tree):\n    return frames_needed(tree)"),  # RecursionError
    ("os/m1-processes", "fork-exec-wait", "def pipeline(steps):\n    return ['ñ']"),            # non-ASCII
    ("os/m1-processes", "process-states", "def summarize(states)\n    return []"),             # SyntaxError
    ("os/m2-threads-scheduling", "concurrency-vs-parallelism", ""),                           # empty code
    ("os/m2-threads-scheduling", "context-switch", "def switch_cost(timeline, cost_us):\n    return timeline * 'x'"),  # TypeError
    ("os/m2-threads-scheduling", "process-vs-thread", "def scores_seen(kind, points):\n    return ['ñ']"),  # non-ASCII
    ("os/m2-threads-scheduling", "scheduling", "def rr_finish(jobs, quantum):\n    while jobs:\n        pass"),  # never returns
    ("os/m3-synchronization", "race-conditions", ""),                                        # empty code
    ("os/m3-synchronization", "producer-consumer", "def run_queue(events, maxsize):\n    return events[0][5]"),  # IndexError
    ("os/m3-synchronization", "mutex", "def lock_waits(hold_times):\n    return ['ñ']"),         # non-ASCII
    ("os/m3-synchronization", "semaphore", "def semaphore_log(events, permits)\n    return []"),  # SyntaxError
    ("os/m3-synchronization", "atomics-cas", "def save_all(version, edits):\n    return version + 'x'"),  # TypeError
    ("os/m4-deadlocks", "deadlock", "def deadlocked(waits):\n    while True:\n        pass"),  # never returns
    ("os/m4-deadlocks", "priority-inversion", "def high_wait(low_left, mediums, inherit):\n    return mediums / 0"),  # TypeError
    ("os/m5-memory", "virtual-memory", ""),                                                  # empty code
    ("os/m5-memory", "paging-tlb", "def translate_all(addresses, page_size, table):\n    return 1 // 0"),  # ZeroDivisionError
    ("os/m5-memory", "page-replacement", "def lru_hits(requests, size):\n    return ['ñ']"),     # non-ASCII
    ("os/m5-memory", "copy-on-write", "def pages_in_use(shared, writes)\n    return 0"),         # SyntaxError
    ("os/m5-memory", "oom-and-leaks", "def exit_reason(code):\n    return code + 'x'"),           # TypeError
    ("os/m6-files-io", "file-descriptors", ""),                                              # empty code
    ("os/m6-files-io", "io-models-epoll", "def socket_checks(n_conns, ready_counts, use_epoll):\n    return ['ñ']"),  # non-ASCII
    ("os/m6-files-io", "ipc", "def wire(commands):\n    return commands[5]"),               # IndexError
    ("os/m6-files-io", "page-cache-fsync", "def fsync_count(commit_ms, window_ms)\n    return 0"),  # SyntaxError
    ("os/m7-python-bridge", "asyncio-event-loop", ""),                                      # empty code
    ("os/m7-python-bridge", "choose-model", "def blocks_loop(endpoints):\n    return ['ñ']"),   # non-ASCII
    ("os/m7-python-bridge", "gil", "def batch_ms(report_ms, workers, kind):\n    return 1 / 0"),  # ZeroDivisionError
    ("os/m8-practical-linux", "disk-memory-tools", ""),                                     # empty code
    ("os/m8-practical-linux", "namespaces-cgroups", "def usable_cores(cpu_max, host_cores):\n    return int(cpu_max)"),  # ValueError
    ("os/m8-practical-linux", "permissions", "def mode_text(mode):\n    return ['ñ']"),       # non-ASCII
    ("os/m8-practical-linux", "process-tools", "def hungriest(rows, column)\n    return 0"),  # SyntaxError
    ("os/m8-practical-linux", "slow-server-first-minute", "def load_summary(load1, load5, load15, cores):\n    while True:\n        pass"),  # never returns
    ("os/m8-practical-linux", "systemd-journalctl", "def journal(entries, unit, since):\n    return entries + 1"),  # TypeError
    ("os/m9-getting-hired", "interview-map", "def reorder(answer):\n    return ['ñ']"),          # non-ASCII
    ("os/m9-getting-hired", "numericals", "def safe_sequence(available, allocation, need):\n    while True:\n        pass"),  # never returns
    ('networking/m0-start-here', 'client-server', ""),  # empty code
    ('networking/m0-start-here', 'latency-bandwidth', "def page_wait_ms(calls, rtt_ms, parallel):\n    return ['ñ']"),  # non-ASCII
    ('networking/m0-start-here', 'layers', "def can_route(kind, fields)\n    return 0"),  # SyntaxError
    ('networking/m0-start-here', 'packets', "def reassemble(packets):\n    while True:\n        pass"),  # never returns
    ('networking/m1-addresses', 'cidr-subnets', ""),  # empty code
    ('networking/m1-addresses', 'ip-addresses', "def ip_kind(ip):\n    return ['ñ']"),  # non-ASCII
    ('networking/m1-addresses', 'mac-arp', "def arp_lookup(cache, ip, now, ttl)\n    return 0"),  # SyntaxError
    ('networking/m1-addresses', 'nat', "def translate(conns, public_ip):\n    while True:\n        pass"),  # never returns
    ('networking/m1-addresses', 'ping-traceroute', "def ping_summary(times_ms, sent):\n    return undefined_name"),  # NameError
    ('networking/m1-addresses', 'routing', "def next_hop(table, ip):\n    return 1 / 0"),  # ZeroDivisionError
    ('networking/m2-transport', 'connection-reuse', ""),  # empty code
    ('networking/m2-transport', 'flow-congestion', "def send_plan(size, cwnd, rwnd, mss):\n    return ['ñ']"),  # non-ASCII
    ('networking/m2-transport', 'ports-sockets', "def demux(packets)\n    return 0"),  # SyntaxError
    ('networking/m2-transport', 'reliability', "def rto_waits(first_ms, tries, cap_ms):\n    while True:\n        pass"),  # never returns
    ('networking/m2-transport', 'tcp-vs-udp', "def shown(datagrams):\n    return undefined_name"),  # NameError
    ('networking/m2-transport', 'timeouts', "def allowed_retries(requests, failures, budget_pct):\n    return 1 / 0"),  # ZeroDivisionError
    ('networking/m2-transport', 'tcp-lifecycle', ""),  # empty code
    ('networking/m3-dns', 'dns', ""),  # empty code
    ('networking/m3-dns', 'ttl-caching', "def safe_swap_time(lowered_at, old_ttl, new_ttl):\n    return ['ñ']"),  # non-ASCII
    ('networking/m3-dns', 'dns-debugging', "def lookup_plan(conf, name)\n    return 0"),  # SyntaxError
    ('networking/m4-http', 'http-versions', ""),  # empty code
    ('networking/m4-http', 'http-wire', "def parse_head(text):\n    return ['ñ']"),  # non-ASCII
    ('networking/m4-http', 'curl-debugging', "def worst_growth(normal, now)\n    return 0"),  # SyntaxError
    ('networking/m4-http', 'grpc-rest-graphql', "def select(obj, fields):\n    while True:\n        pass"),  # never returns
    ('networking/m4-http', 'realtime', "def sse_events(text):\n    return undefined_name"),  # NameError
    ('networking/m5-tls-journey', 'certificates', ""),  # empty code
    ('networking/m5-tls-journey', 'tls', "def choose_suite(client, server):\n    return ['ñ']"),  # non-ASCII
    ('networking/m5-tls-journey', 'type-a-url', "def setup_rtts(urls)\n    return 0"),  # SyntaxError
    ('networking/m6-traffic-cloud', 'cdn', ""),  # empty code
    ('networking/m6-traffic-cloud', 'load-balancers', "def assign(open_counts, new):\n    return ['ñ']"),  # non-ASCII
    ('networking/m6-traffic-cloud', 'proxies', "def real_client(xff, peer, trusted)\n    return 0"),  # SyntaxError
    ('networking/m6-traffic-cloud', 'vpc-subnets', "def risks(hosts, routes):\n    while True:\n        pass"),  # never returns
    ('networking/m7-debug-hired', 'cant-connect', ""),  # empty code
    ('networking/m7-debug-hired', 'interview-map', "def feedback(parts):\n    return ['ñ']"),  # non-ASCII
    ('networking/m7-debug-hired', 'numericals', "def bdp(mbps, rtt_ms, mss)\n    return 0"),  # SyntaxError
    ("os/m1-processes", "signals", "def shutdown_report(seconds_left, grace):\n    return seconds_left[99]"),  # IndexError
]


@pytest.mark.parametrize("folder, slug, code", BAD)
def test_practice_runs_bad_answers_are_results(client, folder, slug, code):
    raw = _raw(folder, slug)
    r = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": code})
    assert r.status_code == 200, r.text
    assert r.json()["passed"] is False
