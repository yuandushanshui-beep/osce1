import React from 'react';
import { GameStatus } from '../types';
import { RefreshCw, Play, FileText, Loader2, AlertTriangle, WifiOff } from 'lucide-react';

interface Props {
  status: GameStatus;
  scenarioText: string;
  onGenerate: () => void;
  onStart: () => void;
  loading: boolean;
  hasKey: boolean;
  onSetKey: (key: string) => void;
  onPlayOffline: () => void;
  errorMsg?: string;
}

const ScenarioModal: React.FC<Props> = ({ 
  status, 
  scenarioText, 
  onGenerate, 
  onStart, 
  loading, 
  hasKey, 
  onSetKey,
  onPlayOffline,
  errorMsg
}) => {
  const [keyInput, setKeyInput] = React.useState('');

  const handleKeySubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if(keyInput.trim()) onSetKey(keyInput.trim());
  }

  const renderContent = () => {
    // 1. Enter API Key or Offline
    if (!hasKey) {
      return (
        <div className="space-y-6">
           <form onSubmit={handleKeySubmit} className="space-y-4 border-b border-gray-700 pb-6">
             <label className="block text-sm font-medium text-gray-400">Enter Gemini API Key (Optional)</label>
             <input 
                type="password" 
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                className="w-full bg-gray-900 border border-gray-700 rounded p-3 text-white focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="AIza... (Leave empty for Offline Mode)"
             />
             <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded transition">
                 Initialize AI System
             </button>
           </form>
           
           <div className="text-center">
              <div className="text-gray-500 text-sm mb-3">- OR -</div>
              <button 
                onClick={onPlayOffline}
                className="w-full bg-gray-700 hover:bg-gray-600 text-white font-bold py-3 rounded transition flex items-center justify-center gap-2"
              >
                 <WifiOff size={18} />
                 Play in Offline Mode (No Quota Limit)
              </button>
              <p className="text-xs text-gray-500 mt-2">Offline mode uses keyword matching instead of AI.</p>
           </div>
        </div>
      );
    }

    // 2. Loading State
    if (loading) {
      return (
        <div className="flex flex-col items-center py-12">
           <Loader2 className="w-12 h-12 text-blue-500 animate-spin mb-4" />
           <p className="text-blue-400 animate-pulse text-lg">Generating Patient Scenario...</p>
           <p className="text-gray-500 text-sm mt-2">Consulting Medical Examiner...</p>
        </div>
      );
    }

    // 3. Scenario Preview (Reading Phase)
    if (status === GameStatus.READING && scenarioText) {
      return (
        <div className="space-y-6">
          <div className="bg-gray-900 border border-gray-700 p-6 rounded-lg shadow-inner max-h-[60vh] overflow-y-auto">
             <h3 className="text-xl font-bold text-gray-200 mb-3 flex items-center gap-2">
               <FileText className="text-yellow-500" /> 
               Case Description
             </h3>
             <p className="text-gray-300 leading-relaxed text-lg whitespace-pre-wrap">
               {scenarioText}
             </p>
          </div>
          
          <div className="flex flex-col sm:flex-row gap-4 pt-2">
             <button 
                onClick={onGenerate}
                className="flex-1 flex items-center justify-center gap-2 bg-gray-700 hover:bg-gray-600 text-white py-3 rounded-lg transition border border-gray-600"
             >
                <RefreshCw size={20} />
                Change Question
             </button>
             <button 
                onClick={onStart}
                className="flex-[2] flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white font-bold py-3 rounded-lg text-lg shadow-lg hover:shadow-green-500/20 transition"
             >
                <Play size={24} fill="currentColor" />
                Start Operation (6:00)
             </button>
          </div>
        </div>
      );
    }

    // 4. Start Screen (Landing Phase - Key Set)
    return (
       <div className="flex flex-col items-center space-y-6 py-4">
          {errorMsg && (
            <div className="w-full bg-red-900/40 border border-red-700/50 p-4 rounded-lg flex items-start gap-3">
              <AlertTriangle className="text-red-400 shrink-0 mt-0.5" />
              <div className="text-sm text-red-200">
                <p className="font-bold">Connection Error</p>
                <p>{errorMsg}</p>
                <button onClick={onPlayOffline} className="underline mt-1 font-bold hover:text-white">Switch to Offline Mode</button>
              </div>
            </div>
          )}

          <div className="bg-gray-700/50 p-6 rounded-lg w-full">
            <h3 className="text-lg font-semibold text-white mb-2">Exam Rules</h3>
            <ul className="list-disc pl-5 space-y-2 text-gray-300">
              <li><strong>Scenario:</strong> Random acute care case.</li>
              <li><strong>Time:</strong> Read prompt, then 6 minutes to treat.</li>
              <li><strong>Scoring:</strong> Correct interventions improve vitals and score.</li>
              <li><strong>Alarms:</strong> Audio is enabled.</li>
            </ul>
          </div>
          
          <button 
              onClick={onGenerate}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-xl text-xl shadow-xl transition transform hover:scale-[1.02]"
          >
              Get Examination Question
          </button>
          
          <button 
             onClick={() => onSetKey("")}
             className="text-xs text-gray-500 hover:text-gray-300 underline"
          >
             Reset API Key
          </button>
       </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm p-4">
      <div className="bg-gray-800 border border-gray-600 p-6 md:p-8 rounded-xl max-w-2xl w-full shadow-2xl relative">
        <h1 className="text-2xl md:text-3xl font-bold text-white mb-6 border-b border-gray-700 pb-4">
          OSCE Nurse Simulator
        </h1>
        {renderContent()}
      </div>
    </div>
  );
};

export default ScenarioModal;