package io.github.daiyanze.browsiege;

import android.content.Context;
import android.hardware.input.InputManager;
import android.os.SystemClock;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Gamepads for the pages. The browser inside an app does not hand them on reliably, whatever their make. Android itself
 * knows what every button of them is, so they are read here and laid out in the order of the web's standard gamepad.
 * Every change goes to the page at once, see src/pads.ts. A page that asked for them would have to wait in every frame.
 */
@CapacitorPlugin(name = "Pads")
public class Pads extends Plugin implements InputManager.InputDeviceListener {

    /** The keys in the web's order. The cross comes as keys or as an axis, the lower shoulder buttons as either too. */
    private static final int[] KEYS = {
        KeyEvent.KEYCODE_BUTTON_A, KeyEvent.KEYCODE_BUTTON_B, KeyEvent.KEYCODE_BUTTON_X, KeyEvent.KEYCODE_BUTTON_Y,
        KeyEvent.KEYCODE_BUTTON_L1, KeyEvent.KEYCODE_BUTTON_R1, KeyEvent.KEYCODE_BUTTON_L2, KeyEvent.KEYCODE_BUTTON_R2,
        KeyEvent.KEYCODE_BUTTON_SELECT, KeyEvent.KEYCODE_BUTTON_START, KeyEvent.KEYCODE_BUTTON_THUMBL, KeyEvent.KEYCODE_BUTTON_THUMBR,
        KeyEvent.KEYCODE_DPAD_UP, KeyEvent.KEYCODE_DPAD_DOWN, KeyEvent.KEYCODE_DPAD_LEFT, KeyEvent.KEYCODE_DPAD_RIGHT,
        KeyEvent.KEYCODE_BUTTON_MODE,
    };
    private static final int L2 = 6, R2 = 7, UP = 12, DOWN = 13, LEFT = 14, RIGHT = 15;

    private static final class State {
        String id;
        final boolean[] keys = new boolean[KEYS.length];
        final float[] pulled = new float[KEYS.length];
        final float[] sticks = new float[4];
        /** The axes of the right stick and of the lower shoulder buttons, or -1. */
        int rx = -1, ry = -1, lt = -1, rt = -1;
    }

    private final Map<Integer, State> pads = new LinkedHashMap<>();
    private String told = "[]";
    /** Stick movements come faster than pictures. While one is on its way, only the latest of the others is kept. */
    private boolean busy, more;
    private long since;

    @Override
    public void load() {
        ((InputManager) getContext().getSystemService(Context.INPUT_SERVICE)).registerInputDeviceListener(this, null);
    }

    /** Whether it was for a game. Then nobody else gets it: Android would make a click or a step back of it. */
    boolean key(KeyEvent e) {
        int at = -1;
        for (int i = 0; i < KEYS.length; i++) if (KEYS[i] == e.getKeyCode()) at = i;
        if (at < 0) return false;
        State s = of(e.getDevice());
        if (s == null) return false;
        if (e.getAction() == KeyEvent.ACTION_DOWN) s.keys[at] = true;
        else if (e.getAction() == KeyEvent.ACTION_UP) s.keys[at] = false;
        write(true);
        return true;
    }

    boolean motion(MotionEvent e) {
        if (!e.isFromSource(InputDevice.SOURCE_JOYSTICK) || e.getActionMasked() != MotionEvent.ACTION_MOVE) return false;
        State s = of(e.getDevice());
        if (s == null) return false;
        s.sticks[0] = e.getAxisValue(MotionEvent.AXIS_X);
        s.sticks[1] = e.getAxisValue(MotionEvent.AXIS_Y);
        s.sticks[2] = s.rx < 0 ? 0 : e.getAxisValue(s.rx);
        s.sticks[3] = s.ry < 0 ? 0 : e.getAxisValue(s.ry);
        s.pulled[L2] = s.lt < 0 ? 0 : Math.max(0, e.getAxisValue(s.lt));
        s.pulled[R2] = s.rt < 0 ? 0 : Math.max(0, e.getAxisValue(s.rt));
        float x = e.getAxisValue(MotionEvent.AXIS_HAT_X), y = e.getAxisValue(MotionEvent.AXIS_HAT_Y);
        s.pulled[UP] = y < -0.5f ? 1 : 0;
        s.pulled[DOWN] = y > 0.5f ? 1 : 0;
        s.pulled[LEFT] = x < -0.5f ? 1 : 0;
        s.pulled[RIGHT] = x > 0.5f ? 1 : 0;
        write(false);
        return true;
    }

