/**
 * README - Interactieve Ligger (Werklijnen-methode)
 * 
 * MAPPING:
 * - 1 mm (unit) = 4 pixels op het scherm.
 * - Krachtenschaal: 1 mm = 1 kN. Dus 1 kN = 4 pixels.
 * - Lengteschaal: 1 meter = 80 pixels.
 * 
 * METHODE:
 * 1. Werklijn F (hoek theta)
 * 2. Werklijn FB (verticaal door B)
 * 3. Snijpunt P
 * 4. Werklijn FA (door A en P)
 * 5. Krachtendriehoek sluiten
 */

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { 
  RotateCcw, 
  HelpCircle, 
  Eye, 
  RefreshCw, 
  CheckCircle2, 
  AlertCircle,
  Info,
  Maximize2,
  ChevronRight,
  ChevronLeft,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Constants
const MM_TO_PX = 4; // 1mm = 4px
const M_TO_PX = 80; // 1m = 80px
const BEAM_Y = 250;
const MARGIN_X = 120;
const FORCE_SPACE_X = 850;

type Line = { p1: { x: number, y: number }, p2: { x: number, y: number } };
type Step = 1 | 2 | 3 | 4 | 5 | 6;
type Tool = 'NONE' | 'DRAW_WL_F' | 'DRAW_WL_FB' | 'DRAW_WL_FA' | 'MEASURE_FA' | 'MEASURE_FB';

type VectorData = {
  id: string;
  name: string;
  start: { x: number; y: number };
  end: { x: number; y: number };
  mmLength: number;
  kN: number;
  isArrow: boolean;
  color: string;
};

export default function App() {
  // Input State
  const [L, setL] = useState(6); // m
  const [F, setF] = useState(40); // kN
  const [x, setX] = useState(4); // m vanaf A
  const [theta, setTheta] = useState(45); // graden t.o.v. ligger (positieve x-as)

  // Step State
  const [step, setStep] = useState<Step>(1);
  const [tool, setTool] = useState<Tool>('NONE');
  const [showGhost, setShowGhost] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [viewBox, setViewBox] = useState({ x: 0, y: 0, w: 1200, h: 800 });
  const [isPopupOpen, setIsPopupOpen] = useState(false);
  const [triangleLocked, setTriangleLocked] = useState(false);
  const [showBeamForces, setShowBeamForces] = useState(true);

  // Student Drawing State
  const [studentWL_F, setStudentWL_F] = useState<Line | null>(null);
  const [studentWL_FB, setStudentWL_FB] = useState<Line | null>(null);
  const [studentWL_FA, setStudentWL_FA] = useState<Line | null>(null);
  const [drawingPoints, setDrawingPoints] = useState<{ x: number, y: number }[]>([]);
  
  // Measurement State
  const [measureFA, setMeasureFA] = useState<VectorData | null>(null);
  const [measureFB, setMeasureFB] = useState<VectorData | null>(null);
  
  // Feedback State
  const [feedback, setFeedback] = useState<{ msg: string, type: 'SUCCESS' | 'ERROR' | 'INFO' } | null>(null);

  // Force Triangle Origin
  const forceOrigin = { x: FORCE_SPACE_X, y: 400 };

  // Geometry Calculations
  const rad = (theta * Math.PI) / 180;
  const loadPoint = { x: MARGIN_X + x * M_TO_PX, y: BEAM_Y };
  const pointA = { x: MARGIN_X, y: BEAM_Y };
  const pointB = { x: MARGIN_X + L * M_TO_PX, y: BEAM_Y };

  // Analytische oplossing
  const Fx = F * Math.cos(rad);
  const Fy = F * Math.sin(rad);
  const idealFB = (Fy * x) / L;
  const idealFAy = Fy - idealFB;
  const idealFAx = -Fx;
  const idealFA = Math.sqrt(idealFAx ** 2 + idealFAy ** 2);
  const idealFA_angle = Math.atan2(idealFAy, -idealFAx) * (180 / Math.PI);

  const tanTheta = Math.tan(rad);
  const pointP = {
    x: pointB.x,
    y: BEAM_Y + tanTheta * (pointB.x - loadPoint.x)
  };

  const angleAP = Math.atan2(pointP.y - pointA.y, pointP.x - pointA.x);
  const angleAP_deg = angleAP * (180 / Math.PI);

  const isPValid = Math.abs(pointP.y) < 5000;

  // Check if triangle is closed
  const isTriangleClosed = useMemo(() => {
    if (!measureFA || !measureFB) return false;
    // In this didactic tool, we assume if they measured both, they are done.
    // But we can check if the measured values are close to ideal.
    const faOk = Math.abs(measureFA.kN - idealFA) < 1.0;
    const fbOk = Math.abs(measureFB.kN - idealFB) < 1.0;
    return faOk && fbOk;
  }, [measureFA, measureFB, idealFA, idealFB]);

  useEffect(() => {
    if (isTriangleClosed && step === 5) {
      setTriangleLocked(true);
      setFeedback({ msg: "Krachtendriehoek gesloten ✅", type: 'SUCCESS' });
    }
  }, [isTriangleClosed, step]);

  useEffect(() => {
    if (step === 6 && isTriangleClosed) {
      setIsPopupOpen(true);
    }
  }, [step, isTriangleClosed]);

  // Esc key listener
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsPopupOpen(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, []);

  const reset = () => {
    setStep(1);
    setTool('NONE');
    setStudentWL_F(null);
    setStudentWL_FB(null);
    setStudentWL_FA(null);
    setDrawingPoints([]);
    setMeasureFA(null);
    setMeasureFB(null);
    setFeedback(null);
    setShowSolution(false);
    setTriangleLocked(false);
    setIsPopupOpen(false);
    setViewBox({ x: 0, y: 0, w: 1200, h: 800 });
  };

  const generateRandom = () => {
    const lengths = [4, 5, 6, 8];
    const newL = lengths[Math.floor(Math.random() * lengths.length)];
    const newF = (Math.floor(Math.random() * 6) + 3) * 5;
    const newX = Math.round((0.5 + Math.random() * (newL - 1)) * 2) / 2;
    const newTheta = Math.floor(Math.random() * 120) + 30;
    setL(newL);
    setF(newF);
    setX(newX);
    setTheta(newTheta);
    reset();
  };

  const handleCanvasClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (tool === 'NONE') return;

    const svg = e.currentTarget;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const svgP = pt.matrixTransform(svg.getScreenCTM()?.inverse());
    const clickPos = { x: svgP.x, y: svgP.y };

    if (tool.startsWith('DRAW_WL')) {
      const newPoints = [...drawingPoints, clickPos];
      if (newPoints.length === 2) {
        const line = { p1: newPoints[0], p2: newPoints[1] };
        validateWL(tool, line);
        setDrawingPoints([]);
      } else {
        setDrawingPoints(newPoints);
      }
    } else if (tool.startsWith('MEASURE')) {
      if (triangleLocked) return;
      const newPoints = [...drawingPoints, clickPos];
      if (newPoints.length === 2) {
        const dist = Math.sqrt((newPoints[1].x - newPoints[0].x) ** 2 + (newPoints[1].y - newPoints[0].y) ** 2);
        const val = Math.round((dist / MM_TO_PX) * 10) / 10;
        
        const vector: VectorData = {
          id: tool,
          name: tool === 'MEASURE_FA' ? 'FA' : 'FB',
          start: newPoints[0],
          end: newPoints[1],
          mmLength: Math.round(dist / MM_TO_PX * 10) / 10,
          kN: val,
          isArrow: true,
          color: tool === 'MEASURE_FA' ? '#2563eb' : '#3b82f6'
        };

        if (tool === 'MEASURE_FA') setMeasureFA(vector);
        else setMeasureFB(vector);
        
        setDrawingPoints([]);
        setFeedback({ msg: `Gemeten: ${val} mm → ${val} kN`, type: 'INFO' });
      } else {
        setDrawingPoints(newPoints);
      }
    }
  };

  const validateWL = (t: Tool, line: Line) => {
    const angle = Math.atan2(line.p2.y - line.p1.y, line.p2.x - line.p1.x) * (180 / Math.PI);
    const distToPoint = (p: { x: number, y: number }, l: Line) => {
      const num = Math.abs((l.p2.x - l.p1.x) * (l.p1.y - p.y) - (l.p1.x - p.x) * (l.p2.y - l.p1.y));
      const den = Math.sqrt((l.p2.x - l.p1.x) ** 2 + (l.p2.y - l.p1.y) ** 2);
      return num / den;
    };

    if (t === 'DRAW_WL_F') {
      const angleDiff = Math.abs((angle % 180) - (theta % 180));
      const dist = distToPoint(loadPoint, line);
      if (dist < 15 && (angleDiff < 5 || angleDiff > 175)) {
        setStudentWL_F(line);
        setFeedback({ msg: "Werklijn F klopt!", type: 'SUCCESS' });
      } else {
        setFeedback({ msg: "Fout: De werklijn moet door het aangrijpingspunt van F gaan en dezelfde richting hebben.", type: 'ERROR' });
      }
    } else if (t === 'DRAW_WL_FB') {
      const angleDiff = Math.abs((angle % 180) - 90);
      const dist = distToPoint(pointB, line);
      if (dist < 15 && (angleDiff < 5 || angleDiff > 175)) {
        setStudentWL_FB(line);
        setFeedback({ msg: "Werklijn FB klopt!", type: 'SUCCESS' });
      } else {
        setFeedback({ msg: "Fout: De werklijn van de rol moet verticaal door B lopen.", type: 'ERROR' });
      }
    } else if (t === 'DRAW_WL_FA') {
      const distA = distToPoint(pointA, line);
      const distP = distToPoint(pointP, line);
      if (distA < 15 && distP < 20) {
        setStudentWL_FA(line);
        setFeedback({ msg: "Werklijn FA klopt!", type: 'SUCCESS' });
      } else {
        setFeedback({ msg: "Fout: De werklijn van het scharnier moet door A én door snijpunt P gaan.", type: 'ERROR' });
      }
    }
  };

  const handlePlaceForce = (type: 'FA' | 'FB', e: React.MouseEvent) => {
    // No longer used as it's automatic now
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="bg-slate-900 text-white p-4 shadow-xl z-20">
        <div className="max-w-screen-2xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-4">
            <div className="bg-blue-600 p-2 rounded-lg"><Maximize2 size={24} /></div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">Interactieve Ligger: Werklijnen</h1>
              <p className="text-slate-400 text-xs font-medium uppercase tracking-widest">Constructieleer MBO-4</p>
            </div>
          </div>
          <div className="flex gap-3">
            <button onClick={generateRandom} className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 px-4 py-2 rounded-xl text-sm font-bold transition-all shadow-lg shadow-emerald-900/20"><RefreshCw size={16} /> Random</button>
            <button onClick={reset} className="flex items-center gap-2 bg-slate-700 hover:bg-slate-600 px-4 py-2 rounded-xl text-sm font-bold transition-all"><RotateCcw size={16} /> Reset</button>
          </div>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        <aside className="w-80 bg-white border-r border-slate-200 p-6 flex flex-col gap-6 overflow-y-auto shadow-inner">
          <section className="space-y-4">
            <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Parameters</h2>
            <div className="space-y-5">
              <ControlSlider label="Lengte L" val={L} unit="m" min={4} max={10} step={1} onChange={setL} color="blue" />
              <ControlSlider label="Kracht F" val={F} unit="kN" min={10} max={60} step={5} onChange={setF} color="red" />
              <ControlSlider label="Positie x" val={x} unit="m" min={0.5} max={L-0.5} step={0.5} onChange={setX} color="slate" />
              <ControlSlider label="Hoek θ" val={theta} unit="°" min={15} max={165} step={5} onChange={setTheta} color="amber" />
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Stappenplan</h2>
            <div className="space-y-2">
              {[1, 2, 3, 4, 5, 6].map(s => (
                <StepItem key={s} num={s} active={step === s} label={getStepTitle(s as Step)} onClick={() => setStep(s as Step)} />
              ))}
            </div>
          </section>

          {step === 2 && (
            <section className="space-y-2 p-4 bg-slate-50 rounded-2xl border border-slate-200">
              <h3 className="text-[10px] font-bold text-slate-400 uppercase mb-2">Teken Werklijnen</h3>
              <ToolButton active={tool === 'DRAW_WL_F'} label="Werklijn F" onClick={() => setTool('DRAW_WL_F')} />
              <ToolButton active={tool === 'DRAW_WL_FB'} label="Werklijn FB (Rol)" onClick={() => setTool('DRAW_WL_FB')} />
            </section>
          )}

          {step === 4 && (
            <section className="space-y-2 p-4 bg-slate-50 rounded-2xl border border-slate-200">
              <h3 className="text-[10px] font-bold text-slate-400 uppercase mb-2">Teken Werklijn</h3>
              <ToolButton active={tool === 'DRAW_WL_FA'} label="Werklijn FA (Scharnier)" onClick={() => setTool('DRAW_WL_FA')} />
            </section>
          )}

          {step === 5 && (
            <section className="space-y-2 p-4 bg-slate-50 rounded-2xl border border-slate-200">
              <h3 className="text-[10px] font-bold text-slate-400 uppercase mb-2">Meet Krachten</h3>
              {!triangleLocked ? (
                <>
                  <ToolButton active={tool === 'MEASURE_FA'} label="Meet FA" onClick={() => setTool('MEASURE_FA')} />
                  <ToolButton active={tool === 'MEASURE_FB'} label="Meet FB" onClick={() => setTool('MEASURE_FB')} />
                </>
              ) : (
                <button 
                  onClick={() => setTriangleLocked(false)}
                  className="w-full py-2 bg-white border border-slate-200 text-slate-600 rounded-lg text-[11px] font-bold hover:bg-slate-50 flex items-center justify-center gap-2"
                >
                  <RotateCcw size={14} /> Bewerk Driehoek
                </button>
              )}
            </section>
          )}

          {step === 6 && (
            <section className="space-y-2 p-4 bg-slate-50 rounded-2xl border border-slate-200">
              <h3 className="text-[10px] font-bold text-slate-400 uppercase mb-2">Weergave</h3>
              <label className="flex items-center gap-2 cursor-pointer p-2 hover:bg-white rounded-lg transition-colors">
                <input type="checkbox" checked={showBeamForces} onChange={e => setShowBeamForces(e.target.checked)} className="w-4 h-4 accent-blue-600" />
                <span className="text-[11px] font-bold text-slate-600">Toon reactiepijlen op ligger</span>
              </label>
            </section>
          )}

          <div className="mt-auto pt-6 border-t border-slate-100 space-y-3">
            <button onClick={() => { setViewBox({ x: pointP.x - 300, y: pointP.y - 300, w: 600, h: 600 }); }} className="w-full flex items-center justify-center gap-2 py-3 bg-blue-50 text-blue-700 rounded-xl font-bold hover:bg-blue-100 border border-blue-200"><Maximize2 size={18} /> Focus op P</button>
            <button onClick={() => setViewBox({ x: 0, y: 0, w: 1200, h: 800 })} className="w-full flex items-center justify-center gap-2 py-3 bg-slate-50 text-slate-600 rounded-xl font-bold hover:bg-slate-100 border border-slate-200"><RotateCcw size={18} /> Reset Zoom</button>
          </div>
        </aside>

        <main className="flex-1 relative overflow-hidden flex flex-col">
          <div className="bg-white/80 backdrop-blur-md border-b border-slate-200 p-4 flex justify-between items-center z-10">
            <div className="flex gap-6 items-center">
              <div className="flex items-center gap-2"><div className="w-3 h-3 bg-red-500 rounded-full" /><span className="text-sm font-bold text-slate-700">F = {F} kN ({theta}°)</span></div>
              <div className="h-4 w-px bg-slate-200" />
              <div className="text-xs font-bold text-slate-400 uppercase tracking-widest">Schaal: 1 mm = 1 kN</div>
            </div>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={showGhost} onChange={e => setShowGhost(e.target.checked)} className="w-4 h-4 accent-blue-600" /><span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Ghost View</span></label>
              <button onClick={() => setShowSolution(!showSolution)} className="text-xs font-bold text-blue-600 uppercase tracking-widest hover:underline">{showSolution ? "Verberg Oplossing" : "Toon Oplossing"}</button>
            </div>
          </div>

          <div className="flex-1 bg-white relative">
            <div className="absolute inset-0 graph-paper pointer-events-none opacity-50" />
            <svg className="w-full h-full" viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`} preserveAspectRatio="xMidYMid meet" onClick={handleCanvasClick}>
              <rect x={pointA.x} y={BEAM_Y - 4} width={L * M_TO_PX} height={8} fill="#1e293b" rx="2" />
              <SupportA pos={pointA} />
              <SupportB pos={pointB} />
              <DimensionLine x1={pointA.x} x2={pointB.x} y={BEAM_Y + 40} label={`L = ${L}m`} />
              <DimensionLine x1={pointA.x} x2={loadPoint.x} y={BEAM_Y + 70} label={`x = ${x}m`} color="#64748b" />

              {/* Ideal Ghost Lines */}
              {showGhost && (
                <g opacity="0.3">
                  <LineOfAction origin={loadPoint} angle={theta} color="#ef4444" label="WL F" />
                  <LineOfAction origin={pointB} angle={90} color="#3b82f6" label="WL FB" />
                  <LineOfAction origin={pointA} angle={angleAP_deg} color="#2563eb" label="WL FA" />
                  <circle cx={pointP.x} cy={pointP.y} r="8" fill="none" stroke="#1e293b" strokeDasharray="2 2" />
                </g>
              )}

              {/* Student Drawn Lines */}
              {studentWL_F && <ExtendedLine line={studentWL_F} color="#ef4444" label="Mijn WL F" />}
              {studentWL_FB && <ExtendedLine line={studentWL_FB} color="#3b82f6" label="Mijn WL FB" />}
              {studentWL_FA && <ExtendedLine line={studentWL_FA} color="#2563eb" label="Mijn WL FA" />}

              {/* Drawing Preview */}
              {drawingPoints.length === 1 && (
                <circle cx={drawingPoints[0].x} cy={drawingPoints[0].y} r="4" fill="#3b82f6" />
              )}

              {/* Point P (only if F and FB drawn) */}
              {studentWL_F && studentWL_FB && (
                <g transform={`translate(${pointP.x}, ${pointP.y})`}>
                  <circle r="6" fill="#1e293b" />
                  <text x="10" y="5" className="font-bold text-lg fill-slate-900">P</text>
                </g>
              )}

              <ForceVector origin={loadPoint} mag={F} angle={theta} color="#ef4444" label={`F = ${F}kN`} downward />

              {/* Force Triangle */}
              <g transform={`translate(0, 0)`}>
                <text x={FORCE_SPACE_X - 50} y={forceOrigin.y - 150} className="text-[10px] font-bold fill-slate-400 uppercase tracking-widest">Krachtendriehoek</text>
                
                {/* Vector F */}
                <ForceVector 
                  origin={forceOrigin} 
                  mag={F} 
                  angle={theta} 
                  color="#ef4444" 
                  label={`F: ${(F*MM_TO_PX/4).toFixed(1)} mm = ${F.toFixed(1)} kN`} 
                  downward 
                />
                
                {step >= 5 && (
                  <>
                    <line x1={forceOrigin.x + F * MM_TO_PX * Math.cos(rad)} y1={forceOrigin.y + F * MM_TO_PX * Math.sin(rad)} x2={forceOrigin.x + F * MM_TO_PX * Math.cos(rad) - 500 * Math.cos(angleAP)} y2={forceOrigin.y + F * MM_TO_PX * Math.sin(rad) - 500 * Math.sin(angleAP)} stroke="#2563eb" strokeWidth="1" strokeDasharray="4 4" opacity="0.4" />
                    <line x1={forceOrigin.x} y1={forceOrigin.y} x2={forceOrigin.x} y2={forceOrigin.y + 500} stroke="#3b82f6" strokeWidth="1" strokeDasharray="4 4" opacity="0.4" />
                    
                    {/* Student Measured Arrows */}
                    {measureFA && (
                      <ForceVector 
                        origin={measureFA.start} 
                        mag={measureFA.kN} 
                        angle={Math.atan2(measureFA.end.y - measureFA.start.y, measureFA.end.x - measureFA.start.x) * (180/Math.PI)} 
                        color={measureFA.color} 
                        label={`${measureFA.name}: ${measureFA.mmLength.toFixed(1)} mm = ${measureFA.kN.toFixed(1)} kN`} 
                      />
                    )}
                    {measureFB && (
                      <ForceVector 
                        origin={measureFB.start} 
                        mag={measureFB.kN} 
                        angle={Math.atan2(measureFB.end.y - measureFB.start.y, measureFB.end.x - measureFB.start.x) * (180/Math.PI)} 
                        color={measureFB.color} 
                        label={`${measureFB.name}: ${measureFB.mmLength.toFixed(1)} mm = ${measureFB.kN.toFixed(1)} kN`} 
                      />
                    )}

                    {(showGhost || showSolution) && (
                      <g opacity="0.3">
                        <ForceVector origin={{ x: forceOrigin.x, y: forceOrigin.y + F * MM_TO_PX * Math.sin(rad) - idealFAy * MM_TO_PX }} mag={idealFB} angle={90} color="#3b82f6" label={`FB Ideal = ${idealFB.toFixed(1)}`} upward />
                        <ForceVector origin={{ x: forceOrigin.x + F * Math.cos(rad) * MM_TO_PX, y: forceOrigin.y + F * Math.sin(rad) * MM_TO_PX }} mag={idealFA} angle={angleAP_deg + 180} color="#2563eb" label={`FA Ideal = ${idealFA.toFixed(1)}`} />
                      </g>
                    )}
                  </>
                )}
              </g>

              {/* Final Forces on Beam (Automatic in Step 6) */}
              {step === 6 && showBeamForces && isTriangleClosed && (
                <>
                  <ForceVector 
                    origin={pointA} 
                    mag={measureFA!.kN} 
                    angle={angleAP_deg + 180} 
                    color="#2563eb" 
                    label={`FA = ${measureFA!.mmLength.toFixed(1)} mm = ${measureFA!.kN.toFixed(1)} kN`} 
                  />
                  <ForceVector 
                    origin={pointB} 
                    mag={measureFB!.kN} 
                    angle={90} 
                    color="#3b82f6" 
                    label={`FB = ${measureFB!.mmLength.toFixed(1)} mm = ${measureFB!.kN.toFixed(1)} kN`} 
                    upward 
                  />
                </>
              )}

              <defs>
                <marker id="arrow-red" markerWidth="10" markerHeight="7" refX="10" refY="3.5" orient="auto"><polygon points="0 0, 10 3.5, 0 7" fill="#ef4444" /></marker>
                <marker id="arrow-blue" markerWidth="10" markerHeight="7" refX="10" refY="3.5" orient="auto"><polygon points="0 0, 10 3.5, 0 7" fill="#3b82f6" /></marker>
                <marker id="arrow-blue-dark" markerWidth="10" markerHeight="7" refX="10" refY="3.5" orient="auto"><polygon points="0 0, 10 3.5, 0 7" fill="#2563eb" /></marker>
                <marker id="dim-arrow" markerWidth="10" markerHeight="7" refX="5" refY="3.5" orient="auto"><polygon points="0 0, 10 3.5, 0 7" fill="#cbd5e1" /></marker>
              </defs>
            </svg>

            {/* Feedback Overlay */}
            <AnimatePresence>
              {feedback && (
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} className={`absolute bottom-6 left-6 right-6 p-4 rounded-2xl shadow-xl z-20 flex items-center gap-4 ${feedback.type === 'SUCCESS' ? 'bg-emerald-50 border border-emerald-200 text-emerald-800' : feedback.type === 'ERROR' ? 'bg-red-50 border border-red-200 text-red-800' : 'bg-blue-50 border border-blue-200 text-blue-800'}`}>
                  {feedback.type === 'SUCCESS' ? <CheckCircle2 size={24} /> : feedback.type === 'ERROR' ? <AlertCircle size={24} /> : <Info size={24} />}
                  <p className="font-bold">{feedback.msg}</p>
                  <button onClick={() => setFeedback(null)} className="ml-auto opacity-50 hover:opacity-100"><RotateCcw size={20} className="rotate-45" /></button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Final Completion Message */}
            <AnimatePresence>
              {isPopupOpen && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm z-30 flex items-center justify-center p-6"
                >
                  <motion.div 
                    initial={{ scale: 0.8, opacity: 0 }} 
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.8, opacity: 0 }}
                    className="bg-white p-8 rounded-3xl shadow-2xl border-2 border-emerald-500 text-center max-w-md relative"
                  >
                    <button 
                      onClick={() => setIsPopupOpen(false)}
                      className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-all"
                    >
                      <X size={20} />
                    </button>

                    <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
                      <CheckCircle2 size={48} />
                    </div>
                    <h2 className="text-2xl font-bold text-slate-900 mb-2">Gefeliciteerd!</h2>
                    <p className="text-slate-600 mb-6 text-sm">
                      Je hebt de werklijnen geconstrueerd, de krachten gemeten en de constructie is nu in evenwicht!
                    </p>
                    
                    <div className="grid grid-cols-1 gap-3">
                      <button 
                        onClick={generateRandom}
                        className="bg-emerald-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-emerald-500 transition-all shadow-lg shadow-emerald-200"
                      >
                        Nieuwe Opgave
                      </button>
                      <button 
                        onClick={reset}
                        className="bg-slate-100 text-slate-600 px-8 py-3 rounded-xl font-bold hover:bg-slate-200 transition-all"
                      >
                        Reset Alles
                      </button>
                      <button 
                        onClick={() => { setIsPopupOpen(false); setStep(1); }}
                        className="bg-blue-50 text-blue-600 px-8 py-3 rounded-xl font-bold hover:bg-blue-100 transition-all"
                      >
                        Bekijk Stappen
                      </button>
                    </div>
                    <p className="mt-6 text-[10px] text-slate-400">
                      Je kunt de popup sluiten; je tekening blijft staan.
                    </p>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="bg-slate-900 text-white p-6 flex items-center gap-6">
            <div className="bg-blue-600 w-12 h-12 rounded-full flex items-center justify-center text-xl font-bold shrink-0">{step}</div>
            <div className="flex-1">
              <h3 className="font-bold text-lg">{getStepTitle(step)}</h3>
              <p className="text-slate-400 text-sm">{getStepDesc(step)}</p>
            </div>
            <div className="flex gap-3">
              <button disabled={step === 1} onClick={() => setStep(s => (s - 1) as Step)} className="p-3 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-30 transition-colors"><ChevronLeft /></button>
              <button disabled={step === 6} onClick={() => setStep(s => (s + 1) as Step)} className="flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-30 font-bold transition-all">Volgende Stap <ChevronRight /></button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

function ToolButton({ active, label, onClick }: any) {
  return (
    <button onClick={onClick} className={`w-full text-left px-3 py-2 rounded-lg text-[11px] font-bold transition-all border ${active ? 'bg-blue-600 border-blue-600 text-white shadow-md' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'}`}>{label}</button>
  );
}

function ExtendedLine({ line, color, label }: { line: Line, color: string, label: string }) {
  const angle = Math.atan2(line.p2.y - line.p1.y, line.p2.x - line.p1.x);
  const length = 3000;
  const x1 = line.p1.x - length * Math.cos(angle);
  const y1 = line.p1.y - length * Math.sin(angle);
  const x2 = line.p1.x + length * Math.cos(angle);
  const y2 = line.p1.y + length * Math.sin(angle);
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth="2" />
      <text x={line.p1.x + 50 * Math.cos(angle)} y={line.p1.y + 50 * Math.sin(angle)} className="text-[10px] font-bold fill-slate-900" style={{ paintOrder: 'stroke', stroke: 'white', strokeWidth: 3 }}>{label}</text>
    </g>
  );
}

