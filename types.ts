
export interface AnalysisResult {
  report_id: string;
  analysis: {
    main_item: string;
    auto_folder: string;
    confidence: number;
    disposal_method: string;
    volume_recommendation: string;
  };
  routine_alert: {
    is_today_routine: boolean;
    message: string;
  };
  print_data: {
    title: string;
    qr_link: string;
    summary_text: string;
  };
  stats_info: {
    carbon_reduction: string;
    category_tag: string;
  };
  chatbot_comment: string;
  
  // 앱 내부 상태 관리를 위한 필드
  id: string; 
  timestamp: string;
  mode: 'analysis' | 'chat';
  folderId?: string;
}

export interface Folder {
  id: string;
  name: string;
  color: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export type AppStatus = 'IDLE' | 'CAPTURING' | 'ANALYZING' | 'RESULT' | 'ERROR';
export type ActiveTab = 'HOME' | 'CHAT' | 'HISTORY' | 'MYPAGE';
