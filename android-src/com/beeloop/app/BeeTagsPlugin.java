package com.beeloop.app;

import android.content.ContentResolver;
import android.net.Uri;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import org.jaudiotagger.audio.AudioFile;
import org.jaudiotagger.audio.AudioFileIO;
import org.jaudiotagger.tag.FieldKey;
import org.jaudiotagger.tag.Tag;
import org.jaudiotagger.tag.images.Artwork;
import org.jaudiotagger.tag.images.ArtworkFactory;

/** Writes tags into the real audio file. Works on file paths and on content:// URIs from MediaStore. */
@CapacitorPlugin(name = "BeeTags")
public class BeeTagsPlugin extends Plugin {

    private static void put(Tag tag, FieldKey key, String value) throws Exception {
        if (value == null) return;
        if (value.trim().isEmpty()) tag.deleteField(key);
        else tag.setField(key, value.trim());
    }

    private static void copy(InputStream in, OutputStream out) throws Exception {
        byte[] buf = new byte[64 * 1024];
        int n;
        while ((n = in.read(buf)) != -1) out.write(buf, 0, n);
        out.flush();
    }

    @PluginMethod
    public void write(PluginCall call) {
        final String uriStr = call.getString("uri", "");
        final String fileName = call.getString("fileName", "track.mp3");
        final String title = call.getString("title", null);
        final String album = call.getString("album", null);
        final String artist = call.getString("artist", null);
        final String albumArtist = call.getString("albumArtist", null);
        final String composer = call.getString("composer", null);
        final String genre = call.getString("genre", null);
        final String year = call.getString("year", null);
        final String trackNumber = call.getString("trackNumber", null);
        final String trackTotal = call.getString("trackTotal", null);
        final String discNumber = call.getString("discNumber", null);
        final String discTotal = call.getString("discTotal", null);
        final String coverBase64 = call.getString("coverBase64", null);
        final boolean removeCover = Boolean.TRUE.equals(call.getBoolean("removeCover", false));

        new Thread(() -> {
            File tmp = null;
            try {
                Uri uri = Uri.parse(uriStr);
                boolean isContent = "content".equals(uri.getScheme());
                File work;
                if (isContent) {
                    String ext = fileName.contains(".") ? fileName.substring(fileName.lastIndexOf('.')) : ".mp3";
                    tmp = File.createTempFile("tags", ext, getContext().getCacheDir());
                    ContentResolver cr = getContext().getContentResolver();
                    try (InputStream in = cr.openInputStream(uri); OutputStream out = new FileOutputStream(tmp)) {
                        if (in == null) throw new IllegalStateException("cannot open the song file");
                        copy(in, out);
                    }
                    work = tmp;
                } else {
                    work = new File(uri.getPath() != null ? uri.getPath() : uriStr);
                }

                AudioFile audio = AudioFileIO.read(work);
                Tag tag = audio.getTagOrCreateAndSetDefault();
                put(tag, FieldKey.TITLE, title);
                put(tag, FieldKey.ALBUM, album);
                put(tag, FieldKey.ARTIST, artist);
                put(tag, FieldKey.ALBUM_ARTIST, albumArtist);
                put(tag, FieldKey.COMPOSER, composer);
                put(tag, FieldKey.GENRE, genre);
                put(tag, FieldKey.YEAR, year);
                put(tag, FieldKey.TRACK, trackNumber);
                put(tag, FieldKey.TRACK_TOTAL, trackTotal);
                put(tag, FieldKey.DISC_NO, discNumber);
                put(tag, FieldKey.DISC_TOTAL, discTotal);

                if (removeCover) {
                    tag.deleteArtworkField();
                } else if (coverBase64 != null && !coverBase64.isEmpty()) {
                    byte[] bytes = Base64.decode(coverBase64, Base64.DEFAULT);
                    Artwork art = ArtworkFactory.getNew();
                    art.setBinaryData(bytes);
                    art.setMimeType("image/jpeg");
                    tag.deleteArtworkField();
                    tag.setField(art);
                }
                audio.commit();

                if (isContent) {
                    try (InputStream in = new FileInputStream(tmp);
                         OutputStream out = getContext().getContentResolver().openOutputStream(uri, "wt")) {
                        if (out == null) throw new IllegalStateException("no write access to the song file");
                        copy(in, out);
                    }
                }
                JSObject r = new JSObject();
                r.put("ok", true);
                call.resolve(r);
            } catch (Exception e) {
                call.reject("tag write failed: " + e.getMessage(), e);
            } finally {
                if (tmp != null) tmp.delete();
            }
        }).start();
    }
}
