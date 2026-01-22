
import React, { useState, useEffect, useRef } from 'react';
import Camera from './components/Camera';
import { analyzeTrashImage, chatWithAI } from './services/geminiService';
import { AnalysisResult, AppStatus, ActiveTab, ChatMessage, Folder } from './types';

const DEFAULT_FOLDERS: Folder[] = [
  { id: 'all', name: '전체', color: 'bg-blue-600' },
];

const App: React.FC = () => {
  const [status, setStatus] = useState<AppStatus>('IDLE');
  const [activeTab, setActiveTab] = useState<ActiveTab>('HOME');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [currentResult, setCurrentResult] = useState<AnalysisResult | null>(null);
  const [history, setHistory] = useState<AnalysisResult[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [folders, setFolders] = useState<Folder[]>(DEFAULT_FOLDERS);
  const [selectedFolderId, setSelectedFolderId] = useState<string>('all');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [userDong, setUserDong] = useState<string>(localStorage.getItem('user_dong') || '부대동');
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const savedHistory = localStorage.getItem('trash_talk_history_v10');
    if (savedHistory) setHistory(JSON.parse(savedHistory));
    
    const savedMessages = localStorage.getItem('trash_chat_history');
    if (savedMessages) setMessages(JSON.parse(savedMessages));

    const savedFolders = localStorage.getItem('trash_folders_v10');
    if (savedFolders) setFolders(JSON.parse(savedFolders));
  }, []);

  useEffect(() => {
    localStorage.setItem('trash_talk_history_v10', JSON.stringify(history));
  }, [history]);

  useEffect(() => {
    localStorage.setItem('trash_chat_history', JSON.stringify(messages));
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    localStorage.setItem('trash_folders_v10', JSON.stringify(folders));
  }, [folders]);

  const reset = () => {
    setStatus('IDLE');
    setImagePreview(null);
    setCurrentResult(null);
    setErrorMsg(null);
    setIsChatLoading(false);
  };

  const deleteHistoryItem = (id: string, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent opening the report
    if (window.confirm("이 분석 기록을 삭제하시겠습니까?")) {
      setHistory(prev => prev.filter(item => item.id !== id));
    }
  };

  const ensureFolderExists = (categoryName: string): string => {
    const existing = folders.find(f => f.name === categoryName);
    if (existing) return existing.id;

    const newId = `folder_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
    const colorMap: { [key: string]: string } = {
      '음식물 쓰레기': 'bg-orange-500',
      '일반 쓰레기': 'bg-slate-500',
      '플라스틱': 'bg-blue-500',
      '종이/판지': 'bg-amber-500',
      '캔/고철': 'bg-zinc-400',
      '유리': 'bg-teal-400',
      '불연성 마대': 'bg-rose-500',
      '대형 폐기물': 'bg-indigo-600'
    };
    
    const newFolder: Folder = {
      id: newId,
      name: categoryName,
      color: colorMap[categoryName] || `bg-blue-400`
    };
    setFolders(prev => [...prev, newFolder]);
    return newId;
  };

  const handleCapture = async (base64: string) => {
    setImagePreview(`data:image/jpeg;base64,${base64}`);
    setStatus('ANALYZING');
    try {
      const data = await analyzeTrashImage(base64, userDong);
      const categoryName = data.analysis.auto_folder || '일반 쓰레기';
      const folderId = ensureFolderExists(categoryName);
      
      const resultWithFolder = { ...data, folderId };
      setCurrentResult(resultWithFolder);
      setHistory(prev => [resultWithFolder, ...prev]);
      setStatus('RESULT');
    } catch (err) {
      setErrorMsg("천안 스마트 배출 전문가 엔진 작동 중 오류가 발생했습니다.");
      setStatus('ERROR');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = (reader.result as string).split(',')[1];
        handleCapture(base64);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || isChatLoading) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: chatInput,
      timestamp: new Date().toLocaleTimeString()
    };
    setMessages(prev => [...prev, userMsg]);
    const currentInput = chatInput;
    setChatInput('');
    setIsChatLoading(true);

    try {
      const result = await chatWithAI(currentInput, messages, userDong);
      const aiMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: result.chatbot_comment || "분석을 완료했습니다.",
        timestamp: new Date().toLocaleTimeString()
      };
      setMessages(prev => [...prev, aiMsg]);

      const categoryName = result.analysis.auto_folder || '일반 쓰레기';
      const folderId = ensureFolderExists(categoryName);

      const chatRecord: AnalysisResult = {
        ...result,
        folderId: folderId,
        timestamp: new Date().toLocaleString('ko-KR')
      };
      setHistory(prev => [chatRecord, ...prev]);
    } catch (err) {
      setErrorMsg("채팅 엔진 응답 중 오류가 발생했습니다.");
    } finally {
      setIsChatLoading(false);
    }
  };

  const renderHome = () => {
    if (status === 'IDLE') {
      return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-24 px-4 pt-4">
          <header className="text-center space-y-2">
            <h2 className="text-3xl font-black text-slate-900 tracking-tighter">
              천안 <span className="text-blue-600">스마트 배출 전문가</span>
            </h2>
            <div className="flex items-center justify-center gap-2">
              <select 
                value={userDong} 
                onChange={(e) => { setUserDong(e.target.value); localStorage.setItem('user_dong', e.target.value); }}
                className="bg-blue-50 text-blue-700 font-black text-xs px-3 py-1.5 rounded-full border-none focus:ring-2 focus:ring-blue-500"
              >
                {['부대동', '신부동', '두정동', '성성동', '불당동', '쌍용동', '청당동'].map(dong => (
                  <option key={dong} value={dong}>{dong}</option>
                ))}
              </select>
              <span className="text-xs font-bold text-slate-400 tracking-tight">2026 천안시 배출 규정 적용</span>
            </div>
          </header>

          <div className="space-y-4">
            <button 
              onClick={() => setStatus('CAPTURING')}
              className="w-full bg-blue-600 h-64 rounded-[40px] flex flex-col items-center justify-center gap-4 text-white shadow-2xl shadow-blue-200 transition-transform active:scale-95 group overflow-hidden relative"
            >
              <div className="absolute inset-0 bg-gradient-to-br from-blue-400 to-transparent opacity-30 group-hover:scale-110 transition-transform" />
              <div className="z-10 bg-white/20 p-6 rounded-full">
                <svg className="w-16 h-16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /></svg>
              </div>
              <span className="z-10 text-2xl font-black tracking-tight">배출물 사진 스캔</span>
            </button>

            <label className="w-full h-20 bg-white border-2 border-dashed border-slate-200 rounded-[28px] flex items-center justify-center gap-3 cursor-pointer hover:border-blue-400 hover:bg-blue-50 transition-all active:scale-95">
              <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
              <svg className="w-6 h-6 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
              <span className="font-black text-slate-700">갤러리 사진 분석하기</span>
            </label>
          </div>

          <div className="bg-slate-900 rounded-[32px] p-6 text-white space-y-4 shadow-xl">
            <h4 className="font-black text-blue-400 flex items-center gap-2">
              <span className="w-1.5 h-4 bg-blue-600 inline-block" />
              오늘의 배출 브리핑
            </h4>
            <div className="space-y-3 opacity-90 text-sm">
              <p className="font-bold">현 위치: <span className="text-blue-300">천안시 {userDong}</span></p>
              <div className="p-4 bg-white/10 rounded-2xl text-xs leading-relaxed italic border border-white/5">
                천안시는 일몰 후부터 자정까지 배출을 권장합니다. 주간 수거가 이루어지므로 밤 시간을 놓치지 마세요.
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (status === 'ANALYZING') {
      return (
        <div className="flex flex-col items-center justify-center py-24 space-y-8 px-8">
          <div className="relative">
            <div className="w-24 h-24 border-8 border-blue-100 rounded-full" />
            <div className="absolute inset-0 w-24 h-24 border-8 border-blue-600 border-t-transparent rounded-full animate-spin" />
          </div>
          <div className="text-center space-y-2">
            <h3 className="text-2xl font-black text-slate-900">전문가 AI 분석 중</h3>
            <p className="text-slate-500 font-bold">2026 규정 및 부피 최적화를 계산 중입니다.</p>
          </div>
        </div>
      );
    }

    if (status === 'RESULT' && currentResult) {
      return (
        <div className="animate-in fade-in duration-500 pb-32 max-w-lg mx-auto" id="printable-report">
          <div className="bg-white p-8 space-y-8 shadow-2xl rounded-b-[40px] border-x border-b border-slate-100">
            <header className="flex justify-between items-start border-b-4 border-slate-900 pb-6 relative">
              <div className="absolute -top-4 -left-4 w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center text-white font-black text-[10px] transform -rotate-12 shadow-lg leading-tight text-center">천안시<br/>공식</div>
              <div>
                <p className="text-[10px] font-black text-blue-600 mb-1 tracking-widest uppercase">Cheonan Smart Trash Report</p>
                <h3 className="text-3xl font-black text-slate-900 tracking-tighter">{currentResult.print_data.title}</h3>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-bold text-slate-400">{currentResult.timestamp}</p>
                <p className="text-[10px] font-black text-slate-900 mt-1">{currentResult.stats_info.category_tag}</p>
              </div>
            </header>

            <div className="flex gap-4">
               {imagePreview && (
                  <img src={imagePreview} className="w-32 h-32 object-cover rounded-3xl border-4 border-slate-50 shadow-sm shrink-0" alt="Preview" />
               )}
               <div className="flex flex-col justify-center gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black bg-blue-100 text-blue-700 px-3 py-1 rounded-full uppercase tracking-tighter">추천 용량</span>
                    <span className="text-xl font-black text-slate-900">{currentResult.analysis.volume_recommendation}</span>
                  </div>
                  <p className="text-xs font-bold text-slate-500 italic">"{currentResult.analysis.main_item}" 분석 완료</p>
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className="text-lg">🌍</span>
                    <span className="text-[10px] font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded">탄소 저감: {currentResult.stats_info.carbon_reduction}</span>
                  </div>
               </div>
            </div>

            <div className={`p-5 rounded-[32px] border ${currentResult.routine_alert.is_today_routine ? 'bg-blue-600 text-white border-blue-700 shadow-lg' : 'bg-slate-50 border-slate-200 text-slate-700'}`}>
              <h4 className="font-black text-sm mb-2 flex items-center gap-2">
                {currentResult.routine_alert.is_today_routine ? '✨ 오늘의 배출 알림' : '💡 전문가의 조언'}
              </h4>
              <p className="text-sm font-bold leading-relaxed">
                {currentResult.routine_alert.message}
              </p>
            </div>

            <div className="bg-slate-50 p-6 rounded-[32px] border border-slate-100 relative overflow-hidden">
               <div className="flex justify-between items-center mb-4">
                  <h4 className="text-xl font-black text-slate-900">상세 배출 지침</h4>
                  <span className="text-[10px] font-black px-3 py-1 rounded-full text-white bg-slate-900 uppercase">
                     {currentResult.analysis.auto_folder}
                  </span>
               </div>
               <div className="p-4 bg-white rounded-2xl border border-slate-100 shadow-sm">
                  <p className="text-sm font-bold text-slate-700 leading-relaxed whitespace-pre-line">
                     {currentResult.analysis.disposal_method}
                  </p>
               </div>
            </div>

            <div className="p-6 bg-blue-50 rounded-[32px] border border-blue-100">
               <div className="flex items-center gap-3 mb-2">
                  <span className="text-2xl">🤖</span>
                  <h4 className="text-lg font-black text-blue-900 tracking-tight">배출 전문가의 격려</h4>
               </div>
               <p className="text-sm font-bold text-blue-700 leading-relaxed">
                  {currentResult.chatbot_comment}
               </p>
            </div>

            <div className="pt-6 border-t border-dashed border-slate-200 text-center">
              <p className="text-[10px] font-black text-slate-400 mb-4 italic">"{currentResult.print_data.summary_text}"</p>
              <div className="flex justify-center mb-4">
                 <div className="w-24 h-24 bg-slate-100 rounded-xl flex items-center justify-center border-2 border-slate-200 p-2">
                    <div className="w-full h-full bg-slate-200 rounded grid grid-cols-4 grid-rows-4 gap-1 opacity-40">
                       {[...Array(16)].map((_, i) => <div key={i} className="bg-slate-400 rounded-sm" />)}
                    </div>
                 </div>
              </div>
              <p className="text-[8px] font-black text-slate-300 tracking-widest uppercase">Official Cheonan Smart Report QR Verification</p>
            </div>
          </div>

          <div className="p-4 grid grid-cols-2 gap-3 print:hidden">
            <button onClick={() => window.print()} className="bg-white border-2 border-slate-900 p-5 rounded-2xl font-black text-sm hover:bg-slate-50 transition-colors">리포트 PDF 인쇄</button>
            <button onClick={reset} className="bg-blue-600 text-white p-5 rounded-2xl font-black text-sm shadow-lg shadow-blue-100 active:scale-95 transition-all">확인 완료</button>
          </div>
        </div>
      );
    }
  };

  const renderChat = () => (
    <div className="flex flex-col h-[calc(100vh-145px)] animate-in fade-in duration-500 bg-white">
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-6 px-10">
            <div className="w-24 h-24 bg-blue-50 rounded-[40px] flex items-center justify-center text-4xl animate-bounce">🤖</div>
            <div className="space-y-2">
              <h3 className="text-2xl font-black tracking-tight text-slate-900">천안 배출 상담 전문가</h3>
              <p className="text-slate-400 text-sm font-medium leading-relaxed">배출 규정, 봉투 가격, 루틴 등<br/>천안시 규정에 대해 무엇이든 물어보세요.</p>
            </div>
          </div>
        )}
        {messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] p-4 rounded-3xl text-sm font-bold shadow-sm ${
              msg.role === 'user' ? 'bg-blue-600 text-white rounded-tr-none' : 'bg-slate-100 text-slate-800 rounded-tl-none'
            }`}>
              {msg.content}
              <div className={`text-[8px] mt-2 opacity-50 ${msg.role === 'user' ? 'text-right' : 'text-left'}`}>
                {msg.timestamp}
              </div>
            </div>
          </div>
        ))}
        {isChatLoading && (
          <div className="flex justify-start">
            <div className="bg-slate-100 p-4 px-6 rounded-3xl rounded-tl-none flex items-center gap-2 shadow-sm">
              <div className="w-2 h-2 bg-blue-400 rounded-full animate-[bounce_0.6s_infinite_0ms]" />
              <div className="w-2 h-2 bg-blue-500 rounded-full animate-[bounce_0.6s_infinite_150ms]" />
              <div className="w-2 h-2 bg-blue-600 rounded-full animate-[bounce_0.6s_infinite_300ms]" />
              <span className="text-[10px] font-black text-slate-400 ml-1">전문가가 검토 중...</span>
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      <div className="px-4 pb-4 pt-2 border-t border-slate-50">
        <form onSubmit={handleChatSubmit} className="bg-slate-100 rounded-[24px] p-2 flex gap-2 shadow-inner">
          <input 
            type="text" 
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            disabled={isChatLoading}
            placeholder={isChatLoading ? "답변 준비 중..." : "궁금한 것을 입력하세요..."}
            className="flex-1 bg-transparent border-none px-4 font-bold text-sm focus:ring-0 placeholder:text-slate-400"
          />
          <button type="submit" disabled={isChatLoading} className="bg-blue-600 text-white p-3 rounded-2xl shadow-lg transition-all active:scale-90 flex items-center justify-center disabled:opacity-50">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" /></svg>
          </button>
        </form>
      </div>
    </div>
  );

  const renderHistory = () => {
    const filteredHistory = selectedFolderId === 'all' 
      ? history 
      : history.filter(item => item.folderId === selectedFolderId);

    return (
      <div className="p-4 space-y-6 pb-24 animate-in fade-in duration-500">
        <div className="flex justify-between items-center">
          <h3 className="text-2xl font-black tracking-tight">스마트 보관소</h3>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
          {folders.map(f => (
            <button 
              key={f.id} 
              onClick={() => setSelectedFolderId(f.id)}
              className={`flex-shrink-0 px-4 py-2.5 rounded-2xl text-xs font-black border-2 transition-all ${
                selectedFolderId === f.id ? 'bg-blue-600 border-blue-600 text-white shadow-lg' : 'bg-white border-slate-100 text-slate-400'
              }`}
            >
              {f.name}
              {f.id !== 'all' && <span className="ml-2 opacity-60">{history.filter(h => h.folderId === f.id).length}</span>}
            </button>
          ))}
        </div>

        {filteredHistory.length === 0 ? (
          <div className="py-24 text-center space-y-4">
            <div className="text-6xl grayscale opacity-20">📂</div>
            <p className="text-slate-300 font-black">분석 기록이 없습니다.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredHistory.map((item) => (
              <div 
                key={item.id} 
                onClick={() => { setCurrentResult(item); setStatus('RESULT'); setActiveTab('HOME'); }}
                className="bg-white p-5 rounded-[28px] border border-slate-100 shadow-sm group hover:border-blue-500 transition-all relative cursor-pointer"
              >
                <button 
                  onClick={(e) => deleteHistoryItem(item.id, e)}
                  className="absolute top-4 right-4 text-slate-300 hover:text-rose-500 transition-colors z-10 p-2"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                </button>
                <div className="flex justify-between items-start mb-3 pr-10">
                  <div className="flex items-center gap-3">
                    <span className={`w-10 h-10 rounded-2xl flex items-center justify-center text-lg ${item.mode === 'chat' ? 'bg-amber-100 text-amber-600' : 'bg-blue-100 text-blue-600'}`}>
                      {item.mode === 'chat' ? '💬' : '📋'}
                    </span>
                    <div>
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">{item.timestamp}</p>
                      <h4 className="font-black text-slate-900 truncate max-w-[160px]">
                        {item.analysis.main_item}
                      </h4>
                    </div>
                  </div>
                  <span className={`text-[8px] font-black px-2 py-1 rounded text-white uppercase ${folders.find(f => f.id === item.folderId)?.color || 'bg-slate-400'}`}>
                    {folders.find(f => f.id === item.folderId)?.name || '미분류'}
                  </span>
                </div>
                
                <p className="text-xs text-slate-500 font-bold line-clamp-2 leading-relaxed bg-slate-50 p-3 rounded-xl">
                  {item.routine_alert.message}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderMyPage = () => (
    <div className="p-4 space-y-8 pb-24 animate-in fade-in duration-500">
      <h3 className="text-2xl font-black tracking-tight text-slate-900">설정 및 정보</h3>
      
      <div className="bg-slate-900 rounded-[32px] p-8 text-white relative overflow-hidden shadow-2xl">
        <div className="absolute top-[-20px] right-[-20px] w-48 h-48 bg-blue-600 rounded-full blur-[80px] opacity-30" />
        <div className="flex items-center gap-5 mb-8 relative z-10">
          <div className="w-20 h-20 bg-gradient-to-br from-blue-400 to-blue-700 rounded-3xl flex items-center justify-center text-4xl font-black shadow-xl">C</div>
          <div>
            <p className="text-blue-400 text-[10px] font-black uppercase tracking-widest mb-1">Cheonan Smart Citizen</p>
            <h4 className="text-3xl font-black">배출 전문가</h4>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 relative z-10">
          <div className="bg-white/5 backdrop-blur-md p-5 rounded-3xl border border-white/10 text-center">
            <p className="text-[10px] opacity-60 font-black mb-1 uppercase">총 분석 횟수</p>
            <p className="text-2xl font-black">{history.length}</p>
          </div>
          <div className="bg-white/5 backdrop-blur-md p-5 rounded-3xl border border-white/10 text-center">
            <p className="text-[10px] opacity-60 font-black mb-1 uppercase">활동 지역</p>
            <p className="text-lg font-black text-blue-400 truncate">{userDong}</p>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <h4 className="text-lg font-black px-1 flex items-center gap-2">
           <span className="w-1.5 h-4 bg-blue-600 inline-block rounded-full" />
           배출 가이드 및 서비스
        </h4>
        <div className="grid grid-cols-1 gap-3">
          <a 
            href="https://www.cheonan.go.kr/kor/sub06_13_06.do" 
            target="_blank" 
            rel="noopener noreferrer"
            className="w-full p-6 bg-white border border-slate-100 rounded-[28px] font-black text-slate-700 text-left flex justify-between items-center hover:border-blue-500 hover:bg-blue-50 transition-all shadow-sm group"
          >
            <div className="flex items-center gap-4">
               <span className="text-2xl group-hover:scale-110 transition-transform">📖</span>
               <div className="flex flex-col">
                  <span className="text-sm">종량제 봉투 & 배출 안내</span>
                  <span className="text-[10px] text-slate-400 font-bold">천안시 공식 규정 확인하기</span>
               </div>
            </div>
            <svg className="w-5 h-5 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
          </a>

          <a 
            href="https://www.cheonan.go.kr/waste.do" 
            target="_blank" 
            rel="noopener noreferrer"
            className="w-full p-6 bg-white border border-slate-100 rounded-[28px] font-black text-slate-700 text-left flex justify-between items-center hover:border-emerald-500 hover:bg-emerald-50 transition-all shadow-sm group"
          >
            <div className="flex items-center gap-4">
               <span className="text-2xl group-hover:scale-110 transition-transform">🚛</span>
               <div className="flex flex-col">
                  <span className="text-sm">대형 쓰레기 신고</span>
                  <span className="text-[10px] text-slate-400 font-bold">인터넷 배출 신고 서비스</span>
               </div>
            </div>
            <svg className="w-5 h-5 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
          </a>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-slate-100 py-4 px-6 flex items-center justify-between print:hidden">
        <div className="flex items-center gap-2">
          <div className="bg-blue-600 p-2 rounded-2xl shadow-lg shadow-blue-100">
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
          </div>
          <h1 className="text-xl font-black text-slate-900 tracking-tighter uppercase">Cheonan Smart AI</h1>
        </div>
        {status !== 'IDLE' && <button onClick={reset} className="text-[10px] font-black text-blue-600 px-3 py-2 bg-blue-50 rounded-xl uppercase tracking-widest">Reset</button>}
      </header>

      <main className="flex-1 max-w-xl mx-auto w-full overflow-hidden">
        {status === 'CAPTURING' ? (
          <Camera onCapture={handleCapture} onCancel={() => setStatus('IDLE')} />
        ) : (
          <div className="h-full overflow-y-auto">
            {activeTab === 'HOME' && renderHome()}
            {activeTab === 'CHAT' && renderChat()}
            {activeTab === 'HISTORY' && renderHistory()}
            {activeTab === 'MYPAGE' && renderMyPage()}
          </div>
        )}
      </main>

      {(status === 'IDLE' || status === 'RESULT' || errorMsg) && (
        <nav className="fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-xl border-t border-slate-100 py-4 px-6 flex justify-around items-center z-40 print:hidden shadow-[0_-15px_40px_-20px_rgba(0,0,0,0.1)] rounded-t-[40px]">
          {[
            { id: 'HOME', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6', label: '분석' },
            { id: 'CHAT', icon: 'M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z', label: '상담' },
            { id: 'HISTORY', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2', label: '기록' },
            { id: 'MYPAGE', icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z', label: '설정' }
          ].map(tab => (
            <button key={tab.id} onClick={() => { setActiveTab(tab.id as ActiveTab); setStatus('IDLE'); }} className={`flex flex-col items-center gap-1.5 transition-all ${activeTab === tab.id ? 'text-blue-600 scale-110' : 'text-slate-300'}`}>
              <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={tab.icon} /></svg>
              <span className="text-[10px] font-black uppercase tracking-tighter">{tab.label}</span>
            </button>
          ))}
        </nav>
      )}

      {errorMsg && (
        <div className="fixed inset-0 bg-white/95 backdrop-blur-md z-[60] flex flex-col items-center justify-center p-10 text-center space-y-8 animate-in fade-in duration-300">
          <div className="w-24 h-24 bg-red-100 rounded-full flex items-center justify-center text-red-500 shadow-xl shadow-red-100">
             <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
          </div>
          <div className="space-y-2">
            <h3 className="text-3xl font-black text-slate-900">분석 중단됨</h3>
            <p className="text-slate-500 font-bold leading-relaxed">{errorMsg}</p>
          </div>
          <button onClick={reset} className="w-full max-w-xs bg-slate-900 text-white p-6 rounded-[28px] font-black text-lg shadow-2xl active:scale-95 transition-all">다시 시도하기</button>
        </div>
      )}
    </div>
  );
};

export default App;
