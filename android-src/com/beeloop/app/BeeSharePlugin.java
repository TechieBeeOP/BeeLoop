package com.beeloop.app;

import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Shares the real audio file (content:// URI from MediaStore) through the Android share sheet. */
@CapacitorPlugin(name = "BeeShare")
public class BeeSharePlugin extends Plugin {

    @PluginMethod
    public void shareFile(PluginCall call) {
        String uriStr = call.getString("uri", "");
        String title = call.getString("title", "Share song");
        String mime = call.getString("mime", "audio/*");
        if (uriStr == null || uriStr.isEmpty()) {
            call.reject("no file to share");
            return;
        }
        try {
            Uri uri = Uri.parse(uriStr);
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType(mime);
            send.putExtra(Intent.EXTRA_STREAM, uri);
            send.putExtra(Intent.EXTRA_SUBJECT, title);
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            Intent chooser = Intent.createChooser(send, title);
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getActivity().startActivity(chooser);
            JSObject r = new JSObject();
            r.put("ok", true);
            call.resolve(r);
        } catch (Exception e) {
            call.reject("share failed: " + e.getMessage(), e);
        }
    }
}
