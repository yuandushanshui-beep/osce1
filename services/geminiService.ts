import { GoogleGenAI, Type } from "@google/genai";
import { SimulationState, Vitals, ABG, ScoreItem } from "../types";

// Predefined scenarios from PDF with Checklists
const PREDEFINED_SCENARIOS = [
  // --- EXISTING SCENARIOS ---
  {
    title: "无人人工气道患者误吸 (Unconscious Aspiration)",
    description: "患者丁一，男，54岁，诊断：脑梗死，肺部感染，浅昏迷，双侧瞳孔等大等圆，直径2mm，光反(+)。鼻导管吸氧5L/min。2小时前鼻饲500ml。现在监护仪报警心率快，口腔内有肠内营养液涌出，SpO2下降。",
    vitals: { hr: 123, bpSys: 138, bpDia: 69, spo2: 92, rr: 28, temp: 37.0, rhythm: "Sinus Tach" },
    checklist: [
      "判断胃残余量/停止肠内营养",
      "头低足高位/头偏向一侧",
      "负压吸引清理呼吸道",
      "判断胃管位置",
      "监测生命体征(SpO2/HR)",
      "调高吸氧浓度"
    ]
  },
  {
    title: "使用机械通气患者误吸 (Ventilator Aspiration)",
    description: "患者丁一，女，60岁，诊断：ARDS。清醒。气管插管接呼吸机辅助通气。右颈内深静脉置管，鼻饲管。2h前回抽胃管，抽出胃内容残雷20ml，给肠内营养液。现在患者表情痛苦，眉紧皱，监护仪报警，口腔内有肠内营养液流出。",
    vitals: { hr: 115, bpSys: 159, bpDia: 85, spo2: 94, rr: 30, temp: 37.2, rhythm: "Sinus Tach" },
    checklist: [
      "立即暂停肠内营养泵入",
      "头偏向一侧",
      "调整气囊压力(25-30cmH2O)",
      "预充氧/纯氧",
      "吸痰(口鼻腔及气道)",
      "判断胃管是否在位"
    ]
  },
  {
    title: "人工气道痰液粘稠处理 (Viscous Sputum)",
    description: "患者朱某，男，71岁，肺部感染、呼吸衰竭、脑梗塞，浅昏迷。气管插管接呼吸机辅助通气。16:00 交接班吸痰，痰液粘稠黄色，Peak: 21cmH2O。17:00，SpO2: 94%，f: 20次/分，痰鸣音，吸痰，痰液管塌陷，吸引管不易冲洗干净。17:30 分，患者大汗淋漓，Peak: 35cmH2O，分针通气量低。",
    vitals: { hr: 127, bpSys: 140, bpDia: 90, spo2: 85, rr: 28, temp: 37.8, rhythm: "Sinus Tach" },
    checklist: [
      "调节呼吸机给予纯氧",
      "评估气道湿化情况",
      "加强气道湿化/雾化",
      "吸痰清理呼吸道",
      "观察改善情况及SpO2",
      "无菌操作规范"
    ]
  },
  {
    title: "人工气道吸痰管插入受阻 (Suction Obstruction)",
    description: "患者杨某，男，58岁，肺部感染，呼吸心跳骤停，心肺复苏术后，中昏迷。气管切开处吸氧 5L/min。吸痰管见痰痂带出。09:30，HR130 次/分，SPO2: 88%，吸痰管插入受阻，患者呼吸费力，SPO2下降至 78%，面色紫绀。",
    vitals: { hr: 130, bpSys: 100, bpDia: 60, spo2: 78, rr: 30, temp: 36.5, rhythm: "Sinus Tach" },
    checklist: [
      "判断痰痂堵管",
      "气切处实施简易呼吸气囊辅助通气",
      "拔除气切套管",
      "油纱覆盖气切处/经口鼻面罩给氧",
      "报告医生/准备重新插管",
      "密切观察生命体征"
    ]
  },
  {
    title: "气管切开套管异位 (Tracheostomy Displacement)",
    description: "患者韩某，女，55岁，脑梗塞，肺部感染。神志中昏迷。气管切开处给氧 5L/min。14:30 吸痰，少量白粘痰。14:40 翻身，更换体位左一右侧卧位，更换病员服，整理床单元。14:50 监护仪报警，SPO2 下降。",
    vitals: { hr: 88, bpSys: 126, bpDia: 71, spo2: 75, rr: 16, temp: 36.8, rhythm: "Sinus Rhythm" },
    checklist: [
      "判断气切套管脱出",
      "检查脉搏氧夹",
      "拔除脱出气切套管",
      "无菌纱布封闭气切口",
      "使用简易呼吸器面罩辅助呼吸",
      "通知医生重新插管"
    ]
  },
  {
    title: "呼吸机高压报警 (Ventilator High Pressure)",
    description: "患者韩某，男，50岁，肺部感染，呼吸衰竭。神志清醒。气管插管接呼吸机辅助通气。10:00 患者呛咳，呼吸机出现气道高压报警。",
    vitals: { hr: 100, bpSys: 140, bpDia: 80, spo2: 93, rr: 25, temp: 37.0, rhythm: "Sinus Tach" },
    checklist: [
      "安抚患者/抑制报警音",
      "断开呼吸机/简易呼吸囊辅助",
      "评估患者(呛咳/咬管)",
      "检查管路(积水/扭曲)",
      "吸痰/清理呼吸道",
      "排除原因后连接呼吸机"
    ]
  },
  {
    title: "有创压力(CVP)监测 (CVP Monitoring)",
    description: "患者，刘某，男，22岁，因重物砸伤致多脏器挫伤及骨折，HR 110 次/分，RR 28 次/分，BP 85/50mmHg，急诊经右颈内静脉置入双腔导管进行输液，经会诊，诊断为多发伤，休克收入 ICU。如 ICU 后开立医嘱中有 1 项为监测 CVP。",
    vitals: { hr: 110, bpSys: 85, bpDia: 50, spo2: 96, rr: 28, temp: 36.2, rhythm: "Sinus Tach" },
    checklist: [
      "评估患者及配合",
      "连接测压模块/选择CVP模式",
      "换能器排气(生理盐水+肝素)",
      "调零(腋中线第四肋间水平)",
      "阻尼试验/方波试验",
      "准确读数"
    ]
  },
  {
    title: "简易呼吸囊使用 (Manual Resuscitator)",
    description: "患者李某，男，48岁，脑出血去骨瓣减压术后，镇静状态。气管切开处持续湿化给氧，Fi02:40%。0.06ug/kg/min，右美托咪定 0.6ug/kg/h 丙泊酚 50mg/h 持续静脉泵入。14:00 遵医嘱采血留取血常规标本患者眉头紧，上肢肌紧张，不配合，试图坐起攻击护士，呼吸急促，遵医嘱予瑞芬太尼 50ug 静推，丙泊酚 30mg 静推，患者安静，SP02 急剧下降。",
    vitals: { hr: 110, bpSys: 130, bpDia: 80, spo2: 85, rr: 8, temp: 37.0, rhythm: "Sinus Tach" },
    checklist: [
      "清除报警/判断病情",
      "停止镇静药物",
      "准备简易呼吸器/连接氧源",
      "调节氧流量(10-15L/min)",
      "开放气道(托下颌)",
      "EC手法扣面罩通气",
      "观察胸廓起伏"
    ]
  },
  {
    title: "呼吸机潮气量过低报警 (Low Tidal Volume)",
    description: "患者丁一，男，58岁，诊断:ARDS、清醒，双侧瞳孔等大等圆，直径 2mm，光反(+)，瑞芬太尼 0.02ug/kg/min，右美托咪定 0.2ug/kg/h 持续静脉泵入，RASS:1 分，气管插管接呼吸机辅助通气，模式 SIMV+PS。现出现呼吸机报警:提示潮气量过低。",
    vitals: { hr: 116, bpSys: 155, bpDia: 71, spo2: 95, rr: 28, temp: 37.2, rhythm: "Sinus Tach" },
    checklist: [
      "检查管路连接(脱落/漏气)",
      "检查气囊压力(充气不足)",
      "气囊充气至30cmH2O",
      "观察呼吸机波形",
      "观察患者生命体征"
    ]
  },
  {
    title: "低血糖处理 (Hypoglycemia)",
    description: "患者丁一，男，82岁，因“肺部感染、心律失常“收住我科，既往有“高血压、糖尿病、慢性支气管炎”病史。入科时患者神志清，体温 36.5℃。持续静脉泵入胰岛素。4小时后，患者 HR140 次/分，主诉心慌，四肢冷。",
    vitals: { hr: 140, bpSys: 115, bpDia: 55, spo2: 96, rr: 15, temp: 36.5, rhythm: "Sinus Tach" },
    checklist: [
      "立即停止胰岛素泵入",
      "快速测量血糖",
      "遵医嘱推注50%葡萄糖",
      "15分钟后复测血糖",
      "安置患者/保暖",
      "汇报医生"
    ]
  },
  {
    title: "室颤 (Ventricular Fibrillation)",
    description: "患者丁一，男性，65岁，因“心律失常、病态窦房结综合征”入院。巡视时发现患者呼之不应，心电图示 QRS-T 波消失呈大小不等形态不同的心室颤动波。",
    vitals: { hr: 0, bpSys: 0, bpDia: 0, spo2: 0, rr: 0, temp: 36.5, rhythm: "VFib" },
    checklist: [
      "判断意识/颈动脉搏动",
      "立即呼救",
      "胸外心脏按压",
      "除颤仪除颤(非同步200J/360J)",
      "除颤后立即CPR",
      "遵医嘱用药(肾上腺素/胺碘酮)"
    ]
  },
  {
    title: "胸腔引流管异位 (Chest Tube Dislodgement)",
    description: "患者丁一，女，38岁，因“车祸伤、多发伤、失血性休克、血气胸”入院，患者神志清，双瞳等大等圆直径 3mm，光反+，右侧锁骨中线第 2 肋间、腋前线第 5 肋间分别有一引流管接水封瓶引流中，高流量给氧 F10240%，气流速 50L/min。更换体位后患者出现烦躁，sp02 下降至 85%，水封瓶内无水柱波动。",
    vitals: { hr: 110, bpSys: 100, bpDia: 60, spo2: 85, rr: 28, temp: 37.0, rhythm: "Sinus Tach" },
    checklist: [
      "检查胸管是否打折/滑脱",
      "如滑脱立即封闭伤口",
      "如打折立即解除",
      "观察水封瓶波动",
      "增加吸氧浓度",
      "监测SpO2/生命体征"
    ]
  },
  {
    title: "冠脉搭桥术后出血 (Post-CABG Bleeding)",
    description: "患者丁一，女，38岁，因“冠脉搭桥术后”入院，患者神志清，双瞳等大等圆直径 3mm，光反+，呼吸机辅助呼吸，模式: SIMV+PSV。心包纵膈引流管接低负压持续吸引。后患者出现血压下降，心率增快，CVP 下降，面色甲床苍白。观察引流量增多，颜色变红。",
    vitals: { hr: 120, bpSys: 80, bpDia: 50, spo2: 98, rr: 20, temp: 36.5, rhythm: "Sinus Tach" },
    checklist: [
      "加快补液速度/输血",
      "遵医嘱使用升压药",
      "检查引流管通畅/挤压",
      "密切监测CVP及引流量",
      "观察神志/面色/尿量",
      "准备再次开胸止血物品"
    ]
  },
  {
    title: "气管插管计划拔除 (Planned Extubation)",
    description: "患者刘某某，男性，40岁，100kg。患者因“阻塞性睡眠呼吸暂停综合征”予7-5 日在全麻下行“悬雍垂腭咽成形术(UPPP)”，术毕转我科监护治疗。7-6日，患者神志清，双侧瞳孔等大等圆，直径 2mm，光反(+)。拟拔除气管插管。",
    vitals: { hr: 76, bpSys: 134, bpDia: 84, spo2: 99, rr: 16, temp: 36.8, rhythm: "Sinus Rhythm" },
    checklist: [
      "向病人解释配合",
      "评估气道/清除气囊上滞留物",
      "吸尽气道/口鼻分泌物",
      "抽出气囊气体/拔管",
      "拔管后立即吸氧",
      "观察呼吸/发音/有无喉头水肿"
    ]
  },
  // --- NEW SCENARIOS FROM PDF ---
  {
    title: "胸腔闭式引流呼吸困难 (Chest Tube Dyspnea)",
    description: "患者王一，食管Ca术后留有右侧胸腔闭式引流管，颈部引流管。下床活动后自觉呼吸困难。听诊呼吸音低，触诊有捻发感。胸管刻度无水柱波动。床边可见大量气泡溢出（后重新留置）。",
    vitals: { hr: 126, bpSys: 130, bpDia: 80, spo2: 88, rr: 30, temp: 37.0, rhythm: "Sinus Tach" },
    checklist: [
      "予双腔鼻导管吸氧3L/min",
      "检查胸管刻度/水柱波动",
      "检查皮下气肿/呼吸音",
      "SpO2下降后更换面罩吸氧",
      "协助医生重新留置/固定引流管",
      "检查原胸管是否脱管"
    ]
  },
  {
    title: "急性化脓性胆管炎休克 (Septic Shock - Cholangitis)",
    description: "患者王一，急性化脓性胆管炎。体温39.0，BP 88/50。有腹腔引流管。血气示乳酸5.5。患者处于感染性休克状态。",
    vitals: { hr: 124, bpSys: 87, bpDia: 45, spo2: 95, rr: 24, temp: 38.9, rhythm: "Sinus Tach" },
    checklist: [
      "快速补液(NS 500ml调至300ml/h)",
      "调节血管活性药(多巴胺4->6ml/h)",
      "抽取血气/血培养(双侧双管)",
      "遵医嘱使用广谱抗生素",
      "配合置入中心静脉/更换去甲肾",
      "留置尿管/监测尿量/MAP"
    ]
  },
  {
    title: "空肠造口肠内营养 (Jejunostomy Feeding)",
    description: "患者王一，胃大部切除+空肠造口术后3天。遵医嘱予5%GS 500ml肠内营养。瓶签手写为5%GS 480ml，信息不一致。",
    vitals: { hr: 80, bpSys: 120, bpDia: 70, spo2: 98, rr: 18, temp: 36.8, rhythm: "Sinus Rhythm" },
    checklist: [
      "双人核对医嘱/发现瓶签错误",
      "评估腹胀/PEJ敷料",
      "温开水20ml冲管/检查通畅",
      "连接管路/排气",
      "健康宣教/体位要求",
      "记录/监测血糖(BG)"
    ]
  }
];

