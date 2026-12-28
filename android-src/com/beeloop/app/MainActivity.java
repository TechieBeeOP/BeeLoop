package com.beeloop.app;

import android.app.Activity;
import android.content.IntentSender;
import android.os.Bundle;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private ActivityResultLauncher<IntentSenderRequest> writeLauncher;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BeeVolumePlugin.class);
        registerPlugin(BeePlayerPlugin.class);
        registerPlugin(BeeVisualizerPlugin.class);
        registerPlugin(BeeTagsPlugin.class);
        registerPlugin(BeeSharePlugin.class);
        super.onCreate(savedInstanceState);
        // must be registered before the activity starts; used for the "Allow modify" system dialog
        writeLauncher = registerForActivityResult(new ActivityResultContracts.StartIntentSenderForResult(), result ->
                BeeTagsPlugin.onWriteResult(result.getResultCode() == Activity.RESULT_OK));
    }

    /** Opens the Android "Allow BeeLoop to modify this file" dialog. */
    public void launchWriteRequest(IntentSender sender) {
        writeLauncher.launch(new IntentSenderRequest.Builder(sender).build());
    }
}
