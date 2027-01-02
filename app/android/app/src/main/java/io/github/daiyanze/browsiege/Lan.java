package io.github.daiyanze.browsiege;

import android.os.Build;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import org.json.JSONException;

/**
 * Plain lines to other devices in the local network, which a page cannot have: `Wires` in shared/online/wires.ts says what
 * they do, and desktop/wires.js does the same for computers. Nothing listens unless a room is open.
 */
@CapacitorPlugin(name = "Lan", permissions = @Permission(alias = "lan", strings = { "android.permission.ACCESS_LOCAL_NETWORK" }))
public class Lan extends Plugin {

    /** Longer than anything two pages have to say to find each other. */
    private static final int LONG = 65536, MOST = 40, PATIENCE = 2500;

    private static final class Line {
        final Socket socket;
        /** What is said goes out in order, and never from the thread of the page. */
        final ExecutorService out = Executors.newSingleThreadExecutor();
        Line(Socket s) { socket = s; }
    }

    private final Map<Integer, Line> lines = new ConcurrentHashMap<>();
    private final AtomicInteger count = new AtomicInteger();
    private final ExecutorService work = Executors.newCachedThreadPool();
    private volatile ServerSocket door;

    // ---- the permission ----
    /** From Android 17 on somebody has to be asked. Before that there is nothing to ask for. */
    private boolean asks(PluginCall call) {
        if (Build.VERSION.SDK_INT < 37 || getPermissionState("lan") == PermissionState.GRANTED) return false;
        requestPermissionForAlias("lan", call, "answered");
        return true;
    }

    @PermissionCallback
    private void answered(PluginCall call) {
        if (getPermissionState("lan") != PermissionState.GRANTED) call.reject("denied");
        else if ("listen".equals(call.getMethodName())) open(call);
        else go(call);
    }

    // ---- the own address ----
    private static boolean local(InetAddress a) { return a instanceof Inet4Address && a.isSiteLocalAddress(); }