// Schema for the structured response from Gemini
const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    feedback: {
      type: Type.STRING,
      description: "Natural language response to user action.",
    },
    vitals: {
      type: Type.OBJECT,
      properties: {
        hr: { type: Type.NUMBER },
        bpSys: { type: Type.NUMBER },
        bpDia: { type: Type.NUMBER },
        spo2: { type: Type.NUMBER },
        rr: { type: Type.NUMBER },
        temp: { type: Type.NUMBER },
        rhythm: { type: Type.STRING },
      },
      required: ["hr", "bpSys", "bpDia", "spo2", "rr", "temp", "rhythm"]
    },
    abg: {
      type: Type.OBJECT,
      nullable: true,
      description: "Only return if user requested or it is medically pertinent to show now.",
      properties: {
        ph: { type: Type.NUMBER },
        pco2: { type: Type.NUMBER },
        po2: { type: Type.NUMBER },
        hco3: { type: Type.NUMBER },
        be: { type: Type.NUMBER },
        lac: { type: Type.NUMBER },
      },
       required: ["ph", "pco2", "po2", "hco3", "be"]
    },
    condition: {
      type: Type.STRING,
      enum: ["stable", "deteriorating", "critical", "improving", "recovered"]
    },
    alarmLevel: {
      type: Type.INTEGER,
      description: "0=None, 1=Low, 2=Med, 3=High/Critical",
    },
    scoreBreakdown: {
      type: Type.ARRAY,
      nullable: true,
      description: "Return only when examFinished is true. Evaluates each item in the checklist.",
      items: {
        type: Type.OBJECT,
        properties: {
            id: { type: Type.STRING },
            description: { type: Type.STRING },
            score: { type: Type.INTEGER, description: "0 for missed, 1 for partial, 2 for done" },
            maxScore: { type: Type.INTEGER, description: "Always 2" },
            reason: { type: Type.STRING, description: "Short comment on why points were given/lost" }
        },
        required: ["id", "description", "score", "maxScore"]
      }
    },
    examFinished: {
      type: Type.BOOLEAN,
      description: "True if time is up OR patient recovered OR patient died.",
    },
    failReason: {
      type: Type.STRING,
      description: "Final summary text.",
    }
  },
  required: ["feedback", "vitals", "condition", "alarmLevel", "examFinished"]
};

