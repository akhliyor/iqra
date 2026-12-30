/**
 * Server-side catalogue of the videos the app ships.
 *
 * Generated from src/data/videos.ts (the 30 official KIIP unit videos) and src/data/videoStudio.ts
 * (the Video Studio lessons). /api/video-ai and /api/studio/pack only accept these ids and take the
 * lesson title from here instead of the request body, so the shared AI caches (video_guides,
 * studio_packs) can never be seeded with unknown ids or a prompt-injected title.
 * tests/v25-hardening-check.mjs keeps this file in sync with the two front-end catalogues.
 */
export interface VideoUnitEntry {
  unit: string
  label: string
  title: string
  yt: string
}

export interface StudioVideoEntry {
  id: string
  yt: string
  title_uz: string
  title_en: string
}

export const VIDEO_UNITS: Record<string, VideoUnitEntry> = {
  "c1-1": {"unit":"c1-1","label":"초급1 1과","title":"1과 안녕하세요","yt":"cHG_dOeNFyg"},
  "c1-2": {"unit":"c1-2","label":"초급1 2과","title":"2과 방에 책상이 있어요","yt":"VvutFo_7z9o"},
  "c1-3": {"unit":"c1-3","label":"초급1 3과","title":"3과 한국어를 배워요","yt":"KJjP4AL5Brg"},
  "c1-4": {"unit":"c1-4","label":"초급1 4과","title":"4과 라흐만 씨가 식당에 가요","yt":"mtj6ltuyVKs"},
  "c1-5": {"unit":"c1-5","label":"초급1 5과","title":"5과 오늘은 5월 5일이에요","yt":"zUqleKNrFRA"},
  "c1-6": {"unit":"c1-6","label":"초급1 6과","title":"6과 9시부터 6시까지 일해요","yt":"OgjuKbrKWR4"},
  "c1-7": {"unit":"c1-7","label":"초급1 7과","title":"7과 김치찌개 하나 주세요","yt":"vljGr-6H0rA"},
  "c1-8": {"unit":"c1-8","label":"초급1 8과","title":"8과 칫솔하고 치약을 삽니다","yt":"_tyLr_7OFsg"},
  "c1-9": {"unit":"c1-9","label":"초급1 9과","title":"9과 지난 주말에 친구를 만났어요","yt":"q2-u_yd1x20"},
  "c1-10": {"unit":"c1-10","label":"초급1 10과","title":"10과 아버지는 요리를 잘하세요","yt":"q3sCdGUu1GE"},
  "c1-11": {"unit":"c1-11","label":"초급1 11과","title":"11과 어버이날에 부모님께 꽃을 드려요","yt":"C2VIOf2pQdI"},
  "c1-12": {"unit":"c1-12","label":"초급1 12과","title":"12과 이번 휴가에 뭐 할 거예요","yt":"C8IwakAxeFQ"},
  "c1-13": {"unit":"c1-13","label":"초급1 13과","title":"13과 버스로 공항에 가요","yt":"UpH-cbneT84"},
  "c1-14": {"unit":"c1-14","label":"초급1 14과","title":"14과 저녁 7시에 만날까요","yt":"QOR_W21rql4"},
  "c1-15": {"unit":"c1-15","label":"초급1 15과","title":"15과 오늘 날씨가 정말 덥네요","yt":"BXNm54YBBoE"},
  "c1-16": {"unit":"c1-16","label":"초급1 16과","title":"16과 배가 아파서 병원에 가요","yt":"YTK-IZOiNOE"},
  "c1-17": {"unit":"c1-17","label":"초급1 17과","title":"17과 사진을 찍지 마세요","yt":"KFDmxHvUh2Q"},
  "c1-18": {"unit":"c1-18","label":"초급1 18과","title":"18과 한국 생활은 조금 힘든데 재미있어요","yt":"nSRQCwFxMpU"},
  "c2-1": {"unit":"c2-1","label":"초급2 1과","title":"1과 제 고향은 경치가 아름다운 곳이에요","yt":"e09Oy8ilofs"},
  "c2-2": {"unit":"c2-2","label":"초급2 2과","title":"2과 쓰레기는 내가 버릴게요","yt":"DGVjeBSgSFs"},
  "c2-3": {"unit":"c2-3","label":"초급2 3과","title":"3과 이걸로 한번 입어 보세요","yt":"mk0Cye2YeZk"},
  "c2-4": {"unit":"c2-4","label":"초급2 4과","title":"4과 지금 통화할 수 있어요","yt":"_NF5AFUklFI"},
  "c2-5": {"unit":"c2-5","label":"초급2 5과","title":"5과 많이 아프면 이 약을 드세요","yt":"Pi89vRFfG3A"},
  "c2-6": {"unit":"c2-6","label":"초급2 6과","title":"6과 맛있는 음식을 먹을 때 행복해요","yt":"WHmTlOcSbg0"},
  "c2-7": {"unit":"c2-7","label":"초급2 7과","title":"7과 집들이니까 세제나 휴지를 가져갈게요","yt":"5Re0ruTkBg4"},
  "c2-8": {"unit":"c2-8","label":"초급2 8과","title":"8과 9월부터 한국어 수업을 듣기로 했어요","yt":"QXn9KgknXz0"},
  "c2-9": {"unit":"c2-9","label":"초급2 9과","title":"9과 근처에 자주 가는 식당이 있어요","yt":"M3UKcUeZUw8"},
  "c2-10": {"unit":"c2-10","label":"초급2 10과","title":"10과 시청 옆에 있는데 가까워요","yt":"EBvNtZTxzPU"},
  "c2-11": {"unit":"c2-11","label":"초급2 11과","title":"11과 보름달을 보면서 소원을 빌어요","yt":"60PFNU84lnc"},
  "c2-12": {"unit":"c2-12","label":"초급2 12과","title":"12과 실수를 자주 하는 편이에요","yt":"7hHKoWjHQAg"},
}