    /** What is let go while another app is in front is never told. */
    @Override
    protected void handleOnPause() {
        for (State s : pads.values()) {
            java.util.Arrays.fill(s.keys, false);
            java.util.Arrays.fill(s.pulled, 0);
            java.util.Arrays.fill(s.sticks, 0);
        }
        write(true);
    }

    private State of(InputDevice d) {
        if (d == null || !(d.supportsSource(InputDevice.SOURCE_GAMEPAD) || d.supportsSource(InputDevice.SOURCE_JOYSTICK))) return null;
        State s = pads.get(d.getId());
        if (s != null) return s;
        s = new State();
        s.id = String.format(Locale.ROOT, "%s (Vendor: %04x Product: %04x)", d.getName(), d.getVendorId(), d.getProductId());
        // Z and RZ are the right stick by Android's rules. Where they only go one way they are the shoulder buttons.
        boolean z = stick(d, MotionEvent.AXIS_Z) && stick(d, MotionEvent.AXIS_RZ);
        if (z) { s.rx = MotionEvent.AXIS_Z; s.ry = MotionEvent.AXIS_RZ; }
        else if (has(d, MotionEvent.AXIS_RX) && has(d, MotionEvent.AXIS_RY)) { s.rx = MotionEvent.AXIS_RX; s.ry = MotionEvent.AXIS_RY; }
        s.lt = has(d, MotionEvent.AXIS_LTRIGGER) ? MotionEvent.AXIS_LTRIGGER : has(d, MotionEvent.AXIS_BRAKE) ? MotionEvent.AXIS_BRAKE : !z && has(d, MotionEvent.AXIS_Z) ? MotionEvent.AXIS_Z : -1;
        s.rt = has(d, MotionEvent.AXIS_RTRIGGER) ? MotionEvent.AXIS_RTRIGGER : has(d, MotionEvent.AXIS_GAS) ? MotionEvent.AXIS_GAS : !z && has(d, MotionEvent.AXIS_RZ) ? MotionEvent.AXIS_RZ : -1;
        pads.put(d.getId(), s);
        return s;
    }
    private static boolean has(InputDevice d, int axis) {
        return d.getMotionRange(axis, InputDevice.SOURCE_JOYSTICK) != null;
    }
    private static boolean stick(InputDevice d, int axis) {
        InputDevice.MotionRange r = d.getMotionRange(axis, InputDevice.SOURCE_JOYSTICK);
        return r != null && r.getMin() < 0;
    }

    private void write(boolean always) {
        // A page that is being left may never answer.
        if (busy && !always && SystemClock.uptimeMillis() - since < 300) { more = true; return; }
        try {
            JSONArray all = new JSONArray();
            for (Map.Entry<Integer, State> e : pads.entrySet()) {
                State s = e.getValue();
                JSONArray axes = new JSONArray(), buttons = new JSONArray();
                for (float v : s.sticks) axes.put((double) v);
                for (int i = 0; i < KEYS.length; i++) buttons.put((double) Math.max(s.keys[i] ? 1 : 0, s.pulled[i]));
                all.put(new JSONObject().put("index", e.getKey()).put("id", s.id).put("axes", axes).put("buttons", buttons));
            }
            String now = all.toString();
            if (now.equals(told)) return;
            told = now;
            busy = true;
            since = SystemClock.uptimeMillis();
            getBridge().getWebView().evaluateJavascript("globalThis.nativePads&&nativePads.set(" + now + ")", (x) -> {
                busy = false;
                if (more) { more = false; write(false); }
            });
        } catch (JSONException e) {
            // Only numbers that are none could do this.
        }
    }

    @Override
    public void onInputDeviceAdded(int id) {}

    @Override
    public void onInputDeviceRemoved(int id) {
        if (pads.remove(id) != null) write(true);
    }

    /** Its axes may be others now. It is looked at anew when it is next used. */
    @Override
    public void onInputDeviceChanged(int id) {
        onInputDeviceRemoved(id);
    }

    @Override
    protected void handleOnDestroy() {
        ((InputManager) getContext().getSystemService(Context.INPUT_SERVICE)).unregisterInputDeviceListener(this);
    }
}
