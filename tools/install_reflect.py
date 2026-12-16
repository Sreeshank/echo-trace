"""Optional local Windows CPU runtime, with SHA-256 checks on both downloads."""

import hashlib
import os
import shutil
import urllib.request
import zipfile
from pathlib import Path

folder = Path(".hindsight/reflect")
folder.mkdir(parents=True, exist_ok=True)


def download(url, dest, sha):
    path = folder / dest

    def valid(file):
        with file.open("rb") as source:
            return hashlib.file_digest(source, "sha256").hexdigest() == sha

    if path.exists() and valid(path):
        return path
    partial = path.with_suffix(".part")
    with (
        urllib.request.urlopen(url, timeout=150) as response,
        partial.open("wb") as out,
    ):
        shutil.copyfileobj(response, out, length=1024 * 1024)
    if not valid(partial):
        raise ValueError("Checksum failed for " + dest)
    os.replace(partial, path)
    return path


if __name__ == "__main__":
    binary = download(
        "https://github.com/ggml-org/llama.cpp/releases/download/b13385/llama-b13385-bin-win-cpu-x64.zip",
        "runtime.zip",
        "151375d72b371fdc4b8eb3c888eae307a38db0a0e37b75c33dfb552edd80ff59",
    )
    with zipfile.ZipFile(binary) as bundle:
        bundle.extractall(folder / "bin")
    print("Verified llama.cpp b13385", flush=True)
    download(
        "https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/resolve/main/Qwen3-1.7B-Q8_0.gguf",
        "qwen.gguf",
        "061b54daade076b5d3362dac252678d17da8c68f07560be70818cace6590cb1a",
    )
    print("Verified Qwen3 1.7B Q8", flush=True)
