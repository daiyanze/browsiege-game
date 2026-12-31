package io.github.daiyanze.browsiege;

import android.os.Bundle;
import android.view.KeyEvent;
import android.view.MotionEvent;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.PluginHandle;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(Pads.class);
        registerPlugin(Lan.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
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
