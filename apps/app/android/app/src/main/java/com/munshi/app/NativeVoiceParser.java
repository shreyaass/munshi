package com.munshi.app;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Native voice dictation parser mirroring @em/core's parseVoiceText()
 * so Android's built-in SpeechRecognizer populates the Floating Quick-Add Overlay cleanly.
 */
public final class NativeVoiceParser {
    public static final class Parsed {
        public String direction = "expense";
        public long amountPaise = 0;
        public String date = "";
        public String categoryId = "";
        public String accountId = "";
        public String remark = "";
        public String transcript = "";
    }

    private static final Map<String, Integer> WORD_NUMBERS = new HashMap<>();
    private static final Map<String, Integer> MULTIPLIERS = new HashMap<>();
    private static final Map<String, String[]> SYNONYMS = new HashMap<>();

    static {
        WORD_NUMBERS.put("zero", 0); WORD_NUMBERS.put("one", 1); WORD_NUMBERS.put("two", 2);
        WORD_NUMBERS.put("three", 3); WORD_NUMBERS.put("four", 4); WORD_NUMBERS.put("five", 5);
        WORD_NUMBERS.put("six", 6); WORD_NUMBERS.put("seven", 7); WORD_NUMBERS.put("eight", 8);
        WORD_NUMBERS.put("nine", 9); WORD_NUMBERS.put("ten", 10); WORD_NUMBERS.put("eleven", 11);
        WORD_NUMBERS.put("twelve", 12); WORD_NUMBERS.put("thirteen", 13); WORD_NUMBERS.put("fourteen", 14);
        WORD_NUMBERS.put("fifteen", 15); WORD_NUMBERS.put("sixteen", 16); WORD_NUMBERS.put("seventeen", 17);
        WORD_NUMBERS.put("eighteen", 18); WORD_NUMBERS.put("nineteen", 19); WORD_NUMBERS.put("twenty", 20);
        WORD_NUMBERS.put("thirty", 30); WORD_NUMBERS.put("forty", 40); WORD_NUMBERS.put("fifty", 50);
        WORD_NUMBERS.put("sixty", 60); WORD_NUMBERS.put("seventy", 70); WORD_NUMBERS.put("eighty", 80);
        WORD_NUMBERS.put("ninety", 90);

        MULTIPLIERS.put("hundred", 100);
        MULTIPLIERS.put("thousand", 1000);
        MULTIPLIERS.put("k", 1000);
        MULTIPLIERS.put("lakh", 100000);
        MULTIPLIERS.put("lac", 100000);

        SYNONYMS.put("food", new String[]{"chai", "tea", "coffee", "lunch", "dinner", "breakfast", "snack", "snacks", "swiggy", "zomato", "restaurant", "cafe", "hotel", "tiffin", "biryani", "pizza", "meal", "canteen", "eat", "dining"});
        SYNONYMS.put("groceries", new String[]{"grocery", "groceries", "sabzi", "vegetables", "fruits", "milk", "dairy", "zepto", "blinkit", "instamart", "bigbasket", "dmart", "kirana", "ration"});
        SYNONYMS.put("transport", new String[]{"auto", "rickshaw", "cab", "taxi", "uber", "ola", "rapido", "bus", "metro", "train", "petrol", "diesel", "fuel", "parking", "toll", "commute", "travel", "flight"});
        SYNONYMS.put("bills", new String[]{"bill", "bills", "electricity", "light", "water", "gas", "wifi", "broadband", "internet", "recharge", "mobile", "phone", "jio", "airtel", "rent", "maintenance"});
        SYNONYMS.put("shopping", new String[]{"shop", "shopping", "amazon", "flipkart", "myntra", "clothes", "shoes", "dress", "mall", "order"});
        SYNONYMS.put("health", new String[]{"doctor", "medicine", "medical", "pharmacy", "apollo", "hospital", "clinic", "tablet", "checkup", "health", "gym"});
        SYNONYMS.put("entertainment", new String[]{"movie", "cinema", "netflix", "spotify", "hotstar", "prime", "game", "concert", "party", "outing"});
        SYNONYMS.put("salary", new String[]{"salary", "paycheck", "stipend", "wage", "bonus"});
        SYNONYMS.put("refund", new String[]{"refund", "cashback", "reimbursement", "returned", "return"});
        SYNONYMS.put("interest", new String[]{"interest", "dividend", "yield"});
    }

    private NativeVoiceParser() {}

    public static Parsed parse(String transcript, JSONArray accounts, JSONArray categories) {
        Parsed out = new Parsed();
        Calendar cal = Calendar.getInstance();
        out.date = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(cal.getTime());
        if (transcript == null || transcript.trim().isEmpty()) return out;

        String clean = transcript.replaceAll("\\s+", " ").trim();
        String lower = clean.toLowerCase(Locale.US);
        out.transcript = clean;

        boolean hasIncome = Pattern.compile("\\b(received|earned|credited|income|salary|refund|cashback|got|reimbursement|dividend|bonus)\\b").matcher(lower).find();
        boolean hasExpense = Pattern.compile("\\b(spent|paid|expense|bought|purchased|debited|ordered|booked|bill)\\b").matcher(lower).find();
        out.direction = (hasIncome && !hasExpense) ? "income" : "expense";

        out.amountPaise = extractAmountPaise(clean);

        if (lower.contains("day before yesterday")) {
            cal.add(Calendar.DAY_OF_YEAR, -2);
            out.date = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(cal.getTime());
        } else if (lower.contains("yesterday")) {
            cal.add(Calendar.DAY_OF_YEAR, -1);
            out.date = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(cal.getTime());
        }

        out.categoryId = matchCategory(lower, out.direction, categories);
        out.accountId = matchAccount(lower, accounts);
        out.remark = extractRemark(clean);
        return out;
    }

