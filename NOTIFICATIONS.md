# Munshi Notifications Catalog

Single source of truth for **all** Munshi in-app Inbox alerts & scheduled reminders across **English (`en`)**, **Hinglish (`hinglish`)**, and **Marathi (`mr`, 100% gender-neutral)**.
- **Edit copy or timings:** change any line below — both the Bell Inbox and Android scheduler read directly from this file.
- **Add a custom reminder:** append a `## <id> | time:<HH:MM> | badge:<TAG> | tone:<accent|income|expense|neutral> | cta:<Button>:<action>` block anywhere at the bottom (`actions`: `open-monthly-limit`, `open-close-month`, `go-salary`, `go-settings-notifications`, `go-goals`, `go-add`).
- **Anti-Spam Policy:** Max **1–2 OS pushes/day** · Quiet hours **22:00 – 08:00** · Fair mid-month 50% pace gets encouragement, never scolding.

---

## salary-setup | time:always | badge:SETUP | tone:accent | cta:Set payday:go-salary
- en: 💼 Set your monthly salary & payday
- hinglish: 💼 Apni monthly salary aur payday set karo
- mr: 💼 तुमचा मासिक पगार आणि पगाराची तारीख सेट करा
- body: Get 1-tap month-close reminders before salary hits so carried savings auto-fill goals.

## notif-lang-setup | time:always | badge:ALERT VIBE | tone:neutral | cta:Pick in Settings:go-notif-lang
- en: 🗣️ Choose notification language (EN / Hinglish / मराठी)
- hinglish: 🗣️ Notification ki bhasha chuno (EN / Hinglish / मराठी)
- mr: 🗣️ नोटिफिकेशनची भाषा निवडा (EN / Hinglish / मराठी)
- body: Pick English, Hinglish, or Marathi alerts in Settings — playful, short & zero-spam.

## payday-tomorrow | time:20:30 | badge:TOMORROW | tone:income | cta:Close month:open-close-month
- en: 🥂 Payday tomorrow — close this month?
- hinglish: 🥂 Kal salary day hai — purana hisaab close karein?
- mr: 🥂 उद्या पगार दिवस — हा महिना बंद करायचा का?
- body: You saved {surplus} this month. Move it to Goals before tomorrow's salary lands!

## payday-tomorrow-clean | time:20:30 | badge:TOMORROW | tone:income | cta:Close month:open-close-month
- en: 🥂 Payday tomorrow — close this month?
- hinglish: 🥂 Kal salary day hai — purana hisaab close karein?
- mr: 🥂 उद्या पगार दिवस — हा महिना बंद करायचा का?
- body: Wrap up this month tonight so tomorrow begins clean.

## payday-today | time:10:00 | badge:PAYDAY | tone:income | cta:Close & log:open-close-month
- en: 💰 Payday arrived! Did {salary} salary land today?
- hinglish: 💰 "Paisa he paisa hogaa!" Salary ({salary}) aa gayi kya?
- mr: 💰 पैसेच पैसे! आज पगार ({salary}) आला का?
- body: Close last month cleanly into your goals first, then tap + to log salary.

## set-limit | time:always | badge:TIP | tone:neutral | cta:Set limit:open-monthly-limit
- en: 🎯 Set a Monthly limit to unlock exact Spend Today
- hinglish: 🎯 Exact Spend Today ke liye Monthly limit set karo
- mr: 🎯 आजची अचूक खर्च मर्यादा पाहण्यासाठी मासिक मर्यादा सेट करा
- body: Pick a monthly spending limit so Munshi tells you how much you can safely spend today.

## spend-today | time:08:30 | badge:SPEND TODAY | tone:income | cta:View cap:open-monthly-limit
- en: ☕ You can spend {spendToday} today without touching your monthly goal!
- hinglish: 😎 Aaj ka safe budget {spendToday} hai. Kayde mein raho, fayde mein raho!
- mr: ☀️ सुप्रभात! आजची सुरक्षित मर्यादा {spendToday} आहे.
- body: Calculated from your remaining budget & spendable balance across {daysLeft} days left.

## spend-today-over | time:08:30 | badge:LIMIT HIT | tone:expense | cta:View cap:open-monthly-limit
- en: 🛑 Take a spending pause today
- hinglish: 🛑 Aaj thoda break lo — wallet garam hai
- mr: 🛑 आज जरा जपून — बजेट पूर्ण झालंय
- body: Monthly limit or spendable balance is exhausted. Hold off extra spends or adjust your limit.