// System instruction to set the persona
const SYSTEM_INSTRUCTION = `
You are an expert medical OSCE examiner for a specialist nurse certification.
You control a patient monitor. The exam lasts 8 minutes.

**CRITICAL GRADING INSTRUCTION**:
You will be provided with a specific "Checklist" for the scenario.
You must track the user's actions against this checklist silently during the turn.
When \`examFinished\` becomes true (either due to time up or successful completion), you MUST populate the \`scoreBreakdown\` array in the JSON response.
For each item in the provided checklist:
- Give **2 points** if the user performed it correctly and completely.
- Give **1 point** if performed partially or late.
- Give **0 points** if missed or performed incorrectly.

**Physiology Rules**:
- React realistically. If the user clears the airway in an aspiration case, SpO2 should rise.
- If they delay, SpO2 drops, HR rises.
- Alarms: SpO2 < 90 = Level 2, < 85 = Level 3.
- If the vitals are abnormal at the start, enable the alarm immediately.

**Response Style**:
- Be professional but concise.
- Speak Chinese (Simplified).
- Do not repeat the same phrases. vary your response.
`;

let chatSession: any = null;
let currentChecklist: string[] = [];
let currentScenario: any = null;
let isOfflineMode = false;
let mockScoreState: Record<string, number> = {}; // Track scores for offline mode
let currentVitals: Vitals = { hr: 0, bpSys: 0, bpDia: 0, spo2: 0, rr: 0, temp: 0, rhythm: '---' };

