package com.beeloop.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BeeVolumePlugin.class);
        registerPlugin(BeePlayerPlugin.class);
        registerPlugin(BeeVisualizerPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
