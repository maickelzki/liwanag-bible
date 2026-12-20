package com.liwanagbible.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.SystemClock;
import android.widget.RemoteViews;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Random;
import org.json.JSONArray;
import org.json.JSONObject;

/** Home screen widget: a random encouraging KJV verse. Arrow = another verse, verse = open it in the app. */
public class VerseWidget extends AppWidgetProvider {
    static final String ACTION_NEXT = "com.liwanagbible.app.NEXT_VERSE";
    static final String ACTION_TICK = "com.liwanagbible.app.VERSE_TICK";
    static final int[] EVERY_CHOICES = { 1, 5, 10, 30, 60 }; // minutes
    static final int DEFAULT_EVERY = 60;
    private static JSONArray verses;
    private static final Random random = new Random();

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) show(ctx, mgr, id);
        schedule(ctx); // also runs after the phone restarts or the app is updated
    }

    @Override
    public void onEnabled(Context ctx) { schedule(ctx); }

    @Override
    public void onDisabled(Context ctx) { cancel(ctx); }

    @Override
    public void onReceive(Context ctx, Intent intent) {
        super.onReceive(ctx, intent);
        if (ACTION_TICK.equals(intent.getAction())) {
            if (!hasAny(ctx)) { cancel(ctx); return; }
            showAll(ctx);
            return;
        }
        if (ACTION_NEXT.equals(intent.getAction())) {
            int id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
            if (id != AppWidgetManager.INVALID_APPWIDGET_ID) show(ctx, AppWidgetManager.getInstance(ctx), id);
        }
    }

    @Override
    public void onDeleted(Context ctx, int[] ids) {
        SharedPreferences.Editor e = ctx.getSharedPreferences("verse_widget", Context.MODE_PRIVATE).edit();
        for (int id : ids) e.remove("last_" + id);
        e.apply();
    }

    static int every(Context ctx) {
        int m = ctx.getSharedPreferences("verse_widget", Context.MODE_PRIVATE).getInt("every_min", DEFAULT_EVERY);
        for (int c : EVERY_CHOICES) if (c == m) return m;
        return DEFAULT_EVERY;
    }

    /** Saves how often the widget shows a new verse (minutes), then starts over with that time. */
    static boolean setEvery(Context ctx, int minutes) {
        boolean ok = false;
        for (int c : EVERY_CHOICES) if (c == minutes) ok = true;
        if (!ok) return false;
        ctx.getSharedPreferences("verse_widget", Context.MODE_PRIVATE).edit().putInt("every_min", minutes).apply();
        schedule(ctx);
        return true;
    }

    private static PendingIntent tick(Context ctx) {
        Intent i = new Intent(ctx, VerseWidget.class).setAction(ACTION_TICK);
        return PendingIntent.getBroadcast(ctx, 0x7e15, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /**
     * Repeats the change on the chosen time. The alarm doesn't wake a sleeping phone (to save battery):
     * the widget gets its new verse when the phone is next in use, and Android may group nearby alarms.
     */
    static void schedule(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        am.cancel(tick(ctx));
        if (!hasAny(ctx)) return;
        long ms = every(ctx) * 60_000L;
        am.setRepeating(AlarmManager.ELAPSED_REALTIME, SystemClock.elapsedRealtime() + ms, ms, tick(ctx));
    }

    static void cancel(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am != null) am.cancel(tick(ctx));
    }

    static void showAll(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        for (int id : mgr.getAppWidgetIds(new ComponentName(ctx, VerseWidget.class))) show(ctx, mgr, id);
    }

    static boolean hasAny(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        return mgr.getAppWidgetIds(new ComponentName(ctx, VerseWidget.class)).length > 0;
    }

    private static synchronized JSONArray load(Context ctx) throws Exception {
        if (verses == null) {
            try (InputStream in = ctx.getResources().openRawResource(R.raw.verses)) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                verses = new JSONArray(new String(out.toByteArray(), StandardCharsets.UTF_8));
            }
        }
        return verses;
    }

    static void show(Context ctx, AppWidgetManager mgr, int id) {
        RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.verse_widget);
        try {
            JSONArray list = load(ctx);
            SharedPreferences prefs = ctx.getSharedPreferences("verse_widget", Context.MODE_PRIVATE);
            int last = prefs.getInt("last_" + id, -1);
            int i = random.nextInt(list.length());
            if (i == last && list.length() > 1) i = (i + 1 + random.nextInt(list.length() - 1)) % list.length();
            prefs.edit().putInt("last_" + id, i).apply();
            JSONObject v = list.getJSONObject(i);
            rv.setTextViewText(R.id.verse_text, v.getString("t"));
            rv.setTextViewText(R.id.verse_ref, v.getString("r") + " (KJV)");

            Uri uri = new Uri.Builder().scheme("com.liwanagbible.app").authority("read")
                .appendQueryParameter("b", v.getString("b"))
                .appendQueryParameter("c", String.valueOf(v.getInt("c")))
                .appendQueryParameter("v", String.valueOf(v.getInt("v")))
                .build();
            Intent open = new Intent(Intent.ACTION_VIEW, uri, ctx, MainActivity.class);
            open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            rv.setOnClickPendingIntent(R.id.verse_box,
                PendingIntent.getActivity(ctx, id, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        } catch (Exception ignored) {
            // keep the sample verse from the layout
        }
        Intent next = new Intent(ctx, VerseWidget.class).setAction(ACTION_NEXT)
            .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id);
        rv.setOnClickPendingIntent(R.id.verse_next,
            PendingIntent.getBroadcast(ctx, id, next, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        mgr.updateAppWidget(id, rv);
    }
}
