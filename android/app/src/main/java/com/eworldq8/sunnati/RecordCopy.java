package com.eworldq8.sunnati;

import android.content.Context;
import android.util.Log;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/**
 * The reader's record, as the page writes it out for a backup, kept as one
 * file. The record itself lives in the web view's store, which the phone's
 * backup cannot be told to carry apart from the caches around it, so this copy
 * is what res/xml/backup_rules.xml and data_extraction_rules.xml name, and
 * what the page asks for when it opens on a new phone with nothing recorded.
 * It stays in the app's own folder, where no other app can read it.
 */
final class RecordCopy {
    /* named in both files of the backup rules */
    static final String NAME = "record.json";
    /* A year of days is under one megabyte, and the backup gives an app
       twenty five for everything, so a copy past this is a mistake. */
    private static final int MOST = 8 * 1024 * 1024;

    private RecordCopy() { }

    /** Writes the copy, or lets go of it when there is nothing to keep. It is
     *  written beside the one before it and takes its name only once whole, so
     *  a phone that dies half way through still has the last good one. */
    static synchronized boolean keep(Context c, String json) {
        File kept = new File(c.getFilesDir(), NAME);
        if (json == null || json.isEmpty()) return !kept.exists() || kept.delete();
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        if (bytes.length > MOST) return false;
        File next = new File(c.getFilesDir(), NAME + ".part");
        try (FileOutputStream out = new FileOutputStream(next)) {
            out.write(bytes);
            out.getFD().sync();
        } catch (IOException e) {
            Log.w("sunnati", "record copy not written", e);
            if (!next.delete()) next.deleteOnExit();
            return false;
        }
        return next.renameTo(kept);
    }

    /** The copy as it was written, or nothing. */
    static synchronized String read(Context c) {
        File kept = new File(c.getFilesDir(), NAME);
        if (!kept.isFile() || kept.length() > MOST) return "";
        try (InputStream in = new FileInputStream(kept); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return out.toString("UTF-8");
        } catch (IOException e) {
            Log.w("sunnati", "record copy not read", e);
            return "";
        }
    }
}
