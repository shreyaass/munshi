package com.munshi.app;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Lightweight native mirror of @em/core's multi-bank receipt parser so the
 * floating Quick-Add widget overlay can pre-fill fields instantaneously from ML Kit OCR.
 */
public final class NativeReceiptParser {
    public static final class Parsed {
        public String direction = "expense";
        public long amountPaise = 0;
        public String date = "";
        public String payee = "";
        public String remark = "";
        public String referenceId = "";
        public String matchedAccountId = "";
    }

    private static final Map<String, String> MONTHS = new HashMap<>();
    static {
        MONTHS.put("jan", "01"); MONTHS.put("january", "01");
        MONTHS.put("feb", "02"); MONTHS.put("february", "02");
        MONTHS.put("mar", "03"); MONTHS.put("march", "03");
        MONTHS.put("apr", "04"); MONTHS.put("april", "04");
        MONTHS.put("may", "05");
        MONTHS.put("jun", "06"); MONTHS.put("june", "06");
        MONTHS.put("jul", "07"); MONTHS.put("july", "07");
        MONTHS.put("aug", "08"); MONTHS.put("august", "08");
        MONTHS.put("sep", "09"); MONTHS.put("sept", "09"); MONTHS.put("september", "09");
        MONTHS.put("oct", "10"); MONTHS.put("october", "10");
        MONTHS.put("nov", "11"); MONTHS.put("november", "11");
        MONTHS.put("dec", "12"); MONTHS.put("december", "12");
    }

    private NativeReceiptParser() {}

    public static Parsed parse(String rawText, JSONArray accounts) {
        Parsed out = new Parsed();
        out.date = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
        if (rawText == null || rawText.trim().isEmpty()) {
            return out;
        }

        String normalized = rawText.replace("\r", "");
        String[] rawLines = normalized.split("\n");
        String[] lines = new String[rawLines.length];
        for (int i = 0; i < rawLines.length; i++) {
            lines[i] = rawLines[i].replaceAll("\\s+", " ").trim();
        }

        boolean hasExpense = Pattern.compile(
            "\\b(paid\\s+to|biller(?:\\s+name)?|debit\\s+account|debited(?:\\s+from)?|debited\\s+for|paid\\s+from|sent\\s+from|payment\\s+to|sent\\s+to|benef.?ciary\\s+name|spent\\s+at|trf\\s+to)\\b",
            Pattern.CASE_INSENSITIVE
        ).matcher(normalized).find();

        boolean hasIncome = Pattern.compile(
            "\\b(received\\s+from|credited(?:\\s+(?:to|with|by))?|credit\\s+account|deposited)\\b",
            Pattern.CASE_INSENSITIVE
        ).matcher(normalized).find();
        if (!hasIncome && !hasExpense) {
            for (String l : lines) {
                if (Pattern.compile("^from\\s+(?!account\\b)[a-z]", Pattern.CASE_INSENSITIVE).matcher(l).find()) {
                    hasIncome = true;
                    break;
                }
            }
        }
        out.direction = (hasIncome && !hasExpense) ? "income" : "expense";

        out.amountPaise = extractAmountPaise(lines, normalized);
        String parsedDate = extractDate(normalized);
        if (!parsedDate.isEmpty()) out.date = parsedDate;
        out.referenceId = extractReferenceId(lines, normalized);
        out.payee = extractPayee(lines, normalized, out.direction);

        if (!out.payee.isEmpty() && !out.referenceId.isEmpty()) {
            out.remark = out.payee + " · Ref: " + out.referenceId;
        } else if (!out.payee.isEmpty()) {
            out.remark = out.payee;
        } else if (!out.referenceId.isEmpty()) {
            out.remark = "Ref: " + out.referenceId;
        }

        out.matchedAccountId = matchAccount(normalized, accounts);
        return out;
    }

    private static long parseNumberToPaise(String numStr) {
        try {
            String clean = numStr.replace(",", "").trim();
            if (clean.isEmpty()) return 0;
            double v = Double.parseDouble(clean);
            long paise = Math.round(v * 100.0);
            return paise > 0 && paise < 1_000_000_000L ? paise : 0;
        } catch (Exception e) {
            return 0;
        }
    }

