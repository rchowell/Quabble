# Ranks every word in assets/data/words.db by how common it is in English, for the solver's
# "best solutions" and difficulty ratings (never for validity). Writes data/word-ranks.tsv:
# word<TAB>rank, most frequent first; tied words share a rank; words wordfreq doesn't know are
# left out (unranked). wordfreq is no longer updated, so the pinned version is reproducible.
#
#   uv run --no-project --with wordfreq==3.1.1 python scripts/word-ranks.py
#
# Then run `npm run words:build`, which orders the word list by these ranks.
import sqlite3
from importlib.metadata import version
from pathlib import Path

from wordfreq import word_frequency

root = Path(__file__).resolve().parent.parent
db = sqlite3.connect(f"file:{root / 'assets/data/words.db'}?mode=ro", uri=True)
words = sorted(w for (w,) in db.execute("SELECT word FROM words"))
freq = {w: word_frequency(w.lower(), "en", wordlist="large") for w in words}
ranked = sorted((w for w in words if freq[w] > 0), key=lambda w: (-freq[w], w))
with open(root / "data/word-ranks.tsv", "w") as out:
    out.write(f"# wordfreq={version('wordfreq')} wordlist=large\n")
    rank = 0
    for i, w in enumerate(ranked):
        if i == 0 or freq[w] != freq[ranked[i - 1]]:
            rank = i + 1
        out.write(f"{w}\t{rank}\n")
print(f"ranked {len(ranked)} of {len(words)} words")
