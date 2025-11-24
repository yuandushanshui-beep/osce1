import React, { useEffect, useState } from 'react';
import { Vitals, ABG } from '../types';
import { Activity, Heart, Wind, Thermometer, Droplet } from 'lucide-react';

interface MonitorProps {
  vitals: Vitals;
  abg: ABG | null;
  alarmLevel: number;
}

const Waveform: React.FC<{ color: string, speed?: string }> = ({ color, speed = "2s" }) => (
  <svg viewBox="0 0 500 100" className="w-full h-full opacity-80" preserveAspectRatio="none">
    <path
      d="M0,50 L20,50 L30,20 L40,80 L50,50 L80,50 L90,50 L100,20 L110,80 L120,50 L150,50"
      fill="none"
      stroke={color}
      strokeWidth="2"
      vectorEffect="non-scaling-stroke"
      className="animate-pulse" // Simple animation substitute for complex canvas
      style={{ animationDuration: speed }}
    />
    {/* Repeating pattern for visual effect */}
    <path
      d="M150,50 L170,50 L180,20 L190,80 L200,50 L230,50 L240,50 L250,20 L260,80 L270,50 L300,50"
      fill="none"
      stroke={color}
      strokeWidth="2"
      vectorEffect="non-scaling-stroke"
      transform="translate(150, 0)"
    />
     <path
      d="M0,50 L500,50"
      fill="none"
      stroke={color}
      strokeWidth="1"
      opacity="0.2"
    />
  </svg>
);