    private static long extractAmountPaise(String[] lines, String text) {
        for (int i = 0; i < lines.length; i++) {
            String l = lines[i];
            if (l.matches("(?i)^(?:(?:transfer|transaction)\\s+)?amount\\b[:\\-\\s]*$") && i + 1 < lines.length) {
                String next = lines[i + 1].replaceFirst("(?i)^(?:₹|rss?\\.?|inr)\\s*", "");
                long p = parseNumberToPaise(next);
                if (p > 0) return p;
            }
            Matcher m = Pattern.compile("(?i)\\b(?:(?:transfer|transaction)\\s+)?(?:amount|amt)\\b[:\\-\\s]*(?:₹|rss?\\.?|inr)?\\s*([\\d,]+(?:\\.\\d{1,2})?)").matcher(l);
            if (m.find()) {
                long p = parseNumberToPaise(m.group(1));
                if (p > 0) return p;
            }
        }
        String noBal = text.replaceAll("(?i)\\b(?:avbl|avl|available)?\\s*bal(?:ance)?\\s*[:\\-]?\\s*(?:₹|rss?\\.?|inr)?\\s*[\\d,]+(?:\\.\\d{1,2})?", "");
        Matcher cm = Pattern.compile("(?i)(?:₹|rss?\\.?|inr)\\s*([\\d,]+(?:\\.\\d{1,2})?)").matcher(noBal);
        while (cm.find()) {
            String rawNum = cm.group(1);
            String intPart = rawNum.replace(",", "").split("\\.")[0];
            if (intPart.length() <= 8) {
                long p = parseNumberToPaise(rawNum);
                if (p > 0) return p;
            }
        }
        return 0;
    }

    private static String extractDate(String text) {
        Matcher iso = Pattern.compile("\\b(20\\d{2})-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])\\b").matcher(text);
        if (iso.find()) return iso.group(1) + "-" + iso.group(2) + "-" + iso.group(3);

        Matcher named = Pattern.compile(
            "(?i)\\b(0?[1-9]|[12]\\d|3[01])[\\s,-]+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)[\\s,-]+(\\d{2,4})\\b"
        ).matcher(text);
        if (named.find()) {
            String d = named.group(1).length() == 1 ? "0" + named.group(1) : named.group(1);
            String m = MONTHS.get(named.group(2).toLowerCase(Locale.US));
            String y = named.group(3);
            if (y.length() == 2) y = "20" + y;
            if (m != null) return y + "-" + m + "-" + d;
        }

        Matcher num = Pattern.compile("\\b(0?[1-9]|[12]\\d|3[01])[/-](0?[1-9]|1[0-2])[/-](\\d{2,4})\\b").matcher(text);
        if (num.find()) {
            String d = num.group(1).length() == 1 ? "0" + num.group(1) : num.group(1);
            String m = num.group(2).length() == 1 ? "0" + num.group(2) : num.group(2);
            String y = num.group(3);
            if (y.length() == 2) y = "20" + y;
            return y + "-" + m + "-" + d;
        }
        return "";
    }

    private static String extractReferenceId(String[] lines, String text) {
        for (int i = 0; i < lines.length - 1; i++) {
            if (lines[i].matches("(?i)^(?:upi\\s+(?:transaction|reference|ref\\.?)\\s*(?:id|no\\.?|number)?|(?:google|npci|google\\/npci)\\s+transaction\\s+(?:id|ref\\.?)|transaction\\s+(?:reference\\s*(?:no\\.?|number|id)?|id)|utr(?:\\s*(?:no\\.?|number|id))?|rrn|approval\\s+(?:no\\.?|number)|order\\s*id|ref(?:erence)?\\s*(?:no\\.?|number|id)?|txn\\s*id)$")) {
                if (lines[i + 1].matches("(?i)^[A-Z0-9]{8,24}$")) {
                    return lines[i + 1];
                }
            }
        }
        Matcher m = Pattern.compile("(?i)(?:upi[ \\t]+(?:ref(?:erence)?\\.?|txn|transaction)[ \\t]*(?:no\\.?|number|id)?|ref(?:erence)?\\.?[ \\t]*(?:no\\.?|number|id)?|order[ \\t]*id|utr(?:[ \\t]*(?:no\\.?|id))?|rrn|txn[ \\t]*id)[ \\t]*[:\\-#]*[ \\t]*([A-Z0-9]{8,24})(?![@\\-a-zA-Z0-9_])").matcher(text);
        if (m.find()) return m.group(1);
        return "";
    }

