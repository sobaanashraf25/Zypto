import React, { useRef, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Gift, X, Sparkles } from 'lucide-react';
import { toast } from 'sonner';

interface ScratchCardProps {
  code: string;
  isInitiallyScratched?: boolean;
  onComplete: (code: string) => void;
  onClose: () => void;
}

const ScratchCard: React.FC<ScratchCardProps> = ({ code, isInitiallyScratched = false, onComplete, onClose }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isScratched, setIsScratched] = useState(isInitiallyScratched);
  const [couponCode] = useState(code);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Fill with a nice scratchable surface
    const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    gradient.addColorStop(0, '#e2e8f0');
    gradient.addColorStop(0.5, '#cbd5e1');
    gradient.addColorStop(1, '#94a3b8');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Add some texture/pattern
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 1;
    for (let i = 0; i < canvas.width; i += 10) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, canvas.height);
      ctx.stroke();
    }

    ctx.font = 'bold 20px Inter';
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'center';
    ctx.fillText('SCRATCH HERE', canvas.width / 2, canvas.height / 2 + 7);

    let isDrawing = false;

    const scratch = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const x = (clientX - rect.left) * (canvas.width / rect.width);
      const y = (clientY - rect.top) * (canvas.height / rect.height);

      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(x, y, 25, 0, Math.PI * 2);
      ctx.fill();

      // Check percentage scratched
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const pixels = imageData.data;
      let transparentPixels = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 3] === 0) transparentPixels++;
      }
      
      const percentage = (transparentPixels / (pixels.length / 4)) * 100;
      if (percentage > 40 && !isScratched) {
        setIsScratched(true);
        onComplete(couponCode);
      }
    };

    const handleMouseDown = (e: MouseEvent) => {
      isDrawing = true;
      scratch(e.clientX, e.clientY);
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (!isDrawing) return;
      scratch(e.clientX, e.clientY);
    };

    const handleMouseUp = () => {
      isDrawing = false;
    };

    const handleTouchStart = (e: TouchEvent) => {
      isDrawing = true;
      const touch = e.touches[0];
      scratch(touch.clientX, touch.clientY);
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isDrawing) return;
      e.preventDefault();
      const touch = e.touches[0];
      scratch(touch.clientX, touch.clientY);
    };

    canvas.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    canvas.addEventListener('touchstart', handleTouchStart);
    canvas.addEventListener('touchmove', handleTouchMove);
    canvas.addEventListener('touchend', handleMouseUp);

    return () => {
      canvas.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      canvas.removeEventListener('touchstart', handleTouchStart);
      canvas.removeEventListener('touchmove', handleTouchMove);
      canvas.removeEventListener('touchend', handleMouseUp);
    };
  }, [couponCode, isScratched, onComplete]);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[300] flex items-center justify-center bg-black/80 backdrop-blur-md p-6"
    >
      <motion.div 
        initial={{ scale: 0.8, y: 50 }}
        animate={{ scale: 1, y: 0 }}
        className="bg-white w-full max-w-sm rounded-[3rem] overflow-hidden relative shadow-2xl"
      >
        <button 
          onClick={onClose}
          className="absolute top-6 right-6 z-10 bg-gray-100 p-2 rounded-full text-gray-500 active:scale-90 transition-all"
        >
          <X size={20} />
        </button>

        <div className="p-8 pt-12 text-center">
          <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6">
            <Gift size={40} className="text-primary" />
          </div>
          <h2 className="text-2xl font-black text-gray-900 tracking-tight leading-none mb-2">Lucky Reward!</h2>
          <p className="text-gray-500 text-sm font-medium mb-8">Scratch the card below to reveal your special 10% discount coupon.</p>

          <div className="relative w-full aspect-[4/3] bg-gray-50 rounded-[2rem] overflow-hidden border-4 border-gray-100 shadow-inner">
            {/* Coupon Content (Hidden underneath) */}
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6">
              <Sparkles className="text-yellow-500 mb-2" size={24} />
              <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Your Coupon Code</span>
              <div className="text-3xl font-black text-primary tracking-tighter mb-2">{couponCode}</div>
              <div className="bg-green-100 text-green-600 px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest">
                10% OFF ON NEXT ORDER
              </div>
            </div>

            {/* Scratch Layer */}
            <canvas 
              ref={canvasRef}
              width={400}
              height={300}
              className={`absolute inset-0 w-full h-full cursor-crosshair transition-opacity duration-500 ${isScratched ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
            />
          </div>

          {isScratched && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-8"
            >
              <button 
                onClick={() => {
                  navigator.clipboard.writeText(couponCode);
                  toast.success('Coupon code copied!');
                  onClose();
                }}
                className="w-full zomato-btn-primary py-4 text-lg"
              >
                Copy Code & Close
              </button>
            </motion.div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};

export default ScratchCard;
