package com.liwanagbible.app.voice;

import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioTrack;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.k2fsa.sherpa.onnx.GeneratedAudio;
import com.k2fsa.sherpa.onnx.GenerationConfig;
import com.k2fsa.sherpa.onnx.OfflineTts;
import com.k2fsa.sherpa.onnx.OfflineTtsConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsModelConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsVitsModelConfig;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Free English voices the user can download once and use offline (Piper voices, public domain),
 * read by the sherpa-onnx engine on the phone itself.
 *
 * Each voice is one file from a fixed address, checked against its known SHA-256 before use.
 * Text becomes phonemes through {@link Phonemizer}; the engine turns them into sound, which is
 * played here. Nothing is sent anywhere while speaking.
 */
@CapacitorPlugin(name = "LightVoices")
public class LightVoicesPlugin extends Plugin {

    /** id, name, w = woman or m = man, size in bytes, SHA-256. All are public domain (see MODEL_CARD of each). */
    private static final String[][] VOICES = {
        {"kristin", "Kristin", "w", "63531507", "f9a5c375c70ddc33ccdb3969c76a4d7cc5255ac08119a312b0034a1d07041be6"},
        {"ljspeech", "Linda", "w", "63531507", "8ceba58a4b540d4e7e7e24ad079cf0d92762a4fd334e059f12940787c6c37b3d"},
        {"norman", "Norman", "m", "63531507", "fa06b6b8b280e176b17f8424e05ca12d0223eeac9a31c87230937fe7120fbe2a"},
    };
    private static final String URL_FMT = "https://huggingface.co/csukuangfj/vits-piper-en_US-%1$s-medium/resolve/main/en_US-%1$s-medium.onnx";
    private static final long SPARE_BYTES = 100L << 20;   // leave the phone this much room after a download

    private final ExecutorService speech = Executors.newSingleThreadExecutor();
    private final ExecutorService downloads = Executors.newSingleThreadExecutor();
    private final Map<String, Boolean> cancelled = new ConcurrentHashMap<>();
    private final AtomicInteger turn = new AtomicInteger();
    private volatile Phonemizer phonemizer;
    private OfflineTts engine;          // used only on the speech thread
    private String engineVoice;
    private volatile AudioTrack track;

    private static String[] find(String id) {
        for (String[] v : VOICES) if (v[0].equals(id)) return v;
        return null;
    }

    private File dir() {
        File d = new File(getContext().getFilesDir(), "voices");
        if (!d.exists()) d.mkdirs();
        return d;
    }

    private File fileOf(String id) { return new File(dir(), id + ".onnx"); }

    private boolean installed(String[] v) {
        File f = fileOf(v[0]);
        return f.isFile() && f.length() == Long.parseLong(v[3]);
    }

    @PluginMethod
    public void catalog(PluginCall call) {
        JSArray list = new JSArray();
        for (String[] v : VOICES) {
            JSObject o = new JSObject();
            o.put("id", v[0]);
            o.put("name", v[1]);
            o.put("gender", v[2]);
            o.put("bytes", Long.parseLong(v[3]));
            o.put("installed", installed(v));
            o.put("downloading", cancelled.containsKey(v[0]));
            list.put(o);
        }
        JSObject ret = new JSObject();
        ret.put("voices", list);
        call.resolve(ret);
    }

    @PluginMethod
    public void download(PluginCall call) {
        String[] v = find(call.getString("id", ""));
        if (v == null) { call.reject("unknown voice", "unknown"); return; }
        if (installed(v)) { call.resolve(); return; }
        if (cancelled.putIfAbsent(v[0], false) != null) { call.reject("already downloading", "busy"); return; }
        downloads.execute(() -> {
            String code = fetch(v);
            cancelled.remove(v[0]);
            if (code == null) call.resolve(); else call.reject(code, code);
        });
    }