    /** The Wi-Fi first, or the hotspot of this phone. What the phone company gives out looks local too, but nobody is there. */
    private static List<String> own() throws IOException {
        List<String> good = new ArrayList<>(), rest = new ArrayList<>();
        for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
            String name = n.getName();
            if (!n.isUp() || n.isLoopback() || name.matches("^(rmnet|ccmni|pdp|tun|ppp|wg|v4-|clat|dummy|p2p).*")) continue;
            for (InetAddress a : Collections.list(n.getInetAddresses())) if (local(a)) (name.matches("^(wlan|swlan|ap|eth).*") ? good : rest).add(a.getHostAddress());
        }
        good.addAll(rest);
        return good;
    }

    /** Whether this phone is in any network with others in it. */
    static boolean here() { try { return !own().isEmpty(); } catch (IOException e) { return false; } }

    @PluginMethod
    public void addresses(PluginCall call) {
        work.execute(() -> {
            try { call.resolve(new JSObject().put("list", new JSArray(own()))); } catch (IOException e) { call.reject("no network"); }
        });
    }

    // ---- the door ----
    @PluginMethod
    public void listen(PluginCall call) { if (!asks(call)) open(call); }

    private void open(PluginCall call) {
        work.execute(() -> {
            shut();
            try {
                for (Object p : call.getArray("ports").toList()) {
                    int port = ((Number) p).intValue();
                    ServerSocket s = new ServerSocket();
                    try { s.setReuseAddress(true); s.bind(new InetSocketAddress(port)); } catch (IOException e) { s.close(); continue; }
                    door = s;
                    call.resolve(new JSObject().put("port", port));
                    wait(s);
                    return;
                }
            } catch (IOException | JSONException | RuntimeException e) { /* As if none were free. */ }
            call.reject("no port is free");
        });
    }
    /** Until the door is shut, by the page or by the system. */
    private void wait(ServerSocket s) {
        try {
            while (true) {
                Socket c = s.accept();
                if (lines.size() >= MOST || !local(c.getInetAddress())) { c.close(); continue; }
                int id = take(c);
                tell("came", id, null);
                work.execute(() -> read(id, c));
            }
        } catch (IOException e) {
            if (door == s) { door = null; tell("gone", 0, null); }
        }
    }
    private void shut() {
        ServerSocket s = door;
        door = null;
        if (s != null) try { s.close(); } catch (IOException e) { /* It is shut already. */ }
    }

    // ---- lines ----
    @PluginMethod
    public void dial(PluginCall call) { if (!asks(call)) go(call); }

    private void go(PluginCall call) {
        try {
            int port = call.getInt("port", 0);
            List<Object> hosts = call.getArray("hosts").toList();
            AtomicBoolean done = new AtomicBoolean();
            AtomicInteger left = new AtomicInteger(hosts.size());
            if (hosts.isEmpty()) { call.reject("nobody there"); return; }
            for (Object h : hosts) work.execute(() -> {
                Socket s = new Socket();
                try {
                    // Only numbers come here, so nothing is looked up.
                    InetAddress a = InetAddress.getByName(String.valueOf(h));
                    if (!local(a)) throw new IOException("not here");
                    s.connect(new InetSocketAddress(a, port), PATIENCE);
                    if (!done.compareAndSet(false, true)) { s.close(); return; }
                    int id = take(s);
                    call.resolve(new JSObject().put("id", id).put("mine", s.getLocalAddress().getHostAddress()));
                    read(id, s);
                } catch (IOException e) {
                    try { s.close(); } catch (IOException x) { /* It never opened. */ }
                    if (left.decrementAndGet() == 0 && done.compareAndSet(false, true)) call.reject("nobody there");
                }
            });
        } catch (JSONException e) { call.reject("nobody there"); }
    }

    private int take(Socket s) throws IOException {
        s.setTcpNoDelay(true);
        s.setKeepAlive(true);
        int id = count.incrementAndGet();
        lines.put(id, new Line(s));
        return id;
    }

    private void read(int id, Socket s) {
        try (InputStream in = new BufferedInputStream(s.getInputStream())) {
            ByteArrayOutputStream text = new ByteArrayOutputStream();
            for (int b; (b = in.read()) >= 0; ) {
                if (b == '\n') { if (lines.containsKey(id)) tell("heard", id, new String(text.toByteArray(), StandardCharsets.UTF_8)); text.reset(); }
                else if (text.size() >= LONG) break;
                else text.write(b);
            }
        } catch (IOException e) { /* It broke, which is the same as an end. */ }
        try { s.close(); } catch (IOException e) { /* It is closed. */ }
        Line l = lines.remove(id);
        if (l != null) { l.out.shutdown(); tell("gone", id, null); }
    }

    @PluginMethod
    public void send(PluginCall call) {
        Line l = lines.get(call.getInt("id", -1));
        String line = call.getString("line", "");
        if (l != null && line.length() <= LONG && line.indexOf('\n') < 0) try {
            l.out.execute(() -> {
                try { l.socket.getOutputStream().write((line + "\n").getBytes(StandardCharsets.UTF_8)); } catch (IOException e) { /* The one who reads it notices. */ }
            });
        } catch (java.util.concurrent.RejectedExecutionException e) { /* It has just gone. */ }
        call.resolve();
    }

    @PluginMethod
    public void close(PluginCall call) {
        int id = call.getInt("id", -1);
        if (id == 0) work.execute(this::shut); else hang(lines.remove(id));
        call.resolve();
    }
    /** What was said last still goes out. */
    private void hang(Line l) {
        if (l == null) return;
        l.out.execute(() -> { try { l.socket.close(); } catch (IOException e) { /* It is closed. */ } });
        l.out.shutdown();
    }

    /** Everything at once, for a page that has only just begun: what the one before had is gone. */
    @PluginMethod
    public void drop(PluginCall call) {
        shut();
        for (Integer id : new ArrayList<>(lines.keySet())) hang(lines.remove(id));
        call.resolve();
    }
    @Override
    protected void handleOnDestroy() {
        shut();
        for (Integer id : new ArrayList<>(lines.keySet())) hang(lines.remove(id));
        work.shutdown();
    }

    private void tell(String what, int id, String line) {
        JSObject e = new JSObject().put("what", what).put("id", id);
        if (line != null) e.put("line", line);
        notifyListeners("wire", e);
    }
}
