// i18n.js - bilingual (Arabic / English) text for the whole UI.
// Usage: t('some_key') returns the string in the currently active language.

const translations = {
  ar: {
    app_name: 'GSC',
    choose_language_title: 'اختار اللغة',
    choose_language_desc: 'تقدر تغيّرها بعد كده من الإعدادات.',
    lang_ar: 'العربية',
    lang_en: 'English',

    nav_radar: 'الرادار',
    nav_chat: 'الرسائل',
    nav_wallet: 'الخزنة',

    screen_title_radar: 'رادار البحث المحلي',
    screen_title_chat: 'الرسائل',
    screen_title_wallet: 'الخزنة والاشتراك',

    stat_device_name: 'اسم الجهاز',
    stat_nearby_devices: 'الأجهزة القريبة',
    stat_status: 'الحالة',
    status_running: 'يعمل',

    radar_panel_title: 'رادار البحث المحلي',
    radar_scanning: 'جاري البحث عن أجهزة قريبة',
    connected_devices: 'الأجهزة المتصلة',
    empty_no_devices: 'لسه مفيش أجهزة ظاهرة. افتح GSC على جهاز تاني في نفس الشبكة.',
    blocked_devices_btn: 'الأجهزة المحظورة',
    games_available_title: 'ألعاب متاحة للشحن الفوري',
    share_game_btn: '+ شارك لعبة من جهازك',
    empty_no_peer_games: 'لما جهاز تاني يشارك لعبة، هتظهر هنا.',
    my_games_title: 'الألعاب اللي بتشاركها',
    empty_no_my_games: 'لسه مشاركتش أي لعبة.',
    game_from: 'من',
    start_transfer_btn: 'ابدأ النقل',
    requesting_btn: 'جاري الطلب...',
    request_sent_btn: 'تم إرسال الطلب',
    remove_share_btn: 'إلغاء المشاركة',
    games_available_suffix: 'لعبة متاحة',

    report_btn: 'إبلاغ',
    block_btn: 'حظر',
    block_confirm: 'متأكد إنك عايز تحظر {name}؟',
    blocked_modal_title: 'الأجهزة المحظورة',
    empty_no_blocked: 'مفيش أجهزة محظورة.',
    unblock_btn: 'إلغاء الحظر',
    close_btn: 'إغلاق',
    report_modal_title: 'الإبلاغ عن جهاز',
    report_modal_desc: 'هيتسجل البلاغ على جهازك، والجهاز هيتحظر تلقائيًا معاه.',
    report_reason_placeholder: 'سبب الإبلاغ (اختياري)',
    submit_report_btn: 'إرسال البلاغ والحظر',
    cancel_btn: 'إلغاء',

    chat_title: 'الرسائل',
    chat_select_hint: 'اختار جهاز من الرادار عشان تبدأ محادثة.',
    chat_started_with: 'بدأت محادثة مع {name}',
    chat_input_placeholder: 'اكتب رسالة...',
    send_btn: 'إرسال',
    transfer_title: 'النقل الحالي',
    no_active_transfer: 'مفيش نقل شغال دلوقتي.',
    receiving_label: 'جاري الاستقبال',
    sending_label: 'جاري الإرسال',

    subscription_status_title: 'حالة الاشتراك',
    share_points_label: 'نقاط المشاركة',
    activation_title: 'تفعيل الاشتراك',
    activation_placeholder: 'مثال: M-8F2K9Q-A1B2C3D4',
    activate_btn: 'تفعيل',
    wallet_transfer_title: 'للاشتراك حوّل على',
    copy_number_btn: 'نسخ الرقم',
    copied_label: 'اتنسخ ✓',
    price_per_month: '{price} جنيه / شهريًا',
    price_per_month_short: '{price} جنيه شهريًا',

    lock_title: 'انتهت الفترة التجريبية',
    lock_desc_prefix: 'لتفعيل الخدمة والاستمرار، اشترك بـ',
    lock_desc_suffix: 'وأدخل كود التفعيل.',
    lock_activate_btn: 'تفعيل الآن',

    trial_days_remaining: 'فاضل {days} يوم في التجربة المجانية',
    trial_activated: 'مفعّل — باقي {days} يوم',
    trial_expired: 'انتهت الفترة التجريبية',
    badge_activated: 'مفعّل',
    badge_locked: 'مقفول',
    badge_days_suffix: 'ي',

    activation_success: 'تم التفعيل بنجاح!',

    err_device_offline: 'الجهاز غير متصل حالياً',
    err_game_not_found: 'اللعبة غير موجودة',
    err_generic: 'حصل خطأ',
    err_transfer_failed: 'فشل النقل: {error}',
  },

  en: {
    app_name: 'GSC',
    choose_language_title: 'Choose your language',
    choose_language_desc: 'You can change this later from settings.',
    lang_ar: 'العربية',
    lang_en: 'English',

    nav_radar: 'Radar',
    nav_chat: 'Chat',
    nav_wallet: 'Wallet',

    screen_title_radar: 'Local Network Radar',
    screen_title_chat: 'Chat',
    screen_title_wallet: 'Wallet & Subscription',

    stat_device_name: 'Device name',
    stat_nearby_devices: 'Nearby devices',
    stat_status: 'Status',
    status_running: 'Running',

    radar_panel_title: 'Local Network Radar',
    radar_scanning: 'Scanning for nearby devices',
    connected_devices: 'Connected Devices',
    empty_no_devices: 'No devices found yet. Open GSC on another device on the same network.',
    blocked_devices_btn: 'Blocked Devices',
    games_available_title: 'Games Available For Instant Transfer',
    share_game_btn: '+ Share a game from your PC',
    empty_no_peer_games: "When another device shares a game, it'll show up here.",
    my_games_title: "Games You're Sharing",
    empty_no_my_games: "You haven't shared any games yet.",
    game_from: 'From',
    start_transfer_btn: 'Start Transfer',
    requesting_btn: 'Requesting...',
    request_sent_btn: 'Request Sent',
    remove_share_btn: 'Stop Sharing',
    games_available_suffix: 'games available',

    report_btn: 'Report',
    block_btn: 'Block',
    block_confirm: 'Are you sure you want to block {name}?',
    blocked_modal_title: 'Blocked Devices',
    empty_no_blocked: 'No blocked devices.',
    unblock_btn: 'Unblock',
    close_btn: 'Close',
    report_modal_title: 'Report a Device',
    report_modal_desc: 'This will be logged on your device, and it will be blocked automatically too.',
    report_reason_placeholder: 'Reason (optional)',
    submit_report_btn: 'Submit Report & Block',
    cancel_btn: 'Cancel',

    chat_title: 'Chat',
    chat_select_hint: 'Pick a device from the radar to start chatting.',
    chat_started_with: 'Started a chat with {name}',
    chat_input_placeholder: 'Type a message...',
    send_btn: 'Send',
    transfer_title: 'Active Transfer',
    no_active_transfer: 'No transfer running right now.',
    receiving_label: 'Receiving',
    sending_label: 'Sending',

    subscription_status_title: 'Subscription Status',
    share_points_label: 'Share Points',
    activation_title: 'Activate Subscription',
    activation_placeholder: 'e.g. M-8F2K9Q-A1B2C3D4',
    activate_btn: 'Activate',
    wallet_transfer_title: 'Send payment to',
    copy_number_btn: 'Copy number',
    copied_label: 'Copied ✓',
    price_per_month: '{price} EGP / month',
    price_per_month_short: '{price} EGP per month',

    lock_title: 'Free Trial Ended',
    lock_desc_prefix: 'To keep using the service, subscribe for',
    lock_desc_suffix: 'and enter your activation code.',
    lock_activate_btn: 'Activate Now',

    trial_days_remaining: '{days} days left in your free trial',
    trial_activated: 'Active — {days} days left',
    trial_expired: 'Free trial ended',
    badge_activated: 'Active',
    badge_locked: 'Locked',
    badge_days_suffix: 'd',

    activation_success: 'Activated successfully!',

    err_device_offline: 'Device is not currently connected',
    err_game_not_found: 'Game not found',
    err_generic: 'Something went wrong',
    err_transfer_failed: 'Transfer failed: {error}',
  },
};

let currentLang = 'ar';

function setLang(lang) {
  currentLang = translations[lang] ? lang : 'ar';
}

function getLang() {
  return currentLang;
}

function t(key, params) {
  let str = (translations[currentLang] && translations[currentLang][key]) || translations.ar[key] || key;
  if (params) {
    Object.keys(params).forEach((k) => {
      str = str.replace(`{${k}}`, params[k]);
    });
  }
  return str;
}

// Applies translations to every element in the document tagged with
// data-i18n (textContent) or data-i18n-placeholder (placeholder attr),
// and flips document direction for the chosen language.
function applyLanguageToDOM() {
  document.documentElement.lang = currentLang;
  document.documentElement.dir = currentLang === 'ar' ? 'rtl' : 'ltr';

  document.querySelectorAll('[data-i18n]').forEach((elm) => {
    elm.textContent = t(elm.dataset.i18n);
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((elm) => {
    elm.placeholder = t(elm.dataset.i18nPlaceholder);
  });
  document.querySelectorAll('[data-i18n-title]').forEach((elm) => {
    elm.title = t(elm.dataset.i18nTitle);
  });
}
