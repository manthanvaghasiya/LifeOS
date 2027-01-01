package com.lifeos.app;

import android.content.Intent;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(HealthConnectPlugin.class);
        registerPlugin(UpiDraftsPlugin.class);
        registerPlugin(BiometricUnlockPlugin.class);
        registerPlugin(ShareBridgePlugin.class);
        registerPlugin(WidgetBridgePlugin.class);
        registerPlugin(VoiceRecognizerPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        ShareBridgePlugin.Companion.handleIntent(this, getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        ShareBridgePlugin.Companion.handleIntent(this, intent);
    }
}
