package com.crognizant.spendtracker;

import android.app.Activity;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.util.Base64;
import android.view.KeyEvent;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {
    private static final String HOST = "spendtracker.local";
    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        web = new WebView(this);
        setContentView(web);

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);

        web.addJavascriptInterface(new ExportBridge(), "AndroidExport");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if ("https".equalsIgnoreCase(uri.getScheme()) && HOST.equalsIgnoreCase(uri.getHost())) {
                    return assetResponse(uri.getPath());
                }
                return super.shouldInterceptRequest(view, request);
            }
        });
        web.setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) -> {
            if (url == null || !url.startsWith("blob:")) return;
            String name = "spendtracker-export.csv";
            String cd = contentDisposition == null ? "" : contentDisposition;
            int i = cd.indexOf("filename=");
            if (i >= 0) {
                String raw = cd.substring(i + 9).replace("\"", "").trim();
                if (!raw.isEmpty()) name = raw;
            }
            String js = "(function(){var u=" + jsString(url)
                    + ";fetch(u).then(function(r){return r.arrayBuffer();}).then(function(b){"
                    + "var a=new Uint8Array(b),s='';for(var i=0;i<a.length;i++)s+=String.fromCharCode(a[i]);"
                    + "AndroidExport.save(" + jsString(name) + ",btoa(s));});})()";
            web.evaluateJavascript(js, null);
        });

        web.loadUrl("https://" + HOST + "/index.html");
    }

    private WebResourceResponse assetResponse(String path) {
        try {
            String p = path == null ? "" : path;
            if (p.startsWith("/")) p = p.substring(1);
            if (p.isEmpty()) p = "index.html";
            if (p.contains("..")) throw new IOException("Invalid asset path");
            InputStream in = getAssets().open("www/" + p);
            return new WebResourceResponse(mimeFor(p), null, in);
        } catch (IOException e) {
            return new WebResourceResponse("text/plain", "UTF-8",
                    new ByteArrayInputStream("Not found".getBytes(StandardCharsets.UTF_8)));
        }
    }

    private static String mimeFor(String path) {
        String p = path.toLowerCase();
        if (p.endsWith(".html") || p.endsWith(".htm")) return "text/html";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".js")) return "application/javascript";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".woff")) return "font/woff";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".txt")) return "text/plain";
        return "application/octet-stream";
    }

    private static String jsString(String value) {
        if (value == null) return "''";
        StringBuilder out = new StringBuilder("\"");
        for (char c : value.toCharArray()) {
            switch (c) {
                case '\\': out.append("\\\\"); break;
                case '"': out.append("\\\""); break;
                case '\n': out.append("\\n"); break;
                case '\r': out.append("\\r"); break;
                default:
                    if (c < 0x20) out.append(String.format("\\u%04x", (int) c));
                    else out.append(c);
            }
        }
        return out.append('"').toString();
    }

    public class ExportBridge {
        @JavascriptInterface
        public void save(String fileName, String base64) {
            try {
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                if (dir == null) dir = new File(getCacheDir(), "downloads");
                if (!dir.exists() && !dir.mkdirs()) return;
                File out = new File(dir, safeName(fileName));
                FileOutputStream stream = new FileOutputStream(out);
                stream.write(bytes);
                stream.flush();
                stream.close();
            } catch (Exception ignored) {
                // Export is best-effort inside the WebView shell.
            }
        }

        private String safeName(String name) {
            String n = name == null ? "spendtracker-export.csv" : name;
            n = n.replaceAll("[\\\\/:*?\"<>|]", "_").trim();
            return n.isEmpty() ? "spendtracker-export.csv" : n;
        }
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
}
