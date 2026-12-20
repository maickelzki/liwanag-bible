package com.liwanagbible.app;

import android.appwidget.AppWidgetManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Intent;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.Voice;
import android.net.Uri;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.List;
import java.util.Set;

/**
 * Helps the user get a text-to-speech voice when the phone has none for the Bible's language.
 * Opens the phone's own "install voice data" screen, or its text-to-speech settings, or the
 * store page of a speech engine when the phone has no engine at all.
 */
@CapacitorPlugin(name = "VoiceSetup")
public class VoiceSetupPlugin extends Plugin {

    private static final String ENGINE_PACKAGE = "com.google.android.tts";
    private static final String TEST_BUILDS_PAGE = "https://github.com/maickelzki/liwanag-bible/releases";

    @PluginMethod
    public void status(PluginCall call) {
        TextToSpeech tts = null;
        JSObject ret = new JSObject();
        JSArray engines = new JSArray();
        try {
            tts = new TextToSpeech(getContext(), status -> {});
            List<TextToSpeech.EngineInfo> list = tts.getEngines();
            for (TextToSpeech.EngineInfo e : list) {
                JSObject o = new JSObject();
                o.put("name", e.name);
                o.put("label", e.label);
                engines.put(o);
            }
            ret.put("defaultEngine", tts.getDefaultEngine());
        } catch (Exception ex) {
            ret.put("defaultEngine", "");
        } finally {
            if (tts != null) tts.shutdown();
        }
        ret.put("engines", engines);
        call.resolve(ret);
    }

    /** Opens the screen where the user downloads voices. Resolves with which screen opened. */
    @PluginMethod
    public void openVoiceInstall(PluginCall call) {
        String engine = "";
        TextToSpeech tts = null;
        try {
            tts = new TextToSpeech(getContext(), status -> {});
            engine = tts.getDefaultEngine();
        } catch (Exception ignored) {
        } finally {
            if (tts != null) tts.shutdown();
        }
        JSObject ret = new JSObject();
        // 1. The engine's own "install voice data" screen
        Intent install = new Intent(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA);
        if (engine != null && !engine.isEmpty()) install.setPackage(engine);
        if (tryStart(install)) {
            ret.put("opened", "install");
            call.resolve(ret);
            return;
        }
        // 2. The phone's text-to-speech settings
        if (tryStart(new Intent("com.android.settings.TTS_SETTINGS"))) {
            ret.put("opened", "ttsSettings");
            call.resolve(ret);
            return;
        }
        // 3. Accessibility settings, where text-to-speech lives on most phones
        if (tryStart(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))) {
            ret.put("opened", "accessibility");
            call.resolve(ret);
            return;
        }
        ret.put("opened", "none");
        call.resolve(ret);
    }

    /** Opens the app store page of a speech engine, for phones that have none. */
    @PluginMethod
    public void openEngineStore(PluginCall call) {
        JSObject ret = new JSObject();
        boolean ok =
            tryStart(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + ENGINE_PACKAGE))) ||
            tryStart(new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=" + ENGINE_PACKAGE)));
        ret.put("opened", ok);
        call.resolve(ret);
    }

    /**
     * Lists every voice of the phone's speech engine with details the app shows the person:
     * quality, whether it needs internet, and whether it is downloaded yet.
     */
    @PluginMethod
    public void voices(PluginCall call) {
        final TextToSpeech[] holder = new TextToSpeech[1];
        final boolean[] done = { false };
        TextToSpeech.OnInitListener onInit = status -> new Handler(Looper.getMainLooper()).post(() -> {
            if (done[0]) return;
            done[0] = true;
            JSObject ret = new JSObject();
            JSArray arr = new JSArray();
            TextToSpeech tts = holder[0];
            try {
                if (status == TextToSpeech.SUCCESS && tts != null) {
                    Set<Voice> set = tts.getVoices();
                    if (set != null) {
                        for (Voice v : set) {
                            JSObject o = new JSObject();
                            o.put("name", v.getName());
                            o.put("lang", v.getLocale().toLanguageTag());
                            o.put("quality", v.getQuality());
                            o.put("network", v.isNetworkConnectionRequired());
                            Set<String> f = v.getFeatures();
                            o.put("installed", f == null || !f.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED));
                            arr.put(o);
                        }
                    }
                    ret.put("engine", tts.getDefaultEngine());
                }
            } catch (Exception ignored) {
            } finally {
                if (tts != null) tts.shutdown();
            }
            ret.put("voices", arr);
            call.resolve(ret);
        });
        try {
            holder[0] = new TextToSpeech(getContext(), onInit);
        } catch (Exception e) {
            call.reject("no speech engine");
        }
    }

    /** Opens the phone's text-to-speech settings, where the person picks the speech engine. */
    @PluginMethod
    public void openEngineSettings(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("opened",
            tryStart(new Intent("com.android.settings.TTS_SETTINGS")) ||
            tryStart(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)));
        call.resolve(ret);
    }

    /** Is the verse widget on the home screen, and can the app offer to add it? */
    @PluginMethod
    public void widgetStatus(PluginCall call) {
        JSObject ret = new JSObject();
        AppWidgetManager mgr = AppWidgetManager.getInstance(getContext());
        ret.put("canPin", Build.VERSION.SDK_INT >= 26 && mgr.isRequestPinAppWidgetSupported());
        ret.put("placed", VerseWidget.hasAny(getContext()));
        ret.put("every", VerseWidget.every(getContext()));
        call.resolve(ret);
    }

    /** How often the verse widget shows a new verse: 1, 5, 10, 30 or 60 minutes. */
    @PluginMethod
    public void setWidgetEvery(PluginCall call) {
        Integer m = call.getInt("minutes");
        if (m == null || !VerseWidget.setEvery(getContext(), m)) {
            call.reject("minutes must be 1, 5, 10, 30 or 60");
            return;
        }
        VerseWidget.showAll(getContext());
        JSObject ret = new JSObject();
        ret.put("every", m);
        call.resolve(ret);
    }

    /** Asks the home screen to add the verse widget. The phone shows its own confirm box. */
    @PluginMethod
    public void pinWidget(PluginCall call) {
        JSObject ret = new JSObject();
        boolean asked = false;
        try {
            AppWidgetManager mgr = AppWidgetManager.getInstance(getContext());
            if (Build.VERSION.SDK_INT >= 26 && mgr.isRequestPinAppWidgetSupported()) {
                asked = mgr.requestPinAppWidget(new ComponentName(getContext(), VerseWidget.class), null, null);
            }
        } catch (Exception ignored) {}
        ret.put("asked", asked);
        call.resolve(ret);
    }

    /** Test builds only: opens the page that lists the test builds, in the phone's browser. */
    @PluginMethod
    public void openTestBuilds(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("opened", tryStart(new Intent(Intent.ACTION_VIEW, Uri.parse(TEST_BUILDS_PAGE))));
        call.resolve(ret);
    }

    private boolean tryStart(Intent intent) {
        try {
            if (getActivity() != null) {
                getActivity().startActivity(intent);
            } else {
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(intent);
            }
            return true;
        } catch (ActivityNotFoundException | SecurityException e) {
            return false;
        }
    }
}
