package com.munshi.app;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(ShareReceiverPlugin.class);
        registerPlugin(MunshiWidgetPlugin.class);
        registerPlugin(AutoCapturePlugin.class);
        super.onCreate(savedInstanceState);
        ShareReceiverPlugin.processIntent(this, getIntent());
        AutoCapturePlugin.processIntent(this, getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        ShareReceiverPlugin.processIntent(this, intent);
        AutoCapturePlugin.processIntent(this, intent);
    }
}
