"""Reassemble and verify the two optional source models."""
from pathlib import Path
from hashlib import sha256

root = Path(__file__).resolve().parent
for name, digest in [
    ("Lunapost.blend", "0c9ae6ce2184a80994b83c19cd01a7bbb7011f38d933b29889d0c980a123d260"),
    ("Lunapost_Luna.glb", "b53509cfbd5b995d86741ffd12c393f0166af18a0e0a3b6bd7d8393a9cf2ea58"),
]:
    target = root / name
    if not target.exists():
        data = b"".join((root / f"{name}.part{i:02}").read_bytes() for i in range(3))
        if sha256(data).hexdigest() != digest:
            raise ValueError(f"Incomplete or corrupt parts for {name}")
        with target.open("xb") as out:
            out.write(data)
    if sha256(target.read_bytes()).hexdigest() != digest:
        raise ValueError(f"Unexpected existing file, left unchanged: {target}")
    print("Verified", name)
