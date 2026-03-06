
export const ARABIC_NAMES = [
  { name: 'د. إبراهيم الفقي', isVerified: true },
  { name: 'م. سارة القحطاني', isVerified: true },
  { name: 'خالد العتيبي', isVerified: false },
  { name: 'ليلى الأحمد', isVerified: true },
  { name: 'يوسف المنصور', isVerified: false },
  { name: 'نورة الشمري', isVerified: false },
  { name: 'عبد الله العنزي', isVerified: false },
  { name: 'فيصل الحربي', isVerified: false },
  { name: 'أمل السديري', isVerified: false },
  { name: 'د. محمد الشهري', isVerified: true },
  { name: 'ريما العبدالله', isVerified: true },
  { name: 'سلطان الدوسري', isVerified: false },
  { name: 'هيفاء البواردي', isVerified: true },
  { name: 'عمر الخطيب', isVerified: false },
  { name: 'فاطمة الزهراء', isVerified: false },
  { name: 'أحمد بن علي', isVerified: false },
  { name: 'سعد القحطاني', isVerified: false },
  { name: 'مريم التميمي', isVerified: true },
  { name: 'بندر بن خالد', isVerified: false },
  { name: 'جواهر العتيبي', isVerified: false },
  { name: 'د. فهد الماجد', isVerified: true },
  { name: 'منيرة السبيعي', isVerified: false },
  { name: 'عبد العزيز بن سعود', isVerified: true },
  { name: 'سارة الفيصل', isVerified: true },
  { name: 'محمد الراجحي', isVerified: true },
  { name: 'نوف بنت نايف', isVerified: false },
  { name: 'تركي آل الشيخ', isVerified: true },
  { name: 'مشعل بن عبدالله', isVerified: false },
  { name: 'هند القحطاني', isVerified: false },
  { name: 'سلمان بن فهد', isVerified: false },
  { name: 'وليد الفراج', isVerified: true },
  { name: 'بتال القوس', isVerified: true },
  { name: 'علا الفارس', isVerified: true },
  { name: 'لجين عمران', isVerified: true },
  { name: 'ياسر القحطاني', isVerified: true },
  { name: 'ماجد عبدالله', isVerified: true },
  { name: 'سامي الجابر', isVerified: true },
  { name: 'فهد المساعد', isVerified: true },
  { name: 'بدر بن عبدالمحسن', isVerified: true },
  { name: 'خلف بن هذال', isVerified: true },
];

export const COMMENT_TEMPLATES = [
  "تحليل منطقي جداً للواقع الحالي، شكراً على التغطية المميزة.",
  "التقنية تتقدم بشكل مذهل، هذا التقرير يوضح الكثير من النقاط الغامضة.",
  "هل هناك تفاصيل أكثر عن موعد التنفيذ الفعلي لهذه القرارات؟",
  "دائماً سباقون في نقل الخبر اليقين، منصة رائعة فعلاً.",
  "أتفق تماماً مع ما ورد في المقال، نحتاج لمثل هذه الرؤى.",
  "خبر يثلج الصدر، نتمنى التوفيق للجميع.",
  "مجهود جبار في جمع هذه المعلومات، بارك الله فيكم.",
  "أعتقد أن التأثير سيكون أكبر على القطاع الخاص في المدى القريب.",
  "شكراً على هذا التقرير الشامل، مفيد جداً للمتابعين.",
  "خطوة في الاتجاه الصحيح، ننتظر النتائج على أرض الواقع.",
  "الموضوع يحتاج لدراسة أعمق من الناحية الاقتصادية.",
  "سبحان الله، الدنيا تتغير بسرعة كبيرة.",
  "من أفضل المصادر الإخبارية التي أتابعها يومياً.",
  "هل هذا الخبر مؤكد من مصادر رسمية أخرى؟",
  "تغطية احترافية كالعادة، استمروا.",
  "أتمنى أن نرى المزيد من هذه المبادرات في المستقبل.",
  "الشفافية في نقل الخبر هي ما يميزكم.",
  "ما شاء الله، أخبار مفرحة جداً.",
  "لا أعتقد أن هذا القرار سيصب في مصلحة المواطن البسيط.",
  "نحتاج لمثل هذه الأخبار الإيجابية في ظل الظروف الراهنة.",
  "توقيت الخبر ممتاز جداً.",
  "هل هناك أي تحديثات بخصوص هذا الموضوع؟",
  "رؤية طموحة ومستقبل واعد بإذن الله.",
  "شكراً للصحفي المبدع على هذا الطرح.",
  "مقال رائع يستحق القراءة والمشاركة.",
];

export const TIMESTAMPS = [
  "منذ دقيقتين",
  "منذ 5 دقائق",
  "منذ 10 دقائق",
  "منذ ربع ساعة",
  "منذ 20 دقيقة",
  "منذ نصف ساعة",
  "منذ 45 دقيقة",
  "منذ ساعة",
  "منذ ساعتين",
  "منذ 3 ساعات",
  "منذ 4 ساعات",
  "منذ 5 ساعات",
  "منذ 6 ساعات",
  "منذ يوم",
];

export function generateRandomComments(count: number = 5) {
  const comments = [];
  const shuffledNames = [...ARABIC_NAMES].sort(() => 0.5 - Math.random());
  const shuffledTemplates = [...COMMENT_TEMPLATES].sort(() => 0.5 - Math.random());
  
  for (let i = 0; i < Math.min(count, shuffledNames.length, shuffledTemplates.length); i++) {
    comments.push({
      id: Math.random().toString(36).substr(2, 9),
      user: shuffledNames[i].name,
      text: shuffledTemplates[i],
      timestamp: TIMESTAMPS[Math.floor(Math.random() * TIMESTAMPS.length)],
      isVerified: shuffledNames[i].isVerified
    });
  }
  
  return comments;
}
