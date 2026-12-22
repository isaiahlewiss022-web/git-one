/*
 * Hanzi XP - c-culture.js
 * Culture cards: one a day. Each has a short reading, one to three terms, a line to say aloud,
 * two questions about the reading and one recall question asked the next day.
 * In every answer list the first entry is the right one; the game shuffles them.
 */
window.HX_CULTURE = [
 {
  "id": "hello-or-have-you-eaten",
  "title": "Hello, Have You Eaten?",
  "body": "The textbook greeting is 你好, and it works anywhere, especially with people you are meeting for the first time. Among neighbours, friends and older relatives you may also hear 吃了吗, which literally asks \"Have you eaten?\" It is usually just a friendly way to say hi, not an invitation to a meal. A short answer such as 吃了, \"I have eaten\", is enough, and then the chat moves on. With people you know well, 你好 can sound a little formal.",
  "terms": [
   { "zh": "你好", "py": "nǐ hǎo", "en": "hello"
   },
   { "zh": "吃", "py": "chī", "en": "to eat"
   }
  ],
  "say": {
   "zh": "你吃了吗？",
   "py": "Nǐ chī le ma?",
   "en": "Have you eaten?"
  },
  "q": [
   { "q": "What does 吃了吗 usually mean when a neighbour says it?", "a": [ "A friendly hello", "An invitation to dinner", "A question about your health" ]
   },
   { "q": "When is 你好 the safest choice?", "a": [ "When meeting someone for the first time", "Only when talking to close family", "Only when answering the phone" ]
   }
  ],
  "recall": {
   "q": "What does the greeting 吃了吗 literally ask?",
   "a": [ "Have you eaten?", "Where are you going?", "How old are you?"
   ]
  }
 },
 {
  "id": "family-name-first",
  "title": "Family Name Comes First",
  "body": "In Chinese, the family name comes first and the given name follows. In the name 王小明, 王 is the family name and 小明 is the given name. Most family names are a single character, and given names are usually one or two characters. To ask for someone's name, use the word 名字. To talk about the family name only, use 姓, as in the polite question 您贵姓. In mainland China, women usually keep their own family name after they marry.",
  "terms": [
   { "zh": "姓", "py": "xìng", "en": "family name; to have the family name"
   },
   { "zh": "名字", "py": "míngzi", "en": "name"
   }
  ],
  "say": {
   "zh": "我姓王。",
   "py": "Wǒ xìng Wáng.",
   "en": "My family name is Wang."
  },
  "q": [
   { "q": "In the name 王小明, which part is the family name?", "a": [ "王", "小明", "明" ]
   },
   { "q": "How long are most Chinese family names?", "a": [ "One character", "Three characters", "Four characters" ]
   }
  ],
  "recall": {
   "q": "In a Chinese name, what comes first?",
   "a": [ "The family name", "The given name", "A title such as Mr or Ms"
   ]
  }
 },
 {
  "id": "thanks-and-youre-welcome",
  "title": "Thanks and You're Welcome",
  "body": "谢谢 is the everyday way to say thank you, and you will hear it in shops, taxis and restaurants. A common reply is 不客气, which means something like \"no need to be so polite\". You may also hear 不用谢, \"no need to thank me\". Between close friends and family, some people say thanks less often than English speakers might, because constant thanking can feel distant. With strangers and staff, a quick 谢谢 is always welcome and never out of place.",
  "terms": [
   { "zh": "谢谢", "py": "xièxie", "en": "thank you"
   },
   { "zh": "不客气", "py": "bùkèqi", "en": "you're welcome"
   }
  ],
  "say": {
   "zh": "不客气。",
   "py": "Bùkèqi.",
   "en": "You're welcome."
  },
  "q": [
   { "q": "What is a common reply to 谢谢?", "a": [ "不客气", "你好", "吃了吗" ]
   },
   { "q": "Why might close friends say thanks less often?", "a": [ "Constant thanking can feel distant", "Thanking is only for children", "It is thought to bring bad luck" ]
   }
  ],
  "recall": {
   "q": "What does 不客气 roughly mean?",
   "a": [ "No need to be so polite", "I am very sorry", "See you again soon"
   ]
  }
 },
 {
  "id": "tea-finger-tap",
  "title": "The Tea Finger Tap",
  "body": "茶 is part of many meals, and in Cantonese-speaking areas going out to 喝茶 with dim sum is a favourite family habit. In Guangdong, Hong Kong and Cantonese communities abroad, people often tap two fingers lightly on the table when someone fills their cup. The tap is a quiet thank you, so the conversation does not have to stop. It is also polite to pour for others before you fill your own cup. Elsewhere, people may simply say thanks out loud.",
  "terms": [
   { "zh": "茶", "py": "chá", "en": "tea"
   },
   { "zh": "喝茶", "py": "hē chá", "en": "to drink tea"
   }
  ],
  "say": {
   "zh": "请喝茶。",
   "py": "Qǐng hē chá.",
   "en": "Please have some tea."
  },
  "q": [
   { "q": "What does tapping two fingers on the table mean?", "a": [ "Thank you for pouring my tea", "Please bring the bill", "I do not want any more tea" ]
   },
   { "q": "Where is the finger tap most common?", "a": [ "Guangdong, Hong Kong and Cantonese communities", "Only in Beijing", "Everywhere in China equally" ]
   }
  ],
  "recall": {
   "q": "At the tea table, whose cup is it polite to fill first?",
   "a": [ "Other people's cups", "Your own cup", "The cup nearest the teapot"
   ]
  }
 },
 {
  "id": "chopstick-manners",
  "title": "Chopstick Manners",
  "body": "筷子 are used for most meals, and a few manners go with them. The best known rule is never to stand them upright in a bowl of 米饭. It looks like the incense sticks burned to remember the dead, so many people find it unlucky or rude. Rest them across your bowl or on a chopstick rest instead. It is also polite not to point at people with them, and not to dig around in a shared dish for the best piece.",
  "terms": [
   { "zh": "筷子", "py": "kuàizi", "en": "chopsticks"
   },
   { "zh": "米饭", "py": "mǐfàn", "en": "cooked rice"
   }
  ],
  "say": {
   "zh": "我用筷子。",
   "py": "Wǒ yòng kuàizi.",
   "en": "I use chopsticks."
  },
  "q": [
   { "q": "Why should chopsticks not stand upright in rice?", "a": [ "It looks like incense burned for the dead", "It makes the rice go cold faster", "It means you want a second bowl" ]
   },
   { "q": "Where should you rest your chopsticks?", "a": [ "Across the bowl or on a chopstick rest", "Standing up in the rice", "In the shared dish" ]
   }
  ],
  "recall": {
   "q": "What should you never do with chopsticks in a bowl of rice?",
   "a": [ "Stand them upright", "Lay them across the bowl", "Use them to eat the rice"
   ]
  }
 },
 {
  "id": "red-envelopes",
  "title": "Red Envelopes",
  "body": "At 春节, the Spring Festival, older relatives give children a 红包, a red envelope with money inside. Red stands for good luck, and the gift carries a wish for a safe and happy year. Married adults often give them to younger, unmarried family members, and some employers give them to staff. It is polite to take one with both hands, say thank you, and open it later in private. Today many people also send digital ones by phone.",
  "terms": [
   { "zh": "红包", "py": "hóngbāo", "en": "red envelope (gift of money)"
   },
   { "zh": "春节", "py": "Chūnjié", "en": "Spring Festival"
   }
  ],
  "say": {
   "zh": "新年快乐！",
   "py": "Xīnnián kuàilè!",
   "en": "Happy New Year!"
  },
  "q": [
   { "q": "What is inside a 红包?", "a": [ "Money", "Sweets", "A written poem" ]
   },
   { "q": "What is the polite way to receive a red envelope?", "a": [ "Take it with both hands and open it later", "Open it at once and count it", "Refuse it three times and walk away" ]
   }
  ],
  "recall": {
   "q": "What does the red colour of a 红包 stand for?",
   "a": [ "Good luck", "Old age", "Hard work"
   ]
  }
 },
 {
  "id": "lucky-eight-unlucky-four",
  "title": "Lucky 8, Unlucky 4",
  "body": "Numbers can sound lucky or unlucky. 八 is a favourite, because it sounds a little like 发, which appears in words about getting rich. Phone numbers and car plates full of eights can cost extra, and the Beijing Olympics opened on 8 August 2008. 四 is often avoided, because it sounds close to the word for death. Some buildings skip the fourth floor, and many people avoid giving gifts in sets of four, especially to someone who is ill.",
  "terms": [
   { "zh": "八", "py": "bā", "en": "eight"
   },
   { "zh": "四", "py": "sì", "en": "four"
   },
   { "zh": "发", "py": "fā", "en": "to prosper (as in getting rich)"
   }
  ],
  "say": {
   "zh": "八月八号",
   "py": "bāyuè bā hào",
   "en": "the eighth of August"
  },
  "q": [
   { "q": "Why is 四 often avoided?", "a": [ "It sounds close to the word for death", "It is hard to write", "It sounds like the word for poor" ]
   },
   { "q": "Why is 八 thought to be lucky?", "a": [ "It sounds a little like 发, linked to getting rich", "It is the largest single number", "It looks like a smiling face" ]
   }
  ],
  "recall": {
   "q": "Which number do some buildings leave out when numbering floors?",
   "a": [ "Four", "Eight", "Six"
   ]
  }
 },
 {
  "id": "reunion-dinner",
  "title": "The Reunion Dinner",
  "body": "The biggest meal of the year is 年夜饭, the reunion dinner on the eve of the Spring Festival. Huge numbers of people travel long distances to be home for it. Dishes often carry a wish. Many families serve 鱼, because the word sounds like the word for \"plenty\", so it suggests having more than enough each year. In much of northern China, families make 饺子 together, and in the south sticky rice cakes are common.",
  "terms": [
   { "zh": "年夜饭", "py": "niányèfàn", "en": "New Year's Eve reunion dinner"
   },
   { "zh": "鱼", "py": "yú", "en": "fish"
   },
   { "zh": "饺子", "py": "jiǎozi", "en": "dumplings"
   }
  ],
  "say": {
   "zh": "回家吃饭。",
   "py": "Huí jiā chī fàn.",
   "en": "Come home and eat."
  },
  "q": [
   { "q": "Why do many families serve 鱼 at the reunion dinner?", "a": [ "The word sounds like the word for plenty", "Fish is the cheapest food in winter", "Fish is said to keep people awake" ]
   },
   { "q": "Where is making 饺子 together especially common?", "a": [ "Much of northern China", "Only in Hong Kong", "Only in restaurants abroad" ]
   }
  ],
  "recall": {
   "q": "When is 年夜饭 eaten?",
   "a": [ "On the eve of the Spring Festival", "On the last day of the festival", "On the first day of summer"
   ]
  }
 },
 {
  "id": "hot-water-by-default",
  "title": "Hot Water by Default",
  "body": "Ask for water in much of China and you may get 热水, not ice water. Many people grew up drinking boiled water, and warm drinks are widely believed to be gentler on the body. Restaurants often bring hot water or tea without being asked. Train stations, airports and offices usually have free hot water taps, and many travellers carry a flask to refill. If you want cold 水, you may need to ask for it or buy a bottle.",
  "terms": [
   { "zh": "热水", "py": "rèshuǐ", "en": "hot water"
   },
   { "zh": "水", "py": "shuǐ", "en": "water"
   }
  ],
  "say": {
   "zh": "我要热水。",
   "py": "Wǒ yào rèshuǐ.",
   "en": "I would like hot water."
  },
  "q": [
   { "q": "What might a restaurant bring you without being asked?", "a": [ "Hot water or tea", "Ice water with lemon", "A glass of cold milk" ]
   },
   { "q": "Why do many travellers carry a flask?", "a": [ "To refill at free hot water taps", "Because bottled water is not sold", "To keep cold drinks icy" ]
   }
  ],
  "recall": {
   "q": "If you want cold water in much of China, what may you need to do?",
   "a": [ "Ask for it or buy a bottle", "Wait until after the meal", "Order tea first"
   ]
  }
 },
 {
  "id": "four-tones",
  "title": "Why Tones Matter",
  "body": "Mandarin has four main tones, plus a light neutral tone. The tone is part of the word, so the same syllable with a different tone is a different word. 妈 with a high, level tone means mother, while 马 with a dipping tone means horse. 买 means to buy, but 卖, with a falling tone, means to sell. Context often helps listeners understand you, but clear tones make you far easier to follow, so practise them with every new word.",
  "terms": [
   { "zh": "妈", "py": "mā", "en": "mother, mum"
   },
   { "zh": "马", "py": "mǎ", "en": "horse"
   },
   { "zh": "买", "py": "mǎi", "en": "to buy"
   }
  ],
  "say": {
   "zh": "我想买水。",
   "py": "Wǒ xiǎng mǎi shuǐ.",
   "en": "I want to buy water."
  },
  "q": [
   { "q": "What happens if you say a syllable with a different tone?", "a": [ "It becomes a different word", "It only sounds more polite", "Nothing changes at all" ]
   },
   { "q": "买 means to buy. What does 卖, with a falling tone, mean?", "a": [ "To sell", "To eat", "To walk" ]
   }
  ],
  "recall": {
   "q": "How many main tones does Mandarin have, not counting the neutral tone?",
   "a": [ "Four", "Two", "Nine"
   ]
  }
 },
 {
  "id": "addressing-teachers",
  "title": "Addressing Your Teacher",
  "body": "Students do not usually call teachers by their given names. They use the family name plus 老师, so a teacher whose family name is 王 is 王老师. Notice the order: the title comes after the name, not before it as in \"Mr Wang\". In class, students often greet the teacher together with 老师好. The same pattern works for other titles, such as 王医生 for Doctor Wang. Using a title is a simple way to show respect.",
  "terms": [
   { "zh": "老师", "py": "lǎoshī", "en": "teacher"
   },
   { "zh": "医生", "py": "yīshēng", "en": "doctor"
   }
  ],
  "say": {
   "zh": "老师好！",
   "py": "Lǎoshī hǎo!",
   "en": "Hello, teacher!"
  },
  "q": [
   { "q": "How would you address a teacher whose family name is 王?", "a": [ "王老师", "老师王", "By the given name only" ]
   },
   { "q": "Where does the title go in Chinese?", "a": [ "After the family name", "Before the family name", "Between the two names" ]
   }
  ],
  "recall": {
   "q": "What do students often say together to greet their teacher?",
   "a": [ "老师好", "不客气", "吃了吗"
   ]
  }
 },
 {
  "id": "pay-by-qr-code",
  "title": "Paying by Phone",
  "body": "In mainland China, most everyday payments are made with a 手机. Shoppers open an app such as WeChat Pay or Alipay and scan the seller's 二维码, the square QR code, or the seller scans theirs. Even small fruit stalls and street snack carts usually have a printed code on display. Cash is still accepted, but many people rarely carry it. If you are not sure, you can ask 可以扫码吗, which means \"Can I scan the code?\"",
  "terms": [
   { "zh": "手机", "py": "shǒujī", "en": "mobile phone"
   },
   { "zh": "二维码", "py": "èrwéimǎ", "en": "QR code"
   }
  ],
  "say": {
   "zh": "可以扫码吗？",
   "py": "Kěyǐ sǎo mǎ ma?",
   "en": "Can I scan the code?"
  },
  "q": [
   { "q": "How do most shoppers in mainland China pay day to day?", "a": [ "By scanning a QR code with a phone", "By writing a cheque", "Only with coins" ]
   },
   { "q": "What do even small street stalls usually display?", "a": [ "A printed QR code", "A sign saying cash only", "A list of bank branches" ]
   }
  ],
  "recall": {
   "q": "What is a 二维码?",
   "a": [ "A QR code", "A bank card", "A paper receipt"
   ]
  }
 },
 {
  "id": "mid-autumn-mooncakes",
  "title": "Mid-Autumn and Mooncakes",
  "body": "The Mid-Autumn Festival, 中秋节, falls on the fifteenth day of the eighth lunar month, usually in September or early October. That night the moon, 月亮, is full and bright, and many families get together for dinner and then go outside to look at it. The festival food is the mooncake, 月饼: a small, round, heavy pastry with a sweet filling such as lotus seed paste or red bean, sometimes with a salted egg yolk in the middle. People often give boxes of mooncakes to relatives and coworkers.",
  "terms": [
   { "zh": "中秋节", "py": "Zhōngqiū Jié", "en": "Mid-Autumn Festival"
   },
   { "zh": "月亮", "py": "yuèliang", "en": "moon"
   },
   { "zh": "月饼", "py": "yuèbing", "en": "mooncake"
   }
  ],
  "say": {
   "zh": "中秋快乐！",
   "py": "Zhōngqiū kuàilè!",
   "en": "Happy Mid-Autumn Festival!"
  },
  "q": [
   { "q": "What do many families do on Mid-Autumn night?", "a": [ "Have dinner together and look at the full moon", "Race long boats on a river", "Set off fireworks at midnight" ]
   },
   { "q": "What might you find in the middle of a mooncake?", "a": [ "A salted egg yolk", "A chilli pepper", "A coin for good luck" ]
   }
  ],
  "recall": {
   "q": "Which food goes with the Mid-Autumn Festival?",
   "a": [ "月饼 (mooncakes)", "粽子 (rice dumplings)", "油条 (fried dough sticks)"
   ]
  }
 },
 {
  "id": "dragon-boat-zongzi",
  "title": "Dragon Boat Festival",
  "body": "The Dragon Boat Festival, 端午节, is on the fifth day of the fifth lunar month, which usually lands in June. Teams race long, narrow boats called 龙舟, paddling in time to a drum. The food of the day is 粽子: sticky rice wrapped in bamboo or reed leaves, tied with string and boiled or steamed. Fillings differ by region. Sweet ones with red dates are common in the north, while many southern versions are savoury, with pork or salted egg yolk. Unwrap the leaves before you eat.",
  "terms": [
   { "zh": "端午节", "py": "Duānwǔ Jié", "en": "Dragon Boat Festival"
   },
   { "zh": "粽子", "py": "zòngzi", "en": "sticky rice dumpling in leaves"
   },
   { "zh": "龙舟", "py": "lóngzhōu", "en": "dragon boat"
   }
  ],
  "say": {
   "zh": "我想吃粽子。",
   "py": "Wǒ xiǎng chī zòngzi.",
   "en": "I want to eat zongzi."
  },
  "q": [
   { "q": "What is a 粽子 wrapped in?", "a": [ "Bamboo or reed leaves", "A thin wheat pancake", "Paper" ]
   },
   { "q": "When is the Dragon Boat Festival?", "a": [ "The fifth day of the fifth lunar month", "The fifteenth day of the eighth lunar month", "The first day of the lunar year" ]
   }
  ],
  "recall": {
   "q": "What is 粽子 mainly made of?",
   "a": [ "Sticky rice", "Wheat noodles", "Soybeans"
   ]
  }
 },
 {
  "id": "zodiac-animals",
  "title": "The Twelve Zodiac Animals",
  "body": "Every year in the traditional calendar belongs to one of twelve animals, called the 生肖: rat, ox, tiger, rabbit, dragon, snake, horse, goat, monkey, rooster, dog and pig. Then the cycle repeats, so your animal returns every twelve years. In everyday use the year changes at Lunar New Year, not on 1 January, so people born in January or early February should check. To say your animal, use the verb 属: someone born in a dragon year says 我属龙. Asking someone's animal is a gentle way to guess their age.",
  "terms": [
   { "zh": "生肖", "py": "shēngxiào", "en": "zodiac animal"
   },
   { "zh": "属", "py": "shǔ", "en": "to be born in the year of"
   },
   { "zh": "龙", "py": "lóng", "en": "dragon"
   }
  ],
  "say": {
   "zh": "你属什么？",
   "py": "Nǐ shǔ shénme?",
   "en": "What is your zodiac animal?"
  },
  "q": [
   { "q": "How often does your zodiac animal's year come around?", "a": [ "Every twelve years", "Every ten years", "Every year" ]
   },
   { "q": "When does the zodiac year change?", "a": [ "At Lunar New Year", "On 1 January", "On your birthday" ]
   }
  ],
  "recall": {
   "q": "Which verb do you use to say your zodiac animal?",
   "a": [ "属 (shǔ)", "吃 (chī)", "叫 (jiào)"
   ]
  }
 },
 {
  "id": "street-breakfast",
  "title": "Breakfast on the Street",
  "body": "In much of China, breakfast is something hot bought from a small shop or street stall on the way to work or school. A classic pair is 豆浆, warm soy milk served sweet or salty, and 油条, a long stick of fried dough that many people dip into the soy milk. Another favourite is 包子, soft steamed buns filled with pork or vegetables. Buns are sold one by one or by the basket, so you simply say how many you want. Breakfast like this is quick and cheap.",
  "terms": [
   { "zh": "豆浆", "py": "dòujiāng", "en": "soy milk"
   },
   { "zh": "油条", "py": "yóutiáo", "en": "fried dough stick"
   },
   { "zh": "包子", "py": "bāozi", "en": "steamed filled bun"
   }
  ],
  "say": {
   "zh": "我要两个包子。",
   "py": "Wǒ yào liǎng gè bāozi.",
   "en": "I would like two steamed buns."
  },
  "q": [
   { "q": "What do many people dip 油条 into?", "a": [ "Soy milk", "Vinegar", "Tea" ]
   },
   { "q": "How are 包子 cooked?", "a": [ "Steamed", "Deep fried", "Baked in an oven" ]
   }
  ],
  "recall": {
   "q": "What is 豆浆?",
   "a": [ "Soy milk", "A fried dough stick", "A steamed bun"
   ]
  }
 },
 {
  "id": "round-table-sharing",
  "title": "Sharing at the Table",
  "body": "At a Chinese meal, people usually do not order a plate each. The dishes, 菜, go in the middle of the table and everyone shares them, each with a small bowl of rice. Bigger groups often sit at a round table with a turning tray in the centre, so every dish can come past every person. Take a little at a time with your 筷子. One thing to avoid: do not stand your chopsticks upright in the rice, because it looks like incense burned for the dead.",
  "terms": [
   { "zh": "菜", "py": "cài", "en": "dish; food"
   },
   { "zh": "筷子", "py": "kuàizi", "en": "chopsticks"
   }
  ],
  "say": {
   "zh": "多吃一点！",
   "py": "Duō chī yīdiǎn!",
   "en": "Eat a bit more!"
  },
  "q": [
   { "q": "Where do the dishes go at a shared meal?", "a": [ "In the middle of the table", "In front of whoever ordered them", "On a side table" ]
   },
   { "q": "Why should you not stand chopsticks upright in rice?", "a": [ "It looks like incense for the dead", "It breaks the chopsticks", "It means you want more rice" ]
   }
  ],
  "recall": {
   "q": "What is the turning tray on a round table for?",
   "a": [ "Bringing each dish past every person", "Keeping the food warm", "Holding the empty bowls"
   ]
  }
 },
 {
  "id": "who-pays",
  "title": "Fighting for the Bill",
  "body": "When a meal ends, you may see friends argue loudly, each one trying to pay. This is good manners, not a real fight. Traditionally one person treats the whole table, which is called 请客, and the others expect to treat next time, so it evens out over many meals. To ask for the bill, call out 买单. If someone treats you, thank them warmly and offer to pay next time. Among students and younger friends, splitting the bill evenly is also common now, often through a phone payment app.",
  "terms": [
   { "zh": "请客", "py": "qǐngkè", "en": "to treat someone; to host"
   },
   { "zh": "买单", "py": "mǎidān", "en": "to pay the bill"
   }
  ],
  "say": {
   "zh": "我请客！",
   "py": "Wǒ qǐngkè!",
   "en": "It's my treat!"
  },
  "q": [
   { "q": "What does it mean when friends argue over the bill?", "a": [ "It is good manners; each wants to treat", "They think the bill is wrong", "Nobody wants to pay" ]
   },
   { "q": "If someone treats you, what should you do?", "a": [ "Thank them and offer to pay next time", "Hand them cash right away", "Leave before the bill comes" ]
   }
  ],
  "recall": {
   "q": "What do you call out to ask for the bill?",
   "a": [ "买单 (mǎidān)", "请客 (qǐngkè)", "再见 (zàijiàn)"
   ]
  }
 },
 {
  "id": "simplified-traditional",
  "title": "Two Ways to Write",
  "body": "Chinese is written in two sets of characters. Simplified characters, 简体字, are standard in mainland China and Singapore, and widely used in Malaysia. Traditional characters, 繁体字, are used in Taiwan, Hong Kong and Macau. Simplified forms were made official in mainland China in the 1950s and 1960s to make reading and writing easier to learn, with fewer strokes. For example, the simplified character for horse, 马, has three strokes, while its traditional form has ten. Many common characters, such as 人 and 我, are exactly the same in both sets.",
  "terms": [
   { "zh": "简体字", "py": "jiǎntǐzì", "en": "simplified characters"
   },
   { "zh": "繁体字", "py": "fántǐzì", "en": "traditional characters"
   }
  ],
  "say": {
   "zh": "我学简体字。",
   "py": "Wǒ xué jiǎntǐzì.",
   "en": "I am learning simplified characters."
  },
  "q": [
   { "q": "Where are traditional characters used?", "a": [ "Taiwan, Hong Kong and Macau", "Mainland China and Singapore", "Only in old books" ]
   },
   { "q": "How many strokes does simplified 马 have?", "a": [ "Three", "Ten", "Six" ]
   }
  ],
  "recall": {
   "q": "Which characters are standard in mainland China?",
   "a": [ "Simplified characters (简体字)", "Traditional characters (繁体字)", "Both are used equally"
   ]
  }
 },
 {
  "id": "putonghua-and-regional",
  "title": "One Country, Many Tongues",
  "body": "The Mandarin you are learning is called 普通话, which means common speech. It is based on the Beijing way of speaking and is used in schools, on television and between people from different regions. At home, though, many people speak a regional language as well. One of the best known is Cantonese, 广东话, spoken in Guangdong and Hong Kong. Spoken Cantonese and Mandarin are too different for speakers to understand each other without learning, but the written language is largely shared. The general word for Chinese is 中文.",
  "terms": [
   { "zh": "普通话", "py": "pǔtōnghuà", "en": "Mandarin; common speech"
   },
   { "zh": "广东话", "py": "Guǎngdōnghuà", "en": "Cantonese"
   },
   { "zh": "中文", "py": "Zhōngwén", "en": "the Chinese language"
   }
  ],
  "say": {
   "zh": "我会说一点中文。",
   "py": "Wǒ huì shuō yīdiǎn Zhōngwén.",
   "en": "I can speak a little Chinese."
  },
  "q": [
   { "q": "What does the name 普通话 mean?", "a": [ "Common speech", "Beijing speech", "Old speech" ]
   },
   { "q": "Where is Cantonese spoken?", "a": [ "Guangdong and Hong Kong", "Beijing and the far north", "Only outside China" ]
   }
  ],
  "recall": {
   "q": "What is 普通话 based on?",
   "a": [ "The Beijing way of speaking", "Cantonese", "The speech of Shanghai"
   ]
  }
 },
 {
  "id": "measure-words",
  "title": "Counting Needs a Helper",
  "body": "In English you can say one person or three books. In Chinese, a small word must stand between the number and the noun. It is called a measure word. The most common one is 个, so one person is 一个人. Different kinds of things take different measure words: books use 本, so three books is 三本书. The same rule applies after 这 and 那, as in 这个人, this person. When you are not sure which one to use, 个 is the safest guess.",
  "terms": [
   { "zh": "个", "py": "gè", "en": "general measure word"
   },
   { "zh": "一个人", "py": "yī gè rén", "en": "one person"
   },
   { "zh": "本", "py": "běn", "en": "measure word for books"
   }
  ],
  "say": {
   "zh": "我们三个人。",
   "py": "Wǒmen sān gè rén.",
   "en": "There are three of us."
  },
  "q": [
   { "q": "Where does the measure word go?", "a": [ "Between the number and the noun", "After the noun", "Before the number" ]
   },
   { "q": "Which measure word do books take?", "a": [ "本", "三", "人" ]
   }
  ],
  "recall": {
   "q": "Which measure word is the safest guess?",
   "a": [ "个 (gè)", "本 (běn)", "三 (sān)"
   ]
  }
 },
 {
  "id": "radicals-as-clues",
  "title": "Clues Inside Characters",
  "body": "Most characters are built from smaller parts, and one part often hints at the meaning. These hint parts are called radicals. Three dots on the left, 氵, mean water, and you can see them in 河, river. The part 讠 means speech, as in 说, to speak. The part 女 means woman, and it sits on the left of 妈, mum. A radical will not tell you exactly what a character means, but it narrows the guess and makes new characters much easier to remember.",
  "terms": [
   { "zh": "河", "py": "hé", "en": "river"
   },
   { "zh": "说", "py": "shuō", "en": "to speak"
   },
   { "zh": "妈", "py": "mā", "en": "mum"
   }
  ],
  "say": {
   "zh": "这个字怎么读？",
   "py": "Zhège zì zěnme dú?",
   "en": "How do you read this character?"
  },
  "q": [
   { "q": "What do the three dots 氵 hint at?", "a": [ "Water", "Fire", "Speech" ]
   },
   { "q": "Which radical sits on the left of 妈?", "a": [ "女 (woman)", "氵 (water)", "讠 (speech)" ]
   }
  ],
  "recall": {
   "q": "What does the radical 讠 hint at?",
   "a": [ "Speech", "Water", "Woman"
   ]
  }
 },
 {
  "id": "high-speed-rail",
  "title": "Riding the Fast Train",
  "body": "China has the world's largest high-speed rail network. The fast trains are called 高铁, and the quickest run at up to 350 kilometres an hour. Beijing to Shanghai, about 1,300 kilometres, takes around four and a half hours on the fastest trains. Tickets are tied to your ID, so foreign visitors book and board with a passport. A big 火车站 works like an airport, with a security check and gates that open shortly before departure, so arrive early. Your ticket, or 票, normally shows a carriage and seat number.",
  "terms": [
   { "zh": "高铁", "py": "gāotiě", "en": "high-speed rail"
   },
   { "zh": "火车站", "py": "huǒchēzhàn", "en": "train station"
   },
   { "zh": "票", "py": "piào", "en": "ticket"
   }
  ],
  "say": {
   "zh": "我要一张票。",
   "py": "Wǒ yào yī zhāng piào.",
   "en": "I would like one ticket."
  },
  "q": [
   { "q": "What do foreign visitors use to book and board?", "a": [ "A passport", "A student card", "Only a paper ticket" ]
   },
   { "q": "About how long do the fastest trains take from Beijing to Shanghai?", "a": [ "Around four and a half hours", "Around one hour", "Around twelve hours" ]
   }
  ],
  "recall": {
   "q": "What does 高铁 mean?",
   "a": [ "High-speed rail", "Underground metro", "Airport"
   ]
  }
 },
 {
  "id": "square-dancing",
  "title": "Dancing in the Square",
  "body": "Walk past a public square or a park, 公园, in a Chinese city in the early morning or after dinner, and you may well hear music from a portable speaker. Rows of people, often middle-aged and older women, are dancing the same steps together. This is 广场舞, square dancing. It is free, anyone can join at the back and copy the moves, and it is as much about seeing friends as about exercise. The everyday verb for dancing is 跳舞. The music can be loud, which sometimes annoys neighbours.",
  "terms": [
   { "zh": "广场舞", "py": "guǎngchǎngwǔ", "en": "square dancing"
   },
   { "zh": "公园", "py": "gōngyuán", "en": "park"
   },
   { "zh": "跳舞", "py": "tiàowǔ", "en": "to dance"
   }
  ],
  "say": {
   "zh": "我们去公园吧。",
   "py": "Wǒmen qù gōngyuán ba.",
   "en": "Let's go to the park."
  },
  "q": [
   { "q": "When do people usually do square dancing?", "a": [ "Early morning or after dinner", "At midday", "Late at night" ]
   },
   { "q": "How can a newcomer join in?", "a": [ "Stand at the back and copy the moves", "Buy a ticket first", "Sign up for a class" ]
   }
  ],
  "recall": {
   "q": "What is 广场舞?",
   "a": [ "Group dancing in public squares", "A festival for the full moon", "A kind of street breakfast"
   ]
  }
 },
 {
  "id": "saying-no-politely",
  "title": "Saying No Politely",
  "body": "In Chinese, a flat \"no\" can feel sharp, so people often soften it. If someone offers you more food or help, you can say 不用 (bùyòng), \"no need\", and add a thank you. If a friend invites you out and you cannot go, 下次 (xiàcì), \"next time\", is a kind way to decline. Listen for these soft answers too. When someone says they will think about it, or that it is not very convenient, they may be turning you down gently.",
  "terms": [
   { "zh": "不用", "py": "bùyòng", "en": "no need"
   },
   { "zh": "下次", "py": "xiàcì", "en": "next time"
   }
  ],
  "say": {
   "zh": "下次吧。",
   "py": "Xiàcì ba.",
   "en": "Maybe next time."
  },
  "q": [
   { "q": "Why do people often soften a refusal in Chinese?", "a": [ "A flat \"no\" can feel sharp", "Saying no brings bad luck", "Refusing is against the rules" ]
   },
   { "q": "What does 不用 (bùyòng) mean?", "a": [ "No need", "Next time", "Not convenient" ]
   }
  ],
  "recall": {
   "q": "Which word is a gentle way to decline an invitation?",
   "a": [ "下次 (xiàcì), next time", "加油 (jiāyóu), keep going", "回家 (huíjiā), go home"
   ]
  }
 },
 {
  "id": "jiayou-add-oil",
  "title": "Add Oil: 加油",
  "body": "加油 (jiāyóu) literally means \"add oil\" or \"add fuel\", and it is also what you do at a petrol station. As a cheer, it means \"Go for it!\" or \"You can do it!\" Crowds shout it at sports matches, and friends say it to each other before an exam, an interview or a hard day. You can use it for almost any effort, big or small. It is short, friendly and safe for a beginner, so try it the next time someone needs encouragement.",
  "terms": [
   { "zh": "加油", "py": "jiāyóu", "en": "go for it; to refuel"
   }
  ],
  "say": {
   "zh": "加油!",
   "py": "Jiāyóu!",
   "en": "Go for it!"
  },
  "q": [
   { "q": "What does 加油 literally mean?", "a": [ "Add oil or fuel", "Run faster", "Good luck to you" ]
   },
   { "q": "Where do crowds often shout 加油?", "a": [ "At sports matches", "At weddings", "In libraries" ]
   }
  ],
  "recall": {
   "q": "What would you say to a friend just before an exam?",
   "a": [ "加油 (jiāyóu)", "不用 (bùyòng)", "下次 (xiàcì)"
   ]
  }
 },
 {
  "id": "typing-with-pinyin",
  "title": "Typing With Pinyin",
  "body": "拼音 (pīnyīn) spells Mandarin sounds with the Latin alphabet, and children in mainland China learn it in their first year of school. It is also how many people type. On a 手机 (shǒujī), a mobile phone, you tap the letters \"nihao\" and the keyboard offers 你好 to pick. Tone marks are not typed. Because many characters share a sound, you choose the right one from a list. Some people prefer to draw characters with a finger or to speak instead.",
  "terms": [
   { "zh": "拼音", "py": "pīnyīn", "en": "pinyin"
   },
   { "zh": "手机", "py": "shǒujī", "en": "mobile phone"
   }
  ],
  "say": {
   "zh": "你用拼音吗?",
   "py": "Nǐ yòng pīnyīn ma?",
   "en": "Do you use pinyin?"
  },
  "q": [
   { "q": "How do many people type 你好 on a phone?", "a": [ "Tap \"nihao\" and pick the characters", "Type the tone marks first", "Find each character on its own key" ]
   },
   { "q": "Why do you choose from a list when typing?", "a": [ "Many characters share a sound", "The keyboard guesses at random", "Each word has many spellings" ]
   }
  ],
  "recall": {
   "q": "What is 拼音 (pīnyīn)?",
   "a": [ "Mandarin sounds in Latin letters", "A style of handwriting", "A brand of mobile phone"
   ]
  }
 },
 {
  "id": "long-life-noodles",
  "title": "Birthday Noodles",
  "body": "On a 生日 (shēngrì), a birthday, many families serve a bowl of 面条 (miàntiáo), noodles, alongside or instead of cake. These are called long life noodles, 长寿面 (chángshòumiàn). The noodles are long, and the length stands for a long life. By tradition you try to eat each one without cutting it or biting it short. The bowl often comes with an egg on top. If you are invited to a birthday meal, the noodles are a warm wish in food form.",
  "terms": [
   { "zh": "生日", "py": "shēngrì", "en": "birthday"
   },
   { "zh": "面条", "py": "miàntiáo", "en": "noodles"
   },
   { "zh": "长寿面", "py": "chángshòumiàn", "en": "long life noodles"
   }
  ],
  "say": {
   "zh": "生日快乐!",
   "py": "Shēngrì kuàilè!",
   "en": "Happy birthday!"
  },
  "q": [
   { "q": "What does the length of birthday noodles stand for?", "a": [ "A long life", "A long journey", "A big family" ]
   },
   { "q": "By tradition, how should you eat them?", "a": [ "Without cutting them short", "Cut into small pieces", "Cold, after the cake" ]
   }
  ],
  "recall": {
   "q": "Which food do many families serve on a birthday?",
   "a": [ "Long noodles", "Sticky rice balls", "Split pears"
   ]
  }
 },
 {
  "id": "spring-festival-rush",
  "title": "The Great Trip Home",
  "body": "Every winter, around 春节 (Chūnjié), the Spring Festival or Lunar New Year, a huge travel season begins. It is called 春运 (Chūnyùn) and lasts about forty days. Many people work or study far from their home towns, and this is the time to 回家 (huíjiā), to go home, for the family dinner on Lunar New Year's Eve. Train tickets can sell out within minutes, and stations and roads are packed. If you travel in China at this time, book early and expect crowds.",
  "terms": [
   { "zh": "春节", "py": "Chūnjié", "en": "Spring Festival"
   },
   { "zh": "春运", "py": "Chūnyùn", "en": "Spring Festival travel rush"
   },
   { "zh": "回家", "py": "huíjiā", "en": "to go home"
   }
  ],
  "say": {
   "zh": "我回家过年。",
   "py": "Wǒ huíjiā guònián.",
   "en": "I'm going home for New Year."
  },
  "q": [
   { "q": "About how long does 春运 last?", "a": [ "About forty days", "About three days", "About six months" ]
   },
   { "q": "Why do so many people travel then?", "a": [ "To go home for the family dinner", "To take summer holidays abroad", "To start new jobs in big cities" ]
   }
  ],
  "recall": {
   "q": "What is 春运 (Chūnyùn)?",
   "a": [ "The Spring Festival travel rush", "A spring flower festival", "A kind of fast train"
   ]
  }
 },
 {
  "id": "green-tea-red-tea",
  "title": "Green Tea, Red Tea",
  "body": "茶 (chá), tea, is an everyday drink across the Chinese-speaking world. Traditional leaf tea is usually taken without milk or sugar. 绿茶 (lǜchá), green tea, is light and fresh, and it is very widely drunk in mainland China. Here is a surprise for English speakers: what English calls black tea is 红茶 (hóngchá) in Chinese, literally \"red tea\". The Chinese name is usually explained by the reddish colour of the drink in the cup, and the English name by the dark leaves. Many restaurants serve tea with the meal.",
  "terms": [
   { "zh": "茶", "py": "chá", "en": "tea"
   },
   { "zh": "绿茶", "py": "lǜchá", "en": "green tea"
   },
   { "zh": "红茶", "py": "hóngchá", "en": "black tea"
   }
  ],
  "say": {
   "zh": "我喝绿茶。",
   "py": "Wǒ hē lǜchá.",
   "en": "I drink green tea."
  },
  "q": [
   { "q": "What does 红茶 (hóngchá) literally mean?", "a": [ "Red tea", "Black tea", "Hot tea" ]
   },
   { "q": "What is the Chinese name 红茶 usually said to describe?", "a": [ "The colour of the drink in the cup", "The colour of the teapot", "The place where it grows" ]
   }
  ],
  "recall": {
   "q": "What is the Chinese word for what English calls black tea?",
   "a": [ "红茶 (hóngchá)", "绿茶 (lǜchá)", "火锅 (huǒguō)"
   ]
  }
 },
 {
  "id": "auntie-and-uncle",
  "title": "Auntie and Uncle",
  "body": "In Chinese, family words stretch beyond the family. Children are usually taught to call a woman of about their parents' age 阿姨 (āyí), \"auntie\", and a man of that age 叔叔 (shūshu), \"uncle\", even when they are not related. It can be a friend's mother, a neighbour or a shopkeeper. The words sound polite and warm at the same time. Adults use them too with people a generation older. When you meet a friend's parents, a cheerful greeting with one of these titles goes down well.",
  "terms": [
   { "zh": "阿姨", "py": "āyí", "en": "auntie"
   },
   { "zh": "叔叔", "py": "shūshu", "en": "uncle"
   }
  ],
  "say": {
   "zh": "阿姨好!",
   "py": "Āyí hǎo!",
   "en": "Hello, Auntie!"
  },
  "q": [
   { "q": "Who might a child call 阿姨?", "a": [ "A woman about their parents' age", "A younger classmate", "Only their mother's sister" ]
   },
   { "q": "How do these titles sound to the listener?", "a": [ "Polite and warm", "Cold and formal", "Rude and too familiar" ]
   }
  ],
  "recall": {
   "q": "What could you call a friend's father?",
   "a": [ "叔叔 (shūshu)", "阿姨 (āyí)", "汤圆 (tāngyuán)"
   ]
  }
 },
 {
  "id": "gift-taboos",
  "title": "Gifts to Avoid",
  "body": "A 礼物 (lǐwù), a gift, is welcome when you visit someone, and fruit or tea is a common choice. A few traditional beliefs are worth knowing, even though many people today are relaxed about them. \"To give a clock\", 送钟 (sòng zhōng), sounds the same as 送终, a phrase about seeing off someone who is dying, so clocks are often avoided. \"To split a pear\", 分梨 (fēn lí), sounds like the word for \"to separate\", so some couples and families do not share one 梨 (lí).",
  "terms": [
   { "zh": "礼物", "py": "lǐwù", "en": "gift"
   },
   { "zh": "送钟", "py": "sòng zhōng", "en": "to give a clock"
   },
   { "zh": "梨", "py": "lí", "en": "pear"
   }
  ],
  "say": {
   "zh": "这是给你的。",
   "py": "Zhè shì gěi nǐ de.",
   "en": "This is for you."
  },
  "q": [
   { "q": "Why are clocks often avoided as gifts?", "a": [ "\"Give a clock\" sounds like a phrase about death", "Clocks are thought to be too cheap", "Clocks suggest the guest is always late" ]
   },
   { "q": "What does \"to split a pear\" sound like in Chinese?", "a": [ "The word for \"to separate\"", "The word for \"to be poor\"", "The word for \"to forget\"" ]
   }
  ],
  "recall": {
   "q": "Which gift is a common, safe choice when visiting?",
   "a": [ "Fruit or tea", "A wall clock", "A pear cut in half"
   ]
  }
 },
 {
  "id": "hotpot",
  "title": "Hotpot Together",
  "body": "火锅 (huǒguō), hotpot, is a meal you cook at the table. A pot of simmering broth sits in the middle, and everyone dips in thin slices of meat, vegetables, tofu and noodles, then fishes them out to eat with a sauce. It is slow, chatty and popular with groups of friends and families, especially in cold weather. Sichuan and Chongqing are famous for broth that is very 辣 (là), spicy. Many restaurants offer a divided pot, with a spicy side and a mild side.",
  "terms": [
   { "zh": "火锅", "py": "huǒguō", "en": "hotpot"
   },
   { "zh": "辣", "py": "là", "en": "spicy"
   }
  ],
  "say": {
   "zh": "我不吃辣。",
   "py": "Wǒ bù chī là.",
   "en": "I don't eat spicy food."
  },
  "q": [
   { "q": "Who cooks the food at a hotpot meal?", "a": [ "Everyone, at the table", "The chef, in the kitchen", "Only the host, before guests arrive" ]
   },
   { "q": "What is a divided pot for?", "a": [ "A spicy side and a mild side", "Meat on one side, rice on the other", "Keeping soup and tea apart" ]
   }
  ],
  "recall": {
   "q": "Which places are famous for very spicy hotpot?",
   "a": [ "Sichuan and Chongqing", "Beijing and Tianjin", "Shanghai and Hangzhou"
   ]
  }
 },
 {
  "id": "gaokao",
  "title": "The Big Exam",
  "body": "The 高考 (gāokǎo) is the national university entrance exam in mainland China, normally held in early June. Millions of students in their last year of high school sit this 考试 (kǎoshì), exam, over two or more days, and the score largely decides which universities will accept them. Students often prepare for years. On exam days, many cities try to keep the streets near test centres quiet, and parents wait anxiously outside the gates. It is a moment when the whole family says 加油.",
  "terms": [
   { "zh": "高考", "py": "gāokǎo", "en": "university entrance exam"
   },
   { "zh": "考试", "py": "kǎoshì", "en": "exam"
   }
  ],
  "say": {
   "zh": "考试加油!",
   "py": "Kǎoshì jiāyóu!",
   "en": "Good luck in the exam!"
  },
  "q": [
   { "q": "When is the 高考 held?", "a": [ "Early June", "Just before Spring Festival", "On the first day of school" ]
   },
   { "q": "What does the 高考 score largely decide?", "a": [ "Which universities accept a student", "Which city a student must live in", "Whether a student may travel abroad" ]
   }
  ],
  "recall": {
   "q": "Who sits the 高考?",
   "a": [ "Students finishing high school", "Children starting primary school", "Adults applying for a driving licence"
   ]
  }
 },
 {
  "id": "have-you-eaten",
  "title": "Have You Eaten?",
  "body": "Friendly small talk in Chinese can sound like a question about your day. A neighbour, often an older one, may ask 你吃了吗 (nǐ chī le ma), \"Have you eaten?\", or 去哪儿 (qù nǎr), \"Where are you off to?\" These are usually greetings, a bit like \"How are you?\" in English, and not real requests for details or an invitation to a meal. A short, cheerful answer is enough. You can say you have eaten, or that you are just popping out, and ask the same back.",
  "terms": [
   { "zh": "你吃了吗", "py": "nǐ chī le ma", "en": "have you eaten?"
   },
   { "zh": "去哪儿", "py": "qù nǎr", "en": "where are you going?"
   }
  ],
  "say": {
   "zh": "吃了,你呢?",
   "py": "Chī le, nǐ ne?",
   "en": "I've eaten. And you?"
  },
  "q": [
   { "q": "What is 你吃了吗 most like in English?", "a": [ "\"How are you?\"", "\"Come to dinner at my home\"", "\"What did you cook today?\"" ]
   },
   { "q": "How should you answer these questions?", "a": [ "With a short, cheerful reply", "With a full account of your day", "By politely saying nothing" ]
   }
  ],
  "recall": {
   "q": "What does 去哪儿 (qù nǎr) mean?",
   "a": [ "Where are you off to?", "Have you eaten?", "What is your name?"
   ]
  }
 },
 {
  "id": "lantern-festival",
  "title": "Lanterns and Tangyuan",
  "body": "元宵节 (Yuánxiāo Jié), the Lantern Festival, falls on the fifteenth day of the first lunar month, the first full moon of the new year. It closes the Spring Festival season. In the evening, people go out to see colourful lanterns, and some places hold lantern riddle games. The classic food is 汤圆 (tāngyuán), called 元宵 in much of the north: soft, round balls of sticky rice flour, often with a sweet filling such as black sesame, served warm in their cooking water. The round shape suggests the family being together.",
  "terms": [
   { "zh": "元宵节", "py": "Yuánxiāo Jié", "en": "Lantern Festival"
   },
   { "zh": "汤圆", "py": "tāngyuán", "en": "sweet rice balls"
   }
  ],
  "say": {
   "zh": "元宵节快乐!",
   "py": "Yuánxiāo Jié kuàilè!",
   "en": "Happy Lantern Festival!"
  },
  "q": [
   { "q": "When does the Lantern Festival fall?", "a": [ "The 15th day of the first lunar month", "The night before New Year's Day", "The first day of summer" ]
   },
   { "q": "What does the round shape of 汤圆 suggest?", "a": [ "The family being together", "Money for the new year", "A long and healthy life" ]
   }
  ],
  "recall": {
   "q": "What are 汤圆 (tāngyuán) made from?",
   "a": [ "Sticky rice flour", "Wheat noodles", "Sliced pears"
   ]
  }
 }
];