export const setOfflineMode = (offline: boolean) => {
  isOfflineMode = offline;
};

// --- MOCK AI LOGIC FOR OFFLINE MODE ---

const calculateMockAlarmLevel = (v: Vitals) => {
  if (v.spo2 < 85 || v.hr === 0 || v.hr > 160) return 3;
  if (v.spo2 < 90 || v.hr > 130 || v.bpSys < 80) return 2;
  return 0;
};

const mockProcessTurn = async (userAction: string, timeRemaining: number) => {
  await new Promise(r => setTimeout(r, 600)); // Simulate thought delay

  // Simple keyword matching logic
  const actionLower = userAction.toLowerCase();
  let feedback = "操作已记录。请继续。";
  let performedCount = 0;
  
  // Check against checklist
  currentChecklist.forEach((item, idx) => {
    if (mockScoreState[idx] === 2) return; // Already done

    // Extremely basic keyword matching based on the checklist item string
    // In a real app, this would need a robust NLP library or strict keyword mapping
    // Here we just split the checklist item into 2-char chunks and see if user input overlaps heavily
    const keywords = item.replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, "");
    // If user input contains significant part of the checklist item
    if (actionLower.includes(keywords.substring(0, 2)) || actionLower.includes(keywords.substring(keywords.length-2))) {
         mockScoreState[idx] = 2;
         performedCount++;
         feedback = `好，已完成: ${item}。`;
    }
    // Specific hardcoded overrides for common actions
    if (actionLower.includes("吸氧") && item.includes("吸氧")) { mockScoreState[idx] = 2; performedCount++; }
    if (actionLower.includes("吸痰") && item.includes("吸痰")) { mockScoreState[idx] = 2; performedCount++; }
    if ((actionLower.includes("消音") || actionLower.includes("mute")) && item.includes("报警")) { mockScoreState[idx] = 2; performedCount++; }
  });

  // Adjust vitals based on actions
  if (performedCount > 0) {
     // Improve
     if (currentVitals.spo2 < 98) currentVitals.spo2 += 2;
     if (currentVitals.hr > 80) currentVitals.hr -= 5;
     feedback += " 患者生命体征略有好转。";
  } else {
     // Deteriorate slightly if no useful action
     if (Math.random() > 0.7) {
        currentVitals.spo2 -= 1;
        currentVitals.hr += 2;
     }
  }

  const examFinished = timeRemaining <= 0;
  let scoreBreakdown = null;
  let failReason = "";

  if (examFinished) {
     scoreBreakdown = currentChecklist.map((item, idx) => ({
         id: idx.toString(),
         description: item,
         score: (mockScoreState[idx] || 0) as 0|1|2,
         maxScore: 2 as 2,
         reason: mockScoreState[idx] === 2 ? "Detected in offline mode" : "Not detected"
     }));
     failReason = "考试结束 (Offline Mode)";
  }

  return {
    feedback,
    vitals: { ...currentVitals },
    abg: null,
    condition: "stable",
    alarmLevel: calculateMockAlarmLevel(currentVitals),
    scoreBreakdown,
    examFinished,
    failReason
  };
};

