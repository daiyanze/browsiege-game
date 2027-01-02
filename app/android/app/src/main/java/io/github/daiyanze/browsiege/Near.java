package io.github.daiyanze.browsiege;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.NetworkRequest;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.json.JSONException;

/**
 * Lets others in the network see the room of this phone, and sees theirs: `Air` in shared/online/near.ts says what it does,
 * and desktop/near.js does the same for computers. Everything here runs on the main thread, and nothing while nobody looks
 * and no room is open.
 */
@CapacitorPlugin(name = "Near", permissions = @Permission(alias = "lan", strings = { "android.permission.ACCESS_LOCAL_NETWORK" }))
public class Near extends Plugin {

    private static final String TYPE = "_browsiege._tcp";
    /** A service has to have a port. Nobody goes there: the code of the room says where the door is. */
    private static final int PORT = 47130, MOST = 100, TRIES = 3;

    private final Handler main = new Handler(Looper.getMainLooper());
    private NsdManager nsd;
    private Shown shown;
    private Search search;

    @Override
    public void load() { nsd = (NsdManager) getContext().getSystemService(Context.NSD_SERVICE); }

    /** From Android 17 on somebody has to have said yes. */
    private boolean allowed() { return Build.VERSION.SDK_INT < 37 || getPermissionState("lan") == PermissionState.GRANTED; }

    // ---- the own room ----
    private final class Shown implements NsdManager.RegistrationListener {
        /** What was up before. It goes when this one is there, so that the room never vanishes in between. */
        private Shown before;
        private boolean up, over;
        Shown(Shown before) { this.before = before; }

        void end() {
            over = true;
            last();
            // What is not up yet cannot be taken down. It goes as soon as it is.
            if (up) { up = false; try { nsd.unregisterService(this); } catch (RuntimeException e) { /* It is gone already. */ } }
        }
        private void last() { if (before != null) { before.end(); before = null; } }

        @Override
        public void onServiceRegistered(NsdServiceInfo i) { main.post(() -> { up = true; last(); if (over) end(); }); }
        @Override
        public void onRegistrationFailed(NsdServiceInfo i, int error) { main.post(this::last); }
        @Override
        public void onServiceUnregistered(NsdServiceInfo i) {}
        @Override
        public void onUnregistrationFailed(NsdServiceInfo i, int error) {}
    }

    @PluginMethod
    public void show(PluginCall call) {
        String name = call.getString("name", "");
        JSArray parts = call.getArray("parts", null);
        main.post(() -> {
            // Whoever opens a room was asked by Lan.java already.
            if (parts == null || !allowed() || nsd == null) { if (shown != null) shown.end(); shown = null; call.resolve(); return; }
            try {
                NsdServiceInfo i = new NsdServiceInfo();
                i.setServiceName(name);
                i.setServiceType(TYPE);
                i.setPort(PORT);
                for (int n = 0; n < parts.length(); n++) i.setAttribute("p" + n, parts.getString(n));
                Shown next = new Shown(shown);
                nsd.registerService(i, NsdManager.PROTOCOL_DNS_SD, next);
                shown = next;
            } catch (JSONException | RuntimeException e) { /* Then it cannot be seen. The code is still there. */ }
            call.resolve();
        });
    }

    // ---- the rooms of others ----
    private final class Search implements NsdManager.DiscoveryListener {
        private final Set<String> there = new HashSet<>();
        /** Android looks up one at a time, and says no to a second one. */
        private final ArrayDeque<NsdServiceInfo> waiting = new ArrayDeque<>();
        private boolean busy, over, up;
        private int tries;

        void end() {
            over = true;
            waiting.clear();
            if (up) { up = false; try { nsd.stopServiceDiscovery(this); } catch (RuntimeException e) { /* It has ended by itself. */ } }
        }

        @Override
        public void onServiceFound(NsdServiceInfo i) {
            main.post(() -> {
                if (over || there.size() >= MOST || !there.add(i.getServiceName())) return;
                waiting.add(i);
                next();
            });
        }
        @Override
        public void onServiceLost(NsdServiceInfo i) { main.post(() -> { if (!over && there.remove(i.getServiceName())) tell(i.getServiceName(), null); }); }

