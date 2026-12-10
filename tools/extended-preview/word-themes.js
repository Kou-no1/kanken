// 語彙横断学習の編集上のテーマ分類。学習カードや校閲スナップショットには付加しない。
export const WORD_THEMES=[['nature','自然・科学'],['life','暮らし・道具'],['mind','気持ち・人物'],['society','社会・仕事'],['culture','文化・表現']];
const groups={
  "pre1": {
    "nature": "転轍 燦然 堅牢 脆弱 膨脹 灌漑 怒濤 山嶺 曙光 蒼天 朔風 碧水 木洩れ日 豊穣 萌芽 月蝕 日蝕 棲息 珊瑚 熔岩 浸蝕 雲雀 稀薄",
    "life": "賑わう 錆びる 投函 蒐集 饗宴 竣工 碇泊 仇名 厨房 庖丁 惣菜 梱包 蒲団 衣裳 衿元",
    "mind": "安堵 寵愛 魁偉 欣喜 叡智 夙夜 悶絶 慰撫 毅然 狼狽 些細 意慾 断乎 倦怠 欽慕 琢磨 煩悶 剛毅 訣別 歎息 淳朴 感歎 卑怯 呆気 可憐 屈托 悲歎 昂揚 無慾 気儘",
    "society": "斡旋 危殆 騒擾 諒解 庇護 論駁 逼塞 逼迫 劃一 啓蒙 席捲 昂騰 煽動 諫言 受註 叛乱 委托 妨碍 掩護 雇傭 輿論 防禦",
    "culture": "陳套 雑駁 城廓 徽章 所謂 書翰 秘訣 鄭重 史蹟 坐禅 御輿 廻廊 絃楽 琵琶 骨董 註釈"
  },
  "one": {
    "nature": "夕靄 驟雨 霏霏 茫漠 枯槁 澎湃 囀る 朦朧 繚乱 蠢く 霹靂 黎明 朝靄 蒼穹 霖雨 霽月 彗星 浮游 涸渇 琥珀 谿流 谿谷 颱風 蜿蜒",
    "life": "豪奢 嗜好 囁く 瞑想 俯瞰 咀嚼 咄嗟 罹患 矍鑠 羈旅 逍遥 瀟洒 炬燵 焜炉 椽側 欄杆 茣蓙 筐体 壜詰 屛風",
    "mind": "蕭然 艱難 疲憊 逡巡 懊悩 羈絆 惻隠 慇懃 慟哭 慷慨 憔悴 憤懣 漲る 狡猾 睥睨 瞠目 蠱惑 蹉跌 寂寥 恬淡 悒鬱 慰藉 焦躁 矚望 驚愕 躊躇 気魄 快闊",
    "society": "忖度 詭弁 蹂躪 齟齬 軋轢 斟酌 対峙 告愬 擅制 改竄 擡頭 沮止 糺弾 紛諍",
    "culture": "膾炙 嚆矢 燦爛 呻吟 濫觴 縷縷 諧謔 静謐 推敲 研鑽 涵養 玲瓏 抒情 抜萃 披瀝 筆迹 装幀 諳記 諷刺 譬喩"
  }
};
const indexes=new Map(Object.entries(groups).map(([grade,group])=>{const index=new Map();for(const [theme,words] of Object.entries(group)){if(!WORD_THEMES.some(([key])=>key===theme))throw Error('テーマ不正');for(const word of words.trim().split(/\s+/u)){if(index.has(word))throw Error('テーマ重複 '+word);index.set(word,theme);}}return [grade,index];}));
export function wordTheme(grade,word){if(!indexes.has(grade))throw Error('級不正');return indexes.get(grade).get(word)||null;}