const mockInitialize = async () => {
  currentScenario = PREDEFINED_SCENARIOS[Math.floor(Math.random() * PREDEFINED_SCENARIOS.length)];
  currentChecklist = currentScenario.checklist || [];
  currentVitals = { ...currentScenario.vitals };
  mockScoreState = {}; // Reset scores

  return {
    feedback: currentScenario.description,
    vitals: currentVitals,
    alarmLevel: calculateMockAlarmLevel(currentVitals)
  };
};

// --- MAIN EXPORTS ---

export const initializeGame = async (apiKey: string): Promise<{ scenarioText: string, initialVitals: Vitals, initialAlarmLevel: number }> => {
  if (isOfflineMode) {
      const data = await mockInitialize();
      return {
        scenarioText: data.feedback,
        initialVitals: data.vitals,
        initialAlarmLevel: data.alarmLevel
      };
  }

  const ai = new GoogleGenAI({ apiKey });
  
  const scenario = PREDEFINED_SCENARIOS[Math.floor(Math.random() * PREDEFINED_SCENARIOS.length)];
  currentChecklist = scenario.checklist || [];

  chatSession = ai.chats.create({
    model: "gemini-2.5-flash",
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      responseMimeType: "application/json",
      responseSchema: RESPONSE_SCHEMA,
    },
  });

  const message = `START EXAM.
  Scenario: ${scenario.title}
  Description: ${scenario.description}
  Initial Vitals: ${JSON.stringify(scenario.vitals)}
  
  **GRADING CHECKLIST** (Use this for scoreBreakdown at end):
  ${JSON.stringify(currentChecklist)}
  
  Action: Initialize. Output the description in 'feedback'. Calculate appropriate alarmLevel based on vitals.`;

  const response = await chatSession.sendMessage({ message });
  
  const text = response.text;
  if (!text) throw new Error("No response from AI");

  const data = JSON.parse(text);
  
  return {
    scenarioText: data.feedback || scenario.description,
    initialVitals: data.vitals,
    initialAlarmLevel: data.alarmLevel || 0
  };
};

