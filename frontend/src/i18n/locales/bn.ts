import type { Translation } from './en'

export const bn: Translation = {
  // Brand / navigation
  'brand.tagline': 'আবহাওয়া-সচেতন ট্রাক রুটিং',
  'editTrip': 'ট্রিপ সম্পাদনা',
  'editTrip.aria': 'ট্রিপ সম্পাদনা',
  'backToMap': 'মাপে ফিরে যান',
  'notif.title': 'রুট অবজারভেশন',
  'notif.aria': 'ট্রিপ নোটিশ',
  'notif.close': 'নোটিশ বন্ধ করুন',
  'apiOffline': 'API অফলাইন',
  'mapLoading': 'আন্তর্জাতিক মাপ লোড হচ্ছে…',
  'map.aria': 'রুট মাপ ও আবহাওয়া হিটম্যাপ',
  'route.compare.aria': 'রুট তুলনা',
  'route.selectAria': 'রুট নির্বাচন',
  'sheet.expand': 'রুট বিবরণ বিস্তারিত দেখুন',
  'sheet.collapse': 'রুট বিবরণ সংকোচন করুন',

  // Hero
  'hero.title': 'চলার আগেই ঝড় এড়িয়ে রুট নির্ধারণ করুন।',
  'hero.subtitle':
    'আগমন-সময়ের আবহাওয়া প্রভাব, ভার-ভিত্তিক বাতাস নিয়ম ও ৪৮-ঘণ্টার করিডোর হিটম্যাপ ব্যবহার করে সর্বোচ্চ তিনটি হাইওয়ে রুট তুলনা করুন।',

  // Form
  'form.title': 'করিডোর প্ল্যান করুন',
  'form.example': 'উদাহরণ ট্রিপ চেক করুন',
  'form.progress': 'রুট বিশ্লেষণ হচ্ছে',
  'origin': 'উৎস',
  'destination': 'গন্তব্যস্থান',
  'location.placeholder': 'শহর বা ঠিকানা',
  'location.selected': 'সিলেক্ট হয়েছে',
  'location.suggestions': '{field} সুপারিশ',
  'location.searching': 'খুঁজছে…',
  'location.unavailable': 'লোকেশন উপলব্ধ নয়। আবার চেষ্টা করুন।',
  'departure': 'রওনা',
  'timezone': 'টাইমজোন',
  'timezone.aria': 'টাইমজোন দেখানো',
  'load': 'ভার (lb)',
  'load.hint': '>30k / >40k lb বাতাসের নিয়ন্ত্রণ কঠোর করে',
  'interval.caption': 'প্রতি',
  'interval.aria': 'চেকপয়েন্ট সাময়িকতা',
  'submit': 'রুট বিশ্লেষণ করুন',
  'submit.loading': 'রুট বিশ্লেষণ হচ্ছে…',
  'preset.aria': 'নমুনা ট্রাক করিডোর',

  // Form errors
  'err.origin': 'উৎস সুপারিশ থেকে নির্বাচন করুন।',
  'err.destination': 'গন্তব্যস্থান সুপারিশ থেকে নির্বাচন করুন।',
  'err.weight': '১ থেকে ৮০,০০০ lb এর মধ্যে ভার ভরুন।',
  'err.departure': 'রওনার তারিখ ও সময় নির্বাচন করুন।',

  // Journey summary
  'journey.aria': 'ট্রিপ সারাংশ',
  'journey.dep': 'রওনা',
  'journey.eta': 'প্রাপ্তি',
  'journey.lb': 'lb',
  'journey.interval': '{miles} mi ব্যবধান',
  'journey.distance': '{miles} mi · {duration}',

  // Recommendation
  'rec.recommended': 'সুপারিশ করা',
  'rec.noSafe': 'কোনো নিরাপদ রুট নেই',
  'rec.alternative': 'পাল্টা বিকল্প',
  'rec.slower': '{route} এর চেয়ে {minutes} মিনিট বিলম্বিত (সেরা)',
  'rec.alt': '{route} এর পাল্টা বিকল্প (সেরা)',

  // Tags & route status
  'tag.best': 'সেরা',
  'tag.least': 'সবচেয়ে কম ঝুঁকিত',
  'route.complete': 'সম্পন্ন',
  'route.incomplete': 'অসম্পন্ন',

  // Route detail panel
  'details.peak': 'সর্বোচ্চ ঝুঁকি:',
  'details.allClear': 'সব {count} চেকপয়েন্ট নিরাপদ:',
  'details.lowRisk': 'পুরো রুটে কম আবহাওয়া ঝুঁকি।',
  'details.destEta': 'গন্তব্য ETA',
  'details.avgRisk': 'গড় ঝুঁকি',
  'details.noTravel': 'যাত্রা নিষিদ্ধ',
  'risk.severe': 'গুরুতর',
  'risk.high': 'উচ্চ',
  'risk.moderate': 'মধ্যম',
  'risk.low': 'কম',
  'milepost.aria': 'চেকপয়েন্ট ঝুঁকি টাইমলাইন',
  'milepost.checkpoints': '{count} চেকপয়েন্ট',
  'milepost.start': '0 mi',

  // Heatmap
  'heatmap.unavailable':
    'করিডোর হিটম্যাপ এখন উপলব্ধ নয়; রুট ঝুঁকি মূল্যায়ন বহাল রয়েছে।',
  'heatmap.loading': '৪৮-ঘণ্টার করিডোর প্রভাব লোড হচ্ছে…',
  'heatmap.play': 'চালুন',
  'heatmap.pause': 'বন্ধ করুন',
  'heatmap.playAria': 'প্রভাব প্রদর্শন শুরু করুন',
  'heatmap.pauseAria': 'প্রভাব প্রদর্শন বন্ধ করুন',
  'heatmap.sliderAria': 'করিডোর প্রভাব ঘণ্টা স্লাইডার',
  'heatmap.toggle': 'হিটম্যাপ (০–৪৭ ঘণ্টা)',
  'heatmap.wind': 'বাতাস',
  'heatmap.rain': 'বর্ষা',
  'heatmap.snow': 'তুষার',
  'heatmap.severe': 'গুরুতর/X',
  'heatmap.high': 'উচ্চ',

  // Risk labels (legend + map popup)
  'riskLabel.LOW': 'কম',
  'riskLabel.MODERATE': 'মধ্যম',
  'riskLabel.HIGH': 'উচ্চ',
  'riskLabel.SEVERE': 'গুরুতর',
  'riskLabel.NO_TRAVEL': 'যাত্রা নিষিদ্ধ',
  'riskLabel.UNASSESSED': 'অনির্ধারিত',
  'legend.aria': 'আবহাওয়া ঝুঁকির লেজেন্ড',
  'map.interactive.aria': 'আন্তর্জাতিক রুট ও আবহাওয়া মাপ',

  // Map popup
  'popup.wind': 'বাতাস',
  'popup.rain': 'বর্ষা',
  'popup.snow': 'তুষার',
  'popup.cp': 'চেকপয়েন্ট',

  // Empty state
  'empty.title': 'কোনো রুট পাওয়া যায়নি',
  'empty.subtitle': 'ভিন্ন লোকেশন দিয়ে ট্রিপ আবার প্ল্যান করুন।',

  // Controls
  'lang.label': 'ভাষা',
  'theme.toggle': 'থিম পরিবর্তন করুন',
}
