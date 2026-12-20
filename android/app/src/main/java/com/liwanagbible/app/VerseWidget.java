package com.liwanagbible.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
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
    private static JSONArray verses;
    private static final Random random = new Random();

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) show(ctx, mgr, id);
    }

    @Override
    public void onReceive(Context ctx, Intent intent) {
        super.onReceive(ctx, intent);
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
