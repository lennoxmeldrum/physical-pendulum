import React, { useState, useRef, useEffect } from 'react';
import { Play, Pause, Info, Settings2, RefreshCw, MoveVertical } from 'lucide-react';

const L = 1.0; // Physical length in meters
const g = 9.81;
const theta0 = 0.25; // Initial angle in radians

const drawCM = (ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) => {
  ctx.save();
  ctx.translate(x, y);
  
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = 'white';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#1c1917'; // stone-900
  ctx.stroke();

  ctx.fillStyle = '#1c1917';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, radius, 0, Math.PI / 2);
  ctx.lineTo(0, 0);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, radius, Math.PI, Math.PI * 1.5);
  ctx.lineTo(0, 0);
  ctx.fill();

  ctx.restore();
};

const ReadoutCard = ({ label, value, unit }: { label: string, value: string | number, unit: string }) => (
  <div className="bg-stone-50 p-4 rounded-2xl border border-stone-200 flex flex-col items-center justify-center text-center shadow-sm">
    <span className="text-[10px] font-bold text-stone-500 uppercase tracking-widest mb-1">{label}</span>
    <div className="flex items-baseline gap-1">
      <span className="text-2xl font-black text-stone-800 tabular-nums tracking-tight">{value}</span>
      <span className="text-sm font-semibold text-stone-500">{unit}</span>
    </div>
  </div>
);

