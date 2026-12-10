package com.optiva.camera;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.UUID;

/** Saves photos and videos into the phone gallery (DCIM/OPTIVA). */
@CapacitorPlugin(
        name = "OptivaGallery",
        permissions = {
                @Permission(strings = {Manifest.permission.WRITE_EXTERNAL_STORAGE}, alias = "storage")
        })
public class OptivaGalleryPlugin extends Plugin {

    private static class Session {
        Uri uri;
        File file;
        String mime;
        OutputStream out;
    }

    private final HashMap<String, Session> sessions = new HashMap<>();

    @PluginMethod
    public void begin(PluginCall call) {
        if (Build.VERSION.SDK_INT < 29 && getPermissionState("storage") != PermissionState.GRANTED) {
            requestPermissionForAlias("storage", call, "storageCallback");
            return;
        }
        doBegin(call);
    }

    @PermissionCallback
    private void storageCallback(PluginCall call) {
        if (getPermissionState("storage") == PermissionState.GRANTED) {
            doBegin(call);
        } else {
            call.reject("Storage permission was denied");
        }
    }

    private void doBegin(PluginCall call) {
        try {
            String name = call.getString("name", "OPTIVA.jpg");
            String mime = call.getString("mime", "image/jpeg");
            Session s = new Session();
            s.mime = mime;
            if (Build.VERSION.SDK_INT >= 29) {
                boolean video = mime.startsWith("video");
                ContentResolver resolver = getContext().getContentResolver();
                ContentValues values = new ContentValues();
                values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                values.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DCIM + "/OPTIVA");
                values.put(MediaStore.MediaColumns.IS_PENDING, 1);
                Uri collection = video
                        ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI
                        : MediaStore.Images.Media.EXTERNAL_CONTENT_URI;
                Uri uri = resolver.insert(collection, values);
                if (uri == null) {
                    call.reject("Could not create the gallery entry");
                    return;
                }
                OutputStream out = resolver.openOutputStream(uri);
                if (out == null) {
                    call.reject("Could not open the gallery file");
                    return;
                }
                s.uri = uri;
                s.out = out;
            } else {
                File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DCIM), "OPTIVA");
                if (!dir.exists() && !dir.mkdirs()) {
                    call.reject("Could not create the OPTIVA gallery folder");
                    return;
                }
                File f = new File(dir, name);
                s.file = f;
                s.out = new FileOutputStream(f);
            }
            String id = UUID.randomUUID().toString();
            sessions.put(id, s);
            JSObject result = new JSObject();
            result.put("id", id);
            call.resolve(result);
        } catch (Exception e) {
            call.reject(e.getMessage() == null ? "Could not start saving" : e.getMessage());
        }
    }

    @PluginMethod
    public void chunk(PluginCall call) {
        try {
            Session s = sessions.get(call.getString("id"));
            if (s == null) {
                call.reject("Unknown save session");
                return;
            }
            byte[] bytes = Base64.decode(call.getString("data", ""), Base64.DEFAULT);
            s.out.write(bytes);
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage() == null ? "Could not write data" : e.getMessage());
        }
    }

    @PluginMethod
    public void end(PluginCall call) {
        try {
            Session s = sessions.remove(call.getString("id"));
            if (s == null) {
                call.reject("Unknown save session");
                return;
            }
            s.out.flush();
            s.out.close();
            if (s.uri != null) {
                ContentValues values = new ContentValues();
                values.put(MediaStore.MediaColumns.IS_PENDING, 0);
                getContext().getContentResolver().update(s.uri, values, null, null);
            } else if (s.file != null) {
                MediaScannerConnection.scanFile(
                        getContext(),
                        new String[]{s.file.getAbsolutePath()},
                        new String[]{s.mime},
                        null);
            }
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage() == null ? "Could not finish saving" : e.getMessage());
        }
    }

    @PluginMethod
    public void abort(PluginCall call) {
        try {
            Session s = sessions.remove(call.getString("id"));
            if (s != null) {
                try {
                    s.out.close();
                } catch (Exception ignored) {
                }
                if (s.uri != null) {
                    getContext().getContentResolver().delete(s.uri, null, null);
                } else if (s.file != null) {
                    //noinspection ResultOfMethodCallIgnored
                    s.file.delete();
                }
            }
        } catch (Exception ignored) {
        }
        call.resolve();
    }
}