const Monitor: React.FC<MonitorProps> = ({ vitals, abg, alarmLevel }) => {
  const [blink, setBlink] = useState(false);

  useEffect(() => {
    if (alarmLevel > 0) {
      const interval = setInterval(() => {
        setBlink(b => !b);
      }, alarmLevel === 3 ? 200 : 800);
      return () => clearInterval(interval);
    } else {
      setBlink(false);
    }
  }, [alarmLevel]);

  const alarmClass = alarmLevel > 0 && blink ? 'bg-red-600' : 'bg-black';
  const borderClass = alarmLevel === 3 ? 'border-red-600 animate-pulse' : 'border-gray-800';

  return (
    <div className={`w-full h-full bg-black border-4 ${borderClass} rounded-lg flex flex-col overflow-hidden relative shadow-2xl`}>
      {/* Top Bar */}
      <div className={`flex justify-between items-center px-4 py-1 ${alarmLevel === 3 ? 'bg-red-900 text-white' : 'bg-gray-900 text-gray-400'}`}>
        <span className="font-mono text-sm">BED 01 - ADULT</span>
        <span className="font-mono text-sm font-bold uppercase text-red-500">
           {alarmLevel === 3 ? '*** CRITICAL ***' : alarmLevel === 2 ? '** WARNING **' : 'NORMAL'}
        </span>
        <span className="font-mono text-sm">{new Date().toLocaleTimeString()}</span>
      </div>

      <div className="flex-1 grid grid-cols-3 gap-1 p-2">
        {/* ECG Section */}
        <div className="col-span-2 row-span-1 bg-gray-900/30 border border-gray-800 rounded p-2 flex flex-col relative">
          <div className="absolute top-2 left-2 text-green-500 text-xs font-bold font-mono">II</div>
          <div className="flex-1 overflow-hidden">
             <Waveform color="#22c55e" speed={`${60 / (vitals.hr || 60)}s`} />
          </div>
        </div>

        {/* HR Numeric */}
        <div className={`col-span-1 bg-gray-900/30 border border-gray-800 rounded p-2 flex flex-col justify-center items-end pr-4 ${alarmClass}`}>
          <div className="text-green-500 text-sm font-bold flex items-center gap-1">
            <Heart size={14} className="animate-pulse" /> HR
          </div>
          <div className="text-green-500 text-6xl font-mono font-bold leading-none">{vitals.hr}</div>
          <div className="text-green-700 text-xs font-mono">{vitals.rhythm}</div>
        </div>

        {/* SpO2 Section */}
        <div className="col-span-2 bg-gray-900/30 border border-gray-800 rounded p-2 flex flex-col relative">
           <div className="absolute top-2 left-2 text-blue-500 text-xs font-bold font-mono">PLETH</div>
           <div className="flex-1 overflow-hidden">
             <Waveform color="#3b82f6" speed="2s" />
           </div>
        </div>

        {/* SpO2 Numeric */}
        <div className={`col-span-1 bg-gray-900/30 border border-gray-800 rounded p-2 flex flex-col justify-center items-end pr-4 ${alarmClass}`}>
          <div className="text-blue-500 text-sm font-bold flex items-center gap-1">
            <Droplet size={14} /> SpO2 %
          </div>
          <div className="text-blue-500 text-6xl font-mono font-bold leading-none">{vitals.spo2}</div>
        </div>

        {/* Resp Section */}
        <div className="col-span-2 bg-gray-900/30 border border-gray-800 rounded p-2 flex flex-col relative">
           <div className="absolute top-2 left-2 text-yellow-500 text-xs font-bold font-mono">RESP</div>
           <div className="flex-1 overflow-hidden">
             <Waveform color="#eab308" speed={`${60 / (vitals.rr || 15)}s`} />
           </div>
        </div>

        {/* RR Numeric */}
        <div className={`col-span-1 bg-gray-900/30 border border-gray-800 rounded p-2 flex flex-col justify-center items-end pr-4 ${alarmClass}`}>
          <div className="text-yellow-500 text-sm font-bold flex items-center gap-1">
            <Wind size={14} /> RESP
          </div>
          <div className="text-yellow-500 text-6xl font-mono font-bold leading-none">{vitals.rr}</div>
        </div>

        {/* NIBP */}
        <div className={`col-span-1 bg-gray-900/30 border border-gray-800 rounded p-2 flex flex-col justify-center items-end pr-4 ${alarmClass}`}>
            <div className="text-red-500 text-sm font-bold flex items-center gap-1">
            <Activity size={14} /> NIBP mmHg
          </div>
          <div className="text-red-500 text-4xl font-mono font-bold leading-none mt-2">
            {vitals.bpSys}/{vitals.bpDia}
          </div>
          <div className="text-red-700 text-xs font-mono mt-1">Mean: {Math.floor((vitals.bpSys + 2*vitals.bpDia)/3)}</div>
        </div>

        {/* Temp */}
        <div className="col-span-1 bg-gray-900/30 border border-gray-800 rounded p-2 flex flex-col justify-center items-end pr-4">
           <div className="text-white text-sm font-bold flex items-center gap-1">
            <Thermometer size={14} /> TEMP
          </div>
          <div className="text-white text-4xl font-mono font-bold leading-none mt-2">
            {vitals.temp.toFixed(1)}
          </div>
          <div className="text-gray-500 text-xs font-mono mt-1">°C</div>
        </div>

        {/* ABG Panel (Dynamic) */}
        <div className="col-span-1 row-span-1 bg-gray-900 border border-gray-700 rounded p-2 font-mono text-xs text-orange-300">
          <div className="border-b border-gray-700 mb-1 pb-1 font-bold text-orange-500">LAB: ABG</div>
          {abg ? (
            <div className="grid grid-cols-2 gap-x-2 gap-y-1">
              <span>pH: {abg.ph.toFixed(2)}</span>
              <span>pCO2: {abg.pco2}</span>
              <span>pO2: {abg.po2}</span>
              <span>HCO3: {abg.hco3}</span>
              <span>BE: {abg.be}</span>
              {abg.lac && <span>Lac: {abg.lac}</span>}
            </div>
          ) : (
            <div className="text-gray-600 italic mt-2 text-center">No Recent Data</div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Monitor;
