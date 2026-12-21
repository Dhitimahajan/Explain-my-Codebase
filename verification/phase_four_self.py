"""Exercise the current tracked source without copying or executing scanned code."""
import os
import subprocess
import sys
import time
from pathlib import Path
from unittest.mock import patch

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/"backend"))
from app.api import routes_repo, routes_chat
from app.core import llm_service


def main():
    tracked=set(subprocess.check_output(["git","ls-files"],cwd=ROOT,text=True).splitlines())
    walk=os.walk

    def tracked_walk(path):
        for base,dirs,files in walk(path):
            rel=Path(base).relative_to(ROOT)
            dirs[:]=[d for d in dirs if any(f.startswith((rel/d).as_posix()+"/") for f in tracked)]
            yield base,dirs,[f for f in files if (rel/f).as_posix() in tracked]

    started=time.perf_counter()
    with patch.object(routes_repo,"LOCAL_REPO_ROOT",str(ROOT)),patch("os.walk",tracked_walk):
        data=routes_repo.analyze(routes_repo.IngestRequest(local_path=str(ROOT)),"fixture")
    elapsed=time.perf_counter()-started
    index=data["architecture"]["index"]
    print("Seconds",round(elapsed,2),"files",len(index["files"]),"chunks",data["total_chunks"],
          "symbols",len(index["symbols"]),"edges",len(index["edges"]),"warnings",sum("warning" in f for f in index["files"]),"truncated",index["truncated"])
    print("Warnings",[f["path"] for f in index["files"] if "warning" in f])
    for file in ["backend/app/api/routes_repo.py","frontend/src/Workspace.tsx","backend/app/static/lab.js"]:
        assert any(s["path"]==file for s in index["symbols"]), file
    assert any(e["target"]=="backend/app/core/intelligence.py" for e in index["edges"])
    svc=llm_service.llm_service
    with patch.object(svc,"openai_client",None),patch.object(svc,"anthropic_client",None):
        for query,target in [("Where is build_index defined in intelligence.py?","intelligence.py"),
                             ("What does mountLab do in lab.js?","lab.js"),
                             ("Explain Workspace.tsx","Workspace.tsx")]:
            started=time.perf_counter()
            response=routes_chat.chat_with_codebase(routes_chat.ChatQueryRequest(repo_id=data["repo_id"],query=query),"fixture")
            print(target,"ms",round(1000*(time.perf_counter()-started),2),[r["preview"] for r in response["citations"]])
            assert response["citations"][0]["file_path"].endswith(target)
    print("Tracked full-stack source smoke passed")


if __name__=="__main__":
    main()
