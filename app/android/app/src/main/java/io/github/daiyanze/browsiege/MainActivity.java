package io.github.daiyanze.browsiege;

import android.os.Bundle;
import android.view.KeyEvent;
import android.view.MotionEvent;
import androidx.activity.EdgeToEdge;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.PluginHandle;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(Pads.class);
        registerPlugin(Lan.class);
        registerPlugin(Near.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Android makes all text of a web view as large as the phone's own text is set. The games are laid out to fit one
        // screen, so with large text their first and last lines would leave it.
        getBridge().getWebView().getSettings().setTextZoom(100);
    }

    // Capacitor hides the bars of the system once, in a way that leaves them there for good after a swipe from the edge.
    // Then they take a strip off the top and the bottom of every game. This way they go again by themselves.
    @Override
    public void onWindowFocusChanged(boolean has) {
        super.onWindowFocusChanged(has);
        if (!has) return;
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        bars.hide(WindowInsetsCompat.Type.systemBars());
    }

    private Pads pads() {
        PluginHandle h = getBridge() == null ? null : getBridge().getPlugin("Pads");
        return h == null ? null : (Pads) h.getInstance();
    }

    // Here everything comes by first, also when the page does not have the focus.
    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        Pads p = pads();
        return (p != null && p.key(event)) || super.dispatchKeyEvent(event);
    }

    @Override
    public boolean dispatchGenericMotionEvent(MotionEvent event) {
        Pads p = pads();
        return (p != null && p.motion(event)) || super.dispatchGenericMotionEvent(event);
    }
}