export default function App() {
  const [pivotPos, setPivotPos] = useState(-0.4); // -0.5 to 0.5
  const [isPlaying, setIsPlaying] = useState(true);
  const [showSimple, setShowSimple] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isHoveringPivot, setIsHoveringPivot] = useState(false);
  
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>();
  const previousTimeRef = useRef<number>();
  const phaseRef = useRef<number>(0);
  const dragStartRef = useRef<{y: number, pivotPos: number} | null>(null);
  
  const pivotPosRef = useRef(pivotPos);
  const showSimpleRef = useRef(showSimple);
  const isPlayingRef = useRef(isPlaying);
  
  useEffect(() => { pivotPosRef.current = pivotPos; }, [pivotPos]);
  useEffect(() => { showSimpleRef.current = showSimple; }, [showSimple]);
  useEffect(() => { isPlayingRef.current = isPlaying; }, [isPlaying]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = (time: number) => {
      if (previousTimeRef.current !== undefined) {
        const deltaTime = Math.min((time - previousTimeRef.current) / 1000, 0.1);
        
        const currentPivotPos = pivotPosRef.current;
        const d = Math.abs(currentPivotPos);
        const I = (1/12) * L * L + d * d;
        let omega = 0;
        if (d > 0.0001) {
          omega = Math.sqrt((g * d) / I);
        }

        if (isPlayingRef.current) {
          phaseRef.current += omega * deltaTime;
        }

        const theta = theta0 * Math.cos(phaseRef.current);

        // --- DRAWING ---
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // Background Grid
        ctx.strokeStyle = '#f5f5f4';
        ctx.lineWidth = 1;
        for (let i = 0; i < canvas.width; i += 40) {
          ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, canvas.height); ctx.stroke();
        }
        for (let i = 0; i < canvas.height; i += 40) {
          ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(canvas.width, i); ctx.stroke();
        }
        
        const cx = canvas.width / 2;
        const pivotY = 120;
        const scale = 350; // pixels per meter

        const physCx = showSimpleRef.current ? cx - 140 : cx;

        // Draw swing arc
        ctx.beginPath();
        ctx.arc(physCx, pivotY, L * scale * 0.8, Math.PI/2 - theta0, Math.PI/2 + theta0);
        ctx.strokeStyle = 'rgba(0,0,0,0.03)';
        ctx.lineWidth = 20;
        ctx.stroke();

        ctx.save();
        ctx.translate(physCx, pivotY);
        ctx.rotate(theta);

        // Rod
        const rodWidth = 24;
        const rodLengthPx = L * scale;
        const pivotOffsetPx = currentPivotPos * scale;
        const topY = -pivotOffsetPx - rodLengthPx / 2;
        
        // Shadow
        ctx.shadowColor = 'rgba(0,0,0,0.15)';
        ctx.shadowBlur = 15;
        ctx.shadowOffsetY = 10;

        ctx.fillStyle = '#e7e5e4'; // stone-200
        ctx.strokeStyle = '#a8a29e'; // stone-400
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-rodWidth/2, topY, rodWidth, rodLengthPx, 8);
        ctx.fill();
        ctx.shadowColor = 'transparent'; // disable shadow for stroke
        ctx.stroke();

        // CM marker
        drawCM(ctx, 0, -pivotOffsetPx, 8);

        // Pivot Hole
        ctx.fillStyle = '#f5f5f4';
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#d6d3d1';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.restore();

        // Draw Pivot marker (fixed in world space)
        ctx.fillStyle = '#4f46e5'; // indigo-600
        ctx.beginPath();
        ctx.arc(physCx, pivotY, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'white';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Draw Equivalent Simple Pendulum
        if (showSimpleRef.current) {
          const simpCx = cx + 140;
          let L_eq = 0;
          if (d > 0.0001) {
            L_eq = I / d;
          }

          if (L_eq > 0 && L_eq < 2) { // Don't draw if it's insanely long
            // Swing arc for simple
            ctx.beginPath();
            ctx.arc(simpCx, pivotY, L_eq * scale, Math.PI/2 - theta0, Math.PI/2 + theta0);
            ctx.strokeStyle = 'rgba(0,0,0,0.03)';
            ctx.lineWidth = 20;
            ctx.stroke();

            ctx.save();
            ctx.translate(simpCx, pivotY);
            ctx.rotate(theta);

            const leqPx = L_eq * scale;

            // String
            ctx.strokeStyle = '#a8a29e';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(0, leqPx);
            ctx.stroke();

            // Bob
            ctx.shadowColor = 'rgba(0,0,0,0.15)';
            ctx.shadowBlur = 10;
            ctx.shadowOffsetY = 5;
            ctx.fillStyle = '#10b981'; // emerald-500
            ctx.beginPath();
            ctx.arc(0, leqPx, 16, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowColor = 'transparent';
            ctx.strokeStyle = 'white';
            ctx.lineWidth = 2;
            ctx.stroke();

            ctx.restore();

            // Pivot marker for simple pendulum
            ctx.fillStyle = '#4f46e5';
            ctx.beginPath();
            ctx.arc(simpCx, pivotY, 8, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'white';
            ctx.lineWidth = 2;
            ctx.stroke();
          }
        }
        
        // Tooltip
        ctx.fillStyle = '#78716c';
        ctx.font = '14px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Drag the blue pivot point along the rod', canvas.width / 2, 40);
      }
      previousTimeRef.current = time;
      requestRef.current = requestAnimationFrame(render);
    };

    requestRef.current = requestAnimationFrame(render);
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, []);

  // Pointer Handlers for Dragging
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleY = canvas.height / rect.height;
    const scaleX = canvas.width / rect.width;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    const physCx = showSimple ? canvas.width / 2 - 140 : canvas.width / 2;
    const pivotY = 120;

    const dist = Math.hypot(x - physCx, y - pivotY);
    if (dist < 40) {
      dragStartRef.current = { y: e.clientY, pivotPos };
      setIsDragging(true);
      // setIsPlaying(false); // Optional: pause on drag
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleY = canvas.height / rect.height;
    const scaleX = canvas.width / rect.width;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    const physCx = showSimple ? canvas.width / 2 - 140 : canvas.width / 2;
    const pivotY = 120;

    if (isDragging && dragStartRef.current) {
      const deltaY = e.clientY - dragStartRef.current.y;
      const deltaPos = deltaY / (350 / scaleY); // 350 is the scale in the canvas
      let newPos = dragStartRef.current.pivotPos + deltaPos;
      newPos = Math.max(-0.5, Math.min(0.0, newPos));
      setPivotPos(newPos);
    } else {
      const dist = Math.hypot(x - physCx, y - pivotY);
      setIsHoveringPivot(dist < 40);
    }
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  // Calculations for readouts
  const d = Math.abs(pivotPos);
  const m = 1.0; // kg
  const I_cm = (1/12) * m * L * L;
  const I = I_cm + m * d * d;
  const T = d > 0.001 ? 2 * Math.PI * Math.sqrt(I / (m * g * d)) : Infinity;
  const L_eq = d > 0.001 ? I / (m * d) : Infinity;

  return (
    <div className="min-h-screen bg-stone-100 text-stone-900 font-sans selection:bg-indigo-200">
      <header className="bg-white border-b border-stone-200 px-6 py-4 flex items-center gap-4 sticky top-0 z-10 shadow-sm">
        <div className="bg-indigo-600 p-2.5 rounded-xl text-white shadow-sm">
          <RefreshCw size={22} />
        </div>
        <div>
          <h1 className="text-xl font-bold text-stone-800 leading-tight tracking-tight">Physical Pendulum Explorer</h1>
          <p className="text-xs font-semibold text-stone-500 uppercase tracking-wider mt-0.5">AP Physics C: Mechanics • Topic 7.5</p>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          {/* Canvas Container */}
          <div className="bg-white p-2 rounded-3xl shadow-sm border border-stone-200 relative overflow-hidden group">
            <canvas 
              ref={canvasRef}
              width={800}
              height={600}
              className={`w-full h-auto rounded-2xl transition-cursor ${isDragging ? 'cursor-grabbing' : isHoveringPivot ? 'cursor-grab' : 'cursor-default'}`}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
            />
            
            {/* Overlay Controls */}
            <div className="absolute bottom-6 left-6 flex gap-3">
              <button 
                onClick={() => setIsPlaying(!isPlaying)}
                className="bg-white/90 backdrop-blur hover:bg-white text-stone-800 p-3.5 rounded-full shadow-md border border-stone-200 transition-all hover:scale-105 active:scale-95"
                title={isPlaying ? "Pause" : "Play"}
              >
                {isPlaying ? <Pause size={22} className="fill-stone-800" /> : <Play size={22} className="fill-stone-800 ml-0.5" />}
              </button>
              <button 
                onClick={() => { setPivotPos(-0.4); phaseRef.current = 0; }}
                className="bg-white/90 backdrop-blur hover:bg-white text-stone-800 p-3.5 rounded-full shadow-md border border-stone-200 transition-all hover:scale-105 active:scale-95"
                title="Reset"
              >
                <RefreshCw size={22} />
              </button>
            </div>
          </div>

          {/* Educational Content */}
          <div className="bg-white rounded-3xl shadow-sm border border-stone-200 p-8 space-y-8">
            <div className="border-b border-stone-100 pb-4">
              <h2 className="text-2xl font-black text-stone-800 tracking-tight">The Physics of Pendulums</h2>
            </div>
            
            <section className="space-y-3">
              <h3 className="text-lg font-bold text-indigo-700 flex items-center gap-2">
                Physical vs. Simple Pendulum
              </h3>
              <p className="text-stone-600 leading-relaxed">
                A <strong>simple pendulum</strong> assumes all mass is concentrated at a single point at the end of a massless string. 
                A <strong>physical pendulum</strong> is any real rigid body that oscillates about a fixed axis. Because its mass is distributed across its shape, we must account for its rotational inertia (<span className="font-serif italic">I</span>).
              </p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-indigo-700">The Period of Oscillation</h3>
              <p className="text-stone-600 leading-relaxed">
                For small angles, the period <span className="font-serif italic">T</span> of a physical pendulum is given by:
              </p>
              <div className="bg-stone-50 p-5 rounded-2xl border border-stone-200 text-center font-mono text-xl text-stone-800 shadow-inner">
                T = 2π √(I / mgd)
              </div>
              <ul className="list-disc list-inside text-stone-600 space-y-1.5 ml-2">
                <li><strong>I</strong> = Rotational inertia about the pivot</li>
                <li><strong>m</strong> = Total mass</li>
                <li><strong>d</strong> = Distance from the pivot to the Center of Mass (CM)</li>
              </ul>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-indigo-700">The Parallel Axis Theorem</h3>
              <p className="text-stone-600 leading-relaxed">
                To find <span className="font-serif italic">I</span> about any pivot, we use the parallel axis theorem: <span className="font-serif italic">I = I<sub>cm</sub> + md²</span>. 
                For a uniform rod of length <span className="font-serif italic">L</span>, <span className="font-serif italic">I<sub>cm</sub> = 1/12 mL²</span>. Notice how <span className="font-serif italic">I</span> changes as you move the pivot!
              </p>
            </section>

            <div className="bg-amber-50 border border-amber-200 p-5 rounded-2xl">
              <h4 className="text-sm font-bold text-amber-800 flex items-center gap-2 uppercase tracking-wider">
                <Info size={18} />
                Fun Fact: The Minimum Period
              </h4>
              <p className="text-sm text-amber-900 mt-2 leading-relaxed">
                As you move the pivot from the end towards the center, the period actually <strong>decreases</strong> at first! It reaches a minimum when <span className="font-serif italic">d = L/√12 ≈ 0.289L</span>. Only after passing this point does the period start increasing towards infinity. Try finding the minimum period!
              </p>
            </div>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-indigo-700">The Counter-Intuitive Center</h3>
              <p className="text-stone-600 leading-relaxed">
                Try dragging the pivot exactly to the Center of Mass (<span className="font-serif italic">d = 0</span>). What happens? 
                The restoring torque (<span className="font-serif italic">τ = -mgd sinθ</span>) becomes zero because gravity pulls directly on the pivot, creating no leverage. 
                However, the rotational inertia <span className="font-serif italic">I</span> is still <span className="font-serif italic">1/12 mL²</span>. With inertia but no restoring force, the period becomes infinite—it doesn't swing!
              </p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-indigo-700">Equivalent Simple Pendulum</h3>
              <p className="text-stone-600 leading-relaxed">
                Every physical pendulum has a corresponding simple pendulum that swings with the exact same period. 
                By equating their period formulas, we find the equivalent length:
              </p>
              <div className="bg-stone-50 p-5 rounded-2xl border border-stone-200 text-center font-mono text-xl text-stone-800 shadow-inner">
                L<sub>eq</sub> = I / md
              </div>
              <p className="text-stone-600 leading-relaxed">
                Toggle the "Show Equivalent Simple Pendulum" to see this in action. Notice how <span className="font-serif italic">L<sub>eq</sub></span> gets extremely long as the pivot approaches the CM!
              </p>
            </section>

            <section className="space-y-4 pt-4 border-t border-stone-100">
              <h3 className="text-lg font-bold text-indigo-700">AP Physics C: Mechanics (Topic 7.5)</h3>
              <div className="bg-indigo-50/50 p-5 rounded-2xl border border-indigo-100 text-sm text-stone-700 space-y-4">
                <div>
                  <strong className="text-indigo-900 block mb-1">Newton's Second Law (Rotational):</strong> 
                  <span className="font-serif italic">τ = Iα</span>
                </div>
                <div>
                  <strong className="text-indigo-900 block mb-1">Restoring Torque:</strong> 
                  When displaced, gravity exerts a torque: <span className="font-serif italic">τ = -mgd sinθ</span>
                </div>
                <div>
                  <strong className="text-indigo-900 block mb-1">Small-Angle Approximation:</strong> 
                  For small <span className="font-serif italic">θ</span>, <span className="font-serif italic">sinθ ≈ θ</span>, so <span className="font-serif italic">τ ≈ -mgdθ</span>
                </div>
                <div>
                  <strong className="text-indigo-900 block mb-1">Differential Equation for SHM:</strong> 
                  Combining these gives <span className="font-serif italic">-mgdθ = I (d²θ/dt²)</span>, which simplifies to <span className="font-serif italic">d²θ/dt² = -ω²θ</span>, the hallmark of Simple Harmonic Motion.
                </div>
              </div>
            </section>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-3xl shadow-sm border border-stone-200 p-6 space-y-8 sticky top-24">
            <div>
              <h2 className="text-lg font-bold text-stone-800 flex items-center gap-2 mb-6">
                <Settings2 size={20} className="text-indigo-600" />
                Simulation Controls
              </h2>
              
              {/* Slider */}
              <div className="space-y-4 bg-stone-50 p-5 rounded-2xl border border-stone-200">
                <div className="flex justify-between text-sm font-bold text-stone-700">
                  <span className="flex items-center gap-1.5">
                    <MoveVertical size={16} className="text-stone-400" />
                    Pivot Position
                  </span>
                  <span className="tabular-nums bg-white px-2 py-0.5 rounded-md border border-stone-200 shadow-sm">{pivotPos.toFixed(3)} m</span>
                </div>
                <input 
                  type="range" 
                  min="-0.5" 
                  max="0.0" 
                  step="0.001" 
                  value={pivotPos}
                  onChange={(e) => setPivotPos(parseFloat(e.target.value))}
                  className="w-full h-2 bg-stone-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                />
                <div className="flex justify-between text-[10px] font-bold text-stone-400 uppercase tracking-wider">
                  <span>Top (-0.5)</span>
                  <span>Center (0.0)</span>
                </div>
              </div>
            </div>

            <div className="pt-6 border-t border-stone-100">
              <label className="flex items-center justify-between cursor-pointer group bg-stone-50 p-4 rounded-2xl border border-stone-200 hover:bg-stone-100 transition-colors">
                <span className="font-bold text-stone-700 group-hover:text-indigo-700 transition-colors">
                  Show Equivalent Simple Pendulum
                </span>
                <input 
                  type="checkbox" 
                  className="sr-only" 
                  checked={showSimple} 
                  onChange={(e) => setShowSimple(e.target.checked)} 
                />
                <div className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${showSimple ? 'bg-indigo-600' : 'bg-stone-300'}`}>
                  <span className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform shadow-sm ${showSimple ? 'translate-x-6' : 'translate-x-1'}`} />
                </div>
              </label>
            </div>

            <div className="pt-6 border-t border-stone-100">
              <h3 className="text-[11px] font-black text-stone-400 uppercase tracking-widest mb-4">Real-time Readouts</h3>
              <div className="grid grid-cols-2 gap-4">
                <ReadoutCard label="Distance to CM (d)" value={d.toFixed(3)} unit="m" />
                <ReadoutCard label="Rotational Inertia (I)" value={I.toFixed(3)} unit="kg·m²" />
                <ReadoutCard label="Period (T)" value={T === Infinity ? '∞' : T.toFixed(3)} unit="s" />
                <ReadoutCard label="Eq. Length (L_eq)" value={L_eq === Infinity ? '∞' : L_eq.toFixed(3)} unit="m" />
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
