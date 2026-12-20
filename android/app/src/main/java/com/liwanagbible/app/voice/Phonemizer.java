package com.liwanagbible.app.voice;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Turns English Bible text into the phonemes the downloadable Piper voices read.
 *
 * Words come from a pronunciation list (assets/voice/en-lexicon.txt, made by tools/voice/make-lexicon.py
 * from espeak-ng, which the voices were trained with). Nothing is skipped: numbers are spelled out,
 * possessives and words joined from known words are built from their parts, and anything else is
 * read letter by letter. The output matches what Piper itself feeds the voices: words separated by
 * spaces, clause marks kept, one string per sentence.
 *
 * Plain Java with no Android parts, so tools/voice can test it against espeak-ng on a computer.
 */
public final class Phonemizer {
    private final byte[] data;     // the lexicon file, "word\tphonemes\n" lines sorted by bytes
    private final int[] starts;    // byte offset of each line

    public Phonemizer(InputStream lexicon) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream(5 << 20);
        byte[] buf = new byte[1 << 16];
        for (int n; (n = lexicon.read(buf)) > 0; ) out.write(buf, 0, n);
        data = out.toByteArray();
        int lines = 0;
        for (byte b : data) if (b == '\n') lines++;
        starts = new int[lines];
        int k = 0, s = 0;
        for (int i = 0; i < data.length; i++) if (data[i] == '\n') { starts[k++] = s; s = i + 1; }
    }

    public int size() { return starts.length; }

    /** Phonemes for one lower-case word from the list, or null. */
    public String lookup(String word) {
        byte[] w = word.getBytes(StandardCharsets.UTF_8);
        int lo = 0, hi = starts.length - 1;
        while (lo <= hi) {
            int mid = (lo + hi) >>> 1, p = starts[mid], c = 0, i = 0;
            for (; ; i++, p++) {
                int a = i < w.length ? (w[i] & 0xff) : -1;
                int b = data[p] == '\t' ? -1 : (data[p] & 0xff);
                if (a != b) { c = Integer.compare(a, b); break; }
                if (a == -1) break;
            }
            if (c == 0) {
                int end = p + 1;
                while (data[end] != '\n') end++;
                return new String(data, p + 1, end - p - 1, StandardCharsets.UTF_8);
            }
            if (c < 0) hi = mid - 1; else lo = mid + 1;
        }
        return null;
    }

    private static final Pattern TOKEN = Pattern.compile(
        "(\\d{1,3}(?:,\\d{3})+|\\d+)(st|nd|rd|th)?|[a-z]+(?:'[a-z]+)*'?|[.?!]+|[,;:]|\\s+-+\\s+|--+|[\\u2013\\u2014()]");
    private static final String VOWELS = "aeiouyæɐɑɒɔəɘɚɛɜɞɤɨɪʉʊʌʏᵻøœɶ";

    /** One phoneme string per sentence. */
    public List<String> phonemize(String text) {
        String t = Normalizer.normalize(text, Normalizer.Form.NFD).replaceAll("\\p{M}", "")
            .replace('\u2019', '\'').replace('\u2018', '\'').replace("&", " and ").toLowerCase();
        List<String> sentences = new ArrayList<>();
        List<String> words = new ArrayList<>();   // each word, or a clause mark after \u0000
        Matcher m = TOKEN.matcher(t);
        while (m.find()) {
            String tok = m.group();
            if (m.group(1) != null) {
                String digits = m.group(1).replace(",", "");
                String spoken = digits.length() > 15 ? spell(digits) : numberWords(Long.parseLong(digits), m.group(2) != null);
                for (String w : spoken.split(" ")) words.add(w);
            } else if (Character.isLetter(tok.charAt(0))) {
                words.add(tok.replaceAll("^'+|'+$", ""));
            } else {
                char c = tok.trim().isEmpty() ? '-' : tok.trim().charAt(0);
                String mark = c == '.' || c == '?' || c == '!' ? (tok.contains("?") ? "?" : tok.contains("!") ? "!" : ".")
                    : c == ',' || c == ';' || c == ':' ? String.valueOf(c) : ",";
                words.add("\u0000" + mark);
                if (mark.equals(".") || mark.equals("?") || mark.equals("!")) flush(words, sentences);
            }
        }
        flush(words, sentences);
        return sentences;
    }

    private void flush(List<String> words, List<String> sentences) {
        // Words to sound units: a pair that espeak-ng runs together ("of the") is one unit.
        List<String> keys = new ArrayList<>(), units = new ArrayList<>();
        for (int i = 0; i < words.size(); i++) {
            String w = words.get(i);
            if (w.startsWith("\u0000") || w.isEmpty()) { keys.add(w); units.add(w); continue; }
            String next = i + 1 < words.size() ? words.get(i + 1) : null;
            String pair = next != null && !next.startsWith("\u0000") && !next.isEmpty() ? lookup(w + " " + next) : null;
            if (pair != null) { keys.add(w + " " + next); units.add(pair); i++; }
            else { keys.add(w); units.add(word(w)); }
        }
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < units.size(); i++) {
            String u = units.get(i);
            if (u.isEmpty()) continue;
            if (u.startsWith("\u0000")) {
                if (sb.length() == 0) continue;                      // a mark with no words before it
                sb.setLength(sb.length() - 1);
                if (".?!,;:".indexOf(sb.charAt(sb.length() - 1)) >= 0) sb.setLength(sb.length() - 1);
                sb.append(u.substring(1)).append(' ');
                continue;
            }
            String next = null;
            for (int j = i + 1; j < units.size(); j++) if (!units.get(j).isEmpty()) { next = units.get(j); break; }
            boolean end = next == null || next.startsWith("\u0000");
            boolean vowel = !end && startsWithVowel(next);
            // The form this word takes in the same place in the KJV, when the list has one.
            String placed = end ? lookup(keys.get(i) + "|e") : vowel ? lookup(keys.get(i) + "|v") : null;
            sb.append(placed != null ? placed : linked(u, end, vowel)).append(' ');
        }
        String s = sb.toString().trim();
        if (!s.isEmpty()) sentences.add(s);
        words.clear();
    }

    /** How espeak-ng joins a word it has no placed form for to what follows, in running speech. */
    static String linked(String u, boolean clauseEnd, boolean beforeVowel) {
        if (clauseEnd) return u.indexOf('ˈ') < 0 && u.indexOf('ˌ') >= 0 ? u.replaceFirst("ˌ", "ˈ") : u;
        if (!beforeVowel) return u;
        if (u.endsWith("ðə")) return u.substring(0, u.length() - 2) + "ðɪʲ";   // the apple
        if (u.equals("tə")) return "tʊ";                                         // to Israel
        if (u.endsWith("iː") || u.endsWith("i")) return u + "ʲ";                 // be it, any of
        if (u.endsWith("ɚ") || u.endsWith("ɜː")) return u + "ɹ";                // were in, over all
        return u;
    }

    private static boolean startsWithVowel(String ph) {
        for (int i = 0; i < ph.length(); i++) {
            char c = ph.charAt(i);
            if (c == 'ˈ' || c == 'ˌ') continue;
            return VOWELS.indexOf(c) >= 0;
        }
        return false;
    }

    /** Phonemes for one word, never empty. */
    String word(String w) {
        String p = lookup(w);
        if (p != null) return p;
        if (w.endsWith("'s") || w.endsWith("s'")) {                 // Egypt's, Moses'
            String base = w.endsWith("'s") ? w.substring(0, w.length() - 2) : w.substring(0, w.length() - 1);
            String b = lookup(base);
            if (b != null) return w.endsWith("s'") ? b : b + plural(b);
        }
        int apo = w.indexOf('\'');
        if (apo > 0) {                                                // other joined forms: read the parts
            StringBuilder sb = new StringBuilder();
            for (String part : w.split("'")) if (!part.isEmpty()) sb.append(word(part));
            return sb.toString();
        }
        String joined = compound(w);
        return joined != null ? joined : spell(w);
    }

    private static String plural(String ph) {
        char last = ph.charAt(ph.length() - 1);
        if ("szʃʒ".indexOf(last) >= 0 || ph.endsWith("tʃ") || ph.endsWith("dʒ")) return "ᵻz";
        if ("ptkfθ".indexOf(last) >= 0) return "s";
        return "z";
    }

    /** A word made of known words (fewest parts, each at least 3 letters), or null. */
    private String compound(String w) {
        int n = w.length();
        if (n < 6) return null;
        int[] best = new int[n + 1];
        int[] from = new int[n + 1];
        String[] ph = new String[n + 1];
        java.util.Arrays.fill(best, Integer.MAX_VALUE);
        best[0] = 0;
        for (int i = 0; i < n; i++) {
            if (best[i] == Integer.MAX_VALUE) continue;
            for (int j = Math.min(n, i + 20); j >= i + 3; j--) {
                if (best[i] + 1 >= best[j]) continue;
                String p = lookup(w.substring(i, j));
                if (p != null) { best[j] = best[i] + 1; from[j] = i; ph[j] = p; }
            }
        }
        if (best[n] == Integer.MAX_VALUE || best[n] > 4) return null;
        StringBuilder sb = new StringBuilder();
        for (int j = n; j > 0; j = from[j]) sb.insert(0, ph[j]);
        return sb.toString();
    }

    /** Letter by letter, for anything else. */
    private String spell(String w) {
        StringBuilder sb = new StringBuilder();
        for (char c : w.toCharArray()) {
            String p = Character.isDigit(c) ? lookup(ONES[c - '0']) : lookup(String.valueOf(c));
            if (p != null) sb.append(sb.length() > 0 ? " " : "").append(p);
        }
        return sb.toString();
    }

    private static final String[] ONES = {"zero", "one", "two", "three", "four", "five", "six", "seven", "eight",
        "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"};
    private static final String[] TENS = {"", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"};
    private static final String[] BIG = {"", "thousand", "million", "billion", "trillion"};

    /** 144000 -> "one hundred forty four thousand"; with ordinal, 3 -> "third". */
    static String numberWords(long n, boolean ordinal) {
        String s;
        if (n == 0) s = "zero";
        else {
            List<String> parts = new ArrayList<>();
            for (int g = 0; n > 0; g++, n /= 1000) {
                int k = (int) (n % 1000);
                if (k == 0) continue;
                StringBuilder b = new StringBuilder();
                if (k >= 100) b.append(ONES[k / 100]).append(" hundred");
                int r = k % 100;
                if (r > 0) {
                    if (b.length() > 0) b.append(' ');
                    if (r < 20) b.append(ONES[r]);
                    else { b.append(TENS[r / 10]); if (r % 10 > 0) b.append(' ').append(ONES[r % 10]); }
                }
                if (g > 0) b.append(' ').append(BIG[g]);
                parts.add(0, b.toString());
            }
            s = String.join(" ", parts);
        }
        if (!ordinal) return s;
        int sp = s.lastIndexOf(' ');
        String last = s.substring(sp + 1), head = s.substring(0, sp + 1);
        switch (last) {
            case "one": last = "first"; break;
            case "two": last = "second"; break;
            case "three": last = "third"; break;
            case "five": last = "fifth"; break;
            case "eight": last = "eighth"; break;
            case "nine": last = "ninth"; break;
            case "twelve": last = "twelfth"; break;
            default: last = last.endsWith("y") ? last.substring(0, last.length() - 1) + "ieth" : last + "th";
        }
        return head + last;
    }
}