        @SuppressWarnings("deprecation")
        private void next() {
            if (busy || over) return;
            NsdServiceInfo i = waiting.peek();
            if (i == null) return;
            busy = true;
            try {
                nsd.resolveService(i, new NsdManager.ResolveListener() {
                    @Override
                    public void onServiceResolved(NsdServiceInfo r) { main.post(() -> done(i, r)); }
                    @Override
                    public void onResolveFailed(NsdServiceInfo r, int error) { main.post(() -> done(i, null)); }
                });
            } catch (RuntimeException e) { done(i, null); }
        }
        private void done(NsdServiceInfo i, NsdServiceInfo got) {
            busy = false;
            if (over) return;
            String name = i.getServiceName();
            List<String> parts = got == null ? null : read(got.getAttributes());
            if (parts == null && there.contains(name) && ++tries < TRIES) { main.postDelayed(this::next, 400); return; }
            tries = 0;
            waiting.poll();
            // It may have gone in the meantime.
            if (parts != null && there.contains(name)) tell(name, parts); else if (parts == null) there.remove(name);
            next();
        }
        private List<String> read(Map<String, byte[]> all) {
            List<String> parts = new ArrayList<>();
            for (byte[] b; parts.size() < 10 && (b = all.get("p" + parts.size())) != null; ) parts.add(new String(b, StandardCharsets.UTF_8));
            return parts.isEmpty() ? null : parts;
        }

        @Override
        public void onDiscoveryStarted(String type) { main.post(() -> { up = true; if (over) end(); }); }
        @Override
        public void onStartDiscoveryFailed(String type, int error) { main.post(() -> { if (search == this) { search = null; over = true; } }); }
        @Override
        public void onDiscoveryStopped(String type) {}
        @Override
        public void onStopDiscoveryFailed(String type, int error) {}
    }

    private boolean looks;
    @PluginMethod
    public void look(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        main.post(() -> {
            looks = on;
            if (search != null) { search.end(); search = null; }
            watch(on);
            if (on && !allowed()) { requestPermissionForAlias("lan", call, "answered"); return; }
            if (on) begin();
            call.resolve();
        });
    }
    @PermissionCallback
    private void answered(PluginCall call) {
        main.post(() -> {
            if (!allowed()) fault("blocked"); else if (looks) begin();
            call.resolve();
        });
    }
    private void begin() {
        if (search != null || nsd == null) return;
        search = new Search();
        try { nsd.discoverServices(TYPE, NsdManager.PROTOCOL_DNS_SD, search); } catch (RuntimeException e) { search = null; }
    }

    // ---- the Wi-Fi ----
    private ConnectivityManager.NetworkCallback wifi;
    private final Set<Network> nets = new HashSet<>();
    /** Says when there is no Wi-Fi. A phone that is a hotspot itself has none either, but can see others, so that is no fault then. */
    private void watch(boolean on) {
        ConnectivityManager m = (ConnectivityManager) getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
        if (m == null) return;
        if (wifi != null) { try { m.unregisterNetworkCallback(wifi); } catch (RuntimeException e) { /* It was never there. */ } wifi = null; nets.clear(); }
        if (!on) return;
        ConnectivityManager.NetworkCallback c = wifi = new ConnectivityManager.NetworkCallback() {
            @Override
            public void onAvailable(Network n) { main.post(() -> { if (wifi == this && nets.add(n)) near(); }); }
            @Override
            public void onLost(Network n) { main.post(() -> { if (wifi == this && nets.remove(n)) near(); }); }
        };
        NetworkRequest q = new NetworkRequest.Builder().addTransportType(NetworkCapabilities.TRANSPORT_WIFI).addTransportType(NetworkCapabilities.TRANSPORT_ETHERNET).removeCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET).build();
        try { m.registerNetworkCallback(q, c); } catch (RuntimeException e) { wifi = null; return; }
        main.postDelayed(() -> { if (wifi == c) near(); }, 600);
    }
    private void near() { if (looks && allowed()) fault(nets.isEmpty() && !Lan.here() ? "offline" : ""); }

    // ---- to the page ----
    private void tell(String from, List<String> parts) {
        JSObject e = new JSObject().put("from", from);
        e.put("parts", parts == null ? org.json.JSONObject.NULL : new JSArray(parts));
        notifyListeners("air", e);
    }
    private void fault(String no) { notifyListeners("air", new JSObject().put("no", no)); }

    /** For a page that has only just begun: what the one before had is gone. */
    @PluginMethod
    public void drop(PluginCall call) { main.post(() -> { clear(); call.resolve(); }); }
    private void clear() {
        looks = false;
        watch(false);
        if (shown != null) { shown.end(); shown = null; }
        if (search != null) { search.end(); search = null; }
    }
    @Override
    protected void handleOnDestroy() { clear(); }
}
