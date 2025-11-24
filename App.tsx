import React, { useState, useEffect, useRef } from 'react';
import Monitor from './components/Monitor';
import ScenarioModal from './components/ScenarioModal';
import { GameStatus, Vitals, ChatMessage, SimulationState, ScoreItem } from './types';
import { initializeGame, processTurn, setOfflineMode } from './services/geminiService';
import { audioService } from './services/audioService';
import { Mic, MicOff, Send, Volume2, VolumeX, Clock, FileText, CheckCircle2, XCircle, AlertCircle, Eye, RefreshCw } from 'lucide-react';

const INITIAL_VITALS: Vitals = {
  hr: 0, bpSys: 0, bpDia: 0, spo2: 0, rr: 0, temp: 0, rhythm: '---'
};

const OPERATION_TIME_SECONDS = 360; // 6 minutes

const App: React.FC = () => {
  const [status, setStatus] = useState<GameStatus>(GameStatus.LANDING);
  const [apiKey, setApiKey] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string>(""); // UI Error state
  const [isOffline, setIsOffline] = useState(false);
  
  const [scenarioText, setScenarioText] = useState<string>("");
  const [vitals, setVitals] = useState<Vitals>(INITIAL_VITALS);
  const [initialAlarmLevel, setInitialAlarmLevel] = useState<number>(0);
  const [abg, setAbg] = useState<SimulationState['abg']>(null);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [timeLeft, setTimeLeft] = useState(OPERATION_TIME_SECONDS);
  const [alarmLevel, setAlarmLevel] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  
  // Results
  const [finalFeedback, setFinalFeedback] = useState("");
  const [scoreBreakdown, setScoreBreakdown] = useState<ScoreItem[]>([]);
  const [showReport, setShowReport] = useState(false);

  const chatEndRef = useRef<HTMLDivElement>(null);

  // Apply offline mode whenever it changes
  useEffect(() => {
    setOfflineMode(isOffline);
  }, [isOffline]);

  const handlePlayOffline = () => {
    setIsOffline(true);
    // Fake key to bypass UI check, service ignores it if isOffline is true
    setApiKey("offline"); 
  };

  const handleGenerateScenario = async () => {
    if (!apiKey) return;
    setLoading(true);
    setErrorMsg("");
    setScenarioText("");
    try {
        const { scenarioText, initialVitals, initialAlarmLevel } = await initializeGame(apiKey);
        setScenarioText(scenarioText);
        setVitals(initialVitals);
        setInitialAlarmLevel(initialAlarmLevel);
        setStatus(GameStatus.READING);
    } catch (e: any) {
        console.error(e);
        let msg = "Failed to start simulation.";
        if (e.message?.includes('429')) {
          msg = "API Quota Exceeded (429). Please use Offline Mode.";
        } else if (e.message?.includes('403') || e.message?.includes('400')) {
          msg = "Invalid API Key.";
        }
        setErrorMsg(msg);
        // Stay on landing to fix
        setStatus(GameStatus.LANDING); 
    } finally {
        setLoading(false);
    }
  };

  const handleStartGame = () => {
      audioService.init();
      setStatus(GameStatus.PLAYING);
      setTimeLeft(OPERATION_TIME_SECONDS);
      setChatHistory([{
          id: 'init',
          sender: 'system',
          text: scenarioText,
          timestamp: new Date()
      }]);
      setAbg(null);
      setAlarmLevel(initialAlarmLevel);
      setFinalFeedback("");
      setScoreBreakdown([]);
      setShowReport(false);
  };

  // Timer
  useEffect(() => {
    if (status !== GameStatus.PLAYING) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) { 
          handleSendAction(undefined, true); 
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [status]);

  // Audio & Scroll
  useEffect(() => audioService.setAlarmLevel(alarmLevel), [alarmLevel]);
  useEffect(() => audioService.setMute(isMuted), [isMuted]);
  
  useEffect(() => {
      if (status === GameStatus.PLAYING) {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }
  }, [chatHistory, status]);

  const handleGameOver = (breakdown: ScoreItem[], reason: string) => {
      setScoreBreakdown(breakdown || []);
      setFinalFeedback(reason);
      setStatus(GameStatus.FINISHED);
      setShowReport(true);
      audioService.setAlarmLevel(0);
  };

  const handleSendAction = async (e?: React.FormEvent, forceEnd: boolean = false, overrideText?: string) => {
    if (e) e.preventDefault();
    const action = overrideText || (forceEnd ? "TIME EXPIRED" : inputText);
    if (!action.trim() && !forceEnd) return;
    if (status !== GameStatus.PLAYING && !forceEnd) return;

    if (action.includes("消音") || action.toLowerCase().includes("mute")) {
      setIsMuted(true);
    }

    setInputText("");
    
    if (!forceEnd) {
        setChatHistory(prev => [...prev, {
            id: Date.now().toString(),
            sender: 'user',
            text: action,
            timestamp: new Date()
        }]);
    }

    try {
        const result = await processTurn(action, forceEnd ? 0 : timeLeft);
        
        setVitals(result.vitals);
        setAbg(result.abg);
        setAlarmLevel(result.alarmLevel);
        
        setChatHistory(prev => [...prev, {
            id: Date.now() + 'sys',
            sender: 'system',
            text: result.feedbackMessage,
            timestamp: new Date()
        }]);

        if (result.examFinished) {
            handleGameOver(result.scoreBreakdown || [], result.failReason || "Simulation Ended");
        }

    } catch (err: any) {
        console.error(err);
        // If error occurs mid-game (e.g., quota runs out), fallback message
        setChatHistory(prev => [...prev, {
            id: Date.now() + 'err',
            sender: 'system',
            text: "System Connection Error. Attempting to save progress...",
            timestamp: new Date()
        }]);
    }
  };

  const handleMuteToggle = () => {
    const newState = !isMuted;
    setIsMuted(newState);
    if (newState && alarmLevel > 0 && status === GameStatus.PLAYING) {
      handleSendAction(undefined, false, "消音 (Mute Alarm)");
    }
  };

  const formatTime = (seconds: number) => {
      const m = Math.floor(seconds / 60);
      const s = seconds % 60;
      return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const calculateTotalScore = () => {
      if (!scoreBreakdown.length) return 0;
      return scoreBreakdown.reduce((acc, item) => acc + item.score, 0);
  };
  
  const calculateMaxScore = () => {
      if (!scoreBreakdown.length) return 0;
      return scoreBreakdown.reduce((acc, item) => acc + item.maxScore, 0);
  };

  return (
    <div className="flex flex-col h-screen w-full bg-gray-900 overflow-hidden text-gray-100">
      {(status === GameStatus.LANDING || status === GameStatus.READING) && (
        <ScenarioModal 
            status={status}
            hasKey={!!apiKey} 
            onSetKey={setApiKey} 
            onGenerate={handleGenerateScenario}
            onStart={handleStartGame}
            scenarioText={scenarioText}
            loading={loading}
            errorMsg={errorMsg}
            onPlayOffline={handlePlayOffline}
        />
      )}

      {/* Result Modal */}
      {status === GameStatus.FINISHED && showReport && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in">
              <div className="bg-gray-800 border border-gray-600 rounded-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
                  <div className="p-6 border-b border-gray-700 bg-gray-900">
                      <h2 className="text-2xl font-bold text-white flex justify-between items-center">
                          <span>Exam Report</span>
                          <span className={`px-4 py-1 rounded text-lg ${calculateTotalScore() / calculateMaxScore() >= 0.6 ? 'bg-green-600' : 'bg-red-600'}`}>
                             {calculateTotalScore() / calculateMaxScore() >= 0.6 ? 'PASS' : 'FAIL'}
                          </span>
                      </h2>
                      <p className="text-gray-400 mt-1">{finalFeedback}</p>
                  </div>
                  
                  <div className="flex-1 overflow-y-auto p-6">
                      <div className="grid gap-4">
                          {scoreBreakdown.map((item, idx) => (
                              <div key={idx} className="flex items-start gap-4 p-4 bg-gray-700/30 rounded border border-gray-700/50">
                                  <div className="mt-1">
                                      {item.score === 2 ? <CheckCircle2 className="text-green-500" /> : 
                                       item.score === 1 ? <AlertCircle className="text-yellow-500" /> : 
                                       <XCircle className="text-red-500" />}
                                  </div>
                                  <div className="flex-1">
                                      <h4 className="font-bold text-lg text-gray-200">{item.description}</h4>
                                      {item.reason && <p className="text-sm text-gray-400 mt-1">{item.reason}</p>}
                                  </div>
                                  <div className="text-right">
                                      <span className={`text-xl font-mono font-bold ${
                                          item.score === 2 ? 'text-green-400' : item.score === 1 ? 'text-yellow-400' : 'text-red-400'
                                      }`}>
                                          {item.score}/{item.maxScore}
                                      </span>
                                  </div>
                              </div>
                          ))}
                      </div>
                  </div>

                  <div className="p-6 bg-gray-900 border-t border-gray-700 flex justify-between items-center gap-4">
                      <div className="text-xl font-bold hidden sm:block">
                          Total: <span className="text-blue-400">{calculateTotalScore()} / {calculateMaxScore()}</span>
                      </div>
                      <div className="flex gap-4 w-full sm:w-auto">
                        <button 
                            onClick={() => setShowReport(false)}
                            className="flex-1 sm:flex-none bg-gray-700 hover:bg-gray-600 text-white px-6 py-3 rounded-lg font-bold transition flex items-center justify-center gap-2"
                        >
                            <Eye size={20} /> Review Log
                        </button>
                        <button 
                            onClick={() => setStatus(GameStatus.LANDING)}
                            className="flex-1 sm:flex-none bg-blue-600 hover:bg-blue-700 text-white px-8 py-3 rounded-lg font-bold transition flex items-center justify-center gap-2"
                        >
                            <RefreshCw size={20} /> New Exam
                        </button>
                      </div>
                  </div>
              </div>
          </div>
      )}

      {/* Main Grid */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-0 lg:gap-2 lg:p-2 h-full overflow-hidden">
        
        {/* Left Column: Monitor */}
        <div className="lg:col-span-2 h-[45vh] lg:h-full relative shrink-0">
            <Monitor vitals={vitals} abg={abg} alarmLevel={alarmLevel} />
            
            {/* Timer Overlay */}
            <div className="absolute top-4 right-4 bg-gray-900/90 rounded px-4 py-2 flex items-center gap-2 border border-gray-600 shadow-lg z-10">
                <Clock size={18} className={timeLeft < 60 && status === GameStatus.PLAYING ? "text-red-500 animate-pulse" : "text-white"} />
                <span className={`font-mono text-2xl font-bold ${timeLeft < 60 && status === GameStatus.PLAYING ? "text-red-500" : "text-white"}`}>
                    {formatTime(timeLeft)}
                </span>
            </div>
        </div>

        {/* Right Column: Interaction */}
        <div className="lg:col-span-1 bg-gray-800 lg:rounded-lg border-t lg:border border-gray-700 flex flex-col h-[55vh] lg:h-full overflow-hidden">
            
            {/* Header */}
            <div className={`p-3 border-b border-gray-700 flex justify-between items-center shrink-0 transition-colors duration-500 ${alarmLevel > 0 && !isMuted ? 'bg-red-900/50' : 'bg-gray-750'}`}>
                <div className="flex items-center gap-2">
                    <FileText size={18} className="text-blue-400" />
                    <span className="font-bold text-gray-200">
                        {status === GameStatus.FINISHED ? "Case Review" : "Simulation Log"}
                    </span>
                    {isOffline && <span className="bg-gray-700 text-xs px-2 py-0.5 rounded text-gray-400">OFFLINE</span>}
                </div>
                <button 
                    onClick={handleMuteToggle}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border font-bold transition-all shadow-md
                        ${isMuted 
                           ? 'bg-gray-700 border-gray-600 text-gray-400' 
                           : alarmLevel > 0 
                             ? 'bg-yellow-500 border-yellow-400 text-black animate-pulse hover:bg-yellow-400' 
                             : 'bg-gray-700 border-gray-600 text-green-400 hover:bg-gray-600'}`}
                    title={isMuted ? "Unmute Alarm" : "Silence Alarm"}
                >
                    {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
                    <span className="text-xs uppercase">{isMuted ? "Muted" : "Sound On"}</span>
                </button>
            </div>

            {/* Chat Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-hide bg-gray-900/50">
                {chatHistory.map((msg) => (
                    <div 
                        key={msg.id} 
                        className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
                    >
                        <div className={`max-w-[90%] rounded-lg p-3 text-sm leading-relaxed shadow-md 
                            ${msg.sender === 'user' 
                                ? 'bg-blue-600 text-white rounded-tr-none' 
                                : 'bg-gray-700 text-gray-200 rounded-tl-none border-l-4 border-yellow-500'}`}
                        >
                            {msg.text}
                        </div>
                    </div>
                ))}
                <div ref={chatEndRef} />
            </div>

            {/* Input Area or Review Controls */}
            {status === GameStatus.FINISHED ? (
                <div className="p-4 bg-gray-800 border-t border-gray-700 shrink-0 pb-safe flex gap-4">
                     <button
                        onClick={() => setShowReport(true)}
                        className="flex-1 bg-gray-700 hover:bg-gray-600 text-white py-3 rounded-lg font-bold flex items-center justify-center gap-2 transition"
                     >
                        <FileText size={18} /> View Score
                     </button>
                     <button
                        onClick={() => setStatus(GameStatus.LANDING)}
                        className="flex-1 bg-blue-600 hover:bg-blue-500 text-white py-3 rounded-lg font-bold flex items-center justify-center gap-2 transition"
                     >
                        <RefreshCw size={18} /> New Exam
                     </button>
                </div>
            ) : (
                <form onSubmit={(e) => handleSendAction(e)} className="p-3 bg-gray-800 border-t border-gray-700 shrink-0 pb-safe">
                    <div className="relative">
                        <input 
                            type="text" 
                            value={inputText}
                            onChange={(e) => setInputText(e.target.value)}
                            placeholder={status === GameStatus.PLAYING ? "Enter action (e.g., 'Check Vitals')..." : "..."}
                            disabled={status !== GameStatus.PLAYING}
                            className="w-full bg-gray-900 text-white rounded-lg pl-4 pr-12 py-3 focus:ring-2 focus:ring-blue-500 outline-none border border-gray-700 disabled:opacity-50 transition-all"
                            autoFocus
                        />
                        <button 
                            type="submit" 
                            disabled={status !== GameStatus.PLAYING || !inputText.trim()}
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-blue-600 hover:bg-blue-500 rounded-md text-white transition disabled:opacity-0"
                        >
                            <Send size={18} />
                        </button>
                    </div>
                </form>
            )}
        </div>
      </div>
    </div>
  );
};

export default App;