function getStepTitle(s: Step) {
  switch(s) {
    case 1: return "Situatie bekijken";
    case 2: return "Werklijnen F en FB";
    case 3: return "Snijpunt P bepalen";
    case 4: return "Werklijn FA";
    case 5: return "Krachtendriehoek & Meten";
    case 6: return "Krachten op de ligger";
  }
}

function getStepDesc(s: Step) {
  switch(s) {
    case 1: return "Bekijk de ligger en de last. Gebruik de schaal 1mm = 1kN.";
    case 2: return "Teken de werklijnen van F en de rol FB. Klik op de knoppen en daarna 2 punten op de canvas.";
    case 3: return "Het snijpunt P van de werklijnen van F en FB is gevonden. Dit is het punt waar alle werklijnen doorheen moeten.";
    case 4: return "Teken nu de werklijn van het scharnier FA. Deze moet door A én door snijpunt P lopen.";
    case 5: return "Meet de zijden van de krachtendriehoek om de groottes van FA en FB te bepalen. De driehoek sluit kop-staart.";
    case 6: return "De reactiekrachten zijn nu bepaald en teruggeplaatst op de ligger. De constructie is in evenwicht.";
  }
}


// Helper Components
function ControlSlider({ label, val, unit, min, max, step, onChange, color }: any) {
  const colors: any = {
    blue: "accent-blue-600",
    red: "accent-red-600",
    slate: "accent-slate-600",
    amber: "accent-amber-600"
  };
  return (
    <div className="space-y-2">
      <div className="flex justify-between text-xs font-bold text-slate-500 uppercase tracking-tighter">
        <span>{label}</span>
        <span className="text-slate-900">{val}{unit}</span>
      </div>
      <input 
        type="range" min={min} max={max} step={step} value={val} 
        onChange={e => onChange(Number(e.target.value))}
        className={`w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer ${colors[color]}`}
      />
    </div>
  );
}

