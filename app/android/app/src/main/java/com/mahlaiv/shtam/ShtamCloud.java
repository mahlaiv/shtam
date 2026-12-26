package com.mahlaiv.shtam;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.Intent;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.Scope;
import com.google.android.gms.games.PlayGames;
import com.google.android.gms.games.PlayGamesSdk;
import com.google.android.gms.games.SnapshotsClient;
import com.google.android.gms.games.snapshot.Snapshot;
import com.google.android.gms.games.snapshot.SnapshotMetadataChange;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

/**
 * Хмара на Android.
 * Google Play Ігри: вхід робить система під час запуску, прогрес лежить у збережених іграх гравця.
 * Google Диск: лише прихована тека самої гри (drive.appdata), дозвіл дає гравець у вікні Google.
 */
@CapacitorPlugin(name = "ShtamCloud")
public class ShtamCloud extends Plugin {
    private static final String NAME = "progress";
    private static final int MAX = 3 * 1024 * 1024;
    private boolean games;
    private ActivityResultLauncher<IntentSenderRequest> ask;
    private PluginCall waiting;

    @Override
    public void load() {
        String id = getContext().getString(R.string.game_services_project_id);
        if (id.length() > 3) {
            PlayGamesSdk.initialize(getContext());
            games = true;
        }
        ask = getActivity().registerForActivityResult(new ActivityResultContracts.StartIntentSenderForResult(), r -> {
            PluginCall c = waiting;
            waiting = null;
            if (c == null) return;
            Intent data = r.getData();
            if (r.getResultCode() != Activity.RESULT_OK || data == null) { c.reject("deny"); return; }
            try {
                token(c, Identity.getAuthorizationClient(getActivity()).getAuthorizationResultFromIntent(data));
            } catch (Exception e) { c.reject("deny"); }
        });
    }

    @PluginMethod
    public void info(PluginCall call) {
        JSObject o = new JSObject();
        o.put("k", "play");
        o.put("google", getContext().getResources().getBoolean(R.bool.google_drive));
        if (!games) { o.put("ok", false); call.resolve(o); return; }
        PlayGames.getGamesSignInClient(getActivity()).isAuthenticated().addOnCompleteListener(t -> {
            boolean ok = t.isSuccessful() && t.getResult().isAuthenticated();
            o.put("ok", ok);
            if (!ok) { call.resolve(o); return; }
            PlayGames.getPlayersClient(getActivity()).getCurrentPlayer().addOnCompleteListener(p -> {
                if (p.isSuccessful() && p.getResult() != null) o.put("name", p.getResult().getDisplayName());
                call.resolve(o);
            });
        });
    }

    private static String read(Snapshot s) throws java.io.IOException {
        byte[] b = s.getSnapshotContents().readFully();
        return b == null || b.length == 0 ? null : new String(b, StandardCharsets.UTF_8);
    }

    @PluginMethod
    public void get(PluginCall call) {
        if (!games) { call.reject("off"); return; }
        SnapshotsClient c = PlayGames.getSnapshotsClient(getActivity());
        c.open(NAME, true, SnapshotsClient.RESOLUTION_POLICY_MANUAL).addOnFailureListener(e -> call.reject("net")).addOnSuccessListener(d -> {
            try {
                JSObject o = new JSObject();
                if (d.isConflict()) {
                    // дві версії: новіша лишається в хмарі, інша йде грі в резервні копії
                    SnapshotsClient.SnapshotConflict x = d.getConflict();
                    Snapshot a = x.getSnapshot(), b = x.getConflictingSnapshot();
                    boolean first = a.getMetadata().getLastModifiedTimestamp() >= b.getMetadata().getLastModifiedTimestamp();
                    Snapshot win = first ? a : b, lose = first ? b : a;
                    o.put("data", read(win));
                    o.put("other", read(lose));
                    c.resolveConflict(x.getConflictId(), win).addOnCompleteListener(t -> call.resolve(o));
                    return;
                }
                Snapshot s = d.getData();
                o.put("data", read(s));
                c.discardAndClose(s);
                call.resolve(o);
            } catch (Exception e) { call.reject("net"); }
        });
    }

    @PluginMethod
    public void put(PluginCall call) {
        String s = call.getString("data");
        if (!games || s == null) { call.reject("off"); return; }
        byte[] b = s.getBytes(StandardCharsets.UTF_8);
        if (b.length > MAX) { call.reject("big"); return; }
        SnapshotsClient c = PlayGames.getSnapshotsClient(getActivity());
        c.open(NAME, true, SnapshotsClient.RESOLUTION_POLICY_MOST_RECENTLY_MODIFIED).addOnFailureListener(e -> call.reject("net")).addOnSuccessListener(d -> {
            Snapshot n = d.getData();
            if (n == null) { call.reject("net"); return; }
            n.getSnapshotContents().writeBytes(b);
            c.commitAndClose(n, new SnapshotMetadataChange.Builder().setDescription("Штам").build())
                .addOnFailureListener(e -> call.reject("net")).addOnSuccessListener(m -> call.resolve());
        });
    }

    private void token(PluginCall call, AuthorizationResult r) {
        if (r.getAccessToken() == null) { call.reject("deny"); return; }
        JSObject o = new JSObject();
        o.put("token", r.getAccessToken());
        o.put("exp", 3000);
        call.resolve(o);
    }

    @PluginMethod
    public void googleToken(PluginCall call) {
        if (!getContext().getResources().getBoolean(R.bool.google_drive)) { call.resolve(new JSObject()); return; }
        boolean inter = Boolean.TRUE.equals(call.getBoolean("interactive", false));
        AuthorizationRequest q = AuthorizationRequest.builder()
            .setRequestedScopes(Collections.singletonList(new Scope("https://www.googleapis.com/auth/drive.appdata"))).build();
        Identity.getAuthorizationClient(getActivity()).authorize(q).addOnFailureListener(e -> call.reject("net")).addOnSuccessListener(r -> {
            if (!r.hasResolution()) { token(call, r); return; }
            PendingIntent p = r.getPendingIntent();
            if (!inter || p == null || waiting != null) { call.resolve(new JSObject()); return; }
            waiting = call;
            ask.launch(new IntentSenderRequest.Builder(p.getIntentSender()).build());
        });
    }

    @PluginMethod
    public void googleOff(PluginCall call) { call.resolve(); }
}