## limit-100 | time:instant | badge:OVER LIMIT | tone:expense | cta:Adjust limit:open-monthly-limit
- en: 🛵 Limit crossed by {overBy}! Quick-commerce apps deserve a 3-day vacation.
- hinglish: 🚨 Ye kya kar rahe ho tum?! Budget {overBy} upar chala gaya — doglapan band karo kharche ka!
- mr: 🚨 हे काय चाललंय काय?! बजेट {overBy} ने वर गेलं — खर्चाचा दोगलापणा बंद करा आता!
- body: Take a brief pace breather or adjust your monthly limit anytime.

## limit-80 | time:instant | badge:{pct}% USED | tone:expense | cta:View cap:open-monthly-limit
- en: 🐶 What the doggg doing??? It crossed {pct}%! Keep near {spendToday}/day for {daysLeft} days.
- hinglish: 🙏💸 Utha le re baba! {pct}% limit khatam — baaki {daysLeft} din {spendToday}/day mein nikalna hai!
- mr: 🙏💸 उठा ले रे देवा! {pct}% बजेट संपलं — उरलेले {daysLeft} दिवस फक्त {spendToday}/दिवस मध्ये काढायचेत!
- en-body: Maintain {spendToday}/day over the next {daysLeft} days to finish smoothly.
- hinglish-body: Stawpp, baby stawppp, baby stawppp — Arey buss kar bhaii!!
- mr-body: उरलेले {daysLeft} दिवस फक्त {spendToday}/दिवस मध्ये छान निघतील.

## limit-50-early | time:instant | badge:{pct}% EARLY | tone:expense | cta:View cap:open-monthly-limit
- en: 👀 Easy there, big spender — {pct}% limit used early. Your goals are watching!
- hinglish: 🕶️🔥 Ae bhidu! Kya chal raha hai — {daysElapsed} din mein {pct}% uda diya? Thoda control yaar!
- mr: 🔥 फक्त {daysElapsed} दिवसांत अर्धं बजेट गेलं! आता रोज फक्त {spendToday} पर्यंतच खर्च करा.
- body: Month is less than halfway done. Keep daily spends near {spendToday} so month-end stays easy.

## limit-50-fair | time:instant | badge:{pct}% ON PACE | tone:accent | cta:View cap:open-monthly-limit
- en: 🎯 Right on pace — halfway through the month & budget
- hinglish: 🎯 Perfect timing! Aadha mahina, aadha budget bacha hai
- mr: 🎯 छान चाललंय! अर्धा महिना आणि अर्धं बजेट शिल्लक आहे
- body: Steady rhythm at {spendToday}/day. Keep cruising smoothly.

## no-entry-today | time:20:30 | badge:CHECK-IN | tone:neutral | cta:Log entry:go-add
- en: 😿 Judging Cat asks: ₹0 spent today, or hiding secret iced coffee?
- hinglish: 🤨 "Choti bachi ho kya?!" Aaj ₹0 kharcha hua ya chai-samosa likhna bhool gaye?
- mr: 👀 आज ₹0 खर्च दाखवताय? की पाणीपुरी-चहा लपवून ठेवताय?
- body: 10-second check: log cash or UPI spends before calling it a night.

## first-goal | time:always | badge:GOALS | tone:neutral | cta:Add goal:go-goals
- en: 🎯 Give your savings a real reason
- hinglish: 🎯 Apni savings ko ek real goal do
- mr: 🎯 तुमच्या बचतीला एक छान ध्येय द्या
- body: Add a Goal (Emergency Fund, Trip, or Upgrade) and watch it fill.

## goal-idle-10d | time:18:00 | badge:GOAL NUDGE | tone:accent | cta:Add to goal:go-goals
- en: 🌊 {goalName} has been dry 10+ days — even ₹500 moves the water higher!
- hinglish: 🌊 Ae bhidu, {goalName} wala dibba sukha pada hai — aaj ₹500 daal ke paani bharo!
- mr: 🌊 {goalName} चा डबा १० दिवसांपासून कोरडाच आहे — आज थोडे तरी पैसे त्यात टाका!
- body: Remember why you started saving. Keep the momentum alive!

## income-inflow | time:instant | badge:RECEIVED | tone:income | cta:View goals:go-goals
- en: 💸 +{amount} landed! Tuck 10% inside {topGoal} to make future-you smile 👀
- hinglish: 💸 "Paisa he paisa hogaa!" +{amount} aaya — ab aaj {spendToday} spend kar sakte ho!
- mr: 💸 पैसाच पैसा! +{amount} जमा झालेत. यातले १०% गुपचूप {topGoal} मध्ये टाका!
- body: Your Spend Today allowance updated automatically.
