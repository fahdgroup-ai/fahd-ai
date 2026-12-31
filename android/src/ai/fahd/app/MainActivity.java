package ai.fahd.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;

public class MainActivity extends Activity {

    private static final String APP_URL = "https://fahd-ai.fahd-group2-290.workers.dev/";
    private static final String VERSION_URL = "https://fahd-ai.fahd-group2-290.workers.dev/api/version";
    private static final int VERSION_CODE = 1;

    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        web.setWebViewClient(new WebViewClient());
        setContentView(web);
        web.loadUrl(APP_URL);

        checkForUpdate();
    }

    private void checkForUpdate() {
        new Thread(new Runnable() {
            public void run() {
                String body = get(VERSION_URL);
                if (body == null) return;
                int code = readInt(body, "version_code");
                final String apk = readStr(body, "apk");
                if (code > VERSION_CODE && apk != null && apk.length() > 0) {
                    final String url = apk.startsWith("http") ? apk : "https://fahd-ai.fahd-group2-290.workers.dev" + apk;
                    runOnUiThread(new Runnable() {
                        public void run() {
                            new AlertDialog.Builder(MainActivity.this)
                                .setTitle("تحديث جديد")
                                .setMessage("في نسخة أحدث من التطبيق. تحب تنزّلها؟")
                                .setPositiveButton("تنزيل", new DialogInterface.OnClickListener() {
                                    public void onClick(DialogInterface d, int w) {
                                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                                    }
                                })
                                .setNegativeButton("لاحقاً", null)
                                .show();
                        }
                    });
                }
            }
        }).start();
    }

    private static String get(String urlStr) {
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(urlStr).openConnection();
            c.setConnectTimeout(8000);
            c.setReadTimeout(8000);
            BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), "UTF-8"));
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = r.readLine()) != null) sb.append(line);
            r.close();
            return sb.toString();
        } catch (Exception e) {
            return null;
        }
    }

    private static int readInt(String json, String key) {
        try {
            String k = "\"" + key + "\"";
            int i = json.indexOf(k);
            if (i < 0) return -1;
            i = json.indexOf(':', i) + 1;
            int j = i;
            while (j < json.length() && "-0123456789".indexOf(json.charAt(j)) < 0) j++;
            int e = j;
            while (e < json.length() && "-0123456789".indexOf(json.charAt(e)) >= 0) e++;
            return Integer.parseInt(json.substring(j, e));
        } catch (Exception ex) {
            return -1;
        }
    }

    private static String readStr(String json, String key) {
        try {
            String k = "\"" + key + "\"";
            int i = json.indexOf(k);
            if (i < 0) return null;
            int a = json.indexOf('"', json.indexOf(':', i) + 1);
            int b = json.indexOf('"', a + 1);
            return json.substring(a + 1, b);
        } catch (Exception ex) {
            return null;
        }
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) {
            web.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