export const STUDIO_VIDEOS: Record<string, StudioVideoEntry> = {
  "s1": {"id":"s1","yt":"I9RlXhc90Gk","title_uz":"1-dars · Koreya bilan tanishuv","title_en":"Lesson 1 · Meet Korea"},
  "s2": {"id":"s2","yt":"Flc75bM6Iyo","title_uz":"2-dars · Unlilar","title_en":"Lesson 2 · Vowels"},
  "s3": {"id":"s3","yt":"6sr6gCAA2Ww","title_uz":"3-dars · Undoshlar","title_en":"Lesson 3 · Consonants"},
  "s4": {"id":"s4","yt":"JHNjoPfJ3ls","title_uz":"4-dars · Undoshlar 2-qism","title_en":"Lesson 4 · Consonants, part 2"},
  "s5": {"id":"s5","yt":"ADYGA4nSn_o","title_uz":"5-dars · Qo‘sh undoshlar","title_en":"Lesson 5 · Double consonants"},
  "s6": {"id":"s6","yt":"kyOygc7UDtY","title_uz":"6-dars · Diftonglar","title_en":"Lesson 6 · Compound vowels"},
  "s7": {"id":"s7","yt":"eO6dB-Q7MhU","title_uz":"7-dars · Bo‘g‘inlar","title_en":"Lesson 7 · Syllables"},
  "k1": {"id":"k1","yt":"eKDb34BGdYY","title_uz":"KIIP 3-bosqich · 1-dars","title_en":"KIIP stage 3 · lesson 1"},
  "k2": {"id":"k2","yt":"ZfxBVtdmS5U","title_uz":"KIIP 3-bosqich · 2-dars","title_en":"KIIP stage 3 · lesson 2"},
  "k3": {"id":"k3","yt":"9ZmyIDPBvOQ","title_uz":"KIIP 3-bosqich · 3-dars","title_en":"KIIP stage 3 · lesson 3"},
  "k4": {"id":"k4","yt":"YuPYfVkrvkk","title_uz":"KIIP 3-bosqich · 4-dars","title_en":"KIIP stage 3 · lesson 4"},
  "k5": {"id":"k5","yt":"iulrSazSyfA","title_uz":"KIIP 4-bosqich · 1-dars","title_en":"KIIP stage 4 · lesson 1"},
  "k6": {"id":"k6","yt":"2280MoJz-B8","title_uz":"KIIP 4-bosqich · 2-dars","title_en":"KIIP stage 4 · lesson 2"},
  "k7": {"id":"k7","yt":"09SMlL3o7Ns","title_uz":"KIIP 4-bosqich · 3-dars","title_en":"KIIP stage 4 · lesson 3"},
  "t1": {"id":"t1","yt":"9tHn-nPJsH8","title_uz":"96-TOPIK I · tinglash va o‘qish","title_en":"96th TOPIK I · listening and reading"},
  "t2": {"id":"t2","yt":"uAozQICKp-8","title_uz":"TOPIK II · tinglash","title_en":"TOPIK II · listening"},
  "t3": {"id":"t3","yt":"fyUtgbbphoE","title_uz":"TOPIK II · o‘qish","title_en":"TOPIK II · reading"},
  "t4": {"id":"t4","yt":"GpFQoq5s7CA","title_uz":"TOPIK II · 2-mock o‘qish tahlili","title_en":"TOPIK II · mock 2 reading analysis"},
  "e1": {"id":"e1","yt":"uNDf0V06m0w","title_uz":"Learn to Read Korean | Full Hangeul Course","title_en":"Learn to Read Korean | Full Hangeul Course"},
  "e2": {"id":"e2","yt":"VZLo2lSjCsM","title_uz":"Beginner Korean #4: Learning 한글 Syllable Blocks","title_en":"Beginner Korean #4: Learning 한글 Syllable Blocks"},
  "e3": {"id":"e3","yt":"v8HgG1BAdzI","title_uz":"Korean Sentence Building Workshop","title_en":"Korean Sentence Building Workshop"},
  "e4": {"id":"e4","yt":"OgWfQJx0tEA","title_uz":"Intermediate Grammar: -(으)려면 «If you want to»","title_en":"Intermediate Grammar: -(으)려면 «If you want to»"},
  "e5": {"id":"e5","yt":"pOZjQu4yDac","title_uz":"Intermediate: «Compared to» — 에 비하다 / 보다","title_en":"Intermediate: «Compared to» — 에 비하다 / 보다"},
  "e6": {"id":"e6","yt":"-xGr7z6OKdc","title_uz":"Advanced Grammar: ~답시고","title_en":"Advanced Grammar: ~답시고"},
  "e7": {"id":"e7","yt":"va7yo8-XVHg","title_uz":"TOPIK II Strategy & Final Step","title_en":"TOPIK II Strategy & Final Step"},
  "ke1": {"id":"ke1","yt":"P1OowOLWf8A","title_uz":"KIIP 1-bosqich · 이에요/예요 (1-qism)","title_en":"KIIP Level 1 · 이에요/예요, Part 1"},
  "ke2": {"id":"ke2","yt":"d3sb_A7BWgY","title_uz":"KIIP 1-bosqich · 1-dars: Salomlashish (inglizcha izoh)","title_en":"KIIP Level 1 · Unit 1: Hello (English explanation)"},
  "ke3": {"id":"ke3","yt":"YdlPcX6EgEk","title_uz":"KIIP 1-bosqich · 7-dars: Restoranda buyurtma (inglizcha izoh)","title_en":"KIIP Level 1 · Unit 7: Ordering food (English explanation)"},
  "ke4": {"id":"ke4","yt":"kj8v8y_YQPg","title_uz":"KIIP 사전평가 nima? — bir sahifada to‘liq xarita","title_en":"What Is the KIIP 사전평가? The Whole Thing on One Map"},
  "ke5": {"id":"ke5","yt":"2tA9dSSDCgk","title_uz":"KIIP 사전평가 haqida hamma narsa — to‘liq qo‘llanma","title_en":"Everything about the KIIP Placement Test — The Complete Guide"},
  "ke6": {"id":"ke6","yt":"6RufUP4R2-Y","title_uz":"KIIP ga qanday ariza beriladi va imtihonga tayyorlanish","title_en":"How to apply for KIIP and prepare for the placement test"},
  "te1": {"id":"te1","yt":"sG4pYMsouoA","title_uz":"TOPIK imtihoni — to‘liq tanishtiruv","title_en":"TOPIK Test — A Complete Introduction"},
  "te2": {"id":"te2","yt":"eX7qso8bOrk","title_uz":"TOPIK I imtihoniga qanday tayyorlanish kerak","title_en":"How to prepare for the TOPIK I exam"},
  "te3": {"id":"te3","yt":"QKeIfnp-_3A","title_uz":"Nega koreys o‘rganuvchilarga TOPIK topshirish kerak?","title_en":"Why Korean Learners Need to Take the TOPIK Test"},
  "te4": {"id":"te4","yt":"76jjLWMEs34","title_uz":"TOPIK II ballini 5 daqiqada oshirish: rasmiy yozuv maslahatlari","title_en":"Improve Your TOPIK II Score in Just 5 Minutes! (Formal Writing Tips)"},
  "te5": {"id":"te5","yt":"daqwi7kgr2U","title_uz":"TOPIK II maslahatlari (1/3) — tinglash bo‘limi","title_en":"TOPIK II tips (1/3) — Listening Section"},
  "te6": {"id":"te6","yt":"G1UsQHDUtFE","title_uz":"TOPIK II maslahatlari (2/3) — o‘qish bo‘limi","title_en":"TOPIK II tips (2/3) — Reading Section"},
  "te7": {"id":"te7","yt":"mG3eFqsO8Vo","title_uz":"TOPIK II maslahatlari (3/3) — yozish bo‘limi","title_en":"TOPIK II tips (3/3) — Writing Section"},
}

export const videoUnitById = (id: string): VideoUnitEntry | null => VIDEO_UNITS[id] ?? null
export const studioVideoById = (id: string): StudioVideoEntry | null => STUDIO_VIDEOS[id] ?? null
