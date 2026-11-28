package com.munshi.app;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.PorterDuff;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.ContextCompat;
import androidx.core.content.res.ResourcesCompat;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Instant translucent Floating Quick-Add Overlay launched from the Munshi home widget
 * or Quick Settings tile. Mirrors the in-app theme (Obsidian Dark vs Warm Copper Light),
 * queues entries into SharedPreferences for Dexie + Google Sheet sync, and updates the
 * home widget immediately on save.
 */
public class QuickAddActivity extends AppCompatActivity {
    public static final String EXTRA_DIRECTION = "direction";
    public static final String EXTRA_CATEGORY_ID = "category_id";
    public static final String EXTRA_AMOUNT_PAISE = "amount_paise";
    public static final String EXTRA_OPEN_SCAN = "open_scan";
    public static final String EXTRA_OPEN_VOICE = "open_voice";

    private boolean isDark = true;
    private String direction = "expense";
    private String selectedCategoryId = "";
    private String selectedAccountId = "";
    private String entryDate = "";

    private JSONArray categories = new JSONArray();
    private JSONArray accounts = new JSONArray();

    private TextView btnExpense;
    private TextView btnIncome;
    private TextView btnVoice;
    private TextView btnScan;
    private TextView amtPrefix;
    private EditText amtInput;
    private EditText remarkInput;
    private Button btnSave;
    private LinearLayout catContainer;
    private LinearLayout bankContainer;
    private TextView scanBanner;
    private LinearLayout voiceWavePanel;
    private VoiceWaveView voiceWaveView;
    private TextView voicePartialLabel;

    private SpeechRecognizer speechRecognizer;
    private boolean isListeningVoice = false;

    private int colorBg;
    private int colorSurface;
    private int colorRaised;
    private int colorLine;
    private int colorText;
    private int colorMuted;
    private int colorAccent;
    private int colorOnAccent;
    private int colorIncome;
    private int colorDanger;

    private Typeface fontFraunces;
    private Typeface fontFrauncesBold;
    private Typeface fontInterMedium;
    private Typeface fontInterSemiBold;
    private Typeface fontMono;

    private ActivityResultLauncher<String> imagePickerLauncher;
    private ActivityResultLauncher<Intent> voiceLauncher;
    private ActivityResultLauncher<String> audioPermLauncher;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        SharedPreferences prefs =
            getSharedPreferences(MunshiWidgetProvider.PREFS_NAME, MODE_PRIVATE);
        isDark = !"light".equals(prefs.getString("theme", "dark"));
        loadPalette();
        loadFonts();

        try {
            categories = new JSONArray(prefs.getString("categories_json", "[]"));
        } catch (Exception ignored) {
            categories = new JSONArray();
        }
        try {
            accounts = new JSONArray(prefs.getString("accounts_json", "[]"));
        } catch (Exception ignored) {
            accounts = new JSONArray();
        }