    private static String extractPayee(String[] lines, String text, String direction) {
        String[] stacked = "income".equals(direction)
            ? new String[]{"(?i)^received\\s+from$", "(?i)^credited\\s+by$", "(?i)^sender(?:\\s+name)?$", "(?i)^remitter(?:\\s+name)?$", "(?i)^from$", "(?i)^paid\\s+to$", "(?i)^benef.?ciary(?:\\s+name)?$"}
            : new String[]{"(?i)^paid\\s+to$", "(?i)^biller(?:\\s+name)?$", "(?i)^benef.?ciary(?:\\s+name)?$", "(?i)^(?:sent|transfer(?:red)?|payment)\\s+to$", "(?i)^merchant(?:\\s+name)?$", "(?i)^to$"};
        for (String pat : stacked) {
            for (int i = 0; i < lines.length - 1; i++) {
                if (lines[i].matches(pat)) {
                    String cand = cleanPayee(lines[i + 1]);
                    if (!cand.isEmpty()) return cand;
                }
            }
        }
        String[] inline = "income".equals(direction)
            ? new String[]{"(?i)^received\\s+from\\s*[:\\-]?\\s*(.+)$", "(?i)^from\\s*[:\\-]?\\s+(?!account\\b)(.+)$"}
            : new String[]{"(?i)^paid\\s+to\\s*[:\\-]?\\s*(.+)$", "(?i)^biller(?:\\s+name)?\\s*[:\\-]?\\s*(.+)$", "(?i)^benef.?ciary(?:\\s+name)?\\s*[:\\-]\\s*(.+)$", "(?i)^(?:sent|transferred|trf)\\s+to\\s*[:\\-]?\\s*(.+)$", "(?i)^to\\s*[:\\-]\\s*(.+)$"};
        for (String pat : inline) {
            for (String l : lines) {
                Matcher m = Pattern.compile(pat).matcher(l);
                if (m.find()) {
                    String cand = cleanPayee(m.group(1));
                    if (!cand.isEmpty()) return cand;
                }
            }
        }
        return "";
    }

    private static String cleanPayee(String raw) {
        String s = raw == null ? "" : raw.replaceAll("(?i)\\s+on\\s+(?:google\\s*pay|phonepe|paytm|bhim)$", "").replaceAll("\\.{3,}$", "").trim();
        if (s.length() < 2) return "";
        if (s.contains("@") || s.matches("(?i)^(?:savings|current)\\s*(?:a/?c|account).*")) return "";
        if (s.matches("(?i)^(?:transaction\\s+successful|payment\\s+successful|completed|paid|received)$")) return "";
        return s;
    }

    private static String matchAccount(String text, JSONArray accounts) {
        if (accounts == null || accounts.length() == 0) return "";
        Matcher last4Matcher = Pattern.compile("(?i)(?:\\b(?:bank|savings|current|account|acct|card)\\b[^\\n\\d@]{0,24}(?:\\*+|X+|x+)?|(?:[Xx*•·]{2,}|(?:a/?c|acct)(?:\\s+no\\.?)?[:\\s.\\-*Xx]*))\\s*(\\d{4})\\b(?!\\s*@)").matcher(text);
        String last4 = last4Matcher.find() ? last4Matcher.group(1) : "";
        if (!last4.isEmpty()) {
            for (int i = 0; i < accounts.length(); i++) {
                JSONObject obj = accounts.optJSONObject(i);
                if (obj != null && last4.equals(obj.optString("last4", "").trim())) {
                    return obj.optString("id", "");
                }
            }
        }
        String lower = text.toLowerCase(Locale.US);
        for (int i = 0; i < accounts.length(); i++) {
            JSONObject obj = accounts.optJSONObject(i);
            if (obj == null) continue;
            String bankName = obj.optString("bankName", "").toLowerCase(Locale.US);
            String name = obj.optString("name", "").toLowerCase(Locale.US);
            if ((!bankName.isEmpty() && lower.contains(bankName)) || (!name.isEmpty() && lower.contains(name))) {
                return obj.optString("id", "");
            }
        }
        return "";
    }
}
