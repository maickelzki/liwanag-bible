import com.liwanagbible.app.voice.Phonemizer;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;

/**
 * Build check for the downloadable voices' text reader (run by the GitHub build):
 *   every KJV word is in the pronunciation list, every verse turns into sounds the voices know,
 *   and a few known verses, numbers and names come out as expected.
 * Usage: java PhonemizerCheck en-lexicon.txt tokens.txt verses.txt
 */
public class PhonemizerCheck {
    public static void main(String[] a) throws Exception {
        Phonemizer p = new Phonemizer(new FileInputStream(a[0]));
        Set<Integer> known = new HashSet<>();
        for (String line : Files.readAllLines(Paths.get(a[1]), StandardCharsets.UTF_8)) {
            int sp = line.lastIndexOf(' ');
            String tok = sp <= 0 ? " " : line.substring(0, sp);
            known.add(tok.codePointAt(0));
        }
        known.add((int) ' ');
        int verses = 0, missingWords = 0, badSounds = 0, empty = 0;
        Set<String> missing = new TreeSet<>();
        for (String v : Files.readAllLines(Paths.get(a[2]), StandardCharsets.UTF_8)) {
            verses++;
            for (String w : v.toLowerCase().replace('\u2019', '\'').split("[^a-z']+")) {
                w = w.replaceAll("^'+|'+$", "");
                if (!w.isEmpty() && p.lookup(w) == null) { missingWords++; missing.add(w); }
            }
            List<String> s = p.phonemize(v);
            if (s.isEmpty()) empty++;
            for (String x : s) for (int cp : x.codePoints().toArray()) if (!known.contains(cp)) badSounds++;
        }
        String[][] expect = {
            {"In the beginning God created the heaven and the earth.", "ɪnðə bɪɡˈɪnɪŋ ɡˈɑːd kɹiːʲˈeɪɾᵻd ðə hˈɛvən ænd ðɪʲ ˈɜːθ."},
            {"And they sung as it were a new song before the throne: 144,000.", null},
            {"Mahershalalhashbaz", null},
        };
        int bad = 0;
        String first = String.join(" | ", p.phonemize(expect[0][0]));
        if (!first.equals(java.text.Normalizer.normalize(expect[0][1], java.text.Normalizer.Form.NFD))) { bad++; System.out.println("Genesis 1:1 came out as: " + first); }
        String num = String.join(" | ", p.phonemize(expect[1][0]));
        if (!num.contains("θˈaʊzənd")) { bad++; System.out.println("144,000 came out as: " + num); }
        String name = String.join(" | ", p.phonemize(expect[2][0]));
        if (name.isEmpty()) { bad++; System.out.println("an unknown name was dropped"); }
        System.out.println("verses " + verses + ", words missing from the list " + missingWords + ", unknown sounds " + badSounds
            + ", empty verses " + empty + ", failed examples " + bad + (missing.isEmpty() ? "" : " " + missing));
        if (missingWords + badSounds + empty + bad > 0) System.exit(1);
    }
}