    /** Downloads one voice; returns null when done, or why it stopped. */
    private String fetch(String[] v) {
        long size = Long.parseLong(v[3]);
        if (dir().getUsableSpace() < size + SPARE_BYTES) return "space";
        File part = new File(dir(), v[0] + ".part");
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(String.format(URL_FMT, v[0])).openConnection();
            c.setInstanceFollowRedirects(true);
            c.setConnectTimeout(20000);
            c.setReadTimeout(30000);
            if (c.getResponseCode() != 200) return "network";
            MessageDigest sha = MessageDigest.getInstance("SHA-256");
            long got = 0, shown = 0;
            byte[] buf = new byte[1 << 16];
            try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(part)) {
                for (int n; (n = in.read(buf)) > 0; ) {
                    if (Boolean.TRUE.equals(cancelled.get(v[0]))) { part.delete(); return "cancelled"; }
                    got += n;
                    if (got > size) { part.delete(); return "check"; }
                    out.write(buf, 0, n);
                    sha.update(buf, 0, n);
                    if (got - shown > (1 << 20) || got == size) {
                        shown = got;
                        JSObject p = new JSObject();
                        p.put("id", v[0]);
                        p.put("done", got);
                        p.put("total", size);
                        notifyListeners("progress", p);
                    }
                }
            }
            StringBuilder hex = new StringBuilder();
            for (byte b : sha.digest()) hex.append(String.format("%02x", b));
            if (got != size || !hex.toString().equals(v[4])) { part.delete(); return "check"; }
            File done = fileOf(v[0]);
            if (!part.renameTo(done)) { part.delete(); return "check"; }
            return null;
        } catch (Exception e) {
            part.delete();
            return "network";
        } finally {
            if (c != null) c.disconnect();
        }
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        String id = call.getString("id", "");
        if (cancelled.containsKey(id)) cancelled.put(id, true);
        call.resolve();
    }

    @PluginMethod
    public void remove(PluginCall call) {
        String[] v = find(call.getString("id", ""));
        if (v == null) { call.reject("unknown voice", "unknown"); return; }
        turn.incrementAndGet();
        haltAudio();
        speech.execute(() -> {
            if (v[0].equals(engineVoice)) { engine.release(); engine = null; engineVoice = null; }
            fileOf(v[0]).delete();
            call.resolve();
        });
    }

    /** Reads text aloud with a downloaded voice; resolves when it has been heard to the end. */
    @PluginMethod
    public void speak(PluginCall call) {
        String[] v = find(call.getString("voice", ""));
        String text = call.getString("text", "");
        float rate = call.getFloat("rate", 1f);
        if (v == null || !installed(v)) { call.reject("voice not downloaded", "missing"); return; }
        int my = turn.incrementAndGet();
        haltAudio();
        speech.execute(() -> {
            try {
                String result = say(v[0], text, Math.max(0.5f, Math.min(1.5f, rate)), my);
                if (result == null) call.resolve(); else call.reject(result, result);
            } catch (Throwable e) {
                call.reject("voice error", "error");
            }
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        turn.incrementAndGet();
        haltAudio();
        call.resolve();
    }

    private void haltAudio() {
        AudioTrack t = track;
        if (t != null) { try { t.pause(); t.flush(); } catch (Exception ignored) {} }
    }

    /** On the speech thread. Returns null when finished, "stopped" when another call took over. */
    private String say(String id, String text, float rate, int my) throws Exception {
        if (phonemizer == null) {
            try (InputStream in = getContext().getAssets().open("voice/en-lexicon.txt")) { phonemizer = new Phonemizer(in); }
        }
        if (!id.equals(engineVoice)) {
            if (engine != null) { engine.release(); engine = null; engineVoice = null; }
            File tokens = new File(dir(), "tokens.txt");
            if (!tokens.isFile()) {
                try (InputStream in = getContext().getAssets().open("voice/tokens.txt"); OutputStream out = new FileOutputStream(tokens)) {
                    byte[] buf = new byte[4096];
                    for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
                }
            }
            OfflineTtsVitsModelConfig vits = new OfflineTtsVitsModelConfig();
            vits.setModel(fileOf(id).getAbsolutePath());
            vits.setTokens(tokens.getAbsolutePath());
            OfflineTtsModelConfig model = new OfflineTtsModelConfig();
            model.setVits(vits);
            model.setNumThreads(Math.max(1, Math.min(4, Runtime.getRuntime().availableProcessors() / 2)));
            model.setDebug(false);
            OfflineTtsConfig config = new OfflineTtsConfig();
            config.setModel(model);
            engine = new OfflineTts(null, config);
            engineVoice = id;
        }
        if (my != turn.get()) return "stopped";
        List<String> sentences = phonemizer.phonemize(text);
        int rateHz = engine.sampleRate();
        AudioTrack t = trackFor(rateHz);
        long frames = 0, start = t.getPlaybackHeadPosition() & 0xffffffffL;
        for (String s : sentences) {
            if (my != turn.get()) return "stopped";
            GenerationConfig g = new GenerationConfig();
            g.setSid(0);
            g.setSpeed(rate);
            // Not used by these voices; set to empty values rather than left unset for the native side.
            g.setReferenceAudio(new float[0]);
            g.setReferenceText("");
            g.setExtra(new java.util.HashMap<>());
            int[] cps = s.codePoints().toArray();
            g.setPhonemeCodepoints(new int[][] {cps});
            GeneratedAudio audio = engine.generateWithConfig("", g);
            if (my != turn.get()) return "stopped";
            float[] pcm = audio.getSamples();
            if (t.getPlayState() != AudioTrack.PLAYSTATE_PLAYING) t.play();
            for (int off = 0; off < pcm.length; ) {
                if (my != turn.get()) return "stopped";
                int n = t.write(pcm, off, Math.min(4096, pcm.length - off), AudioTrack.WRITE_BLOCKING);
                if (n <= 0) return "error";
                off += n;
            }
            frames += pcm.length;
        }
        // Wait until the last sound has actually been played.
        while (my == turn.get() && ((t.getPlaybackHeadPosition() & 0xffffffffL) - start) < frames) Thread.sleep(20);
        return my == turn.get() ? null : "stopped";
    }

    private AudioTrack trackFor(int rateHz) {
        AudioTrack t = track;
        if (t != null && t.getSampleRate() == rateHz) {
            // After a stop the track was paused and emptied; start counting from a clean state.
            if (t.getPlayState() != AudioTrack.PLAYSTATE_PLAYING) { t.release(); t = null; }
            else return t;
        } else if (t != null) t.release();
        int min = AudioTrack.getMinBufferSize(rateHz, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_FLOAT);
        t = new AudioTrack.Builder()
            .setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
            .setAudioFormat(new AudioFormat.Builder()
                .setEncoding(AudioFormat.ENCODING_PCM_FLOAT)
                .setSampleRate(rateHz)
                .setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
            .setBufferSizeInBytes(Math.max(min, rateHz * 4 / 2))
            .setTransferMode(AudioTrack.MODE_STREAM)
            .build();
        track = t;
        return t;
    }

    @Override
    protected void handleOnDestroy() {
        turn.incrementAndGet();
        AudioTrack t = track;
        if (t != null) { try { t.release(); } catch (Exception ignored) {} track = null; }
        speech.execute(() -> { if (engine != null) { engine.release(); engine = null; engineVoice = null; } });
        speech.shutdown();
        downloads.shutdown();
    }
}
