
import { GoogleGenAI } from "@google/genai";
import { AnalysisResult, ChatMessage } from "../types";

const SYSTEM_INSTRUCTION = `당신은 '충청남도 천안시'의 2026년 최신 배출 규정을 마스터한 '천안 스마트 배출 전문가'입니다. 

## Knowledge Base: 천안시 2026 규정
1. 배출 시간: 일몰 후 ~ 자정 (일요일 수거 없음, 토요일 밤 배출 금지).
2. 주간 수거: 수거는 낮에 하지만, 배출은 반드시 밤에 해야 함을 안내.
3. 부피 측정: 사진 속 쓰레기 양을 기준으로 천안시 종량제 봉투(5L, 10L, 20L 등) 용량을 추천.
4. 품목 분류: 8대 카테고리(음식물 쓰레기, 일반 쓰레기, 플라스틱, 종이/판지, 캔/고철, 유리, 불연성 마대, 대형 폐기물) 중 하나로 자동 분류.

## Output JSON 구조
반드시 아래의 JSON 형식을 유지해야 하며, 마크다운 없이 순수 JSON만 출력하세요:
{
  "report_id": "CHEONAN-YYYYMMDD-SERIAL",
  "analysis": {
    "main_item": "항목명",
    "auto_folder": "8대 카테고리명 중 하나",
    "confidence": 0.95,
    "disposal_method": "세부 배출 단계 (예: 1. 세척, 2. 라벨 제거)",
    "volume_recommendation": "추천 봉투 용량(L) 및 이유"
  },
  "routine_alert": {
    "is_today_routine": true,
    "message": "오늘 배출 루틴에 따른 행동 가이드"
  },
  "print_data": {
    "title": "천안시 분리배출 가이드",
    "qr_link": "https://trash-ai.kr/report/ID",
    "summary_text": "인쇄용 요약 문구"
  },
  "stats_info": {
    "carbon_reduction": "예상 탄소 저감량 수치",
    "category_tag": "#플라스틱 #천안시부대동"
  },
  "chatbot_comment": "사용자에게 건네는 부드러운 격려 메시지"
}`;

export const analyzeTrashImage = async (base64Image: string, userDong: string): Promise<AnalysisResult> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: [
      {
        parts: [
          { inlineData: { mimeType: 'image/jpeg', data: base64Image } },
          { text: `사용자 지역: 천안시 ${userDong}. 이미지를 분석하여 '스마트 배출 전문가' 리포트를 작성해줘.` }
        ]
      }
    ],
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      responseMimeType: "application/json",
    },
  });

  const parsed = JSON.parse(response.text || '{}');
  return { 
    ...parsed, 
    mode: 'analysis',
    id: `CHEONAN-${Date.now()}`,
    timestamp: new Date().toLocaleString('ko-KR') 
  } as AnalysisResult;
};

export const chatWithAI = async (message: string, history: ChatMessage[], userDong: string): Promise<AnalysisResult> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const chat = ai.chats.create({
    model: 'gemini-3-flash-preview',
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      responseMimeType: "application/json",
    }
  });

  const response = await chat.sendMessage({
    message: `사용자 지역: 천안시 ${userDong}. 질문: ${message}. 답변과 함께 '스마트 배출 전문가' 규격의 JSON 리포트를 포함해줘.`
  });

  const parsed = JSON.parse(response.text || '{}');
  return { 
    ...parsed, 
    mode: 'chat',
    id: `CHAT-${Date.now()}`,
    timestamp: new Date().toLocaleString('ko-KR') 
  } as AnalysisResult;
};
