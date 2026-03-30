'use client';

import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import Link from 'next/link';

// --- Global Styles & Fonts ---
const GlobalStyles = () => (
  <style dangerouslySetInnerHTML={{
    __html: `
      @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&family=Space+Grotesk:wght@300;400;500;700&family=JetBrains+Mono:wght@400;700&display=swap');

      :root {
        --color-void: #050505;
        --color-charcoal: #111111;
        --color-surface: #1A1A1A;
        --color-border: #2A2A2A;
        --color-accent: #4F9EFF;
        --color-white: #FFFFFF;
        --color-muted: #888888;
        --color-data: #00FF88;
      }

      body {
        background-color: var(--color-void);
        color: var(--color-white);
        font-family: 'Space Grotesk', sans-serif;
        overflow-x: hidden;
        margin: 0;
      }

      h1, h2, h3, h4, h5, h6, .font-display {
        font-family: 'Orbitron', sans-serif;
        letter-spacing: -0.02em;
      }

      .font-mono {
        font-family: 'JetBrains Mono', monospace;
      }

      .glass-panel {
        background: rgba(26, 26, 26, 0.4);
        backdrop-filter: blur(12px);
        border: 1px solid rgba(255, 255, 255, 0.05);
      }
    `
  }} />
);

export default function PreOrderPage() {
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [typedText, setTypedText] = useState("");

  useEffect(() => {
    const fullText = "[ SECURE YOUR UNIT ]";
    let i = 0;
    const interval = setInterval(() => {
      setTypedText(fullText.slice(0, i + 1));
      i++;
      if (i >= fullText.length) clearInterval(interval);
    }, 50);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      setMousePos({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    // Simulate API call
    setTimeout(() => {
      setIsSubmitting(false);
      setSubmitted(true);
    }, 1500);
  };

  return (
    <div className="min-h-screen selection:bg-[#4F9EFF] selection:text-white relative bg-[var(--color-void)] text-white">
      <GlobalStyles />
      
      {/* Hover Reactive Background */}
      <div 
        className="pointer-events-none fixed inset-0 z-[100] transition-opacity duration-300"
        style={{
          background: `radial-gradient(800px circle at ${mousePos.x}px ${mousePos.y}px, rgba(79, 158, 255, 0.08), transparent 40%)`
        }}
      />

      {/* Navigation */}
      <nav className="fixed top-0 w-full z-50 py-6 glass-panel border-b-0">
        <div className="max-w-7xl mx-auto px-6 flex justify-between items-center">
          <Link href="/" className="font-display font-bold text-xl tracking-widest" style={{ color: 'var(--color-accent)' }}>
            AURA
          </Link>
          <Link href="/" className="text-sm font-medium hover:text-white transition-colors flex items-center gap-2" style={{ color: 'var(--color-muted)' }}>
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Back to Vision
          </Link>
        </div>
      </nav>

      <main className="relative z-10 pt-32 pb-20 px-6 min-h-[100svh] flex items-center justify-center">
        <div className="max-w-5xl mx-auto w-full grid md:grid-cols-2 gap-12 md:gap-16 items-center">
          
          {/* Left: Product Info */}
          <motion.div 
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8 }}
          >
            <div className="font-mono text-sm mb-6 h-5 flex items-center" style={{ color: 'var(--color-accent)' }}>
              {typedText}
              <motion.span 
                animate={{ opacity: [1, 0] }} 
                transition={{ repeat: Infinity, duration: 0.8, ease: "linear" }}
                className="inline-block w-2 h-4 ml-1 bg-current"
              />
            </div>
            <h1 className="font-display text-5xl md:text-6xl font-bold mb-6 leading-tight">
              Reserve <br/>Aura One.
            </h1>
            <p className="text-lg mb-8" style={{ color: 'var(--color-muted)' }}>
              Be among the first to experience the invisible interface. A fully refundable $199 deposit secures your place in line for the Q4 2026 production run.
            </p>
            
            <div className="space-y-4 font-mono text-sm border-t pt-8" style={{ borderColor: 'var(--color-border)' }}>
              <div className="flex justify-between">
                <span style={{ color: 'var(--color-muted)' }}>Total Price</span>
                <span>$999.00</span>
              </div>
              <div className="flex justify-between">
                <span style={{ color: 'var(--color-muted)' }}>Due Today</span>
                <span style={{ color: 'var(--color-data)' }}>$199.00</span>
              </div>
            </div>
          </motion.div>

          {/* Right: Form */}
          <motion.div 
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="glass-panel p-8 md:p-10 rounded-3xl relative overflow-hidden"
          >
            {submitted ? (
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="text-center py-8"
              >
                <div className="w-20 h-20 rounded-full border-2 flex items-center justify-center mx-auto mb-6" style={{ borderColor: 'var(--color-data)', color: 'var(--color-data)' }}>
                  <svg className="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h3 className="font-display text-2xl font-bold mb-4">Reservation Confirmed</h3>
                <p className="text-sm mb-8" style={{ color: 'var(--color-muted)' }}>
                  Your spot is secured. We've sent a confirmation email with your reservation details.
                </p>
                <Link href="/" className="px-8 py-4 rounded-full text-sm font-bold border transition-all hover:bg-white hover:text-black inline-block" style={{ borderColor: 'var(--color-border)' }}>
                  Return Home
                </Link>
              </motion.div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-xs font-mono uppercase tracking-wider" style={{ color: 'var(--color-muted)' }}>Full Name</label>
                  <input required type="text" className="w-full bg-black/50 border rounded-xl px-4 py-3 text-white outline-none focus:border-[#4F9EFF] transition-colors" style={{ borderColor: 'var(--color-border)' }} placeholder="Jane Doe" />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-mono uppercase tracking-wider" style={{ color: 'var(--color-muted)' }}>Email Address</label>
                  <input required type="email" className="w-full bg-black/50 border rounded-xl px-4 py-3 text-white outline-none focus:border-[#4F9EFF] transition-colors" style={{ borderColor: 'var(--color-border)' }} placeholder="jane@example.com" />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-mono uppercase tracking-wider" style={{ color: 'var(--color-muted)' }}>Edition</label>
                  <select className="w-full bg-black/50 border rounded-xl px-4 py-3 text-white outline-none focus:border-[#4F9EFF] transition-colors appearance-none" style={{ borderColor: 'var(--color-border)' }}>
                    <option value="standard">Standard Edition (Titanium)</option>
                    <option value="founders">Founder's Edition (Matte Black)</option>
                  </select>
                </div>
                <button 
                  type="submit" 
                  disabled={isSubmitting}
                  className="w-full py-4 rounded-xl text-sm font-bold bg-white text-black hover:scale-[1.02] transition-transform duration-300 mt-4 disabled:opacity-70 disabled:hover:scale-100 flex justify-center items-center h-[52px]"
                >
                  {isSubmitting ? (
                    <div className="w-5 h-5 border-2 border-black border-t-transparent rounded-full animate-spin" />
                  ) : (
                    "Pay $199 Deposit"
                  )}
                </button>
                <p className="text-xs text-center mt-4" style={{ color: 'var(--color-muted)' }}>
                  By reserving, you agree to our Pre-order Terms & Conditions.
                </p>
              </form>
            )}
          </motion.div>
        </div>
      </main>
    </div>
  );
}