    private static long extractAmountPaise(String text) {
        Matcher k = Pattern.compile("(?i)\\b(\\d+(?:\\.\\d+)?)\\s*k\\b").matcher(text);
        if (k.find()) {
            double r = Double.parseDouble(k.group(1)) * 1000.0;
            if (r > 0) return Math.round(r * 100.0);
        }
        Matcher mul = Pattern.compile("(?i)\\b(\\d+(?:\\.\\d+)?)\\s+(hundred|thousand|lakh|lac)\\b").matcher(text);
        if (mul.find()) {
            Integer factor = MULTIPLIERS.get(mul.group(2).toLowerCase(Locale.US));
            double r = Double.parseDouble(mul.group(1)) * (factor != null ? factor : 1);
            if (r > 0) return Math.round(r * 100.0);
        }
        String stripped = text.replaceAll("(?i)\\b(?:last\\s*4|ending\\s*(?:in|with)|account|a/c)\\s*\\d{4}\\b", "");
        Matcher dig = Pattern.compile("(?i)(?:₹|rs\\.?|inr)?\\s*(\\d[\\d,]*(?:\\.\\d{1,2})?)\\b").matcher(stripped);
        if (dig.find()) {
            try {
                double r = Double.parseDouble(dig.group(1).replace(",", ""));
                if (r > 0) return Math.round(r * 100.0);
            } catch (Exception ignored) {}
        }
        String[] tokens = text.toLowerCase(Locale.US).replaceAll("[^a-z0-9.\\s]", " ").split("\\s+");
        boolean found = false;
        double current = 0;
        double total = 0;
        for (String tok : tokens) {
            if (tok.isEmpty()) continue;
            if (WORD_NUMBERS.containsKey(tok)) {
                current += WORD_NUMBERS.get(tok);
                found = true;
            } else if (MULTIPLIERS.containsKey(tok)) {
                if (current == 0) current = 1;
                int m = MULTIPLIERS.get(tok);
                current *= m;
                if (m >= 1000) {
                    total += current;
                    current = 0;
                }
                found = true;
            } else if (found && !"and".equals(tok)) {
                break;
            }
        }
        double val = total + current;
        return (found && val > 0) ? Math.round(val * 100.0) : 0;
    }

    private static String matchCategory(String lower, String direction, JSONArray categories) {
        if (categories == null) return "";
        for (int i = 0; i < categories.length(); i++) {
            JSONObject c = categories.optJSONObject(i);
            if (c == null || !direction.equals(c.optString("type", "expense"))) continue;
            String name = c.optString("name", "").trim().toLowerCase(Locale.US);
            if (!name.isEmpty() && Pattern.compile("\\b" + Pattern.quote(name) + "\\b").matcher(lower).find()) {
                return c.optString("id", "");
            }
        }
        for (Map.Entry<String, String[]> entry : SYNONYMS.entrySet()) {
            boolean hit = false;
            for (String kw : entry.getValue()) {
                if (Pattern.compile("\\b" + Pattern.quote(kw) + "\\b").matcher(lower).find()) {
                    hit = true;
                    break;
                }
            }
            if (!hit) continue;
            for (int i = 0; i < categories.length(); i++) {
                JSONObject c = categories.optJSONObject(i);
                if (c == null || !direction.equals(c.optString("type", "expense"))) continue;
                String cname = c.optString("name", "").toLowerCase(Locale.US);
                if (cname.contains(entry.getKey())) return c.optString("id", "");
            }
        }
        return "";
    }

    private static String matchAccount(String lower, JSONArray accounts) {
        if (accounts == null) return "";
        Matcher l4 = Pattern.compile("\\b(\\d{4})\\b").matcher(lower);
        if (l4.find()) {
            String digits = l4.group(1);
            for (int i = 0; i < accounts.length(); i++) {
                JSONObject a = accounts.optJSONObject(i);
                if (a != null && digits.equals(a.optString("last4", "").trim())) {
                    return a.optString("id", "");
                }
            }
        }
        for (int i = 0; i < accounts.length(); i++) {
            JSONObject a = accounts.optJSONObject(i);
            if (a == null) continue;
            String nick = a.optString("name", "").trim().toLowerCase(Locale.US);
            String bank = a.optString("bankName", "").trim().toLowerCase(Locale.US);
            String first = nick.split("[\\s·-]+")[0];
            if (!nick.isEmpty() && lower.contains(nick)) return a.optString("id", "");
            if (!bank.isEmpty() && lower.contains(bank)) return a.optString("id", "");
            if (first.length() >= 3 && Pattern.compile("\\b" + Pattern.quote(first) + "\\b").matcher(lower).find()) {
                return a.optString("id", "");
            }
        }
        return "";
    }

    private static String extractRemark(String text) {
        Matcher explicit = Pattern.compile("(?i)\\b(?:remark|note|notes|memo|comment)\\s*(?:is|:)?\\s+(.+)$").matcher(text);
        if (explicit.find()) return explicit.group(1).trim();

        Matcher ctx = Pattern.compile("(?i)\\b(?:at|to|from|for)\\s+([a-z0-9][a-z0-9\\s.'&-]{1,40}?)(?=\\s+(?:from|via|in|using|on|today|yesterday|remark|note|account|bank)\\b|$)").matcher(text);
        if (ctx.find()) {
            String cand = ctx.group(1).trim();
            if (!cand.matches("(?i)^(?:rupees|rs|bucks|today|yesterday|me|my|bank|account|cash|card|upi)$")) {
                return cand;
            }
        }
        return "";
    }
}