        entryDate = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());

        Intent intent = getIntent();
        String extraDir = intent.getStringExtra(EXTRA_DIRECTION);
        if ("income".equals(extraDir)) direction = "income";
        selectedCategoryId = intent.getStringExtra(EXTRA_CATEGORY_ID);
        if (selectedCategoryId == null) selectedCategoryId = "";
        long presetPaise = intent.getLongExtra(EXTRA_AMOUNT_PAISE, 0);
        boolean openScan = intent.getBooleanExtra(EXTRA_OPEN_SCAN, false);
        boolean openVoice = intent.getBooleanExtra(EXTRA_OPEN_VOICE, false);

        if (accounts.length() > 0) {
            JSONObject firstAcc = accounts.optJSONObject(0);
            if (firstAcc != null) selectedAccountId = firstAcc.optString("id", "");
        }

        imagePickerLauncher = registerForActivityResult(
            new ActivityResultContracts.GetContent(),
            this::handlePickedImage
        );
        voiceLauncher = registerForActivityResult(
            new ActivityResultContracts.StartActivityForResult(),
            result -> {
                if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
                    ArrayList<String> matches =
                        result.getData().getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
                    if (matches != null && !matches.isEmpty()) {
                        handleVoiceTranscript(matches.get(0));
                    }
                }
            }
        );
        audioPermLauncher = registerForActivityResult(
            new ActivityResultContracts.RequestPermission(),
            granted -> {
                if (Boolean.TRUE.equals(granted)) {
                    startInlineSpeechRecognizer();
                } else {
                    launchSystemVoiceIntent();
                }
            }
        );

        buildUi(presetPaise);
        renderState();

        if (openVoice) {
            launchVoiceCapture();
        } else if (openScan) {
            imagePickerLauncher.launch("image/*");
        }
    }

    private void loadFonts() {
        try {
            fontFraunces = ResourcesCompat.getFont(this, R.font.fraunces_medium);
            fontInterMedium = ResourcesCompat.getFont(this, R.font.inter_medium);
            fontInterSemiBold = ResourcesCompat.getFont(this, R.font.inter_semibold);
            fontMono = ResourcesCompat.getFont(this, R.font.ibm_plex_mono_medium);
        } catch (Exception ignored) {}
        if (fontFraunces == null) fontFraunces = Typeface.SERIF;
        fontFrauncesBold = Typeface.create(fontFraunces, Typeface.BOLD);
        if (fontInterMedium == null) fontInterMedium = Typeface.SANS_SERIF;
        if (fontInterSemiBold == null) fontInterSemiBold = Typeface.DEFAULT_BOLD;
        if (fontMono == null) fontMono = Typeface.MONOSPACE;
    }

    private Drawable tintedIcon(int resId, int sizeDp, int tintColor) {
        Drawable d = ContextCompat.getDrawable(this, resId);
        if (d == null) return null;
        Drawable wrapped = d.mutate();
        wrapped.setBounds(0, 0, dp(sizeDp), dp(sizeDp));
        wrapped.setColorFilter(tintColor, PorterDuff.Mode.SRC_IN);
        return wrapped;
    }

    private void loadPalette() {
        colorBg = Color.parseColor(isDark ? "#0D0F12" : "#EFEDE8");
        colorSurface = Color.parseColor(isDark ? "#15181D" : "#FFFFFF");
        colorRaised = Color.parseColor(isDark ? "#1E232A" : "#F6F4EF");
        colorLine = Color.parseColor(isDark ? "#2C323B" : "#DDD9CF");
        colorText = Color.parseColor(isDark ? "#E9E6DF" : "#14171B");
        colorMuted = Color.parseColor(isDark ? "#9AA1AB" : "#5F6670");
        colorAccent = Color.parseColor(isDark ? "#C8A45C" : "#A95F32");
        colorOnAccent = Color.parseColor(isDark ? "#0D0F12" : "#FFFFFF");
        colorIncome = Color.parseColor(isDark ? "#6FB38F" : "#2F7A57");
        colorDanger = Color.parseColor(isDark ? "#EF4444" : "#DC2626");
    }

    private int dp(int value) {
        return Math.round(TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value,
            getResources().getDisplayMetrics()
        ));
    }

    private GradientDrawable roundedBox(int fill, int stroke, int radiusDp) {
        GradientDrawable gd = new GradientDrawable();
        gd.setColor(fill);
        if (stroke != Color.TRANSPARENT) {
            gd.setStroke(dp(1), stroke);
        }
        gd.setCornerRadius(dp(radiusDp));
        return gd;
    }

    private void buildUi(long presetPaise) {
        FrameLayout backdrop = new FrameLayout(this);
        backdrop.setBackgroundColor(Color.parseColor("#66000000"));
        backdrop.setOnClickListener(v -> finish());

        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setBackground(roundedBox(colorSurface, colorLine, 22));
        card.setPadding(dp(16), dp(16), dp(16), dp(16));
        card.setOnClickListener(v -> {}); // Prevent dismiss when tapping card

        FrameLayout.LayoutParams cardParams = new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        cardParams.gravity = Gravity.CENTER;
        cardParams.setMargins(dp(14), dp(14), dp(14), dp(14));
        backdrop.addView(card, cardParams);

        // Header Row: Title + Scan Button + Close
        LinearLayout headerRow = new LinearLayout(this);
        headerRow.setOrientation(LinearLayout.HORIZONTAL);
        headerRow.setGravity(Gravity.CENTER_VERTICAL);

        TextView title = new TextView(this);
        title.setText("Munshi Quick Add");
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        title.setTypeface(fontFrauncesBold, Typeface.BOLD);
        title.getPaint().setFakeBoldText(true);
        title.setTextColor(colorText);
        LinearLayout.LayoutParams titleLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        headerRow.addView(title, titleLp);

        btnVoice = new TextView(this);
        btnVoice.setText("Speak");
        btnVoice.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        btnVoice.setTypeface(fontInterSemiBold);
        btnVoice.setTextColor(colorAccent);
        btnVoice.setGravity(Gravity.CENTER_VERTICAL);
        btnVoice.setCompoundDrawables(tintedIcon(R.drawable.ic_mic_voice, 15, colorAccent), null, null, null);
        btnVoice.setCompoundDrawablePadding(dp(4));
        btnVoice.setBackground(roundedBox(colorRaised, colorLine, 16));
        btnVoice.setPadding(dp(10), dp(6), dp(11), dp(6));
        LinearLayout.LayoutParams bvLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        bvLp.rightMargin = dp(6);
        btnVoice.setOnClickListener(v -> launchVoiceCapture());
        headerRow.addView(btnVoice, bvLp);

        btnScan = new TextView(this);
        btnScan.setText("Scan");
        btnScan.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        btnScan.setTypeface(fontInterSemiBold);
        btnScan.setTextColor(colorAccent);
        btnScan.setGravity(Gravity.CENTER_VERTICAL);
        btnScan.setCompoundDrawables(tintedIcon(R.drawable.ic_scan_receipt, 15, colorAccent), null, null, null);
        btnScan.setCompoundDrawablePadding(dp(4));
        btnScan.setBackground(roundedBox(colorRaised, colorLine, 16));
        btnScan.setPadding(dp(10), dp(6), dp(11), dp(6));
        btnScan.setOnClickListener(v -> imagePickerLauncher.launch("image/*"));
        headerRow.addView(btnScan);

        TextView closeBtn = new TextView(this);
        closeBtn.setText("✕");
        closeBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        closeBtn.setTypeface(fontInterSemiBold);
        closeBtn.setTextColor(colorMuted);
        closeBtn.setPadding(dp(12), dp(4), dp(4), dp(4));
        closeBtn.setOnClickListener(v -> finish());
        headerRow.addView(closeBtn);
        card.addView(headerRow);

        // WhatsApp-style Live Voice Pitch Waveform Panel (hidden unless listening)
        voiceWavePanel = new LinearLayout(this);
        voiceWavePanel.setOrientation(LinearLayout.VERTICAL);
        voiceWavePanel.setBackground(roundedBox(colorRaised, colorAccent, 14));
        voiceWavePanel.setPadding(dp(12), dp(8), dp(12), dp(8));
        voiceWavePanel.setVisibility(View.GONE);
        LinearLayout.LayoutParams vwLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        vwLp.topMargin = dp(10);

        LinearLayout waveHeader = new LinearLayout(this);
        waveHeader.setOrientation(LinearLayout.HORIZONTAL);
        waveHeader.setGravity(Gravity.CENTER_VERTICAL);

        View recDot = new View(this);
        recDot.setBackground(roundedBox(colorDanger, Color.TRANSPARENT, 6));
        LinearLayout.LayoutParams dotLp = new LinearLayout.LayoutParams(dp(8), dp(8));
        dotLp.rightMargin = dp(6);
        waveHeader.addView(recDot, dotLp);

        TextView listeningTitle = new TextView(this);
        listeningTitle.setText("Listening voice pitch…");
        listeningTitle.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        listeningTitle.setTypeface(fontInterSemiBold);
        listeningTitle.setTextColor(colorText);
        waveHeader.addView(listeningTitle, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        TextView doneWaveBtn = new TextView(this);
        doneWaveBtn.setText("Done");
        doneWaveBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10);
        doneWaveBtn.setTypeface(fontInterSemiBold);
        doneWaveBtn.setTextColor(colorOnAccent);
        doneWaveBtn.setBackground(roundedBox(colorAccent, Color.TRANSPARENT, 10));
        doneWaveBtn.setPadding(dp(10), dp(4), dp(10), dp(4));
        doneWaveBtn.setOnClickListener(v -> stopInlineSpeechRecognizer(false));
        waveHeader.addView(doneWaveBtn);
        voiceWavePanel.addView(waveHeader);

        voiceWaveView = new VoiceWaveView(this, colorAccent);
        LinearLayout.LayoutParams waveViewLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            dp(28)
        );
        waveViewLp.topMargin = dp(6);
        voiceWavePanel.addView(voiceWaveView, waveViewLp);

        voicePartialLabel = new TextView(this);
        voicePartialLabel.setText("Say e.g. \"Spent 120 on chai from Kotak\"");
        voicePartialLabel.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        voicePartialLabel.setTypeface(fontInterMedium);
        voicePartialLabel.setTextColor(colorAccent);
        voicePartialLabel.setSingleLine(true);
        LinearLayout.LayoutParams vpLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        vpLp.topMargin = dp(4);
        voiceWavePanel.addView(voicePartialLabel, vpLp);
        card.addView(voiceWavePanel, vwLp);

        // Direction Switch
        LinearLayout dirRow = new LinearLayout(this);
        dirRow.setOrientation(LinearLayout.HORIZONTAL);
        dirRow.setBackground(roundedBox(colorRaised, colorLine, 12));
        dirRow.setPadding(dp(3), dp(3), dp(3), dp(3));
        LinearLayout.LayoutParams dirLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        dirLp.topMargin = dp(12);

        btnExpense = new TextView(this);
        btnExpense.setText("Expense");
        btnExpense.setGravity(Gravity.CENTER);
        btnExpense.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        btnExpense.setTypeface(fontInterSemiBold);
        btnExpense.setPadding(0, dp(8), 0, dp(8));
        btnExpense.setOnClickListener(v -> {
            direction = "expense";
            selectedCategoryId = "";
            renderState();
        });

        btnIncome = new TextView(this);
        btnIncome.setText("Income");
        btnIncome.setGravity(Gravity.CENTER);
        btnIncome.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        btnIncome.setTypeface(fontInterSemiBold);
        btnIncome.setPadding(0, dp(8), 0, dp(8));
        btnIncome.setOnClickListener(v -> {
            direction = "income";
            selectedCategoryId = "";
            renderState();
        });

        LinearLayout.LayoutParams halfLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        dirRow.addView(btnExpense, halfLp);
        dirRow.addView(btnIncome, halfLp);
        card.addView(dirRow, dirLp);

        // Scan banner (hidden until receipt scanned)
        scanBanner = new TextView(this);
        scanBanner.setVisibility(View.GONE);
        scanBanner.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        scanBanner.setTypeface(fontInterMedium);
        scanBanner.setTextColor(colorAccent);
        scanBanner.setBackground(roundedBox(colorRaised, colorAccent, 10));
        scanBanner.setPadding(dp(10), dp(6), dp(10), dp(6));
        LinearLayout.LayoutParams sbLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        sbLp.topMargin = dp(8);
        card.addView(scanBanner, sbLp);

        // Amount Card + Quick Amount Presets
        LinearLayout amtBox = new LinearLayout(this);
        amtBox.setOrientation(LinearLayout.VERTICAL);
        amtBox.setGravity(Gravity.CENTER_HORIZONTAL);
        amtBox.setBackground(roundedBox(colorRaised, colorLine, 14));
        amtBox.setPadding(dp(12), dp(10), dp(12), dp(10));
        LinearLayout.LayoutParams amtBoxLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        amtBoxLp.topMargin = dp(10);

        LinearLayout amtInputRow = new LinearLayout(this);
        amtInputRow.setOrientation(LinearLayout.HORIZONTAL);
        amtInputRow.setGravity(Gravity.CENTER);

        amtPrefix = new TextView(this);
        amtPrefix.setText("₹");
        amtPrefix.setTextSize(TypedValue.COMPLEX_UNIT_SP, 24);
        amtPrefix.setTypeface(fontMono);
        amtInputRow.addView(amtPrefix);

        amtInput = new EditText(this);
        amtInput.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL);
        amtInput.setBackground(null);
        amtInput.setHint("0");
        amtInput.setHintTextColor(colorMuted);
        amtInput.setTextColor(colorText);
        amtInput.setTextSize(TypedValue.COMPLEX_UNIT_SP, 28);
        amtInput.setTypeface(fontMono);
        amtInput.setGravity(Gravity.CENTER);
        amtInput.setMinWidth(dp(110));
        if (presetPaise > 0) {
            long rupees = presetPaise / 100;
            long frac = presetPaise % 100;
            amtInput.setText(frac == 0 ? String.valueOf(rupees) : String.format(Locale.US, "%d.%02d", rupees, frac));
            amtInput.setSelection(amtInput.getText().length());
        }
        amtInput.requestFocus();
        amtInputRow.addView(amtInput);
        amtBox.addView(amtInputRow);

        LinearLayout presetRow = new LinearLayout(this);
        presetRow.setOrientation(LinearLayout.HORIZONTAL);
        presetRow.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams prLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        prLp.topMargin = dp(6);
        int[] presets = { 50, 100, 200, 500 };
        for (int p : presets) {
            TextView chip = new TextView(this);
            chip.setText("₹" + p);
            chip.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
            chip.setTypeface(fontMono);
            chip.setTextColor(colorMuted);
            chip.setBackground(roundedBox(colorSurface, colorLine, 14));
            chip.setPadding(dp(10), dp(4), dp(10), dp(4));
            LinearLayout.LayoutParams cpLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            );
            cpLp.setMargins(dp(3), 0, dp(3), 0);
            chip.setOnClickListener(v -> {
                amtInput.setText(String.valueOf(p));
                amtInput.setSelection(amtInput.getText().length());
            });
            presetRow.addView(chip, cpLp);
        }
        amtBox.addView(presetRow, prLp);
        card.addView(amtBox, amtBoxLp);

        // Category Section
        TextView catLabel = makeSectionLabel("CATEGORY");
        card.addView(catLabel);
        HorizontalScrollView catScroll = new HorizontalScrollView(this);
        catScroll.setHorizontalScrollBarEnabled(false);
        catContainer = new LinearLayout(this);
        catContainer.setOrientation(LinearLayout.HORIZONTAL);
        catScroll.addView(catContainer);
        card.addView(catScroll);

        // Bank / Account Section
        TextView bankLabel = makeSectionLabel("BANK / ACCOUNT");
        card.addView(bankLabel);
        HorizontalScrollView bankScroll = new HorizontalScrollView(this);
        bankScroll.setHorizontalScrollBarEnabled(false);
        bankContainer = new LinearLayout(this);
        bankContainer.setOrientation(LinearLayout.HORIZONTAL);
        bankScroll.addView(bankContainer);
        card.addView(bankScroll);

        // Remark + Save Row
        LinearLayout bottomRow = new LinearLayout(this);
        bottomRow.setOrientation(LinearLayout.HORIZONTAL);
        bottomRow.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout.LayoutParams brLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        brLp.topMargin = dp(12);

        remarkInput = new EditText(this);
        remarkInput.setHint("Remark / Payee...");
        remarkInput.setHintTextColor(colorMuted);
        remarkInput.setTextColor(colorText);
        remarkInput.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        remarkInput.setTypeface(fontInterMedium);
        remarkInput.setBackground(roundedBox(colorRaised, colorLine, 12));
        remarkInput.setPadding(dp(12), dp(10), dp(12), dp(10));
        remarkInput.setSingleLine(true);
        LinearLayout.LayoutParams remLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        remLp.rightMargin = dp(8);
        bottomRow.addView(remarkInput, remLp);

        btnSave = new Button(this);
        btnSave.setText("Save");
        btnSave.setAllCaps(false);
        btnSave.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        btnSave.setTypeface(fontInterSemiBold);
        btnSave.setTextColor(colorOnAccent);
        btnSave.setBackground(roundedBox(colorAccent, Color.TRANSPARENT, 12));
        btnSave.setPadding(dp(18), dp(10), dp(18), dp(10));
        btnSave.setOnClickListener(v -> handleSave());
        bottomRow.addView(btnSave);

        card.addView(bottomRow, brLp);
        setContentView(backdrop);
    }

    private TextView makeSectionLabel(String text) {
        TextView label = new TextView(this);
        label.setText(text);
        label.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10);
        label.setTypeface(fontInterSemiBold);
        label.setLetterSpacing(0.1f);
        label.setTextColor(colorMuted);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        lp.topMargin = dp(10);
        lp.bottomMargin = dp(5);
        label.setLayoutParams(lp);
        return label;
    }

    private void renderState() {
        if ("expense".equals(direction)) {
            btnExpense.setBackground(roundedBox(colorAccent, Color.TRANSPARENT, 9));
            btnExpense.setTextColor(colorOnAccent);
            btnIncome.setBackground(null);
            btnIncome.setTextColor(colorMuted);
            amtPrefix.setText("₹");
            amtPrefix.setTextColor(colorAccent);
        } else {
            btnIncome.setBackground(roundedBox(colorIncome, Color.TRANSPARENT, 9));
            btnIncome.setTextColor(Color.parseColor("#0D0F12"));
            btnExpense.setBackground(null);
            btnExpense.setTextColor(colorMuted);
            amtPrefix.setText("+ ₹");
            amtPrefix.setTextColor(colorIncome);
        }

        // Render Category Chips for current direction
        catContainer.removeAllViews();
        List<JSONObject> filteredCats = new ArrayList<>();
        for (int i = 0; i < categories.length(); i++) {
            JSONObject c = categories.optJSONObject(i);
            if (c != null && direction.equals(c.optString("type", "expense"))) {
                filteredCats.add(c);
            }
        }
        boolean hasSelectedCat = false;
        for (JSONObject c : filteredCats) {
            if (c.optString("id").equals(selectedCategoryId)) {
                hasSelectedCat = true;
                break;
            }
        }
        if (!hasSelectedCat && !filteredCats.isEmpty()) {
            selectedCategoryId = filteredCats.get(0).optString("id", "");
        }

        if (filteredCats.isEmpty()) {
            TextView empty = new TextView(this);
            empty.setText("Open Munshi to add a category first");
            empty.setTextColor(colorMuted);
            empty.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
            catContainer.addView(empty);
        } else {
            for (JSONObject c : filteredCats) {
                String id = c.optString("id", "");
                String icon = c.optString("icon", "");
                String name = c.optString("name", "");
                boolean active = id.equals(selectedCategoryId);

                TextView chip = new TextView(this);
                chip.setText((!icon.isEmpty() ? icon + " " : "") + name);
                chip.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
                chip.setTypeface(fontInterMedium);
                chip.setTextColor(active ? colorAccent : colorMuted);
                chip.setBackground(roundedBox(colorRaised, active ? colorAccent : colorLine, 18));
                chip.setPadding(dp(12), dp(6), dp(12), dp(6));
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT
                );
                lp.rightMargin = dp(6);
                chip.setOnClickListener(v -> {
                    selectedCategoryId = id;
                    renderState();
                });
                catContainer.addView(chip, lp);
            }
        }

        // Render Bank / Account Chips
        bankContainer.removeAllViews();
        if (accounts.length() == 0) {
            TextView emptyAcc = new TextView(this);
            emptyAcc.setText("Open Munshi to connect an account");
            emptyAcc.setTextColor(colorMuted);
            emptyAcc.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
            bankContainer.addView(emptyAcc);
        } else {
            for (int i = 0; i < accounts.length(); i++) {
                JSONObject a = accounts.optJSONObject(i);
                if (a == null) continue;
                String id = a.optString("id", "");
                String name = a.optString("name", "Account");
                boolean active = id.equals(selectedAccountId);

                TextView chip = new TextView(this);
                chip.setText(name);
                chip.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
                chip.setTypeface(fontInterMedium);
                chip.setTextColor(active ? colorAccent : colorMuted);
                chip.setBackground(roundedBox(colorRaised, active ? colorAccent : colorLine, 18));
                chip.setPadding(dp(12), dp(6), dp(12), dp(6));
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT
                );
                lp.rightMargin = dp(6);
                chip.setOnClickListener(v -> {
                    selectedAccountId = id;
                    renderState();
                });
                bankContainer.addView(chip, lp);
            }
        }
    }

    @Override
    protected void onDestroy() {
        stopInlineSpeechRecognizer(true);
        if (speechRecognizer != null) {
            speechRecognizer.destroy();
            speechRecognizer = null;
        }
        super.onDestroy();
    }

    private void launchVoiceCapture() {
        if (isListeningVoice) {
            stopInlineSpeechRecognizer(false);
            return;
        }
        if (SpeechRecognizer.isRecognitionAvailable(this)) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
                == PackageManager.PERMISSION_GRANTED) {
                startInlineSpeechRecognizer();
            } else {
                audioPermLauncher.launch(Manifest.permission.RECORD_AUDIO);
            }
            return;
        }
        launchSystemVoiceIntent();
    }

    private void launchSystemVoiceIntent() {
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-IN");
        intent.putExtra(RecognizerIntent.EXTRA_PROMPT, "Say e.g. 'Spent 120 on chai from Kotak'");
        try {
            voiceLauncher.launch(intent);
        } catch (Exception e) {
            Toast.makeText(this, "Speech recognition not available on this device.", Toast.LENGTH_SHORT).show();
        }
    }

    private void startInlineSpeechRecognizer() {
        if (speechRecognizer != null) {
            speechRecognizer.destroy();
        }
        speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this);
        isListeningVoice = true;
        btnVoice.setText("Stop");
        voiceWaveView.resetWave();
        voicePartialLabel.setText("Say e.g. \"Spent 120 on chai from Kotak\"");
        voiceWavePanel.setVisibility(View.VISIBLE);
        scanBanner.setVisibility(View.GONE);

        speechRecognizer.setRecognitionListener(new RecognitionListener() {
            @Override
            public void onReadyForSpeech(Bundle params) {}

            @Override
            public void onBeginningOfSpeech() {}

            @Override
            public void onRmsChanged(float rmsdB) {
                if (isListeningVoice) {
                    // Android rmsdB ranges roughly -2..12 dB
                    float norm = Math.max(0.08f, Math.min(1.0f, (rmsdB + 2f) / 12f));
                    voiceWaveView.pushLevel(norm);
                }
            }

            @Override
            public void onBufferReceived(byte[] buffer) {}

            @Override
            public void onEndOfSpeech() {}

            @Override
            public void onError(int error) {
                isListeningVoice = false;
                btnVoice.setText("Speak");
                voiceWavePanel.setVisibility(View.GONE);
                if (error != SpeechRecognizer.ERROR_CLIENT && error != SpeechRecognizer.ERROR_SPEECH_TIMEOUT && error != SpeechRecognizer.ERROR_NO_MATCH) {
                    launchSystemVoiceIntent();
                } else if (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) {
                    Toast.makeText(QuickAddActivity.this, "No speech heard — tap Speak to try again", Toast.LENGTH_SHORT).show();
                }
            }

            @Override
            public void onResults(Bundle results) {
                isListeningVoice = false;
                btnVoice.setText("Speak");
                voiceWavePanel.setVisibility(View.GONE);
                ArrayList<String> matches =
                    results != null ? results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION) : null;
                if (matches != null && !matches.isEmpty()) {
                    handleVoiceTranscript(matches.get(0));
                }
            }

            @Override
            public void onPartialResults(Bundle partialResults) {
                ArrayList<String> partial =
                    partialResults != null ? partialResults.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION) : null;
                if (partial != null && !partial.isEmpty() && !partial.get(0).trim().isEmpty()) {
                    voicePartialLabel.setText("\"" + partial.get(0).trim() + "\"");
                }
            }

            @Override
            public void onEvent(int eventType, Bundle params) {}
        });

        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-IN");
        intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        speechRecognizer.startListening(intent);
    }

    private void stopInlineSpeechRecognizer(boolean cancelled) {
        if (!isListeningVoice) return;
        isListeningVoice = false;
        btnVoice.setText("Speak");
        voiceWavePanel.setVisibility(View.GONE);
        if (speechRecognizer != null) {
            try {
                if (cancelled) {
                    speechRecognizer.cancel();
                } else {
                    speechRecognizer.stopListening();
                }
            } catch (Exception ignored) {}
        }
    }

    private static final class VoiceWaveView extends View {
        private static final int BARS = 26;
        private final float[] levels = new float[BARS];
        private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final int barColor;

        VoiceWaveView(Context context, int barColor) {
            super(context);
            this.barColor = barColor;
            for (int i = 0; i < BARS; i++) levels[i] = 0.12f;
        }

        void resetWave() {
            for (int i = 0; i < BARS; i++) levels[i] = 0.12f;
            invalidate();
        }

        void pushLevel(float norm) {
            for (int i = 0; i < BARS - 1; i++) {
                levels[i] = levels[i + 1];
            }
            levels[BARS - 1] = norm;
            invalidate();
        }

        @Override
        protected void onDraw(Canvas canvas) {
            super.onDraw(canvas);
            float w = getWidth();
            float h = getHeight();
            if (w <= 0 || h <= 0) return;

            float slot = w / BARS;
            float barW = Math.max(3f, slot * 0.48f);
            float minH = h * 0.16f;
            float maxH = h * 0.92f;

            paint.setColor(barColor);
            for (int i = 0; i < BARS; i++) {
                float lvl = levels[i];
                float barH = minH + (maxH - minH) * lvl;
                float cx = i * slot + slot / 2f;
                float top = (h - barH) / 2f;
                paint.setAlpha((int) ((0.4f + 0.6f * lvl) * 255));
                canvas.drawRoundRect(
                    new RectF(cx - barW / 2f, top, cx + barW / 2f, top + barH),
                    barW / 2f,
                    barW / 2f,
                    paint
                );
            }
        }
    }

    private void handleVoiceTranscript(String transcript) {
        NativeVoiceParser.Parsed parsed =
            NativeVoiceParser.parse(transcript, accounts, categories);
        direction = parsed.direction;
        if (parsed.amountPaise > 0) {
            long r = parsed.amountPaise / 100;
            long f = parsed.amountPaise % 100;
            amtInput.setText(f == 0 ? String.valueOf(r) : String.format(Locale.US, "%d.%02d", r, f));
            amtInput.setSelection(amtInput.getText().length());
        }
        if (!parsed.date.isEmpty()) entryDate = parsed.date;
        if (!parsed.categoryId.isEmpty()) selectedCategoryId = parsed.categoryId;
        if (!parsed.accountId.isEmpty()) selectedAccountId = parsed.accountId;
        if (!parsed.remark.isEmpty()) remarkInput.setText(parsed.remark);

        scanBanner.setText("Heard: \"" + parsed.transcript + "\" — verify & tap Save");
        scanBanner.setVisibility(View.VISIBLE);
        renderState();
    }

    private void handlePickedImage(Uri uri) {
        if (uri == null) return;
        btnScan.setText("Reading…");
        btnScan.setEnabled(false);
        try {
            InputImage image = InputImage.fromFilePath(this, uri);
            TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
                .process(image)
                .addOnSuccessListener(visionText -> {
                    btnScan.setText("Scan");
                    btnScan.setEnabled(true);
                    NativeReceiptParser.Parsed parsed =
                        NativeReceiptParser.parse(visionText.getText(), accounts);
                    if (parsed.amountPaise <= 0 && parsed.payee.isEmpty()) {
                        Toast.makeText(this, "Could not detect payment details in that image.", Toast.LENGTH_SHORT).show();
                        return;
                    }
                    direction = parsed.direction;
                    if (parsed.amountPaise > 0) {
                        long r = parsed.amountPaise / 100;
                        long f = parsed.amountPaise % 100;
                        amtInput.setText(f == 0 ? String.valueOf(r) : String.format(Locale.US, "%d.%02d", r, f));
                        amtInput.setSelection(amtInput.getText().length());
                    }
                    if (!parsed.date.isEmpty()) entryDate = parsed.date;
                    if (!parsed.matchedAccountId.isEmpty()) selectedAccountId = parsed.matchedAccountId;
                    if (!parsed.remark.isEmpty()) remarkInput.setText(parsed.remark);

                    scanBanner.setText("Scanned from screenshot — verify & tap Save");
                    scanBanner.setVisibility(View.VISIBLE);
                    renderState();
                })
                .addOnFailureListener(e -> {
                    btnScan.setText("Scan");
                    btnScan.setEnabled(true);
                    Toast.makeText(this, "Failed to scan image.", Toast.LENGTH_SHORT).show();
                });
        } catch (Exception e) {
            btnScan.setText("Scan");
            btnScan.setEnabled(true);
            Toast.makeText(this, "Could not open image.", Toast.LENGTH_SHORT).show();
        }
    }

    private void handleSave() {
        String rawAmt = amtInput.getText().toString().trim();
        long paise = 0;
        try {
            if (!rawAmt.isEmpty()) paise = Math.round(Double.parseDouble(rawAmt) * 100.0);
        } catch (Exception ignored) {}

        if (paise <= 0) {
            Toast.makeText(this, "Enter a valid amount", Toast.LENGTH_SHORT).show();
            return;
        }
        if (selectedCategoryId.isEmpty() || selectedAccountId.isEmpty()) {
            Toast.makeText(this, "Open Munshi once to finish account/category setup", Toast.LENGTH_SHORT).show();
            return;
        }

        SharedPreferences prefs =
            getSharedPreferences(MunshiWidgetProvider.PREFS_NAME, MODE_PRIVATE);
        try {
            JSONArray queue = new JSONArray(prefs.getString("pending_widget_entries", "[]"));
            JSONObject entry = new JSONObject();
            entry.put("direction", direction);
            entry.put("amountPaise", paise);
            entry.put("categoryId", selectedCategoryId);
            entry.put("accountId", selectedAccountId);
            entry.put("date", entryDate);
            entry.put("remark", remarkInput.getText().toString().trim());
            entry.put("createdAt", System.currentTimeMillis());
            queue.put(entry);

            SharedPreferences.Editor ed = prefs.edit();
            ed.putString("pending_widget_entries", queue.toString());

            // Optimistically update the Home-Screen Widget immediately!
            if ("expense".equals(direction)) {
                long left = prefs.getLong("limit_left_paise", 0) - paise;
                long total = prefs.getLong("limit_total_paise", 0);
                long todaySpent = prefs.getLong("spent_today_paise", 0) + paise;
                int daysLeft = Math.max(1, prefs.getInt("days_left", 1));
                ed.putLong("limit_left_paise", left);
                ed.putLong("spent_today_paise", todaySpent);
                ed.putLong("safe_daily_paise", left > 0 ? Math.round((double) left / daysLeft) : 0L);
                if (total > 0) {
                    long spentMonth = total - left;
                    int pct = (int) Math.max(0, Math.round((spentMonth * 100.0) / total));
                    ed.putInt("percent_used", pct);
                }
            }
            ed.apply();

            MunshiWidgetProvider.updateAllWidgets(this);
            MunshiWidgetPlugin.notifyEntrySaved();

            Toast.makeText(this, "Saved to Munshi ✓", Toast.LENGTH_SHORT).show();
            setResult(Activity.RESULT_OK);
            finish();
        } catch (Exception e) {
            Toast.makeText(this, "Could not save entry", Toast.LENGTH_SHORT).show();
        }
    }
}