function StepItem({ num, active, label, onClick }: any) {
  return (
    <button 
      onClick={onClick}
      className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all border ${active ? 'bg-blue-50 border-blue-200 text-blue-700 font-bold shadow-sm' : 'bg-transparent border-transparent text-slate-400 hover:bg-slate-50'}`}
    >
      <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] border ${active ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-300'}`}>{num}</span>
      <span className="text-sm">{label}</span>
    </button>
  );
}

function SupportA({ pos }: { pos: { x: number, y: number } }) {
  return (
    <g transform={`translate(${pos.x}, ${pos.y + 4})`}>
      <path d="M-15,20 L15,20 L0,0 Z" fill="#64748b" />
      <circle cx="0" cy="0" r="4" fill="#1e293b" />
      <text x="-25" y="15" className="font-bold text-sm fill-slate-400">A</text>
    </g>
  );
}

function SupportB({ pos }: { pos: { x: number, y: number } }) {
  return (
    <g transform={`translate(${pos.x}, ${pos.y + 4})`}>
      <rect x="-15" y="15" width="30" height="5" fill="#64748b" />
      <circle cx="-8" cy="10" r="5" fill="#64748b" />
      <circle cx="8" cy="10" r="5" fill="#64748b" />
      <circle cx="0" cy="0" r="4" fill="#1e293b" />
      <text x="15" y="15" className="font-bold text-sm fill-slate-400">B</text>
    </g>
  );
}