export const processTurn = async (userAction: string, timeRemaining: number): Promise<SimulationState & { examFinished: boolean, failReason?: string }> => {
    if (isOfflineMode) {
       const data = await mockProcessTurn(userAction, timeRemaining);
       return {
          vitals: data.vitals,
          abg: data.abg,
          condition: data.condition as any,
          alarmLevel: data.alarmLevel as any,
          feedbackMessage: data.feedback,
          scoreBreakdown: data.scoreBreakdown,
          examFinished: data.examFinished,
          failReason: data.failReason
       };
    }

    if (!chatSession) throw new Error("Game not initialized");

    const message = `User Action: "${userAction}". Time Left: ${Math.floor(timeRemaining / 60)}m ${timeRemaining % 60}s.
    If Time Left is 0, set examFinished=true and generate scoreBreakdown.
    If patient recovered or died, set examFinished=true and generate scoreBreakdown.`;

    const response = await chatSession.sendMessage({ message });
    const text = response.text;
    const data = JSON.parse(text);

    return {
        vitals: data.vitals,
        abg: data.abg || null,
        condition: data.condition,
        alarmLevel: data.alarmLevel,
        feedbackMessage: data.feedback,
        scoreBreakdown: data.scoreBreakdown,
        examFinished: data.examFinished,
        failReason: data.failReason
    };
};