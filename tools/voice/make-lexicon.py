#!/usr/bin/env python3
"""Build the pronunciation list (lexicon) that the app's downloadable English voices read with.

The voices (Piper, run by sherpa-onnx 2.x) turn words into sounds only through a lexicon,
and skip any word that is missing. This script makes one that covers every word of the
bundled KJV, in the way the voices were trained to say them, plus a general English word list.

Pronunciations come from espeak-ng through the piper-tts package (pip install piper-tts),
which is what the voices were trained with. It runs only here, at build time; nothing of
espeak-ng ships in the app.

1. Word pairs that espeak-ng runs together ("of the", "in the") are found, then each KJV
   verse is read clause by clause, and each word or pair takes the pronunciation it gets
   most often in context (so "the" and "a" come out reduced).
2. Words that could not be lined up are read on their own.
3. A general word list (the words of sherpa-onnx's lexicon-en-us.txt) is read word by word,
   so other English Bibles are covered too.

Usage: python3 make-lexicon.py www/data/kjv.json lexicon-en-us.txt android/app/src/main/assets/voice/en-lexicon.txt
(lexicon-en-us.txt: https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/lexicon-en-us.txt)
"""
import collections, json, re, sys, unicodedata
from piper_tts.phonemize_espeak import EspeakPhonemizer
from piper_tts import espeakbridge

WORD = re.compile(r"[A-Za-z]+(?:['’][A-Za-z]+)*")
SPLIT = re.compile(r"[,.;:?!]+")


def norm(w):
    return w.lower().replace('’', "'")


def ipa(s):
    """Phonemes for one word, decomposed into single codepoints as the voices' tokens are."""
    return unicodedata.normalize('NFD', re.sub(r"\([^)]+\)", "", s))


def verses_of(kjv):
    out = []
    def walk(o):
        if isinstance(o, str): out.append(o)
        elif isinstance(o, list):
            for x in o: walk(x)
        elif isinstance(o, dict):
            for k, v in o.items():
                if k not in ('id', 'name', 'short', 'lang', 'dir', 'n', 'title'): walk(v)
    walk(kjv['books'])
    return out


VOWEL_START = set('aeiouyæɐɑɒɔəɘɚɛɜɞɤɨɪʉʊʌʏᵻøœɶ')


def starts_vowel(ph):
    ph = ph.lstrip('ˈˌ')
    return bool(ph) and ph[0] in VOWEL_START


def alone(word):
    """espeak-ng reading of one word on its own; None when it doesn't come out as one word."""
    cl = espeakbridge.get_phonemes(word)
    ph = ' '.join(re.sub(r"\([^)]+\)", "", c[0]) for c in cl).split()
    return ph[0] if len(ph) == 1 else None


def merges(bigrams):
    """Word pairs that espeak-ng runs together into one sound unit ("of the" -> "ʌvðə")."""
    out = {}
    for a, b in bigrams:
        ph = ' '.join(re.sub(r"\([^)]+\)", "", c[0]) for c in espeakbridge.get_phonemes(f'{a} {b} man')).split()
        if len(ph) == 2: out[(a, b)] = ph[0]
    return out


def units(words, pairs):
    """Group a clause's words into the units espeak-ng reads: single words or merged pairs."""
    out, i = [], 0
    while i < len(words):
        if i + 1 < len(words) and (words[i], words[i + 1]) in pairs:
            out.append(words[i] + ' ' + words[i + 1]); i += 2
        else:
            out.append(words[i]); i += 1
    return out


def main(kjv_path, shared_path, out_path):
    EspeakPhonemizer()
    espeakbridge.set_voice('en-us')
    verses = verses_of(json.load(open(kjv_path, encoding='utf-8')))
    seen, bigrams = collections.Counter(), collections.Counter()
    clauses_of = []
    for v in verses:
        ws = [norm(w) for w in WORD.findall(v)]
        for w in ws: seen[w] += 1
        for p in SPLIT.split(v):
            pw = [norm(w) for w in WORD.findall(p)]
            for a, b in zip(pw, pw[1:]): bigrams[(a, b)] += 1
    pairs = merges([k for k, c in bigrams.items() if c >= 10])
    ctx = collections.defaultdict(collections.Counter)    # unit -> pronunciations anywhere
    by = collections.defaultdict(collections.Counter)     # (unit, where) -> pronunciations
    aligned = total = 0
    for v in verses:
        clauses = espeakbridge.get_phonemes(v)
        parts = [p for p in SPLIT.split(v) if WORD.search(p)]
        if len(parts) != len(clauses): continue
        for p, (ph, _t, _e) in zip(parts, clauses):
            us = units([norm(w) for w in WORD.findall(p)], pairs)
            ps = re.sub(r"\([^)]+\)", "", ph).split()
            total += 1
            if len(us) == len(ps):
                aligned += 1
                for i, (u, q) in enumerate(zip(us, ps)):
                    ctx[u][q] += 1
                    # where: e = last in its clause, v = before a vowel, c = before a consonant
                    where = 'e' if i == len(ps) - 1 else 'v' if starts_vowel(ps[i + 1]) else 'c'
                    by[(u, where)][q] += 1
    lex, src = {}, collections.Counter()

    def best(u):
        """Before a consonant is the plain form; the forms before a vowel and at a clause's end
        are kept as "unit|v" and "unit|e" so the app can use them in the same places."""
        plain = by.get((u, 'c')) or ctx[u]
        lex[u] = plain.most_common(1)[0][0]
        for where in 've':
            if (u, where) in by: lex[u + '|' + where] = by[(u, where)].most_common(1)[0][0]

    for (a, b), q in pairs.items():
        key = a + ' ' + b
        if key in ctx: best(key)
        else: lex[key] = q
        src['merged pairs'] += 1
    for w in seen:
        if w in ctx: best(w); src['kjv in context'] += 1
        else:
            q = alone(w)
            if q: lex[w] = q; src['kjv alone'] += 1
            else: src['kjv failed'] += 1; print('no pronunciation:', w, file=sys.stderr)
    for line in open(shared_path, encoding='utf-8'):
        if line.startswith('#') or '||' not in line: continue
        w = line.split('||')[0].strip()
        if ' ' in w or w in lex or not re.fullmatch(r"[a-z]+(?:'[a-z]+)*", w): continue
        q = alone(w)
        if q: lex[w] = q; src['general'] += 1
    # One line per word, word pair or placed form, "word<TAB>phonemes", sorted by bytes so the app can binary-search it.
    with open(out_path, 'w', encoding='utf-8', newline='\n') as f:
        for w in sorted(lex, key=lambda x: x.encode('utf-8')): f.write(f'{w}\t{ipa(lex[w])}\n')
    print(dict(src), 'total', len(lex), 'kjv words', len(seen), f'clauses lined up {aligned}/{total}')


if __name__ == '__main__':
    main(*sys.argv[1:4])