function DimensionLine({ x1, x2, y, label, color = "#cbd5e1" }: any) {
  return (
    <g className="text-[10px] font-mono font-bold">
      <path d={`M${x1},${y} L${x2},${y}`} stroke={color} strokeWidth="1" markerEnd="url(#dim-arrow)" markerStart="url(#dim-arrow)" />
      <text x={(x1 + x2) / 2} y={y - 5} textAnchor="middle" fill={color}>{label}</text>
    </g>
  );
}

function LineOfAction({ origin, angle, color, label }: any) {
  const rad = (angle * Math.PI) / 180;
  const length = 2000;
  const x1 = origin.x - length * Math.cos(rad);
  const y1 = origin.y - length * Math.sin(rad);
  const x2 = origin.x + length * Math.cos(rad);
  const y2 = origin.y + length * Math.sin(rad);
  return (
    <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth="1" strokeDasharray="8 4" opacity="0.4" />
      <text x={origin.x + 100 * Math.cos(rad)} y={origin.y + 100 * Math.sin(rad)} className="text-[10px] font-bold" fill={color}>{label}</text>
    </motion.g>
  );
}

function ForceVector({ origin, mag, angle, color, label, downward = false, upward = false }: any) {
  const rad = (angle * Math.PI) / 180;
  const len = mag * MM_TO_PX;
  const dx = len * Math.cos(rad);
  const dy = len * Math.sin(rad);
  
  // For downward/upward we might want to flip or adjust origin
  const x2 = origin.x + dx;
  const y2 = origin.y + dy;

  const markerId = color === "#ef4444" ? "arrow-red" : (color === "#3b82f6" ? "arrow-blue" : "arrow-blue-dark");

  return (
    <g>
      <line x1={origin.x} y1={origin.y} x2={x2} y2={y2} stroke={color} strokeWidth="3" markerEnd={`url(#${markerId})`} />
      <text x={x2 + 10 * Math.cos(rad)} y={y2 + 10 * Math.sin(rad)} className="text-xs font-bold" fill={color}>{label}</text>
    </g>
  );
}
