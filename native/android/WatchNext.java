package sk.tclv.player;

import android.content.ContentUris;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import androidx.tvprovider.media.tv.TvContractCompat;
import androidx.tvprovider.media.tv.WatchNextProgram;
import java.util.ArrayList;
import java.util.List;

/**
 * Favourite channels on the Google TV / Android TV home screen ("Watch Next" row).
 * Each entry opens tclvplayer://channel/<id>. Only entries this app created are
 * replaced; nothing leaves the device.
 */
final class WatchNext {
    private static final String PREFS = "tclv_watch_next", KEY = "ids";
    static final int MAX = 10;
    static final class Item {
        final String id, name, logo;
        Item(String id, String name, String logo) { this.id = id; this.name = name; this.logo = logo; }
    }

    static boolean supported(Context context) {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            && context.getPackageManager().hasSystemFeature(PackageManager.FEATURE_LEANBACK);
    }

    /** Replaces the app's Watch Next entries with the given favourites. Runs off the UI thread. */
    static void sync(Context context, List<Item> items) {
        if (!supported(context)) return;
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        for (String stored : prefs.getString(KEY, "").split(",")) {
            if (stored.isEmpty()) continue;
            try { context.getContentResolver().delete(TvContractCompat.buildWatchNextProgramUri(Long.parseLong(stored)), null, null); }
            catch (RuntimeException ignored) { /* already removed by the user or the launcher */ }
        }
        List<String> created = new ArrayList<>();
        long now = System.currentTimeMillis();
        for (int i = 0; i < Math.min(MAX, items.size()); i++) {
            Item item = items.get(i);
            WatchNextProgram.Builder builder = new WatchNextProgram.Builder()
                .setType(TvContractCompat.WatchNextPrograms.TYPE_CHANNEL)
                .setWatchNextType(TvContractCompat.WatchNextPrograms.WATCH_NEXT_TYPE_WATCHLIST)
                .setLastEngagementTimeUtcMillis(now - i)
                .setTitle(item.name)
                .setInternalProviderId(item.id)
                .setIntentUri(Uri.parse("tclvplayer://channel/" + Uri.encode(item.id)));
            if (item.logo != null && item.logo.startsWith("https://")) builder.setPosterArtUri(Uri.parse(item.logo))
                .setPosterArtAspectRatio(TvContractCompat.PreviewPrograms.ASPECT_RATIO_1_1);
            try {
                Uri uri = context.getContentResolver().insert(TvContractCompat.WatchNextPrograms.CONTENT_URI, builder.build().toContentValues());
                if (uri != null) created.add(String.valueOf(ContentUris.parseId(uri)));
            } catch (RuntimeException ignored) { /* a launcher without Watch Next support */ }
        }
        prefs.edit().putString(KEY, String.join(",", created)).apply();
    }
}
